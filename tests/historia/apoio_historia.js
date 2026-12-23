// Ajuda dos testes da história: partidas curtas, viagem pelo mapa e o relógio rápido (só os sistemas que a história usa andam).
import assert from 'node:assert/strict';
import { dados, noMapa, noPatio, rodar, rodarMinutos, semFalhas, ctx } from '../apoio.js';
import { irPara } from '../../jogo/sim/depurar.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
import { geradorNaHora } from '../../jogo/world/geradores.js';
import { gerarPatio } from '../../jogo/world/geracao/patio.js';
export { assert, dados, noMapa, noPatio, rodar, rodarMinutos, irPara };
export const LUGARES = { suburbio: { x: 3860, z: 3100 }, morro: { x: 4340, z: 1150 }, satelite: { x: 1376, z: 3014 }, orla: { x: 4900, z: 1700 }, centro: { x: 4300, z: 2370 } };
export const MEUS = ['mapa', 'radio', 'acontecimentos', 'objetivos'];
/** Partida no mapa de verdade, quieta: sem fome, sede e sono, sem ninguém, sem evento sorteado (mude em opcoes). */
export async function partida({ semente = 'historia', em = 'suburbio', opcoes = {}, pessoa } = {}) { return noMapa({ semente, pessoa, lugar: { ...(LUGARES[em] || em), k: 0, procurar: true }, opcoes: { populacao: 0, npcs: 0, eventos: 0, fome: 0, sede: 0, sono: 0, ...opcoes } }); }
export const falhei = (sim) => semFalhas(sim, ...MEUS);
/** Guarda o que passa pelos eventos: { frases, radio, objetivos, acontecimentos } */
export function ouvir(sim) { const r = { frases: [], radio: [], objetivos: [], acontecimentos: [], cenas: [], epocas: [], sons: {} }; const e = sim.eventos; e.em('frase', (d) => r.frases.push({ ...d, dia: sim.tempo.dia })); e.em('radio', (d) => r.radio.push({ ...d, dia: sim.tempo.dia, em: sim.tempo.minutos })); e.em('objetivo', (d) => r.objetivos.push({ ...d, dia: sim.tempo.dia })); e.em('acontecimento', (d) => r.acontecimentos.push({ ...d, dia: sim.tempo.dia, em: sim.tempo.minutos })); e.em('cena:montada', (d) => r.cenas.push(d)); e.em('epoca', (d) => r.epocas.push(d)); e.em('som', (d) => { r.sons[d.tipo] = (r.sons[d.tipo] || 0) + 1; }); return r; }
/** Só estes sistemas andam: sessenta dias cabem em segundos. O resto continua de pé e respondendo, mas parado. */
export function soHistoria(sim, nomes = ['clima', 'som', 'cronica', 'mente', ...MEUS]) { sim.nomes.forEach((n, i) => { if (!nomes.includes(n)) for (const m of ['passo', 'minuto', 'hora', 'dia']) sim.sistemas[i][m] = () => {}; }); sim.mente.passo = () => {}; sim.mente.minuto = () => {}; return sim; }
/** Vive n dias no relógio rápido. a cada dia chama aoDia(dia). */
export function viver(sim, dias, { dt = 2.5, aoDia, limite_s = 40 } = {}) { const fim = sim.tempo.minutos + dias * 1440, t0 = performance.now(); let d = sim.tempo.dia; while (sim.tempo.minutos < fim) { sim.passo(dt); if (sim.tempo.dia !== d) { d = sim.tempo.dia; aoDia?.(d); if (performance.now() - t0 > limite_s * 1000) throw new Error(`só deu para viver até o dia ${d} em ${limite_s} s`); } } }
/** Chega perto por fora, de cada lado, até a condição valer: é assim que as cenas são montadas, sempre longe da vista. */
export async function rodear(sim, x, z, pronto, longe = 72, seg = 5) { for (const [a, b] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) { await irPara(sim, x + a * longe, z + b * longe); rodar(sim, seg, 0.1); if (pronto()) return true; } return false; }
export function fazer(sim, nome, args, seg = 0) { const r = sim.comandos.executar(nome, args); assert.ok(r.ok, `${nome} recusado: ${r.motivo}`); if (seg) rodar(sim, seg, 0.1); return r; }
export const opcoesDe = (sim, alvo) => sim.interacoes.opcoes(alvo);
export const objetos = (sim, fn) => [...sim.mundo.objetos.values()].filter(fn);
export const ganhar = (sim, tipo, extra = {}) => { const i = sim.itens.criar(tipo, extra); sim.itens.dar(i); return i; };
export const textos = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v : []);
/** Salva, volta de um texto e devolve a partida nova, com o mapa carregado. */
export async function voltar(sim, patio = false) { const d = JSON.parse(sim.fotografar()); const c = ctx(sim.semente); const s2 = await Simulacao.carregar(d, { dados, gerador: patio ? { agora: (sx, sz) => gerarPatio(c, sx, sz) } : geradorNaHora(c) }); return { d, s2 }; }
