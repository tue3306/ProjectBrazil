// Bancada de síntese: tudo aqui é conta em cima de amostras. Não usa Web Audio, então roda no operário, na página e no Node.
import { Sorteio, mistura } from '../../core/sementes.js';
export const DOIS_PI = Math.PI * 2;
export const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
export const semitom = (n) => 2 ** (n / 12);
/** Nota MIDI para Hz (69 = 440 Hz). */
export const hz = (nota) => 440 * 2 ** ((nota - 69) / 12);

/** Curva por pontos [[t, v], ...]. suave: junta com cosseno em vez de reta. Devolve função de t. */
export function curva(pontos, suave = false) {
  return (t) => {
    if (t <= pontos[0][0]) return pontos[0][1];
    for (let i = 1; i < pontos.length; i++) if (t <= pontos[i][0]) { const [a, va] = pontos[i - 1], [b, vb] = pontos[i]; let u = b > a ? (t - a) / (b - a) : 1; if (suave) u = u * u * (3 - 2 * u); return va + (vb - va) * u; }
    return pontos[pontos.length - 1][1];
  };
}

/** Uma gravação em construção: guarda a taxa, o sorteio e as ferramentas. */
export class Bancada {
  constructor(sr, semente) { this.sr = sr; this.s = new Sorteio(typeof semente === 'number' ? semente : mistura(...[].concat(semente))); }
  n(seg) { return Math.max(1, Math.round(seg * this.sr)); }
  vazio(seg) { return new Float32Array(this.n(seg)); }
  entre(a, b) { return a + (b - a) * this.s.n(); }
  /** Sorteio em torno de v, com desvio relativo d. */
  perto(v, d = 0.1) { return v * (1 + (this.s.n() * 2 - 1) * d); }
  // ---- fontes -------------------------------------------------------------------------------------------------
  branco(seg, g = 1) { const b = this.vazio(seg), s = this.s; for (let i = 0; i < b.length; i++) b[i] = (s.n() * 2 - 1) * g; return b; }
  rosa(seg, g = 1) {
    const b = this.vazio(seg), s = this.s; let a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0, a6 = 0;
    for (let i = 0; i < b.length; i++) { const w = s.n() * 2 - 1; a0 = 0.99886 * a0 + w * 0.0555179; a1 = 0.99332 * a1 + w * 0.0750759; a2 = 0.969 * a2 + w * 0.153852; a3 = 0.8665 * a3 + w * 0.3104856; a4 = 0.55 * a4 + w * 0.5329522; a5 = -0.7616 * a5 - w * 0.016898; b[i] = (a0 + a1 + a2 + a3 + a4 + a5 + a6 + w * 0.5362) * 0.18 * g; a6 = w * 0.115926; }
    return b;
  }
  marrom(seg, g = 1) { const b = this.vazio(seg), s = this.s; let v = 0; for (let i = 0; i < b.length; i++) { v = v * 0.997 + (s.n() * 2 - 1) * 0.06; b[i] = v * g; } return b; }
  /** Vagueio lento e suave de -1 a 1, com nós a cada 1/taxa segundos. fecha: termina onde começou (para laço). */
  vagueio(seg, taxa, fecha = false) {
    const b = this.vazio(seg), nos = Math.max(2, Math.round(seg * taxa)), v = Array.from({ length: nos + 2 }, () => this.s.n() * 2 - 1); if (fecha) { v[nos] = v[0]; v[nos + 1] = v[1]; }
    for (let i = 0; i < b.length; i++) { const p = (i / b.length) * nos, k = Math.floor(p), u = p - k, w = u * u * (3 - 2 * u); b[i] = v[k] + (v[k + 1] - v[k]) * w; } return b;
  }
  /** f: número ou função de t. forma: 'seno'|'serra'|'quadrada'|'triangulo' */
  tom(seg, f, g = 1, forma = 'seno', fase = 0) {
    const b = this.vazio(seg), fn = typeof f === 'function'; let p = fase, inc = fn ? 0 : f / this.sr;
    for (let i = 0; i < b.length; i++) { if (fn && !(i & 7)) inc = f(i / this.sr) / this.sr; const q = p - Math.floor(p); let v;
      if (forma === 'seno') v = Math.sin(DOIS_PI * q); else if (forma === 'triangulo') v = 4 * Math.abs(q - 0.5) - 1; else { v = forma === 'serra' ? 2 * q - 1 : q < 0.5 ? 1 : -1; const pb = (x) => (x < inc ? 2 * (x / inc) - (x / inc) ** 2 - 1 : x > 1 - inc ? ((x - 1) / inc) ** 2 + 2 * ((x - 1) / inc) + 1 : 0); v -= forma === 'serra' ? pb(q) : -pb(q) + pb((q + 0.5) % 1); }
      b[i] = v * g; p += inc; } return b;
  }
  // ---- formas -------------------------------------------------------------------------------------------------
  /** Multiplica pela curva de pontos [[t, v], ...] em segundos, ou por uma função de t. */
  env(b, pontos, suave = true) { const f = typeof pontos === 'function' ? pontos : curva(pontos, suave); let v = f(0), alvo = v; for (let i = 0; i < b.length; i += 32) { v = alvo; alvo = f((i + 32) / this.sr); const m = Math.min(32, b.length - i); for (let j = 0; j < m; j++) b[i + j] *= v + ((alvo - v) * j) / 32; } return b; }
  /** Ataque curto e queda exponencial (t60 em segundos). */
  perc(b, ataque, t60, em = 0) { const i0 = this.n(em) - 1, na = Math.max(1, ataque * this.sr), k = Math.exp(-6.91 / (t60 * this.sr)); let v = 1; for (let i = 0; i < b.length; i++) { const j = i - Math.max(0, i0); if (j < 0) { b[i] = 0; continue; } if (j < na) b[i] *= j / na; else { v *= k; b[i] *= v; } } return b; }
  /** Bordas sem estalo. */
  bordas(b, entra = 0.002, sai = 0.01) { const a = Math.min(b.length, this.n(entra)), z = Math.min(b.length, this.n(sai)); for (let i = 0; i < a; i++) b[i] *= i / a; for (let i = 0; i < z; i++) b[b.length - 1 - i] *= i / z; return b; }
  /** Num laço (anel) o filtro já entra embalado pelo fim do som: a emenda não estala */
  #antes(b) { return this.anel && b.length > this.sr * 2 ? b.length - Math.floor(this.sr * 0.9) : b.length; }
  // ---- filtros ------------------------------------------------------------------------------------------------
  /** Biquad fixo. tipo: 'baixa'|'alta'|'banda'|'corta'|'pico'|'grave'|'agudo' (dois últimos: prateleira, com db) */
  filtro(b, tipo, f, q = 0.707, db = 0) {
    f = limitar(f, 10, this.sr * 0.47); const w = (DOIS_PI * f) / this.sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (db / 40); let b0, b1, b2, a0, a1, a2;
    if (tipo === 'baixa') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (tipo === 'alta') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (tipo === 'banda') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (tipo === 'corta') { b0 = b2 = 1; b1 = -2 * c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (tipo === 'pico') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; } else { const r = 2 * Math.sqrt(A) * al, s = tipo === 'grave' ? 1 : -1; b0 = A * (A + 1 - s * (A - 1) * c + r); b1 = s * 2 * A * (A - 1 - s * (A + 1) * c); b2 = A * (A + 1 - s * (A - 1) * c - r); a0 = A + 1 + s * (A - 1) * c + r; a1 = -s * 2 * (A - 1 + s * (A + 1) * c); a2 = A + 1 + s * (A - 1) * c - r; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let z1 = 0, z2 = 0; for (let i = this.#antes(b); i < b.length; i++) { const x = b[i], y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; } for (let i = 0; i < b.length; i++) { const x = b[i], y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; b[i] = y; } return b;
  }
  /** Filtro que anda: f e q são funções de t (ou número). tipo: 'baixa'|'alta'|'banda' */
  varrer(b, tipo, f, q = 0.8) {
    const ff = typeof f === 'function' ? f : () => f, qq = typeof q === 'function' ? q : () => q; let s1 = 0, s2 = 0, g = 0, k = 1, a1 = 0, a2 = 0, a3 = 0;
    const N = b.length, pre = this.#antes(b); for (let j = pre - N; j < N; j++) { const i = j < 0 ? j + N : j; if (!(i & 15) || j === pre - N) { const t = i / this.sr; g = Math.tan((Math.PI * limitar(ff(t), 15, this.sr * 0.45)) / this.sr); k = 1 / qq(t); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; } const v3 = b[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; if (j >= 0) b[i] = tipo === 'baixa' ? v2 : tipo === 'banda' ? v1 * k : b[i] - k * v1 - v2; } return b;
  }
  banda(b, de, ate) { return this.filtro(this.filtro(b, 'alta', de), 'baixa', ate); }
  // ---- montagem -----------------------------------------------------------------------------------------------
  /** Soma src em dest a partir de `em` segundos. vel: velocidade de leitura. volta: o que passar do fim entra no começo (laço sem emenda). */
  somar(dest, src, em = 0, g = 1, { vel = 1, volta = false } = {}) {
    const i0 = Math.round(em * this.sr), N = dest.length;
    if (vel === 1) { for (let i = 0; i < src.length; i++) { let j = i0 + i; if (j >= N) { if (!volta) break; j %= N; } if (j >= 0) dest[j] += src[i] * g; } return dest; }
    const m = Math.floor((src.length - 1) / vel); for (let i = 0; i < m; i++) { let j = i0 + i; if (j >= N) { if (!volta) break; j %= N; } const p = i * vel, k = p | 0; if (j >= 0) dest[j] += (src[k] + (src[k + 1] - src[k]) * (p - k)) * g; } return dest;
  }
  /** Corpo que ressoa: modos [[Hz, t60 s, ganho], ...]. contato: duração da batida (curta = duro e brilhante). chiado 0..1: aspereza da batida. */
  modal(dest, em, modos, { g = 1, contato = 0.0008, chiado = 0.25, solta = 0.03, forca = 0.25, volta = false } = {}) {
    const sr = this.sr, s = this.s, ne = Math.max(1, Math.round(contato * sr)), exc = new Float32Array(ne); let soma = 0; for (let i = 0; i < ne; i++) { const e = Math.sin((Math.PI * (i + 0.5)) / ne); exc[i] = e * (1 - chiado + chiado * (s.n() * 2 - 1) * 2); soma += e; } for (let i = 0; i < ne; i++) exc[i] /= soma;
    const i0 = Math.round(em * sr), N = dest.length;
    for (const [f0, t60, a0] of modos) { const f = f0 * (1 + (s.n() * 2 - 1) * solta); if (f > sr * 0.45 || f < 15) continue; const a = a0 * g * (1 - forca * s.n()), r = Math.exp(-6.91 / (t60 * sr)), w = (DOIS_PI * f) / sr, c = 2 * r * Math.cos(w), r2 = r * r, k = Math.sin(w) * a, m = Math.ceil(t60 * sr * 1.05) + ne; let y1 = 0, y2 = 0; for (let i = 0; i < m; i++) { let j = i0 + i; if (j >= N) { if (!volta) break; j %= N; } const y = (i < ne ? exc[i] * k : 0) + c * y1 - r2 * y2; y2 = y1; y1 = y; if (j >= 0) dest[j] += y; } }
    return dest;
  }
  /** Bolha de ar na água: seno que cai e sobe de tom. Base de todo som molhado. */
  bolha(dest, em, f, g = 1, sobe = 0.12, { volta = false, dura = 1 } = {}) {
    const sr = this.sr, raio = 3 / f, d = (0.13 / raio + 0.0072 * raio ** -1.5) / dura, i0 = Math.round(em * sr), m = Math.min(sr, Math.ceil((5.5 / d) * sr)), N = dest.length, k = Math.exp(-d / sr), sg = sobe * 0.3 * d; let p = 0, e = 1; const sobeN = Math.max(4, Math.round(Math.max(0.0012, 0.55 / f) * sr));
    for (let i = 0; i < m; i++) { let j = i0 + i; if (j >= N) { if (!volta) break; j %= N; } p += (f * (1 + (sg * i) / sr)) / sr; e *= k; if (j >= 0) dest[j] += Math.sin(DOIS_PI * p) * e * g * (i < sobeN ? i / sobeN : 1); } return dest;
  }
  /** Chuva de grãos de ruído filtrado: brita, folha, faísca, respingo. onde(u 0..1) escolhe o instante; padrão uniforme. */
  graos(dest, { de = 0, ate, qtd, f = [2000, 6000], q = [1.5, 5], dur = [0.002, 0.008], g = [0.2, 1], onde, volta = false }) {
    const sr = this.sr, s = this.s, N = dest.length;
    for (let k = 0; k < qtd; k++) { const t = de + (ate - de) * (onde ? onde(s.n()) : s.n()), fr = f[0] * (f[1] / f[0]) ** s.n(), qq = this.entre(...q), d = this.entre(...dur), a = this.entre(...g) * (0.4 + 0.6 * s.n()), i0 = Math.round(t * sr), m = Math.max(3, Math.round(d * 5 * sr)), kq = Math.exp(-1 / (d * sr)); const w = (DOIS_PI * Math.min(fr, sr * 0.45)) / sr, al = Math.sin(w) / (2 * qq), a0 = 1 + al, b0 = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0; let e = a * Math.sqrt(qq) * 1.6, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < m; i++) { let j = i0 + i; if (j >= N) { if (!volta) break; j %= N; } const x = (s.n() * 2 - 1) * e; e *= kq; const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; if (j >= 0) dest[j] += y; } } return dest;
  }
  /** Prende e solta: rangido. taxa(t) em trancos por segundo; cada tranco excita os modos. irregular 0..1. */
  atrito(dest, em, seg, taxa, modos, { g = 1, irregular = 0.35, env = () => 1, contato = 0.0006 } = {}) {
    const sr = this.sr, s = this.s, exc = this.vazio(seg); let t = 0; while (t < seg) { const i = Math.round(t * sr), a = env(t / seg) * (0.5 + 0.5 * s.n()); const m = Math.max(1, Math.round(contato * sr)); for (let j = 0; j < m && i + j < exc.length; j++) exc[i + j] += a * Math.sin((Math.PI * (j + 0.5)) / m); t += Math.max(0.0008, (1 + (s.n() * 2 - 1) * irregular) / Math.max(1, taxa(t))); }
    return this.ressoar(dest, em, exc, modos, g);
  }
  /** O mesmo rangido com o ganho na medida do modal: 1 aqui pesa como uma batida de 1 lá. */
  raspar(dest, em, seg, taxa, modos, op = {}) { const m = Math.max(1, Math.round((op.contato ?? 0.0006) * this.sr)); return this.atrito(dest, em, seg, taxa, modos, { ...op, g: ((op.g ?? 1) * Math.PI) / (2 * m) }); }
  /** Passa um som qualquer pelos modos de um corpo e soma em dest. */
  ressoar(dest, em, exc, modos, g = 1) {
    const sr = this.sr, i0 = Math.round(em * sr), N = dest.length; for (const [f, t60, a] of modos) { if (f > sr * 0.45) continue; const r = Math.exp(-6.91 / (t60 * sr)), w = (DOIS_PI * f) / sr, c = 2 * r * Math.cos(w), r2 = r * r, k = Math.sin(w) * a * g; let y1 = 0, y2 = 0; const m = Math.min(N - i0, exc.length + Math.ceil(t60 * sr)); for (let i = 0; i < m; i++) { const y = (i < exc.length ? exc[i] * k : 0) + c * y1 - r2 * y2; y2 = y1; y1 = y; dest[i0 + i] += y; } } return dest;
  }
  /** Corda dedilhada (Karplus-Strong estendido). brilho 0..1, pega 0..1 (onde o dedo puxa), t60 em segundos. */
  corda(seg, f, { brilho = 0.5, pega = 0.18, t60 = 3, dura = 0.5, zumbido = 0 } = {}) {
    const sr = this.sr, s = this.s, b = this.vazio(seg), P = sr / f, a = limitar(1 - brilho * 0.55, 0.42, 0.98) * 0.5, Lf = P - a, L = Math.max(2, Math.floor(Lf - 0.2)), fr = Lf - L, ap = (1 - fr) / (1 + fr), linha = new Float32Array(L), ro = 10 ** ((-3 * P) / (sr * t60));
    let lp = 0; const kk = 0.15 + 0.8 * dura; for (let i = 0; i < L; i++) { lp += ((s.n() * 2 - 1) - lp) * kk; linha[i] = lp; } const dp = Math.max(1, Math.round(L * pega)), cr = linha.slice(); for (let i = 0; i < L; i++) linha[i] = cr[i] - cr[(i - dp + L) % L]; let med = 0; for (const v of linha) med += v; med /= L; for (let i = 0; i < L; i++) linha[i] -= med;
    let j = 0, ant = 0, apx = 0, apy = 0; for (let i = 0; i < b.length; i++) { const x = linha[j]; b[i] = x; let y = (x * (1 - a) + ant * a) * ro; ant = x; if (zumbido && y > 0.12) y -= (y - 0.12) * zumbido; const z = ap * y + apx - ap * apy; apx = y; apy = z; linha[j] = z; if (++j >= L) j = 0; } return b;
  }
  // ---- acabamento ---------------------------------------------------------------------------------------------
  saturar(b, k = 1.5) { const n = Math.tanh(k); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k) / n; return b; }
  /** Tira o que é grave demais para ouvir (menos de 20 Hz) e leva o pico ao valor pedido. */
  normal(b, pico = 0.9) { const R = Math.exp((-DOIS_PI * 16) / this.sr); let x1 = 0, y = 0, p = 0; for (let i = 0; i < b.length; i++) { const x = b[i]; y = x - x1 + R * y; x1 = x; b[i] = y; const a = y < 0 ? -y : y; if (a > p) p = a; } if (p > 1e-9) { const g = pico / p; for (let i = 0; i < b.length; i++) b[i] *= g; } return b; }
  /** Emenda o fim no começo com cruzamento de potência igual; devolve um trecho mais curto que repete sem estalo. */
  laco(b, cruza = 0.5) { const c = this.n(cruza), m = b.length - c, r = b.slice(0, m); for (let i = 0; i < c; i++) { const u = i / c; r[i] = b[i] * Math.sin((u * Math.PI) / 2) + b[m + i] * Math.cos((u * Math.PI) / 2); } return r; }
  /** Sala minúscula: poucas reflexões curtas, para tirar o som do vácuo. */
  sala(b, tam = 0.006, g = 0.35) { const r = b.slice(); for (let k = 0; k < 6; k++) { const d = this.n(tam * (1 + k * 0.83) * this.entre(0.8, 1.2)), a = g * 0.72 ** k * (k & 1 ? -1 : 1); for (let i = d; i < b.length; i++) r[i] += b[i - d] * a; } return r; }
  /** Embaralha dois lados a partir de um: abre o estéreo de um laço. */
  abrir(b, largura = 0.3) { const d1 = this.n(0.011), d2 = this.n(0.017), e = b.slice(), d = b.slice(), N = b.length; for (let i = 0; i < N; i++) { e[i] += b[(i - d1 + N) % N] * largura; d[i] += b[(i - d2 + N) % N] * largura; } return [e, d]; }
  /** Som vindo de um lado (-1..1), somado num par estéreo, com diferença de tempo entre as orelhas. */
  porLado(par, src, em, g, pan, volta = false) { const a = ((pan + 1) * Math.PI) / 4, atraso = Math.abs(pan) * 0.0005; this.somar(par[0], src, em + (pan > 0 ? atraso : 0), g * Math.cos(a) * 1.2, { volta }); this.somar(par[1], src, em + (pan < 0 ? atraso : 0), g * Math.sin(a) * 1.2, { volta }); }
}

