// Ajuda dos testes: monta o jogo sem janela.
import fs from 'node:fs';
import { carregarDados } from '../jogo/core/dados.js';
import { carregarTextos } from '../jogo/core/texto.js';
import { Simulacao } from '../jogo/sim/simulacao.js';
import { geradorNaHora } from '../jogo/world/geradores.js';
import { gerarPatio, PATIO } from '../jogo/world/geracao/patio.js';
const raiz = new URL('../jogo/', import.meta.url); export const lerTexto = async (c) => fs.promises.readFile(new URL(c, raiz), 'utf8');
export const dados = await carregarDados(lerTexto, { conferir: false }); await carregarTextos(lerTexto);
const bin = (n) => { const b = fs.readFileSync(new URL(`assets/mapa/${n}.bin`, raiz)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
export const mapas = { altura: new Uint16Array(bin('altura')), regioes: new Uint8Array(bin('regioes')) };
export const ctx = (semente = 'teste') => ({ semente, dados, mapas });
/** Jogo no pátio de prova (rápido). */
export async function noPatio({ semente = 'teste', pessoa = { nome: 'Teste' }, lugar = PATIO, opcoes } = {}) { const c = ctx(semente); const sim = new Simulacao({ dados, semente, opcoes, gerador: { agora: (sx, sz) => gerarPatio(c, sx, sz) } }); await sim.comecar({ pessoa, lugar }); return sim; }
/** Jogo no mapa de verdade. */
export async function noMapa({ semente = 'teste', pessoa = { nome: 'Teste' }, lugar, opcoes } = {}) { const sim = new Simulacao({ dados, semente, opcoes, gerador: geradorNaHora(ctx(semente)) }); await sim.comecar({ pessoa, lugar }); return sim; }
export const rodar = (sim, segundos, dt = 1 / 60) => { for (let i = 0, n = Math.round(segundos / dt); i < n; i++) sim.passo(dt); };
export const rodarMinutos = (sim, minutos, dt = 0.25) => rodar(sim, minutos * sim.tempo.segundosPorMinuto, dt);
/** Reprova se algum sistema deu erro. nomes: só estes (durante a obra); sem nomes, todos. */
export function semFalhas(sim, ...nomes) { const f = sim.falhas.filter((x) => !nomes.length || nomes.includes(x.sistema)); if (f.length) throw new Error(f.map((x) => `${x.sistema}.${x.metodo} (${x.vezes}x): ${x.erro.stack}`).join('\n')); }
