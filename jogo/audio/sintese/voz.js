// Garganta sintética: pulso das cordas vocais, sopro, boca e nariz (formantes), catarro. Serve para gente, serenado e bicho.
import { curva, limitar, DOIS_PI } from './base.js';
/** Formantes de homem adulto em Hz; a escala do corpo multiplica tudo (mulher ~1,17; criança ~1,35; bicho pequeno, mais). */
export const VOGAIS = {
  a: [730, 1250, 2500, 3400, 4300], an: [600, 1080, 2450, 3300, 4200], e: [530, 1850, 2550, 3400, 4300], ee: [400, 2050, 2600, 3450, 4300], i: [290, 2250, 2950, 3500, 4400],
  o: [560, 880, 2450, 3300, 4200], oo: [400, 760, 2400, 3250, 4200], u: [310, 700, 2350, 3200, 4100], neutra: [500, 1450, 2450, 3400, 4300], m: [250, 1050, 2150, 3200, 4100],
  aperto: [660, 960, 2250, 3100, 4000],      // faringe fechada: rosnado, ânsia
  torta: [820, 1120, 2050, 3500, 4100],      // mandíbula solta, língua caída
  fundo: [340, 620, 1900, 2900, 3900],       // boca fechada, som no peito
};
const LARG = [80, 95, 150, 230, 320];
const seq = (v) => (typeof v === 'number' ? () => v : typeof v === 'function' ? v : curva(v, true));

/**
 * Canta, geme, respira ou grita.
 * o: Bancada. seg: duração. f0: Hz (número, pontos ou função). boca: [[t, vogal], ...]. escala: tamanho do corpo ao contrário (maior = boca menor).
 * forca: volume no tempo. ar: sopro 0..1 (1 = só sussurro). aspero: subharmônicos e rosnado 0..1. treme: irregularidade. frito: pulsos soltos de voz fritada 0..1.
 * tensao: 0 mole, 1 espremida. racha: chance por segundo de a voz falhar.
 */
