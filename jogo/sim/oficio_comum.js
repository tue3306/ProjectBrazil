// O que a cozinha e a oficina dividem: ler ingrediente, olhar o que há por perto, juntar material, ferramenta, água, luz e cansaço.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';

// ---- ingrediente -------------------------------------------------------------------------------------------------
const lidas = new Map();
/** "arroz_1kg*0.35kg" | "prego*8" | "fita_silver*5u" (usos) | "#faca" (etiqueta) | "~gasolina*0.2l" (líquido) → { modo: 'id'|'etiqueta'|'liquido', id, n, un: 'un'|'kg'|'u'|'l' } */
export function opcao(s) {
  let o = lidas.get(s); if (o) return o; const m = /^([#~]?)([a-z0-9_]+)(?:\*(\d+(?:\.\d+)?)(kg|l|u)?)?$/.exec(s); if (!m) throw new Error(`Ingrediente mal escrito: ${s}`);
  o = Object.freeze({ texto: s, modo: m[1] === '#' ? 'etiqueta' : m[1] === '~' ? 'liquido' : 'id', id: m[2], n: m[3] ? +m[3] : 1, un: m[4] || (m[1] === '~' ? 'l' : 'un') }); lidas.set(s, o); return o;
}
const vezes = (o, n) => { if (n === 1) return o; const q = o.n * n; return Object.freeze({ ...o, n: (o.un === 'un' && Number.isInteger(o.n)) || o.un === 'u' ? Math.max(1, Math.ceil(q - 1e-9)) : Math.round(q * 1000) / 1000 }); };
const abertas = new WeakMap();
/** As opções de um papel, com cada função ("#amarra*1.5") trocada pelas medidas de balance/oficio.funcoes. A primeira é a ideal. */
export function opcoesDo(dados, papel) {
  let l = abertas.get(papel); if (l) return l; const f = dados['balance/oficio'].funcoes; l = [];
  for (const s of papel.aceita) { const o = opcao(s), q = o.modo === 'etiqueta' && f[o.id]; if (q) for (const m of q.medidas) { const w = vezes(opcao(m), o.n); l.push(q.menos ? Object.freeze({ ...w, menos: q.menos }) : w); } else l.push(o); } abertas.set(papel, l); return l;
}
/** Água do mar é outro líquido para quem cozinha: serve para tirar sal, não para o feijão. */
const liquidoDe = (item) => (item.liquido?.tipo === 'agua' && item.liquido.salgada ? 'agua_salgada' : item.liquido?.tipo);
const serve = (item, d, o) => (o.modo === 'id' ? item.tipo === o.id : o.modo === 'etiqueta' ? d.etiquetas.includes(o.id) : liquidoDe(item) === o.id && item.liquido.litros > 0.01);
/** Quanto há deste item, na medida da opção. */
const quantoTem = (item, d, o) => (o.un === 'l' ? item.liquido?.litros || 0 : o.un === 'kg' ? (item.qtd ?? 1) * d.peso_kg : o.un === 'u' ? ((item.qtd ?? 1) - 1) * (d.usos || 1) + (item.usos ?? d.usos ?? 1) : item.qtd ?? 1);
const guardaAlgo = (item) => item.itens?.length > 0 || item.liquido?.litros > 0.01;
export const nomeDoTipo = (dados, tipo) => t(dados.itens[tipo]?.nome ?? tipo);
export const nomeDoItem = (sim, item) => (item.apelido ? item.apelido : nomeDoTipo(sim.dados, item.tipo));
export const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export function nomeDaOpcao(dados, o) { return o.modo === 'id' ? nomeDoTipo(dados, o.id).replace(/ \([^)]*\)$/, '') : t(o.modo === 'etiqueta' ? `oficio.et.${o.id}` : `oficio.liquido.${o.id}`); }
/** "cabo de vassoura, sarrafo ou cano" (no máximo três, para caber na tela) */
export function nomeDoPapel(dados, papel, max = 3) { const l = [...new Set(opcoesDo(dados, papel).slice(0, max + 2).map((o) => nomeDaOpcao(dados, o)))].slice(0, max); return l.length < 2 ? l[0] : `${l.slice(0, -1).join(', ')} ${t('oficio.ou')} ${l[l.length - 1]}`; }

// ---- o que está por perto ------------------------------------------------------------------------------------------
/** Retrato do que dá para pegar daqui, por tipo e por etiqueta. Refeito só quando algo muda. */
export class Estoque {
  constructor(sim) {
    this.sim = sim; this.velho = true; this.em = -1; this.v = 0; this.itens = []; this.tipos = new Map(); this.etiquetas = new Map(); this.moveis = [];
    const sujar = () => { this.velho = true; }; for (const e of ['comando:feito', 'item:pegou', 'item:usou', 'acao:fim', 'acao:cancelou', 'objeto:novo', 'objeto:saiu', 'setor:entrou', 'jogador:nasceu', 'minuto']) sim.eventos.em(e, sujar);
  }
  /** certo: ignora a memória e olha de novo (ao validar um comando). */
  olhar(certo) {
    const { sim } = this, j = sim.jogador; if (!certo && !this.velho && sim.itens.versao === this.vi && Math.abs(sim.passos - this.em) < 30 && Math.hypot(j.x - this.x, j.z - this.z) < 0.4 && j.k === this.k) return this;
    this.velho = false; this.v++; this.vi = sim.itens.versao; this.em = sim.passos; this.x = j.x; this.z = j.z; this.k = j.k; this.itens.length = 0; this.tipos.clear(); this.etiquetas.clear(); const vistos = new Set(); const usa = new Set([j.maos.dir?.id, j.maos.esq?.id, ...Object.values(j.vestindo || {}).map((i) => i?.id)].filter(Boolean));
    const por = (item, onde) => { const d = sim.dados.itens[item?.tipo]; if (!d || vistos.has(item.id)) return; vistos.add(item.id); const c = { item, d, onde, usando: usa.has(item.id), veste: Object.values(j.vestindo || {}).includes(item) }; this.itens.push(c); let l = this.tipos.get(item.tipo); if (!l) this.tipos.set(item.tipo, (l = [])); l.push(c); for (const e of d.etiquetas) { let q = this.etiquetas.get(e); if (!q) this.etiquetas.set(e, (q = [])); q.push(c); } };
    if (j.maos.dir) por(j.maos.dir, 'mao_dir'); if (j.maos.esq) por(j.maos.esq, 'mao_esq'); for (const c of sim.itens.porPerto(() => true)) por(c.item, c.onde);
    this.moveis = sim.mundo.objetosPerto(j.x, j.z, sim.dados['balance/oficio'].alcance_m, j.k); return this;
  }
  achar(o) { return (o.modo === 'id' ? this.tipos.get(o.id) : o.modo === 'etiqueta' ? this.etiquetas.get(o.id) : this.itens.filter((c) => serve(c.item, c.d, o))) || NADA; }
  /** Tudo que serve num papel, do mais indicado para o menos: { item, d, onde, o, ordem, tem } */
  candidatos(papel, { comida = false } = {}) {
    const l = [], vistos = new Set(), { sim } = this, mem = sim.jogador.memoria, min = comida ? 0 : papel.min ?? sim.dados['balance/oficio'].cond_min; this.gasto = null;
    opcoesDo(sim.dados, papel).forEach((o, ordem) => { for (const c of this.achar(o)) { if (vistos.has(c.item.id) || o.menos?.includes(c.item.tipo) || c.veste || (o.modo !== 'liquido' && guardaAlgo(c.item)) || c.item.memoria || (mem && c.item.id === mem) || c.item.projeto) continue; if ((c.item.cond ?? 1) < min) { this.gasto = c.item; continue; } const tem = quantoTem(c.item, c.d, o); if (tem <= 1e-6) continue; vistos.add(c.item.id); l.push({ ...c, o, ordem, tem, fresco: comida && c.d.validade_dias ? sim.itens.frescor(c.item) : 1 }); } });
    const podre = sim.dados['balance/oficio'].cozinha.podre;
    return l.sort((a, b) => (a.fresco < podre) - (b.fresco < podre) || (a.d.etiquetas.includes('toxico_cru') - b.d.etiquetas.includes('toxico_cru')) || a.ordem - b.ordem || a.usando - b.usando || (comida ? a.fresco - b.fresco : (a.item.cond ?? 1) - (b.item.cond ?? 1)) || (a.item.qtd ?? 1) - (b.item.qtd ?? 1));
  }
  /** Ferramenta para uma linha "#faca|tesoura": a de melhor estado, ou o móvel que faz as vezes. */
  ferramenta(linha, fora) {
    let melhor = null; for (const o of opcoesDaFerramenta(this.sim.dados, linha)) { for (const c of this.achar(o)) { if (fora?.has(c.item.id) || (c.item.cond ?? 1) < 0.04 || (c.d.usos && (c.item.usos ?? c.d.usos) <= 0)) continue; if (!melhor || (c.item.cond ?? 1) > (melhor.item.cond ?? 1)) melhor = c; } if (melhor) return melhor; } return null;
  }
  movel(marca) { const { moveis } = this.sim.dados; return this.moveis.find((o) => moveis[o.tipo].marcas?.includes(marca) && !o.quebrada) || null; }
}
const NADA = Object.freeze([]); const linhas = new Map();
/** "#faca|tesoura|#bigorna" aberta em opções, com as funções do balanço no lugar. */
function opcoesDaFerramenta(dados, linha) { let l = linhas.get(linha); if (l) return l; l = []; const f = dados['balance/oficio'].funcoes; for (const s of linha.split('|')) { const o = opcao(s), q = o.modo === 'etiqueta' && f[o.id]; if (q) l.push(...q.medidas.map(opcao)); else l.push(o); } linhas.set(linha, l); return l; }
export const textoDaFerramenta = (dados, linha) => { const l = linha.split('|').slice(0, 3).map((s) => nomeDaOpcao(dados, opcao(s))); return l.length < 2 ? l[0] : `${l.slice(0, -1).join(', ')} ${t('oficio.ou')} ${l[l.length - 1]}`; };

// ---- juntar material -----------------------------------------------------------------------------------------------
const INTEIRO = (n) => Math.abs(n - Math.round(n)) < 1e-9;
const cortaveis = new WeakMap();
/** Corda, lona e chapa se cortam no tamanho; faca, tábua e fruta vão inteiras (balance/oficio.divide). */
const corta = (dados, tipo) => { let c = cortaveis.get(dados); if (!c) cortaveis.set(dados, (c = new Set(dados['balance/oficio'].divide))); return c.has(tipo); };
const pecaInteira = (dados, o, tipo) => o.un === 'u' || (o.un === 'un' && (INTEIRO(o.n) || !corta(dados, tipo)));
/** Quanto pedir desta opção: a gambiarra leva menos, mas peça inteira continua inteira. */
export const pedido = (dados, o, material, tipo = o.id) => (pecaInteira(dados, o, tipo) ? Math.max(1, Math.ceil(o.n * material - 1e-9)) : o.n * material);
/** Junta os papéis de uma receita com o que há por perto. escolhidos: itens que a pessoa quer usar.
    → { ok, partes: [{ papel, i, item, d, o, quanto, unidades, ordem, fresco }], agua, falta: [índices de papel ou 'agua'], cobre: [0..1 por papel], gastos: { índice: item que serviria se não estivesse tão gasto } } */
export function juntar(sim, est, rec, { material = 1, escolhidos = null, comida = false, fora = null, soAgua = false } = {}) {
  const usados = new Map(), partes = [], falta = [], cobre = [], gastos = {}; const quer = escolhidos ? new Set(escolhidos.map((i) => (typeof i === 'object' ? i.id : i))) : null;
  const papeis = soAgua ? [] : rec.papeis || NADA;
  papeis.forEach((papel, i) => {
    let cands = est.candidatos(papel, { comida }); const ruim = est.gasto; if (fora) cands = cands.filter((c) => !fora.has(c.item.id)); if (quer) { const dele = cands.filter((c) => quer.has(c.item.id)); if (dele.length) cands = papel.opcional ? dele : [...dele, ...cands.filter((c) => !quer.has(c.item.id))]; else if (papel.opcional) { cobre.push(0); return; } }
    if (!quer || !cands.some((c) => quer.has(c.item.id))) cands = cands.filter((c) => !(comida && (c.fresco < sim.dados['balance/oficio'].cozinha.podre || (c.d.etiquetas.includes('toxico_cru') && !rec.tira_veneno && !(c.ordem === 0 && c.o.modo === 'id')))));
    let resta = 1; const meus = []; for (const c of cands) {
      if (resta <= 1e-6) break; const { o, d } = c; const preciso = pedido(sim.dados, o, material, c.item.tipo); const porUnidade = o.un === 'kg' ? d.peso_kg : o.un === 'u' ? d.usos || 1 : 1; const livre = c.tem - (usados.get(c.item.id) || 0) * porUnidade; if (livre <= 1e-6) continue;
      let pega = Math.min(livre, preciso * resta); if (pecaInteira(sim.dados, o, c.item.tipo)) pega = Math.min(Math.floor(livre + 1e-9), Math.ceil(preciso * resta - 1e-9)); if (pega <= 0) continue;
      resta -= pega / preciso; usados.set(c.item.id, (usados.get(c.item.id) || 0) + pega / porUnidade); meus.push({ papel, i, item: c.item, d, o, quanto: pega, unidades: pega / porUnidade, ordem: c.ordem, fresco: c.fresco });
    }
    const feito = resta <= 1e-6; cobre.push(limitar(1 - resta, 0, 1)); if (feito) partes.push(...meus); else { for (const m of meus) usados.set(m.item.id, usados.get(m.item.id) - m.unidades); if (!papel.opcional) { falta.push(i); if (ruim) gastos[i] = ruim; } }
  });
  const litros = (rec.agua_l || 0); const agua = litros > 0 ? juntarAgua(sim, est, litros, rec.agua_limpa) : { ok: true, fontes: [], litros: 0 }; if (!agua.ok) falta.push('agua');
  return { ok: !falta.length, partes, agua, falta, cobre, gastos };
}
/** Água de garrafa, balde, torneira, filtro ou poço ao alcance; a mais limpa primeiro. */
export function juntarAgua(sim, est, litros, limpa) {
  const l = []; const nota = (q) => (q.salgada ? 9 : 0) + (q.quimica ? 4 : 0) + (q.turva ? 1 : 0) + (q.tratada ? 0 : 0.5);
  for (const c of est.itens) { const q = c.item.liquido; if (q?.tipo === 'agua' && q.litros > 0.02) l.push({ item: c.item, litros: q.litros, qual: q, n: nota(q) + (c.d.etiquetas.includes('panela') ? 0.1 : 0) }); }
  for (const o of est.moveis) { const q = sim.agua.em(o); if (q && q.litros > 0.02) l.push({ obj: o, litros: q.litros, qual: q, n: nota(q) - 0.05 }); }
  l.sort((a, b) => a.n - b.n); const fontes = []; let falta = litros, tem = 0; for (const f of l) { if (f.qual.salgada || (limpa && !f.qual.tratada)) continue; tem += f.litros; if (falta <= 1e-6) continue; const q = Math.min(falta, f.litros); fontes.push({ ...f, usa: q }); falta -= q; }
  return { ok: falta <= 1e-6, fontes, litros, tem };
}
export function gastarAgua(sim, agua) { let turva = 0, quimica = 0, crua = 0; for (const f of agua.fontes) { const p = f.usa / agua.litros; turva += p * (f.qual.turva === true ? 1 : Number(f.qual.turva) || 0); quimica += p * (f.qual.quimica === true ? 1 : Number(f.qual.quimica) || 0); if (!f.qual.tratada) crua += p; if (f.item) sim.itens.gastar(f.item, f.usa); else sim.agua.tirar?.(f.obj, f.usa); } return { turva, quimica, crua }; }
/** Gasta o que foi juntado. Devolve [{ tipo, unidades, cond }] para lembrar do que foi feito. */
export function gastar(sim, juntado) {
  const feitoDe = []; for (const p of juntado.partes) { const igual = feitoDe.find((f) => f.tipo === p.item.tipo && f.papel === p.papel.papel); if (igual) igual.unidades += p.unidades; else feitoDe.push({ tipo: p.item.tipo, papel: p.papel.papel, unidades: p.unidades, cond: p.item.cond ?? 1 }); }
  for (const p of juntado.partes) sim.itens.gastar(p.item, p.o.un === 'l' || p.o.un === 'u' ? p.quanto : p.unidades); return feitoDe;
}
/** Linhas "precisa" para a tela. */
export function precisaDe(sim, est, rec, juntado, material = 1) {
  const l = (rec.papeis || NADA).map((papel, i) => { const o = opcoesDo(sim.dados, papel)[0], quer = pedido(sim.dados, o, material); const ok = !juntado.falta.includes(i) && (!papel.opcional || juntado.cobre[i] > 1 - 1e-6); return { texto: `${maiuscula(nomeDoPapel(sim.dados, papel))}${papel.opcional ? ` (${t('oficio.se_tiver')})` : ''}`, papel: papel.papel, opcional: !!papel.opcional, unidade: o.un === 'kg' ? 'kg' : o.un === 'l' ? 'l' : o.un === 'u' ? 'usos' : 'un', tem: Math.round(quer * juntado.cobre[i] * 100) / 100, quer: Math.round(quer * 100) / 100, ok }; });
  if (rec.agua_l) l.push({ texto: maiuscula(t(rec.agua_limpa ? 'oficio.agua_limpa' : 'oficio.agua')), papel: 'agua', opcional: false, unidade: 'l', tem: Math.round(Math.min(juntado.agua.tem || 0, 999) * 10) / 10, quer: Math.round(rec.agua_l * 10) / 10, ok: juntado.agua.ok }); return l;
}
/** "Falta: tábua e prego" ou "Este sarrafo está gasto demais", em uma linha. */
export function motivoDaFalta(sim, rec, juntado) { const i = juntado.falta.find((x) => juntado.gastos[x]); if (i !== undefined && juntado.falta.length === 1) return t('oficio.motivo.gasto_demais', { o: nomeDoItem(sim, juntado.gastos[i]) }); const pouco = juntado.falta.every((x) => x !== 'agua' && juntado.cobre?.[x] > 0.01); return t(pouco ? 'oficio.motivo.falta_mais' : 'oficio.motivo.falta', { o: juntado.falta.slice(0, 2).map((x) => (x === 'agua' ? t(rec.agua_limpa ? 'oficio.agua_limpa' : 'oficio.agua') : nomeDoPapel(sim.dados, rec.papeis[x], 2))).join(` ${t('oficio.e')} `) }); }
/** Separa as ferramentas pedidas. → { ok, usa: [candidato], linhas: [{ texto, ok }], falta: texto | null } */
export function ferramentas(sim, est, rec) {
  const usa = [], linhas = []; let falta = null; for (const linha of rec.ferramentas || NADA) { const c = est.ferramenta(linha), texto = maiuscula(textoDaFerramenta(sim.dados, linha)); linhas.push({ texto, ok: !!c, linha }); if (c) usa.push(c); else falta ??= texto; } return { ok: !falta, usa, linhas, falta };
}

// ---- quem faz e onde -----------------------------------------------------------------------------------------------
export const efeito = (sim, id) => sim.habilidades.efeito?.(id) ?? 0;
export const fator = (sim, id) => Math.max(0.1, 1 + efeito(sim, id));
export const claridade = (sim) => { const j = sim.jogador; return limitar(sim.energia.claridade(j.x, j.z, j.k), 0, 1); };
export const panico = (sim) => limitar(sim.mente.valor?.('panico') ?? 0, 0, 1);
/** Serenado acordado por perto: ninguém trabalha direito com aquilo na porta. */
export function cercado(sim, raio) { const j = sim.jogador; for (const s of sim.serenados.lista) if (s.vivo && s.k === j.k && s.estado !== 'dormente' && s.estado !== 'morto' && s.estado !== 'caido' && (s.x - j.x) ** 2 + (s.z - j.z) ** 2 < raio * raio) return true; return false; }
/** A pessoa já sabe esta receita? Por saber de todo mundo, nível, livro lido, profissão, origem ou anotação. */
export function conhece(sim, id, rec) {
  const a = rec.aprende; if (!a) return true; const j = sim.jogador; if (j.caderno?.receitas?.includes(id)) return true; if (a.nivel !== undefined && sim.habilidades.nivel(rec.habilidade) >= a.nivel) return true; if (a.profissao?.includes(j.profissao)) return true;
  if (a.origem && j.origem && a.origem.some((o) => String(j.origem).toLowerCase().includes(o))) return true; const lidos = j.caderno?.lidos; return !!a.livro && !!lidos?.some((l) => sim.dados.itens[l?.tipo ?? l]?.ensina === a.livro);
}
/** Segundos de relógio real para tantos minutos de jogo. */
export const segundosDe = (sim, minutos) => Math.max(0.6, minutos * sim.tempo.segundosPorMinuto);
/** Nome de coisa no começo da frase ganha maiúscula. */
const cuidar = (s) => s.replace(/(^|[.!?] )(\p{Ll})/gu, (x, a, b) => a + b.toUpperCase());
export const frase = (sim, chave, valores, tom = 'mundo') => sim.eventos.emitir('frase', { texto: cuidar(t(chave, valores)), tom });
export const aviso = (sim, chave, valores, tipo = 'neutro') => sim.eventos.emitir('aviso', { texto: cuidar(t(chave, valores)), tipo });
export const vivo = (sim, o) => !!o && sim.mundo.objetos.get(o.id) === o;
export function alcanca(sim, o, raio) { if (!vivo(sim, o)) return false; const j = sim.jogador; if (Math.abs(o.k - j.k) > 1) return false; const c = sim.mundo.centro(o), [w, d] = sim.mundo.tamanho(o), r = raio ?? sim.dados['balance/oficio'].alcance_m; return Math.max(0, Math.abs(c.x - j.x) - w / 2 + 0.5) ** 2 + Math.max(0, Math.abs(c.z - j.z) - d / 2 + 0.5) ** 2 < r * r; }
/** Célula livre na frente da pessoa (ou ao redor) para pôr uma coisa no chão. */
export function lugarLivre(sim, w = 1, d = 1) {
  const j = sim.jogador, m = sim.mundo; const fx = Math.floor(j.x + Math.sin(j.ang) * 1.1), fz = Math.floor(j.z + Math.cos(j.ang) * 1.1), cx = Math.floor(j.x), cz = Math.floor(j.z); const h = m.altura(cx, cz, j.k);
  const livre = (x, z) => { for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const X = x + a, Z = z + b; if ((X === cx && Z === cz && w * d > 0) || m.solido(X, Z, j.k) || !(Math.abs(m.altura(X, Z, j.k) - h) < 0.5) || m.objetosEm(X, Z, j.k).some((o) => o.lado === undefined && o.tipo !== 'item_chao' && !PINTURA.has(sim.dados.moveis[o.tipo].material))) return false; } return true; };
  const l = [[fx, fz]]; for (let r = 1; r <= 2; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r) l.push([cx + a, cz + b]); for (const [x, z] of l) if (livre(x, z)) return { x, z, k: j.k }; return null;
}
const PINTURA = new Set(['sangue', 'fungo', 'planta']);
/** Sorteia o inteiro de um número quebrado: 1,4 vira 1 (60%) ou 2 (40%). */
export const inteiro = (s, v) => Math.floor(v) + (s.chance(v - Math.floor(v)) ? 1 : 0);
/** Entrega na mão da pessoa; o que não cabe vai para o chão. Devolve os itens. */
export function entregar(sim, tipo, qtd, extra = {}) { if (!(qtd > 0)) return []; const i = sim.itens.criar(tipo, { ...extra, qtd }); sim.itens.dar(i); return [i]; }
const estoques = new WeakMap();
/** Um retrato só, usado pelas duas equipes de tela e pelos comandos. */
export function estoqueDe(sim) { let e = estoques.get(sim); if (!e) estoques.set(sim, (e = new Estoque(sim))); return e; }
export function aprender(sim, hab, minutos, dificuldade) { const x = sim.dados['balance/oficio'].xp; sim.habilidades.usar(hab, limitar((minutos / 60) * x.por_hora, x.minimo, x.maximo), dificuldade); }
/** Prende um número de fora (salvamento, tela) numa faixa. */
export const faixa = (v, a, b, padrao) => (typeof v === 'number' && Number.isFinite(v) ? limitar(v, a, b) : padrao);
export const marcas = (sim, o) => sim.dados.moveis[o?.tipo]?.marcas || NADA;
