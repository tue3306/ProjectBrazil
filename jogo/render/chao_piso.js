// Desenha o chão de um bloco: terreno, rua, meio-fio, escada, laje, barranco, muro de arrimo e água.
import { PAREDE_CORTA, CHAO, COM_MANCHA, SOLO, mescla, lin } from './caneta.js';
import { SUP } from './superficies.js';
import { PISO_VISUAL, COR } from './chao_cores.js';
import { B, S, LADO_I, DX, DZ, acaso, onda } from './chao_bloco.js';
import { contexto } from './chao_contexto.js';
import { contorno } from './chao_contorno.js';
import { risca } from './chao_faixa.js';
import { versaoDe } from '../world/mapas.js';
import { retas } from './rodovia_reta.js';
const CX = [-1, 1, -1, 1], CZ = [-1, -1, 1, 1];                    // as quatro quinas da célula
const n9 = [0, 0, 0], PX = [0, 0.5, 1, 0, 0.5, 1, 0, 0.5, 1], PZ = [0, 0, 0, 0.5, 0.5, 0.5, 1, 1, 1];
const BORDA = [[0, 1, 2], [2, 5, 8], [6, 7, 8], [0, 3, 6]];     // pontos de cada lado, no sentido de x ou de z
const viz9 = new Float32Array(9), VERDE = lin('#3f4d28'), SECO = lin('#7d6a3a'), LAMA = lin('#3a2c20');
const pesos = new Float32Array(9); let rugQ = 1;

