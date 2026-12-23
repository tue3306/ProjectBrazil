// Suor, lama, sangue seco, dente, roupa suja, varal, menstruação e banheiro. Os dois últimos só existem se a partida pedir.
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { PISO } from '../world/tabelas.js';
import { PARTES_ROUPA } from './corpo_calor.js';
const FONTES = ['agua', 'banho', 'lavar', 'agua_poco', 'agua_bica', 'reservatorio'];
export const comecoDaHigiene = () => ({ sujeira: 0.06, suor: 0.05, banho: null, dentes: 0.1, dentesEm: null, cabelo: 0 });
const etiqueta = (sim, item, e) => !!sim.dados.itens[item?.tipo]?.etiquetas?.includes(e);
const marcas = (sim, o) => sim.dados.moveis[o.tipo]?.marcas || [];
const temMarca = (sim, o, lista) => { const m = marcas(sim, o); for (const x of lista) if (m.includes(x)) return true; return false; };
const perto = (sim, o, r = 2.2) => { const c = sim.mundo.centro(o), j = sim.jogador; return Math.hypot(c.x - j.x, c.z - j.z) < r && Math.abs(o.k - j.k) <= 1; };
const doJogador = (sim, e, bom = () => true) => sim.itens.todosDoJogador().find((i) => etiqueta(sim, i, e) && (i.usos === undefined || i.usos > 0) && bom(i));
export const ehRoupa = (sim, i) => etiqueta(sim, i, 'roupa') || etiqueta(sim, i, 'coberta');

// ---- estado ------------------------------------------------------------------------------------------------------
/** 0 limpo a 1 encardido: o que a pele carrega, já com o sangue seco. */
export const sujo = (b, c, j) => limitar(Math.max(c.higiene.sujeira, c.higiene.suor * 0.85) + (j.aparencia.sangue || 0) * 0.3, 0, 1);
/** O que os outros (e os serenados) sentem de longe. 0..1 */
export function odor(corpo) { const { b, c, sim } = corpo, q = b.higiene.odor, j = sim.jogador; let roupa = 0, n = 0; for (const p of PARTES_ROUPA) { const it = j.vestindo?.[p]; if (!it) continue; n++; roupa += Math.min(1, (it.sujo || 0) + (it.sangue || 0) * 0.8); } const fumo = c.fumou !== null && sim.tempo.minutos - c.fumou < 90 ? q.fumo : 0; return limitar(c.higiene.suor * q.suor + c.higiene.sujeira * q.sujeira + (j.aparencia.sangue || 0) * q.sangue + (n ? (roupa / n) * q.roupa : 0) + (c.molhado > 0.4 ? q.molhado : 0) + fumo + (c.ciclo?.vazou || 0) * q.vazou, 0, 1); }
export function minutoDaHigiene(corpo, m, suorL) {
  const { b, c, sim } = corpo, h = c.higiene, q = b.higiene, j = sim.jogador; const suaMais = 1 + corpo.efeito('suor'); h.suor = limitar(h.suor + suorL * q.suor_por_l * suaMais - q.suor_some_min * h.suor * 0.4, 0, 1); h.sujeira = limitar(h.sujeira + q.suja_min * (sim.mundo.comodo(j.x, j.z, j.k) ? 0.7 : 1.3) + suorL * 0.06, 0, 1); h.dentes = limitar(h.dentes + q.dentes.por_dia / 1440, 0, 1); h.cabelo = limitar(h.cabelo + 0.1 / 1440, 0, 1);
  for (const p of PARTES_ROUPA) { const it = j.vestindo?.[p]; if (!it) continue; it.sujo = limitar((it.sujo || 0) + q.roupa_suja_min + (p === 'tronco' || p === 'casaco' ? suorL * q.roupa_suor_l * suaMais : suorL * 0.06), 0, 1); }
  if (m % 20 === 0) { const s = sujo(b, c, j); j.aparencia.sujeira = Math.round(s * 50) / 50; const n = corpo.nivelDe('higiene', s); if (n >= 2) sim.mente.abalar({ estresse: (q.nojo_h / 3) * (n - 1) * 0.5 * Math.max(0.2, 1 + corpo.efeito('cheiro_incomoda')), motivo: t('corpo.causa.sujeira') }); if (n >= 2) corpo.falar(j.aparencia.sangue > 0.45 ? 'corpo.higiene.sangue' : `corpo.higiene.${n}`, 'higiene', 1); }
  if (m % 1440 === 540 && h.dentesEm !== null) { const dias = (m - h.dentesEm) / 1440; if (dias > q.dentes.dor_dias && c.dores.dente.p < 0.2 && sim.sementes.para('corpo').chance(q.dentes.dor_chance_dia * (dias / q.dentes.dor_dias))) { c.dores.dente.p = 0.45; c.dores.dente.causa = 'dente'; corpo.falar('corpo.dente.doi', 'dente', 3); } }
  if (c.ciclo) minutoDoCiclo(corpo, m); if (c.banheiro) minutoDoBanheiro(corpo, m);
}
export function sujar(corpo, quanto, tipo = 'terra') { const { c, sim } = corpo, h = c.higiene; h.sujeira = limitar(h.sujeira + quanto, 0, 1); if (tipo === 'sangue') sim.jogador.aparencia.sangue = limitar((sim.jogador.aparencia.sangue || 0) + quanto, 0, 1); for (const p of ['pernas', 'pes', 'tronco']) { const it = sim.jogador.vestindo?.[p]; if (it) { it.sujo = limitar((it.sujo || 0) + quanto * 0.6, 0, 1); if (tipo === 'sangue') it.sangue = limitar((it.sangue || 0) + quanto * 0.7, 0, 1); } } corpo.mudou(); }

