// Acabamento fino: o mesmo desenho do item, com curva lisa e quina arredondada que pega luz.
// Só fica ligado enquanto se fotografa para o inventário (miniaturas.js). No mundo, onde o item tem poucos pontos na tela, vale a forma leve.
import * as T from '/assets/three/three.module.js';
import { RoundedBoxGeometry } from '/assets/three/RoundedBoxGeometry.js';

export const FINO = { liga: false };
/** Roda fn com o acabamento fino ligado. */
export function emFino(fn) { const antes = FINO.liga; FINO.liga = true; try { return fn(); } finally { FINO.liga = antes; } }
/** Quantos lados um redondo ganha. Até 4 é forma de propósito (barra, telha, pirâmide). */
export const lados = (l) => (l <= 4 ? l : l <= 6 ? 20 : l <= 9 ? 30 : 48);
const guardadas = new Map(); const guarda = (chave, criar) => { let g = guardadas.get(chave); if (!g) { if (guardadas.size > 900) guardadas.clear(); guardadas.set(chave, (g = criar())); } return g; };

const QUINA = 0.72;   // acima deste ângulo (rad) a dobra é quina de verdade; abaixo, é curva desenhada com poucos pontos
/** Contorno [[raio, altura], ...] com as curvas alisadas e as quinas com um friso arredondado. */
export function alisar(pontos) {
  const P = pontos.filter((p, i) => !i || Math.hypot(p[0] - pontos[i - 1][0], p[1] - pontos[i - 1][1]) > 1e-6); const s = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const [a, b, c] = [P[i - 1], P[i], P[i + 1]]; const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]); const u = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], v = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2];
    const giro = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])); if (giro < 0.02) { s.push(b); continue; }
    const dura = giro > QUINA, r = dura ? Math.min(0.0014, l1 * 0.32, l2 * 0.32) : Math.min(l1, l2) * 0.46, n = dura ? 3 : 6; const p = [b[0] - u[0] * r, b[1] - u[1] * r], q = [b[0] + v[0] * r, b[1] + v[1] * r];
    for (let k = 0; k <= n; k++) { const t = k / n, m = 1 - t; s.push([m * m * p[0] + 2 * m * t * b[0] + t * t * q[0], m * m * p[1] + 2 * m * t * b[1] + t * t * q[1]]); }
  }
  s.push(P[P.length - 1]); return s;
}
/** Sólido de torno com contorno de baixo para cima e a face para fora. A normal pesa pelo tamanho da face: o liso fica liso até a beira do friso. */
export function torno(pontos, n) {
  const P = alisar(pontos), L = P.length, pos = [], nor = [], uv = [], ind = []; let total = 0; const anda = [0]; for (let i = 1; i < L; i++) anda.push((total += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])));
  const N = P.map((_, i) => { let x = 0, y = 0; for (const k of [i, i + 1]) if (k > 0 && k < L) { const dr = P[k][0] - P[k - 1][0], dh = P[k][1] - P[k - 1][1]; const q = Math.hypot(dr, dh); x += dh * q; y -= dr * q; } const l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  for (let j = 0; j <= n; j++) { const a = (j / n) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); for (let i = 0; i < L; i++) { pos.push(P[i][0] * s, P[i][1], P[i][0] * c); nor.push(N[i][0] * s, N[i][1], N[i][0] * c); uv.push(j / n, anda[i] / total); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < L - 1; i++) { const a = j * L + i, b = a + L; if (P[i][0] > 1e-7) ind.push(a, b, a + 1); if (P[i + 1][0] > 1e-7) ind.push(b, b + 1, a + 1); }
  return monta(pos, nor, uv, ind);
}
function monta(pos, nor, uv, ind) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ind); if (!nor) g.computeVertexNormals(); return g; }
export const tubo = (cima, baixo, h, l, aberto) => guarda(`t${cima},${baixo},${h},${l},${aberto}`, () => torno(aberto ? [[baixo, -h / 2], [cima, h / 2]] : [[0, -h / 2], [baixo, -h / 2], [cima, h / 2], [0, h / 2]], lados(l)));
export const bola = (r, l) => guarda(`b${r},${l}`, () => new T.SphereGeometry(r, Math.max(18, lados(l)), Math.max(12, lados(l) * 0.6) | 0));
export const pilula = (r, h, l) => guarda(`p${r},${h},${l}`, () => new T.CapsuleGeometry(r, h, 10, lados(l)));
/** Caixa: toda aresta de verdade tem um raio, por menor que seja. */
export const caixa = (w, h, d, raio) => guarda(`c${w},${h},${d},${raio}`, () => { const m = Math.min(w, h, d), r = raio ? Math.min(raio, m / 2.01) : m > 0.0025 ? Math.min(0.0012, m * 0.16) : 0; return r ? new RoundedBoxGeometry(w, h, d, raio ? 5 : 2, r) : new T.BoxGeometry(w, h, d); });
/** Bloco de quina gasta: igual ao de casa_pecas, com a quina redonda. */
export const quina = (w, h, d, k) => guarda(`q${w},${h},${d},${k}`, () => { const r = Math.min(k, w * 0.4, h * 0.4, d * 0.4), g = new RoundedBoxGeometry(w, h, d, 5, r), N = g.attributes.normal, gasto = new Float32Array(N.count); for (let i = 0; i < N.count; i++) { const m = Math.max(Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i))); gasto[i] = m > 0.995 ? 0 : Math.min(1, (1 - m) * 6); } g.setAttribute('gasto', new T.BufferAttribute(gasto, 1)); return g; });
/** Curva de poucos pontos vira curva lisa; as pontas ficam onde estavam. raios: número, [rx, rz] ou lista. */
export function caminho(pontos, raios) {
  const n = pontos.length, par = (r) => (Array.isArray(r) ? r : [r, r]); const R = Array.isArray(raios) && raios.length === n ? raios.map(par) : pontos.map(() => par(raios)); if (n < 3) return { P: pontos, R };
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t); const P2 = [pontos[0]], R2 = [R[0]];
  for (let i = 1; i < n - 1; i++) { const p = mix(pontos[i], pontos[i - 1], 0.42), q = mix(pontos[i], pontos[i + 1], 0.42), rp = mix(R[i], R[i - 1], 0.42), rq = mix(R[i], R[i + 1], 0.42); for (let k = 0; k <= 5; k++) { const t = k / 5; P2.push(mix(mix(p, pontos[i], t), mix(pontos[i], q, t), t)); R2.push(mix(mix(rp, R[i], t), mix(R[i], rq, t), t)); } }
  P2.push(pontos[n - 1]); R2.push(R[n - 1]); return { P: P2, R: R2 };
}
/** Pedra, carne, pão: caroço irregular de luz lisa. */
export function caroco(r, detalhe, s, irregular) {
  const base = new T.IcosahedronGeometry(r, Math.min(12, 5 + detalhe * 2)), P = base.attributes.position, donos = new Map(), pos = [], ind = []; const v = new T.Vector3();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const chave = `${Math.round((v.x / r) * 4096)},${Math.round((v.y / r) * 4096)},${Math.round((v.z / r) * 4096)}`; let d = donos.get(chave); if (d === undefined) { d = pos.length / 3; donos.set(chave, d); const n = Math.sin(v.x * 12.9 + s) * Math.sin(v.y * 7.7 + s * 2) * Math.sin(v.z * 9.3 + s * 3); const u = v.clone().normalize(); const fina = (Math.sin(u.x * 2.3 + s * 5) + Math.sin(u.y * 2.9 + s * 3) + Math.sin(u.z * 2.6 + s * 7)) * 0.17 + Math.sin(u.x * 6 + s) * Math.sin(u.y * 5 - s) * Math.sin(u.z * 5.5 + s * 2) * 0.16; v.multiplyScalar(1 + (n + fina) * irregular); pos.push(v.x, v.y, v.z); } ind.push(d); }
  return monta(pos, null, null, ind);
}
/** Quanto a malha de um pano cresce. */
export const tramas = (n) => Math.min(56, Math.max(n, n * 5));
