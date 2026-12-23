// Molde: monta qualquer modelo com peças simples e funde tudo numa geometria padrão.
// Geometria padrão: position, normal, color (rgb linear), sup (índice em SUPERFICIES), aux (rugosidade, metal, brilho, exposto à chuva).
import * as T from '/assets/three/three.module.js';
import { RoundedBoxGeometry } from '/assets/three/RoundedBoxGeometry.js';
import { SUP } from './superficies.js';
import { afastarRentes } from './pecas_rente.js';
import * as F from './fino.js';
import { camadaDe } from './estampas.js';
const guardadas = new Map(); const forma = (chave, criar) => { let g = guardadas.get(chave); if (!g) guardadas.set(chave, (g = criar())); return g; };
const RUG = { metal: [0.42, 0.75], metal_enferrujado: [0.85, 0.35], zinco: [0.6, 0.6], vidro: [0.08, 0.1], azulejo: [0.25, 0], ceramica: [0.45, 0], marmore: [0.2, 0], plastico: [0.5, 0], pele: [0.62, 0], carne: [0.3, 0], sangue: [0.18, 0], couro: [0.6, 0], agua: [0.05, 0], borracha: [0.8, 0], madeira: [0.75, 0], osso: [0.6, 0], fungo: [0.35, 0] };
const v = new T.Vector3(), c = new T.Color(), n3 = new T.Matrix3(), mt = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s1 = new T.Vector3();
export class Molde {
  constructor() { this.pos = []; this.nor = []; this.cor = []; this.sup = []; this.aux = []; this.ind = []; this.ini = []; this.pilha = [new T.Matrix4()]; this.padrao = {}; if (F.FINO.liga) { this.separado = true; this.estampas = []; this.claro = []; } }
  /** Tudo dentro de fn fica dentro desta transformação. op: x, y, z, rx, ry, rz, s (número ou [x, y, z]) */
  grupo(op, fn) { this.pilha.push(this.#matriz(op).premultiply(this.pilha.at(-1))); fn(this); this.pilha.pop(); return this; }
  /** Valores padrão das próximas peças: { cor, sup, rug, metal, varia... } */
  com(padrao) { this.padrao = padrao; return this; }
  #matriz({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 }) { const k = Array.isArray(s) ? s : [s, s, s]; return new T.Matrix4().compose(v.set(x, y, z).clone(), q.setFromEuler(e.set(rx, ry, rz)).clone(), s1.set(...k).clone()); }
  /** Qualquer BufferGeometry do three. op: cor ('#hex'), sup (nome), rug, metal, brilho 0..n, exposto (1), varia (0..0.3: varia o tom), base (0..1: escurece embaixo), torcer(v): mexe em cada vértice, liso: true mantém normais,
   * estampa: nome de um desenho de estampas.js (a cor passa a guardar a posição na folha), uv(u, v): encaixe do desenho na peça,
   * vidro: true só sai na foto, transparente de verdade; soMundo: true é o contrário: só sai no mundo, no lugar do vidro que se atravessa com o olho */
  peca(geo, x = 0, y = 0, z = 0, op = {}) {
    const o = { cor: '#888888', sup: 'liso', brilho: 0, exposto: 1, varia: 0.05, base: 0, ...this.padrao, ...op }; if (F.FINO.liga ? o.soMundo : o.vidro) return this; const pad = RUG[o.sup] || [0.88, 0]; const rug = o.rug ?? pad[0], metal = o.metal ?? pad[1]; const sup = SUP[o.sup]; if (sup === undefined) throw new Error(`Superfície desconhecida: ${o.sup}`);
    mt.multiplyMatrices(this.pilha.at(-1), this.#matriz({ ...o, x, y, z })); n3.getNormalMatrix(mt); const espelho = mt.determinant() < 0; let g = geo; if (o.torcer) { g = geo.clone(); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); o.torcer(v); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); }
    const P = g.attributes.position, N = g.attributes.normal, a = this.pos.length / 3; this.ini.push(this.ind.length); g.boundingBox || g.computeBoundingBox(); const y0 = g.boundingBox.min.y, alt = g.boundingBox.max.y - y0 || 1; if (F.FINO.liga) o.varia *= 0.3; const UV = o.estampa ? g.attributes.uv : null; let folha = 0; if (UV) { if (this.estampas) { folha = this.estampas.indexOf(o.estampa); if (folha < 0) folha = this.estampas.push(o.estampa) - 1; } else folha = camadaDe(o.estampa); } const marca = UV ? sup + 100 : sup; if (Array.isArray(o.cor)) c.setRGB(o.cor[0], o.cor[1], o.cor[2]); else c.set(o.cor); // lista: cor já em rgb linear (claro, tinta)
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); const h = (v.y - y0) / alt; const r = Math.sin(v.x * 91.7 + v.y * 47.3 + v.z * 63.1 + a) * 43758.5; const f = (1 + (r - Math.floor(r) - 0.5) * 2 * o.varia) * (1 - o.base * (1 - h)); if (UV) { const q = o.uv ? o.uv(UV.getX(i), UV.getY(i), v) : [UV.getX(i), UV.getY(i)]; this.cor.push(q[0], q[1], folha); } else this.cor.push(c.r * f, c.g * f, c.b * f);
      v.applyMatrix4(mt); this.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); this.nor.push(v.x, v.y, v.z); this.sup.push(marca); this.aux.push(rug, metal, o.brilho, o.exposto);
    }
    const alvo = o.vidro ? this.claro : this.ind, I = g.index, n = I ? I.count : P.count; for (let i = 0; i < n; i += 3) { const p = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2]; if (espelho) [p[1], p[2]] = [p[2], p[1]]; alvo.push(p[0] + a, p[1] + a, p[2] + a); } return this;
  }
  /** Caixa com centro em x, y, z. raio > 0 arredonda as quinas. */
  caixa(w, h, d, x, y, z, op = {}) { const r = op.raio || 0; if (F.FINO.liga) return this.peca(F.caixa(w, h, d, r), x, y, z, op); return this.peca(forma(`b${w},${h},${d},${r}`, () => (r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new T.BoxGeometry(w, h, d))), x, y, z, op); }
  /** Caixa apoiada: y é a base. */
  bloco(w, h, d, x, y, z, op) { return this.caixa(w, h, d, x, y + h / 2, z, op); }
  /** Cilindro ou tronco de cone com centro em x, y, z. */
  tubo(cima, baixo, h, x, y, z, op = {}) { const l = op.lados || 12; if (F.FINO.liga && l > 4 && !op.facetado) return this.peca(F.tubo(cima, baixo, h, l, !!op.aberto), x, y, z, op); return this.peca(forma(`c${cima},${baixo},${h},${l},${op.aberto ? 1 : 0}`, () => new T.CylinderGeometry(cima, baixo, h, l, 1, !!op.aberto)), x, y, z, op); }
  /** Cano entre dois pontos. */
  vara(a, b, r, op = {}) { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const h = d.length(); const eu = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); return this.tubo(op.r2 ?? r, r, h, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { lados: 6, ...op, rx: eu.x, ry: eu.y, rz: eu.z }); }
  bola(r, x, y, z, op = {}) { const l = op.lados || 12; if (F.FINO.liga) return this.peca(F.bola(r, l), x, y, z, op); return this.peca(forma(`s${r},${l}`, () => new T.SphereGeometry(r, l, Math.max(6, l * 0.7) | 0)), x, y, z, op); }
  pilula(r, h, x, y, z, op = {}) { const l = op.lados || 10; if (F.FINO.liga) return this.peca(F.pilula(r, h, l), x, y, z, op); return this.peca(forma(`p${r},${h},${l}`, () => new T.CapsuleGeometry(r, h, 4, l)), x, y, z, op); }
  /** Pedra, folhagem: bola facetada e irregular. */
  pedra(r, x, y, z, op = {}) { const s = op.semente || 1; if (F.FINO.liga) return this.peca(F.caroco(r, op.detalhe ?? 1, s, op.irregular ?? 0.25), x, y, z, op); return this.peca(forma(`i${r},${op.detalhe ?? 1},${s},${op.irregular ?? 0.25}`, () => { const g = new T.IcosahedronGeometry(r, op.detalhe ?? 1); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = Math.sin(v.x * 12.9 + s) * Math.sin(v.y * 7.7 + s * 2) * Math.sin(v.z * 9.3 + s * 3); v.multiplyScalar(1 + n * (op.irregular ?? 0.25)); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }), x, y, z, op); }
  /** Torno: pontos [[raio, altura], ...]. */
  torno(pontos, x, y, z, op = {}) { return this.peca(new T.LatheGeometry([...pontos].reverse().map(([r, h]) => new T.Vector2(r, h)), op.lados || 14), x, y, z, op); }
  /** Chapa recortada: contorno 2D [[x, y], ...] com espessura em z. */
  chapa(pontos, prof, x, y, z, op = {}) { const s = new T.Shape(pontos.map(([a, b]) => new T.Vector2(a, b))); const g = new T.ExtrudeGeometry(s, { depth: prof, bevelEnabled: !!op.chanfro, bevelSize: op.chanfro || 0, bevelThickness: op.chanfro || 0, bevelSegments: F.FINO.liga ? 3 : 1, curveSegments: F.FINO.liga ? 12 : 4 }); g.translate(0, 0, -prof / 2); return this.peca(g, x, y, z, op); }
  get vazio() { return !this.ind.length; }
  /** Geometria pronta. Antes, separa as faces de peças diferentes que caíram no mesmo plano (senão piscam). */
  geometria() { if (this.ini.length > 1 && !this.separado) afastarRentes([this]); const g = new T.BufferGeometry(); g.userData.ini = this.ini; g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.cor, 3)); g.setAttribute('sup', new T.Float32BufferAttribute(this.sup, 1)); g.setAttribute('aux', new T.Float32BufferAttribute(this.aux, 4)); if (this.claro?.length) { g.addGroup(0, this.ind.length, 0); g.addGroup(this.ind.length, this.claro.length, 1); g.userData.claro = true; g.setIndex(this.ind.concat(this.claro)); } else g.setIndex(this.ind); if (this.estampas) g.userData.estampas = this.estampas; g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
export { T };