// ---- água --------------------------------------------------------------------------------------------------------
const PISOS_AGUA = new Set([PISO.agua_rasa, PISO.agua_funda]);
export function aguaNoChao(sim, x, z, k) { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (PISOS_AGUA.has(sim.mundo.piso(x + a, z + b, k))) return true; return false; }
/** De onde sai a água deste pedido: { litros, turva, quimica, tratada, salgada, quente, tipo, tirar(l) } ou null */
export function fonteDaAgua(sim, { obj, item, x, z }) {
  if (item?.liquido) { const l = item.liquido; return (l.tipo ?? 'agua') === 'agua' ? { ...l, tipo: 'balde', tirar: (n) => sim.itens.gastar(item, n) } : null; }
  if (obj) { const a = sim.agua.em(obj); if (!a || !(a.litros > 0)) return null; const quente = marcas(sim, obj).includes('banho') && marcas(sim, obj).includes('eletrico') && sim.energia.renderia(obj) > 0.5; return { ...a, quente, tipo: marcas(sim, obj).includes('banho') ? 'chuveiro' : 'bica', tirar: (n) => sim.agua.tirar?.(obj, n) }; }
  const j = sim.jogador, xa = Math.floor(x ?? j.x), za = Math.floor(z ?? j.z); if (!aguaNoChao(sim, xa, za, j.k)) return null; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const r = sim.agua.naCelula(xa + a, za + b, j.k); if (r) return { ...r, tipo: 'rio', tirar: () => {} }; } return null;
}
const modoDe = (sim, { obj, item, modo }) => modo || (item ? 'caneca' : obj ? (marcas(sim, obj).includes('banho') ? 'banho' : /^pia/.test(obj.tipo) ? 'rosto' : 'caneca') : 'banho');

