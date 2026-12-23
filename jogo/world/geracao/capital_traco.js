// O traço da capital nova, ao sul: tudo o que é medida e lugar, em metros do mundo. O desenho do mapa, o terreno, as vias e as quadras leem daqui.
// Oeste → leste: praça do cruzeiro, memorial, centro de convenções, estádio, torre, rodoviária, teatro e museu, catedral, ministérios, casa das leis, praça seca, lago.
import { TAM } from '../tabelas.js';
/** Meio do eixo monumental (z) e onde os dois eixos se cruzam (x). */
export const EIXO_Z = 6080, CRUZ_X = 1984;
/** Asas: de ponta a ponta do eixo em arco, e onde começam as quadras. */
export const ASA = { n0: 4352, n1: 5632, s0: 6528, s1: 7808 };
/** Eixo rodoviário: as duas pontas recuam para oeste. */
export const arco = (z) => CRUZ_X - 1.2e-4 * (z - EIXO_Z) ** 2;
/** Avenidas paralelas ao arco, de fora das quadras. */
export const avenidaOeste = (z) => arco(z) - 310 - 0.031 * Math.abs(z - EIXO_Z), avenidaLeste = (z) => arco(z) + 310 + 0.031 * Math.abs(z - EIXO_Z);
/** Pistas do eixo monumental e nível dos dois andares da rodoviária. */
export const PISTA_N = 6022, PISTA_S = 6138, NIVEL = 66, ALTO = 71.2;
/** Cota do chão da capital: do alto do cruzeiro até a beira do lago. */
const COTAS = [[0, 82], [832, 78], [1984, 66], [2880, 58.5], [3010, 58], [3300, 54.5], [3900, 57]];
export function cota(x) { if (x <= 0) return 82; for (let i = 1; i < COTAS.length; i++) if (x < COTAS[i][0]) { const [a, p] = COTAS[i - 1], [b, q] = COTAS[i]; return p + (q - p) * ((x - a) / (b - a)); } return 57; }
/** O lago abraça a cidade pelo leste, com um braço ao norte e outro ao sul: [x, z, meia largura]. */
export const LAGO = [[2130, 4560, 40], [2380, 4700, 88], [2690, 4960, 135], [3010, 5330, 185], [3330, 5740, 225], [3480, 6090, 245], [3420, 6480, 235], [3150, 6900, 190], [2850, 7260, 150], [2590, 7560, 115], [2400, 7790, 80], [2300, 7930, 42]];
/** Dois dedos de água que entram pelo leste. */
const DEDOS = [[[3330, 5740, 150], [3560, 5480, 78], [3700, 5230, 30]], [[3150, 6900, 150], [3480, 7180, 84], [3640, 7470, 34]]];
const recorte = (x, z) => Math.sin(x / 61 + z / 143) * 13 + Math.sin(z / 47 - x / 173) * 11 + Math.sin((x + z) / 29) * 4;
/** Trechos da margem com o que não muda de um ponto para outro já calculado: o desenho do mapa pergunta por mais de um milhão de pontos. */
const TRECHOS = [LAGO, ...DEDOS].flatMap((l) => l.slice(1).map(([bx, bz, br], i) => { const [ax, az, ar] = l[i], dx = bx - ax, dz = bz - az; return { ax, az, ar, dx, dz, dr: br - ar, q: dx * dx + dz * dz }; }));
/** Metros até a margem: negativo dentro d'água. A raiz simples só descarta o trecho que não tem como ser o mais perto; a conta que vale é a de sempre. */
export function margem(x, z) { let m = Infinity; for (let i = 0; i < TRECHOS.length; i++) { const { ax, az, ar, dx, dz, dr, q } = TRECHOS[i]; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / q)), ex = x - ax - dx * t, ez = z - az - dz * t; if (Math.sqrt(ex * ex + ez * ez) - ar - dr * t > m + 1e-6) continue; const d = Math.hypot(ex, ez) - ar - dr * t; if (d < m) m = d; } return m + (m < 200 ? recorte(x, z) : 0); }
/** Pátios de chão plano: [x, z, largura, fundo, altura]. */
export const PATIOS = [[1920, 6032, 128, 96, NIVEL], [1936, 5944, 96, 44, ALTO], [1936, 6172, 96, 44, ALTO], [2822, 6034, 82, 92, 58.6], [2946, 6034, 116, 92, 58]];
/** Praça seca, atrás da casa das leis. */
export const PRACA = { x0: 2946, z0: 6034, x1: 3062, z1: 6126 };
/** As quatro superquadras de uma fileira (setor sz inteiro): de oeste para leste, cada uma com 112 m de frente. */
export const LADO_Q = 112;
export function fileira(sz) { const z0 = sz * TAM, a = arco(z0), b = arco(z0 + TAM), lo = Math.min(a, b), hi = Math.max(a, b); const o1 = Math.floor(lo - 56 - LADO_Q), l1 = Math.ceil(hi + 56); return [o1 - 12 - LADO_Q, o1, l1, l1 + LADO_Q + 12]; }
export const naAsa = (sz) => (sz >= ASA.n0 / TAM && sz < ASA.n1 / TAM) || (sz >= ASA.s0 / TAM && sz < ASA.s1 / TAM);
/** Setores do miolo, um por letra, colunas 6 a 23 (x 768 a 3072), fileiras 44 a 50 (z 5632 a 6528). Ponto: cerrado. */
export const MIOLO = {
  44: '.qq...MMCXBBUU....',
  45: '.qq.EEHHCXBaaaaa..',
  46: '.GGVEEHHSXtjnnnJLg',
  47: 'ZZZZZZZZZZZZZZZZZZ',
  48: '.TTPPPHHSXbmKssALr',
  49: '..PPPPHHCXBaaaaa..',
  50: '..PPPPMMCXBBUU....',
};
export const zona = (sx, sz) => MIOLO[sz]?.[sx - 6] ?? '.';
/** Largura da faixa institucional a leste da avenida e das casas geminadas a oeste. */
const FAIXA = 128;
/** Região desenhada do ponto (só na metade de baixo do mapa) ou null fora da capital. */
export function regiaoDaCapital(x, z) {
  const sz = Math.floor(z / TAM); if (margem(x, z) < 0) return 'agua';
  if (sz >= 44 && sz <= 50) return zona(Math.floor(x / TAM), sz) === '.' ? satelite(x, z) : 'esplanada';
  if (naAsa(sz)) { const w = avenidaOeste(z), l = avenidaLeste(z); const wm = Math.min(avenidaOeste(sz * TAM), avenidaOeste((sz + 1) * TAM)), lm = Math.max(avenidaLeste(sz * TAM), avenidaLeste((sz + 1) * TAM)); if (x >= w - 12 && x < l + 12) return 'superquadras'; if (x >= l + 12 && x < lm + 12 + FAIXA && margem(x, z) > 90) return 'superquadras'; if (x < w - 12 && x >= Math.floor((wm - 12 - FAIXA) / 64) * 64) return 'cidade_satelite'; }
  return satelite(x, z);
}
/** Cidades-satélites, longe, com cerrado no meio: [x0, z0, x1, z1] em quadras de 64 m, com os cantos comidos. */
export const SATELITES = [[64, 4864, 512, 5312], [64, 7040, 576, 7616]];
function satelite(x, z) { for (const [x0, z0, x1, z1] of SATELITES) { if (x < x0 || z < z0 || x >= x1 || z >= z1) continue; const a = Math.floor((x - x0) / 64), b = Math.floor((z - z0) / 64), A = (x1 - x0) / 64 - 1, B = (z1 - z0) / 64 - 1; if (Math.min(a, A - a) + Math.min(b, B - b) >= 1) return 'cidade_satelite'; } return null; }
