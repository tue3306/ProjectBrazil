// Ferramentas do arsenal: aço de quina gasta, coronha com veio, lâmina com fio de verdade, fita e cordão enrolados, cano com furo, parafuso e sangue pintado.
// Regra da mão: +y é a ponta, +z é o fio ou o lado do gatilho, a origem fica onde a mão fecha. A foto mostra o lado -x, que é o direito da arma: janela de ejeção e ferrolho ficam lá.
import { T } from '../pecas.js';
import { C, tom } from './casa_pecas.js';
import { FINO } from '../fino.js';
import { estampa } from '../estampas.js';
import { escura, clara } from '../grafica.js';
import { suave, geoCabo, veio, oxido, riscos, cabeca } from './itens_oficina_pecas.js';
export const PI = Math.PI;
export { FINO, estampa, C, tom, escura, clara, oxido, riscos, veio, T };

// ---------- matéria ----------
/** No mundo o metal não tem o que espelhar: fica meio fosco. Na foto espelha a luz do estúdio. */
const metal = (foto) => (FINO.liga ? foto : 0.28);
const LISTA = {
  azul: { cor: '#393b3f', w: 160, h: 160, rug: 0.32, metal: 0.38, quina: '#39414c', gastoCor: '#b9c2c7', gasto: 0.85, faz: (g) => acoAzul(g, '#4d5869') },
  preto: { cor: '#313335', w: 160, h: 160, rug: 0.44, metal: 0.25, quina: '#303337', gastoCor: '#a6adaf', gasto: 0.8, faz: (g) => acoAzul(g, '#41454b', 0.8) },
  cinza: { cor: '#7d8385', w: 160, h: 160, rug: 0.32, metal: 0.62, quina: '#9da3a5', gastoCor: '#f0f3f2', gasto: 0.8, faz: (g) => acoAzul(g, '#8f9698', 1.2) },
  ferro: { cor: '#5b5552', w: 160, h: 160, rug: 0.5, metal: 0.42, quina: '#77706b', gastoCor: '#c9cbc8', gasto: 0.8, faz: (g) => { acoAzul(g, '#6a6461', 1.1); for (let i = 0; i < 9; i++) oxido(g, g.s() * 160, g.s() * 160, g.entre(6, 20), 0.55); } },
  ferrugem: { cor: '#6b432c', w: 160, h: 160, rug: 0.86, metal: 0.25, quina: '#8a5a3a', gastoCor: '#c08a5c', gasto: 0.6, faz: (g) => { g.fundo('#5b4032'); for (let i = 0; i < 26; i++) oxido(g, g.s() * 160, g.s() * 160, g.entre(8, 26), 0.6); for (let i = 0; i < 30; i++) nuvem(g, g.s() * 160, g.s() * 160, g.entre(8, 30), i % 2 ? '44,34,30' : '116,104,98', 0.34); for (let i = 0; i < 260; i++) { g.c.globalAlpha = g.entre(0.15, 0.6); g.roda(g.s() * 160, g.s() * 160, g.entre(0.3, 1.5), i % 3 ? '#2f170c' : '#b97a4a'); } g.c.globalAlpha = 1; } },
  polimero: { cor: '#26282b', w: 60, h: 60, rug: 0.6, metal: 0, quina: '#3c3f43', gastoCor: '#85898a', gasto: 0.5, sup: 'liso', faz: (g) => { g.fundo('#2b2e31'); for (let i = 0; i < 2600; i++) { g.c.globalAlpha = g.entre(0.1, 0.4); g.roda(g.s() * 60, g.s() * 60, g.entre(0.12, 0.32), i % 2 ? '#101113' : '#53575b'); } g.c.globalAlpha = 1; riscos(g, 0, 0, 60, 60, 9, '#a3a8aa', 0.12, 0.35); } },
  verde: { cor: '#4c5238', w: 60, h: 60, rug: 0.62, metal: 0, quina: '#69704e', gastoCor: '#a9ab85', gasto: 0.55, faz: (g) => { g.fundo('#555c3e'); for (let i = 0; i < 2400; i++) { g.c.globalAlpha = g.entre(0.08, 0.32); g.roda(g.s() * 60, g.s() * 60, g.entre(0.12, 0.34), i % 2 ? '#2c301e' : '#848c62'); } g.c.globalAlpha = 1; riscos(g, 0, 0, 60, 60, 12, '#c3c6a0', 0.14, 0.4); } },
  borracha: { cor: '#1f2022', w: 60, h: 60, rug: 0.78, metal: 0, quina: '#2f3133', gastoCor: '#5d5f60', gasto: 0.4, faz: (g) => { g.fundo('#232427'); for (let i = 0; i < 1500; i++) { g.c.globalAlpha = 0.3; g.roda(g.s() * 60, g.s() * 60, g.entre(0.1, 0.3), i % 2 ? '#0d0e0f' : '#3c3e40'); } g.c.globalAlpha = 1; } },
  nogueira: { cor: '#6a3f22', w: 130, h: 330, rug: 0.32, metal: 0, quina: '#8a5a34', gastoCor: '#c99a62', gasto: 0.7, faz: (g) => coronha(g, '#744526') },
  jatoba: { cor: '#7a3f22', w: 130, h: 330, rug: 0.3, metal: 0, quina: '#97582f', gastoCor: '#d19f68', gasto: 0.7, faz: (g) => coronha(g, '#7f4025') },
  peroba: { cor: '#8a5a30', w: 130, h: 330, rug: 0.34, metal: 0, quina: '#a87442', gastoCor: '#d8b07a', gasto: 0.7, faz: (g) => coronha(g, '#8f6036') },
  cabo: { cor: '#a07a48', w: 110, h: 420, rug: 0.55, metal: 0, quina: '#b8925c', gastoCor: '#e0c290', gasto: 0.6, faz: (g) => hastil(g, '#c39a62') },
  cabo_velho: { cor: '#7f6444', w: 110, h: 420, rug: 0.68, metal: 0, quina: '#97795a', gastoCor: '#c0a67e', gasto: 0.6, faz: (g) => hastil(g, '#967650', 1) },
  casca: { cor: '#6a4e34', w: 90, h: 240, rug: 0.85, metal: 0, quina: '#7d6144', gastoCor: '#b2946a', gasto: 0.5, faz: (g) => { g.fundo('#6f5236'); for (let i = 0; i < 520; i++) { const x = g.s() * 90, y = g.s() * 240, l = g.entre(4, 26); g.forma(`M${x} ${y} q${g.entre(-1.4, 1.4)} ${l / 2} ${g.entre(-1, 1)} ${l}`, i % 3 ? '#3b2716' : '#9b7a52', { linha: g.entre(0.3, 1.5), alfa: g.entre(0.3, 0.8) }); } } },
  latao: { cor: '#b98c36', w: 60, h: 60, rug: 0.26, metal: 0.62, quina: '#d9ad55', gastoCor: '#ffe9ab', gasto: 0.6, faz: (g) => { g.fundo('#d6a94c'); for (let i = 0; i < 14; i++) nuvem(g, g.s() * 60, g.s() * 60, g.entre(6, 18), i % 2 ? '96,58,20' : '255,226,150', 0.2); riscos(g, 0, 0, 60, 60, 24, '#fff0c0', 0.1, 0.4); } },
};
for (const [k, d] of Object.entries(LISTA)) if (d.faz) estampa(`ars:${k}`, d.w, d.h, d.faz);
/** Matéria pelo nome: M('azul'), M('nogueira', { rug: 0.5 }). Traz sempre o desenho impresso (a folha do mundo cresce sozinha). */
export function M(nome, op = {}) {
  const d = LISTA[nome]; if (!d) throw new Error(`Matéria desconhecida: ${nome}`); const b = { sup: d.sup || 'liso', rug: d.rug, metal: d.metal ? metal(d.metal) : 0, varia: 0.03, lado: d.h / 1000, larg: d.w / 1000, quina: d.quina, gastoCor: d.gastoCor, gasto: d.gasto };
  return op.cor || op.estampa ? { ...b, ...op, ...(op.estampa ? { cor: '#ffffff' } : { quina: op.quina || op.cor }) } : { ...b, cor: '#ffffff', estampa: `ars:${nome}`, ...op };
}
/** Cor simples com jeito de metal. */
export const met = (cor, rug = 0.32, foto = 0.5) => ({ cor, sup: 'liso', rug, metal: metal(foto), varia: 0.03 });
export const plast = (cor, rug = 0.45) => ({ cor, sup: 'liso', rug, metal: 0, varia: 0.03 });
export const ESCURO = { cor: '#0a0a0b', sup: 'liso', rug: 0.9, metal: 0, varia: 0 };

