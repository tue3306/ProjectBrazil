// Tinta de rua que acompanha a pista: a grade guarda "aqui tem faixa" metro a metro, e desenhada crua a linha de uma avenida torta vira uma escadinha de tracinhos.
// Aqui cada célula pintada procura as irmãs em volta, acha a reta que passa por elas e pinta o seu pedaço em cima dessa reta. Serve para linha de centro, ciclovia, faixa de pedestre e linha de parar.
import { CHAO, lin } from './caneta.js';
import { PISO_VISUAL } from './chao_cores.js';
import { acaso } from './chao_bloco.js';
const R = 4, D = 2 * R + 1, BRANCA = lin('#b3b0a5'), AMARELA = lin('#bd8f2f'), OITO = [1, -1, D, -D, D + 1, D - 1, 1 - D, -D - 1], QUATRO = OITO.slice(0, 4), CENTRO = R * D + R;
const janela = new Uint8Array(D * D), fila = new Int16Array(D * D), visto = new Uint8Array(D * D);

/** A reta que passa pelas irmãs ligadas a esta célula: { x, z (ponto da reta mais perto do meio dela), dx, dz, n, a, b (até onde vai para cada lado) } ou null quando a mancha não é linha. */
function reta(viz) {
  visto.fill(0); let n = 1; fila[0] = CENTRO; visto[CENTRO] = 1; for (let i = 0; i < n; i++) { const c = fila[i], x = c % D; for (const d of viz) { const e = c + d; if (e < 0 || e >= D * D || Math.abs((e % D) - x) > 1 || visto[e] || !janela[e]) continue; visto[e] = 1; fila[n++] = e; } }
  if (n < 2) return null; let mx = 0, mz = 0; for (let i = 0; i < n; i++) { mx += (fila[i] % D) - R; mz += ((fila[i] / D) | 0) - R; } mx /= n; mz /= n; let xx = 0, zz = 0, xz = 0; for (let i = 0; i < n; i++) { const a = (fila[i] % D) - R - mx, b = ((fila[i] / D) | 0) - R - mz; xx += a * a; zz += b * b; xz += a * b; } xx /= n; zz /= n; xz /= n;
  const m = (xx + zz) / 2, q = Math.hypot((xx - zz) / 2, xz); if (m - q > 0.24 || m + q < 3 * (m - q) + 0.12) return null; const ang = 0.5 * Math.atan2(2 * xz, xx - zz), dx = Math.cos(ang), dz = Math.sin(ang), t = -mx * dx - mz * dz; let a = 0, b = 0; for (let i = 0; i < n; i++) { const u = ((fila[i] % D) - R - mx) * dx + (((fila[i] / D) | 0) - R - mz) * dz - t; if (u < a) a = u; if (u > b) b = u; } return { x: mx + dx * t, z: mz + dz * t, dx, dz, n, a, b };
}
/** Pinta a célula (x, z) do bloco. Devolve false quando a mancha não é linha, e aí quem chamou pinta como sempre pintou. */
export function risca(bl, pen, k, x, z, i, tipo, h, amarela) {
  const X = bl.x0 + x, Z = bl.z0 + z, m = bl.m, em = (a, b) => { const s = X + a < 0 || Z + b < 0 ? null : m.setor(X + a, Z + b), c = s?.camadas[k]; return c ? c.piso[(Z + b - s.z0) * 128 + X + a - s.x0] : 0; };
  for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) janela[(b + R) * D + a + R] = em(a, b) === tipo ? 1 : 0; const l = reta(OITO) || reta(QUATRO); if (!l) return false;
  const lado = (u, v) => em(Math.round(l.x + l.dx * u - l.dz * v), Math.round(l.z + l.dz * u + l.dx * v)), obra = (p) => { const v = PISO_VISUAL[p]; return !!v?.passeio || !!v?.natural; }; const meio = (l.a + l.b) / 2, irma = lado(meio, 2) === tipo || lado(meio, -2) === tipo, solta = l.b - l.a;
  const para = !amarela && !irma && solta < 7.5 && (obra(lado(l.b + 1, 0)) || obra(lado(l.a - 1, 0))) && !obra(lado(meio, 1)) && !obra(lado(meio, -1)); // linha que morre no meio-fio atravessa a pista: é a de parar
  const w = irma && solta < 6.5 ? 0.32 : para ? 0.2 : 0.075, g = 0.76 + acaso(X, Z, 45) * 0.3; if (!irma && acaso(X, Z, 46) > 0.955) return true; const meia = 0.5 / Math.max(Math.abs(l.dx), Math.abs(l.dz)); const ini = Math.max(-meia, l.a - 0.5), fim = Math.min(meia, l.b + 0.5);
  const c = bl.cam[k], alt = (px, pz) => { const a = px - 0.5, b = pz - 0.5, p = Math.floor(a), q = Math.floor(b), u = a - p, v = b - q, e = (r, s) => { if (r < -2 || s < -2 || r > 33 || s > 33) return h; const j = bl.i(r, s), y = c.h[j]; return y !== y || Math.abs(y - h) > (PISO_VISUAL[c.p[j]]?.passeio ? 0.09 : 0.6) ? h : y; }; return (e(p, q) * (1 - u) + e(p + 1, q) * u) * (1 - v) + (e(p, q + 1) * (1 - u) + e(p + 1, q + 1) * u) * v; };
  pen.tipo = 1 | CHAO; pen.semMancha(); pen.usar('asfalto', (amarela ? AMARELA : BRANCA).map((q) => q * g), 0.8); const cx = x + 0.5 + l.x, cz = z + 0.5 + l.z, P = (u, v) => { const px = cx + l.dx * u - l.dz * v, pz = cz + l.dz * u + l.dx * v; return [px, alt(px, pz) + 0.012, pz]; }; // em ladeira a célula dobra no meio: a tinta dobra junto, senão some debaixo do asfalto
  const dobra = ini < -0.1 && fim > 0.1 && Math.abs(alt(cx + l.dx * ini, cz + l.dz * ini) + alt(cx + l.dx * fim, cz + l.dz * fim) - 2 * alt(cx, cz)) > 0.008 ? [ini, 0, fim] : [ini, fim]; const traco = (v0, v1) => { for (let n = 1; n < dobra.length; n++) pen.face(P(dobra[n - 1], v1), P(dobra[n], v1), P(dobra[n], v0), P(dobra[n - 1], v0), [0, 1, 0]); };
  if (amarela && !irma) { traco(-0.17, -0.06); traco(0.06, 0.17); } else traco(-w, w); return true;
}
