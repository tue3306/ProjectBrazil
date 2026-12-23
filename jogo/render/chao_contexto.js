// O que cada vértice do piso de fora conta ao efeito (material_fora.js): se está na beira, a que distância fica o meio-fio, que laje é e onde a caixa-d'água escorre.
import { PAREDES } from '../world/tabelas.js';
import { PISO_VISUAL } from './chao_cores.js';
import { B, S, acaso } from './chao_bloco.js';
const URBANO = new Set(['laje', 'asfalto', 'calcada', 'pedra_portuguesa', 'paralelepipedo']); const LONGE = 24;
const classe = (v) => (v.rua ? 1 : v.passeio ? 2 : v.natural ? 3 : v.sup === 'laje' ? 4 : 5);
const alta = (t) => t && PAREDES[t].alt >= 0.3;
/** 1 quando a quina (vx, vz) encosta em parede, meio-fio, degrau ou fim de laje. */
function beira(bl, k, h, v, vx, vz) {
  if (alta(bl.trechoH(k, vx - 1, vz)) || alta(bl.trechoH(k, vx, vz)) || alta(bl.trechoV(k, vx, vz - 1)) || alta(bl.trechoV(k, vx, vz))) return 1; const eu = classe(v);
  for (const [a, b] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const j = bl.i(vx + a, vz + b), kj = bl.ligada(h, j); if (kj === null) return 1; const c = bl.cam[kj]; if (c.sala[j]) return 1; const w = PISO_VISUAL[c.p[j]]; if (Math.abs(c.h[j] - h) > 0.25 && (k > 0 || c.h[j] > h)) return 1; if (eu === 1 || eu === 2) { if (classe(w) !== eu) return 1; } else if (classe(w) === 3) return 0.75; } return 0;
}
/** Trechos seguidos de rua em cada linha e coluna do bloco, medidos uma vez: dizem para que lado a pista corre. */
function pistas(bl) {
  if (bl.pistas) return bl.pistas; const m = bl.m, rua = (x, z) => { const p = m.piso(bl.x0 + x, bl.z0 + z, 0); return !!(p !== undefined && p >= 0 && PISO_VISUAL[p]?.rua); }; const ax = new Int8Array(B * B * 2), az = new Int8Array(B * B * 2);
  for (let q = 0; q < B; q++) for (const deitado of [true, false]) { const eh = (n) => (deitado ? rua(n, q) : rua(q, n)), r = deitado ? ax : az; let tem = false; for (let n = 0; n < B && !tem; n += 1) tem = eh(n); if (!tem) continue; let ini = null; for (let n = -LONGE; n <= B + LONGE; n++) { const e = n < B + LONGE && eh(n); if (e && ini === null) ini = n; else if (!e && ini !== null) { for (let c = Math.max(0, ini); c < Math.min(B, n); c++) { const o = (deitado ? q * B + c : c * B + q) * 2; r[o] = Math.max(-100, ini); r[o + 1] = Math.min(100, n); } ini = null; } } }
  return (bl.pistas = { ax, az });
}
/** Coisas que escorrem na laje: caixa-d'água e tambor. */
function escorre(bl) { if (bl.escorre) return bl.escorre; const l = []; for (const o of bl.m.objetosPerto(bl.x0 + B / 2, bl.z0 + B / 2, B * 0.72)) if (o.k > 0 && /^caixa_dagua|^tambor|^antena|^parabolica/.test(o.tipo)) { const c = bl.m.centro(o); l.push([c.x - bl.x0, c.z - bl.z0, o.k, o.tipo.startsWith('caixa') ? 2.3 : 1]); } return (bl.escorre = l); }
/** Que acabamento a laje deste prédio tem: quase sempre cimento cru; às vezes tinta branca vencida, vermelhão ou manta aluminizada. */
export function acabamentoDaLaje(p) { const s = acaso(p.x0, p.z0, 311), t = acaso(p.x0, p.z0, 312); return [201 + (s < 0.42 ? 0 : s < 0.62 ? 1 : s < 0.8 ? 2 : 3), Math.floor(t * 250) + 2]; }
function donoDaLaje(bl, k, i, X, Z) { for (let q = k - 1; q >= -1; q--) { const c = bl.cam[q], s = c?.sala[i]; if (s) { const p = bl.predio(s); if (p) return p; } } return { x0: Math.floor(X / 9), z0: Math.floor(Z / 9) }; }
/**
 * Prepara a célula de fora. Devolve null quando o piso não é urbano; senão { quinas(p, pen) } para chamar antes de cada vértice p (0 a 8) da célula.
 * misturada: a célula já usa a mancha para o vizinho que invade; aí só a beira é mandada.
 */
export function contexto(bl, k, x, z, i, h, v, misturada) {
  if (!URBANO.has(v.sup) || v.natural) return null; const E = [0, 0, 0, 0]; for (let q = 0; q < 4; q++) E[q] = beira(bl, k, h, v, x + (q & 1), z + (q >> 1)); const beiraEm = (px, pz) => (E[0] * (1 - px) + E[1] * px) * (1 - pz) + (E[2] * (1 - px) + E[3] * px) * pz;
  let laje = null, pista = null, gotas = null; if (!misturada) { if (k > 0 && v.sup === 'laje') { laje = acabamentoDaLaje(donoDaLaje(bl, k, i, bl.x0 + x, bl.z0 + z)); gotas = escorre(bl).filter((g) => g[2] === k && Math.abs(g[0] - x) < 4 && Math.abs(g[1] - z) < 4); if (!gotas.length) gotas = null; } else if (k === 0 && v.rua && v.sup === 'asfalto') { const { ax, az } = pistas(bl), o = (z * B + x) * 2; const a0 = ax[o], a1 = ax[o + 1], b0 = az[o], b1 = az[o + 1], la = a1 - a0, lb = b1 - b0; if (la > 2 && la <= 16 && lb >= la * 1.5) pista = [0, a0, la]; else if (lb > 2 && lb <= 16 && la >= lb * 1.5) pista = [1, b0, lb]; } }
  return (px, pz, pen) => { pen.a2 = beiraEm(px, pz) * 255; if (laje) { pen.m3 = laje[0]; pen.m2 = laje[1]; pen.m1 = 0; let g = 0; if (gotas) for (const [gx, gz, , r] of gotas) g = Math.max(g, 1 - Math.hypot(x + px - gx, z + pz - gz) / r); pen.m0 = Math.max(0, g) * 255; } else if (pista) { const l = (pista[0] ? z + pz : x + px) - pista[1]; pen.m0 = l * 10; pen.m2 = pista[2] * 10; pen.m1 = pen.m3 = 0; } };
}
