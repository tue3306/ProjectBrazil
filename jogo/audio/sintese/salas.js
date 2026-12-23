// Respostas de lugar para a reverberação: primeiras batidas nas paredes e a cauda que o material deixa.
/** seg: duração, pre: atraso inicial, brilho: quanto os agudos duram (0..1), corte: teto em Hz, ecos: [[s, ganho]], denso: 0 (poucos ecos soltos) a 1 (cauda lisa) */
function sala(o, { seg, pre = 0.004, brilho = 0.5, corte = 6000, ecos = [], denso = 1, grave = 1, ressoa = [] }) {
  return [0, 1].map((lado) => {
    const b = o.vazio(seg), s = o.s, N = b.length, i0 = o.n(pre); let lp = 0; for (let i = i0; i < N; i++) { const t = (i - i0) / o.sr, u = t / seg, e = 10 ** (-3 * u), k = Math.min(1, (corte * (brilho + (1 - brilho) * (1 - u) ** 3) * 6.2832) / o.sr); const x = denso >= 1 || s.n() < denso * (0.15 + u) ? s.n() * 2 - 1 : 0; lp += (x - lp) * k; b[i] = lp * e * Math.min(1, t / 0.008); }
    for (const [t, g] of ecos) { const j = o.n(t * (1 + (lado ? 0.045 : -0.03) + (s.n() - 0.5) * 0.02)); if (j < N) { const m = o.n(0.0016 + t * 0.012); for (let i = 0; i < m && j + i < N; i++) b[j + i] += g * (s.n() * 2 - 1) * (1 - i / m) * 1.4; } }
    if (ressoa.length) { const c = b.slice(); o.ressoar(b, 0, c, ressoa, 1); } o.filtro(b, 'alta', 70 / grave); let en = 0; for (const v of b) en += v * v; const g = 0.5 / Math.sqrt(en || 1); for (let i = 0; i < N; i++) b[i] *= g; const f = o.n(seg * 0.15); for (let i = 0; i < f; i++) b[N - 1 - i] *= i / f; return b;
  });
}
const L = (op) => ({ n: 1, sr: 32000, cru: true, grupo: 'sala', vol: 1, faz: (o) => sala(o, op) });
/** molhado: quanto do som vai para a sala */
export const IMPULSOS = {
  comodo: L({ seg: 0.42, pre: 0.003, brilho: 0.35, corte: 3800, ecos: [[0.006, 0.7], [0.011, 0.55], [0.017, 0.4], [0.026, 0.25]] }),
  banheiro: L({ seg: 0.75, pre: 0.002, brilho: 0.8, corte: 9000, ecos: [[0.004, 0.8], [0.008, 0.7], [0.013, 0.6], [0.02, 0.4]], ressoa: [[310, 0.12, 0.02], [470, 0.1, 0.015]] }),
  corredor: L({ seg: 0.95, pre: 0.004, brilho: 0.5, corte: 5200, ecos: [[0.008, 0.6], [0.03, 0.55], [0.058, 0.45], [0.089, 0.32], [0.121, 0.22]] }),
  salao: L({ seg: 1.5, pre: 0.012, brilho: 0.45, corte: 4800, ecos: [[0.018, 0.5], [0.031, 0.42], [0.049, 0.32]] }),
  igreja: L({ seg: 3.4, pre: 0.026, brilho: 0.4, corte: 4200, ecos: [[0.035, 0.45], [0.061, 0.4], [0.094, 0.3], [0.14, 0.2]], grave: 1.5 }),
  /** Saguão de aeroporto: chão de granito, vidro alto; a parede do fundo devolve o passo quase um terço de segundo depois */
  saguao: L({ seg: 3.9, pre: 0.04, brilho: 0.5, corte: 4600, ecos: [[0.052, 0.4], [0.087, 0.34], [0.151, 0.3], [0.312, 0.34], [0.545, 0.17]], grave: 1.4 }),
  tunel: L({ seg: 2.8, pre: 0.006, brilho: 0.35, corte: 3400, ecos: [[0.012, 0.7], [0.041, 0.6], [0.083, 0.5], [0.127, 0.42], [0.21, 0.3], [0.33, 0.2]], grave: 1.6, ressoa: [[118, 0.4, 0.018], [236, 0.25, 0.01]] }),
  subsolo: L({ seg: 1.9, pre: 0.008, brilho: 0.4, corte: 3200, ecos: [[0.014, 0.6], [0.037, 0.5], [0.066, 0.35]], grave: 1.4 }),
  beco: L({ seg: 0.85, pre: 0.006, brilho: 0.55, corte: 5200, denso: 0.5, ecos: [[0.009, 0.8], [0.019, 0.7], [0.031, 0.55], [0.047, 0.42], [0.07, 0.3], [0.098, 0.2]] }),
  rua: L({ seg: 1.25, pre: 0.03, brilho: 0.35, corte: 3200, denso: 0.2, ecos: [[0.045, 0.55], [0.083, 0.45], [0.131, 0.32], [0.21, 0.22]] }),
  campo: L({ seg: 2.1, pre: 0.16, brilho: 0.15, corte: 1300, denso: 0.12, ecos: [[0.34, 0.35], [0.71, 0.25], [1.15, 0.16]] }),
  mato: L({ seg: 0.7, pre: 0.02, brilho: 0.15, corte: 2200, denso: 0.5, ecos: [[0.028, 0.25], [0.052, 0.2]] }),
};
