// Formas orgânicas que o Molde não tem: galho torto, massa de folhas, folha comprida, corpo por anéis, rochedo e lata amassada.
// Tudo é montado numa Trama (vértices com cor própria) e depois passa para o Molde com por().
import { Molde as MoldeBase, T } from '../pecas.js';
import { SUP } from '../superficies.js';
import { Sorteio, mistura } from '../../core/sementes.js';
export { T };
/** Molde com torno que acha sozinho o lado de fora do contorno (dentro: true vira a face para o eixo). */
export class Molde extends MoldeBase {
  torno(pontos, x, y, z, op = {}) { let a = 0; const c = [[0, pontos[0][1]], ...pontos, [0, pontos.at(-1)[1]]]; for (let i = 0; i < c.length; i++) { const p = c[i], q = c[(i + 1) % c.length]; a += p[0] * q[1] - q[0] * p[1]; } if (op.face) { const desce = pontos[0][0] > pontos.at(-1)[0]; return (op.face === 'cima') === desce ? super.torno([...pontos].reverse(), x, y, z, op) : super.torno(pontos, x, y, z, op); } return (a >= 0) === !op.dentro ? super.torno([...pontos].reverse(), x, y, z, op) : super.torno(pontos, x, y, z, op); }
}
export const TAU = Math.PI * 2, PI = Math.PI;
export const sorteio = (...p) => new Sorteio(mistura(...p));
export const lim = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const suave = (a, b, v) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const _c = new T.Color(), cores = new Map();
/** '#hex' → [r, g, b] linear */
export const rgb = (h) => { if (Array.isArray(h)) return h; let r = cores.get(h); if (!r) { _c.set(h); cores.set(h, (r = [_c.r, _c.g, _c.b])); } return r; };
export const tinta = (a, b, t) => { a = rgb(a); b = rgb(b); return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; };
export const claro = (c, f) => { c = rgb(c); return [c[0] * f, c[1] * f, c[2] * f]; };
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Ruído de valor em 3D, 0 a 1 */
export function ruido3(x, y, z) { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let u = x - a, v = y - b, w = z - c; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); return mix(mix(mix(h3(a, b, c), h3(a + 1, b, c), u), mix(h3(a, b + 1, c), h3(a + 1, b + 1, c), u), v), mix(mix(h3(a, b, c + 1), h3(a + 1, b, c + 1), u), mix(h3(a, b + 1, c + 1), h3(a + 1, b + 1, c + 1), u), v), w); }
export const fbm = (x, y, z) => ruido3(x, y, z) * 0.55 + ruido3(x * 2.1 + 5, y * 2.1, z * 2.1) * 0.3 + ruido3(x * 4.3, y * 4.3 + 9, z * 4.3) * 0.15;
const v3 = (a, b, c) => [a, b, c]; export const soma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norma = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const RUG = { metal: [0.42, 0.75], metal_enferrujado: [0.85, 0.35], zinco: [0.6, 0.6], vidro: [0.08, 0.1], plastico: [0.5, 0], pele: [0.62, 0], carne: [0.3, 0], sangue: [0.18, 0], borracha: [0.8, 0], madeira: [0.75, 0], osso: [0.6, 0], ferrugem_pintura: [0.42, 0.25] };

/** Monte de triângulos com cor por vértice. */
export class Trama {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  get qtd() { return this.p.length / 3; }
  v(p, c, n = [0, 0, 0]) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); } quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** Triângulo ou quadrilátero solto, com normal própria. dupla: aparece dos dois lados */
  face(pts, c, { dupla = false, n } = {}) {
    n = n || norma(cruz(soma(pts[1], pts[0], -1), soma(pts[2], pts[0], -1))); const cs = Array.isArray(c[0]) ? c : pts.map(() => c); const a = pts.map((p, k) => this.v(p, cs[k], n)); for (let k = 2; k < a.length; k++) this.tri(a[0], a[k - 1], a[k]);
    if (dupla) { const m = [-n[0], -n[1], -n[2]]; const b = pts.map((p, k) => this.v(p, claro(cs[k], 0.7), m)); for (let k = 2; k < b.length; k++) this.tri(b[0], b[k], b[k - 1]); }
  }
  /** Normais lisas a partir das faces, do vértice `de` em diante */
  normais(de = 0) {
    const { p, n, i } = this; for (let k = de * 3; k < n.length; k++) n[k] = 0;
    for (let k = 0; k < i.length; k += 3) { const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3; if (i[k] < de) continue; const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2]; const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } }
    for (let k = de * 3; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; } return this;
  }
  /** Solta os vértices: cada face com sua normal (pedra lascada, lata amassada) */
  facetada(mistura_ = 0) { const t = new Trama(); for (let k = 0; k < this.i.length; k += 3) { const q = [0, 1, 2].map((d) => { const a = this.i[k + d] * 3; return { p: this.p.slice(a, a + 3), c: this.c.slice(a, a + 3), n: this.n.slice(a, a + 3) }; }); const n = norma(cruz(soma(q[1].p, q[0].p, -1), soma(q[2].p, q[0].p, -1))); const b = q.map((o) => t.v(o.p, o.c, mistura_ ? norma(soma(n, o.n, mistura_)) : n)); t.tri(...b); } return t; }
  /** Copia para o Molde, na transformação em que ele está. op: sup, rug, metal, brilho, exposto */
  por(m, op = {}) {
    const sup = SUP[op.sup ?? 'liso']; if (sup === undefined) throw new Error(`Superfície desconhecida: ${op.sup}`); const pad = RUG[op.sup] || [0.88, 0], rug = op.rug ?? pad[0], metal = op.metal ?? pad[1], bri = op.brilho ?? 0, exp = op.exposto ?? 1;
    const mt = m.pilha.at(-1), n3 = new T.Matrix3().getNormalMatrix(mt), esp = mt.determinant() < 0, a = m.pos.length / 3, v = new T.Vector3(); const { p, n, c, i } = this; m.ini?.push(m.ind.length);
    for (let k = 0; k < p.length; k += 3) { v.set(p[k], p[k + 1], p[k + 2]).applyMatrix4(mt); m.pos.push(v.x, v.y, v.z); v.set(n[k], n[k + 1], n[k + 2]).applyMatrix3(n3); if (v.lengthSq() < 1e-12) v.set(0, 1, 0); v.normalize(); m.nor.push(v.x, v.y, v.z); m.cor.push(c[k], c[k + 1], c[k + 2]); m.sup.push(sup); m.aux.push(rug, metal, bri, exp); }
    for (let k = 0; k < i.length; k += 3) esp ? m.ind.push(i[k] + a, i[k + 2] + a, i[k + 1] + a) : m.ind.push(i[k] + a, i[k + 1] + a, i[k + 2] + a); return m;
  }
}
/** Catmull-Rom: passa por todos os pontos (cada ponto pode ter números a mais: raio etc.) */
export function curva(pts, n = 3) {
  if (pts.length < 3 || n < 2) return pts; const r = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; r.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } r.push(pts.at(-1)); return r;
}
/** Cano que segue pontos [x, y, z, raio]: galho, raiz, cipó, mangueira, fio.
    cor: '#hex' ou (u 0..1, ângulo, ponto) → rgb. nervura: 0..0.4 de relevo na casca. */
