// Mundo salvo de versão antiga: o lugar pode ter mudado debaixo de quem estava nele. Quem abre o jogo dentro de parede, no ar ou num vão fechado vai para o chão livre mais perto.
import { DX, DZ, DEGRAU, PISOS, K_MAX, K_MIN } from './tabelas.js';
const AGUA = new Set(['agua_rasa', 'agua_funda', 'nada'].map((n) => PISOS.indexOf(n)));
/** Quantas células se alcança a pé saindo dali, até o teto dado. */
function alcance(m, x, z, k, teto) { const visto = new Set([`${x},${z},${k}`]), fila = [[x, z, k]]; for (let n = 0; n < fila.length && fila.length < teto; n++) { const [a, b, c] = fila[n]; for (let l = 0; l < 4; l++) { const q = m.passo(a, b, c, l, 'gente'); if (q < K_MIN) continue; const id = `${a + DX[l]},${b + DZ[l]},${q}`; if (visto.has(id)) continue; visto.add(id); fila.push([a + DX[l], b + DZ[l], q]); } } return fila.length; }
/** Devolve null se está tudo bem, ou { x, z, k, y } do lugar para onde levar a pessoa. */
export function desencalhar(m, p) {
  const X = Math.floor(p.x), Z = Math.floor(p.z), h = m.altura(X, Z, p.k), y = Number.isFinite(p.y) ? p.y : h; if (h === h && !(Math.abs(h - y) > DEGRAU * 2 + 0.2) && alcance(m, X, Z, p.k, 4) >= 3) return null;
  const serve = (x, z, k) => { const a = m.altura(x, z, k); return a === a && !AGUA.has(m.piso(x, z, k)) && !m.solido(x, z, k) && alcance(m, x, z, k, 24) >= 24 ? a : NaN; }; const ks = [p.k, 0]; for (let d = 1; d <= K_MAX - K_MIN; d++) for (const k of [p.k - d, p.k + d]) if (k >= K_MIN && k <= K_MAX && k !== 0) ks.push(k);
  for (let r = 0; r <= 40; r++) for (const k of r < 12 ? ks : [0]) for (let a = -r; a <= r; a++) for (const [x, z] of r ? [[X + a, Z - r], [X + a, Z + r], [X - r, Z + a], [X + r, Z + a]] : [[X, Z]]) { const n = serve(x, z, k); if (n === n && (k === 0 || y !== y || Math.abs(n - y) < 2.5)) return { x: x + 0.5, z: z + 0.5, k, y: n }; }
  return null;
}