/** Pedras do meio-fio de a até b, com a rua do lado das normais: pts = três pontos [x, z], ns = três normais. Segue a curva alisada por chao_contorno.js. */
function guia(bl, pen, X, Z, pts, ns, alto, fundo) {
  const falta = acaso(X, Z, 22) > 0.955, t = 0.82 + acaso(X, Z, 21) * 0.34, y = alto + (falta ? -0.03 : 0.035 + (acaso(X, Z, 24) > 0.9 ? -0.022 : 0)); const pinta = onda(X / 19, Z / 19, 23) > 0.74; pen.tipo = 1 | CHAO; pen.semMancha(); pen.usar('concreto', falta ? mescla(COR.concreto, COR.barro, 0.4) : (pinta && acaso(X, Z, 20) > 0.25 ? mescla(COR.amarelo, COR.concreto, acaso(X, Z, 25) * 0.6) : COR.concreto).map((q) => q * t), 0.9);
  const reta = Math.abs((pts[1][0] - pts[0][0]) * (pts[2][1] - pts[1][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[1][0])) < 1e-4 && ns[0][0] * ns[2][0] + ns[0][1] * ns[2][1] > 0.9999, l = reta ? [0, 2] : [0, 1, 2]; const e = 0.012, L = Math.hypot(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1]) || 1, ux = (pts[2][0] - pts[0][0]) / L, uz = (pts[2][1] - pts[0][1]) / L;
  const P = (q, d, yy) => { const s = q === 0 ? e : q === 2 ? -e : 0; return [pts[q][0] + ns[q][0] * d + ux * s, yy, pts[q][1] + ns[q][1] * d + uz * s]; };
  for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], mx = (ns[a][0] + ns[b][0]) / 2, mz = (ns[a][1] + ns[b][1]) / 2, c = Math.hypot(mx, mz) || 1, n = [mx / c, 0, mz / c]; if (!falta) pen.face(P(a, -0.15, y), P(b, -0.15, y), P(b, 0.012, y), P(a, 0.012, y), [0, 1, 0], 0.94, 0.94, 1.08, 1.08); pen.face(P(a, 0.026, fundo - 0.05), P(b, 0.026, fundo - 0.05), P(b, 0.012, y), P(a, 0.012, y), n, 0.42, 0.42, 1, 1); if (!falta) pen.face(P(a, -0.15, alto - 0.03), P(b, -0.15, alto - 0.03), P(b, -0.15, y), P(a, -0.15, y), [-n[0], 0, -n[2]], 0.8); }
}
/** Mureta baixa do calçadão: a face desce até a areia e o capeamento passa um palmo por cima da pedra. Segue a linha alisada, como o meio-fio. */
function mureta(bl, pen, X, Z, pts, ns, alto, fundo) {
  const falta = acaso(X, Z, 71) > 0.965, t = 0.92 + acaso(X >> 1, Z >> 1, 72) * 0.22, y = alto + (falta ? 0.005 : 0.075), cor = COR.concreto.map((q) => q * t), P = (q, d, yy) => [pts[q][0] + ns[q][0] * d, yy, pts[q][1] + ns[q][1] * d]; pen.tipo = 1 | CHAO;
  for (const [a, b] of [[0, 1], [1, 2]]) { const mx = (ns[a][0] + ns[b][0]) / 2, mz = (ns[a][1] + ns[b][1]) / 2, c = Math.hypot(mx, mz) || 1, n = [mx / c, 0, mz / c]; pen.usar('concreto', cor.map((q) => q * 0.8), 0.95); pen.mancha(0.4, 0, 0, 0.1); pen.face(P(a, 0.02, fundo - 0.12), P(b, 0.02, fundo - 0.12), P(b, 0.02, y - 0.09), P(a, 0.02, y - 0.09), n, 0.5, 0.5, 0.9, 0.9); pen.semMancha(); pen.usar('concreto', cor, 0.9);
    pen.face(P(a, 0.02, y - 0.09), P(b, 0.02, y - 0.09), P(b, 0.075, y - 0.075), P(a, 0.075, y - 0.075), [n[0] * 0.4, -0.9, n[2] * 0.4], 0.5); pen.face(P(a, 0.075, y - 0.08), P(b, 0.075, y - 0.08), P(b, 0.07, y), P(a, 0.07, y), n, 0.8, 0.8, 1.05, 1.05); pen.face(P(a, -0.27, y), P(b, -0.27, y), P(b, 0.07, y), P(a, 0.07, y), [0, 1, 0], 1, 1, 1.1, 1.1); if (!falta) pen.face(P(a, -0.27, alto - 0.03), P(b, -0.27, alto - 0.03), P(b, -0.27, y), P(a, -0.27, y), [-n[0], 0, -n[2]], 0.7, 0.7, 0.95, 0.95); }
}
/** Cor da célula, com variação larga. */
export function corPiso(bl, k, i, X, Z) {
  const c = bl.cam[k], v = PISO_VISUAL[c.p[i]]; let cor = v.cor; const sala = c.sala[i];
  if (v.natural) { const g = onda(X / 23, Z / 23, 5), f = onda(X / 7, Z / 7, 6); if (v.sup === 'grama') cor = mescla(mescla(cor, SECO, Math.max(0, g - 0.45) * 1.3), VERDE, Math.max(0, 0.42 - g) * 1.2); else if (v.sup === 'terra') cor = mescla(cor, LAMA, Math.max(0, f - 0.55) * 0.7); if (bl.tisna) cor = bl.tisna(cor, X, Z, v); const t = 0.82 + f * 0.3; return [cor[0] * t, cor[1] * t, cor[2] * t]; }
  const t = sala ? 0.8 + acaso(sala.x0 + sala.predio * 7, sala.z0, 8) * 0.28 : 0.84 + onda(X / 9, Z / 9, 7) * 0.28; return [cor[0] * t, cor[1] * t, cor[2] * t];
}
export function piso(bl, pen, k, x, z) { pintarPiso(bl, pen, k, x, z); pen.solo = 0; }
function pintarPiso(bl, pen, k, x, z) {
  const i = bl.i(x, z), c = bl.cam[k], h = c.h[i]; if (Number.isNaN(h)) return; const X = bl.x0 + x, Z = bl.z0 + z, v = PISO_VISUAL[c.p[i]];
  if (v.agua) { agua(bl, pen, k, x, z, i, h, v); return; }
  pen.tipo = 1 | CHAO; pen.seg(x + 0.5, z + 0.5); const sala = c.sala[i]; const laje = k > 0 && temAbaixo(bl, k, i, h); pen.solo = k === 0 && !sala && !v.degrau ? SOLO : 0; /* degrau é obra: nunca entorta com o morro rebaixado */ if (laje && !sala) pilares(bl, pen, k, x, z, i, h);
  if (v.degrau && degraus(bl, pen, k, x, z, i, h, v)) return;
  let chata = bl.quinas(k, i); const q = Float32Array.from(bl.alt); const beira = v.natural && k === 0 && !sala ? molhar(bl, i, h, q) : null; if (beira) chata = false; const praia = v.sup === 'areia' && !sala; let cor = corPiso(bl, k, i, X, Z), sup = v.sup, rug = v.rug; const fora = sala ? 0 : 1;
  let rocha = null; if (v.natural && !chata && v.sup !== 'pedra') { let maior = 0; for (let p = 0; p < 9; p++) { bl.normal(k, i, p, n9); const inc = Math.hypot(n9[0], n9[2]) / n9[1]; viz9[p] = Math.min(1, Math.max(0, (inc - 0.42) * 2.4)); if (viz9[p] > maior) maior = viz9[p]; } if (maior > 0.02) rocha = Float32Array.from(viz9); }
  // vizinho diferente: peso por quina para misturar a borda
  let outra = -1, uni = 0, outroPiso = 0; pesos.fill(0); const gasto = v.sup === 'asfalto' && v.quebra > 0.4;
  if (rocha) { outra = SUP.pedra; uni = 1; pesos.set(rocha); } else if (!sala && k === 0) { const conta = new Map(); for (let q8 = 0; q8 < 9; q8++) { if (q8 === 4) continue; const dx = (q8 % 3) - 1, dz = ((q8 / 3) | 0) - 1, j = i + dx + dz * S, kj = bl.ligada(h, j); if (kj === null) continue; const cj = bl.cam[kj]; if (cj.sala[j]) continue; const vj = PISO_VISUAL[cj.p[j]]; if ((!vj.natural && !(vj.sup === 'asfalto' && v.quebra && (gasto || v.sup === 'laje' || v.sup === 'paralelepipedo'))) || vj.agua || (vj.sup === sup && !(gasto && vj !== v))) continue; /* remendo de cimento ou capa velha no asfalto: a capa preta come a borda dele */ if (!v.natural && !v.quebra) continue; conta.set(vj, (conta.get(vj) || 0) + (dx && dz ? 1 : 3)); }
    let m = 0, esc = null; for (const [vj, n] of conta) if (n > m) { m = n; esc = vj; }
    if (esc) { outra = SUP[esc.sup]; outroPiso = PISO_VISUAL.indexOf(esc); const igual = (dx, dz) => { const j = i + dx + dz * S, kj = bl.ligada(h, j); return kj !== null && !bl.cam[kj].sala[j] && PISO_VISUAL[bl.cam[kj].p[j]].sup === esc.sup && !(gasto && PISO_VISUAL[bl.cam[kj].p[j]] === v) ? 1 : 0; }; for (let q8 = 0; q8 < 9; q8++) { const dx = (q8 % 3) - 1, dz = ((q8 / 3) | 0) - 1; let w = 0; if (dx && dz) w = (igual(dx, 0) + igual(0, dz) + igual(dx, dz)) / 4; else if (dx || dz) w = igual(dx, dz) / 2; if (!v.natural) { if (q8 === 4) w = (igual(1, 0) + igual(-1, 0) + igual(0, 1) + igual(0, -1)) / 4; w = w ? Math.min(0.97, v.quebra * (2.1 + acaso(X * 2 + dx, Z * 2 + dz, 4) * 1.2) * (q8 === 4 ? 0.75 : dx && dz ? 0.6 + w * 0.6 : 1)) : 0; } pesos[q8] = w; if (w) uni = 1; } if (SUP[sup] > outra && v.natural) uni = 2; }
  }
  pen.usar(sup, cor, rug, v.metal, 0, fora); if (outra >= 0) { pen.comMancha = COM_MANCHA; pen.m0 = outra; pen.m2 = uni === 2 ? 255 : 0; pen.m3 = v.natural ? 0 : outroPiso; } else pen.semMancha();
  const fq = (p) => { let f = 1; const dx = p % 3, dz = (p / 3) | 0; if (dx !== 1 && dz !== 1) f = bl.canto(k, x + (dx >> 1), z + (dz >> 1)); if (!sala && v.natural) f *= 0.93 + acaso(X * 2 + dx, Z * 2 + dz, 2) * 0.14; return f; };
  // cor das quinas naturais: média com os vizinhos naturais, para não aparecer quadriculado
  const corQ = (p) => { rugQ = rug; if (!v.natural) return cor; const dx = (p % 3) - 1, dz = ((p / 3) | 0) - 1; if (!dx && !dz) return cor; let r = cor[0], g = cor[1], b = cor[2], t = 1, ru = rug; const soma = (a, d) => { const j = i + a + d * S, kj = bl.ligada(h, j); if (kj === null || bl.cam[kj].sala[j] || !PISO_VISUAL[bl.cam[kj].p[j]].natural || PISO_VISUAL[bl.cam[kj].p[j]].agua) return; const o = corPiso(bl, kj, j, X + a, Z + d); r += o[0]; g += o[1]; b += o[2]; ru += PISO_VISUAL[bl.cam[kj].p[j]].rug; t++; }; if (dx) soma(dx, 0); if (dz) soma(0, dz); if (dx && dz) soma(dx, dz); rugQ = ru / t; return [r / t, g / t, b / t]; };
  const vert = (p) => { const nm = chata ? (n9[0] = 0, n9[1] = 1, n9[2] = 0, n9) : bl.normal(k, i, p, n9); if (praia) { const t = umidade(bl, k, i, p, X, Z); const a = AREIA, b = MOLHADA, f = 0.86 + onda((X + PX[p]) / 7, (Z + PZ[p]) / 7, 6) * 0.24; pen.r = (a.cor[0] + (b.cor[0] - a.cor[0]) * t) * f; pen.g = (a.cor[1] + (b.cor[1] - a.cor[1]) * t) * f; pen.b = (a.cor[2] + (b.cor[2] - a.cor[2]) * t) * f; pen.a0 = (a.rug + (b.rug - a.rug) * t) * 255; } else if (v.natural) { const co = corQ(p); pen.a0 = rugQ * 255; const ro = rocha ? rocha[p] * 0.75 : 0; pen.r = co[0] + (COR.rocha[0] - co[0]) * ro; pen.g = co[1] + (COR.rocha[1] - co[1]) * ro; pen.b = co[2] + (COR.rocha[2] - co[2]) * ro; } if (outra >= 0) pen.m1 = pesos[p] * 255; conta?.(PX[p], PZ[p], pen); const o = torta ? ct.de(x + PX[p], z + PZ[p]) : -1; return pen.v(x + PX[p] + (o < 0 ? 0 : ct.dx[o]), q[p], z + PZ[p] + (o < 0 ? 0 : ct.dz[o]), nm[0], nm[1], nm[2], fq(p)); };
  const conta = sala ? null : contexto(bl, k, x, z, i, h, v, outra >= 0); const ct = k === 0 && !sala ? contorno(bl) : null, torta = !!ct?.mexe(x, z);
  if (chata && !v.natural && outra < 0 && !torta) { const a = vert(0); vert(2); vert(8); vert(6); pen.ligar(a, a + 1, a + 2, a + 3, 0, 1, 0); }
  else { const ini = pen.n; for (let p = 0; p < 9; p++) vert(p); for (const p of [0, 1, 3, 4]) { const a = ini + p; if ((p === 1 || p === 3) !== (((X + Z) & 1) === 1)) { pen.tri(a, a + 3, a + 1); pen.tri(a + 1, a + 3, a + 4); } else { pen.tri(a, a + 3, a + 4); pen.tri(a, a + 4, a + 1); } } }
  pen.semMancha(); pen.a2 = 0; if (beira) saia(bl, pen, x, z, i, h, beira);
  if ((v.nome === 'faixa_branca' || v.nome === 'faixa_amarela') && versaoDe(bl.sim.dados) >= 2 && risca(bl, pen, k, x, z, i, c.p[i], h, v.nome === 'faixa_amarela')) { /* já pintou seguindo a pista */ } else if (v.nome === 'faixa_branca' || v.nome === 'faixa_amarela') faixa(bl, pen, k, x, z, i, c.p[i], h, v.nome === 'faixa_amarela'); else if (v.canaleta) canaleta(bl, pen, k, x, z, i, h, q); else if (v.nome === 'trilho') trilho(bl, pen, x, z, X, Z, h); else if (v.arada) for (let n = 0; n < 2; n++) { pen.usar('lama', cor.map((a) => a * 0.86), 0.97); const zz = z + 0.25 + n * 0.5; pen.face([x, h, zz - 0.18], [x + 1, h, zz - 0.18], [x + 1, h + 0.13, zz], [x, h + 0.13, zz], [0, 0.8, -0.6], 0.8, 0.8, 1.1, 1.1); pen.face([x, h + 0.13, zz], [x + 1, h + 0.13, zz], [x + 1, h, zz + 0.18], [x, h, zz + 0.18], [0, 0.8, 0.6], 1.1, 1.1, 0.8, 0.8); }
  else if (v.tabuado) { for (let n = 0; n < 5; n++) { const t = 0.75 + acaso(X * 5 + n, Z, 12) * 0.5, dy = acaso(X, Z * 5 + n, 13) * 0.02; pen.usar('tabua_velha', [cor[0] * t, cor[1] * t, cor[2] * t], 0.85); pen.caixa(x + n * 0.2 + 0.01, h - 0.05, z - 0.03, x + n * 0.2 + 0.19, h + dy, z + 1.03, 'cnlso'); } }
  // lados: barranco, arrimo, meio-fio, beirada de laje
  for (let l = 0; l < 4; l++) lado(bl, pen, k, x, z, i, l, h, q, v, cor, sala, laje);
}
const temAbaixo = (bl, k, i, h) => { for (const q of bl.ks) if (q < k && bl.cam[q].h[i] < h - 0.5) return true; return false; };
const reto = (l, x, z, u, d) => (l === 0 ? [x + u, z - d] : l === 2 ? [x + u, z + 1 + d] : l === 1 ? [x + 1 + d, z + u] : [x - d, z + u]);

