// Ruas locais do mapa novo. A malha é de 64 m, mas ninguém abre rua onde ela não serve: cada trecho pergunta pela ladeira, pela água, pela linha do trem e pela avenida ao lado.
// Trecho que corria grudado na avenida some, rua que morria no nada volta até a esquina anterior, e a que sobra sem saída ganha espaço de manobra.
// malhaDe(terreno).doSetor(sx, sz) → trechos de rua; .quadras(sx, sz) → quarteirões com os lados que têm rua de verdade.
import { TAM } from '../tabelas.js';
import { mistura } from '../../core/sementes.js';
const P = 64, N = 9, Q = P / (N - 1), CAIXA = 48; const fixo = (...p) => mistura(...p) / 4294967296;
/** Cada região de malha diz quais setores têm rua no meio e a largura dela: { jeito(sx, sz) → { x, z }, largura(emX, c) → { larg, calc }, costa }. */
/** Campo e mata: a rua da beira do bairro passa meio lá, meio cá. */
export const BEIRA = new Set(['cerrado', 'serra_mata', 'rural']); const MATO = { mato: true, costa: 0 };
const REGRAS = {}; export const temMalha = (regiao) => !!REGRAS[regiao]; export const registrarMalha = (regiao, r) => { REGRAS[regiao] = r; };
const malhas = new WeakMap(); export const malhaDe = (terreno) => { let m = malhas.get(terreno); if (!m) malhas.set(terreno, (m = new Malha(terreno))); return m; };
/** Rua principal da malha: uma a cada 384 m, mais larga e com faixa no meio. É ela que cruza a linha do trem. */
export const coletora = (c) => c % 384 === 0;

