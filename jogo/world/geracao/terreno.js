// O chão do mapa: altura, água, região e vias de qualquer célula. Função pura de (mapas desenhados à mão, vias, semente).
// criarTerreno(ctx) → { altura(x, z), regiao(x, z), via(x, z), costa(x, z), rio(x, z), ... }
import { TAM, REGIOES, LARGURA, ALTURA_MAPA, ALTURA_ANTIGA, MAPA, divisaSerra, divisaLitoral } from '../tabelas.js';
import { completar, guardarDesenho, L, A, AV } from './desenho.js';   // mapa desenhado: 1 pixel = 4 m; AV: fileiras da metade de cima
import { PATIOS } from './capital_traco.js';
import { praiaRasa, naPonta, alturaDaPonta, arredondar, CAIXA as ENSEADA } from './enseada.js';
import { relevoDeMinas } from './minas_traco.js'; import { relevoDaGaroa } from './garoa_traco.js';
import { mistura } from '../../core/sementes.js';
const G = 16, GL = 384, GA = A / 4, GV = AV / 4;   // manchas suavizadas: 1 célula = 16 m
const R = Object.fromEntries(REGIOES.map((n, i) => [n, i]));
export const NIVEL_LAGO = 52, NIVEL_MAR = 0;
const MARGEM = 6, LADO = TAM + MARGEM * 2;
const MALHA = LADO / 2 + 2;
const PASSO = 6, ALCANCE = 46, CAIXA = 16;

