// Fardas e proteção: colete e capacete balísticos, capacete de choque com viseira, e mais algumas peças de rua (short jeans, regata curta, corrente).
// Nenhuma peça leva escudo, sigla ou marca de tropa nenhuma. Nomes de peça usados em VESTE, no fim de roupas.js.
import { Malha, COR, CAMADA, suave, sino } from './gente_malha.js';
import { O, MEMBRO, CABECA } from './gente_ossos.js';
import { tronco, ossosTronco, ossosPeleTronco, NIVEIS } from './corpos.js';
import { faixa, volta, cascaTronco, porCima } from './roupas_base.js';
const PI = Math.PI, TAU = PI * 2; const [CX, CY, CZ] = CABECA; const DURO = CAMADA.duro; const cj = (f) => (n) => { const g = new Malha(); f(g, n); return g.geometria(); };
const CAB = { a: O.cabeca, b: O.cabeca, m: MEMBRO.cabeca, t: 0.15 };
/** Bolsa retangular assentada no colete, com aba. y0..y1, centro th, meia largura em radianos. */
function bolsa(g, y0, y1, th, w, folga, esp, op = {}) {
  g.grade((u, v, s) => { const b = u < 0.01 || u > 0.99 || v < 0.01 || v > 0.99 ? 1 : 0; tronco(y0 + (y1 - y0) * v, (((th + (u - 0.5) * 2 * w) % TAU) + TAU) % TAU, folga + (b ? 0 : esp), s, 1); ossosTronco(s.y, s); s.t = 1.2; s.k = (b ? 0.45 : v > 0.7 ? 0.86 : 1) * (op.k ?? 1); }, { us: [0, 0.04, 0.5, 0.96, 1], vs: [0, 0.05, 0.68, 0.72, 0.95, 1], camada: DURO, sup: 'lona', qual: COR.a, m: 0, fora: (p) => [0, p[1], 0], ...op.sup });
}
const correia = (g, pts, larg, op = {}) => { const P = pts.map(([y, th, f]) => { const s = {}; tronco(y, ((th % TAU) + TAU) % TAU, f, s, 1); return [s.x, s.y, s.z]; }); const n = P.length; g.grade((u, j, s) => { const a = P[Math.max(0, j - 1)], b = P[Math.min(n - 1, j + 1)], p = P[j]; const tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; let nx = p[0], ny = 0.35 * Math.max(0, p[1] - 1.4) * 8, nz = p[2]; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; let lx = ty * nz - tz * ny, ly = tz * nx - tx * nz, lz = tx * ny - ty * nx; const ll = Math.hypot(lx, ly, lz) || 1; const w = (u - 0.5) * larg, h = u === 0 || u === 1 ? 0 : 0.006; s.x = p[0] + (lx / ll) * w + nx * h; s.y = p[1] + (ly / ll) * w + ny * h; s.z = p[2] + (lz / ll) * w + nz * h; ossosPeleTronco(Math.min(1.46, p[1]), s); s.t = 1.2; s.k = h ? 1 : 0.6; }, { us: [0, 0.12, 0.88, 1], vs: P.map((_, i) => i), camada: DURO, sup: 'lona', qual: COR.a, m: 0, fora: (p) => [0, p[1] - 0.12, 0], ...op }); };
/** Colete balístico: placa na frente e nas costas, alças grossas, faixa lateral, três porta-carregadores e rádio. */
const colete_balistico = cj((g, n) => {
  cascaTronco(g, n, 1.0, 1.3, (y, lado) => 0.026 + 0.004 * sino(lado, PI / 2, 0.6), { semente: 61, ruga: 0.002, barra: false, fimDobra: false, cai: { y: 1.36, larg: 0.166, frente: 0.106, costas: 0.102, abre: 0 }, sup: { sup: 'lona' } });
  const L = NIVEIS[n].tronco;
  for (const costas of [0, 1]) { // a placa: mais estreita em cima, quina grossa
    const y0 = costas ? 1.01 : 1.02, y1 = costas ? 1.425 : 1.405, G = [0, 0.05, ...faixa(0.2, 0.8, n === 2 ? 1 : 4), 0.95, 1], V = [0, 0.04, ...faixa(0.2, 0.8, n === 2 ? 1 : 5), 0.96, 1];
    g.grade((u, v, s) => { const b = u < 0.01 || u > 0.99 || v < 0.01 || v > 0.99 ? 1 : 0, a = (u - 0.5) * 2, y = y0 + (y1 - y0) * v; const w = 0.92 - 0.3 * suave(0.66, 1, v) + 0.03; const th = a * w + (costas ? PI : 0); porCima(y, th, (b ? 0.022 : 0.05) + 0.004 * (1 - a * a), s); ossosTronco(y, s); s.t = 1.2; s.k = b ? 0.5 : 1 - 0.1 * Math.abs(a); }, { us: G, vs: V, camada: DURO, sup: 'lona', qual: COR.a, m: 0, fora: (p) => [0, p[1], 0] });
    if (n < 2) for (let i = 0; i < (n ? 2 : 4); i++) { const y = (costas ? 1.12 : 1.255) + i * (n ? 0.075 : 0.036); bolsa(g, y, y + 0.02, costas ? PI : 0, costas ? 0.62 : 0.5, 0.05, 0.005, { k: 0.72 }); } // fitas costuradas
  }
  for (const l of [1, -1]) { correia(g, [[1.37, l * 0.42, 0.05], [1.425, l * 0.5, 0.044], [1.465, l * 0.78, 0.03], [1.48, l * 1.35, 0.024], [1.478, l * 2.0, 0.026], [1.455, l * 2.5, 0.036], [1.4, l * 2.72, 0.05]], 0.062); if (n < 2) { bolsa(g, 1.045, 1.12, l * 1.42, 0.42, 0.03, 0.012, { k: 0.85 }); bolsa(g, 1.15, 1.18, l * 1.45, 0.45, 0.03, 0.009, { k: 0.7 }); } }
  for (const [i, th] of [[0, -0.42], [1, 0], [2, 0.42]]) bolsa(g, 1.045, 1.19, th, 0.185, 0.05, 0.03 - i * 0.001, { k: 0.95 });
  if (n < 2) { // rádio no ombro esquerdo, com antena, e porta-algema
    bolsa(g, 1.27, 1.375, 0.62, 0.13, 0.05, 0.03, { sup: { sup: 'plastico', qual: COR.propria, cor: '#17181a' } }); const s = {}; tronco(1.38, 0.64, 0.066, s, 1); g.tubo([[s.x, 1.37, s.z, 0.0055], [s.x + 0.004, 1.43, s.z - 0.006, 0.005], [s.x + 0.008, 1.485, s.z - 0.014, 0.0035]], { lados: 5, sup: 'plastico', cor: '#121315', camada: DURO, m: 0, a: O.peito, t: 1.2 });
    bolsa(g, 1.3, 1.345, -0.42, 0.2, 0.05, 0.007, { k: 1.5 });
  }
}, 0);
/** Casco militar: cobre a testa, a orelha e a nuca. baixo(az): até onde desce. */
function casco(g, n, R, baixo, op = {}) {
  const N = [28, 16, 10][n], V = n === 2 ? [0, 0.4, 0.75, 1] : n ? [0, 0.2, 0.42, 0.64, 0.84, 1] : [0, 0.1, 0.2, 0.32, 0.45, 0.58, 0.7, 0.82, 0.92, 1];
  const ponto = (az, v, d, s) => { const yb = baixo(az), eb = Math.asin(Math.max(-0.95, Math.min(0.95, yb / R[1]))), el = PI / 2 - v * (PI / 2 - eb), c = Math.cos(el); s.x = CX + Math.sin(az) * c * (R[0] - d); s.y = CY + 0.012 + Math.sin(el) * (R[1] - d); s.z = CZ + (op.z ?? -0.004) + Math.cos(az) * c * (R[2] - d); };
  g.grade((u, v, s) => { ponto(u * TAU, v, 0, s); s.k = 1 - 0.16 * suave(0.75, 1, v) + (op.k ? op.k(u, v) : 0); }, { nu: N, vs: V, fecha: true, camada: DURO, qual: COR.a, sup: 'lona', ...CAB, ...op.sup, fora: [CX, CY, CZ] });
  g.grade((u, j, s) => { ponto(u * TAU, [1, 1.0, 0.93][j], [0, 0.009, 0.012][j], s); s.k = [0.6, 0.45, 0.25][j]; }, { nu: N, vs: [0, 1, 2], fecha: true, camada: DURO, qual: COR.a, sup: 'plastico', ...CAB, vira: true, fora: [CX, CY, CZ] });
  return ponto;
}
const jugular = (g, x) => { for (const l of [1, -1]) g.tubo([[CX + l * x, CY - 0.015, CZ + 0.02, 0.0042], [CX + l * 0.076, CY - 0.07, CZ + 0.034, 0.0042], [CX + l * 0.045, CY - 0.112, CZ + 0.05, 0.0045], [CX, CY - 0.121, CZ + 0.058, 0.0055]], { lados: 4, fator: 0.6, sup: 'pano', cor: '#1b1c1a', camada: DURO, ...CAB }); };
const capacete_balistico = cj((g, n) => {
  const R = [0.112, 0.122, 0.132]; const ponto = casco(g, n, R, (az) => { const f = Math.cos(az), l = Math.abs(Math.sin(az)); return f > 0 ? 0.042 - 0.05 * l ** 3 : -0.012 - 0.03 * (1 - l); });
  g.grade((u, j, s) => { ponto(u * TAU, [0.84, 0.845, 0.925, 0.93][j], [0.001, -0.0035, -0.0035, 0.001][j], s); s.k = [0.5, 1, 1, 0.5][j]; }, { nu: [28, 16, 10][n], vs: [0, 1, 2, 3], fecha: true, camada: DURO, qual: COR.propria, cor: '#26271f', sup: 'lona', ...CAB, fora: [CX, CY, CZ] }); // elástico da capa
  if (n < 2) { for (const l of [1, -1]) g.tubo([[CX + l * 0.1, CY + 0.034, CZ + 0.062, 0.006], [CX + l * 0.1165, CY + 0.03, CZ + 0.02, 0.007], [CX + l * 0.114, CY + 0.024, CZ - 0.04, 0.006]], { lados: 5, fator: 0.7, sup: 'plastico', cor: '#1a1b19', camada: DURO, ...CAB }); g.bola(CX, CY + 0.092, CZ + 0.104, [0.016, 0.015, 0.012], { lados: 6, fatias: 4, sup: 'plastico', cor: '#1c1d1b', camada: DURO, ...CAB }); jugular(g, 0.088); }
});
/** Capacete de tropa de choque: casco preto, viseira grossa levantada e protetor de nuca. */
const capacete_choque = cj((g, n) => {
  casco(g, n, [0.119, 0.13, 0.14], (az) => { const f = Math.cos(az), l = Math.abs(Math.sin(az)); return f > 0 ? 0.05 - 0.07 * l ** 3 : -0.03 - 0.02 * (1 - l); }, { sup: { sup: 'plastico', rug: 0.34 } });
  const V = [0, 0.05, 0.35, 0.65, 0.95, 1], N = [16, 10, 6][n]; /* a viseira acompanha a copa: uma casca por fora do casco, com a borda de baixo apontando para a frente */ g.grade((u, v, s) => { const a = (u - 0.5) * 2.7, b = u < 0.01 || u > 0.99 || v < 0.01 || v > 0.99 ? 1 : 0, el = 0.2 + v * 0.78 - 0.1 * (1 - Math.cos(a)), f = 1.075 + 0.075 * (1 - v) ** 2 - (b ? 0.045 : 0), c = Math.cos(el); s.x = CX + Math.sin(a) * c * 0.119 * f; s.y = CY + 0.012 + Math.sin(el) * 0.13 * f; s.z = CZ - 0.004 + Math.cos(a) * c * 0.14 * f; s.k = b ? 0.4 : 0.75 + 0.55 * v; }, { nu: N, vs: V, camada: DURO, qual: COR.propria, cor: '#2b3638', sup: 'vidro', rug: 0.08, ...CAB, fora: [CX, CY, CZ] });
  for (const l of [1, -1]) g.bola(CX + l * 0.121, CY + 0.046, CZ + 0.03, [0.009, 0.02, 0.02], { lados: 8, fatias: 5, sup: 'metal', cor: '#4a4a48', camada: DURO, ...CAB });
  g.grade((u, v, s) => { const a = PI + (u - 0.5) * 2.5; const r = 0.118 + 0.022 * v; s.x = CX + Math.sin(a) * r * 0.86; s.y = CY - 0.026 - v * 0.09; s.z = CZ + Math.cos(a) * r; s.k = v > 0.95 ? 0.6 : 0.95; }, { nu: [12, 8, 5][n], vs: [0, 0.5, 0.96, 1], camada: DURO, qual: COR.a, sup: 'couro', ...CAB, fora: [CX, CY, CZ] });
  if (n < 2) jugular(g, 0.094);
});
/** Corrente no pescoço: elos no nível de perto, fio de longe. */
const corrente = cj((g, n) => {
  const N = n ? 14 : 48, larg = [[1.38, 0.172], [1.42, 0.17], [1.45, 0.143], [1.48, 0.101], [1.512, 0.064]], L = (y) => { let k = 0; while (k < larg.length - 2 && y > larg[k + 1][0]) k++; const [a, b] = [larg[k], larg[k + 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))); };
  /* atrás apoia na nuca; na frente desce em U por dentro das alças da camisa */
  const P = Array.from({ length: N + 1 }, (_, i) => { const th = (i / N) * TAU, c = Math.cos(th), s = {}; if (c <= 0) porCima(1.512, th, 0.003, s); else { const y = 1.512 - 0.118 * c ** 1.3, x = 0.064 * Math.sin(th); const a = Math.asin(Math.max(-1, Math.min(1, x / L(y)))); porCima(y, a < 0 ? a + TAU : a, 0.0035 + 0.006 * c, s); } return [s.x, s.y, s.z, n ? 0.0028 : 0.002]; });
  const op = { sup: 'metal', qual: COR.a, camada: DURO, m: 0, rug: 0.38, ponto: (s) => { ossosTronco(s.y, s); s.t = 1.3; } }; if (n) g.tubo(P, { lados: 4, pontas: false, ...op }); else for (let i = 0; i < N; i++) { const a = P[i], b = P[i + 1]; g.tubo([[a[0], a[1], a[2], 0.0013], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (i % 2 ? 0.0008 : -0.0008), (a[2] + b[2]) / 2 + 0.0008, 0.0024], [b[0], b[1], b[2], 0.0013]], { lados: 4, ...op }); }
});
export const PECAS_FARDA = { colete_balistico, capacete_balistico, capacete_choque, corrente };
export const VESTE_FARDA = { colete_balistico: { peca: 'colete_balistico', cobre: [] }, capacete_balistico: { peca: 'capacete_balistico', achata: true }, capacete_choque: { peca: 'capacete_choque', achata: true }, corrente: { peca: 'corrente', ate: 1 }, corrente_pescoco: { peca: 'corrente', ate: 1 }, short_jeans: { peca: 'short_jeans', padrao: 'jeans', cobre: [] }, regata_curta: { peca: 'regata_curta', cobre: [] } };
export const COR_FARDA = { colete_balistico: '#24272a', capacete_balistico: '#4a4d3a', capacete_choque: '#141517', corrente: '#7d6a34', corrente_pescoco: '#7d6a34', short_jeans: '#46607c', regata_curta: '#7a2a28' };
