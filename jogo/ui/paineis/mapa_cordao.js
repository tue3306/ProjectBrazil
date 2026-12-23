// A beira no mapa de papel: aguada verde onde se viu ou se leu que o ar mata, e a linha à mão onde ninguém passou.
import { LARGURA, ALTURA_MAPA } from '../../world/tabelas.js';
const M = 16, L = Math.ceil(LARGURA / M), A = Math.ceil(ALTURA_MAPA / M); let pronta = { sim: null, cara: '', folha: null, traco: [], nomes: [] };
const ruido = (a, b) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Quanto se sabe de um ponto, de 0 a 1: some aos poucos na beirada do que foi visto, com borda de tinta e não de quadrado. */
function sabido(C, x, z, bl) {
  if (C.sabe) return 1; const a = x / bl - 0.5, b = z / bl - 0.5, i = Math.floor(a), l = Math.floor(b), u = a - i, v = b - l, dentro = (n, m) => Math.max(0, Math.min(Math.ceil(m / bl) - 1, n)) * bl + bl / 2, c = (p, q) => (C.conhece(dentro(p, LARGURA), dentro(q, ALTURA_MAPA)) ? 1 : 0);
  const w = (c(i, l) * (1 - u) + c(i + 1, l) * u) * (1 - v) + (c(i, l + 1) * (1 - u) + c(i + 1, l + 1) * u) * v; if (w <= 0) return 0;
  const nx = x / 90, nz = z / 90, p = Math.floor(nx), q = Math.floor(nz), s = nx - p, t = nz - q, n = (ruido(p, q) * (1 - s) + ruido(p + 1, q) * s) * (1 - t) + (ruido(p, q + 1) * (1 - s) + ruido(p + 1, q + 1) * s) * t, k = Math.max(0, Math.min(1, (w + (n - 0.5) * 0.5 - 0.12) / 0.6)); return k * k * (3 - 2 * k);
}
/** { folha: canvas do mundo inteiro (M metros por ponto), traco: [[x, z, x2, z2]], nomes: [[x, z]] } ou null enquanto não se sabe de nada. */
export function beiraNoMapa(sim) {
  const C = sim.cordao; if (!C?.vale || !(C.sabe || C.vistos.size)) return null; const cara = `${C.sabe}|${C.vistos.size}|${C.meus.length}`; if (pronta.sim === sim && pronta.cara === cara) return pronta;
  const folha = document.createElement('canvas'); folha.width = L; folha.height = A; const g = folha.getContext('2d'), im = g.createImageData(L, A), d = im.data, aviso = C.B.faixa.gas_m + 30, F = new Float32Array(L * A).fill(1e3), bl = C.B.mapa.bloco_m, FUNDO = Math.ceil(760 / M);
  for (let z = 0; z < A; z++) for (let x = 0; x < L; x++) {
    if (x === FUNDO && z >= FUNDO && z < A - FUNDO) x = L - FUNDO; const px = (x + 0.5) * M, pz = (z + 0.5) * M; const w = sabido(C, px, pz, bl); if (w <= 0) continue; const f = C.folga(px, pz); if (w > 0.45) F[z * L + x] = f; if (f > aviso) continue;
    const r = ruido(x, z), m = ruido(x >> 2, z >> 2), u = f <= 0 ? 1 : 1 - f / aviso, i = (z * L + x) * 4; d[i] = 74 + 20 * r; d[i + 1] = 92 + 18 * m; d[i + 2] = 34 + 10 * r; d[i + 3] = 255 * w * Math.min(0.86, (f <= 0 ? 0.66 : 0.52 * u * u) * (0.78 + 0.34 * m) + (f <= 0 && (x + z) % 5 === 0 ? 0.16 : 0));
  }
  g.putImageData(im, 0, 0);
  // o risco onde o ar mata: um pedaço por casa da grade cortada pela linha
  const traco = [], nomes = []; for (let z = 0; z + 1 < A; z++) for (let x = 0; x + 1 < L; x++) { const i = z * L + x, a = F[i], b = F[i + 1], c = F[i + L], e = F[i + L + 1]; if (a === 1e3 || b === 1e3 || c === 1e3 || e === 1e3) continue; const n = (a < 0) + (b < 0) + (c < 0) + (e < 0); if (!n || n === 4) continue; const p = [], corta = (q, r, x0, z0, dx, dz) => { if (q < 0 !== r < 0) { const u = q / (q - r); p.push((x + 0.5 + x0 + dx * u) * M, (z + 0.5 + z0 + dz * u) * M); } }; corta(a, b, 0, 0, 1, 0); corta(c, e, 0, 1, 1, 0); corta(a, c, 0, 0, 0, 1); corta(b, e, 1, 0, 0, 1); if (p.length >= 4) { traco.push(p); if (nomes.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 1100)) nomes.push([p[0], p[1]]); } }
  return (pronta = { sim, cara, folha, traco, nomes });
}