function lado(bl, pen, k, x, z, i, l, h, q, v, cor, sala, laje) {
  if (retas(bl)?.tem(k, x, z, l)) return; /* beirada de estrada: sai como peça reta em rodovia_reta.js */ const j = i + LADO_I[l], nx = DX[l], nz = DZ[l], n = [nx, 0, nz];
  if (laje) { // beirada de laje, varanda e ponte
    if (bl.tombo?.(i) && bl.tombo(j)) return;
    if (bl.ligada(h, j) !== null && Math.abs(bl.altLigada(h, j) - h) < 0.35) return; if (v.tabuado) return; for (const q2 of bl.ks) { const a = bl.cam[q2].h[j]; if (bl.cam[q2].sala[j] && a < h && a > h - 2.95) return; }
    const e = 0.11, y0 = h - 0.17; pen.tipo = 1; pen.usar('concreto', COR.concreto, 0.95); const o0 = quinaSolta(bl, k, x, z, l, 0, h) ? -e : 0, o1 = quinaSolta(bl, k, x, z, l, 1, h) ? 1 + e : 1; const P = (u, d, y) => { const a = reto(l, x, z, u, d); return [a[0], y, a[1]]; };
    pen.face(P(o0, e, y0), P(o1, e, y0), P(o1, e, h + 0.004), P(o0, e, h + 0.004), n, 0.66, 0.66, 0.96, 0.96); pen.face(P(o0, 0, h + 0.004), P(o1, 0, h + 0.004), P(o1, e, h + 0.004), P(o0, e, h + 0.004), [0, 1, 0], 0.9, 0.9, 1, 1); return;
  }
  const kj = bl.abaixo(h + 0.0009, j); let baixo; if (kj === null) { if (k > 0 || bl.ks.some((a) => !Number.isNaN(bl.cam[a].h[j])) || k < 0) return; return; }
  if (kj < k && bl.cam[k].h[j] >= h) return; // o vizinho é mais alto na mesma camada: o que está embaixo é túnel ou porão
  const cj = bl.cam[kj], vj = PISO_VISUAL[cj.p[j]]; const b = BORDA[l], o = BORDA[(l + 2) % 4]; let a0 = q[b[0]], a1 = q[b[2]], am = q[b[1]], b0, bm, b1;
  if (vj.degrau) { baixo = cj.h[j] - 0.4; b0 = bm = b1 = Math.min(h, baixo); } else { bl.quinas(kj, j, viz9); b0 = viz9[o[0]]; bm = viz9[o[1]]; b1 = viz9[o[2]]; }
  const dif = Math.max(a0 - b0, am - bm, a1 - b1); const passeio = v.passeio && vj.rua && dif < 0.4 && dif > -0.05;
  const P = (u, d, y) => { const a = reto(l, x, z, u, d); return [a[0], y, a[1]]; };
  const ct = k === 0 && kj === 0 && !sala && dif < 0.85 ? contorno(bl) : null; const pt = (u) => { const a = reto(l, x, z, u, 0), o = ct ? ct.de(a[0], a[1]) : -1; return o < 0 ? { p: a, n: [nx, nz], o } : { p: [a[0] + ct.dx[o], a[1] + ct.dz[o]], n: [ct.nx[o], ct.nz[o]], o }; };
  if (passeio) { const t = [pt(0), pt(0.5), pt(1)]; guia(bl, pen, bl.x0 + x, bl.z0 + z, t.map((q) => q.p), t.map((q) => q.n), Math.max(a0, a1), Math.min(b0, b1)); return; }
  if (v.passeio && !sala && vj.sup === 'areia' && h - cj.h[j] > 0.14 && dif < 0.85 && versaoDe(bl.sim.dados) >= 2) { const t = [pt(0), pt(0.5), pt(1)]; mureta(bl, pen, bl.x0 + x, bl.z0 + z, t.map((q) => q.p), t.map((q) => q.n), Math.max(a0, a1), Math.min(b0, b1, cj.h[j])); return; }
  if (dif < 0.012) return; pen.tipo = 1; pen.semMancha(); const X = bl.x0 + x, Z = bl.z0 + z;
  if (sala) { // alicerce
    pen.usar(dif > 0.7 ? 'chapisco' : 'concreto', COR.concreto_escuro, 0.95); pen.mancha(0.3, 0, 0, 0); const e = 0.085; const f = 0.45; pen.face(P(-0.08, e, b0 - 0.1), P(1.08, e, b1 - 0.1), P(1.08, e, h), P(-0.08, e, h), n, f, f, 1, 1); pen.face(P(-0.08, 0, h), P(1.08, 0, h), P(1.08, e, h), P(-0.08, e, h), [0, 1, 0]); pen.semMancha(); return;
  }
  if (dif < 0.85) { // degrau baixo: bordo da própria matéria
    pen.usar(v.natural ? (v.sup === 'grama' ? 'terra' : v.sup) : 'concreto', v.natural ? mescla(cor, LAMA, 0.12) : COR.concreto, 0.95); const t = [pt(0), pt(0.5), pt(1)], ya = [a0, am, a1], yb = [b0, bm, b1], solto = t[1].o >= 0 || t[0].o >= 0 || t[2].o >= 0; for (const [a, b] of solto ? [[0, 1], [1, 2]] : [[0, 2]]) { const A = t[a].p, C = t[b].p, qd = [[A[0], yb[a] - 0.02, A[1]], [C[0], yb[b] - 0.02, C[1]], [C[0], ya[b], C[1]], [A[0], ya[a], A[1]]]; if (v.natural && vj.natural) pen.face(...qd, [nx * 0.45, 0.89, nz * 0.45], 0.9, 0.9, 1, 1); else pen.face(...qd, [t[a].n[0] * (t[a].o < 0 || t[a].n[0] * nx + t[a].n[1] * nz >= 0 ? 1 : -1), 0, t[a].n[1] * (t[a].o < 0 || t[a].n[0] * nx + t[a].n[1] * nz >= 0 ? 1 : -1)], 0.62, 0.62, 0.95, 0.95); } return;
  }
  const boca = k === 0 ? bocaDeTunel(bl, i, j, l, b0) : null; if (boca !== null) { portal(bl, pen, x, z, i, j, l, n, P, boca, a0, a1, cor); return; }
  const urbano = !v.natural || !vj.natural || (dif > 1.45 && (perto(bl, i) || perto(bl, j))); const alto = dif; const passos = Math.max(1, Math.round(alto / 1.1));
  if (urbano) { // muro de arrimo: pedra ou concreto, dreno que escorre e tampa
    const pedra = onda((X + nz * 40) / 26, (Z + nx * 40) / 26, 31) > 0.45; pen.usar(pedra ? 'paralelepipedo' : 'concreto', pedra ? lin('#7a7265') : COR.concreto, 0.95); pen.mancha(0.42, 0, 0, pedra ? 0 : 0.3); const e = 0.05;
    for (let p = 0; p < passos; p++) { const u = p / passos, w = (p + 1) / passos; const y00 = b0 - 0.1 + (a0 - b0 + 0.1) * u, y01 = b1 - 0.1 + (a1 - b1 + 0.1) * u, y10 = b0 - 0.1 + (a0 - b0 + 0.1) * w, y11 = b1 - 0.1 + (a1 - b1 + 0.1) * w; const f = (t) => 0.55 + 0.45 * Math.min(1, t * alto * 0.9); pen.face(P(0, e, y00), P(1, e, y01), P(1, e, y11), P(0, e, y10), n, f(u), f(u), f(w), f(w)); }
    pen.semMancha(); if (bl.novo && k === 0 && bl.cam[1] && Math.abs(bl.cam[1].h[j] - h) < 0.35) return; /* cabeceira de viaduto: a pista continua, sem tampa atravessada */ pen.usar('concreto', COR.concreto, 0.95); const t = Math.max(a0, a1) + 0.09; pen.face(P(0, -0.14, t), P(1, -0.14, t), P(1, 0.1, t), P(0, 0.1, t), [0, 1, 0]); pen.face(P(0, 0.1, t - 0.13), P(1, 0.1, t - 0.13), P(1, 0.1, t), P(0, 0.1, t), n, 0.7, 0.7, 1, 1); pen.face(P(0, -0.14, Math.min(a0, a1) - 0.02), P(1, -0.14, Math.min(a0, a1) - 0.02), P(1, -0.14, t), P(0, -0.14, t), [-nx, 0, -nz], 0.75);
    if (((X + Z) & 1) === 0) { const yd = b0 + Math.min(0.55, alto * 0.4); pen.usar('sangue', [0.012, 0.011, 0.01], 1); pen.face(P(0.45, e + 0.006, yd), P(0.55, e + 0.006, yd), P(0.55, e + 0.006, yd + 0.1), P(0.45, e + 0.006, yd + 0.1), n); pen.usar('mofo', COR.musgo, 0.6); pen.face(P(0.42, e + 0.004, b0), P(0.6, e + 0.004, b0), P(0.54, e + 0.004, yd), P(0.46, e + 0.004, yd), n, 0.8, 0.8, 0.5, 0.5); }
  } else { // barranco de terra e pedra, com barriga
    const rocha = alto > 1.8 || acaso(X, Z, 33) > 0.6; pen.usar(rocha ? 'pedra' : 'terra', rocha ? mescla(COR.rocha, cor, 0.45) : mescla(cor, LAMA, 0.3), 0.97); /* forro liso atrás das pedras: veda as frestas quando a encosta é vista por dentro */ pen.face(P(0, -0.03, b0 - 0.6), P(1, -0.03, b1 - 0.6), P(1, -0.03, a1), P(0, -0.03, a0), n, 0.6); const col = 3, lin2 = passos * 2, ini = pen.n;
    for (let p = 0; p <= lin2; p++) for (let u = 0; u < col; u++) { const uu = u / (col - 1), t = p / lin2; const lo = u === 0 ? b0 : u === 1 ? bm : b1, hi = u === 0 ? a0 : u === 1 ? am : a1; const y = lo - 0.08 + (hi - lo + 0.08) * t - (p ? 0 : 0.5); /* o pé entra na terra: sem fresta de luz quando a encosta é vista por dentro */ const wx = Math.round((x + bl.x0) * 2 + (nx ? 0 : u)), wz = Math.round((z + bl.z0) * 2 + (nx ? u : 0)); const e = t === 1 ? 0 : (acaso(wx * 13 + p, wz, 35) * 0.24 + (1 - t) * 0.26) * (u === 1 ? 1 : 0.55); const a = reto(l, x, z, uu, e); const tilt = (acaso(wx + p * 3, wz, 36) - 0.5) * 0.4, up = 0.25 + acaso(wx, wz + p, 37) * 0.35; const m = Math.hypot(1, up, tilt); pen.v(a[0], y, a[1], (nx + (nz ? tilt : 0)) / m, up / m, (nz + (nx ? tilt : 0)) / m, 0.62 + t * 0.4); }
    for (let p = 0; p < lin2; p++) for (let u = 0; u < col - 1; u++) { const a = ini + p * col + u; pen.ligar(a, a + 1, a + col + 1, a + col, nx, 0, nz); }
  }
}
/** Debaixo desta encosta passa um túnel que se abre para a pista do lado? Devolve a altura da pista, ou null. */
function bocaDeTunel(bl, i, j, l, pista) { const f = bl.cam[-1]; if (!f || Number.isNaN(f.h[i]) || !f.sala[i] || Math.abs(f.h[i] - pista) > 0.9 || !Number.isNaN(f.h[j])) return null; return bl.parede(-1, i, l) ? null : f.h[i]; }
/** Boca de túnel: vão livre até 3 m, verga grossa de concreto com fuligem, pilar em cada ponta e muro de arrimo até a encosta. */
function portal(bl, pen, x, z, i, j, l, n, P, y, a0, a1, cor) {
  const X = bl.x0 + x, Z = bl.z0 + z, d = l % 2 === 0 ? 1 : S, cinza = mescla(COR.concreto, COR.concreto_escuro, 0.35); const abre = (s) => bocaDeTunel(bl, i + s * d, j + s * d, l, y) !== null; const e0 = abre(-1), e1 = abre(1); /* boca em diagonal desce em escadinha: só a ponta de verdade leva pilar, senão os pilares de cada quina fecham o vão aos olhos */ const quina = (s) => { if (!bl.novo) return false; const L = l % 2 === 0 ? (s > 0 ? 1 : 3) : s > 0 ? 2 : 0; return bocaDeTunel(bl, i, i + s * d, L, y) !== null || bocaDeTunel(bl, j + s * d, j, (L + 2) % 4, y) !== null; }; const V0 = y + 2.95, V1 = y + 4.35, f = 0.42; pen.tipo = 1; pen.solo = 0;
  const cx = (u0, u1, q0, q1, p0, p1, luz, pe) => { const a = P(u0, p0, q0), b = P(u1, p1, q1); pen.caixa(Math.min(a[0], b[0]), q0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), q1, Math.max(a[2], b[2]), 'cbnlso', luz, pe); };
  pen.usar('concreto', cinza, 0.95); pen.mancha(0.4, 0.34, 0.1, 0.12); cx(e0 ? 0 : -0.35, e1 ? 1 : 1.35, V0, V1, -0.9, f, 0.95, 0.4); pen.usar('concreto', COR.concreto, 0.9); pen.mancha(0.3, 0, 0, 0); cx(e0 ? 0 : -0.42, e1 ? 1 : 1.42, V1, V1 + 0.22, -0.3, f + 0.12, 1.05, 0.7);
  pen.usar('concreto', cinza, 0.95); pen.mancha(0.55, 0.2, 0.2, 0.3); if (!e0 && !quina(-1)) cx(-0.35, 0.12, y - 0.1, V0, -0.5, f, 0.95, 0.45); if (!e1 && !quina(1)) cx(0.88, 1.35, y - 0.1, V0, -0.5, f, 0.95, 0.45);
  if (((X + Z) % 3 + 3) % 3 === 0) { pen.usar('metal_enferrujado', COR.ferrugem, 0.7, 0.3); pen.semMancha(); cx(0.3, 0.7, V0 + 0.95, V0 + 1.12, f, f + 0.14, 1, 0.6); }
  const t0 = Math.max(a0, V1 + 0.2), t1 = Math.max(a1, V1 + 0.2); pen.usar('paralelepipedo', lin('#6e675b'), 0.95); pen.mancha(0.5, 0, 0, 0); const passos = Math.max(1, Math.round((Math.max(t0, t1) - V1) / 1.2)); for (let p = 0; p < passos; p++) { const u = p / passos, w = (p + 1) / passos, q = (a, r) => V1 + (a - V1) * r; pen.face(P(0, 0.05, q(t0, u)), P(1, 0.05, q(t1, u)), P(1, 0.05, q(t1, w)), P(0, 0.05, q(t0, w)), n, 0.6 + 0.4 * u, 0.6 + 0.4 * u, 0.6 + 0.4 * w, 0.6 + 0.4 * w); }
  pen.semMancha();
}
/** Laje solta no ar (coberta de escada, puxadinho): um pilar em cada canto que não tem parede embaixo. */
function pilares(bl, pen, k, x, z, i, h) {
  const tem = (d) => bl.ligada(h, i + d) !== null && Math.abs(bl.altLigada(h, i + d) - h) < 0.35; const b = bl.abaixo(h - 0.5, i); if (b === null) return;
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) { if (tem(dx) || tem(dz * S)) continue; const vx = x + (dx > 0 ? 1 : 0), vz = z + (dz > 0 ? 1 : 0); if (retas(bl)?.quina(k, vx, vz)) continue; const kb = k - 1; if (bl.cam[kb] && (bl.trechoH(kb, vx - 1, vz) || bl.trechoH(kb, vx, vz) || bl.trechoV(kb, vx, vz - 1) || bl.trechoV(kb, vx, vz))) continue; const cx = vx - dx * 0.1, cz = vz - dz * 0.1, y0 = bl.cam[b].h[i]; const s = pen.solo; pen.solo = 0; pen.tipo = 1; pen.usar('concreto', COR.concreto, 0.95); pen.mancha(0.25, 0, 0, 0); pen.caixa(cx - 0.09, y0 - 0.05, cz - 0.09, cx + 0.09, h - 0.16, cz + 0.09, 'nlso', 0.9, 0.55); pen.semMancha(); pen.solo = s; pen.tipo = 1 | CHAO; }
}
const perto = (bl, i) => { for (const d of [0, 1, -1, S, -S, S + 1, S - 1, -S + 1, -S - 1]) { const c = bl.cam[0], j = i + d; if (c && (c.sala[j] || (!PISO_VISUAL[c.p[j]].natural && c.p[j]))) return true; } return false; };
/** A quina da laje no fim deste lado está solta (as duas beiradas aparecem)? */
function quinaSolta(bl, k, x, z, l, ponta, h) { const i = bl.i(x, z); const d = l % 2 === 0 ? (ponta ? 1 : -1) : ponta ? S : -S; const a = bl.altLigada(h, i + d); const tem = bl.ligada(h, i + d) !== null && Math.abs(a - h) < 0.35; return !tem; }

