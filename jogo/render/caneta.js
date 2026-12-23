// Caneta que desenha malha direto em vetores compactos (terreno, paredes e telhados de um bloco). Tudo em metros a partir do canto do bloco.
import * as T from '/assets/three/three.module.js';
import { SUP } from './superficies.js';
/** Marcas de cada vértice (sup.w). O 1 sempre fica ligado. */
export const PAREDE_CORTA = 2, TROCA_UV = 4, INVERTE_V = 8, CHAO = 16, COM_MANCHA = 32, SOLO = 128;
const c = new T.Color(); const lidas = new Map();
/** '#hex' → [r, g, b] linear, guardado. */
export const lin = (hex) => { let v = lidas.get(hex); if (!v) { c.set(hex); lidas.set(hex, (v = [c.r, c.g, c.b])); } return v; };
export const mescla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const teto = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Superfícies sem desenho regular: o material troca o pedaço da textura aqui e ali para não aparecer repetição. */
const SOLTAS = new Set(['grama', 'terra', 'areia', 'lama', 'asfalto', 'concreto', 'laje', 'reboco', 'folhico', 'pedra', 'brita', 'chapisco', 'mofo', 'entulho', 'palha']);
export class Caneta {
  constructor(verts = 60000) { this.#criar(verts); this.limpar(); }
  #criar(n) { this.max = n; this.pos = new Float32Array(n * 3); this.nor = new Int8Array(n * 4); this.cor = new Uint16Array(n * 4); this.sup = new Uint8Array(n * 4); this.aux = new Uint8Array(n * 4); this.man = new Uint8Array(n * 4); this.ind = new Uint32Array(n * 3 >> 1); }
  #crescer() { const v = this; const a = { pos: this.pos, nor: this.nor, cor: this.cor, sup: this.sup, aux: this.aux, man: this.man, ind: this.ind }; v.#criar(this.max * 2); for (const k in a) v[k].set(a[k]); }
  limpar() { this.n = 0; this.ni = 0; this.usar('reboco', [0.4, 0.4, 0.4]); this.semMancha(); this.tipo = 1; this.solo = 0; this.cima = 0; this.dono = 65535; this.seg(0, 0); this.oy = 0; }
  get vazia() { return !this.ni; }
  /** Superfície e cor linear das próximas faces. */
  usar(sup, cor, rug = 0.9, metal = 0, brilho = 0, exposto = 1) { const s = SUP[sup]; if (s === undefined) throw new Error(`Superfície desconhecida: ${sup}`); this.s = s; this.solta = SOLTAS.has(sup) ? 64 : 0; this.r = cor[0]; this.g = cor[1]; this.b = cor[2]; this.a0 = rug * 255; this.a1 = metal * 255; this.a2 = brilho * 255; this.a3 = exposto * 255; return this; }
  mancha(mofo, queimado, descascado, pichacao) { this.m0 = teto(mofo) * 255; this.m1 = teto(queimado) * 255; this.m2 = teto(descascado) * 255; this.m3 = teto(pichacao) * 255; this.comMancha = COM_MANCHA; return this; }
  semMancha() { this.m0 = this.m1 = this.m2 = this.m3 = 0; this.comMancha = 0; return this; }
  /** Meio do trecho de parede (em metros do bloco): decide o corte inteiro do trecho. */
  seg(x, z) { this.sx = Math.max(0, Math.min(127, Math.round(x * 2))); this.sz = Math.max(0, Math.min(255, Math.round(z * 2))); return this; }
  /** Um vértice. f escurece ou clareia; devolve o índice. */
  v(x, y, z, nx, ny, nz, f = 1) {
    if (this.n >= this.max) this.#crescer(); const i = this.n++, a = i * 3, b = i * 4; const { pos, nor, cor, sup, aux, man } = this;
    pos[a] = x; pos[a + 1] = y; pos[a + 2] = z; nor[b] = nx * 127; nor[b + 1] = ny * 127; nor[b + 2] = nz * 127; f *= 65535; cor[b] = Math.min(65535, this.r * f); cor[b + 1] = Math.min(65535, this.g * f); cor[b + 2] = Math.min(65535, this.b * f); cor[b + 3] = this.dono; /* número do prédio (recorte.js); 65535 = de ninguém */
    sup[b] = this.s; sup[b + 1] = this.sx | this.cima /* 128: some quando a pessoa está debaixo da terra */; sup[b + 2] = this.sz; sup[b + 3] = this.tipo | this.comMancha | this.solta | this.solo; aux[b] = this.a0; aux[b + 1] = this.a1; aux[b + 2] = this.a2; aux[b + 3] = this.a3; man[b] = this.m0; man[b + 1] = this.m1; man[b + 2] = this.m2; man[b + 3] = this.m3; return i;
  }
  tri(a, b, c2) { if (this.ni + 3 > this.ind.length) { const v = new Uint32Array(this.ind.length * 2); v.set(this.ind); this.ind = v; } this.ind[this.ni++] = a; this.ind[this.ni++] = b; this.ind[this.ni++] = c2; }
  /** Triângulo virado para o lado da normal. */
  triN(a, b, c2, nx, ny, nz) { const p = this.pos, A = a * 3, B = b * 3, C = c2 * 3; const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2]; if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz < 0) this.tri(a, c2, b); else this.tri(a, b, c2); }
  /** Liga quatro vértices já postos, virando para o lado da normal. */
  ligar(a, b, c2, d, nx, ny, nz) {
    const p = this.pos, A = a * 3, B = b * 3, C = c2 * 3; const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
    if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz < 0) { this.tri(a, c2, b); this.tri(a, d, c2); } else { this.tri(a, b, c2); this.tri(a, c2, d); }
  }
  /** Face de quatro pontos [x, y, z] com sombra por canto. */
  face(p0, p1, p2, p3, n, f0 = 1, f1 = f0, f2 = f0, f3 = f0) { const a = this.v(p0[0], p0[1], p0[2], n[0], n[1], n[2], f0); this.v(p1[0], p1[1], p1[2], n[0], n[1], n[2], f1); this.v(p2[0], p2[1], p2[2], n[0], n[1], n[2], f2); this.v(p3[0], p3[1], p3[2], n[0], n[1], n[2], f3); this.ligar(a, a + 1, a + 2, a + 3, n[0], n[1], n[2]); }
  /** Caixa alinhada aos eixos. faces: texto com as que aparecem (padrão: todas menos a de baixo): c cima, b baixo, n, l, s, o. */
  caixa(x0, y0, z0, x1, y1, z1, faces = 'cnlso', f = 1, pe = 1) {
    for (const q of faces) {
      if (q === 'c') this.face([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], f); else if (q === 'b') this.face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], f * pe);
      else if (q === 'n') this.face([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], f * pe, f * pe, f, f); else if (q === 's') this.face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], f * pe, f * pe, f, f);
      else if (q === 'o') this.face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], f * pe, f * pe, f, f); else if (q === 'l') this.face([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], f * pe, f * pe, f, f);
    }
  }
  /** Vara de 4 lados entre dois pontos quaisquer. */
  vara(a, b, r, f = 1) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let ux = Math.abs(dy) > 0.9 ? 1 : 0, uy = Math.abs(dy) > 0.9 ? 0 : 1, uz = 0; const k = ux * dx + uy * dy; ux -= k * dx; uy -= k * dy; uz -= k * dz; const m = Math.hypot(ux, uy, uz); ux /= m; uy /= m; uz /= m; const wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux;
    for (let q = 0; q < 4; q++) { const t = (q * Math.PI) / 2 + Math.PI / 4, t2 = t + Math.PI / 2; const c1 = Math.cos(t) * r, s1 = Math.sin(t) * r, c2 = Math.cos(t2) * r, s2 = Math.sin(t2) * r; const o1 = [ux * c1 + wx * s1, uy * c1 + wy * s1, uz * c1 + wz * s1], o2 = [ux * c2 + wx * s2, uy * c2 + wy * s2, uz * c2 + wz * s2]; const n = [o1[0] + o2[0], o1[1] + o2[1], o1[2] + o2[2]]; const e = Math.hypot(...n) || 1; n[0] /= e; n[1] /= e; n[2] /= e; this.face([a[0] + o1[0], a[1] + o1[1], a[2] + o1[2]], [a[0] + o2[0], a[1] + o2[1], a[2] + o2[2]], [b[0] + o2[0], b[1] + o2[1], b[2] + o2[2]], [b[0] + o1[0], b[1] + o1[1], b[2] + o1[2]], n, f); }
  }
  /** Copia o que foi desenhado para uma geometria do three. */
  geometria() {
    const n = this.n, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.pos.slice(0, n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(this.nor.slice(0, n * 4), 4, true)); g.setAttribute('color', new T.BufferAttribute(this.cor.slice(0, n * 4), 4, true)); g.setAttribute('sup', new T.BufferAttribute(this.sup.slice(0, n * 4), 4)); g.setAttribute('aux', new T.BufferAttribute(this.aux.slice(0, n * 4), 4, true)); g.setAttribute('mancha', new T.BufferAttribute(this.man.slice(0, n * 4), 4, true));
    g.setIndex(new T.BufferAttribute(n < 65536 ? Uint16Array.from(this.ind.subarray(0, this.ni)) : this.ind.slice(0, this.ni), 1)); let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < n * 3; i += 3) { const x = this.pos[i], y = this.pos[i + 1], z = this.pos[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    g.boundingBox = new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1)); g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere()); return g;
  }
}
