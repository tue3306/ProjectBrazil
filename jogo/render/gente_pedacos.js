// Membros arrancados: braço, perna ou cabeça que voa, quica, rola e fica no chão com a roupa e a pele de quem perdeu.
import { O, N_OSSOS, MEMBRO } from './gente_ossos.js';
import { escreverOssos } from './poses.js';
import { membroDaPeca } from './gente_visual.js';
import { LARG_DADOS, LARG_OSSOS } from './gente_lote.js';
const EIXO = { cabeca: [O.pescoco, O.cabeca], braco_e: [O.braco_e, O.mao_e], braco_d: [O.braco_d, O.mao_d], perna_e: [O.coxa_e, O.pe_e], perna_d: [O.coxa_d, O.pe_d] };
const OSSOS_DE = { cabeca: [O.cabeca, O.mandibula, O.pescoco, O.cabelo], braco_e: [O.braco_e, O.antebraco_e, O.mao_e, O.dedos_e], braco_d: [O.braco_d, O.antebraco_d, O.mao_d, O.dedos_d], perna_e: [O.coxa_e, O.canela_e, O.pe_e], perna_d: [O.coxa_d, O.canela_d, O.pe_d] };
const COTO = { cabeca: 'coto_cabeca', braco_e: ['coto_braco_e', 'coto_antebraco_e', 0.285], braco_d: ['coto_braco_d', 'coto_antebraco_d', 0.285], perna_e: ['coto_coxa_e', 'coto_canela_e', 0.42], perna_d: ['coto_coxa_d', 'coto_canela_d', 0.42] };
const G = 9.8;
export class Pedaco {
  /** corpo: Corpo de quem perdeu (antes de remontar); parte; golpe { dx, dz, f }; chao(x, z) → altura; corte: onde o osso partiu (metros da raiz) */
  constructor(palco, corpo, parte, golpe, chao, limites, corte, sorte = Math.random) {
    this.palco = palco; this.parte = parte; this.linha = -1; this.nivel = -1; this.t = 0; this.parado = false; this.chao = chao; this.lim = limites; const cab = (this.cab = parte === 'cabeca'), m = MEMBRO[parte];
    this.pecas = corpo.pecas.filter((p) => !p.n.startsWith('item:') && !p.n.startsWith('coto_') && !p.n.startsWith('protese') && membroDaPeca(p.n, p.r).includes(parte)); const c = COTO[parte]; this.pecas.push({ n: cab ? c : corte < c[2] ? c[0] : c[1], a: [1, 1, 1], b: [1, 1, 1], p: [0, 0, 0.5, 0], r: 'corpo' }); palco.entrar(this);
    const D = palco.dados, de = corpo.linha * LARG_DADOS * 4, pa = this.linha * LARG_DADOS * 4; D.copyWithin(pa, de, de + LARG_DADOS * 4); D[pa + 32] = m; D[pa + 33] = 1; D[pa + 20] = 0; if (cab) D[pa + 24] = 1; else D[pa + (parte === 'perna_d' ? 28 : parte === 'perna_e' ? 27 : parte === 'braco_d' ? 26 : 25)] = corte; D[pa + 80] = 0; palco.dadosSujos = true; this.an = { esc: corpo.an.esc, grosso: corpo.an.grosso, ombro: 0, quadril: 0, balanco: [0, 0, 0, 0], mandibula: corpo.an.mandibula };
    const E = corpo.esq, [a, b] = EIXO[parte], P = E.P; this.R0 = E.R.map((r) => r.slice()); this.P0 = P.slice(); const e = corpo.an.esc; const pa3 = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], pb = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]]; if (cab) { const r = E.R[O.cabeca]; for (let i = 0; i < 3; i++) pb[i] += r[i * 3 + 1] * 0.08 * e; } else { const l = Math.hypot(pb[0] - pa3[0], pb[1] - pa3[1], pb[2] - pa3[2]) || 1, k = Math.min(0.9, (corte * e) / l) * 0.85; for (let i = 0; i < 3; i++) pa3[i] += (pb[i] - pa3[i]) * k; }
    this.o0 = cab ? pb : [(pa3[0] + pb[0]) / 2, (pa3[1] + pb[1]) / 2, (pa3[2] + pb[2]) / 2]; const L = [pb[0] - pa3[0], pb[1] - pa3[1], pb[2] - pa3[2]], l = Math.hypot(...L) || 0.1; this.u0 = L.map((v) => v / l); this.meio = l / 2; this.raio = (cab ? 0.095 : parte[0] === 'p' ? 0.062 : 0.045) * e;
    const f = 1.2 + (golpe.f || 0.5) * 2.6, s = () => sorte() - 0.5; this.p = this.o0.slice(); this.v = [(golpe.dx || 0) * f + s() * 1.4, 1.6 + sorte() * 1.6 + f * 0.35, (golpe.dz || 0) * f + s() * 1.4]; this.R = [1, 0, 0, 0, 1, 0, 0, 0, 1]; const g = 5 + sorte() * 9; const ax = [(golpe.dz || 0) + s() * 0.9, s() * 1.2, -(golpe.dx || 0) + s() * 0.9], n = Math.hypot(...ax) || 1; this.w = ax.map((v) => (v / n) * g); this.E = { P: new Float64Array(N_OSSOS * 3), R: E.R.map(() => new Float64Array(9)) }; this.bateu = 0; this.escrever();
  }
  /** Avança a física. Devolve a força da batida no chão deste quadro (0 se não bateu). */
  avancar(dt) {
    if (this.parado) return 0; this.t += dt; let bate = 0; const n = Math.max(1, Math.ceil(dt / 0.017)), h = Math.min(dt, 0.1) / n;
    for (let q = 0; q < n; q++) {
      const { p, v, w } = this; v[1] -= G * h; for (let i = 0; i < 3; i++) p[i] += v[i] * h; girar(this.R, w, h); const L = this.lim; if (L) { const r = this.raio; if (p[0] < L.x0 + r) { p[0] = L.x0 + r; v[0] *= -0.35; } else if (p[0] > L.x1 - r) { p[0] = L.x1 - r; v[0] *= -0.35; } if (p[2] < L.z0 + r) { p[2] = L.z0 + r; v[2] *= -0.35; } else if (p[2] > L.z1 - r) { p[2] = L.z1 - r; v[2] *= -0.35; } }
      const y0 = this.chao(p[0], p[2]); if (Number.isFinite(y0)) this.y0 = y0; const base = this.y0 ?? p[1] - 1;
      if (this.cab) { const fundo = base + this.raio - p[1]; if (fundo > 0) { p[1] += fundo; if (v[1] < 0) { bate = Math.max(bate, -v[1]); v[1] *= -0.32; if (v[1] < 0.5) v[1] = 0; } const at = Math.exp(-1.7 * h); v[0] *= at; v[2] *= at; w[0] = v[2] / this.raio; w[2] = -v[0] / this.raio; w[1] *= at; } }
      else { // duas pontas: a que toca o chão empurra o meio para cima e faz girar
        const u = vez(this.R, this.u0); let toca = 0; for (const s of [-1, 1]) { const rx = u[0] * this.meio * s, ry = u[1] * this.meio * s, rz = u[2] * this.meio * s; const fundo = base + this.raio - (p[1] + ry); if (fundo <= 0) continue; toca++; const vy = v[1] + w[2] * rx - w[0] * rz; if (vy < 0) { bate = Math.max(bate, -vy); const imp = -vy * (vy < -1.2 ? 1.22 : 1) * 0.6; v[1] += imp; const k = (imp * 2.2) / Math.max(0.05, this.meio * this.meio + 0.02); w[2] += rx * k * 0.5; w[0] -= rz * k * 0.5; } p[1] += fundo * 0.55; const at = Math.exp(-7 * h); v[0] *= at; v[2] *= at; w[1] *= at; }
        if (toca) { const at = Math.exp(-(toca === 2 ? 9 : 2.5) * h); w[0] *= at; w[2] *= at; } } }
    const rapido = Math.hypot(this.v[0], this.v[2]) + Math.hypot(...this.w) * 0.06; if (this.t > 0.7 && rapido < 0.13 && Math.abs(this.v[1]) < 0.35) { if ((this.quieto = (this.quieto || 0) + dt) > 0.25) this.parado = true; } else this.quieto = 0; if (this.t > 7) this.parado = true; if (this.parado && this.cab) { this.v[0] = this.v[2] = 0; } this.escrever(); return bate > 0.7 ? bate : 0;
  }
  empurrar(dx, dz, f) { this.parado = false; this.t = Math.min(this.t, 0.4); this.quieto = 0; this.v[0] += dx * f; this.v[2] += dz * f; this.v[1] += f * 0.35; this.w[0] += dz * f * 5; this.w[2] -= dx * f * 5; }
  escrever() {
    const g = this.palco.grupo.position, { R, o0, p, E } = this; for (const i of OSSOS_DE[this.parte]) { const x = this.P0[i * 3] - o0[0], y = this.P0[i * 3 + 1] - o0[1], z = this.P0[i * 3 + 2] - o0[2]; E.P[i * 3] = p[0] - g.x + R[0] * x + R[1] * y + R[2] * z; E.P[i * 3 + 1] = p[1] - g.y + R[3] * x + R[4] * y + R[5] * z; E.P[i * 3 + 2] = p[2] - g.z + R[6] * x + R[7] * y + R[8] * z; vezes(R, this.R0[i], E.R[i]); }
    escreverOssos(E, this.palco.ossos, this.linha * LARG_OSSOS * 4, this.an); this.palco.ossosSujos = true;
  }
  ver(v) { const o = (this.linha * LARG_DADOS + 8) * 4 + 1, D = this.palco.dados; if (D[o] !== v) { D[o] = v; this.palco.dadosSujos = true; } }
  porNivel(n) { if (n !== this.nivel) { this.nivel = n; this.palco.mudou = true; } }
  sair() { this.palco.sair(this); }
}
const vez = (R, u) => [R[0] * u[0] + R[1] * u[1] + R[2] * u[2], R[3] * u[0] + R[4] * u[1] + R[5] * u[2], R[6] * u[0] + R[7] * u[1] + R[8] * u[2]];
function vezes(a, b, o) { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]; }
const Q = new Float64Array(9), S = new Float64Array(9);
/** Gira R em volta de w (rad/s) por h segundos. */
function girar(R, w, h) { const a = Math.hypot(w[0], w[1], w[2]); if (a < 1e-4) return; const x = w[0] / a, y = w[1] / a, z = w[2] / a, c = Math.cos(a * h), s = Math.sin(a * h), t = 1 - c; Q[0] = t * x * x + c; Q[1] = t * x * y - s * z; Q[2] = t * x * z + s * y; Q[3] = t * x * y + s * z; Q[4] = t * y * y + c; Q[5] = t * y * z - s * x; Q[6] = t * x * z - s * y; Q[7] = t * y * z + s * x; Q[8] = t * z * z + c; vezes(Q, R, S); for (let i = 0; i < 9; i++) R[i] = S[i]; }