// ---- ruído rápido (o de core/sementes é bom, mas lento para 16 mil células por setor) ---------------------------
const h2 = (a, b, s) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + s) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Ruído suave 0..1. */
export function onda(x, z, s) {
  const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = h2(x0, z0, s), b = h2(x0 + 1, z0, s), c = h2(x0, z0 + 1, s), d = h2(x0 + 1, z0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Número fixo 0..1 para uma célula: serve para espalhar sem guardar estado. */
export const dado = h2;
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
const suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const crista = (x, z, s) => 1 - Math.abs(onda(x, z, s) * 2 - 1);

// ---- preparo do mapa inteiro, uma vez só ------------------------------------------------------------------------
const PLANEJADA = new Uint8Array(REGIOES.length); for (const n of ['superquadras', 'esplanada', 'cidade_satelite', 'sol_da_chapada', 'centro_porto', 'orla', 'morro_da_alvorada', 'minas_vila', 'minas_mina', 'minas_favela', 'garoa_centro', 'garoa_fabril', 'garoa_periferia']) PLANEJADA[R[n]] = 1;
/** Quadrados inteiros para as regiões com malha: ninguém quer meia superquadra. */
function encaixar(reg, id, lado) {
  const p = lado / 4, conta = new Int32Array(REGIOES.length);
  for (let tz = 0; tz < AV; tz += p) for (let tx = 0; tx < L; tx += p) {
    conta.fill(0); let agua = 0; for (let z = tz; z < tz + p; z++) for (let x = tx; x < tx + p; x++) { const r = reg[z * L + x]; if (r) conta[r]++; else agua++; }
    if (!conta[id]) continue; const cheio = conta[id] * 2 >= p * p - agua; let outro = 0; for (let r = 1; r < REGIOES.length; r++) if (r !== id && conta[r] > (outro ? conta[outro] : 0)) outro = r;
    if (cheio) { for (let z = tz; z < tz + p; z++) for (let x = tx; x < tx + p; x++) if (reg[z * L + x]) reg[z * L + x] = id; }
    else { if (!outro) outro = tx * 4 < 2048 ? R.cerrado : R.suburbio; for (let z = tz; z < tz + p; z++) for (let x = tx; x < tx + p; x++) if (reg[z * L + x] === id) reg[z * L + x] = outro; }
  }
}
const retangulo = (reg, id, x0, z0, x1, z1) => { for (let z = z0 >> 2; z < z1 >> 2; z++) for (let x = x0 >> 2; x < x1 >> 2; x++) if (reg[z * L + x]) reg[z * L + x] = id; };
/** Distância até a máscara, em metros, com teto (chanfro de duas passadas). */
function distancias(tem, teto, A) {
  const d = new Float32Array(L * A); for (let i = 0; i < d.length; i++) d[i] = tem(i) ? 0 : teto;
  for (let z = 0; z < A; z++) for (let x = 0; x < L; x++) { const i = z * L + x; let v = d[i]; if (!v) continue; if (x) v = Math.min(v, d[i - 1] + 4); if (z) { v = Math.min(v, d[i - L] + 4); if (x) v = Math.min(v, d[i - L - 1] + 5.6); if (x < L - 1) v = Math.min(v, d[i - L + 1] + 5.6); } d[i] = v; }
  for (let z = A - 1; z >= 0; z--) for (let x = L - 1; x >= 0; x--) { const i = z * L + x; let v = d[i]; if (!v) continue; if (x < L - 1) v = Math.min(v, d[i + 1] + 4); if (z < A - 1) { v = Math.min(v, d[i + L] + 4); if (x < L - 1) v = Math.min(v, d[i + L + 1] + 5.6); if (x) v = Math.min(v, d[i + L - 1] + 5.6); } d[i] = v; }
  return d;
}
function borrar(m, raio, vezes = 2) {
  const t = new Float32Array(m.length), GA = m.length / GL;
  for (let n = 0; n < vezes; n++) {
    for (let z = 0; z < GA; z++) { let s = 0; for (let x = -raio; x <= raio; x++) s += m[z * GL + lim(x, 0, GL - 1)]; for (let x = 0; x < GL; x++) { t[z * GL + x] = s / (raio * 2 + 1); s += m[z * GL + Math.min(GL - 1, x + raio + 1)] - m[z * GL + Math.max(0, x - raio)]; } }
    for (let x = 0; x < GL; x++) { let s = 0; for (let z = -raio; z <= raio; z++) s += t[lim(z, 0, GA - 1) * GL + x]; for (let z = 0; z < GA; z++) { m[z * GL + x] = s / (raio * 2 + 1); s += t[Math.min(GA - 1, z + raio + 1) * GL + x] - t[Math.max(0, z - raio) * GL + x]; } }
  }
  return m;
}
const preparos = new WeakMap();
/** Beira de água, altura e manchas de uma faixa de A fileiras do mapa; de: em que fileira do mapa inteiro ela começa. */
function campos(cru, altura, reg, A, de) {
  const GA = A / 4, noPlanalto = (i) => de ? (i % L) * 4 < divisaLitoral((de + ((i / L) | 0)) * 4) : i % L < 896;
  // borda com a água: positiva em terra, negativa dentro d'água
  const ate = distancias((i) => cru[i] === 0, 260, A), dentro = distancias((i) => cru[i] !== 0, 120, A), costa = new Float32Array(L * A); for (let i = 0; i < costa.length; i++) costa[i] = ate[i] - dentro[i];
  // altura em terra, sem o buraco da água (o mapa cai de 10 m para 0 de um pixel para o outro)
  const alt = new Float32Array(L * A); for (let i = 0; i < alt.length; i++) alt[i] = cru[i] ? (altura[i] / 65535) * 120 : NaN;
  for (let z = 0; z < A; z++) { let v = NaN; for (let x = 0; x < L; x++) { const i = z * L + x; if (Number.isNaN(alt[i])) alt[i] = v; else v = alt[i]; } v = NaN; for (let x = L - 1; x >= 0; x--) { const i = z * L + x; if (!cru[i]) alt[i] = Number.isNaN(alt[i]) ? v : Number.isNaN(v) ? alt[i] : (alt[i] + v) / 2; else v = alt[i]; } }
  const media = (fn) => { const m = new Float32Array(GL * GA); for (let z = 0; z < GA; z++) for (let x = 0; x < GL; x++) { let s = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += fn((z * 4 + b) * L + x * 4 + a); m[z * GL + x] = s / 16; } return m; };
  const cidade = borrar(media((i) => (reg[i] === R.superquadras || reg[i] === R.esplanada || reg[i] === R.cidade_satelite || reg[i] === R.sol_da_chapada || reg[i] === R.centro_porto || reg[i] === R.orla ? 1 : 0)), 2);
  const serra = borrar(media((i) => (reg[i] === R.serra_mata && noPlanalto(i) ? 1 : 0)), 5);
  const morro = borrar(media((i) => (reg[i] === R.serra_mata && !noPlanalto(i) ? 1 : 0)), 2);
  const cerrado = borrar(media((i) => (reg[i] === R.cerrado ? 1 : 0)), 3), porto = borrar(media((i) => (reg[i] === R.centro_porto ? 1 : 0)), 2);
  const lisa = borrar(media((i) => alt[i]), 3);
  const bairro = borrar(media((i) => (reg[i] === R.suburbio ? 1 : 0)), 2);
  return { reg, alt, costa, cidade, bairro, serra, morro, cerrado, porto, lisa };
}
const FINOS = ['reg', 'alt', 'costa'];
/** As duas metades são preparadas em separado: a de cima sai igual à que os mundos antigos conhecem. */
function preparar(mapas, versao = MAPA) {
  const m = completar(mapas, versao); let p = preparos.get(m); if (p) return p;
  const cru = m.regioes.subarray(0, L * AV), reg = Uint8Array.from(cru);
  // refinos do mapa desenhado: setores centrais colados na Esplanada e manchas encaixadas na malha de ruas
  encaixar(reg, R.superquadras, 128); encaixar(reg, R.cidade_satelite, 64); encaixar(reg, R.sol_da_chapada, 32); encaixar(reg, R.centro_porto, 32); encaixar(reg, R.orla, 32); if (versao >= 2) arredondar(reg, R, L);
  if (versao === 1) { for (let i = 0; i < reg.length; i++) if (reg[i] === R.esplanada) reg[i] = R.cerrado; retangulo(reg, R.esplanada, 128, 1792, 1104, 2048); retangulo(reg, R.esplanada, 512, 1536, 1024, 1792); retangulo(reg, R.esplanada, 512, 2048, 1024, 2304); }
  const cima = campos(cru, m.altura.subarray(0, L * AV), reg, AV, 0); const de = AV - 128, cruB = m.regioes.subarray(L * de), regB = Uint8Array.from(cruB); regB.set(reg.subarray(L * de)); const baixo = campos(cruB, m.altura.subarray(L * de), regB, A - de, de); p = {};
  for (const n in cima) { const fino = FINOS.includes(n), l = fino ? L : GL, topo = fino ? AV : GV, v = new cima[n].constructor(l * topo + l * (fino ? A - AV : GA - GV)); v.set(cima[n]); v.set(baixo[n].subarray(l * (fino ? 128 : 32)), l * topo); if (fino && n !== 'reg') for (const j of [topo, topo + 1]) v.copyWithin(l * j, l * (topo - 1), l * topo); p[n] = v; } p.nova = versao >= 2; /* a curva lê duas fileiras à frente: iguais à última, como antes */
  preparos.set(m, p); return p;
}
/** O terreno pronto de uma versão do mapa, para mandar a outro operário, e a volta: quem recebe não refaz a conta (world/operario.js). */
export const preparoDoMapa = (mapas, versao = MAPA) => ({ desenho: completar(mapas, versao), p: preparar(mapas, versao) });
export const guardarPreparo = (mapas, versao, { desenho, p }) => { preparos.set(guardarDesenho(mapas, versao, desenho), p); };
const amostra = (m, x, z) => { const a = lim(x / G - 0.5, 0, GL - 1.001), b = lim(z / G - 0.5, 0, (z < ALTURA_ANTIGA ? GV : GA) - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * GL + i; return (m[k] * (1 - u) + m[k + 1] * u) * (1 - v) + (m[k + GL] * (1 - u) + m[k + GL + 1] * u) * v; };
/** Curva B cúbica sobre o mapa de 4 m: lisa, sem quina de pixel. */
const Y = new Float64Array(4);
function curva(m, x, z) {
  const a = x / 4 - 0.5, b = z / 4 - 0.5, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; let s = 0;
  const u2 = u * u, u3 = u2 * u, v2 = v * v, v3 = v2 * v; const w0 = (1 - 3 * u + 3 * u2 - u3) / 6, w1 = (4 - 6 * u2 + 3 * u3) / 6, w2 = (1 + 3 * u + 3 * u2 - 3 * u3) / 6, w3 = u3 / 6;
  Y[0] = (1 - 3 * v + 3 * v2 - v3) / 6; Y[1] = (4 - 6 * v2 + 3 * v3) / 6; Y[2] = (1 + 3 * v + 3 * v2 - 3 * v3) / 6; Y[3] = v3 / 6;
  const i0 = lim(i - 1, 0, L - 1), i1 = lim(i, 0, L - 1), i2 = lim(i + 1, 0, L - 1), i3 = lim(i + 2, 0, L - 1);
  for (let n = 0; n < 4; n++) { const l = lim(j - 1 + n, 0, A - 1) * L; s += Y[n] * (m[l + i0] * w0 + m[l + i1] * w1 + m[l + i2] * w2 + m[l + i3] * w3); } return s;
}

/** Praia do Farol: areia que sobe devagar, meio-fio do calçadão e a avenida rente ao mar, como na imagem da orla. c: metros até a água. */
export const nivelDaOrla = (c) => (c < 34 ? 0.08 + Math.max(0, c) * 0.048 : 2.1 + Math.min(1, (c - 34) / 70) * 0.7);
/** Quanto da Praia do Farol há nesta altura do mapa: some nos dois morros de pedra que caem no mar. */
const praiaDoFarol = (z) => (z > 4700 ? 1 - suave(4760, 4960, z) : z < 3000 ? suave(2360, 2460, z) * (1 - suave(2640, 2775, z)) : suave(3205, 3300, z));

// ---- terreno sem as vias ----------------------------------------------------------------------------------------
/** Quanto o barranco sobe a t metros do pé: rampa que dá para andar e, a cada 7 m, uma berma com paredão. Sem isso cada metro vira um degrau solto. */
function talude(t, dura, curvo, x, z) { if (t <= 0) return 0; const liso = Math.min(dura, 0.56), vai = onda(x / 23, z / 23, 48) * 4, q = Math.max(0, Math.floor((t + vai) / 7) * 7 - vai); return t * liso + q * (dura - liso) + q * q * curvo; }
/** Altura natural, sem corte de estrada. */
function natural(p, x, z) {
  const cid = amostra(p.cidade, x, z), ser = amostra(p.serra, x, z), mor = amostra(p.morro, x, z); let h = curva(p.alt, x, z);
  if (cid > 0.01) h += (amostra(p.lisa, x, z) - h) * Math.min(1, cid * 1.4);
  if (ser > 0.01) {
    // serra de verdade: espinhaços na diagonal, vales fundos e degraus de pedra
    const u = x * 0.86 + z * 0.5, v = z * 0.86 - x * 0.5, e = crista(u / 210, v / 520, 11), f = crista(u / 95 + 7, v / 170, 12), g = onda(x / 46, z / 46, 13);
    const alto = suave(24, 70, h); h += ser * alto * ((e * e * 46 - 15) + (f - 0.45) * 17 + (g - 0.5) * 6); h += ser * (1 - alto) * ((e - 0.5) * 9 + (f - 0.5) * 5);
    const pedra = suave(0.56, 0.7, onda(x / 130, z / 130, 14)) * ser * suave(30, 45, h); if (pedra > 0.01) { const d = 11, q = h / d + onda(x / 34, z / 34, 15) * 0.5, b = Math.floor(q), t = q - b; h += pedra * ((b + suave(0.36, 0.64, t)) * d - q * d); }
    if (h > 108) h = 108 + (h - 108) * 0.35; if (h > 119) h = 119; if (h < 12) h = 12 + (h - 12) * 0.2;
  }
  if (mor > 0.01) { // morros de granito do litoral: cúpula lisa e íngreme
    const c = Math.max(0, h - 13); h += mor * (c * 1.25 * suave(0, 22, c) + (crista(x / 60, z / 60, 21) - 0.5) * 6); if (h > 112) h = 112 + (h - 112) * 0.3;
  }
  const cer = amostra(p.cerrado, x, z) * (1 - cid);
  if (cer > 0.05) { // tabuleiros da chapada e ondulação
    const t = onda(x / 210, z / 210, 31) + (onda(x / 28, z / 28, 32) - 0.5) * 0.13; const c = suave(0.35, 0.95, cer); h += c * (suave(0.7, 0.735, t) * 6 + suave(0.8, 0.825, t) * 5 + (onda(x / 90, z / 90, 33) - 0.5) * 2.6);
  }
  return p.nova ? relevoDaGaroa(x, z, relevoDeMinas(x, z, h)) : h;
}

// ---- linhas (vias e rio) ----------------------------------------------------------------------------------------
/** Passa uma curva pelos pontos e devolve amostras a cada PASSO metros. */
export function alisar(pontos) {
  const cru = []; const P = (i) => pontos[lim(i, 0, pontos.length - 1)];
  for (let i = 0; i < pontos.length - 1; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); const n = Math.max(4, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3)); const reta = (a[0] === b[0] && b[0] === c[0] && c[0] === d[0]) || (a[1] === b[1] && b[1] === c[1] && c[1] === d[1]);
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; const f = (q) => reta ? b[q] + (c[q] - b[q]) * t : 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3); cru.push([f(0), f(1)]); } }
  cru.push(P(pontos.length - 1)); const xs = [cru[0][0]], zs = [cru[0][1]]; let resta = PASSO;
  for (let i = 1; i < cru.length; i++) { let [x, z] = cru[i - 1]; const [x1, z1] = cru[i]; let d = Math.hypot(x1 - x, z1 - z); while (d >= resta) { const t = resta / d; x += (x1 - x) * t; z += (z1 - z) * t; xs.push(x); zs.push(z); d = Math.hypot(x1 - x, z1 - z); resta = PASSO; } resta -= d; }
  const f = cru.at(-1); if (Math.hypot(f[0] - xs.at(-1), f[1] - zs.at(-1)) > 0.5) { xs.push(f[0]); zs.push(f[1]); } return { xs: Float64Array.from(xs), zs: Float64Array.from(zs) };
}
/** Perfil com rampa máxima: média entre o envelope de cima e o de baixo, já suavizado. */
function suavizar(q, janela) { const n = q.length, p = new Float64Array(n); for (let i = 0; i < n; i++) { let t = 0; for (let k = -janela; k <= janela; k++) t += q[lim(i + k, 0, n - 1)]; p[i] = t / (janela * 2 + 1); } return p; }
function perfilar(h, rampa, janela) {
  const n = h.length, s = rampa * PASSO; const p = suavizar(suavizar(h, janela), janela);
  const c = p.slice(), b = p.slice(); for (let i = 1; i < n; i++) { c[i] = Math.max(c[i], c[i - 1] - s); b[i] = Math.min(b[i], b[i - 1] + s); } for (let i = n - 2; i >= 0; i--) { c[i] = Math.max(c[i], c[i + 1] - s); b[i] = Math.min(b[i], b[i + 1] + s); }
  for (let i = 0; i < n; i++) p[i] = (c[i] + b[i]) / 2; return p;
}
const maisPerto = (l, x, z) => { let m = 0, d = Infinity; for (let i = 0; i < l.xs.length; i++) { const q = (l.xs[i] - x) ** 2 + (l.zs[i] - z) ** 2; if (q < d) { d = q; m = i; } } return m; };
/** O que cada linha faz numa célula: distância do eixo, altura do perfil, posição ao longo e lado. */
const achado = { d: 0, h: 0, s: 0, lado: 0, seg: 0 };
function projetar(l, lista, x, z) {
  let melhor = Infinity, seg = -1, tt = 0; for (let n = 0; n < lista.length; n++) { const i = lista[n], ax = l.xs[i], az = l.zs[i], dx = l.xs[i + 1] - ax, dz = l.zs[i + 1] - az; let t = ((x - ax) * dx + (z - az) * dz) / l.q[i]; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - ax - dx * t, ez = z - az - dz * t, d = ex * ex + ez * ez; if (d < melhor) { melhor = d; seg = i; tt = t; } }
  if (seg < 0) return null; const dx = l.xs[seg + 1] - l.xs[seg], dz = l.zs[seg + 1] - l.zs[seg];
  achado.d = Math.sqrt(melhor); achado.h = l.p[seg] + (l.p[seg + 1] - l.p[seg]) * tt; achado.s = l.c[seg] + (l.c[seg + 1] - l.c[seg]) * tt; achado.seg = seg; achado.lado = (x - l.xs[seg]) * dz - (z - l.zs[seg]) * dx > 0 ? 1 : -1; return achado;
}

