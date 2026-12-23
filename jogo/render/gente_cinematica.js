// Contas do corpo animado: os índices do vetor de pose, o esqueleto que vira matriz, a perna e o braço que alcançam um ponto e os quadros-chave.
// Quem usa: poses.js (ações), gente_andar.js (passo de gente) e gente_andar_serenado.js. Sem three.js.
import { PEGA, O, PAI, N_OSSOS, DESLOC, REPOUSO, COXA, BRACO, ANTEBRACO } from './gente_ossos.js';
export const PI = Math.PI, TAU = PI * 2; const G = PI / 180;
// ---- índices do vetor de pose --------------------------------------------------------------------------------------
// de cada braço: f frente, a abrir, g girar, t torcer para dentro, c cotovelo, n antebraço vira a palma para baixo, m punho dobra para a palma, z punho ergue o polegar, d dedos fecham.
// de cada perna: f frente, a abrir, t torcer, j joelho, p ponta do pé para baixo. eo e do: ombro sobe.
const NOMES = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'ab', 'ab_y', 'ab_z', 'pt', 'pt_y', 'pt_z', 'pc', 'pc_y', 'pc_z', 'cb', 'cb_y', 'cb_z', 'md', 'ef', 'ea', 'eg', 'et', 'ec', 'en', 'em', 'ez', 'ed', 'df', 'da', 'dg', 'dt', 'dc', 'dn', 'dm', 'dz', 'dd', 'pef', 'pea', 'pet', 'pej', 'pep', 'pdf', 'pda', 'pdt', 'pdj', 'pdp', 'eo', 'do'];
export const I = Object.fromEntries(NOMES.map((n, i) => [n, i])); export const N_POSE = NOMES.length;
export const METROS = new Set([I.x, I.y, I.z, I.eo, I.do]); const ESPELHO = NOMES.map((n) => I[n.startsWith('pe') && n.length === 3 ? 'pd' + n[2] : n.startsWith('pd') ? 'pe' + n[2] : n === 'eo' ? 'do' : n === 'do' ? 'eo' : /^e.$/.test(n) ? 'd' + n[1] : /^d.$/.test(n) ? 'e' + n[1] : n]); const TROCA_SINAL = new Set(['x', 'ry', 'rz', 'ab_y', 'ab_z', 'pt_y', 'pt_z', 'pc_y', 'pc_z', 'cb_y', 'cb_z'].map((n) => I[n]));
export const lim = (v, a, b) => (v < a ? a : v > b ? b : v); export const suaviza = (t) => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); }; export const mix = (a, b, t) => a + (b - a) * t;
/** Ruído de uma dimensão, -1 a 1, para tremor e balanço. */
export function onda(s, t) { const a = Math.floor(t), f = t - a, u = f * f * (3 - 2 * f); const h = (n) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }; return h(a) * (1 - u) + h(a + 1) * u; }
const M1 = new Float64Array(9), M2 = new Float64Array(9), M3 = new Float64Array(9), V = [0, 0, 0];
/** R = Ry(y) · Rx(x) · Rz(z) */
function euler(m, x, y, z) { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); m[0] = c * e + d * b * f; m[1] = d * b * e - c * f; m[2] = d * a; m[3] = a * f; m[4] = a * e; m[5] = -b; m[6] = c * b * f - d * e; m[7] = d * f + c * b * e; m[8] = c * a; }
/** Multiplica pela direita por Ry(t). */
function torce(m, t) { const c = Math.cos(t), s = Math.sin(t); for (let i = 0; i < 9; i += 3) { const a = m[i], b = m[i + 2]; m[i] = a * c - b * s; m[i + 2] = a * s + b * c; } }
function vezes(o, a, b) { for (let i = 0; i < 9; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2]; o[i] = x * b[0] + y * b[3] + z * b[6]; o[i + 1] = x * b[1] + y * b[4] + z * b[7]; o[i + 2] = x * b[2] + y * b[5] + z * b[8]; } }
// ---- esqueleto → matrizes ------------------------------------------------------------------------------------------
/** Guarda a rotação (9) e a posição (3) de cada osso no mundo do corpo, para mãos, membros soltos e boneco de queda. */
export const novoEsqueleto = () => ({ R: Array.from({ length: N_OSSOS }, () => new Float64Array(9)), P: new Float64Array(N_OSSOS * 3) });
/** Os dedos fecham pouco no nó da mão; o resto é nas juntas de cada dedo (gente_material.js), senão a mão fechada vira um leque reto. */
const nodilho = (v) => (v < 0.45 ? v : 0.45 + (v - 0.45) * 0.3); export const curvaDosDedos = (v) => suaviza((v - 0.12) / 0.86);
/** Calcula o esqueleto. c: { x, y, z, ang, esc, ombro (largura relativa), quadril, balanco: [rx, rz, rx, rz] do cabelo e do que pende } */
export function calcularEsqueleto(E, p, c) {
  const { R, P } = E, G_ = c.grosso; const local = (i, x, y, z, t) => { const esc = c.esc * (!G_ ? 1 : i === 5 || i === 20 ? G_[5] : i === 9 || i === 13 ? G_[2] : 1); /* a cabeça e a mão têm tamanho próprio: mandíbula, cabelo e dedos nascem na medida delas, senão a boca abre ou cruza conforme a altura da pessoa */ const pai = PAI[i], Rp = R[pai]; const d = DESLOC[i]; let dx = d[0]; if (i === O.braco_e || i === O.braco_d) dx *= 1 + c.ombro; else if (i === O.coxa_e || i === O.coxa_d) dx *= 1 + c.quadril * 0.7; const dy = d[1] + (i === O.braco_e ? p[I.eo] : i === O.braco_d ? p[I.do] : 0), dz = d[2]; const a = i * 3, b = pai * 3; P[a] = P[b] + (Rp[0] * dx + Rp[1] * dy + Rp[2] * dz) * esc; P[a + 1] = P[b + 1] + (Rp[3] * dx + Rp[4] * dy + Rp[5] * dz) * esc; P[a + 2] = P[b + 2] + (Rp[6] * dx + Rp[7] * dy + Rp[8] * dz) * esc; euler(M1, x, y, z); if (t) torce(M1, t); vezes(R[i], Rp, M1); };
  const esc = c.esc; euler(M1, 0, c.ang, 0); euler(M2, p[I.rx], p[I.ry], p[I.rz]); vezes(R[0], M1, M2); const h = 0.95 + p[I.y]; P[0] = c.x + (M1[0] * p[I.x] + M1[2] * p[I.z]) * esc; P[1] = c.y + h * esc; P[2] = c.z + (M1[6] * p[I.x] + M1[8] * p[I.z]) * esc;
  local(1, p[6], p[7], p[8]); local(2, p[9], p[10], p[11]); local(3, p[12], p[13], p[14]); local(4, p[15], p[16], p[17]); local(5, Math.max(0, p[18] - 0.05), 0, 0); /* a boca nasce fechada na malha: em repouso a mandíbula não gira */
  local(6, -p[19], p[21], p[20], -p[22]); local(7, -p[23], 0, 0, -p[24] * 0.5); local(8, -p[26], -p[24] * 0.5, -p[25]); local(9, 0, 0, -nodilho(p[27])); local(10, -p[28], -p[30], -p[29], p[31]); local(11, -p[32], 0, 0, p[33] * 0.5); local(12, -p[35], p[33] * 0.5, p[34]); local(13, 0, 0, nodilho(p[36]));
  local(14, -p[37], 0, p[38], -p[39]); local(15, p[40], 0, 0); local(16, p[41], 0, 0); local(17, -p[42], 0, -p[43], p[44]); local(18, p[45], 0, 0); local(19, p[46], 0, 0); const b = c.balanco; local(20, b[0], 0, b[1]); local(21, b[2], 0, b[3]);
}
/** Escreve as matrizes na textura. grosso: [tronco, braco, mao, perna, pe, cabeca] */
export function escreverOssos(E, saida, o, c) {
  const { R, P } = E, e = c.esc, g = c.grosso; for (let i = 0; i < N_OSSOS; i++) { const m = R[i], a = i * 3, r = REPOUSO[i]; let sx, sy = e, sz; if (i <= 2 || i === 21) sx = g[0]; else if (i === 3) sx = (g[0] + g[5]) / 2; else if (i <= 5 || i === 20) { sx = g[5]; sy = e * g[5]; } else if (i === 6 || i === 7 || i === 10 || i === 11) sx = g[1]; else if (i <= 13) { sx = g[2]; sy = e * g[2]; } else if (i === 16 || i === 19) sx = g[4]; /* a altura do tornozelo não muda: o pé continua no chão */ else sx = g[3]; sx *= e; sz = sx; if (c.esmaga && (i === 4 || i === 20)) { sy *= 1 - 0.34 * c.esmaga; sx *= 1 + 0.2 * c.esmaga; sz *= 1 - 0.12 * c.esmaga; }
    for (let l = 0; l < 3; l++) { const q = l * 3, A = m[q] * sx, B = m[q + 1] * sy, C = m[q + 2] * sz; saida[o++] = A; saida[o++] = B; saida[o++] = C; saida[o++] = P[a + l] - A * r[0] - B * r[1] - C * r[2]; } }
}
// ---- cinemática inversa ----------------------------------------------------------------------------------------------
const RQ = new Float64Array(9), RP = new Float64Array(9), RA = new Float64Array(9);
/** Decompõe Rx(A)·Rz(B)·Ry(C) */
function decompor(m) { const B = Math.asin(lim(-m[1], -1, 1)); V[0] = Math.atan2(m[7], m[4]); V[1] = B; V[2] = Math.atan2(m[2], m[0]); }
/** Põe o tornozelo em (x, y, z) do corpo, com o pé inclinado em passo (positivo: ponta para baixo) e joelho virado para fora em vira. lado: 1 esquerda, -1 direita. */
export function pernaEm(p, lado, x, y, z, passo = 0, vira = 0, c) {
  euler(RQ, p[I.rx], p[I.ry], p[I.rz]); const hx = lado * 0.092 * (1 + (c ? c.quadril * 0.7 : 0)), hy = -0.025; let dx = x - p[I.x] - (RQ[0] * hx + RQ[1] * hy), dy = y - 0.95 - p[I.y] - (RQ[3] * hx + RQ[4] * hy), dz = z - p[I.z] - (RQ[6] * hx + RQ[7] * hy); const ux = RQ[0] * dx + RQ[3] * dy + RQ[6] * dz, uy = RQ[1] * dx + RQ[4] * dy + RQ[7] * dz, uz = RQ[2] * dx + RQ[5] * dy + RQ[8] * dz; const L = Math.max(0.05, Math.hypot(ux, uy, uz)); const jo = 2 * Math.acos(lim(L / (2 * COXA), 0, 0.9985));
  const B = Math.asin(lim(ux / L, -1, 1)), A = Math.atan2(-uz, -uy); euler(M2, A, 0, B); /* Ry(0)Rx(A)Rz(B) */ torce(M2, lado * vira); euler(M3, -jo / 2, 0, 0); vezes(M1, M2, M3); decompor(M1); const b = lado > 0 ? I.pef : I.pdf; p[b] = -V[0]; p[b + 1] = lado * V[1]; p[b + 2] = -lado * V[2]; p[b + 3] = jo; p[b + 4] = passo - (p[I.rx] + V[0] + jo);
}
/** Põe o punho em (x, y, z) do corpo. cotovelo: giro em volta da linha ombro-punho (0 para trás e para baixo, positivo abre para fora). */
export function maoEm(p, lado, x, y, z, cotovelo = 0.5, c) {
  euler(RQ, p[I.rx], p[I.ry], p[I.rz]); let px = p[I.x], py = 0.95 + p[I.y], pz = p[I.z]; const d1 = DESLOC[1], d2 = DESLOC[2], d6 = DESLOC[6]; px += RQ[0] * d1[0] + RQ[1] * d1[1] + RQ[2] * d1[2]; py += RQ[3] * d1[0] + RQ[4] * d1[1] + RQ[5] * d1[2]; pz += RQ[6] * d1[0] + RQ[7] * d1[1] + RQ[8] * d1[2]; euler(M1, p[6], p[7], p[8]); vezes(RP, RQ, M1); px += RP[1] * d2[1] + RP[2] * d2[2]; py += RP[4] * d2[1] + RP[5] * d2[2]; pz += RP[7] * d2[1] + RP[8] * d2[2]; euler(M1, p[9], p[10], p[11]); vezes(RA, RP, M1);
  const ox = lado * d6[0] * (1 + (c ? c.ombro : 0)), oy = d6[1] + p[lado > 0 ? I.eo : I.do], oz = d6[2]; const dx = x - px - (RA[0] * ox + RA[1] * oy + RA[2] * oz), dy = y - py - (RA[3] * ox + RA[4] * oy + RA[5] * oz), dz = z - pz - (RA[6] * ox + RA[7] * oy + RA[8] * oz); const ux = RA[0] * dx + RA[3] * dy + RA[6] * dz, uy = RA[1] * dx + RA[4] * dy + RA[7] * dz, uz = RA[2] * dx + RA[5] * dy + RA[8] * dz; const L = lim(Math.hypot(ux, uy, uz), 0.1, BRACO + ANTEBRACO - 0.004);
  const cot = PI - Math.acos(lim((BRACO ** 2 + ANTEBRACO ** 2 - L * L) / (2 * BRACO * ANTEBRACO), -1, 1)), be = Math.acos(lim((BRACO ** 2 + L * L - ANTEBRACO ** 2) / (2 * BRACO * L), -1, 1)); const n = Math.hypot(ux, uy, uz) || 1; const B = Math.asin(lim(ux / n, -1, 1)), A = Math.atan2(-uz, -uy); euler(M2, A, 0, B); torce(M2, -lado * cotovelo); euler(M3, be, 0, 0); vezes(M1, M2, M3); decompor(M1); const b = lado > 0 ? I.ef : I.df; p[b] = -V[0]; p[b + 1] = lado * V[1]; p[b + 2] = 0; p[b + 3] = -lado * V[2]; p[b + 4] = cot;
}
// ---- quadros-chave ------------------------------------------------------------------------------------------------------
/** [[t, { nome: graus ou metros }, jeito], ...] vira listas rápidas. jeito: 'bate' acelera, 'solta' desacelera. */
export function quadros(lista) { const nomes = [...new Set(lista.flatMap((q) => Object.keys(q[1])))]; const idx = nomes.map((n) => { if (I[n] === undefined) throw new Error(`Pose sem nome: ${n}`); return I[n]; }); return { idx, ts: lista.map((q) => q[0]), vs: lista.map((q) => nomes.map((n) => (q[1][n] === undefined ? null : METROS.has(I[n]) ? q[1][n] : q[1][n] * G))), jeito: lista.map((q) => q[2] || '') }; }
/** Aplica por cima de p; peso mistura. Valor ausente num quadro = o que já estava em p. */
export function aplicar(q, p, u, peso = 1, espelha = false) { let i = 0; const n = q.ts.length; while (i < n - 2 && u > q.ts[i + 1]) i++; let t = lim((u - q.ts[i]) / (q.ts[i + 1] - q.ts[i] || 1), 0, 1); const j = q.jeito[i + 1]; t = j === 'bate' ? t * t * t * (4 - 3 * t) : j === 'solta' ? 1 - (1 - t) ** 3 : t * t * (3 - 2 * t); const a = q.vs[i], b = q.vs[i + 1]; for (let k = 0; k < q.idx.length; k++) { let d = q.idx[k], s = 1; if (espelha) { s = TROCA_SINAL.has(d) ? -1 : 1; d = ESPELHO[d]; } const base = p[d]; const va = a[k] === null ? base : a[k] * s, vb = b[k] === null ? base : b[k] * s; p[d] = mix(base, mix(va, vb, t), peso); } }
/** De a até b pelo lado mais curto do giro; o que é metro vai direto. */
export const voltaCurta = (a, b, k, i) => { if (METROS.has(i)) return a + (b - a) * k; let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return a + d * k; };
// ---- mão que aponta e mão que acompanha ------------------------------------------------------------------------------------
const ESQ = { E: null, c: { x: 0, y: 0, z: 0, ang: 0, esc: 1, ombro: 0, quadril: 0, balanco: [0, 0, 0, 0] } };
/** Esqueleto da pose p no espaço do corpo (sem posição, giro nem altura do mundo). Vale até a próxima chamada. */
export function esqueletoDa(p, c) { const e = ESQ.E || (ESQ.E = novoEsqueleto()); ESQ.c.ombro = c.ombro; ESQ.c.quadril = c.quadril; calcularEsqueleto(e, p, ESQ.c); return e; }
/** Dá à mão o giro Ry(y)·Rx(x)·Rz(z)·Ry(t) do corpo, repartindo a torção entre antebraço e punho. Chamar depois de maoEm. */
export function giroDaMao(p, lado, x, y, z, t, c) {
  const b = lado > 0 ? I.ef : I.df; p[b + 5] = p[b + 6] = p[b + 7] = 0; const R = esqueletoDa(p, c).R[lado > 0 ? 7 : 11]; euler(M1, x, y, z); if (t) torce(M1, t); const m = (i, j) => R[i] * M1[j] + R[3 + i] * M1[3 + j] + R[6 + i] * M1[6 + j];
  const vx = -Math.asin(lim(m(1, 2), -1, 1)), vy = Math.atan2(m(0, 2), m(2, 2)), vz = Math.atan2(m(1, 0), m(1, 1)); p[b + 7] = -vx; p[b + 5] = lado > 0 ? -vy : vy; p[b + 6] = lado > 0 ? -vz : vz;
}
/** Vira a mão para o objeto apontar: sobe = 0 é a ponta na horizontal para a frente; gira leva a ponta para a esquerda; tomba roda em volta da mão. eixo: ângulo entre objeto e mão (PI = arma de fogo, ao longo dos dedos). */
export const maoAponta = (p, lado, sobe, gira = 0, tomba = 0, c, eixo = PI) => giroDaMao(p, lado, PI / 2 - sobe - eixo, gira, 0, tomba, c);
const SEM_PEGA = [0, 0];
/** Onde está o ponto (0, y, z) do que a mão direita segura. eixo: ângulo entre o objeto e a mão (PI = ao longo dos dedos). Devolve [x, y, z, dx, dy, dz]. */
export function pontoDaArma(p, c, y, eixo, sai = [0, 0, 0, 0, 0, 0], z = 0) { const e = esqueletoDa(p, c), R = e.R[12], P = e.P, cy = Math.cos(eixo), sy = Math.sin(eixo), g = c?.ficha?.pega || SEM_PEGA, oy = PEGA[1] - g[0] * cy + g[1] * sy, oz = PEGA[2] - g[0] * sy - g[1] * cy; for (let i = 0; i < 3; i++) { sai[3 + i] = R[i * 3 + 1] * cy + R[i * 3 + 2] * sy; sai[i] = P[36 + i] + R[i * 3] * PEGA[0] + R[i * 3 + 1] * (oy - z * sy) + R[i * 3 + 2] * (oz + z * cy) + sai[3 + i] * y; } return sai; }
/** Um ponto preso na mão (metros a partir do osso dela, braço solto: x para a esquerda do corpo, y para cima, z para o polegar) no espaço do corpo. */
export function pontoDaMao(p, c, lado, o, sai) { const e = esqueletoDa(p, c), i = lado > 0 ? 8 : 12, R = e.R[i], P = e.P; for (let k = 0; k < 3; k++) sai[k] = P[i * 3 + k] + R[k * 3] * o[0] + R[k * 3 + 1] * o[1] + R[k * 3 + 2] * o[2]; return sai; }
const PM = [0, 0, 0];
/** Leva o ponto o da mão até n, com a mão no giro g (os quatro de giroDaMao). A segunda e a terceira volta corrigem o que o punho mudou. */
export function maoNoPonto(p, c, lado, n, o, g, cot) { let x = n[0], y = n[1], z = n[2] - 0.08; for (let v = 0; v < 3; v++) { maoEm(p, lado, x, y, z, cot, c); giroDaMao(p, lado, g[0], g[1], g[2], g[3] || 0, c); if (v === 2) break; pontoDaMao(p, c, lado, o, PM); x += n[0] - PM[0]; y += n[1] - PM[1]; z += n[2] - PM[2]; } }
/** Quanto a mão fecha para os dedos contornarem algo de raio r (metros) sem entrar nele. */
export function fechaEm(r) { const quer = 0.083 / (r + 0.01) - 0.55; let v = 0.1; while (v < 1.35 && nodilho(v) + 2.22 * curvaDosDedos(v) < quer) v += 0.03; return v; }
