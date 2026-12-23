// O mapa desenhado inteiro, 1 pixel = 4 m: a metade de cima vem de assets/mapa; a de baixo é pintada aqui, por função pura.
// completar({ altura, regioes }, versao) → { altura: Uint16Array, regioes: Uint8Array } de L × A
import { REGIOES, MAPA, ALTURA_MAPA, ALTURA_ANTIGA, divisaSerra, divisaLitoral } from '../tabelas.js';
import { regiaoDaCapital, cota } from './capital_traco.js';
import { pintarEnseada } from './enseada.js';
import { regiaoDeMinas, CAIXA } from './minas_traco.js'; import { regiaoDaGaroa, CAIXA as GAROA } from './garoa_traco.js';
export const L = 1536, A = ALTURA_MAPA / 4, AV = ALTURA_ANTIGA / 4;
const R = Object.fromEntries(REGIOES.map((n, i) => [n, i]));
const h2 = (a, b, s) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + s) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const onda = (x, z, s) => { const x0 = Math.floor(x), z0 = Math.floor(z), u = x - x0, v = z - z0, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), a = h2(x0, z0, s), b = h2(x0 + 1, z0, s), c = h2(x0, z0 + 1, s), d = h2(x0 + 1, z0 + 1, s); return a + (b - a) * p + (c - a) * q + (a - b - c + d) * p * q; };
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/** Valor de uma tabela [[z, v], ...] com passagem macia. */
const tabela = (l, z) => { if (z <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (z < l[i][0]) return mix(l[i - 1][1], l[i][1], suave(l[i - 1][0], l[i][0], z)); return l[l.length - 1][1]; };
/** A linha do mar ao sul do Farol: ponta de pedra, enseada e costão. */
const COSTA = [[4400, 5364], [4760, 5470], [5060, 5400], [5560, 5020], [6100, 5170], [6900, 5010], [7500, 5190], [8192, 5080]];
const IGUAL = 16; // as primeiras fileiras repetem a última de cima: a emenda não aparece
function sul(cru, altura, regioes) {
  const fim = (AV - 1) * L, linhaR = cru.regioes.subarray(fim, fim + L), linhaH = cru.altura.subarray(fim, fim + L); const velho = (x) => { const a = Math.max(0, Math.min(L - 1.001, x / 4 - 0.5)), i = a | 0; return linhaH[i] + (linhaH[i + 1] - linhaH[i]) * (a - i); };
  for (let j = AV; j < A; j++) {
    const z = j * 4 + 2, i0 = j * L; if (j < AV + IGUAL) { altura.set(linhaH, i0); regioes.set(linhaR, i0); continue; }
    const s = divisaSerra(z) + 4, l = divisaLitoral(z) + 8, c = tabela(COSTA, z) + (onda(z / 150, 3, 71) - 0.5) * 90 * suave(4300, 4700, z), praia = c - 328 * (1 - suave(4760, 4960, z)), mata = suave(4560, 4980, z);
    for (let a = 0; a < L; a++) {
      const x = a * 4 + 2, i = i0 + a; if (x >= c) { regioes[i] = 0; altura[i] = 0; continue; }
      const v = x < s ? (x / s) * 2052 : x < l ? 2052 + ((x - s) / (l - s)) * 1540 : 3592 + ((x - l) / (c - l)) * 1770; altura[i] = velho(v);
      if (x < s && z > 4180) { /* capital e o lago dela */ const p = suave(4180, 4420, z) * (1 - suave(3640, 3900, x)) * (1 - suave(s - 260, s, x)); if (p > 0) altura[i] += ((cota(x) / 120) * 65535 - altura[i]) * p; const nome = regiaoDaCapital(x, z); if (nome) { regioes[i] = R[nome]; continue; } }
      regioes[i] = x < s ? R.cerrado : x < l ? R.serra_mata : x > praia ? R.orla : mata > 0 && (x - l) / (praia - l) < mata * 1.05 + (onda(x / 90, z / 90, 72) - 0.5) * 0.5 * suave(0, 0.2, mata) ? R.serra_mata : R.suburbio;
    }
  }
}
/** No mapa 2 a capital velha, no canto de cima, nunca existiu: fica o lago, um núcleo de sítios e uma cidade-satélite no meio do cerrado. */
function campo(regioes) {
  for (let j = 0; j < AV; j++) for (let a = 0; a < 512; a++) {
    const i = j * L + a, r = regioes[i]; if (r !== R.superquadras && r !== R.esplanada) continue; const x = a * 4 + 2, z = j * 4 + 2;
    regioes[i] = x >= 448 && x < 960 && z >= 1088 && z < 1408 ? R.cidade_satelite : ((x - 620) / 330) ** 2 + ((z - 2010) / 250) ** 2 < 1 ? R.rural : R.cerrado;
  }
}
/** O arraial, a mina e o bairro da pedreira, no alto da serra: só no mapa 2. */
function minas(regioes) { for (let j = CAIXA.z0 >> 2; j < CAIXA.z1 >> 2; j++) for (let a = CAIXA.x0 >> 2; a < CAIXA.x1 >> 2; a++) { const nome = regiaoDeMinas(a * 4 + 2, j * 4 + 2); if (nome) regioes[j * L + a] = R[nome]; } }
/** São Paulo, no planalto ao sul da serra: só no mapa 2, e depois do sul, porque fica abaixo da linha 4096. */
function garoa(regioes) { for (let j = GAROA.z0 >> 2; j < GAROA.z1 >> 2; j++) for (let a = GAROA.x0 >> 2; a < GAROA.x1 >> 2; a++) { const nome = regiaoDaGaroa(a * 4 + 2, j * 4 + 2); if (nome) regioes[j * L + a] = R[nome]; } }
const prontos = new WeakMap();
/** Desenho já completado por outro operário: fica como se tivesse sido feito aqui. */
export const guardarDesenho = (cru, versao, d) => { const g = prontos.get(cru) || {}; g[versao] = d; prontos.set(cru, g); return d; };
/** cru: os dois mapas como saem do arquivo (L × AV). A mesma entrada devolve sempre o mesmo objeto. */
export function completar(cru, versao = MAPA) {
  if (cru.regioes.length === L * A) return cru; let g = prontos.get(cru); if (!g) prontos.set(cru, (g = {})); if (g[versao]) return g[versao];
  const altura = new Uint16Array(L * A), regioes = new Uint8Array(L * A); altura.set(cru.altura); regioes.set(cru.regioes); if (versao >= 2) { campo(regioes); minas(regioes); } sul(cru, altura, regioes); if (versao >= 2) { garoa(regioes); pintarEnseada(altura, regioes, R, L, onda); } return (g[versao] = { altura, regioes, versao });
}