class Terreno {
  constructor(ctx) {
    this.p = preparar(ctx.mapas, ctx.mapa); this.semente = mistura(String(ctx.semente), 'terreno') | 0; this.dados = ctx.dados; this.atual = null; this.fichas = new Map();
    this.linhas = []; this.caixas = new Map(); this.lugares = []; this.porId = {};
    for (const [reg, r] of Object.entries(ctx.dados.regioes)) for (const l of r.lugares || []) this.lugares.push({ ...l, regiao: reg }); this.ilhas = this.lugares.filter((l) => l.tipo === 'ilha');
    const aoSul = (v) => +v.pontos.some((q) => q[1] > ALTURA_ANTIGA); /* as da metade nova por último: o número de cada via antiga entra em sorteio e não pode mudar */ const vias = Object.entries(ctx.dados.vias).map(([id, v]) => ({ id, ...v })).sort((a, b) => (a.ordem ?? aoSul(a)) - (b.ordem ?? aoSul(b)) || b.prioridade - a.prioridade);
    for (const v of vias) this.#abrir(v); this.#planos(); this.rios = RIOS.map((r) => this.#rio(r));
  }
  #abrir(v) {
    const l = { ...alisar(v.pontos), id: v.id, via: v, plano: v.larg / 2 + (v.calcada || 0) + (v.tipo === 'trilho' ? 2.5 : 1), n: this.linhas.length }; const n = l.xs.length;
    l.q = new Float64Array(n); l.c = new Float64Array(n); l.ang = new Float64Array(n); for (let i = 0; i < n - 1; i++) { const dx = l.xs[i + 1] - l.xs[i], dz = l.zs[i + 1] - l.zs[i]; l.q[i] = dx * dx + dz * dz || 1; l.c[i + 1] = l.c[i] + Math.sqrt(l.q[i]); l.ang[i] = Math.atan2(dx, dz); } l.ang[n - 1] = l.ang[n - 2]; l.comprimento = l.c[n - 1];
    const base = new Float64Array(n); for (let i = 0; i < n; i++) base[i] = this.#terra(l.xs[i], l.zs[i]);
    // alturas marcadas à mão mandam na terra em volta: sem isso o morro do túnel puxa a avenida inteira para cima
    if (v.fixos) { const fx = v.fixos.map(([x, z, h]) => [l.c[maisPerto(l, x, z)], h]); for (let i = 0; i < n; i++) for (const [c, h] of fx) { const d = Math.abs(l.c[i] - c); if (d < 420) base[i] = lim(base[i], h - d * v.rampa, h + d * v.rampa); } }
    for (const t of v.tuneis || []) { let a = maisPerto(l, ...t.de), b = maisPerto(l, ...t.ate); if (a > b) [a, b] = [b, a]; a = Math.max(0, a - 5); b = Math.min(n - 1, b + 5); for (let i = a; i <= b; i++) base[i] = base[a] + (base[b] - base[a]) * ((i - a) / (b - a)); }
    l.p = perfilar(base, v.rampa, v.tipo === 'trilho' ? 16 : v.tipo === 'rodovia' ? 14 : v.larg > 9 ? 8 : 4);
    // cruzamentos: a via menor chega na altura da maior; nos viadutos ela passa por cima. Cada amarra abre um cone com a rampa máxima.
    const amarras = [], enterrada = (i) => (v.tuneis || []).some((t) => { const a = maisPerto(l, ...t.de), b = maisPerto(l, ...t.ate); return i >= Math.min(a, b) && i <= Math.max(a, b); }), fundo = Uint8Array.from({ length: n }, (_, i) => (v.tuneis ? +enterrada(i) : 0)); for (const m of this.linhas) for (let i = 0; i < n; i++) { if (fundo[i]) continue; const c = this.#lista(m, l.xs[i], l.zs[i]); if (!c) continue; const a = projetar(m, c, l.xs[i], l.zs[i]); if (!a || a.d > m.plano + 1 || m.tuneis.some((t) => a.s > t.s0 && a.s < t.s1)) continue; const vi = (v.viadutos || []).find((q) => q.sobre === m.id && Math.hypot(q.x - l.xs[i], q.z - l.zs[i]) < 60); amarras.push([l.c[i], vi ? a.h + 6 : a.h]); }
    for (const [x, z, h] of v.fixos || []) amarras.push([l.c[maisPerto(l, x, z)], h]);
    for (let volta = 0; volta < 2; volta++) { if (volta) l.p = suavizar(l.p, 2); for (let i = 0; i < n; i++) { let lo = -Infinity, hi = Infinity; for (const [c, h] of amarras) { const d = Math.abs(l.c[i] - c) * v.rampa; if (h - d > lo) lo = h - d; if (h + d < hi) hi = h + d; } if (lo > hi) lo = hi = (lo + hi) / 2; l.p[i] = lim(l.p[i], lo, hi); } }
    l.tuneis = (v.tuneis || []).map((t) => { const a = maisPerto(l, ...t.de), b = maisPerto(l, ...t.ate); return { nome: t.nome, teto: t.teto, s0: l.c[Math.min(a, b)], s1: l.c[Math.max(a, b)] }; });
    l.viadutos = (v.viadutos || []).map((t) => { const i = maisPerto(l, t.x, t.z); let m = i, d = Infinity; const o = this.porId[t.sobre]; for (let k = Math.max(0, i - 14); k < Math.min(n, i + 15); k++) { const j = maisPerto(o, l.xs[k], l.zs[k]), e = Math.hypot(o.xs[j] - l.xs[k], o.zs[j] - l.zs[k]); if (e < d) { d = e; m = k; } } return { sobre: t.sobre, s: l.c[m], vao: t.vao }; });
    l.vaos = (v.pontes || []).map((t) => { const [a, b] = [l.c[maisPerto(l, ...t.de)], l.c[maisPerto(l, ...t.ate)]].sort((p, q) => p - q), c = t.cai && [l.c[maisPerto(l, ...t.cai.de)], l.c[maisPerto(l, ...t.cai.ate)]].sort((p, q) => p - q); return { s0: a, s1: b, cai: c ? { s0: c[0], s1: c[1], lado: t.cai.lado } : null }; });
    this.linhas.push(l); this.porId[v.id] = l;
    for (let i = 0; i < n - 1; i++) { const x0 = Math.min(l.xs[i], l.xs[i + 1]) - ALCANCE - 6, x1 = Math.max(l.xs[i], l.xs[i + 1]) + ALCANCE + 6, z0 = Math.min(l.zs[i], l.zs[i + 1]) - ALCANCE - 6, z1 = Math.max(l.zs[i], l.zs[i + 1]) + ALCANCE + 6; for (let b = Math.max(0, (z0 / CAIXA) | 0); b <= z1 / CAIXA; b++) for (let a = Math.max(0, (x0 / CAIXA) | 0); a <= x1 / CAIXA; a++) { const c = b * 4096 + a; let g = this.caixas.get(c); if (!g) this.caixas.set(c, (g = [])); let q = g.find((e) => e.l === l); if (!q) { g.push((q = { l, segs: [] })); g.sort((e, f) => f.l.via.prioridade - e.l.via.prioridade); } q.segs.push(i); } }
  }
  #lista(l, x, z) { return this.caixas.get(((z / CAIXA) | 0) * 4096 + ((x / CAIXA) | 0))?.find((e) => e.l === l)?.segs; }
  /** Lugares marcados (posto, pedágio, mirante...) ganham chão plano, na altura da via mais perto ou do próprio terreno. */
  #planos() {
    this.platos = PATIOS.map(([x, z, w, d, h]) => ({ x0: x, z0: z, x1: x + w, z1: z + d, h })); for (const l of this.lugares) { if (!l.plano) continue; const cx = l.x + l.w / 2, cz = l.z + l.d / 2; let h = null, melhor = 70; if (l.plano !== 'solto') for (const v of this.linhas) { const i = maisPerto(v, cx, cz), d = Math.hypot(v.xs[i] - cx, v.zs[i] - cz) - v.plano; if (d < melhor + Math.max(l.w, l.d) / 2 && v.via.tipo !== 'trilho') { melhor = d; h = v.p[i]; } } this.platos.push({ x0: l.x, z0: l.z, x1: l.x + l.w, z1: l.z + l.d, h: l.cota ?? h ?? natural(this.p, cx, cz), lugar: l }); }
  }
  #rio(r) {
    const l = { ...alisar(r.pontos), id: r.id, larg: r.larg }; const n = l.xs.length; l.q = new Float64Array(n); l.c = new Float64Array(n); for (let i = 0; i < n - 1; i++) { l.q[i] = (l.xs[i + 1] - l.xs[i]) ** 2 + (l.zs[i + 1] - l.zs[i]) ** 2 || 1; l.c[i + 1] = l.c[i] + Math.sqrt(l.q[i]); }
    const p = new Float64Array(n); let m = Infinity; for (let i = 0; i < n; i++) { let h = Infinity; for (const q of [-7, 0, 7]) h = Math.min(h, this.#terra(l.xs[i] + q, l.zs[i] + q)); m = Math.min(m, h - 1.6); p[i] = m; }
    // o leito desce por trechos: suave entre as quedas, e o que sobra vira cachoeira
    l.quedas = []; const f = Float64Array.from(p); const cq = r.quedas.map((q) => maisPerto(l, ...q)).sort((a, b) => a - b); let ini = 0; for (const q of [...cq, n - 1]) { const a = f[ini] ?? p[ini], alvo = Math.max(p[q], a - (l.c[q] - l.c[ini]) * 0.035); for (let i = ini; i <= q; i++) f[i] = a + (alvo - a) * ((l.c[i] - l.c[ini]) / (l.c[q] - l.c[ini] || 1)); if (q < n - 1) { f[q + 1] = Math.min(p[Math.min(n - 1, q + 4)], alvo - 6); l.quedas.push({ s: l.c[q], x: l.xs[q], z: l.zs[q], de: alvo, ate: f[q + 1] }); } ini = q + 1; }
    l.p = f; l.caixa = [Math.min(...l.xs) - 40, Math.min(...l.zs) - 40, Math.max(...l.xs) + 40, Math.max(...l.zs) + 40]; l.todos = Array.from({ length: n - 1 }, (_, i) => i); return l;
  }
  /** Terra firme com beira de água, antes das vias. */
  #terra(x, z) {
    const p = this.p, c = curva(p.costa, x, z); let h = natural(p, x, z); if (c > 258) return h;
    if (x < divisaSerra(z)) return NIVEL_LAGO + 0.12 + (Math.max(h, NIVEL_LAGO + 1.5) - NIVEL_LAGO - 0.12) * suave(-2, 75, c);
    const mor = amostra(p.morro, x, z), por = amostra(p.porto, x, z); const praia = 0.12 + (h - 0.12) * suave(0, 150, c); let q = praia; if (por > 0.02) q += (2.2 + (h - 2.2) * suave(60, 190, c) - q) * Math.min(1, por * 1.6); if (mor > 0.02) q += ((0.3 + (h - 0.3) * suave(0, 26, c)) - q) * Math.min(1, mor * 1.8);
    const ba = (1 - suave(560, 760, Math.hypot((x - 4830) * 0.95, (z - 1900) * 1.15))) * (1 - Math.min(1, por * 2)); if (ba > 0) q += ba * (Math.min(q, 0.5 + (h - 0.5) * suave(70, 230, c)) - q);
    if (p.nova && z > ENSEADA.z0 && z < ENSEADA.z1 && x > ENSEADA.x0) { const w = praiaRasa(x, z) * (1 - suave(110, 228, c)), t = naPonta(x, z); if (w > 0) q += (nivelDaOrla(c) - q) * w; if (t > 0) q += (alturaDaPonta(c) - q) * t; return q; }
    if (x > 4600 && c < 230) { const w = praiaDoFarol(z) * (1 - suave(110, 228, c)); if (w > 0) q += (nivelDaOrla(c) - q) * w; } return q;
  }
  /** Nó da malha de 2 m: terra, borda da água e quanto o chão é solto (0 na cidade). */
  no = { h: 0, c: 0, s: 0 };
  #no(i, j) { const x = i * 2, z = j * 2, n = this.no; let h = this.#terra(x, z), c = curva(this.p.costa, x, z); if (c < 0) for (const l of this.ilhas) { const d = l.w / 2 - 2 + (onda(x / 19, z / 19, 47) - 0.5) * 16 - Math.hypot(x - l.x - l.w / 2, z - l.z - l.d / 2); if (d > c) { c = d; h = NIVEL_LAGO + 0.12 + 2.6 * suave(0, 20, d); } } n.h = Math.fround(h); n.c = Math.fround(c + (onda(x / 9, z / 9, 41) - 0.5) * 3); n.s = Math.fround(1 - Math.min(1, amostra(this.p.cidade, x, z) * 1.6)); return n; }
  #calcular(x, z, M) {
    const cx = x + 0.5, cz = z + 0.5, i = x >> 1, j = z >> 1, u = (cx - i * 2) / 2, w = (cz - j * 2) / 2; let a0, a1, a2, a3, b0, b1, b2, b3, c0, c1, c2, c3;
    if (M) { const k = (j - M.j0) * MALHA + i - M.i0; a0 = M.h[k]; a1 = M.h[k + 1]; a2 = M.h[k + MALHA]; a3 = M.h[k + MALHA + 1]; b0 = M.c[k]; b1 = M.c[k + 1]; b2 = M.c[k + MALHA]; b3 = M.c[k + MALHA + 1]; c0 = M.s[k]; c1 = M.s[k + 1]; c2 = M.s[k + MALHA]; c3 = M.s[k + MALHA + 1]; }
    else { const n = this.no; this.#no(i, j); a0 = n.h; b0 = n.c; c0 = n.s; this.#no(i + 1, j); a1 = n.h; b1 = n.c; c1 = n.s; this.#no(i, j + 1); a2 = n.h; b2 = n.c; c2 = n.s; this.#no(i + 1, j + 1); a3 = n.h; b3 = n.c; c3 = n.s; }
    const m0 = (1 - u) * (1 - w), m1 = u * (1 - w), m2 = (1 - u) * w, m3 = u * w; let h = a0 * m0 + a1 * m1 + a2 * m2 + a3 * m3; const costa = b0 * m0 + b1 * m1 + b2 * m2 + b3 * m3, solto = c0 * m0 + c1 * m1 + c2 * m2 + c3 * m3;
 if (solto > 0.02) h += solto * ((onda(cx / 17, cz / 17, this.semente) - 0.5) * 0.9 + (onda(cx / 5, cz / 5, this.semente + 9) - 0.5) * 0.28);
    let rio = 0, rs = 0; for (const r of this.rios) { if (cx < r.caixa[0] || cz < r.caixa[1] || cx > r.caixa[2] || cz > r.caixa[3]) continue; const a = projetar(r, r.todos, cx + (onda(cx / 34, cz / 34, 44) - 0.5) * 26, cz + (onda(cx / 34, cz / 34, 45) - 0.5) * 16); const m = r.larg / 2 + (onda(cx / 7, cz / 7, 43) - 0.5) * 3; const t = a.d - m; const g = talude(t, 0.75, 0.03, cx, cz); if (t < 0.4) { rio = t <= -0.4 ? 2 : 1; rs = a.s; } if (t < 40) h = lim(h, a.h - 0.1 + (t > 0 ? 0.25 : 0), a.h + 0.35 + g); if (t <= 0) h = a.h; }
    for (const q of this.platos) { const dx = Math.max(q.x0 - cx, 0, cx - q.x1), dz = Math.max(q.z0 - cz, 0, cz - q.z1); if (dx > 42 || dz > 42) continue; const t = Math.hypot(dx, dz); const g = talude(t, 0.5, 0.03, cx, cz); h = lim(h, q.h - g, q.h + g); if (t === 0) h = q.h; }
    let via = -1, vd = 0, vs = 0, vl = 0, vseg = 0, vh = NaN, tunel = 0, ponte = 0, cruz = 0, sob = null; const g = this.caixas.get(((z / CAIXA) | 0) * 4096 + ((x / CAIXA) | 0));
    if (g) for (let n = g.length - 1; n >= 0; n--) { // da menos para a mais importante
      const l = g[n].l, a = projetar(l, g[n].segs, cx, cz); if (!a || a.d > ALCANCE) continue; let dentroTunel = null; for (const t of l.tuneis) if (a.s >= t.s0 && a.s <= t.s1) dentroTunel = t; const t = a.d - l.plano;
      if (dentroTunel) { // por cima do túnel a serra continua, com teto de sobra; a pista vai na camada -1
        const m = Math.min(a.s - dentroTunel.s0, dentroTunel.s1 - a.s); const lado = Math.max(0, t), teto = a.h + 7 * Math.max(0, 1 - lado / 9) + talude(m, 1, 0.012, cx, cz) + talude(lado, 0.6, 0.02, cz, cx); if (h > teto) h = teto; /* a encosta nasce na testeira da boca e sobe aos poucos */ const piso = a.h + 6.5 + Math.min(dentroTunel.teto, talude(m, 0.9, 0, cx, cz)) - talude(a.d - l.plano - 4, 0.8, 0.03, cz, cx); if (h < piso) h = piso; if (a.d <= l.via.larg / 2 + 1.5) { via = l.n; vd = a.d; vs = a.s; vl = a.lado; vseg = a.seg; vh = a.h; tunel = 1; ponte = 0; sob = { n: l.n, d: a.d, s: a.s, h: a.h }; } continue;
      }
      const vi = l.viadutos.find((q) => Math.abs(q.s - a.s) < 70 && this.#sobre(q, cx, cz)); if (vi) { if (a.d <= l.via.larg / 2 + (l.via.calcada || 0) + 0.5) ponte = l.n + 1, this.pontes.push(x, z, a.h, l.n, a.d, a.s, a.lado); continue; }
      const vao = l.vaos.find((q) => a.s > q.s0 && a.s < q.s1); if (vao) { if (a.d <= l.plano) h = Math.min(h, a.h - 1.1); if (a.d <= l.via.larg / 2 + 0.5) { ponte = l.n + 1; this.pontes.push(x, z, a.h, l.n, a.d, a.s, a.lado); via = -1; } continue; } // ponte marcada na via: o tabuleiro vai na camada 1 e a água passa por baixo
      if (rio && l.via.tipo !== 'trilho' && a.d <= l.plano) { this.pontes.push(x, z, a.h, l.n, a.d, a.s, a.lado); ponte = l.n + 1; continue; }
      const bravo = Math.max(0, Math.min(1, (solto - 0.62) * 2.7 - amostra(this.p.bairro, cx, cz) * 1.6)), dura = 0.45 + onda(cx / 38, cz / 38, 42) * 0.72 * bravo; const f = t <= 0 ? 0 : via >= 0 ? t * dura + t * t * 0.03 * bravo : talude(t, dura, 0.03 * bravo, cx, cz); h = lim(h, a.h - f, a.h + f);
      const naPista = via >= 0 && !tunel && vd <= this.linhas[via].via.larg / 2 && this.linhas[via].via.tipo !== 'trilho'; if (naPista && a.d <= l.via.larg / 2 && l.via.tipo !== 'trilho') cruz = 1; if (naPista && a.d > l.via.larg / 2 && t <= 0) continue; // a calçada da avenida abre na boca da rua
      if (a.d <= l.via.larg / 2 + (l.via.calcada || 0)) { via = l.n; vd = a.d; vs = a.s; vl = a.lado; vseg = a.seg; vh = a.h; tunel = 0; } else if (via >= 0 && t <= 0) via = -1;
    }
    // cabeceira de viaduto: aterro com muro até 2,6 m, tabuleiro na camada 1 daí para cima
    if (via >= 0 && !tunel && vh - h > 0.3 && this.linhas[via].viadutos.some((q) => Math.abs(q.s - vs) < 90)) { if (vh - h <= 2.6) h = vh; else { this.pontes.push(x, z, vh, via, vd, vs, vl); via = -1; } }
    let agua = 0; if (costa < 0 && !(via >= 0 && !tunel)) { agua = costa > -9 ? 1 : 2; h = x < divisaSerra(z) ? NIVEL_LAGO : NIVEL_MAR; } else if (rio && via < 0) { agua = 3; }
    const c = this.cel; c.h = h; c.agua = agua; c.costa = costa; c.via = via; c.vd = vd; c.vs = vs; c.vl = vl; c.seg = vseg; c.vh = vh; c.tunel = tunel; c.rio = rio; c.rs = rs; c.cruz = cruz; c.sob = tunel ? null : sob; /* túnel que passa por baixo de uma via mais importante */ return c;
  }
  /** O ponto está no corredor de baixo de um viaduto? */
  #sobre(v, x, z) { const m = this.porId[v.sobre], s = this.#lista(m, x, z); if (!s) return false; const guarda = { ...achado }, a = projetar(m, s, x, z); const r = !!a && a.d < v.vao / 2; Object.assign(achado, guarda); return r; }
  cel = {}; pontes = [];
  /** Faz as contas de um setor inteiro (com margem) e guarda as últimas. */
  ficha(sx, sz) {
    const ch = sx * 1000 + sz; let f = this.fichas.get(ch); if (f) { this.atual = f; return f; }
    const n = LADO * LADO; f = { x0: sx * TAM - MARGEM, z0: sz * TAM - MARGEM, h: new Float32Array(n), agua: new Uint8Array(n), costa: new Float32Array(n), via: new Int8Array(n), vd: new Float32Array(n), vs: new Float32Array(n), vl: new Int8Array(n), seg: new Uint16Array(n), vh: new Float32Array(n), tunel: new Uint8Array(n), rio: new Uint8Array(n), cruz: new Uint8Array(n), sob: new Map(), pontes: null }; this.pontes = [];
    const M = { i0: f.x0 >> 1, j0: f.z0 >> 1, h: new Float32Array(MALHA * MALHA), c: new Float32Array(MALHA * MALHA), s: new Float32Array(MALHA * MALHA) }; for (let b = 0; b < MALHA; b++) for (let a = 0; a < MALHA; a++) { const q = this.#no(M.i0 + a, M.j0 + b), k = b * MALHA + a; M.h[k] = q.h; M.c[k] = q.c; M.s[k] = q.s; }
    for (let b = 0; b < LADO; b++) for (let a = 0; a < LADO; a++) { const i = b * LADO + a, c = this.#calcular(f.x0 + a, f.z0 + b, M); f.h[i] = c.h; f.agua[i] = c.agua; f.costa[i] = c.costa; f.via[i] = c.via; f.vd[i] = c.vd; f.vs[i] = c.vs; f.vl[i] = c.vl; f.seg[i] = c.seg; f.vh[i] = c.vh; f.tunel[i] = c.tunel; f.rio[i] = c.rio; f.cruz[i] = c.cruz; if (c.sob) f.sob.set(i, c.sob); }
    f.pontes = this.pontes; if (this.fichas.size >= 12) this.fichas.delete(this.fichas.keys().next().value); this.fichas.set(ch, f); this.atual = f; return f;
  }
  #i(x, z) { const f = this.atual; if (f) { const a = x - f.x0, b = z - f.z0; if (a >= 0 && b >= 0 && a < LADO && b < LADO) return b * LADO + a; } return -1; }
  #solta(x, z) { this.pontes = []; return this.#calcular(lim(x, 0, LARGURA - 1), lim(z, 0, ALTURA_MAPA - 1)); }
  /** Altura do chão (camada 0) da célula, em metros. Água: 0 no mar, 52 no lago. */
  altura(x, z) { x = Math.floor(x); z = Math.floor(z); const i = this.#i(x, z); return i < 0 ? Math.fround(this.#solta(x, z).h) : this.atual.h[i]; }
  /** Metros até a água do mar, da baía ou do lago; negativo dentro d'água; no máximo uns 260. */
  costa(x, z) { x = Math.floor(x); z = Math.floor(z); const i = this.#i(x, z); return i < 0 ? this.#solta(x, z).costa : this.atual.costa[i]; }
  /** Uma célula avulsa, sem montar o setor dela: a malha de ruas espia os vizinhos com isto. */
  cru(x, z) { const p = this.pontes, c = this.#solta(Math.floor(x), Math.floor(z)); this.pontes = p; return { h: c.h, agua: c.agua, costa: c.costa }; }
  /** 0 seco, 1 raso, 2 fundo, 3 rio */
  agua(x, z) { x = Math.floor(x); z = Math.floor(z); const i = this.#i(x, z); return i < 0 ? this.#solta(x, z).agua : this.atual.agua[i]; }
  /** Nome da região. */
  regiao(x, z) {
    x = Math.floor(x); z = Math.floor(z); if (x < 0 || z < 0 || x >= LARGURA || z >= ALTURA_MAPA) return 'agua'; const a = this.agua(x, z); if (a === 1 || a === 2) return 'agua';
    const reg = this.p.reg; let r = reg[(z >> 2) * L + (x >> 2)]; if (r && PLANEJADA[r]) return REGIOES[r];
    const d0 = divisaSerra(z), d1 = divisaLitoral(z), oeste = x < d0 + 952; const larga = Math.abs(x - d0) < 230 || Math.abs(x - d1) < 230 ? (onda(z / 330, oeste ? 3 : 9, 55) - 0.5) * 380 + (onda(z / 90, oeste ? 5 : 2, 56) - 0.5) * 90 : 0;
    const wx = lim(x + larga + (onda(x / 40, z / 40, 51) - 0.5) * 44 + (onda(x / 9, z / 9, 52) - 0.5) * 9, 0, LARGURA - 1), wz = lim(z + (onda(x / 40, z / 40, 53) - 0.5) * 44 + (onda(x / 9, z / 9, 54) - 0.5) * 9, 0, ALTURA_MAPA - 1); const r2 = reg[(wz >> 2) * L + (wx >> 2)]; if (r2 && !PLANEJADA[r2]) return REGIOES[r2]; if (r) return REGIOES[r];
    for (let d = 1; d < 6; d++) for (const [i, j] of [[-d, 0], [d, 0], [0, -d], [0, d], [-d, -d], [d, d], [d, -d], [-d, d]]) { const q = reg[lim((z >> 2) + j, 0, A - 1) * L + lim((x >> 2) + i, 0, L - 1)]; if (q) return REGIOES[q]; } return x < d0 ? 'cerrado' : 'suburbio';
  }
  /** Via principal na célula (rodovia, avenidas, estradas, trilho): null ou { tipo, id, dist do eixo, larg, ang, lado -1|1, s (metros desde o começo), altura, calcada (bool), piso? }. Em 'tunel' a pista está na camada -1. */
  via(x, z) {
    x = Math.floor(x); z = Math.floor(z); const i = this.#i(x, z); let n, d, s, lado, seg, h, tun; if (i < 0) { const c = this.#solta(x, z); n = c.via; d = c.vd; s = c.vs; lado = c.vl; seg = c.seg; h = c.vh; tun = c.tunel; } else { const f = this.atual; n = f.via[i]; if (n < 0) return null; d = f.vd[i]; s = f.vs[i]; lado = f.vl[i]; seg = f.seg[i]; h = f.vh[i]; tun = f.tunel[i]; }
    if (n < 0) return null; const l = this.linhas[n]; return { tipo: tun ? 'tunel' : l.via.tipo, id: l.id, dist: d, larg: l.via.larg, ang: l.ang[seg], lado, s, altura: h, calcada: d > l.via.larg / 2, piso: l.via.piso };
  }
  /** Há via principal a menos de folga metros? Bom para não encostar prédio na pista. */
  pertoDeVia(x, z, folga = 2) { for (const [a, b] of [[0, 0], [folga, 0], [-folga, 0], [0, folga], [0, -folga]]) { const v = this.via(x + a, z + b); if (v && v.tipo !== 'tunel') return true; } return false; }
  /** Ponto da via a s metros do começo: { x, z, ang, altura }. */
  naVia(id, s) { const l = this.porId[id]; if (!l) return null; s = lim(s, 0, l.comprimento); let a = 0, b = l.c.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (l.c[m] <= s) a = m; else b = m; } const t = (s - l.c[a]) / (l.c[b] - l.c[a] || 1); return { x: l.xs[a] + (l.xs[b] - l.xs[a]) * t, z: l.zs[a] + (l.zs[b] - l.zs[a]) * t, ang: l.ang[a], altura: l.p[a] + (l.p[b] - l.p[a]) * t }; }
}
/** Rio da serra: nasce no alto, cai em duas cachoeiras, passa sob a rodovia e morre num brejo. */
const RIOS = [{ id: 'rio_do_breu', larg: 7, pontos: [[2985, 1290], [3040, 1400], [3090, 1520], [3150, 1620], [3190, 1740], [3215, 1880], [3225, 2010], [3270, 2130], [3292, 2255], [3320, 2400], [3390, 2560], [3450, 2720], [3490, 2880], [3500, 2990]], quedas: [[3105, 1545], [3205, 1800]] }];
const feitos = new WeakMap();
/** Um terreno por ctx: pode chamar à vontade, só o primeiro custa. */
export function criarTerreno(ctx) { let t = feitos.get(ctx); if (!t) feitos.set(ctx, (t = new Terreno(ctx))); return t; }