function limpar(corpo, tira, f, q, sabao) {
  const { c, sim } = corpo, h = c.higiene, j = sim.jogador; const k = limitar(tira * (sabao ? 1 : corpo.b.higiene.banho.sem_sabao) * (f.turva > 0.4 ? 0.8 : 1), 0, 1); const sangue = j.aparencia.sangue || 0;
  h.sujeira *= 1 - k; h.suor *= 1 - Math.min(1, k * 1.1); h.cabelo *= 1 - k * 0.8; j.aparencia.sangue = sangue * (1 - k); if (j.aparencia.sangue < 0.03) j.aparencia.sangue = 0; j.aparencia.sujeira = Math.round(sujo(corpo.b, c, j) * 50) / 50; if (c.ciclo) c.ciclo.vazou *= 1 - k;
  if (sangue > 0.25 && q.litros_min) sim.eventos.emitir('sangue', { x: j.x, y: j.y + 0.02, z: j.z, k: j.k, dx: 0, dz: 0, qtd: Math.min(0.5, sangue * 0.5), tipo: 'poca', ser: j }); return sangue;
}
export function ligarHigiene(corpo) {
  const { sim } = corpo, { comandos, interacoes, acoes } = sim; const B = () => corpo.b.higiene; const livre = (s) => (s.jogador.dormindo ? t('corpo.motivo.dormindo') : s.acoes.atual ? t('motivo.ocupado') : null);
  const agua = (s, a, precisa) => { if (a.obj && !perto(s, a.obj)) return t('motivo.longe'); const f = fonteDaAgua(s, a); if (!f) return t(a.obj ? 'corpo.motivo.sem_agua' : 'corpo.motivo.sem_agua_aqui'); if (f.litros < precisa) return t('corpo.motivo.pouca_agua'); if (f.quimica > 0.35) return t('corpo.motivo.agua_quimica'); return null; };
  comandos.registrar('Lavar', {
    validar: (s, a) => { const q = B()[modoDe(s, a)]; if (!q) return t('corpo.motivo.sem_agua'); return livre(s) || agua(s, a, q.litros_min || q.litros); },
    executar: (s, a) => {
      const modo = modoDe(s, a), q = B()[modo]; const c = a.obj ? s.mundo.centro(a.obj) : null;
      acoes.comecar({ nome: t(`corpo.fazendo.${modo}`), segundos: q.segundos, pose: 'mexer', alvo: c, som: { tipo: 'agua', cada: 2 }, aoFim: () => {
        const f = fonteDaAgua(s, a); if (!f) return corpo.falar('corpo.banho.acabou', 'banho', 3); const usa = Math.min(q.litros, f.litros); f.tirar(usa); const sabao = doJogador(s, 'sabao'); if (sabao && modo !== 'rosto') s.itens.gastar(sabao, 1); const sangue = limpar(corpo, q.tira * limitar(usa / q.litros + 0.25, 0, 1), f, q, !!sabao); const est = corpo.c;
        if (modo === 'rosto') { est.refrescou = Math.floor(s.tempo.minutos) + q.acorda_min; corpo.falar(sangue > 0.3 ? 'corpo.banho.sangue' : 'corpo.banho.rosto', 'banho', 2); corpo.mudou(); return; }
        est.higiene.banho = Math.floor(s.tempo.minutos); est.pele = Math.max(est.pele, q.molha); const ar = corpo.meio.ar; const frio = !f.quente && ar < 21; if (f.quente) { est.temp = Math.min(37.4, est.temp + 0.25); corpo.aliviarDores(0.25); } else est.temp = Math.max(est.temp - B().banho.esfria_w * limitar((27 - ar) / 12, 0, 1.4), 33); if (frio) est.folego = Math.max(0, est.folego - 0.3);
        s.mente.aliviar({ estresse: q.estresse * (frio ? 0.4 : f.quente ? 1.5 : 1), tristeza: q.tristeza * (frio ? 0.4 : 1) }); corpo.falar(sangue > 0.3 ? 'corpo.banho.sangue' : f.quente ? 'corpo.banho.quente' : frio ? 'corpo.banho.gelado' : modo === 'caneca' ? 'corpo.banho.caneca' : f.tipo === 'rio' ? 'corpo.banho.rio' : 'corpo.banho.bom', 'banho', 3); corpo.mudou();
      } });
    },
  });
  comandos.registrar('EscovarDentes', {
    validar: (s, { item }) => { const e = item || doJogador(s, 'dente'); if (!e || !etiqueta(s, e, 'dente')) return t('corpo.motivo.sem_escova'); if (e.usos !== undefined && e.usos <= 0) return t('corpo.motivo.escova_gasta'); return livre(s); },
    executar: (s, { item }) => { const e = item || doJogador(s, 'dente'), q = B().dentes; acoes.comecar({ nome: t('corpo.fazendo.dentes'), segundos: q.segundos, parado: false, pose: 'comer', aoFim: () => { const h = corpo.c.higiene; s.itens.gastar(e, 1); const ruim = corpo.falta('micro') > 0.6; h.dentes = 0.05; h.dentesEm = Math.floor(s.tempo.minutos); if (corpo.c.dores.dente.p > 0) corpo.c.dores.dente.p *= 0.9; corpo.falar(ruim ? 'corpo.dente.sangra' : 'corpo.dente.limpo', 'dente', 2); s.mente.aliviar({ estresse: 0.015, tristeza: 0.01 }); corpo.mudou(); } }); },
  });
  const sujas = (s, uma) => (uma ? [uma] : s.itens.todosDoJogador().filter((i) => ehRoupa(s, i) && ((i.sujo || 0) > 0.12 || (i.sangue || 0) > 0.05 || i.mofo)));
  comandos.registrar('LavarRoupa', {
    validar: (s, a) => { const l = sujas(s, a.roupa); if (a.roupa && !ehRoupa(s, a.roupa)) return t('corpo.motivo.nao_e_roupa'); if (!l.length) return t('corpo.motivo.nada_sujo'); return livre(s) || agua(s, a, B().roupa.litros * 0.5); },
    executar: (s, a) => {
      const l = sujas(s, a.roupa), q = B().roupa; const c = a.obj ? s.mundo.centro(a.obj) : null; for (const peca of l) acoes.comecar({ nome: t('corpo.fazendo.roupa', { nome: t(s.dados.itens[peca.tipo].nome).toLowerCase() }), segundos: q.segundos, pose: 'mexer', alvo: c, som: { tipo: 'agua', cada: q.som_cada }, aoFim: () => {
        const f = fonteDaAgua(s, a); if (!f || f.litros < 1) { corpo.falar('corpo.banho.acabou', 'banho', 3); return; } f.tirar(Math.min(q.litros, f.litros)); const sabao = doJogador(s, 'sabao'); if (sabao) s.itens.gastar(sabao, 1); const k = (sabao ? q.sabao : q.sem_sabao) * (f.turva > 0.4 ? 0.7 : 1); const tinha = peca.sangue || 0; peca.sujo = (peca.sujo || 0) * (1 - k); peca.sangue = tinha * (1 - k * 0.93); if (tinha > 0.3) peca.mancha = Math.max(peca.mancha || 0, q.mancha + tinha * 0.2); delete peca.mofo; peca.umid = q.umida; corpo.falar(tinha > 0.3 ? 'corpo.roupa.sangue' : sabao ? 'corpo.roupa.limpa' : 'corpo.roupa.sem_sabao', 'roupa', 2); corpo.mudou(); s.eventos.emitir('item:usou', { item: peca });
      } });
    },
  });
  // ---- varal ----
  const roupaDoVaral = (o) => (Array.isArray(o.roupa) ? o.roupa : []); // na laje dos outros, roupa é só um número: enfeite
  const paraEstender = (s, uma) => (uma ? [uma] : s.itens.todosDoJogador().filter((i) => ehRoupa(s, i) && (i.umid || 0) > 0.15 && !Object.values(s.jogador.vestindo).includes(i)));
  comandos.registrar('EstenderRoupa', {
    validar: (s, { obj, item }) => { if (!obj || !marcas(s, obj).includes('secar')) return t('corpo.motivo.sem_varal'); if (!perto(s, obj, 2.8)) return t('motivo.longe'); if (roupaDoVaral(obj).length >= B().varal.cabe) return t('corpo.motivo.varal_cheio'); if (!paraEstender(s, item).length) return t('corpo.motivo.nada_molhado'); return livre(s); },
    executar: (s, { obj, item }) => { const l = paraEstender(s, item).slice(0, B().varal.cabe - roupaDoVaral(obj).length); for (const p of l) acoes.comecar({ nome: t('corpo.fazendo.estender'), segundos: B().varal.segundos, pose: 'mexer', alvo: s.mundo.centro(obj), aoFim: () => { if (!s.mundo.objetos.has(obj.id) || !corpo.tirarDoJogador(p)) return; p.varalEm = Math.floor(s.tempo.minutos); s.mundo.mudar(obj, { roupa: [...roupaDoVaral(obj), p] }); corpo.varais.set(obj.id, Math.floor(s.tempo.minutos)); corpo.mudou(); } }); },
  });
  comandos.registrar('RecolherRoupa', {
    validar: (s, { obj }) => (!obj || !roupaDoVaral(obj).length ? t('corpo.motivo.varal_vazio') : !perto(s, obj, 2.8) ? t('motivo.longe') : livre(s)),
    executar: (s, { obj }) => { acoes.comecar({ nome: t('corpo.fazendo.recolher'), segundos: B().varal.segundos * 1.5, pose: 'mexer', alvo: s.mundo.centro(obj), aoFim: () => { const l = roupaDoVaral(obj); let molhada = false, mofo = false, seca = 0; for (const p of l) { delete p.varalEm; if ((p.umid || 0) > 0.15) molhada = true; else seca++; if (p.mofo) mofo = true; s.itens.dar(p); } s.mundo.mudar(obj, { roupa: [] }); corpo.varais.delete(obj.id); corpo.falar(mofo ? 'corpo.varal.mofo' : molhada ? 'corpo.varal.umida' : 'corpo.varal.seca', 'varal', 2); if (seca && !mofo) s.mente.aliviar({ tristeza: 0.01, estresse: 0.02 }); corpo.mudou(); } }); },
  });
  // ---- só se a partida pedir ----
  comandos.registrar('UsarAbsorvente', {
    validar: (s, { item }) => (!corpo.c.ciclo ? t('corpo.motivo.nao_preciso') : !item || !etiqueta(s, item, 'absorvente') ? t('corpo.motivo.sem_absorvente') : corpo.c.ciclo.dia >= corpo.b.ciclo.sangra_dias ? t('corpo.motivo.nao_preciso') : livre(s)),
    executar: (s, { item }) => { const q = corpo.b.ciclo; acoes.comecar({ nome: t('corpo.fazendo.absorvente'), segundos: q.segundos, pose: 'mexer', aoFim: () => { const coletor = item.tipo === 'coletor'; if (!coletor) s.itens.gastar(item, 1); corpo.c.ciclo.ate = Math.floor(s.tempo.minutos) + (coletor ? q.coletor_h : q.absorvente_h) * 60; corpo.falar('corpo.ciclo.trocou', 'ciclo', 2); corpo.mudou(); } }); },
  });
  comandos.registrar('UsarBanheiro', {
    validar: (s, { obj, item }) => { const w = corpo.c.banheiro; if (!w) return t('corpo.motivo.nao_preciso'); if (w.bexiga < 0.15 && w.intestino < 0.3) return t('corpo.motivo.sem_vontade'); if (obj && !perto(s, obj)) return t('motivo.longe'); if (!obj && !item && s.mundo.comodo(s.jogador.x, s.jogador.z, s.jogador.k)) return t('corpo.motivo.dentro_nao'); return livre(s); },
    executar: (s, { obj, item }) => {
      const q = corpo.b.banheiro, w = corpo.c.banheiro, grande = w.intestino >= 0.3; acoes.comecar({ nome: t('corpo.fazendo.banheiro'), segundos: q.segundos[grande ? 1 : 0], pose: 'sentado', alvo: obj ? s.mundo.centro(obj) : null, aoFim: () => {
        const e = corpo.c.banheiro; if (!e) return; const papel = grande && doJogador(s, 'papel', (i) => i.tipo === 'papel_higienico' || i.tipo === 'jornal'); if (papel) s.itens.gastar(papel, 1); let limpo = true; e.bexiga = 0; if (grande) e.intestino = 0; if (grande && !papel) { corpo.c.higiene.sujeira = limitar(corpo.c.higiene.sujeira + q.sem_papel, 0, 1); limpo = false; }
        if (obj && marcas(s, obj).includes('agua_vaso')) { const a = s.agua.em(obj); if (a && a.litros >= q.descarga_l) { s.agua.tirar?.(obj, q.descarga_l); } else { s.mundo.mudar(obj, { sujo: limitar((obj.sujo || 0) + (grande ? 0.3 : 0.1), 0, 1) }); corpo.falar('corpo.banheiro.sem_descarga', 'banheiro', 2); return corpo.mudou(); } } else { corpo.c.higiene.sujeira = limitar(corpo.c.higiene.sujeira + (item ? q.balde : obj ? 0 : q.mato), 0, 1); if (item) item.dejeto = (item.dejeto || 0) + (grande ? 1 : 0.3); else descartar(corpo, grande ? 1 : 0.25, obj ? corpo.b.dejeto.fossa : 1); } s.mente.aliviar({ estresse: 0.03 }); corpo.falar(limpo ? 'corpo.banheiro.bem' : 'corpo.banheiro.sem_papel', 'banheiro', 2); corpo.mudou();
      } });
    },
  });
  comandos.registrar('EsvaziarBalde', {
    validar: (s, { item }) => (!item || !(item.dejeto > 0) ? t('corpo.motivo.balde_vazio') : s.mundo.comodo(s.jogador.x, s.jogador.z, s.jogador.k) ? t('corpo.motivo.dentro_nao') : livre(s)),
    executar: (s, { item }) => { acoes.comecar({ nome: t('corpo.fazendo.esvaziar'), segundos: 4, pose: 'agachar_mexer', aoFim: () => { descartar(corpo, item.dejeto, corpo.b.dejeto.balde); item.dejeto = 0; corpo.falar('corpo.banheiro.esvaziou', 'banheiro', 2); corpo.mudou(); } }); },
  });

  interacoes.registrar((s, a) => {
    const c = corpo.c; if (!c.higiene) return null; const l = [];
    if (a.tipo === 'objeto') {
      const o = a.obj, m = s.dados.moveis[o.tipo]?.marcas; if (!m) return null;
      if (temMarca(s, o, FONTES)) { const banho = m.includes('banho'); if (banho) l.push({ texto: t('corpo.acao.banho'), comando: 'Lavar', args: { obj: o, modo: 'banho' }, prioridade: 6 }); else { if (!/^pia/.test(o.tipo)) l.push({ texto: t('corpo.acao.caneca'), comando: 'Lavar', args: { obj: o, modo: 'caneca' }, prioridade: 2 }); l.push({ texto: t('corpo.acao.rosto'), comando: 'Lavar', args: { obj: o, modo: 'rosto' }, prioridade: 3 }); if (doJogador(s, 'dente')) l.push({ texto: t('corpo.acao.dentes'), comando: 'EscovarDentes', args: {}, prioridade: 2 }); } if (!banho && sujas(s).length) l.push({ texto: t('corpo.acao.roupa'), comando: 'LavarRoupa', args: { obj: o }, prioridade: m.includes('lavar') ? 7 : 1 }); }
      if (m.includes('secar')) { if (roupaDoVaral(o).length) l.push({ texto: t('corpo.acao.recolher', { n: roupaDoVaral(o).length }), comando: 'RecolherRoupa', args: { obj: o }, prioridade: 8 }); if (paraEstender(s).length) l.push({ texto: t('corpo.acao.estender'), comando: 'EstenderRoupa', args: { obj: o }, prioridade: 7 }); }
      if (c.banheiro && (m.includes('agua_vaso') || m.includes('fossa'))) l.push({ texto: t('corpo.acao.banheiro'), comando: 'UsarBanheiro', args: { obj: o }, prioridade: 9 });
    } else if (a.tipo === 'item') {
      const i = a.item; if (etiqueta(s, i, 'dente')) l.push({ texto: t('corpo.acao.dentes'), comando: 'EscovarDentes', args: { item: i }, prioridade: 5 }); if (c.ciclo && etiqueta(s, i, 'absorvente')) l.push({ texto: t('corpo.acao.absorvente'), comando: 'UsarAbsorvente', args: { item: i }, prioridade: 5 }); if (i.liquido && (i.liquido.tipo ?? 'agua') === 'agua' && i.liquido.litros >= B().caneca.litros_min) l.push({ texto: t('corpo.acao.caneca'), comando: 'Lavar', args: { item: i, modo: 'caneca' }, prioridade: 1 }); if (c.banheiro && i.tipo === 'balde') l.push({ texto: t('corpo.acao.banheiro_balde'), comando: 'UsarBanheiro', args: { item: i }, prioridade: 1 }); if (i.dejeto > 0) l.push({ texto: t('corpo.acao.esvaziar'), comando: 'EsvaziarBalde', args: { item: i }, prioridade: 6 });
    } else if (a.tipo === 'celula' && a.k === s.jogador.k) { if (aguaNoChao(s, a.x, a.z, a.k)) { l.push({ texto: t('corpo.acao.banho_rio'), comando: 'Lavar', args: { x: a.x, z: a.z, modo: 'banho' }, prioridade: 2 }); if (sujas(s).length) l.push({ texto: t('corpo.acao.roupa'), comando: 'LavarRoupa', args: { x: a.x, z: a.z }, prioridade: 1 }); } if (c.banheiro && c.banheiro.bexiga > 0.4 && !s.mundo.comodo(a.x, a.z, a.k)) l.push({ texto: t('corpo.acao.banheiro_mato'), comando: 'UsarBanheiro', args: {}, prioridade: 1 }); }
    return l;
  });
}
// ---- varal: a roupa seca ou molha conforme o tempo ------------------------------------------------------------------
/** minutos: quanto tempo passou (10 no ritmo normal; muito mais quando se volta de longe). */
export function secarVaral(corpo, o, minutos, agora) {
  const { sim, b } = corpo, q = b.higiene.varal, a = sim.clima.agora(o.x + 1, o.z), coberto = sim.mundo.coberto(o.x, o.z, o.k); const ar = sim.clima.temperaturaEm(o.x, o.z, o.k), um = sim.clima.umidadeEm(o.x, o.z, o.k); const chuva = coberto ? 0 : a.chuva || 0; const seca = q.seca_min * Math.max(0.05, 1.12 - um) * (1 + (a.vento?.forca || 0) * 2.2 * (coberto ? 0.3 : 1)) * limitar(1 + (ar - 20) * 0.04, 0.4, 2) * (coberto ? q.coberto : 1 + (a.sol || 0) * 0.9); let secou = false;
  for (const p of o.roupa) { const antes = p.umid || 0; p.umid = limitar(antes + (chuva * q.molha_min - (chuva > 0.05 ? 0 : seca)) * minutos, 0, 1); if (antes > q.seco && p.umid <= q.seco) { secou = true; if (p.umid < 0.02) p.umid = 0; } if (p.umid > 0.35 && p.varalEm !== undefined && agora - p.varalEm > q.mofa_h * 60 && !p.mofo) { p.mofo = true; p.sujo = Math.max(p.sujo || 0, 0.3); } } return secou;
}
// ---- menstruação (opcional) -----------------------------------------------------------------------------------------
function minutoDoCiclo(corpo, m) {
  const { b, c, sim } = corpo, y = c.ciclo, q = b.ciclo; if (m % 1440 === 0) { y.dia = (y.dia + 1) % q.dias; if (y.dia === 0) corpo.falar('corpo.ciclo.comecou', 'ciclo', 3); } const sangrando = y.dia < q.sangra_dias; const alvo = sangrando && y.dia < q.colica_dias ? q.colica * y.forca * (corpo.meio.pertoDoFogo || c.temp > 37.3 ? 1 - q.calor_alivia : 1) : 0; c.dores.colica.p += (alvo - c.dores.colica.p) * 0.02; c.dores.colica.causa = 'colica';
  if (sangrando && m > y.ate) { y.vazou = limitar(y.vazou + q.suja_h / 60, 0, 1); if (m % 30 === 0) { const p = sim.jogador.vestindo?.pernas; if (p) { p.sangue = limitar((p.sangue || 0) + 0.02, 0, 1); p.sujo = limitar((p.sujo || 0) + 0.02, 0, 1); } corpo.falar('corpo.ciclo.trocar', 'ciclo', 1); } } else if (y.vazou > 0) y.vazou = Math.max(0, y.vazou - 0.0004);
}
// ---- banheiro (opcional) --------------------------------------------------------------------------------------------
function minutoDoBanheiro(corpo, m) {
  const { b, c, sim } = corpo, w = c.banheiro, q = b.banheiro;
  if (w.bexiga >= q.acidente || w.intestino >= q.acidente) { if (sim.jogador.dormindo && w.bexiga < q.acidente * 1.1 && w.intestino < q.acidente * 1.1) { sim.sono.acordar('bexiga'); return; } w.bexiga = Math.min(w.bexiga, 0.1); if (w.intestino >= q.acidente) w.intestino = 0; sujar(corpo, 0.3); const p = sim.jogador.vestindo?.pernas; if (p) p.umid = Math.max(p.umid || 0, 0.6); sim.mente.abalar({ estresse: q.estresse, tristeza: 0.05, motivo: t('corpo.causa.acidente') }); corpo.falar('corpo.banheiro.acidente', 'banheiro', 3); }
}

