// Pancada, fogo e carro contra porta, janela, móvel e parede: reforço que cai por camadas, multidão que empurra, estrago no chão, conserto e marreta.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { movel, marca, existe, perto, pertoDe, distJogador, nomeMovel, minusculo, frase, aviso, barulho, soltar, sorteado, gastar, agir, donoDoLado, noLado, ladoValido, registrar, num, casas, Estoque, nomeDaChave, NADA, PAREDES, DX, DZ } from './base_util.js';

const TRANCAS = ['escora', 'ferrolho', 'corrente'];
const TIPO = { batida: 'batida', contusao: 'batida', corte: 'corte', perfura: 'corte', fogo: 'fogo', carro: 'carro', marreta: 'marreta', explosao: 'marreta', tiro: 'batida' };
export const ehParede = (o) => o.tipo === 'parede_erguida';

export class Dano {
  constructor(dono) { this.dono = dono; this.sim = dono.sim; /** Quem bateu em quê há pouco: id do objeto → { quem: Map(id → segundos), avisos } */ this.batidas = new Map(); }
  get B() { return this.sim.dados['balance/base']; }
  material(o) { return o.material || movel(this.sim, o).material; }
  fator(material, tipo) { const r = this.B.resistencia; return (r[material] || r.outro)[TIPO[tipo] || 'batida'] ?? 1; }
  /** Vida cheia: a do móvel, a da parede levantada, com a qualidade de quem fez. */
  max(o) { return o.vidaMax ?? movel(this.sim, o).vida; }
  /** O que o tempo deixou inteiro. */
  teto(o) { const c = o.feito?.cond; return this.max(o) * (c === undefined ? 1 : this.B.manter.vida_min + (1 - this.B.manter.vida_min) * c); }
  /** Vão arrombado, mas fechado com tábua, chapa ou grade. */
  tapado(o) { return !!(o.tabuas || o.chapa || o.grade); }
  /** Soma de tudo que está entre eles e você. */
  resistencia(o) {
    const R = this.B.reforco, T = this.B.tabua; if (!o || (o.quebrada && !this.tapado(o))) return { vida: 0, max: o ? this.max(o) : 0, parte: 0, frase: t('base.resiste.nada') }; let v = o.quebrada ? 0 : Math.min(o.vida ?? this.teto(o), this.teto(o)), m = o.quebrada ? 0 : this.max(o);
    if (o.tabuas) { const c = o.pregado?.cond ?? 1; v += ((o.tabuas - 1) * T.vida + (o.vidaTabua ?? T.vida)) * c; m += o.tabuas * T.vida; } if (o.chapa) { v += o.chapa; m += R.chapa; } if (o.grade) { v += o.vidaGrade ?? R.grade; m += R.grade; } if (!o.aberta) for (const q of TRANCAS) if (o[q]) { v += num(o[q], R[q]); m += R[q]; }
    if (o.travada) { v += o.travada; m += o.travada; } const atras = o.lado !== undefined && !o.aberta ? this.dono.arrasto.atras(o) : null; if (atras) { const e = 1 - this.dono.arrasto.encosto(atras); v /= e; m /= e; for (const p of atras.pilha || []) { v += p.vida; m += p.vida; } } if (o.pilha) for (const p of o.pilha) { v += p.vida; m += p.vida; } const parte = limitar(v / m, 0, 1); return { vida: Math.round(v), max: Math.round(m), parte, frase: t(parte > 0.85 ? 'base.resiste.inteira' : parte > 0.55 ? 'base.resiste.marcada' : parte > 0.25 ? 'base.resiste.cedendo' : 'base.resiste.fim') };
  }
  /** Quantos estão empurrando a mesma folha agora. */
  pressao(o, quem) {
    const P = this.B.pressao, agora = this.sim.segundos; let b = this.batidas.get(o.id); if (!b) { if (this.batidas.size > 60) for (const [id, v] of this.batidas) if (agora - v.quando > 30) this.batidas.delete(id); this.batidas.set(o.id, (b = { quem: new Map(), avisos: 0, quando: agora })); }
    b.quando = agora; if (quem?.id !== undefined) b.quem.set(quem.id, agora); let n = 0; for (const [id, s] of b.quem) { if (agora - s > P.janela_s) b.quem.delete(id); else n++; } b.n = n; return Math.min(P.maximo, 1 + P.por_corpo * Math.max(0, n - 1));
  }
  /** Dano em qualquer objeto. Devolve true se quebrou agora. */
  danificar(o, dano, quem, tipo = 'batida') {
    const { sim, B } = this; if (!o || !(dano > 0) || !existe(sim, o)) return false; const vazio = !!o.quebrada; if (vazio && !this.tapado(o)) return false; const M = movel(sim, o), tp = TIPO[tipo] || 'batida', bate = tp === 'batida' || tp === 'corte';
    if (o.obra) { const v = (o.vida ?? M.vida) - dano; if (v > 0) { sim.mundo.mudar(o, { vida: v }); return false; } this.dono.obras.ruir(o); return true; }
    if (!M.quebra && !o.feito && bate) { sim.eventos.emitir('objeto:golpe', { obj: o, dano: 0, quem, tipo }); return false; }
    const antes = this.resistencia(o).parte; let d = dano * (quem && quem !== sim.jogador ? this.pressao(o, quem) : 1); const mudou = {}, total = d;
    // móvel solto escorrega com a multidão; porta com móvel atrás divide a pancada com ele
    if (o.lado === undefined && bate && quem && quem !== sim.jogador && this.dono.arrasto.empurrado(o, quem, this.batidas.get(o.id)?.n || 1)) return false;
    if (o.lado !== undefined && bate && !o.aberta) { const q = this.dono.arrasto.atras(o); if (q) { const e = this.dono.arrasto.encosto(q); this.danificar(q, d * e * B.arrasto.encosta_racha, null, 'encosto'); d *= 1 - e; } }
    // empilhado por cima, depois tábua, chapa, tranca, grade, folha
    if (o.pilha?.length && tipo !== 'encosto') { const p = o.pilha.at(-1); p.vida -= d * this.fator(p.material, tp); d = 0; if (p.vida <= 0) { mudou.pilha = o.pilha.slice(0, -1); this.sobra(p.material, o, 1); this.som(p.material, o, quem); } else mudou.pilha = o.pilha; }
    if (d > 0 && o.tabuas > 0) { const T = B.tabua, cond = o.pregado?.cond ?? 1; let v = Math.min(o.vidaTabua ?? T.vida, T.vida) - (d * this.fator('madeira', tp)) / Math.max(0.2, cond), n = o.tabuas; d = 0; while (v <= 0 && n > 0) { n--; v += T.vida; this.tabuaCaiu(o, quem); } mudou.tabuas = n; mudou.vidaTabua = n ? Math.max(1, v) : undefined; if (!n) mudou.pregado = undefined; }
    if (d > 0 && o.chapa) { const v = o.chapa - d * this.fator('metal', tp); d = 0; mudou.chapa = Math.max(0, v); if (v <= 0) { this.som('metal', o, quem); this.sobra('metal', o, 1); } }
    if (d > 0 && !o.aberta) for (const q of TRANCAS) if (o[q]) { const v = num(o[q], B.reforco[q]) - d * this.fator(q === 'escora' ? 'madeira' : 'metal', tp); d = 0; mudou[q] = Math.max(0, v); if (v <= 0) { this.som(q === 'escora' ? 'madeira' : 'metal', o, quem); if (q === 'corrente') mudou.trancada = false; } break; }
    if (d > 0 && o.grade) { const v = (o.vidaGrade ?? B.reforco.grade) - d * this.fator('metal', tp); d = 0; if (v <= 0) { mudou.grade = false; mudou.vidaGrade = undefined; this.som('metal', o, quem); } else mudou.vidaGrade = v; }
    if (d > 0 && o.travada) { const v = o.travada - d * this.fator('madeira', tp); d = 0; mudou.travada = Math.max(0, v); if (v <= 0) this.som('madeira', o, quem); }
    let quebrou = false; if (d > 0 && !vazio) { const v = Math.min(o.vida ?? this.teto(o), this.teto(o)) - d * this.fator(this.material(o), tp) * (o.aberta ? 0.6 : 1); mudou.vida = Math.max(0, v); quebrou = v <= 0; }
    sim.eventos.emitir('objeto:golpe', { obj: o, dano: casas(total), quem, tipo });
    if (quebrou) { this.quebrar(o, quem, tipo); return true; }
    if (vazio && !(mudou.tabuas ?? o.tabuas) && !(mudou.chapa ?? o.chapa) && !(mudou.grade ?? o.grade)) { sim.mundo.mudar(o, { ...mudou, tabuas: 0, chapa: 0, grade: false }); if (distJogador(sim, o.x, o.z) < B.aviso_dist_m) frase(sim, 'base.quebrou.tapume', undefined, 'medo'); return true; }
    for (const c in mudou) if (typeof mudou[c] === 'number') mudou[c] = casas(mudou[c]); if (Object.keys(mudou).length) sim.mundo.mudar(o, mudou); this.avisar(o, antes); return false;
  }
  avisar(o, antes) { const { sim, B } = this; if (o.lado === undefined && !marca(sim, o, 'barricada')) return; const c = sim.mundo.centro(o); if (distJogador(sim, c.x, c.z) > B.aviso_dist_m) return; const agora = this.resistencia(o).parte; B.aviso_em.forEach((lim, i) => { if (antes > lim && agora <= lim) frase(sim, `base.cede.${i + 1}`, { nome: minusculo(this.nome(o)) }, 'medo'); }); }
  nome(o) { return ehParede(o) ? t(`base.parede.${o.parede}`) : nomeMovel(this.sim, o); }
  som(material, o, quem) { const c = this.sim.mundo.centro(o); barulho(this.sim, material === 'vidro' ? 'vidro' : material === 'madeira' || material === 'tecido' || material === 'papel' ? 'quebra_madeira' : 'arrombar', c.x, c.z, o.k, quem ?? null); }
  tabuaCaiu(o, quem) { const c = this.sim.mundo.centro(o); this.som('madeira', o, quem); this.sobra('madeira', o, 1); this.sim.eventos.emitir('tabua:caiu', { obj: o, x: c.x, z: c.z, k: o.k }); }
  sobra(material, o, qtd) { const s = this.sim.sementes.para('base'); if (material === 'madeira') { if (s.chance(0.7)) soltar(this.sim, 'sarrafo', qtd, o.x, o.z, o.k); } else if (material === 'metal') soltar(this.sim, 'sucata_metal', qtd, o.x, o.z, o.k); else if (material === 'vidro') this.cacos(o.x, o.z, o.k); else if (material === 'tecido') soltar(this.sim, 'retalho', 2, o.x, o.z, o.k); }
  cacos(x, z, k) { const m = this.sim.mundo; if (!Number.isNaN(m.altura(x, z, k)) && !m.objetosEm(x, z, k).some((o) => o.tipo === 'vidro_quebrado')) m.por({ tipo: 'vidro_quebrado', x, z, k }); }
  quebrar(o, quem, tipo) {
    const { sim } = this, m = sim.mundo, mat = this.material(o); this.batidas.delete(o.id); if (o.obra) return this.dono.obras.ruir(o); if (ehParede(o)) return this.cairParede(o, quem, tipo);
    const porta = o.lado !== undefined && !marca(sim, o, 'janela'); if (porta) { const c = m.centro(o); barulho(sim, 'arrombar', c.x, c.z, o.k, quem ?? null); } else this.som(mat, o, quem);
    if (o.lado !== undefined) { if (porta && mat === 'madeira') soltar(sim, 'sarrafo', 2, o.x, o.z, o.k); else this.sobra(mat, o, 1); sim.eventos.emitir('objeto:quebrou', { obj: o, material: mat, quem, tipo }); m.mudar(o, { vida: 0, quebrada: true, aberta: false, trancada: false, tabuas: 0, vidaTabua: undefined, chapa: 0, grade: false, escora: 0, ferrolho: 0, corrente: 0, cortina: o.tecido ? o.cortina : false, lona: false, vedada: false, plastico: false }); if (distJogador(sim, o.x, o.z) < this.B.aviso_dist_m) frase(sim, marca(sim, o, 'janela') ? 'base.quebrou.janela' : 'base.quebrou.porta', undefined, 'medo'); return; }
    const M = movel(sim, o); if (mat === 'metal' || M.marcas?.includes('eletrico')) { m.mudar(o, { vida: 0, quebrada: true, atravessa: true }); this.derramar(o); return; }
    this.derramar(o); if (M.solido || M.marcas) this.sobra(mat, o, M.solido ? 2 : 1); o.vida = 0; o.quebrada = true; m.tirar(o);
  }
  /** O que havia dentro cai no chão. */
  derramar(o) { if (!o.itens?.length) return; const l = o.itens; o.itens = []; for (const i of l) this.sim.itens.largar(i, o.x + 0.5, o.z + 0.5, o.k); }
  cairParede(o, quem) {
    const { sim, B } = this, m = sim.mundo, P = B.paredes[o.parede] || B.paredes.tabuas; o.vida = 0; o.quebrada = true; m.tirar(o); const cacos = noLado(m, o.x, o.z, o.k, o.lado, (q) => q.tipo === 'cacos_muro'); if (cacos) m.tirar(cacos);
    m.mudarParede(o.x, o.z, o.k, o.lado, P.deixa === 'quebrada' && o.k >= 0 ? 'quebrada' : 'nada'); this.som(P.material === 'tijolo' ? 'tijolo' : P.material, o, quem); this.escombro(o.x, o.z, o.k, o.lado, P, quem);
    if (distJogador(sim, o.x, o.z) < B.aviso_dist_m) frase(sim, 'base.quebrou.parede', undefined, 'medo'); sim.eventos.emitir('parede:caiu', { x: o.x, z: o.z, k: o.k, lado: o.lado, parede: o.parede, quem }); this.dono.estrutura.revisar(o.x, o.z, o.k);
  }
  /** Entulho e material aproveitável de uma parede que caiu. */
  escombro(x, z, k, lado, P, quem) {
    const { sim } = this, m = sim.mundo, s = sim.sementes.para('base'); const xn = x + DX[lado], zn = z + DZ[lado], kn = m.camadaPerto(xn, zn, m.altura(x, z, k)); const fora = quem ? { x, z, k } : null;
    for (const [tipo, n] of Object.entries(P.sobra)) for (let i = 0; i < n; i++) { const lugares = [[xn, zn, kn], [x, z, k]].filter(([a, b, q]) => q !== NADA && !Number.isNaN(m.altura(a, b, q)) && !m.solido(a, b, q) && !this.alguem(a, b, q)); const c = lugares[0]; if (c) m.por({ tipo, x: c[0], z: c[1], k: c[2] }); } for (const [tipo, faixa] of Object.entries(P.volta)) soltar(sim, tipo, sorteado(s, faixa), x, z, k); return fora;
  }
  alguem(x, z, k) { for (const s of this.sim.seresPerto(x + 0.5, z + 0.5, 0.8)) if (s.k === k && Math.floor(s.x) === x && Math.floor(s.z) === z) return true; return false; }

