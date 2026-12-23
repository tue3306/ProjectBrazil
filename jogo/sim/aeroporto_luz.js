// A força do aeroporto, em partes. O gerador da esquerda, na central, alimenta cinco circuitos no quadro: saguão, embarque, esteira, alto-falante e luzes da pista.
// Cada um traz luz ou serviço e cobra um preço: o que é ligado acorda gente. Tudo de uma vez engasga e estoura, com um barulho que a cidade escuta.
// Comando: MexerCircuito { obj, qual }. Quem pergunta: viva(circuito) | pistaAcesa(x, z) | luzes() (lista de energia_luz.js).
import { t } from '../core/texto.js';
import { TERMINAL, PISTA, emRet } from '../world/geracao/regioes/aeroporto_traco.js';
export const CIRCUITOS = ['saguao', 'embarque', 'esteira', 'som', 'pista'];
const QUADRO = [859, 4997, 0];
export class Forca {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); }
  /** ger: o que se sabe do gerador quando a central está longe demais para existir: { ligado, litros, min }. */
  zerar() { this.on = {}; this.aperto = 0; this.avisou = false; this.ger = null; this.g = null; this.lampadas = new Map(); this.fogos = new Map(); this.sujo = false; this.acesas = []; this.nAcesas = 0; }
  get b() { return this.a.b.forca; }
  ligar() {
    const { sim, a } = this;
    sim.comandos.registrar('MexerCircuito', { validar: (_, { obj, qual }) => (!obj?.quadro || !CIRCUITOS.includes(qual) ? t('motivo.longe') : a.impede(obj)), executar: (_, { obj, qual }) => { sim.acoes.comecar({ nome: t('aeroporto.fazendo.circuito'), segundos: 1.4, pose: 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'tranca', cada: 5 }, aoFim: () => this.mexer(qual) }); } });
    sim.interacoes.registrar((_, al) => (al.tipo !== 'objeto' || !al.obj?.quadro ? null : CIRCUITOS.map((qual, i) => ({ texto: t(this.on[qual] ? 'aeroporto.op.circuito_desliga' : 'aeroporto.op.circuito_liga', { nome: t(`aeroporto.circuito.${qual}`) }), comando: 'MexerCircuito', args: { obj: al.obj, qual }, prioridade: 16 - i }))));
  }
  entrou(o) { if (o.gerador === 'aeroporto') { this.g = o; this.ramal = true; if (!(o.max_w > 0)) this.sim.mundo.mudar(o, { max_w: 60000 }); if (!Number.isFinite(o.litros)) this.sim.mundo.mudar(o, { litros: this.a.fixo('tanque').entre(...this.b.litros) }); this.#acertar(); } else if (o.zona && o.tipo === 'luz_fria') { this.lampadas.set(o.id, o); this.sujo = true; } else if (o.balizamento) this.fogos.set(o.id, o); }
  saiu(o) { if (o === this.g) this.g = null; this.lampadas.delete(o.id); this.fogos.delete(o.id); }
  /** Voltei à central depois de horas: o tanque andou sem mim. */
  #acertar() { const { g, ger } = this; if (!ger || !g.ligado) return; const l = this.#sobra(); this.sim.mundo.mudar(g, l > 0 ? { litros: l } : { litros: 0, ligado: false }); }
  #sobra() { const q = this.ger, G = this.sim.dados['balance/infra'].energia.gerador; return Math.max(0, q.litros - ((this.sim.tempo.minutos - q.min) / 60) * (G.litros_h_base + G.litros_h_por_kw * 1.5)); }
  /** Este circuito está rendendo agora? */
  viva(qual) { return !!this.on[qual] && this.rodando(); }
  rodando() { const { g } = this; if (g) return !!g.ligado && !g.quebrada && this.sim.energia.litros(g) > 0; return !!this.ger?.ligado && this.#sobra() > 0; }
  peso() { let v = 0; for (const c of CIRCUITOS) if (this.on[c]) v += this.b.peso[c]; return v; }
  mexer(qual) {
    this.on[qual] = !this.on[qual]; this.sujo = true; this.avisou = false; const { a } = this; if (this.on[qual] && !this.rodando()) a.diz('sem_gerador'); else if (this.on[qual] && (qual === 'saguao' || qual === 'embarque')) a.diz('estala');
    if (this.on[qual] && this.rodando()) a.som(qual === 'pista' ? 'motor' : 'batida_porta', QUADRO[0], QUADRO[1], QUADRO[2], qual === 'pista' ? 45 : 18); this.sim.eventos.emitir('aeroporto:circuito', { qual, ligado: this.on[qual] });
  }
  #aplicar() { this.sujo = false; const { mundo } = this.sim; for (const o of this.lampadas.values()) { const quer = !!this.on[o.zona]; if (!!o.ligado !== quer) mundo.mudar(o, { ligado: quer }); } }
  /** O ramal da rua queimou na sexta: aqui só o gerador acende. */
  #cortar() { const p = this.sim.mundo.predio(...QUADRO); if (!p) return; this.ramal = false; if (this.sim.energia.casa(p).disj) this.sim.energia.mudarCasa(p, { disj: false }); }
  passo(dt) { if (this.ramal && this.g) this.#cortar(); if (this.sujo && this.lampadas.size) this.#aplicar(); if (this.peso() <= this.b.aguenta || !this.rodando()) { this.aperto = Math.max(0, this.aperto - dt * 2); return; } this.aperto += dt; if (!this.avisou && this.aperto > this.b.engasga_s * 0.3) { this.avisou = true; this.a.diz('engasga', 'medo'); } if (this.aperto > this.b.engasga_s) this.#estourar(); }
  #estourar() { this.aperto = 0; this.on = {}; this.sujo = true; if (this.g) this.sim.mundo.mudar(this.g, { ligado: false }); if (this.ger) this.ger.ligado = false; this.a.som('explosao', ...QUADRO, this.b.estouro_m); this.a.diz('estouro', 'medo'); }
  minuto() {
    const { sim, g } = this; if (g) { this.ger = { ligado: !!g.ligado, litros: sim.energia.litros(g), min: sim.tempo.minutos }; this.#cortar(); }
    else if (this.ger?.ligado && this.#sobra() <= 0) { this.ger.ligado = false; this.ger.litros = 0; }
  }
  /** Pista iluminada perto deste ponto? O voo de noite pergunta. */
  pistaAcesa(x, z) { return this.viva('pista') && Math.abs(x - (PISTA.x0 + PISTA.x1) / 2) < 160 && z > PISTA.z0 - 260 && z < PISTA.z1 + 260; }
  /** Os fogos da beira da pista mais perto de quem olha, para o chão clarear. */
  luzes() {
    const j = this.sim.jogador, b = this.b; if (!this.fogos.size || !this.viva('pista')) return []; const agora = this.sim.segundos; if (agora - (this.vistoEm ?? -9) > 0.5 || agora < this.vistoEm) { this.vistoEm = agora; const l = []; for (const o of this.fogos.values()) { const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < b.luz_m) l.push([d, o]); } l.sort((p, q) => p[0] - q[0]); this.acesas = l.slice(0, b.luz_max).map(([, o]) => ({ id: `fogo_pista_${o.id}`, tipo: 'lampada', x: o.x + 0.5, y: (this.sim.mundo.altura(o.x, o.z, 0) || 0) + 0.5, z: o.z + 0.5, k: 0, cor: '#ffd9a0', alcance: b.luz_alcance_m, forca: b.luz_forca })); } return this.acesas;
  }
  noTerminal(x, z) { const T = TERMINAL; return emRet([T.x, T.z, T.x + T.w, T.z + T.d], x, z); }
  salvar() { return { on: this.on, ger: this.ger }; }
  carregar(d) { this.zerar0(d); }
  zerar0(d) { this.on = {}; for (const c of CIRCUITOS) if (d?.on?.[c] === true) this.on[c] = true; const g = d?.ger; this.ger = g && Number.isFinite(g.litros) && Number.isFinite(g.min) ? { ligado: g.ligado === true, litros: Math.max(0, g.litros), min: g.min } : null; this.sujo = true; }
}
