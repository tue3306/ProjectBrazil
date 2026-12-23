// Opções de mundo: junta predefinição e escolhas, confere e devolve só { id: valor } para new Simulacao({ opcoes }).
// Quem lê na partida usa sempre sim.opcoes.x ?? padrão. Tabela, nomes e predefinições: data/opcoes.json.
import { t } from '../core/texto.js';
/** Opções completas da predefinição, com as mudanças por cima. Valor desconhecido ou fora da faixa vira o padrão. */
export function montarOpcoes(dados, predefinicao, mudancas = {}) { const { tabela, predefinicoes, padrao } = dados.opcoes; const base = predefinicoes[Object.hasOwn(predefinicoes, predefinicao) ? predefinicao : padrao].opcoes; const o = {}; for (const id in tabela) { const v = mudancas && Object.hasOwn(mudancas, id) ? mudancas[id] : base[id]; o[id] = valorBom(tabela[id], v) ? v : base[id]; } return o; }
/** Multiplicador aceita qualquer número entre o menor e o maior da tabela; o resto, só o que está na lista. */
const valorBom = (d, v) => (d.tipo === 'multiplicador' ? typeof v === 'number' && v >= d.valores[0].v && v <= d.valores[d.valores.length - 1].v : d.valores.some((x) => x.v === v));
/** Que predefinição é esta, ou null se alguém mexeu. */
export function qualPredefinicao(dados, opcoes) { for (const [id, p] of Object.entries(dados.opcoes.predefinicoes)) if (Object.keys(p.opcoes).every((k) => opcoes[k] === p.opcoes[k])) return id; return null; }
/** Para a tela: [{ id, nome, opcoes: [{ id, nome, texto, tipo, valor, padrao, valores: [{ v, nome }] }] }] por grupo. */
export function quadroDeOpcoes(dados, opcoes) { const { grupos, tabela } = dados.opcoes; return grupos.map((g) => ({ id: g.id, nome: t(g.nome), opcoes: Object.entries(tabela).filter(([, d]) => d.grupo === g.id).map(([id, d]) => ({ id, nome: t(d.nome), texto: t(d.texto), tipo: d.tipo, padrao: d.padrao, valor: opcoes[id] ?? d.padrao, valores: d.valores.map((x) => ({ v: x.v, nome: t(x.nome) })) })) })); }
/** [{ id, nome, texto }] na ordem do menu. */
export const predefinicoes = (dados) => Object.entries(dados.opcoes.predefinicoes).map(([id, p]) => ({ id, nome: t(p.nome), texto: t(p.texto) }));