/** Lance de escada numa célula: espelhos iguais da beirada de baixo à de cima, que são as mesmas do vizinho (bl.lance). */
function degraus(bl, pen, k, x, z, i, h, v) {
  const t = bl.lance(k, i); if (!t) return false; const { eixo, m0, m1 } = t, sg = m1 > m0 ? 1 : -1, tot = Math.abs(m1 - m0), pe = Math.min(m0, m1), n = Math.max(1, Math.round(tot / 0.18)), X = bl.x0 + x, Z = bl.z0 + z; const cor = corPiso(bl, k, i, X, Z), sala = bl.cam[k].sala[i]; pen.tipo = 1; const laterais = eixo ? [3, 1] : [0, 2];
  const lados = []; for (const l of laterais) { const j = i + LADO_I[l], kj = bl.abaixo(Math.max(m0, m1) + 0.01, j); if (kj === null) { lados.push([l, pe - (k === 0 && !sala ? 3 : 0.4)]); continue; } /* escada de buraco tem corpo até embaixo: não se vê o vazio quando a beirada se abre */ const cj = bl.cam[kj], dj = PISO_VISUAL[cj.p[j]].degrau; if (dj && Math.abs(cj.h[j] - h) < 0.04) continue; lados.push([l, Math.max(cj.h[j] - (dj ? 0.65 : cj.sala[j] || kj ? 0.03 : 0.42), pe - 4)]); }
  for (let p = 0; p < n; p++) { // p = 0 é o de baixo
    const y = pe + (tot * (p + 1)) / n + 0.004, yb = pe + (tot * p) / n - 0.02, u0 = sg > 0 ? p / n : 1 - (p + 1) / n, u1 = u0 + 1 / n; const gasta = 0.9 + acaso(X * 4 + p, Z, 41) * 0.18; pen.usar(v.sup, v.pintado ? tinta(v, X, Z, eixo, p, n, sg, cor) : cor, v.rug, 0, 0, sala ? 0 : 1); if (!v.madeira) pen.mancha(0.22, 0, v.pintado ? 0.5 : 0, 0);
    const c0 = sg > 0 ? 1.06 : 0.76, c1 = sg > 0 ? 0.76 : 1.06, bico = 0.02, a0 = u0 - (sg > 0 ? bico : 0), a1 = u1 + (sg < 0 ? bico : 0), e = sg > 0 ? u0 : u1;
    if (eixo) { pen.face([x, y, z + a0], [x + 1, y, z + a0], [x + 1, y, z + a1], [x, y, z + a1], [0, 1, 0], c0 * gasta, c0 * gasta, c1 * gasta, c1 * gasta); if (v.pintado) pen.usar(v.sup, espelho(v, X, Z, eixo, p, sg, cor), v.rug); pen.face([x, yb, z + e], [x + 1, yb, z + e], [x + 1, y, z + e], [x, y, z + e], [0, 0, -sg], 0.6, 0.6, 0.9, 0.9); }
    else { pen.face([x + a0, y, z], [x + a1, y, z], [x + a1, y, z + 1], [x + a0, y, z + 1], [0, 1, 0], c0 * gasta, c1 * gasta, c1 * gasta, c0 * gasta); if (v.pintado) pen.usar(v.sup, espelho(v, X, Z, eixo, p, sg, cor), v.rug); pen.face([x + e, yb, z], [x + e, yb, z + 1], [x + e, y, z + 1], [x + e, y, z], [-sg, 0, 0], 0.6, 0.6, 0.9, 0.9); }
    if (v.pintado) pen.usar(v.sup, cor, v.rug); for (const [l, base] of lados) { if (base > y - 0.03) continue; const P = (u, yy) => { const a = reto(l, x, z, u, 0); return [a[0], yy, a[1]]; }; pen.face(P(u0, base), P(u1, base), P(u1, y), P(u0, y), [DX[l], 0, DZ[l]], 0.5, 0.5, 0.9, 0.9); }
  }
  pen.semMancha(); return true;
}
/** Escadaria pintada: o espelho leva a faixa de cor (troca a cada dois degraus), o piso fica no cimento gasto, com sobra de tinta na beirada. */
const LISTRAS = ['#b8402f', '#d29a2c', '#3f8a55', '#2f6d9c', '#c7c1ae', '#8a4a83'].map((c) => lin(c));
function espelho(v, X, Z, eixo, p, sg, cor) { const u = (eixo ? Z : X) * 5 + (sg > 0 ? p : -p), c = LISTRAS[((Math.floor(u / 2) % 6) + 6) % 6]; return mescla(c, cor, 0.12 + acaso(X * 3 + p, Z * 3, 42) * 0.5); }
function tinta(v, X, Z, eixo, p, n, sg, cor) { return mescla(espelho(v, X, Z, eixo, p, sg, cor), cor, 0.3 + acaso(X * 7 + p, Z * 5, 43) * 0.45); }
function faixa(bl, pen, k, x, z, i, tipo, h, amarela) {
  const c = bl.cam[k], ig = (d) => c.p[i + d] === tipo; const ex = ig(1) || ig(-1), ez = ig(S) || ig(-S); const X = bl.x0 + x, Z = bl.z0 + z, y = h + 0.006; const g = 0.75 + acaso(X, Z, 45) * 0.3; if (acaso(X, Z, 46) > 0.95) return; pen.tipo = 1 | CHAO; pen.usar('asfalto', (amarela ? lin('#b98d33') : lin('#aaa79d')).map((a) => a * g), 0.8); const f = (x0, z0, x1, z1) => pen.face([x + x0, y, z + z0], [x + x1, y, z + z0], [x + x1, y, z + z1], [x + x0, y, z + z1], [0, 1, 0]);
  if (ex && ez) return f(0.03, 0.03, 0.97, 0.97); const zebraX = !ex && (ig(2) || ig(-2)), zebraZ = !ez && (ig(2 * S) || ig(-2 * S)); if (ez && zebraX) return f(0.18, 0, 0.82, 1); if (ex && zebraZ) return f(0, 0.18, 1, 0.82);
  let aoLongoX = ex; if (!ex && !ez) { const rua = (d) => (PISO_VISUAL[c.p[i + d]].rua ? 1 : 0); aoLongoX = rua(1) + rua(-1) + rua(2) + rua(-2) > rua(S) + rua(-S) + rua(2 * S) + rua(-2 * S); } if (amarela) { if (aoLongoX) { f(0, 0.34, 1, 0.45); f(0, 0.55, 1, 0.66); } else { f(0.34, 0, 0.45, 1); f(0.55, 0, 0.66, 1); } } else if (aoLongoX) f(0, 0.43, 1, 0.57); else f(0.43, 0, 0.57, 1);
}
/** Vala rasa de esgoto no meio da viela: fundo molhado e duas beiras de cimento, acompanhando a ladeira. */
function canaleta(bl, pen, k, x, z, i, h, q) {
  const X = bl.x0 + x, Z = bl.z0 + z, id = bl.cam[k].p[i], de = (d) => { const j = i + d, kj = bl.ligada(h, j); return kj !== null && bl.cam[kj].p[j] === id; }; const tem = [de(-S), de(1), de(S), de(-1)]; if (!tem.some(Boolean)) return; const L = 0.13, agua = lin('#2f302a'), beira = lin('#99938a'), g = 0.8 + acaso(X, Z, 61) * 0.35; const Y = (a, b) => { const u = a * 2, w = b * 2, m = u >= 1 ? 1 : 0, n = w >= 1 ? 1 : 0, f = u - m, e = w - n, p = n * 3 + m; return (q[p] * (1 - f) + q[p + 1] * f) * (1 - e) + (q[p + 3] * (1 - f) + q[p + 4] * f) * e; };
  const faixa = (x0, z0, x1, z1, sobe) => pen.face([x + x0, Y(x0, z0) + sobe, z + z0], [x + x1, Y(x1, z0) + sobe, z + z0], [x + x1, Y(x1, z1) + sobe, z + z1], [x + x0, Y(x0, z1) + sobe, z + z1], [0, 1, 0]); const a = 0.5 - L, b = 0.5 + L, B = 0.06; const T = [[a, 0, b, a], [b, a, 1, b], [a, b, b, 1], [0, a, a, b]];
  pen.usar('laje', beira.map((c) => c * g), 0.9); for (let l = 0; l < 4; l++) { const [x0, z0, x1, z1] = T[l]; if (tem[l]) { if (l % 2) { faixa(x0, a - B, x1, a, 0.012); faixa(x0, b, x1, b + B, 0.012); } else { faixa(a - B, z0, a, z1, 0.012); faixa(b, z0, b + B, z1, 0.012); } } else if (l % 2) faixa(l === 1 ? b : a - B, a, l === 1 ? b + B : a, b, 0.012); else faixa(a, l === 2 ? b : a - B, b, l === 2 ? b + B : a, 0.012); }
  pen.usar('laje', agua.map((c) => c * g), 0.62); faixa(a, a, b, b, 0.008); for (let l = 0; l < 4; l++) if (tem[l]) faixa(...T[l], 0.008);
}
function trilho(bl, pen, x, z, X, Z, h) {
  const id = bl.cam[0].p[bl.i(x, z)]; const eh = (a, b) => bl.m.piso(a, b, 0) === id; let lx = 0, lz = 0; for (let n = 1; n < 7; n++) { if (eh(X + n, Z)) lx++; if (eh(X - n, Z)) lx++; if (eh(X, Z + n)) lz++; if (eh(X, Z - n)) lz++; }
  const longoX = lx > lz; let a = 0, b = 0; while (a < 6 && eh(longoX ? X : X - a - 1, longoX ? Z - a - 1 : Z)) a++; while (b < 6 && eh(longoX ? X : X + b + 1, longoX ? Z + b + 1 : Z)) b++; const larg = a + b + 1, pos = a; // célula "pos" de uma faixa com "larg" de largura
  const meio = larg / 2 - pos; const cx = (u, v, y) => (longoX ? [x + u, y, z + v] : [x + v, y, z + u]); const cx2 = (u0, v0, y0, u1, v1, y1) => { const p = cx(u0, v0, y0), q = cx(u1, v1, y1); pen.caixa(Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2]), 'cnlso', 1, 0.6); }; pen.tipo = 1;
  const d0 = Math.max(0, meio - 1.25), d1 = Math.min(1, meio + 1.25); if (d1 > d0) for (let n = 0; n < 2; n++) { const t = 0.8 + acaso(X * 2 + n, Z, 47) * 0.4; pen.usar('tabua_velha', COR.dormente.map((q) => q * t), 0.95); cx2(n * 0.5 + 0.12, d0, h - 0.04, n * 0.5 + 0.34, d1, h + 0.07); }
  for (const s of [-0.8, 0.8]) { const v = meio + s; if (v < 0 || v >= 1) continue; pen.usar('metal_enferrujado', COR.ferrugem, 0.6, 0.4); cx2(0, v - 0.05, h + 0.06, 1, v + 0.05, h + 0.1); pen.usar('metal_enferrujado', lin('#6a5a4e'), 0.62, 0.25); cx2(0, v - 0.03, h + 0.1, 1, v + 0.03, h + 0.2); }
}
const AREIA = PISO_VISUAL.find((p) => p.nome === 'areia'), MOLHADA = PISO_VISUAL.find((p) => p.nome === 'areia_molhada');
const aguaEm = (bl, j, h) => { for (const q of bl.ks) { const c = bl.cam[q]; if (Math.abs(c.h[j] - h) < 1.2 && PISO_VISUAL[c.p[j]].agua) return c.h[j]; } return NaN; }; /* só a água da mesma altura: banheiro alagado em cima de banheiro alagado não pega o nível do de baixo */
/** Nível da água no ponto p da célula: média das células de água que se encontram ali (NaN se nenhuma). */
function nivel(bl, i, p, h) { const dx = (p % 3) - 1, dz = ((p / 3) | 0) - 1; let s = 0, n = 0; const soma = (j) => { const a = aguaEm(bl, j, h); if (!Number.isNaN(a)) { s += a; n++; } }; soma(i); if (dx) soma(i + dx); if (dz) soma(i + dz * S); if (dx && dz) soma(i + dx + dz * S); return n ? s / n : NaN; }
/** Terra encostada na água: as quinas mergulham para a margem ficar redonda. Devolve o nível da água em cada ponto, ou null. */
function molhar(bl, i, h, q) { let r = null; for (let p = 0; p < 9; p++) { if (p === 4) continue; const a = nivel(bl, i, p, h); if (Number.isNaN(a) || h - a > 0.8 || a - h > 0.5) continue; (r ??= new Float32Array(9).fill(NaN))[p] = a; q[p] = Math.min(q[p], a - 0.13); } if (r) for (let n = 0; n < 4; n++) { const a = aguaEm(bl, i + CX[n], h), b = aguaEm(bl, i + CZ[n] * S, h); if (!Number.isNaN(a) && !Number.isNaN(b) && Math.abs(h - a) < 0.8) { r[4] = (a + b) / 2; q[4] = Math.min(q[4], r[4] - 0.03); } } return r; }
/** A água que avança por cima da margem. */
function saia(bl, pen, x, z, i, h, r) {
  let s = 0, n = 0; for (const a of r) if (!Number.isNaN(a)) { s += a; n++; } const meio = s / n; const mar = meio < 2 && bl.x0 > 3000; pen.tipo = 1 | CHAO; pen.usar('agua', mar ? lin('#173338') : lin('#2c3426'), 0.07); pen.comMancha = COM_MANCHA; pen.m2 = pen.m3 = 0; pen.m1 = mar ? 255 : 0; const ini = pen.n; for (let p = 0; p < 9; p++) { const longe = Number.isNaN(r[p]); pen.m0 = longe ? 255 : 158; pen.v(x + PX[p], longe ? meio - 0.1 - acaso((bl.x0 + x) * 2 + PX[p] * 2, (bl.z0 + z) * 2 + PZ[p] * 2, 15) * 0.05 : r[p] + 0.05, z + PZ[p], 0, 1, 0, 1.5); } for (const p of [0, 1, 3, 4]) { const a = ini + p; pen.tri(a, a + 3, a + 4); pen.tri(a, a + 4, a + 1); } pen.semMancha();
}
/** 0 areia seca, 1 encharcada: média larga em volta do ponto, com a borda irregular. */
function umidade(bl, k, i, p, X, Z) { const px = PX[p] * 2 - 1, pz = PZ[p] * 2 - 1; let s = 0, n = 0; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) { const d = (a - px / 2) ** 2 + (b - pz / 2) ** 2; if (d > 5.2) continue; const j = i + a + b * S; const w = 1 / (0.6 + d); let u = -1; for (const q of bl.ks) { const c = bl.cam[q]; if (Number.isNaN(c.h[j]) || c.sala[j]) continue; const t = PISO_VISUAL[c.p[j]]; u = t.agua ? 1.5 : t === MOLHADA ? 1 : 0; break; } if (u < 0) continue; s += u * w; n += w; } const t = (n ? s / n : 0) + (onda((X + PX[p]) / 1.9, (Z + PZ[p]) / 1.9, 14) - 0.5) * 0.5; return Math.min(1, Math.max(0, (t - 0.18) / 0.62)); }
/** 1 no raso, 0,42 no fundo, passando de um para o outro em alguns metros. */
function fundura(bl, i, p, X, Z) { const px = PX[p] - 0.5, pz = PZ[p] - 0.5; let s = 0, n = 0; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) { const d = (a - px) ** 2 + (b - pz) ** 2; if (d > 5.2) continue; const w = 1 / (1 + d); for (const q of bl.ks) { const c = bl.cam[q], j = i + a + b * S; if (Number.isNaN(c.h[j])) continue; const t = PISO_VISUAL[c.p[j]]; s += (t.agua === 2 ? 0 : 1) * w; n += w; break; } } const t = Math.min(1, Math.max(0, (n ? s / n : 0) + (onda((X + PX[p]) / 3.1, (Z + PZ[p]) / 3.1, 16) - 0.5) * 0.4)); return 0.42 + t * 0.58; }
/** Metros até a terra mais perto, de dois em dois, numa folga de 24 m em volta do bloco: é o que faz a onda chegar deitada na praia. */
const MAR_ATE = 24, MAR_N = (B + MAR_ATE * 2) / 2 + 1;
function costa(bl) {
  if (bl.costa) return bl.costa; const n = MAR_N, d = bl.costa = new Float32Array(n * n).fill(99);
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const X = bl.x0 - MAR_ATE + a * 2, Z = bl.z0 - MAR_ATE + b * 2; if (X < 0 || Z < 0 || !bl.m.setor(X, Z)) continue; if (!PISO_VISUAL[bl.m.piso(X, Z, 0)]?.agua) d[b * n + a] = 0; }
  const passa = (i, a, b, da, db, c) => { const x = a + da, z = b + db; if (x >= 0 && z >= 0 && x < n && z < n) d[i] = Math.min(d[i], d[z * n + x] + c); };
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const i = b * n + a; passa(i, a, b, -1, 0, 2); passa(i, a, b, 0, -1, 2); passa(i, a, b, -1, -1, 2.83); passa(i, a, b, 1, -1, 2.83); }
  for (let b = n - 1; b >= 0; b--) for (let a = n - 1; a >= 0; a--) { const i = b * n + a; passa(i, a, b, 1, 0, 2); passa(i, a, b, 0, 1, 2); passa(i, a, b, 1, 1, 2.83); passa(i, a, b, -1, 1, 2.83); }
  return d;
}
function longeDaCosta(bl, x, z) { const d = costa(bl), n = MAR_N, u = (x + MAR_ATE) / 2, v = (z + MAR_ATE) / 2, a = Math.min(n - 2, u | 0), b = Math.min(n - 2, v | 0), p = u - a, q = v - b, i = b * n + a; return (d[i] * (1 - p) + d[i + 1] * p) * (1 - q) + (d[i + n] * (1 - p) + d[i + n + 1] * p) * q; }
function agua(bl, pen, k, x, z, i, h, v) {
  const mar = h < 2 && bl.x0 > 3000; const ehAgua = (d) => { const j = i + d; for (const q of bl.ks) if (PISO_VISUAL[bl.cam[q].p[j]].agua && Math.abs(bl.cam[q].h[j] - h) < 1.2) return true; return Number.isNaN(bl.cam[k].h[j]); }; bl.quinas(k, i); const q = bl.alt; const X = bl.x0 + x, Z = bl.z0 + z;
  pen.tipo = 1 | CHAO; pen.seg(x + 0.5, z + 0.5); const t = 0.8 + onda(X / 17, Z / 17, 51) * 0.5; const base = mar ? lin('#173338') : h > 40 ? lin('#23352f') : lin('#2c3426'); pen.usar('agua', base, v.rug, 0, 0, bl.cam[k].sala[i] ? 0 : 1); pen.comMancha = COM_MANCHA; pen.m2 = 0; pen.m3 = 0; pen.m1 = mar ? 255 : 0; const ini = pen.n;
  for (let p = 0; p < 9; p++) { const dx = (p % 3) - 1, dz = ((p / 3) | 0) - 1; let terra = 0; if (dx && !ehAgua(dx)) terra = 1; if (dz && !ehAgua(dz * S)) terra = 1; if (dx && dz && !ehAgua(dx + dz * S)) terra = 1; pen.m0 = terra * 158; pen.m3 = mar ? Math.round(Math.min(1, longeDaCosta(bl, x + PX[p], z + PZ[p]) / MAR_ATE) * 255) : 0; const nm = bl.normal(k, i, p, n9); const nv = terra ? nivel(bl, i, p, h) : q[p]; pen.v(x + PX[p], (Number.isNaN(nv) ? h : nv) + 0.05, z + PZ[p], nm[0], nm[1], nm[2], fundura(bl, i, p, X, Z) * t * (terra ? 1.4 : 1)); }
  for (const p of [0, 1, 3, 4]) { const a = ini + p; pen.tri(a, a + 3, a + 4); pen.tri(a, a + 4, a + 1); } pen.semMancha();
}
export { reto, PAREDE_CORTA };
