// Calçado, chapéu, máscara, luva, mochila e proteção no inventário: a mesma peça que o corpo veste (render/roupas.js), tirada do corpo e arrumada na mesa.
import * as T from '/assets/three/three.module.js';
import { FINO } from '../fino.js';
import { PECAS_ROUPA } from '../roupas.js';
import { MODO } from '../roupas_base.js';
import { COR } from '../gente_malha.js';
import { SUP } from '../superficies.js';
/** De tão perto a textura do mundo vira pedregulho: na foto o pano, o couro e a borracha são lisos. */
const LISO = new Set(['couro', 'pano', 'malha', 'lona', 'borracha'].map((n) => SUP[n]));
const V = new T.Vector3(), lin = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; }, feitas = new Map();
const geoDe = (nome, n) => { const k = `${nome}${n}`; let g = feitas.get(k); if (!g) { MODO.aberto = true; try { g = PECAS_ROUPA[nome](n); } finally { MODO.aberto = false; } if (n) feitas.set(k, g); } return g; };
/** Põe a peça em m. A, B: cores · lado: 1 ou -1 fica só com a metade de um lado · gira [rx, ry, rz] · em [x, y, z]: onde assenta (y é a base) · esc · filtro(x, y, z): quais vértices ficam · sup, rug: troca o material do pano · nivel no mundo */
export function doCorpo(m, nome, { A = '#777777', B, lado, gira = [0, 0, 0], em = [0, 0, 0], esc = 1, filtro, sup, rug, nivel = 1, centra = true } = {}) {
  const g = geoDe(nome, FINO.liga ? 0 : nivel), P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, S = g.attributes.sup, X = g.attributes.aux, Q = g.attributes.pinta, a = lin(A), b = lin(B || A), I = g.index, fica = new Int32Array(P.count).fill(-1);
  const passa = (i) => (!lado || P.getX(i) * lado > 0) && (!filtro || filtro(P.getX(i), P.getY(i), P.getZ(i))); const tri = []; for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (t.every(passa)) tri.push(...t); }
  const q = new T.Quaternion().setFromEuler(new T.Euler(...gira)), c0 = new T.Box3(), usados = [...new Set(tri)]; for (const i of usados) c0.expandByPoint(V.fromBufferAttribute(P, i)); const c = c0.getCenter(new T.Vector3()); const p2 = new Map(); let base = 1e9; for (const i of usados) { const v = new T.Vector3().fromBufferAttribute(P, i); if (centra) v.sub(c); v.applyQuaternion(q).multiplyScalar(esc); base = Math.min(base, v.y); p2.set(i, v); }
  const M = m.pilha.at(-1), n3 = new T.Matrix3().getNormalMatrix(M); m.ini.push(m.ind.length); for (const i of usados) {
    fica[i] = m.pos.length / 3; const v = p2.get(i); v.x += em[0]; v.y += em[1] - (centra ? base : 0); v.z += em[2]; v.applyMatrix4(M); m.pos.push(v.x, v.y, v.z); V.fromBufferAttribute(N, i).applyQuaternion(q).applyMatrix3(n3).normalize(); m.nor.push(V.x, V.y, V.z); const k = Math.round(Q.getY(i)), t = k === COR.a ? a : k === COR.b ? b : [1, 1, 1]; m.cor.push(C.getX(i) * t[0], C.getY(i) * t[1], C.getZ(i) * t[2]); const pano = Math.round(Q.getZ(i)) === 1; m.sup.push(FINO.liga && LISO.has(S.getX(i)) ? SUP.liso : S.getX(i)); m.aux.push(pano && rug ? rug : X.getX(i), X.getY(i), X.getZ(i), X.getW(i));
  }
  for (const i of tri) m.ind.push(fica[i]); return m;
}
/** Par de calçados, um ao lado do outro, de três quartos. */
export function par(m, nome, op = {}) { const r = op.giro ?? -0.62, s = op.solta ?? 0.066; for (const l of [1, -1]) doCorpo(m, nome, { ...op, lado: l, gira: [0, r + l * 0.06, 0], em: [l * s * Math.cos(r) + (l < 0 ? 0.012 : 0), 0, -l * s * Math.sin(r) - (l < 0 ? 0.03 : 0)] }); }
