// Miudezas usadas por energia, água, fogo e ambiente: achar objeto e item por perto, frase, ação demorada e sorteio que não muda.
import { mistura } from '../core/sementes.js';
import { t } from '../core/texto.js';
import { DX, DZ } from '../world/tabelas.js';

/** Número de 0 a 1 que é sempre o mesmo para as mesmas partes. Serve para o que já estava assim antes de alguém chegar. */
export const fixo = (sim, ...partes) => mistura(sim.semente, ...partes) / 4294967296;
export const faixa = (u, [a, b]) => a + (b - a) * u;
export const movel = (sim, o) => sim.dados.moveis[o.tipo];
export const marca = (sim, o, m) => !!sim.dados.moveis[o.tipo]?.marcas?.includes(m);
export const existe = (sim, o) => !!o && sim.mundo.objetos.get(o.id) === o;
/** Célula em número inteiro único, igual à conta do mundo. */
export const chave = (x, z, k) => (x + z * 8192) * 16 + (k + 2);
/** O jogador alcança o objeto? */
export function perto(sim, o, alcance = 2.3) { if (!existe(sim, o)) return false; const j = sim.jogador; if (Math.abs(o.k - j.k) > 1) return false; const c = sim.mundo.centro(o), [w, d] = sim.mundo.tamanho(o); return Math.max(0, Math.abs(c.x - j.x) - w / 2 + 0.5) ** 2 + Math.max(0, Math.abs(c.z - j.z) - d / 2 + 0.5) ** 2 < alcance * alcance; }
export const pertoDaCelula = (sim, x, z, k, alcance = 2.6) => Math.abs(k - sim.jogador.k) <= 1 && Math.hypot(x + 0.5 - sim.jogador.x, z + 0.5 - sim.jogador.z) < alcance;
/** Primeiro item ao alcance que serve. fn(item, etiquetas). Prefere o que está na mão. */
export function acharItem(sim, fn) {
  const m = sim.jogador.maos; for (const i of [m.dir, m.esq]) if (i && sim.dados.itens[i.tipo] && fn(i, sim.dados.itens[i.tipo].etiquetas)) return i;
  const l = sim.itens.porPerto((i) => !!sim.dados.itens[i.tipo] && fn(i, sim.dados.itens[i.tipo].etiquetas)); return l.length ? l[0].item : null;
}
export const comEtiqueta = (sim, e) => acharItem(sim, (i, et) => et.includes(e) && !(i.usos <= 0));
export const doTipo = (sim, tipo) => acharItem(sim, (i) => i.tipo === tipo);
/** Quantos desse tipo há ao alcance, somando pilhas. */
export function contar(sim, tipo) { let n = 0; for (const { item } of sim.itens.porPerto((i) => i.tipo === tipo)) n += item.qtd ?? 1; return n; }
/** Gasta n unidades desse tipo, de quantas pilhas for preciso. */
export function gastarTipo(sim, tipo, n) { while (n > 0) { const i = doTipo(sim, tipo); if (!i) return false; const q = Math.min(n, i.qtd ?? 1); sim.itens.gastar(i, q); n -= q; } return true; }
export const nomeDoItem = (sim, i) => t(sim.dados.itens[i.tipo]?.nome ?? i.tipo);
export const nomeDoMovel = (sim, o) => t(movel(sim, o).nome);
export const frase = (sim, c, valores, tom = 'mundo') => sim.eventos.emitir('frase', { texto: t(c, valores), tom });
export const aviso = (sim, c, valores, tipo = 'neutro') => sim.eventos.emitir('aviso', { texto: t(c, valores), tipo });
/** Ação com tempo. Confere de novo no fim, porque o mundo muda enquanto a pessoa trabalha. */
export function trabalhar(sim, { nome, segundos, pose = 'mexer', alvo, som, confere, fim }) { sim.acoes.comecar({ nome: t(nome), segundos, pose, alvo, som, aoFim: () => { const m = confere?.(); if (m) { sim.eventos.emitir('aviso', { texto: m, tipo: 'ruim' }); return; } fim(); } }); }
export const barulho = (sim, tipo, o, fonte, extra) => { const c = o.tipo && sim.dados.moveis[o.tipo] ? sim.mundo.centro(o) : o; sim.som.emitir({ tipo, x: c.x, z: c.z, k: o.k, fonte: fonte ?? o, ...extra }); };
/** Outra equipe já registrou? Então fica valendo o dela. */
export const registrarSeFalta = (sim, nome, def) => { if (!sim.comandos.lista.has(nome)) sim.comandos.registrar(nome, def); };
/** Fatia de dia seco: a estação vem do mês, para quem precisa de média sem saber a chuva de cada hora. */
export const estacao = (sim) => { const m = sim.tempo.data.mes; return m >= 5 && m <= 9 ? 'seca' : 'chuvosa'; };
export const numero = (v, padrao, min = -Infinity, max = Infinity) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : padrao);
export const vizinha = (x, z, l) => ({ x: x + DX[l], z: z + DZ[l] });
export const poe2 = (v) => Math.round(v * 100) / 100;
