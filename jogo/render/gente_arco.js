// Arco e estilingue no corpo: a mão esquerda segura à frente, a direita puxa a corda até perto do rosto; ao soltar, a corda volta na hora.
// c.corda diz ao desenho (gente_itens.js, pecasDeCorda) o que mostrar: 0 corda solta, 1 flecha na mão, 2 corda presa nos dedos.
import { PEGA } from './gente_ossos.js';
import { PI, I, lim, mix, suaviza, onda, pernaEm, maoEm, maoAponta, esqueletoDa } from './gente_cinematica.js';
/** Medidas no eixo do próprio objeto, em metros: x para a esquerda, y para cima, z para o alvo, origem na empunhadura (render/modelos/itens_arsenal_arremesso.js).
    corda: onde o meio dela descansa; passa: por onde o tiro passa; punho e ancora: mão esquerda e dedos da direita com tudo puxado; vira: quanto o corpo fica de lado; tempo: segundos para puxar. */
export const CORDAS = {
  arco: { corda: [0, 0.055, -0.153], passa: [-0.016, 0.062, 0.02], punho: [-0.045, 1.452, 0.6], ancora: [-0.062, 1.512, 0.088], vira: 1, tempo: 0.55, cotovelo: 1.35, bolsa: [-0.2, 1.55, -0.1] },
  funda: { corda: [0, 0.03, -0.05], passa: [0, 0.083, 0], punho: [-0.05, 1.44, 0.56], ancora: [-0.07, 1.528, 0.1], vira: 0.62, tempo: 0.4, cotovelo: 1.0, bolsa: [-0.24, 0.98, 0.02] },
};
/** Do osso da mão até o centro do punho fechado e até a dobra dos dedos, com o braço solto ao lado. */
export const PUNHO = [-PEGA[0], PEGA[1], PEGA[2]], DEDOS = [0.012, -0.095, 0.006];
export const temCorda = (c) => c.arma === 'arco' || c.arma === 'funda';
/** O mesmo ângulo de EIXO.cabo (gente_armas.js). */
export const NA_MAO = PI / 2 + 0.24; const CE = Math.cos(NA_MAO), SE = Math.sin(NA_MAO);
const N = [0, 0, 0], Q = [0, 0, 0], D = [0, 0, 0], K = [0, 0, 0];
/** Ponto do arco no espaço do corpo, com a mão esquerda onde ela está agora. */
function noArco(p, c, l, sai) { const e = esqueletoDa(p, c), R = e.R[8], P = e.P, x = l[0] + PUNHO[0], y = l[1] * CE - l[2] * SE + PUNHO[1], z = l[1] * SE + l[2] * CE + PUNHO[2]; for (let i = 0; i < 3; i++) sai[i] = P[24 + i] + R[i * 3] * x + R[i * 3 + 1] * y + R[i * 3 + 2] * z; return sai; }
/** Os dedos da direita vão para n e apontam para onde o tiro passa (d). Uma correção põe a dobra dos dedos em cima do ponto. */
function dedosEm(p, c, n, d, cot) {
  const l = Math.hypot(d[0], d[1], d[2]) || 1, x = d[0] / l, y = d[1] / l, z = d[2] / l, sobe = Math.asin(lim(y, -1, 1)), gira = Math.atan2(x, z); let a = n[0] - x * 0.095, b = n[1] - y * 0.095, e = n[2] - z * 0.095;
  for (let v = 0; v < 2; v++) { maoEm(p, -1, a, b, e, cot, c); maoAponta(p, -1, sobe, gira, 0, c, PI); if (v) break; const s = esqueletoDa(p, c), R = s.R[12], P = s.P; a += n[0] - (P[36] + R[0] * DEDOS[0] + R[1] * DEDOS[1] + R[2] * DEDOS[2]); b += n[1] - (P[37] + R[3] * DEDOS[0] + R[4] * DEDOS[1] + R[5] * DEDOS[2]); e += n[2] - (P[38] + R[6] * DEDOS[0] + R[7] * DEDOS[1] + R[8] * DEDOS[2]); }
}
/** De lado para o alvo, rosto para a frente. v: quanto vira. */
function deLado(p, c, a, v) { const para = 1 - suaviza(a.vel / 0.9); p[I.ry] += -mix(0.2, 0.5, para) * v; p[I.ab_y] = -mix(0.24, 0.14, para) * v; p[I.ab] = 0.02; p[I.pt_y] = -mix(0.5, 0.38, para) * v; p[I.pt] = 0.03; p[I.pt_z] = 0; p[I.pc_y] = 0.36 * v; p[I.pc] = 0.06; p[I.cb_y] = 0.6 * v; p[I.cb] = 0.05; p[I.cb_z] = -0.09 * v; if (a.vel < 0.35) { pernaEm(p, 1, 0.08, 0.085, 0.19, 0, 0.2, c); pernaEm(p, -1, -0.11, 0.085, -0.17, 0.03, 0.85, c); p[I.y] = Math.min(p[I.y], -0.03); } }
const ALVO = [0, 0, 0], ARCO = [0, 0, 0];
/** Mirando: com flecha posta, puxa e segura; sem flecha, o arco fica erguido e a mão espera na corda. */
export function mirarCorda(p, c, a) { const G = CORDAS[c.arma], dt = a.t - (c.tCorda ?? -9), tem = c.carregada !== false; c.tCorda = a.t; if (!(dt >= 0 && dt < 0.25)) c.puxa = 0; else if (c.mist > 0.75) c.puxa = lim(c.puxa + (tem ? dt / G.tempo : -dt / 0.3), 0, 1); segurarCorda(p, c, a, G, suaviza(c.puxa), 0); c.corda = !tem ? 0 : c.mist > 0.75 || c.mistDur <= 0 ? 2 : c.arma === 'arco' ? 1 : 0; /* a mão chega na corda antes de a corda vir com ela */ }
/** k: quanto está puxada. solta: 0 a 1 depois de largar, com a mão indo para trás e os dedos abertos. */
function segurarCorda(p, c, a, G, k, solta) {
  deLado(p, c, a, G.vira); const y0 = p[I.y], tr = 0.003 + c.humor.medo * 0.013 + c.humor.cansaco * 0.012 * k, sx = onda(c.semente, a.t * 1.7) * tr, sy = onda(c.semente + 4, a.t * 2.2) * tr, w = Math.sin(PI * Math.min(1, solta * 1.4)) * (solta < 0.72 ? 1 : 0);
  ARCO[0] = mix(0.0, G.punho[0], k) + sx; ARCO[1] = mix(1.37, G.punho[1], k) + y0 + sy - w * 0.035; ARCO[2] = mix(0.5, G.punho[2], k) + w * 0.012; maoEm(p, 1, ARCO[0], ARCO[1], ARCO[2], 0.75, c); maoAponta(p, 1, PI / 2 + w * 0.2 - (1 - k) * 0.06, sx * 0.6, (1 - k) * 0.16, c, NA_MAO); p[I.ed] = 1.25;
  noArco(p, c, G.corda, N); noArco(p, c, G.passa, Q); for (let i = 0; i < 3; i++) ALVO[i] = mix(N[i], G.ancora[i] + (i === 1 ? y0 : 0), k); if (solta > 0) { const r = 1 - (1 - Math.min(1, solta * 2.2)) ** 3, v = 1 - suaviza((solta - 0.5) / 0.5); ALVO[0] -= 0.06 * r * v; ALVO[1] += 0.012 * r * v; ALVO[2] -= 0.12 * r * v; } for (let i = 0; i < 3; i++) D[i] = Q[i] - ALVO[i];
  dedosEm(p, c, ALVO, D, mix(0.8, G.cotovelo, k)); p[I.dd] = solta > 0 ? mix(0.12, 0.6, suaviza((solta - 0.4) / 0.6)) : 1.0;
}
/** O tiro: segura puxada até a hora do dano (u = 0,42) e larga. */
export function soltarCorda(p, c, a) { const G = CORDAS[c.arma], u = a.dur ? a.u : lim(a.pt / 0.4, 0, 1); c.tCorda = a.t; if (u < 0.42) { c.puxa = Math.max(c.puxa || 0, lim(u / 0.3, 0, 1)); c.corda = 2; segurarCorda(p, c, a, G, suaviza(c.puxa), 0); } else { const f = (u - 0.42) / 0.58; c.corda = 0; c.puxa = 0; segurarCorda(p, c, a, G, 1 - suaviza((f - 0.45) / 0.55), Math.max(0.001, f)); } }
/** Outra flecha: a mão vai ao ombro (ou outra pedra: ao bolso), volta com ela e encaixa na corda. As três partes que a simulação manda viram um gesto só. */
export function porNaCorda(p, c, a) {
  const G = CORDAS[c.arma], u = a.dur ? a.u : (a.pt / 1.2) % 1, e = c.etapa, g = !a.dur ? u : e === 'fechar' ? 0.9 + 0.1 * u : e === 'por' ? 0.25 + 0.65 * u : e ? 0.25 * u : u; deLado(p, c, a, G.vira * 0.6); const y0 = p[I.y], olha = suaviza((g - 0.4) / 0.15) * (1 - suaviza((g - 0.88) / 0.12)); p[I.pc] = 0.08 + 0.12 * olha; p[I.cb] = 0.05 + 0.3 * olha; p[I.cb_y] -= 0.2 * olha; p[I.pt] = 0.07;
  maoEm(p, 1, 0.03, 1.26 + y0, 0.44, 0.6, c); maoAponta(p, 1, PI / 2 - 0.05, -0.1, 0.42 * G.vira, c, NA_MAO); p[I.ed] = 1.25; noArco(p, c, G.corda, N); noArco(p, c, G.passa, Q);
  const vai = suaviza(g / 0.27), vem = suaviza((g - 0.36) / 0.44), k = vai * (1 - vem), arco = Math.sin(PI * k); for (let i = 0; i < 3; i++) K[i] = mix(N[i], G.bolsa[i] + (i === 1 ? y0 : 0), k); K[0] -= arco * 0.09; K[1] += arco * (c.arma === 'arco' ? 0.05 : 0); const dx = Q[0] - N[0], dy = Q[1] - N[1], dz = Q[2] - N[2], l = Math.hypot(dx, dy, dz) || 1, s = c.arma === 'arco' ? 1 : -1.4; D[0] = mix(dx / l, 0.1, k); D[1] = mix(dy / l, s, k); D[2] = mix(dz / l, 0.35, k);
  dedosEm(p, c, K, D, mix(0.7, c.arma === 'arco' ? 1.5 : 0.2, k)); p[I.dd] = mix(1.0, 0.45, Math.sin(PI * lim((g - 0.2) / 0.16, 0, 1))); c.corda = c.arma === 'arco' && g > 0.36 ? 1 : 0;
}
/** Na mão, sem usar: o arco vai na esquerda, ao lado do corpo, quase deitado e com a corda para cima; o estilingue, na mão fechada. */
export function levarCorda(p, c, a) {
  const y0 = p[I.y], S = Math.sin(c.fase * PI * 2) * c.anda, ag = c.agacha || 0, corre = suaviza((a.vel - 2.6) / 1.2); if (c.arma === 'funda') { p[I.ec] = Math.max(p[I.ec], 0.45); p[I.ed] = 1.2; return; }
  maoEm(p, 1, 0.25 + (c.volume || 0) * 0.6 + ag * 0.12, mix(0.9, 1.0, corre) + y0 + ag * 0.14 + Math.abs(S) * 0.01, mix(0.05, 0.14, corre) - S * 0.045, 0.2, c); maoAponta(p, 1, 0.3 + ag * 0.1 + S * 0.03, -0.06, 0, c, NA_MAO); p[I.ed] = 1.3;
}
