// Quem morreu e ficou: que pose, que idade tem aquela morte, o que o tempo e o clima fizeram com o corpo, que ferida a causa deixou e o que caiu em volta.
// figuras.js pergunta aqui; a pose vem de mortos_poses.js e a tinta de mortos_pintura.js. Tudo sai da semente do corpo: o mesmo corpo é sempre igual.
import { I } from './gente_cinematica.js';
import { O } from './gente_ossos.js';
import { sortes, numeroDe } from './gente_visual.js';
import { POSES, noChaoPlano, acomodar, encostar, alvoDe, medidaDe, escolherPose, espelhar, VARIANTES, volume } from './mortos_poses.js';
import { CHAO, MORTE, MARCA } from './mortos_pintura.js';
import { PISO, PAREDES } from '../world/tabelas.js';
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), rampa = (v, a, b) => lim((v - a) / (b - a), 0, 1), PI = Math.PI; const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0];

// ---- o que o tempo faz ---------------------------------------------------------------------------------------------------------
/** dias: desde a morte; umid 0..1 do lugar; calor 0..1; abrigo: coberto; Z: era infectado; s(n): sorteio do corpo. Tudo de 0 a 1. */
export function tempoNoCorpo({ dias = 0, umid = 0.6, calor = 0.6, abrigo = false, Z = false, causa = '', s }) {
  const d = Math.max(0, dias) * (0.7 + calor * 0.6), v = 0.85 + s(310) * 0.3, t = d * v; const enxuto = abrigo ? 0.75 : 1 - umid; const semSangue = causa === 'fogo';
  const podridao = rampa(t, 0.9, 8.5) ** 0.8 * (Z ? 0.55 : 1), inchado = semSangue ? 0 : rampa(t, 1.3, 3.6) * (1 - rampa(t, 5.5, 9)) * (Z ? 0.4 : 1) * (0.7 + s(311) * 0.3), seco = rampa(t, 7, 17 - enxuto * 7) * (0.35 + enxuto * 0.75);
  return { dias: d, palidez: semSangue ? 0.3 : 0.62 + 0.38 * rampa(d, 0, 0.3), podridao, inchado: Math.max(0, inchado - seco), seco: lim(seco, 0, 1), mofo: lim((Z ? 0.34 + s(312) * 0.2 : 0) + rampa(t, 2.5, 12) * umid * (Z ? 0.6 : 0.5), 0, 0.9) * (1 - seco * 0.4), terra: lim((abrigo ? 0.08 : 0.2) + d * (abrigo ? 0.03 : 0.07) + s(313) * 0.1, 0, 0.85), verme: semSangue ? 0 : rampa(t, 1.2, 3) * (1 - lim(seco * 1.3, 0, 1)), velho: rampa(d, 0.02, 0.6) };
}

// ---- a ferida de cada causa --------------------------------------------------------------------------------------------------------
/** Peito e costas do corpo em pé: u em metros para a esquerda dele, y altura, frente ou costas. */
const frente = (u, y) => [u, y, 0.105 - u * u * 2.6], costas = (u, y) => [u, y, -0.108 + u * u * 2.4];
/** Lista { x, y, z, r, tipo } para montar(). tipo: 0 corte, 1 rasgo, 2 furo de bala, 3 buraco grande. O tiro que entra pequeno sai grande do outro lado, na mesma altura. */
export function feridasDaCausa(causa, s) {
  const l = [], por = (p, r, tipo) => l.push({ x: p[0], y: p[1], z: p[2], r, tipo }), e = (n, a, b) => a + s(n) * (b - a);
  if (causa === 'tiro' || causa === 'gente') { const n = 1 + Math.floor(s(320) * 2.6), cab = s(321) < 0.24; if (cab) { por([e(322, -0.03, 0.03), 1.705, 0.092], 0.013, 2); por([e(322, -0.03, 0.03), 1.69, -0.088], 0.036, 3); } for (let i = cab ? 1 : 0; i < n; i++) { const u = e(323 + i, -0.1, 0.1), y = e(326 + i, 1.08, 1.38), tras = s(329 + i) < 0.35; por(tras ? costas(u, y) : frente(u, y), 0.013, 2); por(tras ? frente(u * 0.8, y - 0.02) : costas(u * 0.8, y - 0.02), 0.03 + s(332 + i) * 0.014, 1); } }
  else if (causa === 'corte' || causa === 'perfura') { por(frente(e(320, -0.07, 0.07), e(321, 1.12, 1.36)), 0.036, 0); por(frente(e(322, -0.09, 0.09), e(323, 1.02, 1.3)), 0.03, 0); if (s(324) < 0.6) por([0.03, 1.5, 0.05], 0.03, 0); por([s(325) < 0.5 ? 0.328 : -0.328, 1.06, 0.03], 0.028, 0); }
  else if (causa === 'golpe' || causa === 'contusao' || causa === 'cabeca' || causa === 'queda') { const l2 = s(320) < 0.5 ? 1 : -1; por([l2 * 0.058, 1.715, 0.045], 0.032, 3); por([l2 * 0.07, 1.68, -0.02], 0.026, 1); if (causa === 'queda') por([-l2 * 0.152, 0.62, 0.05], 0.034, 1); }
  else if (causa === 'mordida' || causa === 'devorado') { const l2 = s(320) < 0.5 ? 1 : -1; por([l2 * 0.05, 1.49, 0.035], 0.042, 3); por([l2 * 0.328, 1.03 + s(321) * 0.1, 0.02], 0.036, 1); if (s(322) < 0.6) por(frente(-l2 * 0.09, 1.38), 0.04, 1); if (s(323) < 0.5) por([l2 * 0.152, 0.66, 0.06], 0.042, 1); }
  else if (causa === 'atropelado' || causa === 'carro') { const l2 = s(320) < 0.5 ? 1 : -1; por([l2 * 0.06, 1.7, 0.03], 0.034, 1); por([l2 * 0.152, 0.5, 0.045], 0.04, 3); por([-l2 * 0.328, 1.14, 0.01], 0.034, 1); por(frente(l2 * 0.06, 1.16), 0.036, 1); }
  else if (causa === 'explosao') for (let i = 0; i < 6; i++) por(i % 3 === 2 ? [(s(330 + i) < 0.5 ? 1 : -1) * 0.152, e(336 + i, 0.4, 0.8), 0.05] : frente(e(330 + i, -0.12, 0.12), e(336 + i, 0.98, 1.42)), e(342 + i, 0.018, 0.04), i % 2 ? 1 : 3);
  return l;
}
const SEM_SANGUE = new Set(['fome', 'doenca', 'fogo', 'afogado', 'febre', 'frio', 'sede']);
export const sangra = (causa) => !SEM_SANGUE.has(causa);