  // ---- parede sem objeto -------------------------------------------------------------------------------------------
  /** Parede do mapa vira objeto na primeira pancada, para lembrar do estrago. */
  parede(x, z, k, lado, criar = true) {
    const m = this.sim.mundo; if (!ladoValido(lado) || !m.pronto(x, z) || Number.isNaN(m.altura(x, z, k))) return null; const d = donoDoLado(m, x, z, k, lado), P = this.B.paredes[d.tipo]; if (!P || d.tipo === 'janela') return null; const o = m.paredeFeita(d.x, d.z, d.k, d.lado); if (o || !criar) return o;
    return m.por({ tipo: 'parede_erguida', x: d.x, z: d.z, k: d.k, r: d.lado, lado: d.lado, parede: d.tipo, material: P.material, vida: P.vida, vidaMax: P.vida, forte: ['tijolo', 'cimento'].includes(P.material) || d.tipo === 'grade' });
  }
  danificarParede(x, z, k, lado, dano, quem, tipo = 'batida') { const o = this.parede(x, z, k, lado); return o ? this.danificar(o, dano, quem, tipo) : false; }

  // ---- marreta, conserto -----------------------------------------------------------------------------------
  quebraParede(x, z, k, lado) {
    const { sim, B } = this, m = sim.mundo; if (!ladoValido(lado)) return { motivo: t('base.motivo.que_lado') }; if (!pertoDe(sim, x, z, k)) return { motivo: t('motivo.longe') }; const d = donoDoLado(m, x, z, k, lado), P = B.paredes[d.tipo]; if (!P || d.tipo === 'janela') return { motivo: t('base.motivo.sem_parede') }; const o = m.paredeFeita(d.x, d.z, d.k, d.lado); const leve = P.material === 'madeira' || P.material === 'metal';
    const est = Estoque.de(sim); const f = est.ferramenta('marreta|picareta') || (leve ? est.ferramenta('machado|alavanca|martelo') : null); if (!f) return { motivo: t(leve ? 'base.motivo.falta_bater' : 'base.motivo.falta_marreta') }; const vida = o ? Math.min(o.vida, this.teto(o)) : P.vida, max = o ? this.max(o) : P.vida; return { d, P, f, minutos: Math.max(1, P.marreta_min * (vida / P.vida) * (sim.dados.itens[f.tipo].etiquetas.includes('marreta') || leve ? 1 : B.marreta.sem_marreta * 0.6)), vida, max, motivo: null };
  }
  quebrarParede({ x, z, k, lado }) {
    const { sim, B } = this, q = this.quebraParede(x, z, k, lado); const total = q.vida; const golpe = Math.min(q.minutos, B.marreta.golpe_min), n = Math.ceil(q.minutos / golpe); const passo = () => {
      const r = this.quebraParede(x, z, k, lado); if (r.motivo) return; agir(sim, { nome: t('base.fazendo.quebrar_parede'), minutos: golpe, habilidade: 'alvenaria', dificuldade: 0.3, pose: 'golpe_cima', som: 'arrombar', cada: 2.2, peso: 2.4, ferramenta: r.f, alvo: { x: x + 0.5 + DX[lado] * 0.5, z: z + 0.5 + DZ[lado] * 0.5 },
        fim: () => { const o = this.parede(x, z, k, lado); if (!o) return; const caiu = this.danificar(o, total / n / Math.max(0.01, this.fator(this.material(o), 'marreta')) + 0.5, sim.jogador, 'marreta'); if (!caiu) { if (o.vida < total * 0.5 && !o.avisouApoio) { o.avisouApoio = true; if (this.emCima(o)) frase(sim, 'base.marreta.apoio', undefined, 'medo'); } passo(); } } }); };
    passo();
  }
  emCima(o) { const m = this.sim.mundo, h = m.altura(o.x, o.z, o.k); return !Number.isNaN(m.altura(o.x, o.z, o.k + 1)) && m.altura(o.x, o.z, o.k + 1) > h + 1.8; }
  /** O que falta para consertar: { usa: { chave: qtd }, minutos, ferramentas, motivo }. */
  orcamento(o) {
    const { B } = this, C = B.conserto; if (!o) return { motivo: t('base.motivo.nada') }; const max = this.max(o), vida = o.quebrada ? 0 : Math.min(o.vida ?? max, max), cond = o.feito?.cond ?? 1; const falta = Math.max(1 - vida / max, 1 - cond); if (falta < C.minimo && !o.quebrada) return { motivo: t('base.motivo.inteiro') }; const mat = this.material(o); const n = Math.max(1, Math.ceil((falta * max) / C.vida_por_material * 0.5)) + (o.quebrada ? C.quebrada_extra : 0); const q = Math.min(8, n);
    const usa = mat === 'madeira' ? { 'tabua|sarrafo': q, prego: q * 3 } : mat === 'metal' ? { 'sucata_metal|chapa_zinco': q, 'arame|parafuso': 1 } : mat === 'vidro' ? (o.lado !== undefined ? { vidro_plano: 1, 'cola|fita': 2 } : { cola: 2 }) : mat === 'tecido' || mat === 'corda' || mat === 'palha' ? { pano: Math.min(4, q), barbante: 1 } : mat === 'barro' ? { areia: 1, agua: 2 } : mat === 'plastico' || mat === 'borracha' || mat === 'papel' || mat === 'isopor' ? { fita: 4 } : { cimento: 1, 'tijolo|areia': Math.min(4, q), agua: 2 };
    const ferramentas = mat === 'madeira' ? ['martelo|marreta'] : mat === 'metal' ? ['martelo|alicate|solda'] : mat === 'tijolo' || mat === 'cimento' ? ['pedreiro|pa'] : []; return { usa, ferramentas, minutos: C.min_por_tabua * q, material: mat, motivo: null };
  }
  motivoConserto(o, gambi = false) { const { sim } = this; if (!existe(sim, o)) return t('base.motivo.nada'); if (!perto(sim, o)) return t('motivo.longe'); if (o.obra) return t('base.motivo.e_obra'); if (o.queimado && marca(sim, o, 'eletrico')) return t('base.motivo.nao_e_marcenaria'); const c = this.orcamento(o); return c.motivo || (gambi ? faltaDe(sim, this.dono.obras.usa(c, true), this.dono.obras.ferramentas(c, true)) : faltaDe(sim, c.usa, c.ferramentas)); }
  consertar(o, gambi = false) {
    const { sim, B } = this, c = this.orcamento(o), usa = this.dono.obras.usa(c, gambi); const hab = c.material === 'madeira' ? 'carpintaria' : c.material === 'metal' ? 'mecanica' : c.material === 'tecido' || c.material === 'corda' ? 'costura' : c.material === 'tijolo' || c.material === 'cimento' || c.material === 'barro' ? 'alvenaria' : 'carpintaria'; agir(sim, { nome: t('base.fazendo.consertar', { nome: minusculo(this.nome(o)) }), minutos: c.minutos * (gambi ? B.gambiarra.tempo : 1), habilidade: hab, pose: 'pregar', som: c.material === 'madeira' || c.material === 'metal' ? 'martelo' : undefined, alvo: sim.mundo.centro(o), confere: () => this.motivoConserto(o, gambi),
      fim: () => { for (const [k, q] of Object.entries(usa)) gastar(sim, k, q); const [a, b] = B.conserto.volta; this.inteirar(o, (a + (b - a) * limitar(sim.habilidades.nivel(hab) / 8, 0, 1)) * (gambi ? B.gambiarra.conserto : 1), gambi); aviso(sim, gambi ? 'base.remendou' : 'base.consertou', { nome: this.nome(o) }, 'bom'); } });
  }
  /** Devolve vida ao objeto. q: até onde (0..1 da vida cheia). */
  inteirar(o, q, gambi = false) { const campos = { vida: Math.max(o.quebrada ? 1 : o.vida ?? 1, Math.round(this.max(o) * limitar(q, 0.1, 1))), quebrada: false }; if (o.semFecho || o.fecho !== undefined) { campos.semFecho = false; campos.fecho = undefined; } if (o.atravessa) campos.atravessa = false; if (o.feito || gambi) { const f = o.feito || { q: 0.7, cond: 1 }; campos.feito = { ...f, cond: Math.max(gambi ? 0 : f.cond ?? 0, casas(limitar(q, 0.1, 1))), remendo: gambi || undefined, gambi: gambi || f.gambi || undefined }; } this.sim.mundo.mudar(o, campos); this.dono.vigiar(o); }
  /** Tira a parede e deixa só o batente: passagem nova. */
  abrirVao(x, z, k, lado) { const m = this.sim.mundo, d = donoDoLado(m, x, z, k, lado), P = this.B.paredes[d.tipo] || this.B.paredes.parede, o = m.paredeFeita(d.x, d.z, d.k, d.lado); if (o) m.tirar(o); const c = noLado(m, d.x, d.z, d.k, d.lado, (q) => q.tipo === 'cacos_muro'); if (c) m.tirar(c); m.mudarParede(d.x, d.z, d.k, d.lado, 'vao'); this.som(P.material === 'tijolo' ? 'tijolo' : P.material, { x: d.x, z: d.z, k: d.k, lado: d.lado }, this.sim.jogador); this.escombro(d.x, d.z, d.k, d.lado, P, null); this.sim.eventos.emitir('parede:caiu', { x: d.x, z: d.z, k: d.k, lado: d.lado, parede: d.tipo, quem: this.sim.jogador }); this.dono.estrutura.revisar(d.x, d.z, d.k); }

