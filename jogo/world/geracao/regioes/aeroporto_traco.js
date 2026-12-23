// Medidas do aeroporto da capital, em metros do mundo. O desenho do mapa, a missão do avião, o voo e a ameaça leem daqui.
// De oeste para leste: rodovia, barreira, estacionamento, terminal, pátio, pista de rolagem, pista de pouso, cerca. De norte para sul: avião caído, triagem, carga, terminal, torre, combustível, manutenção, hangares, hangar militar.
import { LETREIROS } from '../../letreiros.js'; import { mistura, Sorteio } from '../../../core/sementes.js';
export const H = 77, ANDAR = 3;
/** Pista de pouso (norte a sul), pista de rolagem e as ligações entre as duas: [z de, z até]. */
export const PISTA = { x0: 1062, x1: 1094, z0: 4560, z1: 5600 }, TAXI = { x0: 1006, x1: 1019, z0: 4560, z1: 5600 }, LIGACOES = [[4566, 4580], [4860, 4874], [5180, 5194], [5584, 5598]];
/** A pista de terra da fazenda, o segundo aeródromo (regioes.json › pista_pouso). */
export const PISTA_ROCA = { x0: 1930, x1: 1950, z0: 1090, z1: 1290 }, ROCA = [1912, 1070, 1984, 1310];
/** Pátios de concreto: [x0, z0, x1, z1]. */
export const PATIO = [880, 4946, 1006, 5250], PATIO_MANUTENCAO = [996, 5262, 1006, 5318], PATIO_LEVE = [950, 5376, 1006, 5500], PATIO_MILITAR = [962, 5534, 1006, 5580], RUA_SERVICO = [884, 5250, 891, 5600];
/** Terreno aplainado e a cerca: os três lugares de regioes.json. */
export const LOTES = [[748, 4944, 1136, 5324], [892, 4488, 1136, 4944], [880, 5324, 1136, 5620]];
export const TERMINAL = { x: 816, z: 4996, w: 64, d: 120 }, CARGA = { x: 818, z: 4950, w: 62, d: 38 }, TORRE = { x: 903, z: 5143, w: 6, d: 6 }, CONTROLE = { x: 909, z: 5143, w: 18, d: 10 }, BOMBEIROS = { x: 938, z: 5146, w: 46, d: 26 }, MANUTENCAO = { x: 952, z: 5268, w: 46, d: 44 }, DEPOSITO = { x: 898, z: 5262, w: 46, d: 40 }, ESCOLA = { x: 902, z: 5392, w: 22, d: 18 }, DONO = { x: 902, z: 5436, w: 16, d: 14 }, METEORO = { x: 914, z: 4800, w: 10, d: 8 }, MILITAR = { x: 930, z: 5540, w: 34, d: 32 };
/** Hangares pequenos, de boca para o leste: [z, o que guarda]. Todos em x 930, 20 de fundo por 18 de largura. */
export const HANGARES = [[5382, 'teco_a'], [5404, 'carcaca'], [5426, 'jatinho'], [5448, 'teco_b'], [5470, 'oficina']], HANGAR_X = 930;
/** Jatos grandes: célula do meio da cabine, quarto de volta do nariz (0 sul, 1 leste, 2 norte, 3 oeste), pintura, portão. */
export const JATOS = [{ id: 'portao1', x: 921, z: 5014, r: 3, v: 0 }, { id: 'portao2', x: 921, z: 5056, r: 3, v: 1 }, { id: 'portao3', x: 921, z: 5098, r: 3, v: 2 }, { id: 'voo1187', x: 1012, z: 4800, r: 2, v: 1 }], CAIDO = { x: 1070, z: 4516, r: 2 };
/** Local do jato (a: para o nariz, b: para a asa esquerda) → mundo, e lado local → lado do mundo (0 -z, 1 +x, 2 +z, 3 -x). */
export const doJato = (j, a, b) => (j.r === 0 ? [j.x + b, j.z + a] : j.r === 1 ? [j.x + a, j.z - b] : j.r === 2 ? [j.x - b, j.z - a] : [j.x - a, j.z + b]);
const LADO = [[0, 1, 2, 3], [3, 0, 1, 2], [2, 3, 0, 1], [1, 2, 3, 0]]; export const ladoDoJato = (j, l) => LADO[j.r][l];
/** Subsolo do terminal e túnel de serviço (camada -1): retângulos [x0, z0, x1, z1]. */
export const PORAO = [[852, 5012, 880, 5046], [852, 5046, 866, 5070], [866, 5046, 880, 5070]], TUNEL = [[868, 4984, 871, 5012], [862, 4978, 871, 4984], [858, 5070, 861, 5149], [861, 5146, 903, 5149]], POCO_TORRE = [903, 5143, 909, 5149];
/** Pontos que a história, a missão e o voo procuram. */
export const LUGAR = { cabeceira_norte: [1078, 4566, 0], cabeceira_sul: [1078, 5594, 2], painel: [824, 5030], central: [859, 4997], torre_k: 7, som: [820, 4999, 1], biruta: [1046, 5080] };
export const emRet = (r, x, z) => x >= r[0] && z >= r[1] && x < r[2] && z < r[3];
export const noAeroporto = (x, z) => LOTES.some((r) => emRet(r, x, z));
/** Pavimento de avião com f metros de beira: ali nada alto nem duro nasce, para a asa passar. */
export const beiraDoPavimento = (x, z, f = 11) => noAeroporto(x, z) && ([TAXI, PISTA].some((q) => x > q.x0 - f && x < q.x1 + f) || [PATIO, PATIO_MANUTENCAO, PATIO_LEVE, PATIO_MILITAR].some((q) => emRet([q[0] - f, q[1] - f, q[2] + f, q[3] + f], x, z)) || LIGACOES.some(([a, b]) => x > TAXI.x0 && x < PISTA.x1 && z > a - f && z < b + f));
/** Número do letreiro na lista (world/letreiros.js), pelo que está escrito nele. */
export const placaDe = (a) => Math.max(0, LETREIROS.findIndex((l) => l.a === a));
/** Qual papel conta a senha de qual armário. */
export const PAPEL_DO_COFRE = { 'aeroporto.bilhete.tripulacao': 'tripulacao', 'aeroporto.bilhete.administracao': 'administracao', 'aeroporto.bilhete.escola': 'escola', 'aeroporto.bilhete.dono': 'dono' };
/** Senha de cada armário: a mesma para quem desenha o mapa e para quem confere na hora de abrir. Fiscal e torre se descobrem pela história. */
export function senhaDe(semente, cofre) { if (cofre === 'fiscal') return '1187'; if (cofre === 'torre') return '0632'; if (cofre === 'cambio') return '0564'; const s = new Sorteio(mistura(String(semente), 'cofre_aeroporto', cofre)); return String(cofre === 'dono' ? s.inteiro(1961, 1989) : cofre === 'escola' ? s.inteiro(1214, 1687) : s.inteiro(1903, 9871)); }