/** Medidas de uma gravação, usadas nos testes e na página de prova. */
export function medir(b, sr) {
  let pico = 0, soma2 = 0, soma = 0, ruim = 0; for (let i = 0; i < b.length; i++) { const v = b[i]; if (!Number.isFinite(v)) { ruim++; continue; } const a = Math.abs(v); if (a > pico) pico = a; soma2 += v * v; soma += v; }
  return { ruim, pico, rms: Math.sqrt(soma2 / b.length), desvio: soma / b.length, seg: b.length / sr, centro: centroide(b, sr) };
}
/** FFT real simples (potência de 2) → módulo de cada raia. */
export function espectro(b, ini, N, janela = true) {
  const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (b[ini + i] || 0) * (janela ? 0.5 - 0.5 * Math.cos((DOIS_PI * i) / N) : 1);
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
  for (let len = 2; len <= N; len <<= 1) { const ang = -DOIS_PI / len, h = len >> 1; for (let k = 0; k < h; k++) { const wr = Math.cos(ang * k), wi = Math.sin(ang * k); for (let i = k; i < N; i += len) { const xr = re[i + h] * wr - im[i + h] * wi, xi = re[i + h] * wi + im[i + h] * wr; re[i + h] = re[i] - xr; im[i + h] = im[i] - xi; re[i] += xr; im[i] += xi; } } }
  const m = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) m[i] = Math.hypot(re[i], im[i]); return m;
}
/** Centro de gravidade do espectro em Hz, pesado pela energia de cada trecho. */
export function centroide(b, sr) { const N = 2048; let a = 0, t = 0; const passo = Math.max(N / 2, Math.floor(b.length / 60)); for (let i = 0; i < Math.max(1, b.length - N / 2); i += passo) { const m = espectro(b, i, N); for (let k = 1; k < m.length; k++) { const e = m[k] * m[k]; a += e * ((k * sr) / N); t += e; } } return t ? a / t : 0; }
