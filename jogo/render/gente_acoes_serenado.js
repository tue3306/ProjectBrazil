// O serenado que acorda, agarra e morde. Mesmo contrato de ACOES em poses.js.
import { PI, I, N_POSE, lim, mix, suaviza, onda, quadros, aplicar, pernaEm, maoEm, voltaCurta } from './gente_cinematica.js';
const sorte = (n) => { const v = Math.sin(n * 91.7 + 13.1) * 43758.5; return (v - Math.floor(v)) * 2 - 1; };
/** Valor que pula de um lugar para outro, r vezes por segundo, e fica: é o jeito de um músculo que dispara sozinho. */
const salto = (c, n, t, r) => { const a = t * r + n * 0.37, i = Math.floor(a), k = suaviza((a - i) / 0.22); return mix(sorte(i - 1 + n * 47 + c.semente), sorte(i + n * 47 + c.semente), k); };
const janela = (u, a, b, c, d) => suaviza((u - a) / (b - a)) * (1 - suaviza((u - c) / (d - c)));
const Q = {
  agarrar: quadros([[0, {}], [0.3, { dn: 62, en: 62, df: 58, da: 46, dt: -12, dc: 62, dm: -30, dd: -26, ef: 74, ea: 42, et: -8, ec: 44, em: -30, ed: -26, rx: -4, ab: 2, pt: -4, pt_y: -10, md: 40, pc: -10, cb: -26, z: -0.08, y: -0.09 }, 'solta'], [0.5, { dn: 62, en: 62, df: 92, da: 6, dt: 24, dc: 14, dm: 10, dd: 30, ef: 98, ea: 6, et: 24, ec: 10, em: 10, ed: 30, rx: 14, ab: 14, pt: 26, pt_y: 6, md: 34, pc: 4, cb: -38, z: 0.17, y: -0.09 }, 'bate'], [0.66, { dn: 40, en: 40, df: 78, da: 0, dt: 28, dc: 58, dm: 14, dd: 74, ef: 84, ea: 0, et: 28, ec: 54, em: 14, ed: 74, rx: 10, ab: 12, pt: 20, md: 26, cb: -26, z: 0.13, y: -0.07 }, 'solta'], [1, { dn: 40, en: 40, df: 78, da: 0, dt: 28, dc: 62, dm: 14, dd: 74, ef: 82, ea: 0, et: 28, ec: 58, em: 14, ed: 74, rx: 9, ab: 12, pt: 20, md: 26, cb: -24, z: 0.12, y: -0.07 }]]),
  morder: quadros([[0, { df: 78, da: 0, dt: 28, dc: 62, dd: 74, ef: 82, ea: 0, et: 28, ec: 58, ed: 74, rx: 8, pt: 16, ab: 10, md: 26, cb: -24, z: 0.08 }], [0.27, { df: 72, da: 8, dt: 28, dc: 78, dd: 76, ef: 76, ea: 8, et: 28, ec: 74, ed: 76, rx: 2, pt: -6, ab: -2, md: 50, cb: -46, pc: -20, z: 0.0 }, 'solta'], [0.42, { df: 82, da: -4, dt: 30, dc: 84, dd: 78, ef: 86, ea: -4, et: 30, ec: 80, ed: 78, rx: 10, pt: 24, ab: 12, md: 2, cb: 14, pc: 34, z: 0.17, y: -0.06 }, 'bate'], [0.52, { df: 82, dt: 30, dc: 84, dd: 78, ef: 86, et: 30, ec: 80, ed: 78, rx: 10, pt: 24, ab: 12, md: 3, cb: 12, cb_y: 30, cb_z: 14, pc: 32, pt_y: 9, z: 0.16, y: -0.06 }, 'bate'], [0.62, { df: 82, dt: 30, dc: 84, dd: 78, ef: 86, et: 30, ec: 80, ed: 78, rx: 10, pt: 24, ab: 12, md: 3, cb: 12, cb_y: -34, cb_z: -16, pc: 30, pt_y: -10, z: 0.15, y: -0.06 }, 'bate'], [0.7, { df: 82, dt: 30, dc: 82, dd: 78, ef: 86, et: 30, ec: 78, ed: 78, rx: 9, pt: 22, ab: 11, md: 3, cb: 8, cb_y: 22, cb_z: 10, pc: 22, pt_y: 6, z: 0.14, y: -0.05 }, 'bate'], [0.82, { df: 80, da: 2, dt: 28, dc: 70, dd: 78, ef: 84, ea: 2, et: 28, ec: 66, ed: 78, rx: 2, pt: 4, ab: 4, md: 5, cb: -34, cb_y: -12, cb_z: -18, pc: -10, z: 0.02 }, 'bate'], [1, { df: 78, dt: 28, dc: 62, dd: 74, ef: 82, et: 28, ec: 58, ed: 74, rx: 7, pt: 14, ab: 9, md: 24, cb: -22, z: 0.07 }]]),
};
/** Pé da frente que avança com o bote e o de trás que fica preso no chão. */
const escora = (p, c, k) => { const l = c.zumbi.lado; pernaEm(p, l, l * 0.15, 0.085, 0.02 + 0.3 * k, 0, 0.25, c); pernaEm(p, -l, -l * 0.14, 0.085 + 0.06 * k, -0.06 - 0.24 * k, 0.55 * k, 0.45, c); };
/** Meio do caminho de quem levanta: mãos e joelhos no chão, um pé já plantado, cabeça pendurada. */
function deQuatro(p, c, t) {
  p.fill(0); p[I.y] = -0.44; p[I.rx] = 1.0; p[I.ab] = 0.26; p[I.pt] = 0.18; p[I.pt_z] = salto(c, 3, t, 5) * 0.1; p[I.pc] = 0.3; p[I.cb] = 0.42; p[I.cb_z] = salto(c, 5, t, 7) * 0.3; const l = c.zumbi.lado; pernaEm(p, l, l * 0.13, 0.07, -0.5, 1.3, 0.2, c); pernaEm(p, -l, -l * 0.15, 0.085, 0.04, 0.2, 0.4, c); maoEm(p, 1, 0.21, 0.09, 0.4, 0.5, c); maoEm(p, -1, -0.24, 0.1, 0.46, 0.5, c); p[I.em] = p[I.dm] = -1.1; p[I.ed] = p[I.dd] = 0.1;
}
const T0 = new Float32Array(N_POSE), T1 = new Float32Array(N_POSE);
/** Ordem em que o corpo de pé se desdobra: pernas e bacia primeiro, depois as costas, os ombros, e a cabeça por último. */
const ATRASO = new Float32Array(N_POSE).fill(0.12); for (const n of ['ab', 'ab_y', 'ab_z']) ATRASO[I[n]] = 0.22; for (const n of ['pt', 'pt_y', 'pt_z']) ATRASO[I[n]] = 0.34; for (const n of ['pc', 'pc_y', 'pc_z', 'cb', 'cb_y', 'cb_z']) ATRASO[I[n]] = 0.62; for (let i = I.ef; i <= I.dd; i++) ATRASO[i] = 0.4; for (const n of ['x', 'y', 'z', 'rx', 'ry', 'rz']) ATRASO[I[n]] = 0; for (let i = I.pef; i <= I.pdp; i++) ATRASO[i] = 0;

