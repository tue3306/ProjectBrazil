// Tudo que chega de fora (salvamento, mod) é dado não confiável: confere tamanho, tipos, ids e lugares antes de usar.
import { ErroDePedido } from './seguranca.js'; import { LARGURA, ALTURA_MAPA, MAPA } from '../jogo/world/tabelas.js';

export const LIMITES = { corpo: 64 * 1024 * 1024, fundo: 32, texto: 200_000, nos: 6_000_000, lista: 1_000_000 };
const PROIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);
const RESERVADOS = /^(con|prn|aux|nul|com\d|lpt\d)$/;
export const idValido = (id) => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(id) && !RESERVADOS.test(id);
export const simples = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const inteiro = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const numero = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;

/** Anda pela árvore inteira sem recursão. Devolve null se está limpa, ou a frase do primeiro problema. */
export function examinar(raiz, { fundo = LIMITES.fundo, texto = LIMITES.texto, nos = LIMITES.nos, lista = LIMITES.lista } = {}) {
  const pilha = [[raiz, 0]]; let n = 0;
  while (pilha.length) {
    const [v, f] = pilha.pop(); if (++n > nos) return 'coisas demais guardadas';
    if (typeof v === 'number') { if (!Number.isFinite(v)) return 'número que não existe'; continue; }
    if (typeof v === 'string') { if (v.length > texto) return 'texto comprido demais'; continue; }
    if (v === null || typeof v !== 'object') continue;
    if (f >= fundo) return 'caixas dentro de caixas demais';
    if (Array.isArray(v)) { if (v.length > lista) return 'lista comprida demais'; for (const x of v) if (x !== null && typeof x !== 'boolean') pilha.push([x, f + 1]); continue; }
    for (const k of Object.keys(v)) { if (PROIBIDAS.has(k)) return `campo proibido "${k}"`; if (k.length > 200) return 'nome de campo comprido demais'; const x = v[k]; if (x !== null && typeof x !== 'boolean') pilha.push([x, f + 1]); }
  }
  return null;
}
export function lerJson(texto, que = 'pedido') {
  let d; try { d = JSON.parse(texto); } catch { throw new ErroDePedido(400, `O ${que} não é um JSON válido.`); }
  const p = examinar(d); if (p) throw new ErroDePedido(400, `O ${que} foi recusado: ${p}.`); return d;
}

const LADO_X = LARGURA, LADO_Z = ALTURA_MAPA;
const BLOCO_VALIDO = /^(0|[1-9]\d{0,2})_(0|[1-9]\d{0,2})$/;
export function blocoValido(chave) { const m = BLOCO_VALIDO.exec(chave); return !!m && +m[1] < LADO_X / 32 && +m[2] < LADO_Z / 32; }

/** Confere o salvamento inteiro. O que é estrutura errada recusa tudo (o salvamento bom de antes continua lá);
    um objeto estragado no meio do mapa é só deixado de fora. Devolve { dados, descartados: [frases] }. */
export function conferirSalvo(d, { versao, examinado = false }) {
  const nao = (texto) => { throw new ErroDePedido(422, `Não guardei este salvamento: ${texto}. O anterior continua inteiro.`); };
  if (!simples(d)) nao('ele não tem a forma esperada'); const p = examinado ? null : examinar(d); if (p) nao(p);
  const c = d.cabecalho; if (!simples(c)) nao('falta o cabeçalho');
  if (!inteiro(c.versao, 1, 1e6)) nao('a versão está errada'); if (c.versao > versao) throw new ErroDePedido(409, 'Este salvamento é de uma versão mais nova do jogo. Atualize o jogo para abrir.');
  if (c.mapa !== undefined && !inteiro(c.mapa, 1, MAPA)) nao('a versão do mapa está errada');
  if (typeof c.semente !== 'string' || !c.semente || c.semente.length > 80) nao('a semente do mundo está errada');
  if (c.nome !== undefined && (typeof c.nome !== 'string' || c.nome.length > 120)) nao('o nome da pessoa está errado');
  if (c.dia !== undefined && !inteiro(c.dia, 1, 1e6)) nao('o dia está errado');
  for (const campo of ['tempo', 'jogador', 'estado', 'mundo', 'blocos']) if (!simples(d[campo])) nao(`falta a parte "${campo}"`);
  for (const campo of ['opcoes', 'sementes']) if (d[campo] !== undefined && !simples(d[campo])) nao(`a parte "${campo}" está errada`);
  if (!numero(d.tempo.minutos, 0, 1e9)) nao('o relógio está errado'); const j = d.jogador;
  if (!numero(j.x, 0, LADO_X) || !numero(j.z, 0, LADO_Z) || !inteiro(j.k, -2, 8)) nao('a pessoa está fora do mapa');
  const descartados = [], blocos = {};
  for (const [chave, b] of Object.entries(d.blocos || {})) {
    if (!blocoValido(chave) || !simples(b)) { descartados.push(`trecho ${chave.slice(0, 40)}`); continue; }
    const limpo = { ...b, objetos: {}, celulas: {} };
    for (const [id, o] of Object.entries(simples(b.objetos) ? b.objetos : {})) { if (/^[\w-]{1,60}$/.test(id) && (o === null || objetoBom(o, id))) limpo.objetos[id] = o; else descartados.push(`objeto ${id.slice(0, 40)} no trecho ${chave}`); }
    for (const [cel, m] of Object.entries(simples(b.celulas) ? b.celulas : {})) { if (celulaBoa(cel, m)) limpo.celulas[cel] = m; else descartados.push(`célula ${cel.slice(0, 40)} no trecho ${chave}`); }
    if (b.visto !== undefined && !numero(b.visto, -1, 1e9)) delete limpo.visto; blocos[chave] = limpo;
  }
  return { dados: { ...d, blocos }, descartados };
}
const objetoBom = (o, id) => simples(o) && (o.id === undefined || o.id === id) && typeof o.tipo === 'string' && /^[a-z0-9_]{1,60}$/.test(o.tipo) && inteiro(o.x, 0, LADO_X - 1) && inteiro(o.z, 0, LADO_Z - 1) && inteiro(o.k ?? 0, -2, 8) && (o.r === undefined || inteiro(o.r, 0, 3)) && (o.lado === undefined || inteiro(o.lado, 0, 3));
function celulaBoa(cel, m) {
  const p = /^(\d{1,4}),(\d{1,4}),(-?\d)$/.exec(cel); if (!p || !simples(m) || +p[1] >= LADO_X || +p[2] >= LADO_Z || !inteiro(+p[3], -2, 8)) return false;
  return (m.altura === undefined || m.altura === null || numero(m.altura, -200, 3000)) && [['piso', 255], ['parede', 65535], ['acab', 255], ['comodo', 65535]].every(([c, max]) => m[c] === undefined || inteiro(m[c], 0, max));
}