export function cano(t, pts, { lados = 6, cor = '#5a4a3a', nervura = 0, semente = 0, tampa = true, passo = 2.3 } = {}) {
  const f = typeof cor === 'function' ? cor : () => rgb(cor); const L = pts.length; let N = null; let ant = null; const ini = t.qtd;
  for (let i = 0; i < L; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(L - 1, i + 1)]; const d = norma([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (!N) N = norma(cruz(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0.01] : [0, 1, 0])); const k = N[0] * d[0] + N[1] * d[1] + N[2] * d[2]; N = norma([N[0] - d[0] * k, N[1] - d[1] * k, N[2] - d[2] * k]); const B = cruz(d, N); const p = pts[i], r = p[3]; const anel = [];
    for (let j = 0; j < lados; j++) { const an = (j / lados) * TAU, cs = Math.cos(an), sn = Math.sin(an); const q = nervura ? 1 + (ruido3(j * 1.7 + semente, i * 0.45, semente * 3.1) - 0.5) * 2 * nervura + ((j % 2) - 0.5) * nervura * 0.7 : 1; const dir = [N[0] * cs + B[0] * sn, N[1] * cs + B[1] * sn, N[2] * cs + B[2] * sn]; const w = [p[0] + dir[0] * r * q, p[1] + dir[1] * r * q, p[2] + dir[2] * r * q]; const c = f(i / (L - 1), an, w); anel.push(t.v(w, c, dir)); }
    if (ant) for (let j = 0; j < lados; j++) { const g = (j + 1) % lados; t.tri(ant[j], ant[g], anel[j]); t.tri(ant[g], anel[g], anel[j]); } else if (tampa === 'ambas') { const m = t.v(p, f(0, 0, p), [-d[0], -d[1], -d[2]]); for (let j = 0; j < lados; j++) t.tri(m, anel[(j + 1) % lados], anel[j]); }
    ant = anel; if (i === L - 1 && tampa && r > 0.012) { const m = t.v(soma(p, d, r * 0.3), f(1, 0, p), d); for (let j = 0; j < lados; j++) t.tri(m, anel[j], anel[(j + 1) % lados]); }
  }
  return ini;
}
/** Corpo por anéis no plano x = 0 (bicho, casco, banco): aneis [y, z, meiaLargura, meiaAltura, x?]. forma > 1 deixa quadrado. */
export function corpo(t, aneis, { lados = 10, cor = '#777', forma = 1, tampas = true, liso = true } = {}) {
  const f = typeof cor === 'function' ? cor : () => rgb(cor); const L = aneis.length, ini = t.qtd; let ant = null;
  for (let i = 0; i < L; i++) {
    const a = aneis[Math.max(0, i - 1)], b = aneis[Math.min(L - 1, i + 1)]; const dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz) || 1; const uy = dz / l, uz = -dy / l; const [y, z, w, h, x = 0] = aneis[i]; const anel = [];
    for (let j = 0; j < lados; j++) { const an = (j / lados) * TAU; let cs = Math.cos(an), sn = Math.sin(an); if (forma !== 1) { cs = Math.sign(cs) * Math.abs(cs) ** (1 / forma); sn = Math.sign(sn) * Math.abs(sn) ** (1 / forma); } const p = [x + cs * w, y + uy * sn * h, z + uz * sn * h]; anel.push(t.v(p, f(i / (L - 1), an, p))); }
    if (ant) for (let j = 0; j < lados; j++) { const g = (j + 1) % lados; t.tri(ant[j], ant[g], anel[j]); t.tri(ant[g], anel[g], anel[j]); }
    if (tampas && (i === 0 || i === L - 1)) { const m = t.v([x, y, z], f(i ? 1 : 0, 0, [x, y, z])); for (let j = 0; j < lados; j++) i ? t.tri(m, anel[j], anel[(j + 1) % lados]) : t.tri(m, anel[(j + 1) % lados], anel[j]); }
    ant = anel;
  }
  if (liso) t.normais(ini); return ini;
}
const bolas = new Map();
/** Esfera de 20·4^det faces, com vértices compartilhados */
export function esfera(det) { let b = bolas.get(det); if (b) return b; const g = new T.IcosahedronGeometry(1, det === 0 ? 0 : 2 ** det - 1), P = g.attributes.position, mapa = new Map(), v = [], f = []; const id = (k) => { const q = [P.getX(k), P.getY(k), P.getZ(k)], s = q.map((n) => n.toFixed(3)).join(); let n = mapa.get(s); if (n === undefined) { mapa.set(s, (n = v.length)); v.push(q); } return n; }; for (let k = 0; k < P.count; k += 3) f.push([id(k), id(k + 1), id(k + 2)]); bolas.set(det, (b = { v, f })); return b; }
/** Miolo escuro de uma massa de folhas: bola irregular, sombreada por baixo. */
export function miolo(t, c, r, s, { det = 1, escura = '#1d2416', clara = '#3a4526', irregular = 0.32 } = {}) {
  const { v, f } = esfera(det), k = s.entre(0, 90), a = t.qtd; for (const q of v) { const n = 1 + (fbm(q[0] * 1.6 + k, q[1] * 1.6, q[2] * 1.6 + k) - 0.5) * 2 * irregular; const p = [c[0] + q[0] * r[0] * n, c[1] + q[1] * r[1] * n * (q[1] < 0 ? 0.75 : 1), c[2] + q[2] * r[2] * n]; t.v(p, tinta(escura, clara, suave(-0.5, 1, q[1]) * (0.7 + 0.5 * ruido3(q[0] * 4 + k, q[1] * 4, q[2] * 4))), norma([q[0] / r[0], q[1] / r[1] + 0.25, q[2] / r[2]])); } for (const q of f) t.tri(a + q[0], a + q[1], a + q[2]);
}
/** Folhas soltas em volta de uma massa. cores: lista de '#hex' sorteada; mortas: fração parda; caida: quanto a ponta desce. */
export function folhas(t, c, r, s, { n = 50, tam = 0.3, larg = 0.42, cores: lista = ['#4a5a2a'], mortas = 0.12, corMorta = ['#574026', '#665234', '#3d2c1e'], caida = 0.35, de = -0.45, fora = 1 } = {}) {
  for (let k = 0; k < n; k++) {
    const y = s.entre(de, 1), a = s.entre(0, TAU), q = Math.sqrt(1 - Math.min(1, y * y)); const d = [Math.cos(a) * q, y, Math.sin(a) * q]; const e = s.entre(0.78, 1.14) * fora; const p = [c[0] + d[0] * r[0] * e, c[1] + d[1] * r[1] * e, c[2] + d[2] * r[2] * e]; const N = norma([d[0] / r[0] + s.entre(-0.32, 0.32), d[1] / r[1] + 0.4, d[2] / r[2] + s.entre(-0.32, 0.32)]);
    let g = norma([d[0] + s.entre(-0.9, 0.9), -caida * s.entre(0.4, 1.6), d[2] + s.entre(-0.9, 0.9)]); const kk = g[0] * N[0] + g[1] * N[1] + g[2] * N[2]; g = norma(soma(g, N, -kk * 0.75)); const l = norma(cruz(N, g)), L = tam * s.entre(0.7, 1.35), W = L * larg * 0.5; const morta = s.chance(mortas); const luz = mix(0.55, 1.12, suave(-0.6, 0.9, y)) * s.entre(0.78, 1.18); const cor = claro(s.um(morta ? corMorta : lista), luz);
    const base = soma(p, g, -L * 0.3), meio = soma(soma(p, g, L * 0.15), N, L * 0.09), pt = soma(soma(p, g, L * 0.72), N, -L * 0.1 * (1 + caida)); const A = t.v(base, claro(cor, 0.62), N), B = t.v(soma(meio, l, W), cor, norma(soma(N, l, 0.45))), C = t.v(pt, claro(cor, 1.12), N), D = t.v(soma(meio, l, -W), claro(cor, 0.86), norma(soma(N, l, -0.45))); t.tri(A, B, C); t.tri(A, C, D);
    // confere o lado da face: precisa olhar para fora
    const P = t.p, X = A * 3, Y = B * 3, Z = C * 3; const nx = (P[Y + 1] - P[X + 1]) * (P[Z + 2] - P[X + 2]) - (P[Y + 2] - P[X + 2]) * (P[Z + 1] - P[X + 1]), ny = (P[Y + 2] - P[X + 2]) * (P[Z] - P[X]) - (P[Y] - P[X]) * (P[Z + 2] - P[X + 2]), nz = (P[Y] - P[X]) * (P[Z + 1] - P[X + 1]) - (P[Y + 1] - P[X + 1]) * (P[Z] - P[X]); if (nx * N[0] + ny * N[1] + nz * N[2] < 0) { t.i.length -= 6; t.tri(A, C, B); t.tri(A, D, C); }
  }
}
/** Massa completa: miolo + folhas. t = trama da copa. */
export function massa(t, c, r, s, op = {}) {
  r = Array.isArray(r) ? r : [r, r * 0.8, r]; const n = op.n ?? 50, tam = op.tam ?? 0.3; miolo(t, c, [r[0] * 0.7, r[1] * 0.7, r[2] * 0.7], s, { irregular: 0.6, ...op }); const l = op.cores || ['#4a5a2a'];
  folhas(t, c, [r[0] * 0.8, r[1] * 0.8, r[2] * 0.8], s, { ...op, n: Math.round(n * 0.85), tam: tam * 1.02, larg: Math.min(0.95, (op.larg ?? 0.42) * 1.35), cores: l.map((x) => claro(x, 0.6)), mortas: (op.mortas ?? 0.12) * 0.5, de: -0.8 }); // camada de dentro: folha grande e escura
  folhas(t, c, r, s, { ...op, n: Math.round(n * 2.15), tam: tam * 0.72 });
}
/** Folha comprida em tira que nasce em p, vai na direção d e verga com o peso: capim, palha, folha de bananeira.
    larg: número ou (u) → meia largura; cor: [base, ponta] ou (u) → rgb; quilha: dobra no meio */
