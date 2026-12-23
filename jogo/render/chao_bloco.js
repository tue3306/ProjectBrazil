// Lê do mundo um bloco de 32 × 32 com margem e responde às perguntas de quem desenha: altura das quinas, vizinho, parede no trecho.
import { DX, DZ, OPOSTO, PAREDES } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { versaoDe } from '../world/mapas.js';
import { PISO_VISUAL } from './chao_cores.js';
export const B = 32, MARG = 2, S = B + MARG * 2;
export const acaso = (a, b, s = 0) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Ruído suave 0..1 em posição do mundo. */
export function onda(x, z, s = 0) { const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); const m = acaso(a, b, s), n = acaso(a + 1, b, s), o = acaso(a, b + 1, s), r = acaso(a + 1, b + 1, s); return m + (n - m) * p + (o - m) * q + (m - n - o + r) * p * q; }
const LADO_I = [-S, 1, S, -1];
/** Paredes que separam de vez os dois lados (o lance de escada não olha para o outro lado delas). */
const FECHA = PAREDES.map((p, n) => n > 0 && p.nome !== 'vao' && p.nome !== 'nada');

/** Quanto o mundo já envelheceu, 0 no primeiro dia a 1 quando nada mais tem dono: a ferrugem do zinco e da grade sai daqui. */
export const IDADE = { velho: 0 };
export class Bloco {
  constructor(sim, bx, bz) {
    this.sim = sim; this.m = sim.mundo; this.novo = versaoDe(sim.dados) >= 2; this.bx = bx; this.bz = bz; this.x0 = bx * B; this.z0 = bz * B; this.ks = []; this.cam = {}; const m = this.m; IDADE.velho = Math.min(1, Math.max(0, sim.tempo.dia - 1) / sim.dados['balance/mundo'].desgaste.ate_dia);
    for (let z = -MARG; z < B + MARG; z++) for (let x = -MARG; x < B + MARG; x++) {
      const X = this.x0 + x, Z = this.z0 + z; if (X < 0 || Z < 0) continue; const s = m.setor(X, Z); if (!s) continue; const i = (z + MARG) * S + x + MARG, j = (Z - s.z0) * 128 + X - s.x0;
      for (const k of s.ks) { const o = s.camadas[k]; if (Number.isNaN(o.altura[j]) && !o.parede[j]) continue; let c = this.cam[k]; if (!c) { c = this.cam[k] = { h: new Float32Array(S * S).fill(NaN), p: new Uint8Array(S * S), w: new Uint16Array(S * S), a: new Uint8Array(S * S), sala: new Array(S * S).fill(null), gx: null }; this.ks.push(k); } c.h[i] = o.altura[j]; c.p[i] = o.piso[j]; c.w[i] = o.parede[j]; c.a[i] = o.acab[j]; if (o.comodo[j]) c.sala[i] = s.comodos[o.comodo[j]]; if (k === 0 && s.muros && o.parede[j]) { c.muro ??= new Map(); c.topo ??= new Map(); for (let l = 0; l < 4; l++) { const q = s.muros.get(j * 4 + l), y = s.topos.get(j * 4 + l); if (q !== undefined) c.muro.set(i * 4 + l, q); if (y) c.topo.set(i * 4 + l, y); } } if (k === 0 && s.furos?.size && o.parede[j]) for (let l = 0; l < 4; l++) { const q = s.furos.get(j * 4 + l); if (q) (c.furo ??= new Map()).set(i * 4 + l, q); } }
    }
    this.ks.sort((a, b) => a - b); this.alt = new Float32Array(9); this.alt2 = new Float32Array(9);
  }
  i(x, z) { return (z + MARG) * S + x + MARG; }
  predio(sala) { return sala ? this.m.setores.get(sala.setor)?.predios[sala.predio] : null; }
  /** Camada vizinha ligada (até 0,8 m), ou null. */
  ligada(h, j) { let melhor = null, d = 0.8001; for (const k of this.ks) { const e = Math.abs(this.cam[k].h[j] - h); if (e < d) { d = e; melhor = k; } } return melhor; }
  altLigada(h, j) { let v = h, d = 0.8001; for (const k of this.ks) { const a = this.cam[k].h[j], e = Math.abs(a - h); if (e < d) { d = e; v = a; } } return v; }
  /** Camada mais alta da coluna que não passa de h. */
  abaixo(h, j) { let melhor = null, m = -1e9; for (const k of this.ks) { const a = this.cam[k].h[j]; if (a <= h + 1e-3 && a > m) { m = a; melhor = k; } } return melhor; }
  /** Altura do vizinho ligado; NaN se ele é degrau (não puxa a quina de ninguém). Sem vizinho ligado, a própria. */
  #altMacia(h, j) { let v = h, d = 0.8001, m = null; for (const k of this.ks) { const a = this.cam[k].h[j], e = Math.abs(a - h); if (e < d) { d = e; v = a; m = k; } } return m !== null && PISO_VISUAL[this.cam[m].p[j]].degrau ? NaN : v; }
  /**
   * O lance de escada nesta célula: { eixo: 0 leste-oeste | 1 norte-sul, m0, m1 } com a altura nas duas beiradas do eixo (lado menor e lado maior).
   * A beirada é sempre dividida com o vizinho: degrau com degrau, a média; degrau com patamar, a altura do patamar. Assim lance encosta em lance e em patamar sem salto.
   */
  lance(k, i) {
    const c = this.cam[k], h = c.h[i], olhar = (l) => { const j = i + LADO_I[l], kn = this.ligada(h, j); if (kn === null) return null; if (FECHA[this.parede(k, i, l)] || FECHA[this.parede(kn, j, OPOSTO[l])]) return null; return { h: this.cam[kn].h[j], k: kn, deg: !!PISO_VISUAL[this.cam[kn].p[j]].degrau }; };
    let r = null, nota = 0.04; for (let e = 0; e < 2; e++) { const a = olhar(e ? 0 : 3), b = olhar(e ? 2 : 1); const s = ((b ? b.h : h) - (a ? a.h : h)) / (a && b ? 2 : 1); if (Math.abs(s) < 0.04) continue; const n = Math.abs(s) + (a?.deg && Math.abs(a.h - h) > 0.02 ? 0.5 : 0) + (b?.deg && Math.abs(b.h - h) > 0.02 ? 0.5 : 0); if (n > nota + 0.01) { nota = n; r = { eixo: e, a, b }; } }
    if (!r) return null; const beira = (q) => (q ? (q.deg ? (h + q.h) / 2 : q.h) : NaN); let m0 = beira(r.a), m1 = beira(r.b); if (Number.isNaN(m0)) m0 = 2 * h - m1; if (Number.isNaN(m1)) m1 = 2 * h - m0;
    // lance curto entre dois pisos planos (escada de casa): os degraus se dividem por igual no lance todo
    const dx = r.eixo ? 0 : 1, X = this.x0 + (i % S) - MARG, Z = this.z0 + ((i / S) | 0) - MARG; const ir = (s) => { let x = X, z = Z, y = h, n = 0; while (n < 5) { x += dx * s; z += (1 - dx) * s; const q = this.m.camadaPerto(x, z, y); if (q === NADA) return null; const a = this.m.altura(x, z, q); if (Number.isNaN(a)) return null; if (!PISO_VISUAL[this.m.piso(x, z, q)]?.degrau) return { n, h: a }; if (Math.abs(a - y) < 0.05) return null; y = a; n++; } return null; };
    const f0 = ir(-1), f1 = f0 && ir(1); let pe = Math.min(m0, m1); if (f1 && f0.n + f1.n < 5) { const t = f0.n + f1.n + 1, g = (f1.h - f0.h) / t; const a = f0.h + g * f0.n; if (Math.abs(a + g / 2 - h) < 0.36) { m0 = a; m1 = a + g; } pe = Math.min(f0.h, f1.h); } return Math.abs(m1 - m0) < 0.03 ? null : { eixo: r.eixo, m0, m1, pe };
  }
  /** Altura do chão desenhado nas duas pontas de um lado da célula: muro, cerca e corrimão seguem esta linha, sem quebra entre uma célula e a outra. */
  pontasDoLado(k, i, l) {
    const h = this.cam[k].h[i]; if (k === 0 && !this.cam[k].sala[i] && !PISO_VISUAL[this.cam[k].p[i]].degrau) { if (this.quinas(k, i, this.alt2)) return [h, h]; const q = this.alt2; return l === 0 ? [q[0], q[2]] : l === 2 ? [q[6], q[8]] : l === 1 ? [q[2], q[8]] : [q[0], q[6]]; }
    if (!PISO_VISUAL[this.cam[k].p[i]].degrau) return [h, h]; const t = this.lance(k, i); if (!t) return [h, h]; if ((l % 2 === 1) === (t.eixo === 1)) return [t.m0, t.m1]; const y = l === 1 || l === 2 ? t.m1 : t.m0; return [y, y];
  }
  plana(k, i) { const c = this.cam[k]; if (this.novo && k === -1 && c.sala[i]?.tipo === 'tunel') return !!PISO_VISUAL[c.p[i]].degrau; /* pista enterrada desce em rampa, como a de fora: sem isto cada célula vira um degrauzinho e o asfalto parece ladrilho */ return k !== 0 || !!c.sala[i] || !!PISO_VISUAL[c.p[i]].degrau; }
  /** Nove alturas da célula, iguais ao que o corpo pisa (mundo.alturaSuave). Devolve true quando é toda plana. */
  quinas(k, i, r = this.alt) {
    const h = this.cam[k].h[i], ponte = this.novo && k > 0 && !this.cam[k].sala[i] && !PISO_VISUAL[this.cam[k].p[i]].degrau; if (!ponte && this.plana(k, i)) { r.fill(h); return true; }
    // quem encosta em degrau fica reto até a beirada (patamar plano): é o lance que vem até ele, nunca o contrário
    const v = ponte ? (d) => this.#altPonte(h, i + d) : (d) => this.#altMacia(h, i + d), n = v(-S), s = v(S), o = v(-1), l = v(1); const canto = (a, b, c) => { let t = h, q = 1; if (a === a) { t += a; q++; } if (b === b) { t += b; q++; } if (c === c) { t += c; q++; } return t / q; };
    r[4] = h; r[1] = n === n ? (h + n) / 2 : h; r[7] = s === s ? (h + s) / 2 : h; r[3] = o === o ? (h + o) / 2 : h; r[5] = l === l ? (h + l) / 2 : h; r[0] = canto(n, o, v(-S - 1)); r[2] = canto(n, l, v(-S + 1)); r[6] = canto(s, o, v(S - 1)); r[8] = canto(s, l, v(S + 1));
    for (let q = 0; q < 9; q++) if (Math.abs(r[q] - h) > 0.004) return false; r.fill(h); return true;
  }
  /** Vizinho no mesmo tabuleiro de ponte ou viaduto: só emenda o que é rampa de pista (até 12 cm por metro); laje e beiral mais altos ficam retos. */
  #altPonte(h, j) { const folga = this.tombo?.(j) ? 0.8 : 0.12; /* laje de ponte caída: a rampa é íngreme e lisa, não é arquibancada */ for (let n = this.ks.length - 1; n >= 0; n--) { const c = this.cam[this.ks[n]], a = c.h[j]; if (Math.abs(a - h) <= folga && !c.sala[j] && !PISO_VISUAL[c.p[j]].degrau) return a; } return h; }
  /** Inclinação no meio da célula (para a normal lisa). */
  #rampa(k) { const c = this.cam[k]; if (c.gx) return c; c.gx = new Float32Array(S * S); c.gz = new Float32Array(S * S); if (k !== 0) return c; for (let z = 1; z < S - 1; z++) for (let x = 1; x < S - 1; x++) { const i = z * S + x, h = c.h[i]; if (Number.isNaN(h) || this.plana(k, i)) continue; c.gx[i] = (this.altLigada(h, i + 1) - this.altLigada(h, i - 1)) / 2; c.gz[i] = (this.altLigada(h, i + S) - this.altLigada(h, i - S)) / 2; } return c; }
  /** Normal no ponto q (0..8) da célula. */
  normal(k, i, q, n) { const c = this.#rampa(k); const dx = (q % 3) - 1, dz = ((q / 3) | 0) - 1; let gx = c.gx[i], gz = c.gz[i], t = 1; const h = c.h[i]; const soma = (j) => { if (Math.abs(c.h[j] - h) <= 0.8) { gx += c.gx[j]; gz += c.gz[j]; t++; } }; if (dx) soma(i + dx); if (dz) soma(i + dz * S); if (dx && dz) soma(i + dx + dz * S); gx /= t; gz /= t; const l = 1 / Math.hypot(gx, 1, gz); n[0] = -gx * l; n[1] = l; n[2] = -gz * l; return n; }
  inclinacao(k, i) { const c = this.#rampa(k); return Math.hypot(c.gx[i], c.gz[i]); }
  parede(k, i, lado) { return (this.cam[k].w[i] >> (lado * 4)) & 15; }
  /** Parede no trecho deitado (linha z, de x a x+1) e em pé (linha x, de z a z+1), vista pelos dois lados. */
  trechoH(k, x, z) { if (x < -1 || z < -1 || x > B || z > B + 1) return 0; const w = this.cam[k].w, i = this.i(x, z); return (w[i] & 15) || ((w[i - S] >> 8) & 15); }
  trechoV(k, x, z) { if (x < -1 || z < -1 || x > B + 1 || z > B) return 0; const w = this.cam[k].w, i = this.i(x, z); return ((w[i] >> 12) & 15) || ((w[i - 1] >> 4) & 15); }
  /** Quanto escurece a quina (vx, vz) do chão: paredes altas que chegam nela. */
  canto(k, vx, vz) { let n = 0; for (const t of [this.trechoH(k, vx - 1, vz), this.trechoH(k, vx, vz), this.trechoV(k, vx, vz - 1), this.trechoV(k, vx, vz)]) if (t && PAREDES[t].alt >= 1 && t !== 8 && t !== 9 && t !== 10) n++; return n ? 1 - 0.1 * n - 0.1 : 1; }
}
export { LADO_I, DX, DZ, OPOSTO };
