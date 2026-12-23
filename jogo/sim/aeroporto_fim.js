// O voo longo do jatinho: quatro lugares fora do mapa, cada um com o seu preço em litros e em risco. Pode dar errado no meio e devolver a pessoa ao mapa sem motor.
// Lá, dá para ficar (a história fecha, e a conta da vida aparece) ou encher o tanque e voltar com o que couber. Quem fecha a história e depois escolhe continuar volta também.
// Comandos: VooLongoDeAviao { destino } | FicarNoDestinoDoAviao | VoltarDoDestinoDoAviao
import { t, frases } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { PISTA } from '../world/geracao/regioes/aeroporto_traco.js';
export class Fim {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); this.visto = {}; }
  /** viagem: { id (avião), destino, fase: 'ida'|'la'|'volta', t, dura (minutos do jogo), erro (fração em que dá errado, ou null), gasta, linha } */
  zerar() { this.viagem = null; this.feito = null; }
  get b() { return this.a.b.voo_longo; }
  get v() { return this.viagem && this.sim.avioes.porId(this.viagem.id); }
  nome(d) { return t(`aviao.destino.${d}`); }
  m(k, x) { return t(`aviao.viagem.motivo.${k}`, x); }
  motivo(d) {
    const { sim, b } = this, D = b.destinos[d], v = sim.avioes.meu; if (!D || !v || this.viagem) return this.m('agora_nao'); if (v.modelo !== 'jatinho') return this.m('jatinho'); if (D.exige === 'papeis' && !v.papeis) return this.m('papeis'); if (D.exige === 'radio' && this.a.saguao.fita < b.fita) return this.m('radio'); if (this.a.escola.nivel < D.mao) return this.m('mao'); if (v.solo || v.motor !== 'ligado' || v.estolado || sim.avioes.alto(v) < b.alto_m) return this.m('alto'); if (v.comb < D.litros) return this.m('litros', { n: D.litros }); return sim.cordao && !sim.cordao.serve(v.x, v.z, b.folga_m) ? this.m('gas') : null;
  }
  /** Quanto pode dar errado, de 0 a 1: peça cansada, água, combustível trocado, mão nova, tempo feio e noite. */
  risco(v, D) { const P = v.pecas, c = this.sim.clima.agora(v.x, v.z), R = this.b.risco; return limitar(D.risco + R.motor * Math.max(0, 0.7 - P.motor) + R.comando * Math.max(0, 0.6 - P.comando) + R.agua * v.agua + R.errado * v.errado + R.mao * (1 - this.a.escola.nivel) + R.chuva * (c.chuva || 0) + R.noite * this.sim.avioes.escuroEm(v), 0.02, 0.95); }
  ligar() {
    const { sim } = this, C = sim.comandos; sim.avioes.maisAcoes.push((v, por) => { if (v.modelo === 'jatinho' && !v.solo) for (const d of Object.keys(this.b.destinos)) por('voo_longo', 'VooLongoDeAviao', { destino: d }, { nome: this.nome(d) }); });
    C.registrar('VooLongoDeAviao', { validar: (_, { destino }) => this.motivo(destino), executar: (_, { destino }) => this.#partir(destino) });
    C.registrar('FicarNoDestinoDoAviao', { validar: () => (this.viagem?.fase === 'la' && !this.feito ? null : this.m('agora_nao')), executar: () => { const d = this.viagem.destino; this.feito = d; sim.cronica.registrar(t('aviao.cronica.foi', { nome: this.nome(d) }), 1); sim.comandos.executar('EncerrarHistoria', {}); } });
    C.registrar('VoltarDoDestinoDoAviao', { validar: () => (this.viagem?.fase === 'la' ? null : this.m('agora_nao')), executar: () => this.#voltar() });
    sim.eventos.em('jogador:morreu', () => { if (!this.viagem) return; const i = sim.avioes.lista.indexOf(this.v); if (i >= 0) sim.avioes.lista.splice(i, 1); this.viagem = null; });
  }
  #partir(d) { const { sim, b } = this, D = b.destinos[d], v = sim.avioes.meu, so = this.a.sorte, r = this.risco(v, D); v.longe = true; this.viagem = { id: v.id, destino: d, fase: 'ida', t: 0, dura: D.dura_min, erro: so.chance(r) ? +so.entre(0.2, 0.8).toFixed(2) : null, gasta: D.litros, comb: v.comb, linha: 0 }; sim.mudarVelocidade(20); sim.eventos.emitir('aviao:partiu', { aviao: v, destino: d }); }
  #voltar() { const { sim, b } = this, V = this.viagem, D = b.destinos[V.destino], v = this.v, so = this.a.sorte; this.feito = null; if (!this.visto[V.destino]) { this.visto[V.destino] = 1; for (const [tipo, chance, n = 1] of D.traz) if (so.chance(chance)) for (let i = 0; i < n; i++) v.itens.push(sim.itens.criar(tipo)); } sim.cronica.registrar(t('aviao.cronica.voltou', { nome: this.nome(V.destino) }), 0.9); v.comb = Math.min(sim.avioes.modelo(v).tanque_l, D.litros + b.sobra_l); v.agua = 0; Object.assign(V, { fase: 'volta', t: 0, dura: D.dura_min, linha: 0, comb: v.comb, erro: so.chance(this.risco(v, D) * 0.5) ? +so.entre(0.6, 0.95).toFixed(2) : null }); sim.mudarVelocidade(20); this.#fala('volta'); }
  #fala(k) { const l = frases(`aviao.viagem.${k}`); if (l.length) this.sim.eventos.emitir('frase', { texto: this.a.sorte.um(l), tom: k === 'erro' ? 'medo' : 'mundo' }); }
  passo(dt) {
    const V = this.viagem; if (!V) return; const { sim } = this, v = this.v; if (!v) { this.viagem = null; return; } if (V.fase === 'la') { if (this.feito && !sim.objetivos.encerrado) this.#voltar(); return; }
    if (sim.velocidade === 1) sim.mudarVelocidade(20); V.t += dt / sim.tempo.segundosPorMinuto; const f = Math.min(1, V.t / V.dura); v.comb = Math.max(1, V.comb - V.gasta * f); v.pecas.motor = Math.max(0.05, v.pecas.motor - (0.04 / V.dura) * (dt / sim.tempo.segundosPorMinuto)); const l = frases('aviao.viagem.linhas'), n = Math.floor(f * this.b.linhas); if (n > V.linha && n < this.b.linhas) { V.linha = n; V.fala = l[(n + sim.tempo.dia + (V.fase === 'volta' ? 3 : 0)) % l.length]; }
    if (V.erro !== null && f >= V.erro) return this.#falhar(v); if (f < 1) return; sim.mudarVelocidade(1); if (V.fase === 'volta') { this.#soltar(v, PISTA.x0 + 16, PISTA.z1 + this.b.chega_m, Math.PI, this.b.chega_alto_m); return; } V.fase = 'la'; V.fala = null; sim.eventos.emitir('aviao:chegou', { aviao: v, destino: V.destino });
  }
  /** Volta ao mapa, no ar. */
  #soltar(v, x, z, ang, alto) { const { sim } = this, m = sim.avioes.modelo(v), y = v.yb ?? 0; this.viagem = null; v.longe = false; Object.assign(v, { x, z, ang, xa: x, za: z, anga: ang, y: y + alto, ya: y + alto, vel: m.cruzeiro_ms, gama: 0, inclina: 0, arfagem: 0, solo: false, voando: true, estolado: false, pot: 0.55, altoMax: alto }); sim.jogador.por(x, z, 0); sim.mundo.aoRedor(x, z); }
  #falhar(v) { const { sim, b } = this, V = this.viagem, so = this.a.sorte, C = sim.cordao; let x = v.x, z = v.z; for (let i = 0; i < 40; i++) { const px = so.entre(900, 5200), pz = so.entre(1000, 7200); if (!C || C.serve(px, pz, b.folga_m + 700)) { x = px; z = pz; break; } } sim.mudarVelocidade(1); sim.cronica.registrar(t('aviao.cronica.falhou', { nome: this.nome(V.destino) }), 0.9); v.pecas.motor = Math.min(v.pecas.motor, so.entre(...b.motor_falha)); v.comb = Math.max(20, v.comb * 0.4); this.#soltar(v, x, z, so.entre(-Math.PI, Math.PI), b.falha_alto_m); v.motor = 'desligado'; v.pot = 0; this.#fala('erro'); sim.eventos.emitir('aviao:falhou_longe', { aviao: v }); }
  /** Para a tela: { titulo, texto, parte (0..1), fase, acoes } ou null. */
  quadro() { const V = this.viagem; if (!V) return null; const d = V.destino, nome = this.nome(d), op = (k, comando) => ({ id: k, texto: t(`aviao.op.${k}`), comando, args: {}, motivo: this.sim.comandos.motivo(comando, {}) }); return V.fase === 'la' ? { fase: 'la', titulo: nome, texto: t(`aviao.destino.${d}.chega`), parte: 1, acoes: [op('ficar', 'FicarNoDestinoDoAviao'), op('voltar', 'VoltarDoDestinoDoAviao')] } : { fase: V.fase, titulo: V.fase === 'volta' ? t('aviao.viagem.voltando') : t('aviao.viagem.indo', { nome }), texto: V.fala || t(`aviao.destino.${d}.sobre`), parte: V.t / V.dura, acoes: [] }; }
  salvar() { return { viagem: this.viagem, feito: this.feito, visto: Object.keys(this.visto) }; }
  carregar(d) { this.zerar(); this.visto = {}; for (const c of Array.isArray(d?.visto) ? d.visto : []) if (this.b.destinos[c]) this.visto[c] = 1; const V = d?.viagem; if (V && this.b.destinos[V.destino] && typeof V.id === 'string' && ['ida', 'la', 'volta'].includes(V.fase) && V.dura > 0) this.viagem = { id: V.id, destino: V.destino, fase: V.fase, t: Number.isFinite(V.t) ? V.t : 0, dura: V.dura, erro: Number.isFinite(V.erro) ? V.erro : null, gasta: Number(V.gasta) || 0, comb: Number(V.comb) || 0, linha: 0 }; if (this.viagem && this.b.destinos[d?.feito]) this.feito = d.feito; for (const v of this.sim.avioes.lista) if (v.longe && v.id !== this.viagem?.id) v.longe = false; }
}