export function garganta(o, { seg, f0 = 110, boca = [[0, 'neutra']], escala = 1, forca = 1, ar = 0.15, aspero = 0.1, treme = 0.015, frito = 0, tensao = 0.5, racha = 0, brilho = 0, larg = 1 }) {
  const sr = o.sr, s = o.s, b = o.vazio(seg), N = b.length, F0 = seq(f0), G = seq(forca), AR = seq(ar), AS = seq(aspero), FR = seq(frito), pts = boca.map(([t, v]) => [t, typeof v === 'string' ? VOGAIS[v] : v]);
  // fonte: um pulso por ciclo, com período, força e abertura próprios
  let falha = 1, fase = 1, inc = 0, amp = 1, abre = 0.6, ciclo = 0, ant = 0, mudo = 0, lento = 0, hp = 0, hx = 0, rosna = 0;
  const v5 = new Float64Array(5), fr = new Float64Array(5), A = new Float64Array(5), B = new Float64Array(5), C = new Float64Array(5), y1 = new Float64Array(5), y2 = new Float64Array(5);
  let g = G(0), gAlvo = g, ga = 0, sopro = AR(0), asp = AS(0);
  for (let i = 0; i < N; i++) {
    if (!(i & 31)) {
      const t = i / sr; g = gAlvo; gAlvo = G(t + 32 / sr); ga = (gAlvo - g) / 32; sopro = AR(t); asp = AS(t); let k = 0; while (k < pts.length - 1 && pts[k + 1][0] <= t) k++; const p = pts[k], q = pts[Math.min(k + 1, pts.length - 1)]; let u = q[0] > p[0] ? limitar((t - p[0]) / (q[0] - p[0]), 0, 1) : 0; u = u * u * (3 - 2 * u); lento += (s.n() * 2 - 1 - lento) * 0.05;
      for (let j = 0; j < 5; j++) { v5[j] = (p[1][j] + (q[1][j] - p[1][j]) * u) * escala * (1 + lento * 0.05 * treme * 20); fr[j] = Math.min(v5[j], sr * 0.46); const lw = LARG[j] * larg * (1 + sopro * 0.9) * (escala > 1 ? Math.sqrt(escala) : 1); C[j] = -Math.exp((-DOIS_PI * lw) / sr); B[j] = 2 * Math.exp((-Math.PI * lw) / sr) * Math.cos((DOIS_PI * fr[j]) / sr); A[j] = 1 - B[j] - C[j]; }
    }
    if (fase >= 1) { const t = i / sr, fz = FR(t); fase -= 1; ciclo++; let f = Math.max(12, F0(t)); if (fz && s.n() < fz) f *= 0.22 + 0.35 * s.n(); inc = (f * (1 + (s.n() * 2 - 1) * treme * (1 + fz * 6))) / sr; amp = (1 - treme * 4 * s.n()) * (ciclo & 1 ? 1 : 1 - asp * 0.75) * (ciclo % 3 ? 1 : 1 - asp * 0.35); if (racha && s.n() < racha / f) mudo = Math.round((0.015 + s.n() * 0.06) * f); if (mudo > 0) { mudo--; falha += (0.12 - falha) * 0.55; } else falha += (1 - falha) * 0.4; amp *= falha; abre = limitar(0.78 - tensao * 0.42 + (s.n() - 0.5) * 0.06, 0.25, 0.85); rosna = s.n(); }
    // fluxo de ar pela glote e sua derivada
    const sobe = abre * 0.66, x = fase < sobe ? 0.5 - 0.5 * Math.cos((Math.PI * fase) / sobe) : fase < abre ? Math.cos((Math.PI / 2) * ((fase - sobe) / (abre - sobe))) : 0; const fl = x * amp; let e = (fl - ant) / Math.max(inc, 1e-5) * 0.1; ant = fl; fase += inc;
    const w = s.n() * 2 - 1; hp = 0.82 * (hp + w - hx); hx = w; e = e * (1 - sopro) + (hp * 0.5 + w * 0.15) * (sopro * (0.35 + 0.9 * x) + asp * 0.22 * x * rosna + sopro * sopro * 0.5);
    g += ga; e *= g; let y = e; for (let j = 0; j < 5; j++) { const z = A[j] * y + B[j] * y1[j] + C[j] * y2[j]; y2[j] = y1[j]; y1[j] = z; y = z; if (brilho && j === 2) y += e * brilho; } b[i] = y;
  }
  o.filtro(b, 'alta', 60, 0.7); return b;
}
/** Catarro e água na garganta: o ar borbulha, a voz é cortada em golpes e cada corte solta uma bolha. */
export function gargarejo(o, b, { taxa = 18, funda = 0.8, f = [180, 620], g = 0.5, de = 0, ate = b.length / o.sr, estalos = 0.3 } = {}) {
  const sr = o.sr, s = o.s, bolhas = new Float32Array(b.length); let nivel = 0; const ev = new Float32Array(Math.ceil(b.length / 64)); for (let i = 0; i < b.length; i++) { nivel = Math.max(Math.abs(b[i]), nivel * 0.9992); if (!(i & 63)) ev[i >> 6] = nivel; }
  let t = de; while (t < ate) { const d = 0.007 + s.n() * 0.028, i0 = Math.round(t * sr), m = Math.round(d * sr), corte = funda * (0.4 + 0.6 * s.n()), a = ev[Math.min(ev.length - 1, i0 >> 6)] || 0; for (let i = 0; i < m && i0 + i < b.length; i++) b[i0 + i] *= 1 - corte * Math.sin((Math.PI * i) / m); const q = 1 + (s.n() < 0.35 ? 1 : 0); for (let k = 0; k < q; k++) o.bolha(bolhas, t + d * (0.6 + 0.4 * s.n()), f[0] * (f[1] / f[0]) ** s.n(), a * g * (0.4 + 0.8 * s.n()), 0.25 + 0.4 * s.n(), { dura: 0.6 }); if (s.n() < estalos) o.graos(bolhas, { de: t, ate: t + 0.02, qtd: 3, f: [900, 3800], dur: [0.0008, 0.002], g: [a * 0.2, a * 0.7] }); t += (0.35 + 1.3 * s.n()) / taxa; }
  for (let i = 0; i < b.length; i++) b[i] += bolhas[i]; return b;
}
/** Estalos de glote: a garganta abre e fecha seca, fora de ritmo. */
export function estalosDeGarganta(o, dest, { de = 0, ate, taxa, boca = 'neutra', escala = 1, g = 1, molhado = 0.4 }) {
  const s = o.s, R = seq(taxa), vog = VOGAIS[boca]; let t = de;
  while (t < ate) { const a = g * (0.35 + 0.65 * s.n()), modos = vog.map((f, j) => [f * escala * (1 + (s.n() - 0.5) * 0.14), [0.022, 0.016, 0.01, 0.007, 0.005][j], [1, 0.8, 0.55, 0.35, 0.2][j]]); o.modal(dest, t, modos, { g: a, contato: 0.0004 + s.n() * 0.0009, chiado: 0.5 }); if (s.n() < molhado) o.bolha(dest, t + 0.004, 260 + s.n() * 500, a * 0.5, 0.3, { dura: 0.5 }); t += Math.max(0.004, (0.45 + 1.1 * s.n()) / R(t)); } return dest;
}
/** Consoantes sopradas para fala que não se entende. */
export function consoante(o, dest, em, tipo, g = 0.3, escala = 1) {
  if (tipo === 's') { const b = o.bordas(o.banda(o.branco(0.09), 3800 * escala, 8500), 0.02, 0.03); o.somar(dest, b, em, g * 0.5); } else if (tipo === 'x') { const b = o.bordas(o.banda(o.branco(0.1), 1900 * escala, 4500), 0.02, 0.04); o.somar(dest, b, em, g * 0.6); } else if (tipo === 'f') { const b = o.bordas(o.filtro(o.branco(0.07), 'alta', 1500), 0.02, 0.03); o.somar(dest, b, em, g * 0.25); } else if (tipo === 'r') { for (let k = 0; k < 3; k++) o.graos(dest, { de: em + k * 0.032, ate: em + k * 0.032 + 0.008, qtd: 3, f: [700, 1900], dur: [0.003, 0.006], g: [g * 0.2, g * 0.4] }); } else { const f = tipo === 'p' ? [300, 900] : tipo === 't' ? [2200, 4200] : [1100, 2300]; o.graos(dest, { de: em, ate: em + 0.006, qtd: 4, f: [f[0] * escala, f[1] * escala], dur: [0.003, 0.009], g: [g * 0.4, g] }); }
}
/** Fala enrolada: ritmo de português, sem palavra nenhuma. silabas: [{ t, d, v, c?, f }] */
export function resmungo(o, { seg, f0 = 105, escala = 1, silabas, ar = 0.2, aspero = 0.1, treme = 0.02, tensao = 0.5, consoantes = 0.25, entorta = 0 }) {
  const s = o.s, vogs = ['a', 'a', 'e', 'ee', 'i', 'o', 'oo', 'u', 'an', 'neutra'], cons = ['p', 't', 'k', 's', 'x', 'r', 'm', 'f', 't', 'k']; if (!silabas) { silabas = []; let t = 0.03; while (t < seg - 0.12) { const d = 0.09 + s.n() * 0.13; silabas.push({ t, d, v: s.um(vogs), c: s.um(cons) }); t += d + 0.015 + (s.n() < 0.16 ? 0.12 + s.n() * 0.28 : 0); } }
  const F = [], G = [], B = [], fim = seg; let anda = 1; silabas.forEach((q, i) => { anda += (s.n() - 0.5) * 0.12 + (1 - anda) * 0.25; const tom = f0 * anda * (1 - 0.16 * (q.t / fim)) * (q.tonica ? 1.12 : 1); F.push([q.t, tom * (0.97 + s.n() * 0.08)], [q.t + q.d * 0.8, tom * (0.93 + s.n() * 0.1)]); G.push([q.t, 0.04], [q.t + q.d * 0.3, 0.7 + s.n() * 0.3], [q.t + q.d * 0.75, 0.6], [q.t + q.d, 0.05]); const v = VOGAIS[q.v] || VOGAIS.neutra; B.push([q.t + q.d * 0.25, entorta ? v.map((f, j) => f * (1 - entorta) + VOGAIS.torta[j] * entorta) : v], [q.t + q.d * 0.8, v]); });
  if (!F.length) { F.push([0, f0]); G.push([0, 0]); B.push([0, 'neutra']); } const b = garganta(o, { seg, f0: F, forca: G, boca: B, escala, ar, aspero, treme, tensao }); let p = 0; for (const v of b) p = Math.max(p, Math.abs(v)); if (consoantes) for (const q of silabas) if (q.c && q.c !== 'm') consoante(o, b, Math.max(0, q.t - 0.02), q.c, p * consoantes, escala); return b;
}
