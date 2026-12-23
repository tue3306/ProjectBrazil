// O saguão como ferramenta: a esteira que serve de isca (e traz mala), o alto-falante que manda a horda para o portão, o detector que apita, o raio-x que mostra a mala fechada, o radar e a fita da torre, o caminhão dos bombeiros.
// Comandos: LigarEsteira { obj } | ChamarVoo { obj, portao } | PassarNoRaioX { obj } | OlharRadar { obj } | OuvirFita { obj } | BuzinarCaminhao { obj } | SoltarEspuma { obj }.
import { t, frases } from '../core/texto.js';
import { lembrar } from '../actors/serenado_sentidos.js';
import { mudar } from '../actors/serenado_mente.js';
const PORTAO = { 1: 5018, 2: 5060, 3: 5102 }, CARROSSEL = [857, 5073, 0], PORAO = [864, 5030, -1], BOCA = [862, 5042, 0], DETECTORES = [[844, 5051], [844, 5061]], SOLTO = new Set(['vagando', 'investigando', 'procurando']);
const NOTAVEL = ['remedio', 'arma', 'municao', 'peca_aviao', 'radio', 'ferramenta', 'luz', 'comida', 'dinheiro'];
export class Saguao {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); }
  zerar() { this.anda = 0; this.somEm = 0; this.chega = 0; this.vezes = 0; this.dia = -1; this.voo = null; this.chamouEm = -1e9; this.apitou = -99; this.fita = 0; this.buzina = 0; this.buzinaEm = 0; this.onde = null; this.espumas = 0; this.poca = null; this.tEsp = 0; }
  ligar() {
    const { sim, a } = this, B = a.b, com = (nome, serve, segundos, pose, faz, falta, som) => sim.comandos.registrar(nome[0], { validar: (_, q) => (!q?.obj || !serve(q.obj) ? t('motivo.longe') : a.impede(q.obj) || falta?.(q) || null), executar: (_, q) => { sim.acoes.comecar({ nome: t(`aeroporto.fazendo.${nome[1]}`), segundos: typeof segundos === 'function' ? segundos() : segundos, pose, som, alvo: sim.mundo.centro(q.obj), aoFim: () => faz(q) }); } });
    const semForca = (c) => () => (a.forca.viva(c) ? null : t('aeroporto.motivo.sem_forca'));
    com(['LigarEsteira', 'esteira'], (o) => !!o.esteira || (!!o.carrossel && !o.quebrado), B.esteira.liga_s, 'mexer', () => this.#esteira(), () => semForca('esteira')() || (this.anda > 0 ? t('aeroporto.motivo.ja_anda') : null));
    com(['ChamarVoo', 'voo'], (o) => !!o.som && o.tipo === 'mesa_som', B.som.fala_s, 'falar', (q) => this.#chamar(q.portao), (q) => (PORTAO[q.portao] ? semForca('som')() : t('motivo.longe')) || (sim.tempo.minutos - this.chamouEm < B.som.espera_min ? t('aeroporto.motivo.ja_chamou') : null));
    com(['PassarNoRaioX', 'raiox'], (o) => o.tipo === 'raio_x', B.raiox.segundos, 'mexer', (q) => this.#raiox(q.obj), (q) => semForca(q.obj.k > 0 ? 'embarque' : 'saguao')() || (this.#malas(q.obj).length ? null : t('aeroporto.motivo.sem_mala')));
    com(['OlharRadar', 'radar'], (o) => !!o.radar, B.radar.segundos, 'mexer', () => this.#radar(), semForca('pista')); com(['OuvirFita', 'fita'], (o) => !!o.radioTorre, 6, 'mexer', () => this.#ouvir(), () => semForca('pista')() || (this.fita >= frases('aeroporto.diz.fita').length ? t('aeroporto.motivo.fita_muda') : null));
    com(['BuzinarCaminhao', 'buzina'], (o) => !!o.espuma, B.caminhao.liga_s, 'mexer', (q) => { this.buzina = B.caminhao.buzina_vezes; this.buzinaEm = 0; this.onde = [q.obj.x + 1, q.obj.z + 1]; a.diz('buzina', 'medo'); }); com(['SoltarEspuma', 'espuma'], (o) => !!o.espuma, B.caminhao.liga_s, 'mexer', (q) => this.#espuma(q.obj), () => (this.espumas >= B.caminhao.espuma_cargas ? t('aeroporto.motivo.sem_espuma') : null));
    sim.interacoes.registrar((_, al) => {
      if (al.tipo !== 'objeto') return null; const o = al.obj, op = (texto, comando, prioridade = 9, v, extra) => ({ texto: t(`aeroporto.op.${texto}`, v), comando, args: { obj: o, ...extra }, prioridade });
      if (o.esteira || (o.carrossel && !o.quebrado)) return [op('esteira', 'LigarEsteira')]; if (o.som && o.tipo === 'mesa_som') return [1, 2, 3].map((n) => op('voo', 'ChamarVoo', 12 - n, { n }, { portao: n })); if (o.tipo === 'raio_x') return [op('raiox', 'PassarNoRaioX')]; if (o.radar) return [op('radar', 'OlharRadar', 12)]; if (o.radioTorre) return [op('fita', 'OuvirFita', 12)]; if (o.espuma) return [op('buzina', 'BuzinarCaminhao', 10), op('espuma', 'SoltarEspuma', 9)]; return null;
    });
  }
  // ---- esteira --------------------------------------------------------------------------------------------------
  #esteira() { const b = this.a.b.esteira; this.anda = b.dura_s; this.somEm = 0; this.chega = b.chega_s; this.vezes++; this.a.diz('esteira'); this.sim.eventos.emitir('aeroporto:esteira', { anda: true, x: CARROSSEL[0], z: CARROSSEL[1], k: CARROSSEL[2] }); }
  #rodar(dt) {
    const { a, sim } = this, b = a.b.esteira; if (!a.forca.viva('esteira')) { this.anda = 0; return; } this.anda = Math.max(0, this.anda - dt);
    if ((this.somEm -= dt) <= 0) { this.somEm = b.som_cada_s; a.som('latas', ...PORAO, b.porao_m); a.som('latas', ...BOCA, b.saguao_m); }
    if (this.chega > 0 && (this.chega -= dt) <= 0) this.#malaNova(sim, b); if (this.anda <= 0) sim.eventos.emitir('aeroporto:esteira', { anda: false, x: CARROSSEL[0], z: CARROSSEL[1], k: CARROSSEL[2] });
  }
  /** O que estava parado no porão desde a sexta sobe aos poucos: quatro malas ao todo, e na segunda vez a que não consta. */
  #malaNova(sim, b) { const { a } = this, p = sim.acontecimentos.palco; if (this.vezes === b.mala_14c && !this.veio) { const itens = a.guardado('mala_14c'); if (p.item('mala_14c', ...CARROSSEL, { itens })) { this.veio = true; a.diz('mala_14c', 'medo'); } return; } if (this.vezes > b.malas_max) return; if (p.porPerto('mala_fechada', ...CARROSSEL, 0, { arsenal: 'mala_aeroporto', lacrado: true }, 4)) a.diz('mala_chegou'); }
  // ---- alto-falante ---------------------------------------------------------------------------------------------
  #chamar(n) { const { sim, a } = this; this.chamouEm = sim.tempo.minutos; this.voo = { n, ate: sim.segundos + a.b.som.fica_s, t: 0 }; a.diz('voo', 'mundo', { n }); a.som('telefone', 836, 5056, 1, a.b.som.alcance_m, { tipo: 'alto_falante' }); sim.eventos.emitir('aeroporto:voo', { portao: n, x: 836, z: 5056, k: 1 }); }
  /** Quem está dentro sobe para a sala de embarque; quem está no pátio vai para baixo da ponte. Só o que já caça alguém não obedece. */
  #levar(dt) {
    const { sim, voo } = this, S = sim.serenados, z = PORTAO[voo.n]; if (sim.segundos > voo.ate || !this.a.forca.viva('som')) { this.voo = null; return; } if ((voo.t -= dt) > 0) return; voo.t = 5;
    for (const s of S.perto(880, z, this.a.b.som.chama_m)) { if (s.chefe || s.preso || s.agarra || (s.costume && s.costume !== 'sinal') || !(SOLTO.has(s.estado) || (s.estado === 'dormente' && sim.sementes.para('aeroporto').chance(0.2)))) continue; if (s.estado === 'dormente') { S.ouviu(s, { tipo: 'telefone', x: 880, z, k: s.k, alcance: 60 }, 0.8); continue; } const dentro = !!sim.mundo.comodo(Math.floor(s.x), Math.floor(s.z), s.k), h = (s.semente % 7) - 3; lembrar(S, s, dentro ? 876 + (h % 3) : 889 + h, z + h, dentro ? 1 : 0, 1, 'som:telefone'); if (s.estado !== 'investigando') mudar(S, s, 'investigando', 'som:telefone'); }
  }
  // ---- detector e raio-x ----------------------------------------------------------------------------------------
  metal() { let kg = 0; const { sim } = this, soma = (i) => { if (i && sim.dados.itens[i.tipo]?.material === 'metal') kg += (sim.dados.itens[i.tipo].peso_kg || 0) * (i.qtd || 1); }; for (const i of sim.itens.todosDoJogador()) soma(i); return kg; }
  #detector() { const { sim, a } = this, j = sim.jogador, b = a.b.detector; if (j.k !== 1 || sim.segundos - this.apitou < b.espera_s || !DETECTORES.some(([x, z]) => Math.abs(j.x - x) < 0.9 && Math.abs(j.z - z) < 1.1) || !a.forca.viva('embarque') || this.metal() < b.metal_kg) return; this.apitou = sim.segundos; a.som('alarme', j.x, j.z, 1, b.som_m); a.diz('detector', 'medo'); }
  #malas(o) { const { sim, a } = this, c = sim.mundo.centro(o); return sim.mundo.objetosPerto(c.x, c.z, a.b.raiox.raio_m, o.k).filter((q) => q.tipo === 'mala_fechada' && !q.revistado && !q.raiox); }
  #raiox(o) { const { sim, a } = this, bons = []; for (const m of this.#malas(o)) { sim.saque.preparar(m); sim.mundo.mudar(m, { itens: m.itens, preparado: true, raiox: true }); for (const i of m.itens) if (sim.dados.itens[i.tipo].etiquetas.some((e) => NOTAVEL.includes(e))) bons.push(i); } if (bons.length) a.diz('raiox', 'mundo', { lista: sim.itens.X.lista(bons, 4) }); else a.diz('raiox_nada'); }
  // ---- torre ----------------------------------------------------------------------------------------------------
  /** O radar varre em volta: quantos deles em cada direção, e se há gente viva. Conta também quem está longe demais para aparecer. */
  #radar() {
    const { sim, a } = this, b = a.b.radar, j = sim.jogador, P = sim.populacao, lados = new Map(); const soma = (x, z, n) => { const d = Math.hypot(x - j.x, z - j.z); if (d < 24 || d > b.raio_m) return; const l = sim.mapa.direcao(j.x, j.z, x, z); lados.set(l, (lados.get(l) || 0) + n); };
    for (let z = j.z - b.raio_m; z < j.z + b.raio_m; z += 32) for (let x = j.x - b.raio_m; x < j.x + b.raio_m; x += 32) { const n = P.noBloco(Math.floor(x / 32), Math.floor(z / 32)); if (n > 0) soma(x, z, n); }
    const l = [...lados].sort((p, q) => q[1] - p[1]).slice(0, 4).map(([lado, n]) => t('aeroporto.radar.lado', { n: Math.round(n), lado })), g = sim.npcs.lista.find((n) => n.vivo && Math.hypot(n.x - j.x, n.z - j.z) > 24); if (g) l.push(t('aeroporto.radar.gente', { lado: sim.mapa.direcao(j.x, j.z, g.x, g.z) })); if (l.length) a.diz('radar', 'mundo', { lista: l.join(', ') + '.' }); else a.diz('radar_vazio', 'medo');
  }
  #ouvir() { const l = frases('aeroporto.diz.fita'), texto = l[Math.min(this.fita, l.length - 1)]; this.fita++; this.sim.eventos.emitir('frase', { texto, tom: 'medo' }); this.a.som('gemido' in this.sim.dados.sons ? 'gemido' : 'telefone', this.sim.jogador.x, this.sim.jogador.z, this.sim.jogador.k, 10); }
  // ---- caminhão dos bombeiros -----------------------------------------------------------------------------------
  /** Três cargas de espuma na frente do caminhão: apaga fogo e derruba quem atravessa. */
  #espuma(o) { const { sim, a } = this, b = a.b.caminhao, c = sim.mundo.centro(o), l = [[0, 1], [1, 0], [0, -1], [-1, 0]][(o.r || 0) % 4]; this.espumas++; this.poca = { x: c.x + l[0] * (b.espuma_m * 0.5 + 4), z: c.z + l[1] * (b.espuma_m * 0.5 + 4), r: b.espuma_m * 0.62, ate: sim.segundos + b.espuma_dura_s }; sim.fogo.abafar(Math.floor(this.poca.x), Math.floor(this.poca.z), 0, this.poca.r + 2, 1, true); a.diz('espuma'); sim.eventos.emitir('aeroporto:espuma', { ...this.poca }); }
  #escorregar(dt) { const { sim, poca } = this; if (sim.segundos > poca.ate) { this.poca = null; return; } if ((this.tEsp -= dt) > 0) return; this.tEsp = 0.4; const so = sim.sementes.para('aeroporto'); for (const s of sim.serenados.perto(poca.x, poca.z, poca.r, 0)) if (s.estado !== 'caido' && s.vel > 0.2 && so.chance(0.4)) sim.serenados.derrubar(s, so.entre(2, 4)); const j = sim.jogador; if (j.k === 0 && j.vel > 2.6 && Math.hypot(j.x - poca.x, j.z - poca.z) < poca.r && so.chance(0.25)) j.cairNoChao(1.1, 'molhado'); }
  passo(dt) {
    if (this.anda > 0) this.#rodar(dt); if (this.voo) this.#levar(dt); if (this.poca) this.#escorregar(dt); if (this.a.perto) this.#detector();
    if (this.buzina > 0 && (this.buzinaEm -= dt) <= 0) { this.buzinaEm = this.a.b.caminhao.buzina_cada_s; this.buzina--; this.a.som('buzina', this.onde[0], this.onde[1], 0, this.a.b.caminhao.buzina_m); }
  }
  salvar() { return { vezes: this.vezes, veio: !!this.veio, chamouEm: this.chamouEm, fita: this.fita, espumas: this.espumas }; }
  carregar(d) { const n = (v, p) => (Number.isFinite(v) ? v : p); this.vezes = n(d?.vezes, 0); this.veio = d?.veio === true; this.chamouEm = n(d?.chamouEm, -1e9); this.fita = n(d?.fita, 0); this.espumas = n(d?.espumas, 0); }
}
