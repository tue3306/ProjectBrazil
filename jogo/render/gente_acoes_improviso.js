// Poses de quem leva alguém nas costas e de quem é levado. Mesmo contrato de ACOES em poses.js: { f(p, c, a), mistura, corpo }.
import { I, onda, pernaEm, maoEm } from './gente_cinematica.js';
export const ACOES_IMPROVISO = {
  /* quem leva: tronco dobrado para a frente, mãos para trás segurando as pernas do outro; a perna anda como sempre */
  levando: { mistura: 0.35, f: (p, c, a) => { const s = Math.sin(a.t * 2.1 + c.semente) * 0.02; p[I.ab] += 0.2; p[I.pt] += 0.24 + s; p[I.pc] -= 0.16; p[I.cb] -= 0.2; p[I.y] -= 0.05; maoEm(p, 1, 0.25, 0.86 + p[I.y], 0.02, 0.9, c); maoEm(p, -1, -0.25, 0.86 + p[I.y], 0.02, 0.9, c); p[I.ed] = p[I.dd] = 1.1; } },
  /* quem é levado: peito nas costas do outro, joelhos na cintura, braços pendurados por cima dos ombros, cabeça tombada de lado */
  nas_costas: { mistura: 0.3, corpo: true, f: (p, c, a) => { p.fill(0); const l = c.jeito > 0 ? 1 : -1, s = onda(c.semente, a.t * 0.6) * 0.04; p[I.rx] = 0.38; p[I.ab] = 0.12; p[I.pt] = 0.16; p[I.pc] = 0.2; p[I.cb] = 0.3 + s; p[I.cb_z] = l * 0.42; p[I.cb_y] = l * 0.3; for (const k of [1, -1]) { pernaEm(p, k, k * 0.25, 0.47, 0.3, 0.5, 0.3, c); maoEm(p, k, k * 0.1, 1.12, 0.5, 0.35, c); } p[I.ed] = p[I.dd] = 0.7; } },
};