// ---- o repouso ------------------------------------------------------------------------------------------------------------------------
/** O que gente_corpo.js espera de uma queda que já acabou. */
export class Repouso { constructor(pose, c, chao = null) { this.pose = pose; this.c = c; this.chao = chao; this.fim = true; this.t = 9; } avancar() { return false; } }
/** Tira a pose { nome, variante, espelha } para um corpo com as medidas de c num chão plano. */
export const deitarNoPlano = (nome, variante, espelha, c) => encostar(noChaoPlano(nome, variante, espelha), c);
export { POSES, VARIANTES, volume, medidaDe, alvoDe, acomodar, espelhar, escolherPose };

/** Escreve no corpo o que a morte fez. c: Corpo; t: tempoNoCorpo; op: { bebeu 0..1 (sangue do chão), pneu: [altura, inclinação], sangue: opção do menu, molhado, queimado } */
export function pintarMorto(c, t, op = {}) {
  const m = c.m, pouco = op.sangue === 'minimo', Z = m.Z; c.dado(MORTE, 0, t.palidez); c.dado(MORTE, 1, t.mofo); c.dado(MORTE, 2, pouco ? Math.min(0.35, t.podridao) : t.podridao); c.dado(MORTE, 3, t.terra); c.dado(MARCA, 0, op.pneu?.[0] || 0); c.dado(MARCA, 1, op.pneu?.[1] || 0); c.dado(MARCA, 2, pouco ? (op.bebeu || 0) * 0.3 : op.bebeu || 0); c.dado(MARCA, 3, pouco ? 0 : t.verme);
  c.dado(2, 0, Math.max(-0.6, Math.min(Math.max(m.d[8], 1.05), m.d[8] + t.inchado * 0.72) - t.seco * 0.5)); c.dado(3, 3, Math.max(m.seco, t.seco)); c.dado(0, 3, Math.max(m.podre, t.seco > 0.25 ? t.seco * 0.85 : 0)); c.dado(20, 0, 0); c.dado(20, 1, lim(0.1 + t.velho * 0.9, 0, 1)); c.dado(5, 0, Z ? 0.12 : 0); /* o olho do infectado apaga */ c.dado(22, 1, Z ? 0.12 : 0.42 + (c.semente * 7.3 % 1) * 0.3);
}
/** Plano do chão debaixo do corpo, já no espaço do palco. alt(x, z) no mundo. null desliga. */
export function chaoDoCorpo(c, plano) { const g = c.palco.grupo.position; if (!plano) return void c.dado(CHAO, 3, 0); const [a, b, y] = plano; c.palco.por(c.linha, CHAO, a, b, y + a * g.x + b * g.z - g.y, 1); }
/** Inclinação do chão em volta de um ponto; null quando é degrau ou quina. */
export function planoEm(alt, x, z, r = 0.55) { const y = alt(x, z); if (y !== y) return null; const v = [alt(x + r, z), alt(x - r, z), alt(x, z + r), alt(x, z - r)]; const a = (v[0] - v[1]) / (2 * r), b = (v[2] - v[3]) / (2 * r); if (v.some((q) => q !== q) || Math.abs(v[0] + v[1] - 2 * y) > 0.05 || Math.abs(v[2] + v[3] - 2 * y) > 0.05 || Math.abs(a) + Math.abs(b) > 0.9) return null; return [a, b, y - a * x - b * z]; }
export { sortes, numeroDe, I, O, PISO, PAREDES, DX, DZ, PI, lim };
