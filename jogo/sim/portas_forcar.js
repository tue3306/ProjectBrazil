// Forçar porta trancada. Cada porta tem um fecho que cede aos poucos; cada jeito troca tempo, barulho e material de um modo diferente.
// ombro e pé (madeira) | pé de cabra | marreta e machado | grampos (quieto, e a porta continua inteira) | corta-vergalhão | maçarico | corda no carro | carga pronta, que só se acha.
// No objeto da porta: fecho (quanto ainda segura) e semFecho (fechadura estourada: fecha, mas não tranca até consertar).
import { Sistema } from './sistema.js';
import { t, frases } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { DX, DZ, OPOSTO } from '../world/tabelas.js';
import { existe, frase, barulho } from './base_util.js';
const BRUTOS = new Set(['ombro', 'pe', 'alavanca', 'marreta']), POSE = { ombro: 'empurrar_movel', pe: 'mexer', alavanca: 'puxar', marreta: 'golpe_cima', gazua: 'agachar_mexer', cortar: 'mexer', macarico: 'agachar_mexer', carro: 'puxar' };
export const FERRAMENTA = { alavanca: ['alavanca'], marreta: ['marreta', 'machado'], gazua: ['gazua', 'arame'], cortar: ['corta_vergalhao'], macarico: ['macarico'], carro: ['corda'] }, PEDE = { gazua: 10, cortar: 9, alavanca: 8, macarico: 7, ombro: 6, pe: 5, marreta: 4, carro: 3 };
const casas = (n) => Math.round(n * 100) / 100;
export class Forcar extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/portas']; this.classes = {}; for (const [c, q] of Object.entries(this.b.classes)) for (const p of q.tipos) this.classes[p] = c; /** cargas acesas e alarmes tocando */ this.cargas = []; this.alarmes = []; }
  ligar() {
    const { comandos, interacoes } = this.sim;
    for (const jeito of Object.keys(this.b.jeitos)) comandos.registrar(`Forcar_${jeito}`, { validar: (s, { obj }) => this.motivo(obj, jeito), executar: (s, { obj }) => this.tentar(obj, jeito) });
    comandos.registrar('PorCargaNaPorta', { validar: (s, { obj }) => this.motivoCarga(obj), executar: (s, { obj }) => this.porCarga(obj) });
    comandos.registrar('OlharFechadura', { validar: (s, { obj }) => (this.#perto(obj) ? null : t('motivo.longe')), executar: (s, { obj }) => { const c = this.classe(obj); this.diz(`portas.olhar.${c}`); if (obj.tabuas || obj.chapa) this.diz('portas.olhar.pregada'); else if ((obj.fecho ?? 1e9) < this.b.classes[c].fecho * 0.5) this.diz('portas.olhar.cedendo'); if (this.atras(obj).length) this.diz('portas.olhar.alguem', 'medo'); } });
    interacoes.registrar((s, a) => { if (a.tipo !== 'objeto' || !this.classe(a.obj)) return null; const o = a.obj; return this.fechada(o) ? this.opcoes(o) : null; });
  }
  diz(chave, tom = 'mundo') { const l = frases(chave); this.sim.eventos.emitir('frase', { texto: l.length ? this.sim.sementes.para('portas').um(l) : t(chave), tom }); }
  classe(o) { return o && this.classes[o.tipo]; }
  fechada(o) { return !o.aberta && !o.quebrada && !!(o.trancada || o.tabuas || o.chapa) && !this.sim.portas.temChave(o); }
  #perto(o) { const { mundo: m, jogador: j } = this.sim; if (!existe(this.sim, o)) return false; const c = m.centro(o); return Math.hypot(c.x - j.x, c.z - j.z) < this.b.alcance_m && Math.abs(o.k - j.k) <= 1; }
  /** O que está na mão ou na mochila e serve para o jeito; o carro usa a corda. */
  ferramenta(jeito) { const pede = FERRAMENTA[jeito]; if (!pede) return null; const I = this.sim.itens, l = I.todosDoJogador(); for (const e of pede) { const i = l.find((q) => (q.tipo === e || I.tem(q, e)) && (q.cond ?? 1) > 0 && (jeito !== 'macarico' || (q.gas ?? 1) > 0.02)); if (i) return i; } return null; }
  carro(o) { const c = this.sim.mundo.centro(o); return this.sim.veiculos.lista.find((v) => v.motor === 'ligado' && !v.tombado && ['carro', 'pesado'].includes(this.sim.veiculos.modelo(v).classe) && Math.hypot(v.x - c.x, v.z - c.z) < this.b.jeitos.carro.ate_m) || null; }
  motivo(o, jeito) {
    const c = this.classe(o), J = this.b.jeitos[jeito], { sim } = this; if (!c || !J) return t('base.motivo.nao_e_porta'); if (!this.#perto(o)) return t('motivo.longe'); if (o.quebrada) return t('motivo.quebrada'); if (o.aberta) return t('base.motivo.ja_aberta'); if (!o.trancada && !o.tabuas && !o.chapa) return t('base.motivo.destrancada');
    const corta = jeito === 'cortar' && (o.corrente || o.cadeado); if (!corta && !(J.tira || J.chance)[c]) return t(`portas.motivo.nao_serve.${jeito}`); if (FERRAMENTA[jeito] && !this.ferramenta(jeito)) return t(`portas.motivo.falta.${jeito}`);
    if (jeito === 'carro' && !this.carro(o)) return t('portas.motivo.sem_carro'); if (o.tabuas || o.chapa) { if (!['alavanca', 'marreta', 'carro'].includes(jeito)) return t('portas.motivo.pregada'); } else if (jeito === 'gazua' && (o.ferrolho || o.escora || o.corrente)) return t('portas.motivo.ferrolho');
    if (BRUTOS.has(jeito)) { if ((sim.corpo.c?.folego ?? 1) < this.b.folego_minimo) return t('portas.motivo.sem_folego'); if (jeito === 'pe') { const f = sim.jogador.aparencia?.faltando || []; if (f.includes('perna_e') || f.includes('perna_d')) return t('combate.motivo.sem_perna'); } } return null;
  }
  barulhoDe(jeito) { const r = this.b.jeitos[jeito].ruido; return t(`portas.barulho.${r <= 3 ? 'nenhum' : r <= 9 ? 'pouco' : r <= 16 ? 'medio' : 'muito'}`); }
  opcoes(o) {
    const l = [{ texto: t('portas.op.olhar'), comando: 'OlharFechadura', args: { obj: o }, prioridade: -3 }], c = this.classe(o); for (const jeito of Object.keys(this.b.jeitos)) { const J = this.b.jeitos[jeito], serve = (J.tira || J.chance)[c] || (jeito === 'cortar' && (o.corrente || o.cadeado)); if (!serve) continue; if (FERRAMENTA[jeito] && !this.ferramenta(jeito) && !(jeito === 'alavanca' || (c === 'blindada' && jeito === 'macarico'))) continue; if (jeito === 'carro' && !this.carro(o)) continue; l.push({ texto: t('portas.op.linha', { jeito: t(`portas.op.${jeito}`), barulho: this.barulhoDe(jeito) }), comando: `Forcar_${jeito}`, args: { obj: o }, prioridade: PEDE[jeito] }); }
    if (this.sim.itens.todosDoJogador().some((i) => i.tipo === 'carga_porta')) l.push({ texto: t('portas.op.carga'), comando: 'PorCargaNaPorta', args: { obj: o }, prioridade: c === 'blindada' ? 6.5 : -2 }); return l;
  }
  // ---- força, ajuda e resistência ------------------------------------------------------------------------------------
  /** Gente do grupo encostada na mesma porta empurra junto. */
  ajudantes(o) { const c = this.sim.mundo.centro(o), a = this.b.ajuda; return (this.sim.npcs?.lista || []).filter((s) => s.vivo !== false && s.segue && s.k === o.k && Math.hypot(s.x - c.x, s.z - c.z) < a.raio_m).slice(0, a.maximo); }
  /** Quem está do outro lado, encostado. */
  atras(o) { const m = this.sim.mundo, j = this.sim.jogador, c = m.centro(o), a = Math.sign((j.x - c.x) * (o.lado % 2 ? 1 : 0) + (j.z - c.z) * (o.lado % 2 ? 0 : 1)); return this.sim.serenados.perto(c.x, c.z, this.b.contra.raio_m, o.k).filter((s) => s.estado !== 'dormente' && Math.sign((s.x - c.x) * (o.lado % 2 ? 1 : 0) + (s.z - c.z) * (o.lado % 2 ? 0 : 1)) !== a); }
  tentar(o, jeito) {
    const { sim } = this, J = this.b.jeitos[jeito], c = sim.mundo.centro(o), f = this.ferramenta(jeito), j = sim.jogador; this.seguidas = 0; const uma = () => {
      if (jeito === 'pe' || jeito === 'marreta') sim.eventos.emitir('gesto', { quem: j, acao: jeito === 'pe' ? 'chutar' : 'golpe_cima', dur: J.s * 0.8 }); if (jeito === 'macarico') this.brilho = { x: c.x, z: c.z, k: o.k, ate: sim.segundos + J.s };
      sim.acoes.comecar({ nome: t(`portas.fazendo.${jeito}`), segundos: jeito === 'gazua' ? J.s * (f?.tipo === 'arame' ? 1.3 : 1) : J.s, pose: POSE[jeito], alvo: c, aoFim: () => { this.brilho = null; if (this.golpe(o, jeito, f) && !this.motivo(o, jeito)) uma(); }, aoCancelar: () => { this.brilho = null; } });
    }; uma();
  }
  /** Uma tentativa. Devolve true se vale continuar. */
  golpe(o, jeito, f) {
    const { sim, b } = this, J = b.jeitos[jeito], classe = this.classe(o), s = sim.sementes.para('portas'), j = sim.jogador, c = sim.mundo.centro(o); if (this.motivo(o, jeito)) return false; this.seguidas++; const nv = sim.habilidades.nivel(J.nivel || 'mecanica') || 0, jeitoso = 1 + (sim.habilidades.efeito('arrombar') || 0);
    if (J.ruido > 3) barulho(sim, jeito === 'carro' ? 'arrombar' : jeito === 'macarico' ? 'fogo' : jeito === 'cortar' ? 'tranca' : 'arrombar', c.x, c.z, o.k, j, { alcance: J.ruido }); else barulho(sim, 'tranca', c.x, c.z, o.k, j, { alcance: J.ruido });
    sim.corpo.gastar(J.folego, J.folego * 9); sim.habilidades.usar(J.nivel || 'mecanica', jeito === 'gazua' ? 0.35 : 0.06, classe === 'madeira' ? 0.3 : 0.6); if (f && J.gasta) sim.itens.desgastar(f, J.gasta); if (jeito === 'macarico' && f) { f.gas = casas(Math.max(0, (f.gas ?? 1) - J.gas)); sim.itens.mexeu(); if (classe === 'reforcada' && s.chance(J.fogo)) sim.fogo.acender(o.x, o.z, o.k, 0.35, 'macarico'); }
    if (jeito === 'gazua') return this.#gazua(o, J, classe, f, nv, jeitoso, s); if (jeito === 'cortar' && (o.corrente || o.cadeado)) { sim.mundo.mudar(o, { corrente: 0, cadeado: false }); this.diz('portas.cortou'); if (!o.tabuas && !o.chapa) this.ceder(o, jeito); return false; }
    let tira = s.entre(...J.tira[classe]) * (1 + nv * (J.por_nivel || 0)) * jeitoso; if (jeito === 'marreta' && f && sim.itens.tem(f, 'machado')) tira *= J.machado[classe] ?? 1; const junto = jeito === 'ombro' || jeito === 'pe' ? this.ajudantes(o) : [], contra = jeito === 'ombro' || jeito === 'pe' ? this.atras(o).length : 0; if (BRUTOS.has(jeito)) tira *= sim.corpo.fatores().forca || 1; tira *= 1 + junto.length * b.ajuda.soma; tira *= Math.max(b.contra.minimo, 1 - contra * b.contra.tira);
    for (const a of junto) sim.eventos.emitir('gesto', { quem: a, acao: 'empurrar', dur: 0.7 }); if (contra && this.seguidas === 1) this.diz('portas.empurram', 'medo'); this.#machuca(J, jeito, classe, s); sim.eventos.emitir('porta:forcada', { obj: o, jeito, x: c.x, z: c.z, k: o.k, quem: j }); this.#alarme(o, jeito, s);
    // tábua e chapa vêm antes do fecho
    if (o.tabuas || o.chapa) { sim.construcao.danificar(o, tira * 0.9, j, 'marreta'); return !o.quebrada && !!(o.tabuas || o.chapa || o.trancada); }
    sim.eventos.emitir('objeto:golpe', { obj: o, dano: casas(tira), quem: j, tipo: jeito === 'cortar' || jeito === 'macarico' ? 'corte' : 'batida' }); const cheio = b.classes[classe].fecho + (o.ferrolho || 0) + (o.escora || 0) + (o.corrente || 0), tinha = Number.isFinite(o.fecho) ? o.fecho : cheio, resta = casas(tinha - tira); if (resta <= 0) { this.ceder(o, jeito); return false; } sim.mundo.mudar(o, { fecho: resta });
    for (const [lim, k] of [[0.6, 1], [0.25, 2]]) if (tinha / cheio > lim && resta / cheio <= lim) this.diz(`portas.cede.${sim.dados.moveis[o.tipo].material === 'metal' ? 'ferro.' : ''}${k}`); if (classe === 'reforcada' && jeito === 'ombro' && this.seguidas === 3 && resta / cheio > 0.6) this.diz('portas.ombro_inutil'); return true;
  }
  #gazua(o, J, classe, f, nv, jeitoso, s) {
    const { sim } = this, improviso = f.tipo === 'arame'; if (s.chance(limitar((J.chance[classe] + nv * J.por_nivel) * jeitoso * (improviso ? J.arame : 1) * (this.#claro() ? 1 : 0.7), 0.02, 0.96))) { sim.mundo.mudar(o, { trancada: false }); sim.portas.mudar(o, true); this.diz('portas.gazua.abriu'); sim.eventos.emitir('porta:abriu', { obj: o, jeito: 'gazua' }); return false; }
    if (s.chance(J.parte_de * (1 - nv * 0.06) * (improviso ? 1.8 : 1))) { this.#gastarUm(f, improviso ? 0.2 : 1); this.diz('portas.gazua.partiu'); return !!this.ferramenta('gazua'); } if (this.seguidas === 3 && J.chance[classe] < 0.2 && nv < 3) this.diz('portas.gazua.dificil'); return true;
  }
  #gastarUm(i, n) { const I = this.sim.itens, q = casas((i.qtd || 1) - n); if (q > 0.01) { i.qtd = q; I.mexeu(); } else I.tirar(i); }
  #claro() { const { sim } = this, j = sim.jogador; return (sim.energia.claridade?.(j.x, j.z, j.k) ?? 1) > 0.18 || [j.maos.dir, j.maos.esq].some((i) => i?.aceso); }
  #machuca(J, jeito, classe, s) {
    const { sim } = this, j = sim.jogador; let p = J.machuca?.[classe] || 0; if (jeito === 'pe' && !j.vestindo?.pes) p += J.descalco; if (!p || !s.chance(p)) return; const vidro = classe === 'vidro'; sim.saude.ferir(j, { parte: vidro && jeito === 'ombro' ? 'braco' : J.parte, tipo: vidro ? 'corte' : 'contusao', gravidade: s.entre(0.08, vidro ? 0.35 : 0.22), sujo: vidro ? 0.2 : 0, origem: 'porta' }); this.diz(vidro ? 'portas.cortei' : jeito === 'pe' ? 'portas.doi_pe' : 'portas.doi_ombro', 'corpo');
  }
  /** O fecho cedeu: a porta abre, fica marcada e não tranca mais até alguém consertar. */
  ceder(o, jeito) {
    const { sim, b } = this, m = sim.mundo, j = sim.jogador, c = m.centro(o), classe = this.classe(o), cheia = sim.construcao.dano?.max(o) ?? sim.dados.moveis[o.tipo].vida, dano = b.dano_folha[jeito] ?? 0.2, perto = this.atras(o); if (jeito === 'carro' || (classe === 'vidro' && jeito !== 'alavanca')) { m.mudar(o, { trancada: false, tabuas: 0, chapa: 0 }); sim.construcao.danificar(o, cheia * 20, j, 'marreta'); } else { m.mudar(o, { trancada: false, escora: 0, ferrolho: 0, corrente: 0, cadeado: false, fecho: 0, semFecho: jeito !== 'cortar', vida: Math.max(1, casas((o.vida ?? cheia) - cheia * dano)) }); sim.portas.mudar(o, true); if (sim.dados.moveis[o.tipo].material === 'madeira') barulho(sim, 'quebra_madeira', c.x, c.z, o.k, j, { alcance: b.jeitos[jeito].ruido }); }
    this.diz(perto.length ? 'portas.abriu.com_eles' : `portas.abriu.${jeito}`, perto.length ? 'medo' : 'mundo'); sim.eventos.emitir('porta:abriu', { obj: o, jeito }); sim.cronica?.registrar?.(t('portas.cronica', { jeito: t(`portas.op.${jeito}`).toLowerCase() }), 0.12, { tipo: 'arrombou' });
    // de ombro, o corpo vai junto; com alguém atrás, os dois se encontram
    if (jeito === 'ombro' && sim.sementes.para('portas').chance(b.jeitos.ombro.tropeca)) { const l = sim.portas.ladoDoJogador(o), x = Math.floor(j.x) + DX[l], z = Math.floor(j.z) + DZ[l], k = m.camadaPerto(x, z, m.altura(j.x, j.z, j.k)); if (Number.isFinite(m.altura(x, z, k)) && !m.solido(x, z, k)) sim.eventos.emitir('gesto', { quem: j, acao: 'atingido', dur: 0.6 }); }
    if (jeito === 'pe' && perto[0]) { const d = Math.hypot(perto[0].x - j.x, perto[0].z - j.z) || 1; sim.serenados.empurrar?.(perto[0], (perto[0].x - j.x) / d, (perto[0].z - j.z) / d, 1); }
    if (jeito === 'carro') { const v = this.carro(o), f = this.ferramenta('carro'); if (v?.pecas?.para_choque !== undefined) v.pecas.para_choque = Math.max(0, v.pecas.para_choque - b.jeitos.carro.amassa); if (f && sim.sementes.para('portas').chance(b.jeitos.carro.corda)) { sim.itens.tirar(f); this.diz('portas.corda_partiu'); } }
  }
  // ---- carga ---------------------------------------------------------------------------------------------------------
  motivoCarga(o) { if (!this.classe(o)) return t('base.motivo.nao_e_porta'); if (!this.#perto(o)) return t('motivo.longe'); if (o.quebrada) return t('motivo.quebrada'); if (o.aberta) return t('base.motivo.ja_aberta'); if (this.cargas.some((q) => q.obj === o.id)) return t('portas.motivo.ja_tem_carga'); return this.sim.itens.todosDoJogador().some((i) => i.tipo === 'carga_porta') ? null : t('portas.motivo.falta.carga'); }
  porCarga(o) { const { sim, b } = this, c = sim.mundo.centro(o); sim.acoes.comecar({ nome: t('portas.fazendo.carga'), segundos: b.carga.por_s, pose: 'agachar_mexer', alvo: c, aoFim: () => { if (this.motivoCarga(o)) return; const i = sim.itens.todosDoJogador().find((q) => q.tipo === 'carga_porta'); this.#gastarUm(i, 1); this.cargas.push({ obj: o.id, x: c.x, z: c.z, k: o.k, falta: b.carga.pavio_s, bip: 0 }); this.diz('portas.carga.posta', 'medo'); } }); }
  #estourar(q) {
    const { sim, b } = this, o = sim.mundo.objetos.get(q.obj), j = sim.jogador, d = Math.hypot(j.x - q.x, j.z - q.z); if (o && existe(sim, o) && !o.quebrada) { sim.mundo.mudar(o, { trancada: false, tabuas: 0, chapa: 0, grade: false, corrente: 0, escora: 0, ferrolho: 0, cofre: undefined }); sim.construcao.danificar(o, 99999, j, 'explosao'); }
    sim.fogo.gas.explodir(q.x, q.z, q.k, b.carga.forca, 'carga', j); barulho(sim, 'explosao', q.x, q.z, q.k, j, { alcance: b.carga.ruido }); sim.eventos.emitir('porta:abriu', { obj: o, jeito: 'carga' }); if (j.vivo) this.diz(d < b.carga.longe_m ? 'portas.carga.perto' : 'portas.carga.longe', 'medo');
  }
  // ---- alarme de loja -------------------------------------------------------------------------------------------------
  /** Loja com luz ainda tem alarme. Grampo, corte e maçarico não disparam; desligar a luz cala. */
  #alarme(o, jeito, s) { const { sim } = this, A = this.b.alarme; if (o.alarmeVisto || A.mudo.includes(jeito)) return; const c = sim.mundo.centro(o); let p = null; for (let l = 0; l < 4 && !p; l++) p = sim.mundo.predio(Math.floor(c.x) + DX[l], Math.floor(c.z) + DZ[l], o.k); o.alarmeVisto = true; if (!p || !A.predios.includes(p.tipo) || !this.#luz(o) || !s.chance(A.chance)) return; this.alarmes.push({ x: c.x, z: c.z, k: o.k, lado: o.lado, ate: A.dura_s, t: 0 }); this.diz('portas.alarme', 'medo'); sim.eventos.emitir('porta:alarme', { x: c.x, z: c.z, k: o.k }); }
  #luz(o) { const e = this.sim.energia, x = Math.floor(o.x), z = Math.floor(o.z); return !!(e.temEnergia(x, z, o.k) || e.temEnergia(x + DX[o.lado], z + DZ[o.lado], o.k) || e.temEnergia(x + DX[OPOSTO[o.lado]], z + DZ[OPOSTO[o.lado]], o.k)); }
  passo(dt) {
    const { sim } = this; if (this.cargas.length) for (const q of [...this.cargas]) { q.falta -= dt; q.bip -= dt; if (q.bip <= 0) { q.bip = q.falta < 3 ? 0.3 : 0.9; barulho(sim, 'aviso_celular', q.x, q.z, q.k, null, { alcance: 9 }); } if (q.falta <= 0) { this.cargas.splice(this.cargas.indexOf(q), 1); this.#estourar(q); } }
    if (this.alarmes.length) for (const a of [...this.alarmes]) { a.ate -= dt; a.t -= dt; if (a.ate <= 0 || !this.#luz(a)) { this.alarmes.splice(this.alarmes.indexOf(a), 1); if (a.ate > 0) this.diz('portas.alarme_calou'); continue; } if (a.t <= 0) { a.t = this.b.alarme.cada_s; barulho(sim, 'alarme', a.x, a.z, a.k, null, { alcance: this.b.alarme.ruido }); } }
  }
  /** Chama do maçarico e luzinha da carga, para quem desenha. */
  luzes() { const l = []; if (this.brilho && this.brilho.ate > this.sim.segundos) { const y = this.sim.mundo.altura(this.brilho.x, this.brilho.z, this.brilho.k) || 0; l.push({ id: 'luz_macarico', tipo: 'macarico', x: this.brilho.x, y: y + 1.1, z: this.brilho.z, k: this.brilho.k, cor: '#9fd0ff', alcance: 7, forca: 1.1, ang: 0, abertura: 0, pisca: true }); } for (const q of this.cargas) if (q.bip > (q.falta < 3 ? 0.15 : 0.6)) l.push({ id: `luz_carga_${q.obj}`, tipo: 'tela', x: q.x, y: (this.sim.mundo.altura(q.x, q.z, q.k) || 0) + 1.1, z: q.z, k: q.k, cor: '#ff2a1c', alcance: 4, forca: 0.9, ang: 0, abertura: 0, pisca: false }); return l; }
  salvar() { return { cargas: this.cargas, alarmes: this.alarmes }; }
  carregar(d) { const bom = (q) => q && [q.x, q.z, q.k].every(Number.isFinite); this.cargas = (d?.cargas || []).filter((q) => bom(q) && Number.isFinite(q.falta)).map((q) => ({ obj: String(q.obj), x: q.x, z: q.z, k: q.k, falta: q.falta, bip: 0 })); this.alarmes = (d?.alarmes || []).filter((q) => bom(q) && Number.isFinite(q.ate)).map((q) => ({ x: q.x, z: q.z, k: q.k, lado: q.lado | 0, ate: q.ate, t: 0 })); }
}