export const ACOES_SERENADO = {
  /** Acordar em quatro tempos: um dedo; o pescoço estala; o tronco dispara; só então levanta, e a cabeça sobe por último e encara. */
  despertar: { mistura: 0.12, corpo: true, f: (p, c, a) => {
    const u = a.dur ? a.u : lim(a.pt / 2.2, 0, 1), t = a.pt, D = c.dormiu || c.de, l = c.zumbi.lado, seco = a.tipo === 'ressecado' ? 1.5 : 1; T0.set(p); const baixo = D[I.y] < -0.55, A = 0.46, B = 0.7;
    if (u < A || !baixo) { const k = baixo ? 0 : (u - 0.42) / 0.5; for (let i = 0; i < N_POSE; i++) p[i] = voltaCurta(D[i], T0[i], suaviza((k - ATRASO[i]) / 0.38), i); if (!baixo) p[I.y] = Math.min(p[I.y], mix(D[I.y], T0[I.y], suaviza(k * 1.4))); }
    else if (u < B) { deQuatro(T1, c, t); const k = suaviza((u - A) / (B - A)); for (let i = 0; i < N_POSE; i++) p[i] = voltaCurta(D[i], T1[i], k, i); }
    else { deQuatro(T1, c, t); const k = (u - B) / (1 - B); for (let i = 0; i < N_POSE; i++) p[i] = voltaCurta(T1[i], T0[i], suaviza((k - ATRASO[i]) / 0.38), i); const dobra = Math.sin(PI * lim(k * 1.15, 0, 1)); p[I.pt] += 0.3 * dobra; p[I.ab] += 0.2 * dobra; }
    // dedos: primeiro um, depois a mão toda
    const d1 = janela(u, 0.02, 0.05, 0.5, 0.66), d2 = janela(u, 0.14, 0.2, 0.5, 0.66), fd = (n) => Math.max(0, salto(c, n, t, 9)); const m1 = l > 0 ? I.ef : I.df, m2 = l > 0 ? I.df : I.ef; p[m1 + 8] = mix(p[m1 + 8], fd(1) * 1.3 - 0.2, d1); p[m1 + 6] += salto(c, 2, t, 6) * 0.35 * d1; p[m2 + 8] = mix(p[m2 + 8], fd(4) * 1.3 - 0.2, d2);
    // pescoço: estala para os lados e puxa a cabeça para trás; a boca abre sozinha
    const n1 = janela(u, 0.14, 0.19, 0.7, 0.92) * seco, est = salto(c, 6, t, 5.5); p[I.cb_z] += est * 0.42 * n1; p[I.pc_z] += salto(c, 7, t, 4) * 0.22 * n1; p[I.cb_y] += salto(c, 8, t, 4.6) * 0.34 * n1; p[I.cb] -= 0.3 * janela(u, 0.2, 0.28, 0.4, 0.55); p[I.md] = Math.max(p[I.md], 0.62 * janela(u, 0.2, 0.34, 0.8, 1));
    // tronco: arqueia de uma vez, solta, arqueia de novo
    const b1 = janela(u, 0.27, 0.31, 0.33, 0.43), b2 = janela(u, 0.38, 0.41, 0.43, 0.52); p[I.ab] -= 0.34 * b1 + 0.2 * b2; p[I.pt] -= 0.42 * b1 + 0.3 * b2; p[I.pt_y] += (b1 - b2) * 0.3 * l; for (const b of [I.ef, I.df]) { const s = b === m1 ? 1 : 0.6; p[b] += (salto(c, b, t, 6) * 0.35 + 0.2) * (b1 + b2) * s; p[b + 1] += 0.5 * (b1 + b2) * s; p[b + 4] += 0.7 * (b1 + b2) * s; } p[I.pej] += 0.35 * b1; p[I.pdj] += 0.25 * b2;
    // a cabeça chega: um tranco para cima, olho na presa
    const fim = janela(u, 0.9, 0.95, 0.96, 1); p[I.cb] -= 0.22 * fim; p[I.pc] -= 0.12 * fim;
  } },
  /** Bote: encolhe, abre os dedos, cai para a frente com o peso todo; depois pendura e puxa em trancos, buscando com a boca. */
  agarrar: { mistura: 0.06, f: (p, c, a) => { const u = a.dur ? a.u : lim(a.pt / 0.5, 0, 1), s = c.semente, k = suaviza((u - 0.3) / 0.2); aplicar(Q.agarrar, p, u); escora(p, c, k); const preso = suaviza((u - 0.62) / 0.3), t = a.t, puxa = Math.max(0, onda(s, t * 2.3)) * preso, busca = onda(s + 3, t * 3.1) * preso; p[I.pt_y] += onda(s + 1, t * 2.9) * 0.16 * preso; p[I.pt] += puxa * 0.12; p[I.rx] -= puxa * 0.08; p[I.ec] += puxa * 0.5; p[I.dc] += puxa * 0.42; p[I.y] -= puxa * 0.04; p[I.cb_z] += busca * 0.34; p[I.cb_y] += onda(s + 5, t * 3.7) * 0.3 * preso; p[I.pc] += puxa * 0.2; p[I.md] = Math.max(p[I.md], 0.3 + Math.abs(Math.sin(t * 8.5 + s)) * 0.34 * preso); } },
  /** Mordida: cabeça para trás com a boca toda aberta, crava, sacode feito cachorro e arranca. */
  morder: { mistura: 0.06, f: (p, c, a) => { const u = a.dur ? a.u : (a.pt / 0.95) % 1; aplicar(Q.morder, p, u); escora(p, c, 0.75 + 0.25 * suaviza((u - 0.27) / 0.15)); } },
};