// ---------- o que se pinta ----------
export function nuvem(g, x, y, r, rgb, a) { const k = g.c.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(${rgb},${a})`); k.addColorStop(1, `rgba(${rgb},0)`); g.c.fillStyle = k; g.c.fillRect(x - r, y - r, r * 2, r * 2); }
/** Aço oxidado de arma: azul que vira castanho onde o óleo secou, risco fino de coldre e ponto de ferrugem. */
export function acoAzul(g, cor, forte = 1) {
  const { w, h } = g, m = Math.min(w, h); g.fundo(cor); for (let i = 0; i < 26; i++) nuvem(g, g.s() * w, g.s() * h, m * g.entre(0.1, 0.42), ['96,120,152', '70,52,40', '20,22,28', '150,160,170'][i % 4], 0.2 * forte);
  const { c } = g; for (let i = 0; i < 150; i++) { c.globalAlpha = g.entre(0.04, 0.16) * forte; c.fillStyle = i % 2 ? '#ffffff' : '#000000'; c.fillRect(g.s() * w, 0, m * 0.0022, h); } c.globalAlpha = 1; riscos(g, 0, 0, w, h, 34, '#dfe6ea', m * 0.0018, 0.42 * forte); for (let i = 0; i < 12; i++) { c.globalAlpha = g.entre(0.3, 0.8); g.roda(g.s() * w, g.s() * h, m * g.entre(0.002, 0.008), i % 2 ? '#7a4324' : '#3f2414'); } c.globalAlpha = 1;
}
/** Veio fino e quase reto, com listra larga escura: madeira de lei serrada ao comprido (corre em pé). */
export function fibra(g, cor, { ondas = 1, forte = 1, n = 210 } = {}) {
  const { w, h, c } = g; g.fundo(cor); const f = g.s() * 6; const linha = (x, alto, y0) => { c.beginPath(); for (let k = 0; k <= 24; k++) { const y = y0 + (k / 24) * alto; c.lineTo(x + (Math.sin((y / h) * 5 + f) * 0.045 + Math.sin((y / h) * 11 + f * 2 + x / w * 3) * 0.014) * w * ondas, y); } c.stroke(); };
  for (let i = 0; i < 16; i++) { c.strokeStyle = i % 3 ? escura(cor, 0.5) : clara(cor, 0.22); c.globalAlpha = g.entre(0.1, 0.3) * forte; c.lineWidth = w * g.entre(0.02, 0.09); linha(g.s() * w, h, 0); }
  for (let i = 0; i < n; i++) { c.strokeStyle = i % 4 ? escura(cor, g.entre(0.4, 0.75)) : clara(cor, 0.34); c.globalAlpha = g.entre(0.12, 0.5) * forte; c.lineWidth = w * g.entre(0.0015, 0.006); linha(g.s() * w, h * g.entre(0.2, 0.9), g.s() * h - h * 0.2); }
  for (let i = 0; i < 420; i++) { c.globalAlpha = g.entre(0.2, 0.6) * forte; c.fillStyle = escura(cor, 0.7); c.fillRect(g.s() * w, g.s() * h, w * 0.003, h * g.entre(0.004, 0.018)); } c.globalAlpha = 1;
}
/** Madeira de coronha: veio fundo, verniz escuro que se gastou onde a mão e o ombro pegam. */
export function coronha(g, cor) {
  const { w, h } = g; fibra(g, cor); for (let i = 0; i < 12; i++) nuvem(g, g.s() * w, g.s() * h, w * g.entre(0.2, 0.6), i % 3 ? '38,16,6' : '255,196,120', i % 3 ? 0.24 : 0.16);
  riscos(g, 0, 0, w, h, 16, '#f0cf9c', 0.35, 0.5); riscos(g, 0, 0, w, h, 12, '#1f0e05', 0.5, 0.6); for (let i = 0; i < 7; i++) { const x = g.s() * w, y = g.s() * h; g.roda(x, y, g.entre(0.6, 1.8), '#2a1408', g.entre(0.5, 1.2)); g.roda(x + 0.3, y + 0.5, 0.5, '#e0b47c'); }
}
/** Cabo de ferramenta: madeira clara, encardida pela mão. */
export function hastil(g, cor, velho = 0) {
  const { w, h } = g; veio(g, 0, 0, w, h, cor, { nos: velho ? 2 : 1, n: 44, empe: true, forte: 0.8 + velho * 0.5 }); for (let i = 0; i < 16; i++) nuvem(g, g.s() * w, g.s() * h, w * g.entre(0.2, 0.7), i % 4 ? '58,34,16' : '255,232,190', i % 4 ? 0.22 : 0.2);
  for (let i = 0; i < 5 + velho * 9; i++) { const x = g.s() * w, y = g.s() * h, l = g.entre(20, 90); g.forma(`M${x} ${y} q${g.entre(-1, 1)} ${l / 2} ${g.entre(-0.8, 0.8)} ${l}`, '#2c1809', { linha: g.entre(0.3, 0.9), alfa: 0.75 }); } riscos(g, 0, 0, w, h, 10, '#fff0cc', 0.4, 0.4);
}
/** Sangue seco pintado: poça de beira escura, respingo para um lado e escorrido. larga: estica em x. */
export function sangue(g, x, y, r, { gotas = 22, larga = 1, dir = 0, escorre = 0, filme = 0.5 } = {}) {
  const { c } = g, f = g.s() * 9; const borrao = (R, cor) => { c.fillStyle = cor; c.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * PI * 2, q = R * (1 + Math.sin(a * 3 + f) * 0.16 + Math.sin(a * 5 + f * 2) * 0.13 + Math.sin(a * 11 + f) * 0.07); c.lineTo(x + Math.cos(a) * q * larga, y + Math.sin(a) * q); } c.fill(); };
  c.save(); borrao(r * 1.12, `rgba(122,20,12,${filme})`); borrao(r * 0.95, 'rgba(92,10,6,.82)'); borrao(r * 0.7, 'rgba(58,6,4,.85)');
  for (let i = 0; i < gotas; i++) { const a = dir + (g.s() - 0.5) * (i % 3 ? 1.5 : 6.2), d = r * g.entre(0.9, 2.6), q = r * g.s() ** 2.4 * 0.24 + r * 0.02; c.fillStyle = i % 2 ? 'rgba(82,8,5,.92)' : 'rgba(118,16,10,.85)'; c.beginPath(); c.ellipse(x + Math.cos(a) * d * larga, y + Math.sin(a) * d, q * 1.7, q, a, 0, 7); c.fill(); }
  for (let i = 0; i < escorre; i++) { const px = x + g.entre(-0.7, 0.7) * r * larga, l = r * g.entre(1, 2.8), e = r * g.entre(0.06, 0.13); c.fillStyle = 'rgba(78,8,5,.92)'; c.beginPath(); c.roundRect(px - e, y, e * 2, l, e); c.fill(); g.roda(px, y + l - e, e * 1.35, '#5a0805', e * 1.8); } c.restore();
}
/** Chapa de aço de lâmina deitada: x corre do cabo para a ponta, y do lombo (0) para o fio (h). */
export function acoLamina(g, cor = '#a3a9ab', { forte = 1, velha = 0.4 } = {}) {
  const { w, h, c } = g; g.fundo([clara(cor, 0.12), cor, escura(cor, 0.12)]); for (let i = 0; i < 90; i++) { c.globalAlpha = g.entre(0.05, 0.2) * forte; c.fillStyle = i % 2 ? '#ffffff' : '#1b1e20'; c.fillRect(g.s() * w * 0.4, g.s() * h, w * g.entre(0.3, 1), h * g.entre(0.002, 0.01)); } c.globalAlpha = 1;
  for (let i = 0; i < 14; i++) { const r = h * g.entre(0.3, 1.1), x = g.s() * w, y = g.s() * h, k = c.createRadialGradient(0, 0, 0, 0, 0, 1), cr = ['60,66,80', '90,62,40', '30,28,26'][i % 3]; k.addColorStop(0, `rgba(${cr},${0.3 * velha + 0.05})`); k.addColorStop(1, `rgba(${cr},0)`); c.save(); c.translate(x, y); c.scale(r * 2.6, r); c.fillStyle = k; c.fillRect(-1, -1, 2, 2); c.restore(); }
  for (let i = 0; i < 26 * forte; i++) { const x = g.s() * w, y = g.s() * h, l = g.entre(0.1, 0.5) * h; g.forma(`M${x} ${y} l${l * g.entre(0.4, 2)} ${l * g.entre(-0.8, 0.8)}`, i % 3 ? '#e9eeee' : '#2c2f31', { linha: h * g.entre(0.003, 0.01), alfa: g.entre(0.25, 0.7) }); }
}

// ---------- curva ----------
/** Passa pelos pontos (listas de números); ponto terminado em 'q' é quina: a curva não alisa ali. */
export function passa(P, n) { const limpo = P.map((p) => p.filter((v) => typeof v === 'number')); if (n < 2) return limpo; const o = []; let i0 = 0; for (let i = 1; i < P.length; i++) { if (i < P.length - 1 && P[i].at(-1) !== 'q') continue; const L = limpo.slice(i0, i + 1), k = L.length; if (k === 2) { for (let j = 0; j < n; j++) o.push(L[0].map((v, e) => v + ((L[1][e] ?? v) - v) * (j / n))); } else for (let a = 0; a < k - 1; a++) { const p = L[Math.max(0, a - 1)], q = L[a], r = L[a + 1], s = L[Math.min(k - 1, a + 2)]; for (let j = 0; j < n; j++) { const t = j / n; o.push(q.map((_, e) => 0.5 * (2 * q[e] + (r[e] - p[e]) * t + (2 * p[e] - 5 * q[e] + 4 * r[e] - s[e]) * t * t + (3 * q[e] - p[e] - 3 * r[e] + s[e]) * t ** 3))); } } i0 = i; } o.push(limpo.at(-1)); return o; }
const ruido = (a, b) => 0.5 + 0.5 * (Math.sin(a * 211 + b * 97 + 1.3) * 0.5 + Math.sin(a * 83 - b * 171 + 4) * 0.3 + Math.sin(a * 419 + b * 353) * 0.2);
const malha = (pos, nor, uv, ind, gasto) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (gasto) g.setAttribute('gasto', new T.Float32BufferAttribute(gasto, 1)); g.setIndex(ind); if (!nor) g.computeVertexNormals(); return g; };

// ---------- peça recortada no plano da arma, com quina redonda e gasta ----------
/** Contorno com os cantos arredondados (3º número do ponto = raio) e pontos a cada passo, para o gasto variar. */
function contorno(pts, r0, passo) {
  const n = pts.length, o = []; for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(b[2] ?? r0, l1 * 0.48, l2 * 0.48); if (r < 1e-5) { o.push([b[0], b[1]]); continue; } const p = [b[0] + ((a[0] - b[0]) * r) / l1, b[1] + ((a[1] - b[1]) * r) / l1], q = [b[0] + ((c[0] - b[0]) * r) / l2, b[1] + ((c[1] - b[1]) * r) / l2], k = r > 0.004 ? 9 : 5; for (let j = 0; j <= k; j++) { const t = j / k, s = 1 - t; o.push([s * s * p[0] + 2 * s * t * b[0] + t * t * q[0], s * s * p[1] + 2 * s * t * b[1] + t * t * q[1]]); } }
  const s = []; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const k = Math.max(1, Math.ceil(l / passo)); for (let j = 0; j < k; j++) s.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]); } return s;
}
const area = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** Chapa no plano da arma: pts em [z, y, raio?], esp é a grossura em x. k: raio da quina; furos: outros contornos; encaixa: o desenho cobre a peça de ponta a ponta (x do desenho = z da arma, em cima = ponta). */
export function perfil(m, pts, esp, mat, { x = 0, k, r = 0.0012, furos = [], passo = 0.003, encaixa = false } = {}) {
  const fino = FINO.liga; k = fino ? Math.min(k ?? 0.0009, esp * 0.45) : 0; const L = [pts, ...furos].map((P, i) => { const c = fino ? contorno(P, r, passo) : P.map((p) => [p[0], p[1]]); return (area(c) > 0) === !i ? c : c.reverse(); });
  const e = esp / 2, lado = mat.lado || 0.16, larg = mat.larg || 0.16; const cx = encaixa && pts.reduce((q, p) => [Math.min(q[0], p[0]), Math.max(q[1], p[0]), Math.min(q[2], p[1]), Math.max(q[3], p[1])], [9, -9, 9, -9]); const uvC = cx ? (a, b) => [(a - cx[0]) / (cx[1] - cx[0]), (b - cx[2]) / (cx[3] - cx[2])] : (a, b) => [a / larg + 0.37, b / lado + 0.21]; const N = L.map((P) => P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length]; let u = [p[1] - a[1], a[0] - p[0]], v = [c[1] - p[1], p[0] - c[0]]; const l1 = Math.hypot(...u) || 1, l2 = Math.hypot(...v) || 1; const n = [u[0] / l1 + v[0] / l2, u[1] / l1 + v[1] / l2], l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, Math.min(1.5, 2 / l)]; }));
  const cap = { pos: [], nor: [], uv: [], ind: [] }, lat = { pos: [], nor: [], uv: [], ind: [] }, qui = { pos: [], nor: [], uv: [], ind: [] };
  const dentro = L.map((P, j) => P.map((p, i) => [p[0] - N[j][i][0] * k * N[j][i][2], p[1] - N[j][i][1] * k * N[j][i][2]])); const V2 = dentro.map((P) => P.map((p) => new T.Vector2(p[0], p[1]))); const tri = T.ShapeUtils.triangulateShape(V2[0], V2.slice(1)), todos = dentro.flat();
  for (const s of [-1, 1]) { const b = cap.pos.length / 3; for (const p of todos) { cap.pos.push(s * e, p[1], p[0]); cap.nor.push(s, 0, 0); cap.uv.push(...uvC(p[0], p[1] + (s > 0 && !cx ? 0.05 : 0))); } for (const [a, c, d] of tri) cap.ind.push(...(s < 0 ? [b + a, b + c, b + d] : [b + a, b + d, b + c])); }
  L.forEach((P, j) => { const n = P.length; let anda = 0; const mundo = !fino; for (let i = 0; i <= n; i++) { const p = P[i % n], q = P[(i + 1) % n], v = N[j][i % n]; if (mundo) { if (i === n) break; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nz = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, b = lat.pos.length / 3; for (const [a, s] of [[p, 1], [p, -1], [q, 1], [q, -1]]) { lat.pos.push(s * e, a[1], a[0]); lat.nor.push(0, ny, nz); lat.uv.push(0, 0); } lat.ind.push(b, b + 3, b + 1, b, b + 2, b + 3); continue; }
      const b = lat.pos.length / 3; for (const s of [1, -1]) { lat.pos.push(s * (e - k), p[1], p[0]); lat.nor.push(0, v[1], v[0]); lat.uv.push((s * e) / larg + 0.7, anda / lado); } if (i < n) lat.ind.push(b, b + 3, b + 1, b, b + 2, b + 3);
      if (k) for (const s of [1, -1]) for (let a = 0; a <= 4; a++) { const t = (a / 4) * PI * 0.5, d = k * (1 - Math.cos(t)) * v[2], c = qui.pos.length / 3; qui.pos.push(s * (e - k + Math.sin(t) * k), p[1] - v[1] * d, p[0] - v[0] * d); qui.nor.push(s * Math.sin(t), v[1] * Math.cos(t), v[0] * Math.cos(t)); qui.uv.push(0, 0); if (i < n && a < 4) { const f = c + 10; qui.ind.push(...(s > 0 ? [c, f + 1, f, c, c + 1, f + 1] : [c, f, f + 1, c, f + 1, c + 1])); } }
      anda += Math.hypot(q[0] - p[0], q[1] - p[1]); } });
  const o = { ...mat }; delete o.quina; for (const g of [cap, lat]) m.peca(malha(g.pos, g.nor, g.uv, g.ind), x, 0, 0, { ...o, gasto: 0 }); if (k) m.peca(malha(qui.pos, qui.nor, null, qui.ind), x, 0, 0, { ...o, estampa: undefined, cor: mat.quina || (mat.estampa ? '#777777' : mat.cor), gasto: 0, pintar: (a, b, c) => { const q = Math.min(1, Math.max(0, (Math.abs(a) - e + k) / k)), f = 2 * q * Math.sqrt(1 - q * q) * Math.min(1, 0.1 + Math.max(0, ruido(c, b) - 0.4) * 2.8) * (mat.gasto ?? 0.8); return f > 0.02 ? [mat.gastoCor || clara(mat.cor, 0.6), f] : null; }, rug: Math.min(0.9, (mat.rug ?? 0.5) + 0.2), metal: (mat.metal || 0) * 0.5 }); return m;
}

// ---------- corpo que muda de seção ao longo do caminho: coronha, punho, cabo, guarda-mato ----------
/** est: [y, z, meiaGrossura (x), meiaAltura (z), forma (2 redondo, 4 quase quadrado), 'q'?]. O desenho corre ao longo. pontas: raio da beira nas duas pontas. */
export function loft(m, est, mat, { lados = 7, fino = 44, sub = 9, pontas = [0.0014, 0.0014], x = 0, topo, meio = 1, giro = 0, mexe } = {}) {
  const f = FINO.liga, E = passa(est.map((e) => { const q = e.at(-1) === 'q', n = e.filter((v) => typeof v === 'number'); return [n[0], n[1], n[2], n[3], n[4] ?? 2.2, ...(q ? ['q'] : [])]; }), f ? sub : meio), L = f ? fino : Math.min(6, Math.max(...est.map((e) => e[2])) < 0.004 ? 4 : lados), n = E.length; const aneis = []; let anda = 0;
  const tg = (i) => { const a = E[Math.max(0, i - 1)], b = E[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  E.forEach((e, i) => { if (i) anda += Math.hypot(e[0] - E[i - 1][0], e[1] - E[i - 1][1]); const t = tg(i), p = f ? pontas[i ? 1 : 0] : 0; if (p > 0 && (!i || i === n - 1)) { const r = Math.min(p, e[2] * 0.9, e[3] * 0.9), S = []; for (let k = 0; k <= 4; k++) { const a = (k / 4) * PI * 0.5; S.push([e[0] + t[0] * (i ? -1 : 1) * r * (1 - Math.sin(a)), e[1] + t[1] * (i ? -1 : 1) * r * (1 - Math.sin(a)), e[2] - r * (1 - Math.cos(a)), e[3] - r * (1 - Math.cos(a)), e[4], t, anda]); } if (!i) S.reverse(); aneis.push(...S); } else aneis.push([...e.slice(0, 5), t, anda]); });
  if (f && pontas[0] > 0 && aneis.length > 6) { /* os anéis do meio que ficaram para fora da beira saem */ const r0 = pontas[0], fim = aneis.at(-1)[6]; for (let i = aneis.length - 6; i > 4; i--) if (aneis[i][6] < r0 || (pontas[1] > 0 && aneis[i][6] > fim - pontas[1])) aneis.splice(i, 1); }
  const pos = [], uv = [], ind = [], lado = mat.lado || 0.2, W = L + 1; for (const r of aneis) for (let j = 0; j <= L; j++) { const a = (j / L) * PI * 2 + giro, c = Math.cos(a), s = Math.sin(a), k = 2 / r[4]; let sx = Math.sign(c) * Math.abs(c) ** k * r[2], sz = Math.sign(s) * Math.abs(s) ** k * r[3]; if (mexe) [sx, sz] = mexe(sx, sz, r[6], a); pos.push(x + sx, r[0] - r[5][1] * sz, r[1] + r[5][0] * sz); uv.push(j / L, r[6] / lado + 0.03); }
  for (let i = 0; i < aneis.length - 1; i++) for (let j = 0; j < L; j++) { const a = i * W + j, b = a + W; ind.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = malha(pos, null, uv, ind), Q = g.attributes.normal; for (let i = 0; i < aneis.length; i++) { const a = i * W, b = a + L, v = [Q.getX(a) + Q.getX(b), Q.getY(a) + Q.getY(b), Q.getZ(a) + Q.getZ(b)], l = Math.hypot(...v) || 1; Q.setXYZ(a, v[0] / l, v[1] / l, v[2] / l); Q.setXYZ(b, v[0] / l, v[1] / l, v[2] / l); }
  const o = { ...mat, gasto: 0 }; m.peca(g, 0, 0, 0, o);
  for (const s of [0, 1]) { const i = s ? aneis.length - 1 : 0, r = aneis[i], cp = [x, r[0], r[1]], N = [0, r[5][0] * (s ? 1 : -1), r[5][1] * (s ? 1 : -1)], p = [...cp], no = [...N], u = [0.5, 0.5], id = []; for (let j = 0; j <= L; j++) { const q = (i * W + j) * 3; p.push(pos[q], pos[q + 1], pos[q + 2]); no.push(...N); u.push(0.5 + Math.cos((j / L) * PI * 2) * 0.12, 0.5 + Math.sin((j / L) * PI * 2) * 0.05); if (j) id.push(...(s ? [0, j + 1, j] : [0, j, j + 1])); } m.peca(malha(p, no, u, id), 0, 0, 0, topo ? { ...o, estampa: undefined, ...topo } : o); }
  return m;
}
/** Tira de aço dobrada (guarda-mato, presilha): P em [y, z]. */
export const tira = (m, P, larg, esp, mat, op = {}) => loft(m, P.map((p) => [p[0], p[1], larg / 2, esp / 2, 4, ...(p[2] === 'q' ? ['q'] : [])]), mat, { lados: 4, fino: 24, giro: PI / 4, pontas: [0.0004, 0.0004], ...op });

// ---------- lâmina ----------
/** costas e fio: listas de [z, y] do cabo para a ponta, com o mesmo tamanho. esp: grossura no lombo; bis: quanto da largura é o chanfro do fio. nome: estampa deitada (x = do cabo à ponta, y = do lombo ao fio). */
export function lamina(m, nome, costas, fio, esp, { bis = 0.26, x = 0, cor = '#8f9597', rug = 0.3, afina = 0.6, sub = 9, gume = 0.0005, lombo, brilho = 0.2, corFio = '#c9cecd' } = {}) {
  const A = passa(costas, FINO.liga ? sub : 1), F = passa(fio, FINO.liga ? sub : 1), n = A.length; let y0 = 9, y1 = -9, z0 = 9, z1 = -9, w = 0; for (const [z, y] of [...A, ...F]) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } A.forEach((a, i) => { w = Math.max(w, Math.hypot(a[0] - F[i][0], a[1] - F[i][1])); });
  const uv = (z, y) => [(y - y0) / (y1 - y0), 1 - (z - z0) / (z1 - z0)], base = { sup: 'liso', rug, metal: metal(brilho), varia: 0.02 }, com = nome ? { ...base, cor: '#ffffff', estampa: nome } : { ...base, cor };
  const P = A.map((a, i) => { const f = F[i], l = Math.hypot(a[0] - f[0], a[1] - f[1]), e = Math.min(esp * (1 - (1 - afina) * (i / (n - 1))), l * 0.55 + 0.0001) / 2; return { a, f, e, b: [f[0] + (a[0] - f[0]) * bis, f[1] + (a[1] - f[1]) * bis] }; });
  const chapa = { pos: [], nor: [], uv: [], ind: [] }, bisel = { pos: [], uv: [], ind: [] }, costa = { pos: [], ind: [] };
  for (const s of [-1, 1]) for (const [g, de, ate, e2] of [[chapa, 'a', 'b', 0.94], [bisel, 'b', 'f', 0]]) { const b = g.pos.length / 3; P.forEach((p, i) => { g.pos.push(x + s * p.e * (g === chapa ? 1 : 0.94), p[de][1], p[de][0], x + s * (p.e * e2 + (e2 ? 0 : 0.00012)), p[ate][1], p[ate][0]); g.uv.push(...uv(p[de][0], p[de][1]), ...uv(p[ate][0], p[ate][1])); g.nor?.push(s, 0, 0, s, 0, 0); if (i) { const k = b + i * 2; g.ind.push(...(s < 0 ? [k - 2, k - 1, k + 1, k - 2, k + 1, k] : [k - 2, k + 1, k - 1, k - 2, k, k + 1])); } }); }
  P.forEach((p, i) => { costa.pos.push(x - p.e, p.a[1], p.a[0], x + p.e, p.a[1], p.a[0]); if (i) { const k = i * 2; costa.ind.push(k - 2, k + 1, k - 1, k - 2, k, k + 1); } });
  m.peca(malha(chapa.pos, chapa.nor, chapa.uv, chapa.ind), 0, 0, 0, com); m.peca(malha(bisel.pos, null, bisel.uv, bisel.ind), 0, 0, 0, FINO.liga ? { ...com, rug: Math.max(0.16, rug - 0.12) } : { ...com, cor: corFio }); m.peca(malha(costa.pos, null, null, costa.ind), 0, 0, 0, { ...base, cor: lombo || clara(cor, 0.25) });
  { const p = P[0]; m.peca(malha([x - p.e, p.a[1], p.a[0], x + p.e, p.a[1], p.a[0], x, p.f[1], p.f[0]], null, null, [0, 1, 2]), 0, 0, 0, { ...base, cor }); }
  if (gume && FINO.liga) m.peca(geoCabo(F.map(([z, y]) => [x, y, z]), gume, 6), 0, 0, 0, { sup: 'liso', cor: '#f1f4f3', rug: 0.2, metal: 0.5, varia: 0 }); return m;
}

// ---------- redondo ----------
/** Cano com o furo na boca. rb: raio do furo. */
export function cano(m, y0, y1, r0, r1, z, rb, mat, { x = 0, lados = 9, beira = '#c3c9cb', fundo = 0.012 } = {}) {
  if (!FINO.liga) lados = Math.min(lados, 7);
  const L = y1 - y0; m.torno([[0, 0], [r0, 0], [r1, L - 0.0008]], x, y0, z, { ...mat, gasto: 0, lados }); m.torno([[r1, L - 0.0008], [r1 - 0.0008, L], [rb + 0.0004, L], [rb, L - 0.0005]], x, y0, z, { ...met(beira, 0.3, 0.75), lados }); if (FINO.liga) m.torno([[rb, L - 0.0005], [rb, L - fundo], [0, L - fundo]], x, y0, z, { ...ESCURO, lados }); else m.tubo(rb, rb, 0.001, x, y1, z, { ...ESCURO, lados: 6 }); return m;
}
/** Anel de quina clara em volta de um cano. */
export const aro = (m, y, r, h, z, mat, { x = 0, lados = 9, k = 0.0008 } = {}) => !FINO.liga ? m.tubo(r, r, h, x, y + h / 2, z, { ...mat, gasto: 0, lados: Math.min(7, lados), aberto: true }) : m.torno([[r - k * 2, 0], [r - k * 0.4, 0], [r, k], [r, h - k], [r - k * 0.4, h], [r - k * 2, h]], x, y, z, { ...mat, gasto: 0, lados });
/** Superfície de revolução que muda com o ângulo: raio(a, t) com t de 0 a 1 ao longo de y0 a y1. */
export function volume(m, y0, y1, z, raio, mat, { x = 0, lados = 10, fino = [96, 30], anda = 1, achata = 1 } = {}) {
  const [nu, nv] = FINO.liga ? fino : [lados, anda], pos = [], uv = [], ind = [], W = nu + 1; for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const a = (j / nu) * PI * 2, t = i / nv, r = raio(a, t); pos.push(x + Math.cos(a) * r * achata, y0 + (y1 - y0) * t, z + Math.sin(a) * r); uv.push(j / nu, ((y1 - y0) * t) / (mat.lado || 0.16)); } for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * W + j, b = a + W; ind.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = malha(pos, null, uv, ind), Q = g.attributes.normal; for (let i = 0; i <= nv; i++) { const a = i * W, b = a + nu, v = [Q.getX(a) + Q.getX(b), Q.getY(a) + Q.getY(b), Q.getZ(a) + Q.getZ(b)], l = Math.hypot(...v) || 1; Q.setXYZ(a, v[0] / l, v[1] / l, v[2] / l); Q.setXYZ(b, v[0] / l, v[1] / l, v[2] / l); } return m.peca(g, 0, 0, 0, { ...mat, gasto: 0 });
}
/** Fita, cordão ou couro enrolado num cabo reto. tipo: 'fita' (degrau) | 'cordao' (gomo). R: raio em x; oval: quanto a mais em z. */
export function enrola(m, y0, y1, R, { tipo = 'fita', voltas, cor = '#1c1d20', z = 0, x = 0, oval = 1.12, rug = 0.42, alto, suja = 0.6, sup = 'liso', afina = 0 } = {}) {
  const L = y1 - y0, V = voltas ?? Math.round(L / (tipo === 'fita' ? 0.011 : 0.0042)), h = alto ?? (tipo === 'fita' ? 0.0011 : (L / V) * 0.42); const fase = (a, t) => { const q = t * V - a / (PI * 2); return q - Math.floor(q); };
  if (!FINO.liga) return volume(m, y0, y1, z, () => R * oval * 1.08 + h * 0.7, { cor, sup, rug, metal: 0, varia: 0.08 }, { x, lados: 7, achata: 1 / oval });
  const col = (px, py, pz) => { const a = Math.atan2(pz - z, (px - x) * oval), t = (py - y0) / L, f = fase(a < 0 ? a + PI * 2 : a, t), v = tipo === 'fita' ? (f > 0.86 || f < 0.05 ? 0.55 : 0) : Math.abs(f - 0.5) * 1.5, s = ruido(py * 0.6, a * 0.02) * suja; return v > 0.35 ? [tom(cor, 0.35), Math.min(0.9, v)] : [tom(cor, 1.9), s * 0.35]; };
  return volume(m, y0, y1, z, (a, t) => { const f = fase(a, t), p = Math.min(1, t * V * 1.4, (1 - t) * V * 1.4); return (R * oval - afina * R * t + (tipo === 'fita' ? h * (0.25 + 0.75 * f) * (f > 0.93 ? (1 - f) / 0.07 : 1) : h * Math.sin(f * PI) ** 0.55) * p); }, { cor, sup, rug, metal: 0, varia: 0.06, pintar: col }, { x, fino: [44, Math.min(420, Math.round(V * 9))], achata: 1 / oval });
}
/** Cordão, fio, alça: tubo liso pelos pontos [x, y, z]. */
export const fio = (m, P, r, mat, { lados = 4, fino = 12, meio = 1, sub = 8 } = {}) => m.peca(geoCabo(suave(P, FINO.liga ? sub : meio), r, FINO.liga ? fino : lados), 0, 0, 0, { varia: 0.02, ...mat, gasto: 0 });
/** Bandoleira: fita larga que passa pelos pontos [x, y, z], com costura. */
export function correia(m, P, larg, cor, { esp = 0.0016, eixo: e = [-0.62, 0.1, 0.8] } = {}) {
  const Q = suave(P, FINO.liga ? 14 : 2).map((p) => new T.Vector3(...p)), n = Q.length, pos = [], ind = [], t = new T.Vector3(), N = new T.Vector3(), eixo = new T.Vector3(...e).normalize(), B = new T.Vector3(); Q.forEach((p, i) => { t.copy(Q[Math.min(n - 1, i + 1)]).sub(Q[Math.max(0, i - 1)]).normalize(); B.copy(eixo).addScaledVector(t, -eixo.dot(t)).normalize(); N.crossVectors(B, t).normalize(); for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) pos.push(p.x + (B.x * a * larg) / 2 + (N.x * b * esp) / 2, p.y + (B.y * a * larg) / 2 + (N.y * b * esp) / 2, p.z + (B.z * a * larg) / 2 + (N.z * b * esp) / 2); if (i) for (let j = 0; j < 4; j++) { const a = (i - 1) * 4 + j, b = (i - 1) * 4 + ((j + 1) % 4); ind.push(a, b, b + 4, a, b + 4, a + 4); } });
  const g = malha(pos, null, null, ind).toNonIndexed(); g.computeVertexNormals(); g.setIndex([...Array(g.attributes.position.count).keys()]); m.peca(g, 0, 0, 0, { cor, sup: 'papel', rug: 0.85, varia: 0.12 });
  if (FINO.liga) for (const s of [-1, 1]) { t.set(0, 1, 0); fio(m, Q.filter((_, i) => i % 3 === 0).map((p, i, L) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; t.copy(b).sub(a).normalize(); B.copy(eixo).addScaledVector(t, -eixo.dot(t)).normalize(); N.crossVectors(B, t).normalize(); const q = Math.sign(-N.x) || 1; return [p.x + B.x * s * larg * 0.38 + N.x * q * esp * 0.55, p.y + B.y * s * larg * 0.38 + N.y * q * esp * 0.55, p.z + B.z * s * larg * 0.38 + N.z * q * esp * 0.55]; }), 0.0006, { cor: clara(cor, 0.45), sup: 'papel', rug: 0.9 }, { sub: 1, fino: 5 }); }
}

// ---------- miudeza ----------
/** Desenha virado para fora do lado s (-1 = direito, o da foto; 1 = esquerdo): dentro de fn, x corre para a frente do rosto, y para a ponta, z sai da arma. */
export const noLado = (m, s, x, y, z, fn) => m.grupo({ x: s * x, y, z, ry: (s * PI) / 2 }, fn);
/** Gira a peça só na foto, para mostrar o lado que interessa. Na mão fica como sempre. */
export const vira = (m, a, fn) => (FINO.liga ? m.grupo({ ry: a }, fn) : fn());
/** Bolinha: lisa na foto, 20 faces no mundo. */
export const esfera = (m, r, x, y, z, mat) => m.bola(r, x, y, z, { ...mat, gasto: 0, lados: 6 });
export const parafuso = (m, s, x, y, z, r, giro = 0.7, op = {}) => FINO.liga && noLado(m, s, x, y, z, () => cabeca(m, 0, 0, 0, r, { tipo: 'fenda', giro, ...met('#aab0b2', 0.28, 0.7), ...op }));
/** Caixinha de quina redonda na foto e reta no mundo. */
export const bloco = (m, w, h, d, x, y, z, mat, r = 0.0012) => m.caixa(w, h, d, x, y, z, { ...mat, gasto: 0, ...(FINO.liga ? { raio: r } : {}) });
/** Pino liso atravessado. */
export const pino = (m, x, y, z, r, mat) => m.tubo(r, r, x * 2, 0, y, z, { ...mat, gasto: 0, rz: PI / 2, lados: 6 });
/** Dentes paralelos de puxar: riscos escuros e claros nas duas faces. */
export function serrilha(m, x, ys, z, alt, { rx = 0.2, larg = 0.0011, cor = '#101113' } = {}) { for (const s of FINO.liga ? [-1, 1] : [-1]) for (const y of ys) { m.caixa(0.0008, larg, alt, s * x, y, z, { ...ESCURO, cor, rx }); if (FINO.liga) m.caixa(0.0007, larg * 0.35, alt, s * x, y + larg * 0.8, z, { ...met('#9aa1a5', 0.35), rx }); } }
/** Só na foto: gira a peça para o melhor ângulo (0 = cano para cima, PI/2 = cano para a direita). A mão e o mundo não mudam. */
export const posa = (m, ang, fn, op = {}) => (FINO.liga ? m.grupo({ rx: ang, ...op }, fn) : fn(m));
/** Mais uma curva: arco de pontos [z, y] entre dois ângulos. */
export const arco = (z, y, r, a0, a1, n = 8, r2 = r) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [z + Math.cos(a) * r, y + Math.sin(a) * r2]; });
/** Fita ou couro enrolado num trecho de coronha: as mesmas estações do loft, um pouco maiores, com o degrau de cada volta. */
export const enfaixa = (m, est, cor, { passo = 0.012, alto = 0.0011, rug = 0.85, sup = 'papel', ...op } = {}) => loft(m, est, { cor, sup, rug, metal: 0, varia: 0.08, pintar: undefined }, { sub: 42, fino: 40, pontas: [0.0006, 0.0006], ...op, mexe: FINO.liga ? (x, z, anda, a) => { const f = (((anda / passo - a / (PI * 2)) % 1) + 1) % 1, r = Math.hypot(x, z) || 1, k = 1 + (alto * (f > 0.9 ? (1 - f) * 10 : 0.2 + f * 0.9)) / r; return [x * k, z * k]; } : undefined });
/** Trilho de acessórios em cima da arma, com dentes. */
export function trilho(m, y0, y1, z, mat, w = 0.0145) { bloco(m, w * 0.72, y1 - y0, 0.005, 0, (y0 + y1) / 2, z + 0.0005, mat, 0.0008); if (!FINO.liga) return m.caixa(w, y1 - y0, 0.003, 0, (y0 + y1) / 2, z - 0.003, { ...mat, gasto: 0 }); for (let y = y0 + 0.004; y < y1 - 0.002; y += 0.0098) bloco(m, w, 0.0056, 0.0042, 0, y, z - 0.0034, mat, 0.0008); return m; }
/** Mola, arame em espiral ao longo de y. */
export const mola = (m, y0, y1, R, r, n, mat, { x = 0, z = 0 } = {}) => fio(m, Array.from({ length: n * 8 + 1 }, (_, i) => [x + Math.cos((i / 8) * PI * 2) * R, y0 + ((y1 - y0) * i) / (n * 8), z + Math.sin((i / 8) * PI * 2) * R]), r, mat, { sub: 3, fino: 7, lados: 3 });
