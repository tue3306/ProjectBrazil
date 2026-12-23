// Acabamento de todo móvel e objeto do mundo, depois de montado e antes de ir para a placa:
// 1) a caixa de quina viva ganha um chanfro fino que pega luz (a normal vira de uma face para a outra e a quina parece redonda);
// 2) o que é duro leva a marca de "móvel acabado" (superfície + 200): o material gasta a quina, encarde o pé e quebra a cor chapada;
// 3) metal pintado vira lataria: ferrugem que nasce na beira e escorre, igual à dos carros.
import { SUP } from './superficies.js';
import { T } from './pecas.js';
export const MOVEL = 200;
const DUROS = new Set(['liso', 'madeira', 'tabua_velha', 'metal', 'metal_enferrujado', 'zinco', 'plastico', 'ceramica', 'azulejo', 'marmore', 'concreto', 'tijolo', 'bloco', 'reboco', 'pedra', 'lataria', 'papelao', 'couro', 'taco'].map((n) => SUP[n]));
const MACIOS = new Set(['pano', 'malha', 'carne', 'pele', 'sangue', 'papel', 'folha', 'palha', 'pelo', 'cabelo', 'vidro', 'comida', 'terra', 'areia', 'grama', 'agua', 'tela_malha', 'osso'].map((n) => SUP[n]));
const PINTADO = SUP.ferrugem_pintura, LATA = SUP.lataria;
const v = new Float64Array(72);
/** É uma caixa? 24 pontos e 12 triângulos, quatro pontos por face, cada canto dividido por três faces. Devolve o canto de cada ponto ou null. */
function cantos(P, a) {
  const c = new Int8Array(24), l = []; for (let i = 0; i < 24; i++) { const x = P[(a + i) * 3], y = P[(a + i) * 3 + 1], z = P[(a + i) * 3 + 2]; let q = -1; for (let k = 0; k < l.length; k++) if (Math.abs(l[k][0] - x) + Math.abs(l[k][1] - y) + Math.abs(l[k][2] - z) < 2e-5) { q = k; break; } if (q < 0) { if (l.length === 8) return null; l.push([x, y, z]); q = l.length - 1; } c[i] = q; }
  return l.length === 8 ? c : null;
}
/** Chanfra as caixas de uma geometria (precisa de userData.ini: o primeiro índice de cada peça). */
export function chanfrar(g) {
  const ini = g.userData.ini; if (!ini || !g.index) return g; const P = g.attributes.position.array, N = g.attributes.normal.array, S = g.attributes.sup.array, I = g.index.array; let novas = null, de = 0; const iniN = [];
  for (let k = 0; k < ini.length; k++) {
    const i0 = ini[k], i1 = k + 1 < ini.length ? ini[k + 1] : I.length; if (novas) iniN.push(novas.length); else iniN.push(i0); let extra = null;
    if (i1 - i0 === 36) { let a = Infinity, b = -1; for (let i = i0; i < i1; i++) { if (I[i] < a) a = I[i]; if (I[i] > b) b = I[i]; } if (b - a === 23 && !MACIOS.has(S[a] % 100)) { const c = cantos(P, a); if (c) extra = quina(P, N, a, c); } }
    if (extra && !novas) { novas = Array.from(I.subarray ? I.subarray(0, i0) : I.slice(0, i0)); } if (novas) { for (let i = i0; i < i1; i++) novas.push(I[i]); if (extra) for (const q of extra) novas.push(q); } de += extra ? 1 : 0;
  }
  if (!de) return g; g.userData.ini = iniN; g.setIndex(novas.length && P.length / 3 > 65535 ? new T.Uint32BufferAttribute(novas, 1) : new T.Uint16BufferAttribute(novas, 1)); return g;
}
/** Recolhe cada face da caixa e fecha as doze quinas e os oito cantos. Devolve os índices novos ou null (peça fina ou miúda demais). */
function quina(P, N, a, c) {
  // cada face são quatro pontos seguidos (BoxGeometry): 0 1 / 2 3
  const lado = (i, j) => Math.hypot(P[(a + i) * 3] - P[(a + j) * 3], P[(a + i) * 3 + 1] - P[(a + j) * 3 + 1], P[(a + i) * 3 + 2] - P[(a + j) * 3 + 2]); let menor = Infinity, maior = 0; for (let f = 0; f < 24; f += 4) { const u = lado(f, f + 1), w = lado(f, f + 2); menor = Math.min(menor, u, w); maior = Math.max(maior, u, w); } if (menor < 0.014 || maior < 0.1) return null;
  const q = Math.min(0.016, Math.max(0.0035, menor * 0.16)); for (let i = 0; i < 72; i++) v[i] = P[a * 3 + i];
  for (let f = 0; f < 24; f += 4) for (let k = 0; k < 4; k++) { const i = f + k, h = f + (k ^ 1), w = f + (k ^ 2); for (const o of [h, w]) { const dx = v[o * 3] - v[i * 3], dy = v[o * 3 + 1] - v[i * 3 + 1], dz = v[o * 3 + 2] - v[i * 3 + 2], l = Math.hypot(dx, dy, dz) || 1; P[(a + i) * 3] += (dx / l) * q; P[(a + i) * 3 + 1] += (dy / l) * q; P[(a + i) * 3 + 2] += (dz / l) * q; } }
  const por = Array.from({ length: 8 }, () => []); for (let i = 0; i < 24; i++) por[c[i]].push(i); for (const l of por) if (l.length !== 3) { for (let i = 0; i < 72; i++) P[a * 3 + i] = v[i]; return null; }
  const r = [], face = (i) => i >> 2; const tri = (i, j, k) => { const A = (a + i) * 3, B = (a + j) * 3, C = (a + k) * 3; const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], wx = P[C] - P[A], wy = P[C + 1] - P[A + 1], wz = P[C + 2] - P[A + 2]; const d = (uy * wz - uz * wy) * (N[A] + N[B] + N[C]) + (uz * wx - ux * wz) * (N[A + 1] + N[B + 1] + N[C + 1]) + (ux * wy - uy * wx) * (N[A + 2] + N[B + 2] + N[C + 2]); if (d >= 0) r.push(a + i, a + j, a + k); else r.push(a + i, a + k, a + j); };
  for (const l of por) tri(l[0], l[1], l[2]);
  for (let f = 0; f < 6; f++) for (const [k, m] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { const i = f * 4 + k, j = f * 4 + m; for (const s of por[c[i]]) { const o = face(s); if (o <= f) continue; const t = por[c[j]].find((e) => face(e) === o); if (t !== undefined) { tri(i, j, t); tri(i, t, s); } } }
  return r;
}
const LISO = new Set(['copa', 'vidro', 'luz', 'tela', 'pano']);
/** Partes prontas de um modelo (mexe no lugar). sem: não acaba (planta). */
export function acabar(partes) {
  for (const p of partes) { if (LISO.has(p.papel) || !p.geo.attributes.sup) continue; const g = p.geo, S = g.attributes.sup.array, X = g.attributes.aux.array; if (g.userData.ini) chanfrar(g);
    for (let i = 0; i < S.length; i++) { const s = S[i]; if (s === PINTADO && X[i * 4 + 2] < 0.01) { S[i] = MOVEL + LATA; X[i * 4 + 2] = X[i * 4 + 1] >= 9 ? 0.42 + 0.58 * Math.min(1, X[i * 4 + 1] - 9) : 0.42; X[i * 4 + 1] = 0; } /* metal 9 a 10: ferrugemLata, em casa_pecas.js */ else if (s >= 100 ? s < MOVEL : DUROS.has(s) && X[i * 4 + 2] < 0.01) S[i] = s + MOVEL; } }
  return partes;
}
