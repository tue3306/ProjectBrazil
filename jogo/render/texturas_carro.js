// Farol, pisca e lanterna desenhados em 256 pontos, no mesmo esquema dos cartões de folha (superfície + 300, lugar no desenho em aux.yz).
// Metade de cima: carcaça escura com dois refletores redondos. Embaixo à esquerda: um refletor só. Embaixo à direita: lente canelada, que pega a cor do vértice.
const N = 256, AREA = N * N; const L = (v, a, b) => (v < a ? a : v > b ? b : v), S = (a, b, v) => { const t = L((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sorte = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** Refletor de lata facetada, com a lâmpada no meio. d = distância ao centro sobre o raio, an = ângulo. Devolve [r, g, b] ou null fora dele. */
function refletor(d, an, gomos) {
  if (d > 1.1) return null; if (d > 1) return [0.02, 0.02, 0.02]; if (d > 0.93) { const q = 0.3 + 0.2 * Math.cos(an - 2.2); return [q, q, q * 1.03]; }
  if (d < 0.2) { const q = d < 0.12 ? 0.5 : 0.3; return d > 0.17 ? [0.08, 0.075, 0.06] : [q * 1.05, q * 0.86, q * 0.5]; }
  const g = ((an / 6.28318 + 1) * gomos) % gomos, i = Math.floor(g), f = Math.abs(g - i - 0.5) * 2, anel = d < 0.45 ? 0 : d < 0.7 ? 1 : 2, m = [0.2, 0.45, 0.7, 0.93], beira = Math.min(d - m[anel], m[anel + 1] - d); const q = (0.24 + sorte(i * 3 + anel * 71) * 0.3 + 0.1 * Math.cos(an - 2.2) + (anel === 1 ? 0.05 : 0)) * (1 - 0.5 * S(0.8, 1, f)) * (0.55 + 0.45 * S(0, 0.035, beira)); return [q, q * 1.01, q * 1.03];
}
export function farol() {
  const D = { r: new Float32Array(AREA), g: new Float32Array(AREA), b: new Float32Array(AREA), a: new Float32Array(AREA).fill(0.9) }; for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    let c = null; if (y < 128) for (const [cx, cy, R, n] of [[72, 64, 55, 30], [184, 66, 45, 26]]) { const dx = x - cx, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy) / R; if (d < 1.1) c = refletor(d, Math.atan2(dy, dx), n); } else if (x < 128) { const dx = x - 64, dy = y - 192, d = Math.sqrt(dx * dx + dy * dy) / 56; D.a[i] = L(0.5 + (1.06 - d) * 4, 0, 0.9); /* recortado: serve para farol redondo de moto, trator e bugue */ if (d < 1.1) c = refletor(d, Math.atan2(dy, dx), 30); } else { const u = ((x - 128) / 9) % 1, q = (0.36 + 0.2 * Math.sin(u * Math.PI)) * (0.85 + 0.15 * Math.cos(((y - 128) / 128) * 9)) * (S(0, 5, Math.min(x - 128, 255 - x, y - 128, 255 - y)) * 0.6 + 0.4); c = [q, q, q]; }
    if (!c) { const q = 0.045 + 0.05 * S(30, 0, y % 128) + (((x * 7 + y * 13) % 11) / 11) * 0.016; c = [q, q, q * 1.05]; } D.r[i] = c[0]; D.g[i] = c[1]; D.b[i] = c[2]; }
  return D;
}
export const DUPLO = [0, 0, 1, 0.5], UM = [0, 0.5, 0.5, 1], LENTE = [0.5, 0.5, 1, 1];