class Malha {
  constructor(t) { this.t = t; this.trechos = new Map(); this.vivas = new Map(); this.jeitos = new Map(); this.pontos = new Map(); for (const l of t.linhas) for (let i = 0; i < l.xs.length; i++) { const k = ((l.xs[i] / CAIXA) | 0) + ((l.zs[i] / CAIXA) | 0) * 256; let g = this.pontos.get(k); if (!g) this.pontos.set(k, (g = [])); g.push(l, i); } }
  /** A via principal mais perto, no nível do chão: { l, d, cos, lado } (cos: 1 quando ela corre na direção da rua). */
  via(x, z, emX, so) {
    let m = null, md = 60; const a = (x / CAIXA) | 0, b = (z / CAIXA) | 0; for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { const g = this.pontos.get(i + j * 256); if (g) for (let q = 0; q < g.length; q += 2) { const l = g[q], n = g[q + 1]; if (so && !so(l)) continue; const d = Math.abs(l.xs[n] - x) + Math.abs(l.zs[n] - z) > 90 ? 99 : Math.hypot(l.xs[n] - x, l.zs[n] - z); if (d >= md + 4) continue; const e = Math.min(n, l.xs.length - 2), dx = l.xs[e + 1] - l.xs[e], dz = l.zs[e + 1] - l.zs[e], c = Math.hypot(dx, dz) || 1; const t = Math.max(0, Math.min(1, ((x - l.xs[e]) * dx + (z - l.zs[e]) * dz) / (c * c))), px = x - l.xs[e] - dx * t, pz = z - l.zs[e] - dz * t, r = Math.hypot(px, pz); if (r >= md) continue; const s = l.c[e] + c * t; if (l.tuneis.some((u) => s > u.s0 - 4 && s < u.s1 + 4)) continue; md = r; m = { l, d: r, s, cos: Math.abs(emX ? dx : dz) / c, lado: dx * pz - dz * px }; } } return m;
  }
  regra(x, z) { return REGRAS[this.t.regiao(x, z)]; }
  /** O que há daquele lado da rua: bairro, mato que aceita a beira dela, ou null. */
  #lado(x, z) { const n = this.t.regiao(x, z); return REGRAS[n] || (BEIRA.has(n) ? MATO : null); }
  /** Existe rua desenhada ali? Divisa de setor sempre; no meio, conforme o jeito do setor. */
  #tem(emX, i, j) { const c = emX ? j : i; if (c % 2 === 0) return true; const sx = i >> 1, sz = j >> 1, k = sx + sz * 64; let v = this.jeitos.get(k); if (!v) { const r = REGRAS[this.t.regiao(sx * TAM + 40, sz * TAM + 40)] || REGRAS[this.t.regiao(sx * TAM + 88, sz * TAM + 88)]; this.jeitos.set(k, (v = r?.jeito(sx, sz) || {})); } return emX ? v.x : v.z; }
  /** O trecho de 64 m que sai do nó (i, j): inteiro, ou só a ponta que chega numa via. null: não se abre rua ali. */
  trecho(emX, i, j) {
    const k = (emX ? 1 : 0) + i * 2 + j * 512; let r = this.trechos.get(k); if (r === undefined) { r = i < 0 || j < 0 || i > 95 || j > 127 || !this.#tem(emX, i, j) ? null : this.#medir(emX, i, j); this.trechos.set(k, r); } return r;
  }
  #medir(emX, i, j) {
    const c = (emX ? j : i) * P, a = (emX ? i : j) * P, em = (u, v = 0) => (emX ? [u, c + v] : [c + v, u]); const meio = this.regra(...em(a + 32, 3)) || this.regra(...em(a + 32, -3)); if (!meio) return null; const { larg, calc } = meio.largura(emX, c, ...em(a + 32)), t = larg / 2 + calc; const ok = [], toca = [], hs = []; let junto = 0;
    for (let n = 0; n < N; n++) {
      const u = a + n * Q, [x, z] = em(u), p = this.t.cru(x, z); hs.push(p.h); let bom = !p.agua; const w = n ? (n === N - 1 ? u - 4 : u) : u + 4, l1 = em(w, t - 1), l2 = em(w, -t), r1 = this.#lado(...l1), r2 = this.#lado(...l2); if (!r1 || !r2 || (r1.mato && r2.mato)) bom = false; else if ((r1.mato || r2.mato) && Math.abs(this.t.cru(...l1).h - this.t.cru(...l2).h) > t * 0.5) bom = false; else if (p.costa < Math.max(r1.costa || 0, r2.costa || 0)) bom = false;
      const v = this.via(x, z, emX, (l) => l.via.tipo !== 'trilho'); let na = null; if (v) { const h = v.l.via.larg / 2; if (v.l.id === 'orla' && v.lado < 0 && v.d > h - 1) bom = false; else if (v.l.id === 'rua_da_lagoa' && v.lado > 0 && v.d > h - 1) bom = false; if (v.cos > 0.77 && v.d < v.l.plano + t + 12) junto++; else if (v.d <= h + 3 && v.cos <= 0.77) na = v; }
      const tr = this.via(x, z, emX, (l) => l.via.tipo === 'trilho'); if (tr && tr.d < 9 && !(emX && coletora(c) && tr.cos < 0.77)) bom = false; ok.push(bom); toca.push(na);
    }
    if (junto >= 3) return null; const sobe = (n) => Math.abs(hs[n] - hs[n - 1]) / Q > 0.3; const r = { emX, c, a, larg, calc, regiao: meio, inteiro: false, ini: null, fim: null };
    /** Anda de uma ponta para a outra até onde a rua serve; devolve [até onde, chegou numa via?]. */
    const anda = (de, passo) => { if (!ok[de]) return null; let n = de; while (n + passo >= 0 && n + passo < N && ok[n + passo] && !sobe(passo > 0 ? n + 1 : n)) n += passo; if (n === (passo > 0 ? N - 1 : 0)) return 'inteiro'; for (let m = n; m !== de - passo && Math.abs(m - n) < 2; m -= passo) if (toca[m]) return [this.#boca(emX, c, a + m * Q, passo, toca[m].l), true]; const v = toca[n + passo]; if (v) return [this.#boca(emX, c, a + (n + passo) * Q, passo, v.l), true]; return [a + n * Q, false]; };
    const x = anda(0, 1); if (x === 'inteiro') { r.inteiro = true; return r; } const y = anda(N - 1, -1); if (x) r.ini = { ate: x[0], via: x[1] }; if (y) r.fim = { ate: y[0], via: y[1] }; return x || y ? r : null;
  }
  /** Onde a rua encontra a pista da via: meio metro para dentro dela. */
  #boca(emX, c, u, passo, l) { let e = u - passo * 16; for (let n = 0; n < 34; n++) { const v = this.via(emX ? e : c, emX ? c : e, emX, (q) => q === l); if (v && v.d <= l.via.larg / 2 - 1) return e; e += passo; } return u; }
  /** O nó tem via principal passando em cima? */
  #noVia(i, j) { const v = this.via(i * P, j * P, true, (l) => l.via.tipo !== 'trilho'); return !!v && v.d < v.l.via.larg / 2 + 3; }
  /** Há outra rua (além do trecho k) saindo do nó? volta: quantas vezes já se podou. */
  #sai(i, j, k, volta, firme) { if (this.#noVia(i, j)) return true; for (const [emX, a, b, lado] of [[true, i, j, 'ini'], [true, i - 1, j, 'fim'], [false, i, j, 'ini'], [false, i, j - 1, 'fim']]) { const q = (emX ? 1 : 0) + a * 2 + b * 512; if (q === k) continue; const r = this.vivo(emX, a, b, volta); if (r && (r.inteiro || (firme ? r[lado]?.via : r[lado]))) return true; } return false; }
  /** O trecho depois de podado: o que não leva a lugar nenhum some. volta 4 é a palavra final. */
  vivo(emX, i, j, volta = 4) {
    const r = this.trecho(emX, i, j); if (!r) return null; const k = (emX ? 1 : 0) + i * 2 + j * 512, ch = k * 8 + volta; const g = this.vivas.get(ch); if (g !== undefined) return g; let v = null; const beco = (p, o) => p && (p.via || (Math.abs(p.ate - o) >= 34 && fixo('beco', k, o) < 0.3 && !coletora(r.c)));
    if (!volta) { if (r.inteiro) v = r; else { const ini = beco(r.ini, r.a) ? r.ini : null, fim = beco(r.fim, r.a + P) ? r.fim : null; v = ini || fim ? { ...r, ini, fim } : null; } }
    else { const p = this.vivo(emX, i, j, volta - 1); if (p) { const [a, b] = emX ? [i + 1, j] : [i, j + 1]; if (p.inteiro) v = this.#sai(i, j, k, volta - 1) && this.#sai(a, b, k, volta - 1) ? p : null; else { const ini = p.ini && this.#sai(i, j, k, volta - 1, !p.ini.via) ? p.ini : null, fim = p.fim && this.#sai(a, b, k, volta - 1, !p.fim.via) ? p.fim : null; v = ini || fim ? { ...p, ini, fim } : null; } } }
    this.vivas.set(ch, v); return v;
  }
  /** O cruzamento do nó (i, j): lista de braços { emX, para (sentido em que ele se afasta do nó), c, larg, calc, regiao, i, j, de, ate, tam }, ou null quando são menos de três ou quando a esquina é de uma via principal. */
  no(i, j) {
    if (this.#noVia(i, j)) return null; const l = []; for (const [emX, a, b, lado, para] of [[true, i, j, 'ini', 1], [true, i - 1, j, 'fim', -1], [false, i, j, 'ini', 1], [false, i, j - 1, 'fim', -1]]) { const r = this.vivo(emX, a, b); if (!r || !(r.inteiro || r[lado])) continue; const ate = r.inteiro ? null : r[lado].ate; l.push({ emX, para, c: r.c, larg: r.larg, calc: r.calc, regiao: r.regiao, i: a, j: b, de: ate !== null && para < 0 ? ate : r.a - 4, ate: ate !== null && para > 0 ? ate : r.a + P + 4, tam: ate === null ? P : para > 0 ? ate - r.a : r.a + P - ate }); }
    return l.length > 2 ? l : null;
  }
  /** Meia largura da rua que cruza no nó, para a esquina fechar. */
  #cruza(emX, i, j) { let m = 0; for (const [a, b] of emX ? [[i, j], [i, j - 1]] : [[i, j], [i - 1, j]]) { const r = this.vivo(!emX, a, b); if (r) m = Math.max(m, r.larg / 2); } return m; }
  /** Tudo o que passa pelo setor: [{ emX, c, de, ate, larg, calc, nos: [de, ate] (nó, 'via', 'beco' ou null) }]. */
  doSetor(sx, sz) {
    const l = []; for (const emX of [true, false]) for (let q = 0; q <= 2; q++) for (let n = -1; n <= 2; n++) { const i = emX ? sx * 2 + n : sx * 2 + q, j = emX ? sz * 2 + q : sz * 2 + n, r = this.vivo(emX, i, j); if (!r) continue; const [a, b] = emX ? [i + 1, j] : [i, j + 1], base = { emX, c: r.c, larg: r.larg, calc: r.calc, i, j, regiao: r.regiao }; const e0 = this.#cruza(emX, i, j), e1 = this.#cruza(emX, a, b);
      const fim0 = e0 || this.vivo(emX, emX ? i - 1 : i, emX ? j : j - 1) || this.#noVia(i, j) ? 'no' : 'beco', fim1 = e1 || this.vivo(emX, a, b) || this.#noVia(a, b) ? 'no' : 'beco'; if (r.inteiro) l.push({ ...base, de: r.a - e0, ate: r.a + P + e1, nos: [fim0, fim1] }); else { if (r.ini) l.push({ ...base, de: r.a - e0, ate: r.ini.ate, nos: [fim0, r.ini.via ? 'via' : 'beco'] }); if (r.fim) l.push({ ...base, de: r.fim.ate, ate: r.a + P + e1, nos: [r.fim.via ? 'via' : 'beco', fim1] }); } }
    for (const r of l) { r.de = Math.floor(r.de); r.ate = Math.ceil(r.ate); } return l; // metro inteiro: a Obra anda de célula em célula
  }
  /** Quanto do trecho virou rua (0 a 1) e a meia largura com calçada. */
  #cobre(emX, i, j) { const r = this.vivo(emX, i, j); if (!r) return [0, 0]; const n = r.inteiro ? 1 : ((r.ini ? r.ini.ate - r.a : 0) + (r.fim ? r.a + P - r.fim.ate : 0)) / P; return [n, r.larg / 2 + r.calc]; }
  /** Quarteirões do setor, em metros do mundo: { x0, x1, z0, z1, ruas: [norte, leste, sul, oeste] }. Lado sem rua vai até a divisa e encosta no vizinho. */
  quadras(sx, sz) {
    const I = sx * 2, J = sz * 2, tem = (emX, i, j) => this.#cobre(emX, i, j)[0] > 0.35; const v0 = tem(false, I + 1, J), v1 = tem(false, I + 1, J + 1), h0 = tem(true, I, J + 1), h1 = tem(true, I + 1, J + 1); let l;
    if (!v0 && !v1 && !h0 && !h1) l = [[0, 0, 2, 2]]; else if ((h0 && h1) || ((h0 || h1) && !(v0 && v1))) l = [...(v0 ? [[0, 0, 1, 1], [1, 0, 2, 1]] : [[0, 0, 2, 1]]), ...(v1 ? [[0, 1, 1, 2], [1, 1, 2, 2]] : [[0, 1, 2, 2]])]; else l = [...(h0 ? [[0, 0, 1, 1], [0, 1, 1, 2]] : [[0, 0, 1, 2]]), ...(h1 ? [[1, 0, 2, 1], [1, 1, 2, 2]] : [[1, 0, 2, 2]])];
    return l.map(([a, b, c, d]) => { const lado = (emX, i, j, n) => { let s = 0, t = 0; for (let q = 0; q < n; q++) { const [p, m] = this.#cobre(emX, emX ? i + q : i, emX ? j : j + q); s += p; t = Math.max(t, p > 0.1 ? m : 0); } return [s / n > 0.4, Math.ceil(t)]; }; const n = lado(true, I + a, J + b, c - a), s = lado(true, I + a, J + d, c - a), o = lado(false, I + a, J + b, d - b), e = lado(false, I + c, J + b, d - b); return { x0: (I + a) * P + o[1], x1: (I + c) * P - e[1], z0: (J + b) * P + n[1], z1: (J + d) * P - s[1], ruas: [n[0], e[0], s[0], o[0]] }; });
  }
}