// ---- dejeto mal descartado: estraga o poço dos outros e adoece a casa -------------------------------------------------
/** Anota onde ficou. forca: 1 no mato, menos numa fossa. */
function descartar(corpo, quanto, forca) { const { c, sim, b } = corpo, j = sim.jogador, l = c.dejetos; l.push({ x: Math.floor(j.x), z: Math.floor(j.z), m: Math.floor(sim.tempo.minutos), q: quanto * forca }); if (l.length > b.dejeto.guarda) l.shift(); }
/** Chance a mais de a água daqui fazer mal: soma do que foi deixado por perto e ainda não virou terra. */
export function dejetoPerto(corpo) { const { c, sim, b } = corpo, q = b.dejeto, j = sim.jogador; let v = 0; for (const d of c.dejetos) { const idade = (sim.tempo.minutos - d.m) / 60, dist = Math.hypot(d.x - j.x, d.z - j.z); if (idade < q.dura_h && dist < q.raio_m) v += d.q * (1 - idade / q.dura_h) * (1 - dist / q.raio_m); } return Math.min(1, v) * q.chance; }
/** De hora em hora: balde cheio dentro de casa é mosca, cheiro e barriga ruim. */
export function riscoDoDejeto(corpo, m) {
  const { c, sim, b } = corpo, q = b.dejeto, j = sim.jogador; if (!c.banheiro) return; c.dejetos = c.dejetos.filter((d) => m - d.m < q.dura_h * 60); let balde = 0; for (const i of sim.itens.todosDoJogador()) if (i.dejeto > 0) balde += i.dejeto; const comodo = sim.mundo.comodo(j.x, j.z, j.k); if (comodo) for (const o of sim.mundo.objetosPerto(j.x, j.z, 6, j.k)) if (o.tipo === 'item_chao' && o.item?.dejeto > 0) balde += o.item.dejeto; if (!balde) return;
  sim.mente.abalar({ estresse: 0.01 * Math.min(4, balde), motivo: t('corpo.causa.balde') }); corpo.falar('corpo.banheiro.balde', 'banheiro', 1); if (sim.sementes.para('corpo').chance(q.balde_risco_h * Math.min(q.balde_cheio, balde) * (1 - limitar(corpo.efeito('estomago'), -0.9, 0.9)))) sim.saude.adoecer('diarreia', 0.5);
}
