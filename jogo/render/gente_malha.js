// Construtor de malha dos bonecos: a geometria padrão do jogo mais o que o esqueleto precisa.
// osso (osso a, osso b, peso de b, membro) e pinta (t no membro, qual cor, camada, livre).
import * as T from '/assets/three/three.module.js';
import { SUP } from './superficies.js';
/** Cor que cada vértice recebe do dono: 0 a própria, 1 pele, 2 cor A da peça, 3 cor B da peça, 4 cabelo. */
export const COR = { propria: 0, pele: 1, a: 2, b: 3, cabelo: 4 };
/** Camada: diz ao material como pintar. */
export const CAMADA = { pele: 0, pano: 1, cabelo: 2, olho: 3, carne: 4, duro: 5, gota: 6, coto: 7, pelo: 8 };
const RUG = { pele: [0.6, 0], pano: [0.92, 0], malha: [0.95, 0], jeans: [0.9, 0], couro: [0.5, 0], cabelo: [0.55, 0], carne: [0.28, 0], osso: [0.55, 0], sangue: [0.2, 0], plastico: [0.42, 0], borracha: [0.75, 0], metal: [0.4, 0.75], vidro: [0.08, 0.1], fungo: [0.3, 0], liso: [0.8, 0], palha: [0.9, 0], lona: [0.7, 0], tela_malha: [0.8, 0], madeira: [0.75, 0] };
const c = new T.Color();
export const linear = (hex) => { c.set(hex); return [c.r, c.g, c.b]; };
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Ruído suave 3D, 0 a 1. */
export function ruido(x, y, z) { const a = Math.floor(x), b = Math.floor(y), d = Math.floor(z); let u = x - a, v = y - b, w = z - d; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); const l = (p, q, t) => p + (q - p) * t; return l(l(l(h3(a, b, d), h3(a + 1, b, d), u), l(h3(a, b + 1, d), h3(a + 1, b + 1, d), u), v), l(l(h3(a, b, d + 1), h3(a + 1, b, d + 1), u), l(h3(a, b + 1, d + 1), h3(a + 1, b + 1, d + 1), u), v), w); }
export const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const sino = (v, centro, larg) => { const d = (v - centro) / larg; return Math.exp(-d * d); };
/** Interpola chaves [[pos, a, b, ...], ...] com curva suave. Devolve a lista de valores. */
export function curva(chaves) { const n = chaves.length, m = chaves[0].length - 1; const r = new Array(m); return (p) => { let i = 0; while (i < n - 2 && p > chaves[i + 1][0]) i++; const k0 = chaves[Math.max(0, i - 1)], k1 = chaves[i], k2 = chaves[i + 1], k3 = chaves[Math.min(n - 1, i + 2)]; const h = k2[0] - k1[0]; const t = Math.min(1, Math.max(0, (p - k1[0]) / h)), t2 = t * t, t3 = t2 * t; for (let j = 1; j <= m; j++) { const m1 = i > 0 ? (k2[j] - k0[j]) / (k2[0] - k0[0]) * h : k2[j] - k1[j], m2 = i < n - 2 ? (k3[j] - k1[j]) / (k3[0] - k1[0]) * h : k2[j] - k1[j]; r[j - 1] = (2 * t3 - 3 * t2 + 1) * k1[j] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * k2[j] + (t3 - t2) * m2; } return r; }; }
export class Malha {
  constructor() { this.pos = []; this.cor = []; this.sup = []; this.aux = []; this.osso = []; this.pinta = []; this.ind = []; this.nor = []; this.lisos = []; this.puxa = []; }
  get n() { return this.pos.length / 3; }
  /** Superfície por parâmetros. ponto(u, v, s) preenche s: x, y, z e, se quiser, a, b, w (ossos e peso), t, m (membro), k (multiplica a cor), cor, some (true = não fecha face).
      op: us, vs (listas de parâmetros) ou nu, nv; fecha (u dá a volta); qual, camada, sup, rug, metal, brilho, exposto, cor, a, b, w, m, t; vira: inverte; fora: [x, y, z] ou função que diz o centro para orientar. */
  grade(ponto, op = {}) {
    const us = op.us || Array.from({ length: op.nu + (op.fecha ? 0 : 1) }, (_, i) => i / op.nu), vs = op.vs || Array.from({ length: op.nv + 1 }, (_, i) => i / op.nv); const nu = us.length, nv = vs.length, a0 = this.n, i0 = this.ind.length; const base = op.cor ? (typeof op.cor === 'string' ? linear(op.cor) : op.cor) : [1, 1, 1]; const pad = RUG[op.sup || 'liso'] || [0.85, 0]; const sup = SUP[op.sup || 'liso']; if (sup === undefined) throw new Error(`Superfície desconhecida: ${op.sup}`); const some = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const s = { x: 0, y: 0, z: 0, a: op.a ?? 0, b: op.b ?? op.a ?? 0, w: op.w ?? 0, t: op.t ?? 0, m: op.m ?? 0, k: 1, cor: base, some: false, qual: op.qual ?? 0 }; ponto(us[i], vs[j], s, i, j); some.push(s.some); if (s.n && !op.vira) this.puxa[this.n] = s.n; /* [x, y, z, quanto]: normal da superfície que junta duas partes */
      this.pos.push(s.x, s.y, s.z); this.cor.push(s.cor[0] * s.k, s.cor[1] * s.k, s.cor[2] * s.k); this.sup.push(sup); this.aux.push(s.rug ?? op.rug ?? pad[0], op.metal ?? pad[1], s.brilho ?? op.brilho ?? 0, op.exposto ?? 1); this.osso.push(s.a, s.b, s.w, s.m); this.pinta.push(s.t, s.qual, s.camada ?? op.camada ?? 0, s.livre ?? op.livre ?? 0);
    }
    const lu = op.fecha ? nu : nu - 1; for (let j = 0; j < nv - 1; j++) for (let i = 0; i < lu; i++) { const i2 = (i + 1) % nu, p = j * nu + i, q = j * nu + i2, r = p + nu, t = q + nu; if (some[p] && some[q] && some[r] && some[t]) continue; if ((i + j) % 2) this.ind.push(a0 + p, a0 + q, a0 + t, a0 + p, a0 + t, a0 + r); else this.ind.push(a0 + p, a0 + q, a0 + r, a0 + q, a0 + t, a0 + r); }
    this.#orientar(a0, i0, op); return this;
  }
  #orientar(a0, i0, op) {
    const P = this.pos, I = this.ind; if (!op.solto) for (let i = i0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, d = I[i + 2] * 3; if (igual(P, a, b) || igual(P, b, d) || igual(P, a, d)) { I.splice(i, 3); i -= 3; } }
    let soma = 0; const cx = [0, 0, 0], n = this.n - a0; if (Array.isArray(op.fora)) { cx[0] = op.fora[0]; cx[1] = op.fora[1]; cx[2] = op.fora[2]; } else { for (let i = a0; i < this.n; i++) for (let q = 0; q < 3; q++) cx[q] += P[i * 3 + q] / n; }
    for (let i = i0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, d = I[i + 2] * 3; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2]; const c2 = typeof op.fora === 'function' ? op.fora([P[a], P[a + 1], P[a + 2]]) : cx; soma += (uy * vz - uz * vy) * (P[a] - c2[0]) + (uz * vx - ux * vz) * (P[a + 1] - c2[1]) + (ux * vy - uy * vx) * (P[a + 2] - c2[2]); }
    if (op.foraTubo ? !op.vira : soma < 0 !== !!op.vira) for (let i = i0; i < I.length; i += 3) { const x = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = x; }
  }
  /** Tubo por uma linha de pontos [[x, y, z, raio], ...]. op.fator: achata; op.pontas: fecha. */
  tubo(linha, op = {}) {
    const n = linha.length, lados = op.lados || 6; const e = [], v = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]], nz = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let ref = op.ref || [0.13, 0.21, 0.97]; for (let i = 0; i < n; i++) { const d = nz(v(linha[Math.max(0, i - 1)], linha[Math.min(n - 1, i + 1)])); let l1 = nz(x(d, ref)); const l2 = nz(x(l1, d)); ref = l2; e.push([l1, l2]); }
    const vs = []; if (op.pontas !== false) vs.push(-1); for (let i = 0; i < n; i++) vs.push(i); if (op.pontas !== false) vs.push(n); const us = Array.from({ length: lados }, (_, i) => i / lados);
    return this.grade((u, j, s, ui) => { const k = Math.min(n - 1, Math.max(0, j)); const p = linha[k], [l1, l2] = e[k], r = j < 0 || j >= n ? 0 : p[3], a = u * Math.PI * 2 + (op.giro || 0); const f = op.fator || 1; const nu = op.enruga ? 1 + (ruido(p[0] * op.enruga + ui, p[1] * op.enruga, p[2] * op.enruga + k * 1.7) - 0.5) * 0.7 : 1; s.x = p[0] + (l1[0] * Math.cos(a) + l2[0] * Math.sin(a) * f) * r * nu; s.y = p[1] + (l1[1] * Math.cos(a) + l2[1] * Math.sin(a) * f) * r * nu; s.z = p[2] + (l1[2] * Math.cos(a) + l2[2] * Math.sin(a) * f) * r * nu; if (op.ponto) op.ponto(s, k / (n - 1), u); }, { ...op, us, vs, fecha: true, fora: undefined, foraTubo: 1 });
  }
  /** Bola achatada. r: [rx, ry, rz]. */
  bola(cx, cy, cz, r, op = {}) { const R = Array.isArray(r) ? r : [r, r, r]; return this.grade((u, v, s) => { const a = u * Math.PI * 2, b = v * Math.PI; let k = 1; if (op.irregular) k += (ruido(Math.sin(a) * Math.sin(b) * 2.2 + (op.semente || 0) * 7.3, Math.cos(b) * 2.2, Math.cos(a) * Math.sin(b) * 2.2) - 0.5) * 2 * op.irregular; s.x = cx + Math.sin(a) * Math.sin(b) * R[0] * k; s.y = cy + Math.cos(b) * R[1] * k; s.z = cz + Math.cos(a) * Math.sin(b) * R[2] * k; if (op.ponto) op.ponto(s, u, v); }, { nu: op.lados || 8, nv: op.fatias || 5, fecha: true, ...op, fora: [cx, cy, cz] }); }
  /** Junta o que foi feito com Molde (peças duras: capacete, mochila...). op: mesmos nomes da grade; tinge(cor) devolve qual cor usar. */
  molde(m, op = {}) { const a = this.n; for (let i = 0; i < m.pos.length / 3; i++) { this.pos.push(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]); this.nor[a + i] = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]]; const cr = [m.cor[i * 3], m.cor[i * 3 + 1], m.cor[i * 3 + 2]]; this.cor.push(...cr); this.sup.push(m.sup[i]); this.aux.push(m.aux[i * 4], m.aux[i * 4 + 1], m.aux[i * 4 + 2], m.aux[i * 4 + 3]); const s = { a: op.a ?? 0, b: op.b ?? op.a ?? 0, w: op.w ?? 0, t: op.t ?? 0, m: op.m ?? 0, x: m.pos[i * 3], y: m.pos[i * 3 + 1], z: m.pos[i * 3 + 2] }; op.ponto?.(s); this.osso.push(s.a, s.b, s.w, s.m); this.pinta.push(s.t, op.qual ?? 0, op.camada ?? 5, 0); } for (const i of m.ind) this.ind.push(i + a); return this; }
  geometria() {
    const n = this.n, N = new Float32Array(n * 3), P = this.pos, I = this.ind; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, d = I[i + 2] * 3; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, d]) { N[q] += nx; N[q + 1] += ny; N[q + 2] += nz; } }
    // vértices no mesmo lugar (polos, emendas) dividem a normal
    const iguais = new Map(); for (let i = 0; i < n; i++) { if (this.nor[i]) { N.set(this.nor[i], i * 3); continue; } const ch = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; const l = iguais.get(ch); if (l) l.push(i); else iguais.set(ch, [i]); } for (const l of iguais.values()) if (l.length > 1) { let x = 0, y = 0, z = 0; for (const i of l) { x += N[i * 3]; y += N[i * 3 + 1]; z += N[i * 3 + 2]; } for (const i of l) { N[i * 3] = x; N[i * 3 + 1] = y; N[i * 3 + 2] = z; } }
    for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; if (l === 1 && !N[i * 3] && !N[i * 3 + 1] && !N[i * 3 + 2]) N[i * 3 + 1] = 1; const p = this.puxa[i]; if (p) { let m = 0; for (let q = 0; q < 3; q++) { N[i * 3 + q] += (p[q] - N[i * 3 + q]) * p[3]; m += N[i * 3 + q] ** 2; } m = Math.sqrt(m) || 1; for (let q = 0; q < 3; q++) N[i * 3 + q] /= m; } }
    const g = new T.BufferGeometry(); const p = (nome, l, t) => g.setAttribute(nome, new T.Float32BufferAttribute(l, t)); p('position', P, 3); p('normal', N, 3); p('color', this.cor, 3); p('sup', this.sup, 1); p('aux', this.aux, 4); p('osso', this.osso, 4); p('pinta', this.pinta, 4); g.setIndex(I); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
const igual = (P, a, b) => Math.abs(P[a] - P[b]) + Math.abs(P[a + 1] - P[b + 1]) + Math.abs(P[a + 2] - P[b + 2]) < 1e-7;
export { T };
