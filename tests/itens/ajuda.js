// Ajuda dos testes de itens: cena calma no pátio, comando até o fim, e contas do que existe no mundo.
import assert from 'node:assert/strict';
import { noPatio, rodar, rodarMinutos, semFalhas, dados } from '../apoio.js';
export { assert, noPatio, rodar, rodarMinutos, semFalhas, dados };
export const CALMO = Object.freeze({ populacao: 0, npcs: 0, eventos: 0, doencas: 0, fome: 0, sede: 0, sono: 0, ondas: 'desligadas', ameaca_crescente: false });
export const SALA = Object.freeze({ x: 12.5, z: 35.5, k: 0 });
export async function cena({ opcoes = {}, semente = 'itens', lugar = SALA, pessoa = {} } = {}) { const sim = await noPatio({ semente, lugar, pessoa: { nome: 'Teste', tracos: [], ...pessoa }, opcoes: { ...CALMO, ...opcoes } }); if (sim.acoes.atual) sim.acoes.cancelar('teste'); return sim; }
/** Tira tudo do corpo e do bolso: começa do zero. */
export function nu(sim) { const j = sim.jogador; j.maos.dir = j.maos.esq = null; j.bolsos.itens = []; for (const s in j.vestindo) delete j.vestindo[s]; j.presos = { cintura: [], costas: [] }; j.aparencia.roupas = {}; sim.itens.mexeu(); return sim; }
/** Tira o que ficou no chão ao alcance (a mochila do começo pode trazer faca e abridor). */
export function semNadaPerto(sim) { for (const { item } of [...sim.itens.L.chaoPerto()]) sim.itens.tirar(item); sim.itens.mexeu(); return sim; }
export function vestir(sim, tipo, extra) { const i = sim.itens.criar(tipo, extra), s = dados.itens[tipo].veste; sim.jogador.vestindo[s] = i; sim.itens.mexeu(); return i; }
export function acabar(sim, max = 400) { let n = 0; while (sim.acoes.atual && n < max * 30) { sim.passo(1 / 30); n++; } assert.ok(!sim.acoes.atual, `a ação "${sim.acoes.atual?.nome}" não acabou em ${max} s`); return n / 30; }
/** Executa e espera. Devolve os segundos que levou. */
export function fazer(sim, nome, args) { const r = sim.comandos.executar(nome, args); assert.ok(r.ok, `${nome}: ${r.motivo}`); return acabar(sim); }
export function recusa(sim, nome, args) { const r = sim.comandos.executar(nome, args); assert.ok(!r.ok, `${nome} devia ter sido recusado`); assert.ok(typeof r.motivo === 'string' && r.motivo.length > 4 && !/^[a-z_]+\./.test(r.motivo), `motivo ruim: ${r.motivo}`); return r.motivo; }
export const movel = (sim, tipo) => { const o = [...sim.mundo.objetos.values()].find((q) => q.tipo === tipo); assert.ok(o, `não há ${tipo} no pátio`); return o; };
/** Põe o jogador do lado do móvel, no mesmo cômodo. */
export function chegar(sim, o) { const m = sim.mundo, [w, d] = m.tamanho(o), c = m.comodo(o.x, o.z, o.k); const l = []; for (let a = -1; a <= w; a++) for (let b = -1; b <= d; b++) if (a < 0 || b < 0 || a >= w || b >= d) l.push([o.x + a, o.z + b]); for (const [x, z] of l) { if (m.solido(x, z, o.k) || m.comodo(x, z, o.k) !== c) continue; sim.jogador.por(x + 0.5, z + 0.5, o.k); if (sim.itens.L.alcanca(o)) return o; } assert.fail(`não alcanço ${o.tipo}`); }
export const lugar = (sim, id) => sim.itens.lugares().find((l) => l.id === id);
/** Todas as unidades com id, no jogador, no chão e nos móveis já abertos. */
export function contar(sim) { const r = {}, ids = new Map(); const ver = (l, onde) => { for (const i of l) if (i) { r[i.tipo] = Math.round(((r[i.tipo] || 0) + i.qtd) * 1e4) / 1e4; assert.ok(!ids.has(i.id), `${i.tipo} ${i.id} está em ${onde} e em ${ids.get(i.id)}`); ids.set(i.id, onde); if (i.itens) ver(i.itens, i.tipo); } }; const j = sim.jogador; ver([j.maos.dir, j.maos.esq !== j.maos.dir ? j.maos.esq : null], 'mãos'); ver(Object.values(j.vestindo), 'corpo'); ver(j.bolsos.itens, 'bolsos'); ver(j.presos?.cintura || [], 'cintura'); ver(j.presos?.costas || [], 'costas'); for (const o of sim.mundo.objetos.values()) { if (o.item) ver([o.item], 'chão'); if (o.itens) ver(o.itens, o.tipo); } return r; }
export const frasesDe = (sim) => { const l = []; sim.eventos.em('frase', (f) => l.push(f.texto)); sim.eventos.em('aviso', (f) => l.push(f.texto)); return l; };
/** Um móvel solto, já dentro do cômodo pedido. */
export function porMovel(sim, tipo, x, z, campos = {}) { return sim.mundo.por({ tipo, x, z, k: 0, r: 0, ...campos }); }
/** Prepara n móveis de mentira num lugar escolhido (cômodo, estado, renda, macro, dia), sem mexer no mundo. */
export function amostra(sim, tipo, n, { comodo = 'cozinha', estado = 'abandonada', renda = 1, macro = 'litoral', dia = 0, predio = 'casa_media', passou = null, prefixo = 'am', antes } = {}) {
  const S = sim.saque, l0 = S.lugar, p0 = S.passou, d0 = sim.tempo.dia, l = []; const p = { id: 'p_teste', tipo: predio, estado, renda, x0: 0, x1: 8, z0: 0, z1: 8, nome: 'Casa' }; S.lugar = () => ({ predio: p, comodo, estado, renda, dia, macro }); S.passou = () => passou; const m = sim.tempo.minutos; if (dia) sim.tempo.minutos = dia * 1440 + 600;
  try { for (let i = 0; i < n; i++) { p.id = `p_${prefixo}${i}`; const o = { id: `${prefixo}_${tipo}_${i}`, tipo, x: 12, z: 35, k: 0, r: 0 }; antes?.(o); S.preparar(o); l.push(o); } } finally { S.lugar = l0; S.passou = p0; sim.tempo.minutos = m; } void d0; return l;
}
