// Contorno liso entre dois chãos (rua e calçada, calçada e mato, asfalto e paralelepípedo). O mundo é uma grade de um metro; desenhada crua, toda curva vira serrote.
// Aqui a linha de encontro é tirada da grade como um fio de pontos a cada meio metro, alisada, e cada ponto diz quanto a malha do chão deve andar. O que o corpo pisa continua sendo a grade.
import { PAREDES } from '../world/tabelas.js';
import { PISO_VISUAL } from './chao_cores.js';
import { B } from './chao_bloco.js';
const M = 9, N = B + 2 * M, G = 2 * N + 1, VOLTAS = 24, MAX = 0.55, PULO = 0.6; // PULO: degrau que ainda conta como o mesmo chão (o calçadão fica 0,45 m acima da areia)
const CLASSE = PISO_VISUAL.map((v) => (v.agua || v.degrau || v.tabuado || v.canaleta ? 0 : v.natural ? 3 : v.sup === 'asfalto' ? 1 : v.sup === 'paralelepipedo' ? 5 : v.sup === 'calcada' ? 2 : v.sup === 'pedra_portuguesa' ? 6 : 4));
const rija = (t) => t && PAREDES[t].alt >= 0.2;
/** Acha e alisa os encontros do bloco. Devolve null quando não há nenhum; senão { de(px, pz) → índice ou -1, dx, dz, nx, nz, mexe(x, z) }, com px e pz em metros dentro do bloco. */
export function contorno(bl) {
  if (bl.contorno !== undefined) return bl.contorno; const m = bl.m, cl = new Uint8Array(N * N), al = new Float32Array(N * N).fill(NaN), pa = new Uint16Array(N * N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const X = bl.x0 + x - M, Z = bl.z0 + z - M; if (X < 0 || Z < 0) continue; const s = m.setor(X, Z), c = s?.camadas[0]; if (!c) continue; const j = (Z - s.z0) * 128 + X - s.x0, i = z * N + x; al[i] = c.altura[j]; pa[i] = c.parede[j]; if (!c.comodo[j] && al[i] === al[i]) cl[i] = CLASSE[c.piso[j]] || 0; }
  const viz = new Map(), ponto = (h) => { let p = viz.get(h); if (!p) viz.set(h, (p = { h, l: [], f: [], ox: h % G, oz: (h / G) | 0, x: h % G, z: (h / G) | 0, ex: 0, ez: 0, preso: false, rua: false })); return p; };
  const trecho = (a, b, c, ex, ez, rua, f) => { const A = ponto(a), Q = ponto(b), C = ponto(c); A.l.push(Q); A.f.push(f); Q.l.push(A, C); Q.f.push(f, f); C.l.push(Q); C.f.push(f); for (const p of [A, Q, C]) { p.ex += ex; p.ez += ez; if (rua) p.rua = true; } };
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = z * N + x, a = cl[i]; if (!a) continue; const h = 2 * z * G + 2 * x;
    if (x < N - 1) { const b = cl[i + 1]; if (b && b !== a && Math.abs(al[i] - al[i + 1]) < PULO) { const s = passeio(a) || (!passeio(b) && a > b) ? 1 : -1; trecho(h + 2, h + 2 + G, h + 2 + 2 * G, s, 0, urbano(a, b), forte(a, b)); } }
    if (z < N - 1) { const b = cl[i + N]; if (b && b !== a && Math.abs(al[i] - al[i + N]) < PULO) { const s = passeio(a) || (!passeio(b) && a > b) ? 1 : -1; trecho(h + 2 * G, h + 2 * G + 1, h + 2 * G + 2, 0, s, urbano(a, b), forte(a, b)); } } }
  if (!viz.size) return (bl.contorno = null);
  const lista = [...viz.values()], muro = (x, z, l) => x >= 0 && z >= 0 && x < N && z < N && rija((pa[z * N + x] >> (l * 4)) & 15), dura = (x, z) => x < 0 || z < 0 || x >= N || z >= N || !cl[z * N + x];
  for (const p of lista) { // presos: ponta, cruzamento de três chãos, encontro com parede, casa, água ou degrau
    if (p.l.length !== 2 && !solta(p)) { p.preso = true; continue; } const x = p.ox >> 1, z = p.oz >> 1; if (p.ox & 1) p.preso = dura(x, z - 1) || dura(x, z) || muro(x, z - 1, 2) || muro(x, z, 0); else if (p.oz & 1) p.preso = dura(x - 1, z) || dura(x, z) || muro(x - 1, z, 1) || muro(x, z, 3);
    else { p.preso = dura(x - 1, z - 1) || dura(x, z - 1) || dura(x - 1, z) || dura(x, z) || muro(x - 1, z - 1, 1) || muro(x - 1, z - 1, 2) || muro(x, z, 0) || muro(x, z, 3) || muro(x, z - 1, 3) || muro(x, z - 1, 2) || muro(x - 1, z, 0) || muro(x - 1, z, 1); if (!p.preso) { const a = al[z * N + x]; for (const j of [(z - 1) * N + x - 1, (z - 1) * N + x, z * N + x - 1]) if (Math.abs(al[j] - a) > PULO + 0.05) p.preso = true; }
      if (!p.preso && !p.rua && quina(p)) p.preso = true; } }
  const soltos = lista.filter((p) => !p.preso); for (let v = 0; v < VOLTAS; v++) { for (const p of soltos) { const [a, b] = p.l; p.tx = p.x * 0.5 + (a.x + b.x) * 0.25; p.tz = p.z * 0.5 + (a.z + b.z) * 0.25; } for (const p of soltos) { p.x = p.tx; p.z = p.tz; } }
  const n = lista.length, dx = new Float32Array(n), dz = new Float32Array(n), nx = new Float32Array(n), nz = new Float32Array(n), qual = new Map(), mexidas = new Uint8Array(B * B);
  for (const p of soltos) { const ax = (p.x - p.ox) / 2, az = (p.z - p.oz) / 2, d = Math.hypot(ax, az), k = 1 / (1 + (d / MAX) ** 4) ** 0.25; p.x = p.ox + ax * k * 2; p.z = p.oz + az * k * 2; }
  lista.forEach((p, i) => { qual.set(p.h, i); dx[i] = (p.x - p.ox) / 2; dz[i] = (p.z - p.oz) / 2; let a = p.ex, b = p.ez; if (p.l.length === 2) { const tx = p.l[1].x - p.l[0].x, tz = p.l[1].z - p.l[0].z, s = -tz * a + tx * b < 0 ? -1 : 1; if (tx || tz) { a = -tz * s; b = tx * s; } } const c = Math.hypot(a, b) || 1; nx[i] = a / c; nz[i] = b / c; if (Math.abs(dx[i]) + Math.abs(dz[i]) > 1e-4) for (let z = Math.ceil(p.oz / 2) - 1; z <= p.oz >> 1; z++) for (let x = Math.ceil(p.ox / 2) - 1; x <= p.ox >> 1; x++) { const u = x - M, w = z - M; if (u >= 0 && w >= 0 && u < B && w < B) mexidas[w * B + u] = 1; } });
  return (bl.contorno = { dx, dz, nx, nz, de: (px, pz) => qual.get((Math.round(pz * 2) + 2 * M) * G + Math.round(px * 2) + 2 * M) ?? -1, mexe: (x, z) => mexidas[z * B + x] === 1 });
}
/** Encontro de três pisos: a linha forte (areia ou mato com obra, rua com calçada) segue inteira; o desenho de pedra que morre nela não a prende. Sobrando dois trechos fortes, o ponto anda com eles. */
const forte = (a, b) => (a === 3) !== (b === 3) || urbano(a, b);
function solta(p) { const f = p.l.filter((q, i) => p.f[i]); if (f.length !== 2) return false; p.l = f; return true; }
const passeio = (c) => c === 2 || c === 6, urbano = (a, b) => (passeio(a) || passeio(b)) && (a === 1 || b === 1 || a === 5 || b === 5);
/** Canto de obra (piso de cimento, quintal): três metros retos dos dois lados fica quadrado, como foi feito. */
function quina(p) { const [a, b] = p.l; const reta = (de, q) => { const x = q.ox - de.ox, z = q.oz - de.oz; let ant = de, at = q; for (let i = 0; i < 5; i++) { if (at.l.length !== 2) return true; const nx = at.l[0] === ant ? at.l[1] : at.l[0]; if (nx.ox - at.ox !== x || nx.oz - at.oz !== z) return false; ant = at; at = nx; } return true; }; return (a.ox - p.ox) * (b.ox - p.ox) + (a.oz - p.oz) * (b.oz - p.oz) === 0 && reta(p, a) && reta(p, b); }