export function lamina(t, p, d, compr, larg, { peso = 0.6, n = 4, cor = ['#4a4a22', '#8a7a3c'], quilha = 0, dupla = true, lado, torce = 0 } = {}) {
  d = norma(d); let l = lado || norma(cruz(d, [0, 1, 0])); if (!lado && Math.hypot(d[0], d[2]) < 0.05) l = [1, 0, 0]; const w = typeof larg === 'function' ? larg : (u) => larg * (1 - u) ** 0.7 * (u < 0.08 ? 0.6 : 1); const f = typeof cor === 'function' ? cor : (u) => tinta(cor[0], cor[1], u); const passo = compr / n; let q = [...p], dir = [...d]; const linhas = [];
  for (let i = 0; i <= n; i++) { const u = i / n; const L = torce ? norma(soma(l, cruz(dir, l), torce * u)) : l; const N = norma(cruz(L, dir)); linhas.push({ q: [...q], L, N, w: Math.max(0.002, w(u)), c: f(u) }); q = soma(q, dir, passo); dir = norma([dir[0], dir[1] - peso / n, dir[2]]); }
  for (const lado_ of dupla ? [1, -1] : [1]) { let ant = null; for (const o of linhas) { const n_ = o.N.map((x) => x * lado_); const c = lado_ > 0 ? o.c : claro(o.c, 0.72); const e = soma(o.q, o.L, -o.w), g = soma(o.q, o.L, o.w); if (quilha) { e[1] -= o.w * quilha; g[1] -= o.w * quilha; } const v = quilha ? [t.v(e, claro(c, 0.86), norma(soma(n_, o.L, -0.4 * lado_))), t.v(o.q, claro(c, 1.12), n_), t.v(g, c, norma(soma(n_, o.L, 0.4 * lado_)))] : [t.v(e, c, n_), t.v(g, claro(c, 0.9), n_)]; if (ant) for (let k = 0; k < v.length - 1; k++) lado_ > 0 ? (t.tri(ant[k], ant[k + 1], v[k + 1]), t.tri(ant[k], v[k + 1], v[k])) : (t.tri(ant[k], v[k + 1], ant[k + 1]), t.tri(ant[k], v[k], v[k + 1])); ant = v; } }
}
/** Rochedo em camadas, com musgo em cima, escorrido escuro e base rente ao chão. */
export function rocha(m, [w, h, d], s, { det = 3, camadas = 0.22, cor = ['#6d6a62', '#4b4943', '#837a68'], musgo = 0.5, corMusgo = ['#272f19', '#434a26'], rug = 0.95, forma = 0.72 } = {}) {
  const t = new Trama(), { v, f } = esfera(det), k = s.entre(0, 99); const passo = h * camadas;
  for (const q of v) { let [x, y, z] = q.map((c) => Math.sign(c) * Math.abs(c) ** forma); const n = 1 + (fbm(x * 1.3 + k, y * 1.3, z * 1.3) - 0.5) * 0.85; x *= n; z *= n; y *= 0.9 + (n - 1) * 0.6; let py = (y * 0.5 + 0.5) * h; const de = py; py = mix(py, Math.round((py + (fbm(x * 2 + k, 0, z * 2) - 0.5) * passo) / passo) * passo, 0.72); const beira = 1 + (((de / passo) % 1) - 0.5) * 0.16 * (1 - lim(py / h)); py = lim(py, 0, h); if (py < h * 0.08) py = 0; const px = lim(x * beira * w * 0.5 * 0.86, -w / 2, w / 2), pz = lim(z * beira * d * 0.5 * 0.86, -d / 2, d / 2); t.v([px, py, pz], [1, 1, 1]); }
  for (const q of f) t.tri(...q); t.normais(); const g = t.facetada(0.55);
  for (let i = 0; i < g.qtd; i++) { const x = g.p[i * 3], y = g.p[i * 3 + 1], z = g.p[i * 3 + 2], ny = g.n[i * 3 + 1]; const faixa = ruido3(k, y / passo * 0.9, 3) ; let c = tinta(cor[0], faixa > 0.55 ? cor[2] : cor[1], 0.75 * Math.abs(faixa - 0.5) * 2); c = claro(c, 0.72 + fbm(x * 5, y * 5, z * 5 + k) * 0.55); const esc = ruido3(x * 6 + k, y * 0.4, z * 6); if (esc > 0.66 && ny < 0.6) c = claro(c, 0.5); const mu = suave(0.35, 0.8, ny) * suave(0.62 - musgo * 0.42, 0.78 - musgo * 0.3, fbm(x * 2.2 + k, y * 2, z * 2.2)); c = tinta(c, claro(tinta(corMusgo[0], corMusgo[1], ruido3(x * 9, y * 9, z * 9)), 0.8 + ny * 0.3), mu); if (y < h * 0.12) c = claro(c, 0.55 + y / h * 3); g.c[i * 3] = c[0]; g.c[i * 3 + 1] = c[1]; g.c[i * 3 + 2] = c[2]; }
  return g.por(m, { sup: 'pedra', rug });
}
/** Mexe em cada vértice já montado do molde (fn recebe [x, y, z] e devolve outro) e refaz as normais. */
export function deformar(m, fn, { de = 0 } = {}) {
  const P = m.pos, N = m.nor; const mexido = new Uint8Array(P.length / 3); for (let i = de; i < P.length / 3; i++) { const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], q = fn(p); if (q && (q[0] !== p[0] || q[1] !== p[1] || q[2] !== p[2])) { P[i * 3] = q[0]; P[i * 3 + 1] = q[1]; P[i * 3 + 2] = q[2]; mexido[i] = 1; } }
  const novo = new Map(); for (let k = 0; k < m.ind.length; k += 3) { const [a, b, c] = [m.ind[k], m.ind[k + 1], m.ind[k + 2]]; if (!(mexido[a] || mexido[b] || mexido[c])) continue; const p = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; const n = cruz(soma(p(b), p(a), -1), soma(p(c), p(a), -1)); for (const i of [a, b, c]) novo.set(i, soma(novo.get(i) || [0, 0, 0], n)); }
  for (const [i, n] of novo) if (mexido[i] && Math.hypot(...n) > 1e-12) { const q = norma(n); N[i * 3] = q[0]; N[i * 3 + 1] = q[1]; N[i * 3 + 2] = q[2]; } return m;
}
/** Repinta os vértices já montados: fn(cor, ponto, normal, i) → [r, g, b]. trocas: { sup, rug, metal } valem para todos */
export function repintar(m, fn, { de = 0, sup, rug, metal, exceto } = {}) { const S = sup === undefined ? null : SUP[sup]; const fora = (exceto || []).map((n) => SUP[n]); for (let i = de; i < m.pos.length / 3; i++) { if (fora.includes(m.sup[i])) continue; const c = fn([m.cor[i * 3], m.cor[i * 3 + 1], m.cor[i * 3 + 2]], [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]], i); m.cor[i * 3] = c[0]; m.cor[i * 3 + 1] = c[1]; m.cor[i * 3 + 2] = c[2]; if (S !== null) m.sup[i] = S; if (rug !== undefined) m.aux[i * 4] = rug; if (metal !== undefined) m.aux[i * 4 + 1] = metal; } return m; }
/** Escorrido de ferrugem e sujeira perto do chão, para qualquer molde de rua. */
export function envelhecer(m, s, { ferrugem = 0.35, sujeira = 0.5, alto = 0.5, corF = '#5a2c14', corS = '#3b3022' } = {}) { const k = s.entre(0, 99), F = rgb(corF), S = rgb(corS); return repintar(m, (c, p, n) => { const f = suave(0.7 - ferrugem * 0.42, 0.86 - ferrugem * 0.42, fbm(p[0] * 3.1 + k, p[1] * 1.7, p[2] * 3.1)) * 0.8; c = tinta(c, claro(F, 0.6 + ruido3(p[0] * 14, p[1] * 14, p[2] * 14) * 0.9), f); const b = sujeira * (1 - suave(0, alto, p[1])) * (0.5 + ruido3(p[0] * 5 + k, p[1] * 5, p[2] * 5) * 0.8); return tinta(claro(c, 0.9 + ruido3(p[0] * 8, p[1] * 3 + k, p[2] * 8) * 0.2), S, lim(b * 0.75)); }); }
/** Junta vários moldes num só (vitrine) */
export function fundir(partes) { const m = new Molde(); for (const q of partes) { const o = q.molde || q, a = m.pos.length / 3; const mt = q.em || null, v = new T.Vector3(), n3 = mt && new T.Matrix3().getNormalMatrix(mt); for (let i = 0; i < o.pos.length; i += 3) { v.set(o.pos[i], o.pos[i + 1], o.pos[i + 2]); if (mt) v.applyMatrix4(mt); m.pos.push(v.x, v.y, v.z); v.set(o.nor[i], o.nor[i + 1], o.nor[i + 2]); if (mt) v.applyMatrix3(n3).normalize(); m.nor.push(v.x, v.y, v.z); } const cr = q.cor ? rgb(q.cor) : null; for (let i = 0; i < o.cor.length; i++) m.cor.push(cr ? o.cor[i] * cr[i % 3] : o.cor[i]); for (const x of o.sup) m.sup.push(x); for (const x of o.aux) m.aux.push(x); for (const x of o.ini) m.ini.push(x + m.ind.length); const esp = mt && mt.determinant() < 0; for (let i = 0; i < o.ind.length; i += 3) esp ? m.ind.push(o.ind[i] + a, o.ind[i + 2] + a, o.ind[i + 1] + a) : m.ind.push(o.ind[i] + a, o.ind[i + 1] + a, o.ind[i + 2] + a); } return m; }
/** Vitrine de um arquivo de modelos: todos os ids, com as variantes lado a lado. */
export const montarVitrine = (MODELOS, VARIANTES = {}, ids = Object.keys(MODELOS), max = 9) => ids.flatMap((id) => Array.from({ length: Math.min(max, VARIANTES[id] || 1) }, (_, v) => { const r = MODELOS[id](v); return { nome: `${id} ${v}`, geo: fundir([].concat(r)).geometria() }; }));
/** Mancha no chão: folha caída, óleo, terra. Disco irregular e baixinho, com beirada que some na cor de fora. */
export function mancha(t, x, z, r, s, { cor = '#2a2118', y = 0.012, pontas = 9, alonga = 1 } = {}) { const c = rgb(cor), k = s.entre(0, 9), g = s.entre(0, TAU); const m = t.v([x, y + 0.004, z], c, [0, 1, 0]); const a = []; for (let i = 0; i < pontas; i++) { const an = (i / pontas) * TAU, q = r * (0.65 + ruido3(i * 0.9 + k, k, 0) * 0.6); const dx = Math.cos(an) * q * alonga, dz = Math.sin(an) * q; a.push(t.v([x + dx * Math.cos(g) - dz * Math.sin(g), y * 0.4, z + dx * Math.sin(g) + dz * Math.cos(g)], claro(c, 0.85 + ruido3(i, k, 2) * 0.3), [0, 1, 0])); } for (let i = 0; i < pontas; i++) t.tri(m, a[(i + 1) % pontas], a[i]); }
// Letra de placa, lataria, pichação e bilhete: traço contínuo de largura igual, como letra de placa de estrada. Só a face da frente (olha para +z do grupo).
// Cada letra é uma lista de riscos; ponto = [x, y, raio do canto], x e y de 0 a 1 dentro da letra. Risco que termina em 'o' fecha.
const Rg = 0.5, Rm = 0.36, Rp = 0.24, PONTO = [[0.5, 0.0], [0.5, 0.03]];
const LETRAS = {
  A: [[[0, 0], [0.43, 1], [0.57, 1], [1, 0]], [[0.2, 0.3], [0.8, 0.3]]], B: [[[0, 0], [0, 1], [0.92, 1, Rp], [0.92, 0.53, Rp], [0, 0.53]], [[0, 0.53], [1, 0.53, Rp], [1, 0, Rp], [0, 0]]], C: [[[1, 0.72], [1, 1, Rm], [0, 1, Rm], [0, 0, Rm], [1, 0, Rm], [1, 0.28]]], D: [[[0, 0], [0, 1], [1, 1, Rg], [1, 0, Rg], [0, 0], 'o']],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.52], [0.82, 0.52]]], F: [[[1, 1], [0, 1], [0, 0]], [[0, 0.52], [0.82, 0.52]]], G: [[[1, 0.76], [1, 1, Rm], [0, 1, Rm], [0, 0, Rm], [1, 0, Rm], [1, 0.46], [0.56, 0.46]]], H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.52], [1, 0.52]]], I: [[[0.5, 0], [0.5, 1]]],
  J: [[[1, 1], [1, 0, Rm], [0, 0, Rm], [0, 0.26]]], K: [[[0, 0], [0, 1]], [[1, 1], [0.06, 0.42]], [[0.3, 0.58], [1, 0]]], L: [[[0, 1], [0, 0], [1, 0]]], M: [[[0, 0], [0, 1], [0.5, 0.36], [1, 1], [1, 0]]], N: [[[0, 0], [0, 1], [1, 0], [1, 1]]], O: [[[0, 0, Rm], [0, 1, Rm], [1, 1, Rm], [1, 0, Rm], 'o']],
  P: [[[0, 0], [0, 1], [1, 1, Rp], [1, 0.45, Rp], [0, 0.45]]], Q: [[[0, 0, Rm], [0, 1, Rm], [1, 1, Rm], [1, 0, Rm], 'o'], [[0.58, 0.3], [1, 0]]], R: [[[0, 0], [0, 1], [1, 1, Rp], [1, 0.46, Rp], [0, 0.46]], [[0.45, 0.46], [1, 0]]], S: [[[1, 0.76], [1, 1, Rm], [0, 1, Rm], [0, 0.52, Rp], [1, 0.52, Rp], [1, 0, Rm], [0, 0, Rm], [0, 0.24]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]], U: [[[0, 1], [0, 0, Rm], [1, 0, Rm], [1, 1]]], V: [[[0, 1], [0.44, 0], [0.56, 0], [1, 1]]], W: [[[0, 1], [0.2, 0], [0.5, 0.66], [0.8, 0], [1, 1]]], X: [[[0, 0], [1, 1]], [[0, 1], [1, 0]]], Y: [[[0, 1], [0.5, 0.46], [1, 1]], [[0.5, 0.46], [0.5, 0]]], Z: [[[0, 1], [1, 1], [0, 0], [1, 0]]],
  0: [[[0.04, 0, Rm], [0.04, 1, Rm], [0.96, 1, Rm], [0.96, 0, Rm], 'o']], 1: [[[0.12, 0.76], [0.56, 1], [0.56, 0]]], 2: [[[0, 0.74], [0, 1, Rm], [1, 1, Rm], [1, 0.56, Rp], [0, 0], [1, 0]]], 3: [[[0, 0.8], [0, 1, Rm], [1, 1, Rm], [1, 0.53, Rp], [0.36, 0.53]], [[0.36, 0.53], [1, 0.53, Rp], [1, 0, Rm], [0, 0, Rm], [0, 0.2]]], 4: [[[0.74, 0], [0.74, 1], [0.6, 1], [0, 0.3], [1, 0.3]]],
  5: [[[0.95, 1], [0.05, 1], [0, 0.58], [1, 0.58, Rp], [1, 0, Rm], [0, 0, Rm], [0, 0.2]]], 6: [[[0.95, 0.82], [0.95, 1, Rm], [0, 1, Rm], [0, 0, Rm], [1, 0, Rm], [1, 0.56, Rp], [0, 0.56]]], 7: [[[0, 1], [1, 1], [0.36, 0]]], 8: [[[0.06, 0.53, Rp], [0.06, 1, Rp], [0.94, 1, Rp], [0.94, 0.53, Rp], 'o'], [[0, 0, Rp], [0, 0.53, Rp], [1, 0.53, Rp], [1, 0, Rp], 'o']], 9: [[[0.05, 0.18], [0.05, 0, Rm], [1, 0, Rm], [1, 1, Rm], [0, 1, Rm], [0, 0.44, Rp], [1, 0.44]]],
  '!': [[[0.5, 1], [0.5, 0.34]], PONTO], '-': [[[0.14, 0.48], [0.86, 0.48]]], '.': [PONTO], ':': [PONTO, [[0.5, 0.6], [0.5, 0.63]]], ',': [[[0.56, 0.02], [0.4, -0.12]]], '>': [[[0.1, 0.86], [0.9, 0.5], [0.1, 0.14]]], '<': [[[0.9, 0.86], [0.1, 0.5], [0.9, 0.14]]], '+': [[[0.5, 0.2], [0.5, 0.8]], [[0.04, 0.5], [0.96, 0.5]]], '?': [[[0, 0.76], [0, 1, Rm], [1, 1, Rm], [1, 0.56, Rp], [0.5, 0.5, 0.1], [0.5, 0.32]], PONTO], '/': [[[0, 0], [1, 1]]], '=': [[[0.06, 0.34], [0.94, 0.34]], [[0.06, 0.66], [0.94, 0.66]]], $: [[[1, 0.72], [1, 0.9, Rp], [0, 0.9, Rp], [0, 0.5, Rp], [1, 0.5, Rp], [1, 0.1, Rp], [0, 0.1, Rp], [0, 0.28]], [[0.5, 1.02], [0.5, -0.02]]],
};
const SINAL = { til: [[0.1, 1.24], [0.34, 1.34, 0.06], [0.66, 1.24, 0.06], [0.9, 1.34]], agudo: [[0.42, 1.22], [0.72, 1.38]], circo: [[0.18, 1.22], [0.5, 1.38], [0.82, 1.22]], cedilha: [[0.56, -0.06], [0.56, -0.2], [0.3, -0.26]] };
const ACENTO = { Ã: ['A', 'til'], Õ: ['O', 'til'], Á: ['A', 'agudo'], É: ['E', 'agudo'], Í: ['I', 'agudo'], Ó: ['O', 'agudo'], Ú: ['U', 'agudo'], Â: ['A', 'circo'], Ê: ['E', 'circo'], Ô: ['O', 'circo'], Ç: ['C', 'cedilha'] }, ESTREITA = { I: 0.34, 1: 0.72, '!': 0.34, '.': 0.3, ':': 0.3, ',': 0.34, ' ': 0.62 };
/** Arredonda os cantos marcados de um risco. Medidas já em metros. */
function amaciar(r, W, H) {
  const fecha = r[r.length - 1] === 'o', q = (fecha ? r.slice(0, -1) : r).map(([x, y, c = 0]) => [x * W, y * H, c * W]), n = q.length, l = [];
  for (let i = 0; i < n; i++) { const p = q[i], a = q[(i + n - 1) % n], b = q[(i + 1) % n]; if (!p[2] || (!fecha && (i === 0 || i === n - 1))) { l.push([p[0], p[1]]); continue; } const da = Math.hypot(a[0] - p[0], a[1] - p[1]) || 1, db = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, k = Math.min(p[2], da * 0.5, db * 0.5), A = [mix(p[0], a[0], k / da), mix(p[1], a[1], k / da)], B = [mix(p[0], b[0], k / db), mix(p[1], b[1], k / db)]; for (let j = 0; j <= 4; j++) { const u = j / 4, v = 1 - u, w = 2 * u * v * 0.86, e = u * u + v * v + w; l.push([(v * v * A[0] + w * p[0] + u * u * B[0]) / e, (v * v * A[1] + w * p[1] + u * u * B[1]) / e]); } }
  if (fecha) l.push(l[0], l[1]); return { l, fecha };
}
/** Escreve no molde. x, y = centro da linha de base; alt = altura da letra; falha 0..1 some com pedaços; tremido entorta (pichação); grosso = largura do traço em sétimos da altura */
export function escrever(m, texto, x, y, z, alt, { cor = '#111', falha = 0, tremido = 0, semente = 1, sup = 'liso', brilho = 0, escorre = 0, grosso = 1.18 } = {}) {
  const t = new Trama(), u = alt / 7, s = sorteio('letra', texto, semente), c = rgb(cor), letras = [...texto.toUpperCase()], larg = (ch) => (ESTREITA[ACENTO[ch]?.[0] || ch] ?? 1) * 5 * u; let cx = x - (letras.reduce((n, ch) => n + larg(ch) + u, 0) - u) / 2;
  for (const ch of letras) {
    const ac = ACENTO[ch], base = ac ? ac[0] : ch, G = LETRAS[base], w = larg(ch), dy = s.entre(-1, 1) * tremido * u, inc = s.entre(-1, 1) * tremido * 0.12;
    if (G) for (const [k, r] of (ac ? [...G, SINAL[ac[1]]] : G).entries()) {
      const g = (ac && k === G.length ? grosso * 0.8 : grosso) * u, W = Math.max(0.001, w - g), H = 7 * u - g, { l, fecha } = amaciar(r, W, H), n = l.length, teto = 7 * u, solto = k < G.length && base !== ',' && base !== 'Q'; if (n < 2) continue;
      if (tremido) for (const p of l) { p[0] += s.entre(-1, 1) * tremido * u * 0.12; p[1] += s.entre(-1, 1) * tremido * u * 0.12; } const em = (a, b) => { let X = a + g / 2, Y = b + g / 2; if (solto) Y = lim(Y, 0, teto); return [cx + X + Y * inc, y + dy + Y, z]; };
      const L = [], R = []; for (let i = 0; i < n; i++) { const A = l[i - 1] || (fecha ? l[n - 3] : null), P = l[i], B = l[i + 1] || null; const d1 = A && [P[0] - A[0], P[1] - A[1]], d2 = B && [B[0] - P[0], B[1] - P[1]], un = (d) => { const h = Math.hypot(d[0], d[1]) || 1; return [d[0] / h, d[1] / h]; }, a = d1 ? un(d1) : un(d2), b = d2 ? un(d2) : a; let nx = -(a[1] + b[1]), ny = a[0] + b[0]; const h = Math.hypot(nx, ny) || 1; nx /= h; ny /= h; const k2 = (g / 2) * Math.min(1.7, 1 / Math.max(0.2, nx * -a[1] + ny * a[0])); let px = P[0], py = P[1]; if (!fecha && i === 0) { px -= b[0] * g * 0.5; py -= b[1] * g * 0.5; } if (!fecha && i === n - 1) { px += a[0] * g * 0.5; py += a[1] * g * 0.5; } L.push([px + nx * k2, py + ny * k2]); R.push([px - nx * k2, py - ny * k2]); }
      for (let i = 0; i < n - 1; i++) { const passo = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]), N = falha ? Math.max(1, Math.round(passo / (u * 1.1))) : 1; for (let j = 0; j < N; j++) { if (falha && s.chance(falha * Math.min(1, passo / N / u + 0.25))) continue; const a = j / N, b = (j + 1) / N, q = (O, f) => em(mix(O[i][0], O[i + 1][0], f), mix(O[i][1], O[i + 1][1], f)); t.face([q(R, a), q(R, b), q(L, b), q(L, a)], c, { n: [0, 0, 1] }); } }
      if (escorre && k < G.length) for (const p of l) if (p[1] < H * 0.06 && s.chance(escorre)) { const [X, Y] = em(p[0], p[1]), e = u * 0.2, d = u * s.entre(1, 5); t.face([[X - e, Y - d, z], [X + e, Y - d, z], [X + e, Y, z], [X - e, Y, z]], c, { n: [0, 0, 1] }); }
    }
    cx += w + u;
  }
  return t.por(m, { sup, brilho });
}
/** Casco de barco ao longo de z (proa em +z): por fora tábua ou fibra, por dentro oco. perfil: quanto cada altura abre (0 quilha .. 1 borda) */
export function casco(t, { L = 4, B = 1.6, D = 0.7, proa = 0.25, popa = 0.75, sobe = 0.25, y0 = 0, n = 14, m = 6, cor = () => [0.3, 0.3, 0.3], dentro = () => [0.12, 0.09, 0.06], esp = 0.04, bojo = 0.55 } = {}) {
  const meia = (u) => { const f = u < 0.45 ? mix(popa, 1, suave(0, 0.45, u)) : 1 - (1 - proa * 0.15) * ((u - 0.45) / 0.55) ** 2.3; return (B / 2) * f; }; const borda = (u) => y0 + D + sobe * ((u - 0.4) / 0.6) ** 2 * (u > 0.4 ? 1 : 0.35); const quilha = (u) => y0 + (u > 0.8 ? ((u - 0.8) / 0.2) ** 2 * D * 0.55 : 0); const P = (u, j, e) => { const a = j / m, ab = Math.abs(a), w = Math.max(0.012, meia(u) - e), yb = borda(u), yq = quilha(u) + e; const x = Math.sign(a) * w * Math.min(1, ab ** bojo), y = yq + (yb - yq) * ab ** 1.7; return [x, y, -L / 2 + u * L]; };
  for (const [e, fc, inv] of [[0, cor, 0], [esp, dentro, 1]]) { const de = t.qtd, g = []; for (let i = 0; i <= n; i++) { const l = []; for (let j = -m; j <= m; j++) { const p = P(i / n, j, e); l.push(t.v(p, fc(i / n, j / m, p))); } g.push(l); } for (let i = 0; i < n; i++) for (let j = 0; j < 2 * m; j++) inv ? t.quad(g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]) : t.quad(g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]); t.normais(de); if (!inv) { const de2 = t.qtd; const b = g[0].map((_, j) => t.v(P(0, j - m, 0), fc(0, (j - m) / m, P(0, j - m, 0)))); const c = t.v([0, borda(0), -L / 2], fc(0, 0, [0, borda(0), -L / 2])); for (let j = 0; j < 2 * m; j++) t.tri(c, b[j + 1], b[j]); t.normais(de2); const de3 = t.qtd; const d = g[0].map((_, j) => { const p = P(0.012, j - m, esp); return t.v(p, dentro(0, 0, p)); }), e2 = t.v([0, borda(0), -L / 2 + esp], dentro(0, 0, [0, borda(0), -L / 2])); for (let j = 0; j < 2 * m; j++) t.tri(e2, d[j], d[j + 1]); t.normais(de3); } }
  for (const l of [-1, 1]) for (let i = 0; i < n; i++) { const a = P(i / n, l * m, 0), b = P((i + 1) / n, l * m, 0), c = P((i + 1) / n, l * m, esp), d = P(i / n, l * m, esp); const f = l > 0 ? [a, d, c, b] : [a, b, c, d]; t.face(f, claro(cor(i / n, l, a), 1.1), { n: [0, 1, 0] }); } return { P, meia, borda };
}
/** Contorno arredondado (chapa): retângulo w × h com raio r, centrado em 0 */
export const cantos = (w, h, r, n = 3) => { const p = []; for (const [cx, cy, a0] of [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * PI / 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; };

/** Aperta um pouco na largura o que passa das casas do móvel até 2,2 m de altura (beirado, corda e degrau não entram na parede do vizinho). */
export const encaixar = (fn, [w, d], ate = 2.2) => (v) => {
  const l = fn(v), moldes = Array.isArray(l) ? l.map((p) => p.molde).filter(Boolean) : [l]; let mx = 0, mz = 0; for (const m of moldes) for (let i = 0; i < m.pos.length; i += 3) if (m.pos[i + 1] < ate) { mx = Math.max(mx, Math.abs(m.pos[i])); mz = Math.max(mz, Math.abs(m.pos[i + 2])); }
  const fx = Math.min(1, (w / 2 + 0.03) / mx), fz = Math.min(1, (d / 2 + 0.03) / mz); if (fx === 1 && fz === 1) return l; for (const m of moldes) for (let i = 0; i < m.pos.length; i += 3) { m.pos[i] *= fx; m.pos[i + 2] *= fz; const x = m.nor[i] / fx, y = m.nor[i + 1], z = m.nor[i + 2] / fz, n = Math.hypot(x, y, z) || 1; m.nor[i] = x / n; m.nor[i + 1] = y / n; m.nor[i + 2] = z / n; } return l;
};