  ligar() {
    const { sim } = this; const porta = (o) => existe(sim, o) && marca(sim, o, 'porta');
    registrar(sim, 'QuebrarParede', { validar: (s, { x, z, k, lado }) => this.quebraParede(x, z, k, lado).motivo, executar: (s, a) => this.quebrarParede(a) });
    registrar(sim, 'ConsertarObj', { validar: (s, { obj, capricho }) => this.motivoConserto(obj, capricho === 'gambiarra'), executar: (s, { obj, capricho }) => this.consertar(obj, capricho === 'gambiarra') });
    // carro contra muro: o que estiver no ponto da batida leva o tranco (portas e móveis a equipe do carro já chama)
    sim.eventos.em('veiculo:bateu', ({ veiculo, forca, x, z, tratado }) => { if (tratado || !(forca > 0) || !(x >= 0)) return; const m = sim.mundo, k = veiculo?.k ?? 0, cx = Math.floor(x), cz = Math.floor(z); for (let l = 0; l < 4; l++) { const px = cx + 0.5 + DX[l] * 0.5, pz = cz + 0.5 + DZ[l] * 0.5; if (Math.hypot(px - x, pz - z) > 0.75) continue; const d = donoDoLado(m, cx, cz, k, l); if (d.tipo !== 'nada' && d.tipo !== 'quebrada' && this.B.paredes[d.tipo]) this.danificarParede(cx, cz, k, l, forca, veiculo, 'carro'); } });
  }
  /** Fogo encostado come tábua, sarrafo e telhado. */
  minuto() { const { sim } = this, f = sim.fogo.focos; if (!f?.length) return; for (const c of f) { if (!(c.forca > 0.15)) continue; for (let l = 0; l < 4; l++) { const o = sim.mundo.paredeFeita?.(c.x, c.z, c.k, l); if (o) this.danificar(o, 9 * c.forca, null, 'fogo'); } for (const q of [c.k, c.k + 1]) { const e = this.dono.estrutura.em(c.x, c.z, q); if (e && ['tabua', 'ponte', 'lona', 'telha'].includes(e.t)) { e.cond = Math.max(0, e.cond - (e.t === 'lona' ? 0.5 : 0.05) * c.forca); if (e.cond <= 0.02) { e.trinca = 3; e.solta = true; } } } } }
}
/** Motivo de falta de material ou ferramenta, ou null. */
export function faltaDe(sim, usa, ferramentas = [], est = Estoque.de(sim)) {
  for (const f of ferramentas) if (!est.ferramenta(f)) return t('base.motivo.falta_ferramenta', { nome: nomeDaChave(sim, f) }); for (const [k, q] of Object.entries(usa || {})) { const n = est.tem(k); if (n + 1e-6 < q) return k.split('|').includes('cimento') && est.empedrado() ? t('base.motivo.empedrado') : t(k === 'agua' ? 'base.motivo.falta_agua' : 'base.motivo.falta', { nome: nomeDaChave(sim, k), tem: casas(n), quer: q }); } return null;
}
export { TRANCAS };
export const PAREDES_NOMES = PAREDES.map((p) => p.nome);
