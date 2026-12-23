// Salvamento de versão antiga continua abrindo. Mudou o formato? Some 1 em VERSAO e escreva o passo de N para N + 1 em MIGRACOES, com teste em tests/servidor/.
import { LARGURA, ALTURA_MAPA, MAPA } from '../world/tabelas.js';
export const VERSAO = 3;
/** Em que versão do mapa este mundo nasceu. */
export const mapaDoSalvo = (d) => (Number.isInteger(d?.cabecalho?.mapa) ? d.cabecalho.mapa : d?.cabecalho?.versao >= 3 ? MAPA : 1);
/** MIGRACOES[n](d) recebe um salvamento da versão n e devolve o da versão n + 1. */
export const MIGRACOES = {
  // 2: o cabeçalho passou a dizer com quais mods o mundo foi jogado.
  1: (d) => ({ ...d, cabecalho: { ...d.cabecalho, mods: [] } }),
  // 3: o mapa dobrou para o sul. Nada mudou de coordenada; o mundo de antes guarda que nasceu no mapa 1 e a capital antiga fica onde estava.
  2: (d) => ({ ...d, cabecalho: { ...d.cabecalho, mapa: 1 } }),
};
export function migrar(d, { ate = VERSAO, passos = MIGRACOES } = {}) {
  const de = d?.cabecalho?.versao; if (!Number.isInteger(de) || de < 1) throw Object.assign(new Error('Este salvamento está incompleto: falta a versão no cabeçalho.'), { estragado: true });
  if (de > ate) throw new Error('Este salvamento é de uma versão mais nova do jogo.');
  let atual = d; for (let v = de; v < ate; v++) { const passo = passos[v]; if (!passo) throw new Error(`Não sei trazer um salvamento da versão ${v} para a ${v + 1}.`); atual = passo(atual); atual = { ...atual, cabecalho: { ...atual.cabecalho, versao: v + 1 } }; }
  return atual;
}
const simples = (v) => !!v && typeof v === 'object' && !Array.isArray(v), PROIBIDOS = new Set(['__proto__', 'constructor', 'prototype']);
const eItem = (v) => simples(v) && typeof v.tipo === 'string' && typeof v.nasc === 'number' && 'cond' in v;
/** Tira do salvamento o que não existe mais nos dados (mod desligado, id que saiu do jogo), em vez de quebrar no meio da partida.
    Mexe no próprio d. Devolve quantos itens e objetos saíram: { itens: { tipo: n }, moveis: { tipo: n } }. */
export function tirarDesconhecidos(d, dados) {
  const saiu = { itens: {}, moveis: {} }; const conta = (onde, tipo) => { saiu[onde][tipo] = (saiu[onde][tipo] || 0) + 1; }; const ruim = (v) => eItem(v) && !Object.hasOwn(dados.itens, v.tipo) && (conta('itens', v.tipo), true);
  for (const b of Object.values(d.blocos || {})) for (const [id, o] of Object.entries(b?.objetos || {})) if (o && !Object.hasOwn(dados.moveis, o.tipo)) { conta('moveis', o.tipo); delete b.objetos[id]; } else if (o && 'item' in o && ruim(o.item)) delete b.objetos[id];
  const pilha = [d.jogador, d.estado, d.blocos, d.mundo]; while (pilha.length) { const v = pilha.pop(); if (!v || typeof v !== 'object') continue; if (Array.isArray(v)) { for (let i = v.length - 1; i >= 0; i--) if (ruim(v[i])) v.splice(i, 1); else pilha.push(v[i]); continue; } for (const k of Object.keys(v)) if (ruim(v[k])) v[k] = null; else pilha.push(v[k]); }
  return saiu;
}
const estragado = (que) => { throw Object.assign(new Error(`Este salvamento está estragado: ${que}.`), { estragado: true }); };
/** Segunda defesa, depois do servidor: falta de parte inteira recusa com frase clara; número torto de item volta para dentro do que existe. Mexe no próprio d. */
export function consertar(d) {
  for (const [parte, nome] of [['jogador', 'falta a pessoa'], ['tempo', 'falta o relógio'], ['estado', 'falta o estado do mundo'], ['mundo', 'falta o mundo'], ['blocos', 'falta tudo que mudou no mapa']]) if (!simples(d[parte])) estragado(nome);
  const j = d.jogador; for (const [c, max] of [['x', LARGURA], ['z', ALTURA_MAPA]]) { if (typeof j[c] === 'string' && j[c].trim() !== '') j[c] = Number(j[c]); if (!(Number.isFinite(j[c]) && j[c] >= 0 && j[c] < max)) estragado('a pessoa está fora do mapa'); } if (!(Number.isInteger(j.k ?? 0) && (j.k ?? 0) >= -2 && (j.k ?? 0) <= 8)) estragado('a pessoa está num andar que não existe');
  const pilha = [d]; while (pilha.length) {
    const v = pilha.pop(); if (!v || typeof v !== 'object') continue; if (!Array.isArray(v)) for (const k of PROIBIDOS) if (Object.hasOwn(v, k)) delete v[k]; // campo que trocaria o molde do objeto no Object.assign
    if (eItem(v)) { if ('qtd' in v && !(Number.isFinite(v.qtd) && v.qtd > 0 && v.qtd < 1e4)) v.qtd = 1; if (v.cond !== null) v.cond = Number.isFinite(v.cond) ? Math.min(1, Math.max(0, v.cond)) : 1; }
    for (const k of Object.keys(v)) if (v[k] && typeof v[k] === 'object') pilha.push(v[k]);
  }
}
/** Deixa um salvamento pronto para carregar: versão atual e só com o que existe nos dados de hoje. Devolve { dados: d, avisos: [frases para o jogador] }. */
export function prepararSalvo(bruto, dados, modsLigados = []) {
  const { aviso, ...d } = migrar(bruto), avisos = typeof aviso === 'string' ? [aviso] : []; consertar(d); if (!dados?.itens || !dados?.moveis) return { dados: d, avisos };
  const saiu = tirarDesconhecidos(d, dados), n = [...Object.values(saiu.itens), ...Object.values(saiu.moveis)].reduce((s, x) => s + x, 0);
  const faltam = (d.cabecalho.mods || []).filter((m) => typeof m === 'string' && !modsLigados.includes(m));
  if (faltam.length) avisos.push(`Este mundo foi jogado com ${faltam.length > 1 ? 'os mods' : 'o mod'} ${faltam.join(', ')}, que não ${faltam.length > 1 ? 'estão ligados' : 'está ligado'}.`);
  if (n) avisos.push(n === 1 ? 'Uma coisa deste mundo não existe mais no jogo e ficou de fora.' : `${n} coisas deste mundo não existem mais no jogo e ficaram de fora.`);
  return { dados: d, avisos };
}
