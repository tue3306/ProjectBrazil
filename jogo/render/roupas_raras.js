// As doze roupas raras (docs/construcao/ROUPAS_RARAS.md): uma de cada no mundo. Nada brilha; a peça se reconhece pelo corte, pela costura e pelo uso.
// Nenhuma leva brasão, sigla, número ou nome. O id do item e o nome da peça são o mesmo.
import { aventalPano } from './roupas_base.js';
import { Malha, COR, CAMADA, ruido, suave, sino } from './gente_malha.js';
import { O, MEMBRO, REPOUSO, CABECA, AFASTA_BRACO, AFASTA_PERNA } from './gente_ossos.js';
import { tronco, ossosTronco, braco, ossosBraco, perna, ossosPerna, mao, raioCabeca, NIVEIS } from './corpos.js';
import { PANO, faixa, volta, CAI, ossosSaia, porCima, cascaTronco, manga, calcaPerna, golaFita, punho, PX, opPe, sola, cabedal, cano, cadarco } from './roupas_base.js';
const PI = Math.PI, TAU = PI * 2; const [CX, CY, CZ] = CABECA; const DURO = CAMADA.duro; const cj = (f) => (n) => { const g = new Malha(); f(g, n); return g.geometria(); };
const COURO = { sup: 'couro' }, VELHO = '#6f6038' /* latão sem polir */, CAI_LARGO = { ...CAI, larg: 0.17, frente: 0.111, costas: 0.107, abre: 0.01 };
const noTronco = (s) => { ossosTronco(Math.min(1.46, s.y), s); s.t = 1.2; };
/** Ponto por cima da roupa do tronco, já como [x, y, z, raio] de tubo. */
const sobre = (y, th, f, r) => { const s = porCima(y, th, f, {}); return [s.x, s.y, s.z, r]; };
/** Anel deitado (barra, boca de cano, aro). fn(th) devolve [x, y, z]. */
const aro = (g, n, fn, r, op) => { const N = [26, 14, 9][n]; g.tubo(Array.from({ length: N + 1 }, (_, i) => [...fn((i / N) * TAU), r]), { lados: n ? 3 : 5, pontas: false, camada: DURO, ...op }); };

/** Capa comprida em sino. de y1 até y0; abre a frente embaixo; prende: quanto o ombro leva o pano junto. */
function sinoDePano(g, n, op) {
  const N = [34, 20, 12][n], V = n === 2 ? [0, 0.3, 0.65, 1] : n ? [0, 0.12, 0.26, 0.45, 0.65, 0.85, 1] : [0, 0.06, 0.12, 0.19, 0.27, 0.36, 0.46, 0.56, 0.66, 0.76, 0.86, 0.94, 1]; const { y0, larga } = op;
  const ponto = (u, v, d, s) => {
    const vao = 0.035 + op.vao * v ** 2.2, th = vao + u * (TAU - vao * 2), sn = Math.sin(th), cs = Math.cos(th), lado = Math.abs(sn); const om = Math.min(1, v / op.ombro), b = Math.max(0, (v - op.ombro) / (1 - op.ombro));
    const yo = 1.494 - 0.062 * om ** 1.7, yf = 1.488 - 0.085 * om; const y = (yf + (yo - yf) * lado * lado) * (1 - b) + y0 * b;
    const rx = 0.08 + 0.142 * Math.sqrt(om) + larga * (0.032 * suave(0, 0.3, b) + 0.086 * b + 0.026 * sino(b, 0.45, 0.22)) + op.fora, rz = 0.08 + 0.076 * Math.sqrt(om) + larga * (0.036 * suave(0, 0.25, b) + 0.088 * b) + op.fora;
    const cai = suave(0, 0.8, b) * larga, onda = (Math.sin(th * 6 + op.sem) * 0.02 + Math.sin(th * 13 + 2) * 0.006) * cai + (ruido(sn * 3, v * 6, cs * 3 + op.sem) - 0.5) * 0.014 * cai;
    s.x = sn * (rx + onda - d); s.z = cs * (rz + onda - d) - 0.006; s.y = y; const w = suave(0.3, 0.85, lado) * suave(1.478, 1.415, y) * suave(1.0, 1.33, y) * 0.6;
    if (w > 0.03) { s.x += Math.sign(sn) * w * AFASTA_BRACO; s.a = O.peito; s.b = sn > 0 ? O.braco_e : O.braco_d; s.w = w; } else { ossosTronco(Math.min(1.46, Math.max(0.98, y)), s); const q = 0.6 * suave(0.95, 0.55, y) * suave(0.02, 0.14, Math.abs(s.x)); if (q > 0) { s.a = O.quadril; s.b = sn > 0 ? O.coxa_e : O.coxa_d; s.w = q; s.x += Math.sign(sn) * q * AFASTA_PERNA; } } s.t = 1.2; s.m = 0; return onda;
  };
  g.grade((u, v, s) => { const o = ponto(u, v, 0, s); s.k = (v > 0.985 ? 0.72 : 1) * (0.94 + o * 5); }, { nu: N, vs: V, sup: 'malha', camada: CAMADA.pano, qual: COR.a, m: 0, fora: (p) => [0, p[1] - 0.05, 0] });
  if (n < 2) g.grade((u, v, s) => { ponto(u, 0.35 + v * 0.65, 0.007, s); s.k = 0.55; }, { nu: N, vs: V.filter((v) => v === 0 || v > 0.3), sup: 'malha', camada: CAMADA.pano, qual: COR.b, m: 0, vira: true, fora: (p) => [0, p[1] - 0.05, 0] }); // o forro
  if (op.vivo) { const P = Array.from({ length: N + 1 }, (_, i) => { const s = {}; ponto(i / N, 1, -0.001, s); return [s.x, s.y, s.z, 0.0062]; }); g.tubo(P, { lados: 4, sup: 'malha', qual: COR.b, camada: DURO, m: 0, pontas: false, ponto: (s, t) => { const q = {}; ponto(t, 1, 0, q); s.a = q.a; s.b = q.b; s.w = q.w; s.t = 1.2; } }); }
}

export function pecasRaras(k) {
  const { tira, fazMolde, doMolde, cintaEm, fazCamisa, alcas, calca, CAB } = k;
  // ---- couro do sertão -------------------------------------------------------------------------------------------------
  const gibao_vaqueiro = cj((g, n) => {
    const F = (y) => 0.026 + 0.004 * suave(1.1, 0.97, y); cascaTronco(g, n, 0.95, 1.486, F, { frente: 0.25, semente: 71, ruga: 0.0018, saia: 0.2, sup: COURO, cai: CAI_LARGO, decote: (lado) => 0.012 * Math.max(0, Math.cos(lado)) });
    for (const l of [1, -1]) { manga(g, n, l, 0.525, (a) => 0.0205 + 0.002 * sino(a, 0.28, 0.08), { ruga: 0.0032, sup: COURO }); punho(g, n, l, 0.53, { sup: { ...COURO, qual: COR.a } });
      // tira grossa na beira da frente e ombreira costurada por cima
      const B = [1.465, 1.4, 1.32, 1.23, 1.14, 1.05, 0.965].map((y) => sobre(Math.max(0.965, y), l * 0.272, F(y) + 0.002, 0.0062)); g.tubo(B, { lados: 4, fator: 0.6, ...COURO, qual: COR.b, camada: DURO, m: 0, ponto: noTronco });
    }
    g.grade((u, v, s) => { const th = 0.3 + u * (TAU - 0.6); tronco(1.482 + v * 0.028, th, 0.017 - v * 0.003, s, 1); ossosTronco(1.46, s); s.t = 1; s.k = v > 0.98 ? 0.7 : 1; }, { nu: [20, 12, 8][n], vs: [0, 0.94, 1], ...PANO, ...COURO, m: MEMBRO.tronco, fora: (p) => [0, p[1], 0] });
    // as tiras que fecham a frente, com a ponta solta
    for (const [i, y] of (n === 2 ? [1.34, 1.14] : [1.4, 1.3, 1.2, 1.1]).entries()) { const f = F(y) + 0.004; g.tubo([sobre(y + 0.006, -0.3, f, 0.0036), sobre(y - 0.002, -0.15, f + 0.004, 0.0036), sobre(y - 0.008, 0, f + 0.008, 0.0042), sobre(y - 0.002, 0.15, f + 0.004, 0.0036), sobre(y + 0.006, 0.3, f, 0.0036)], { lados: 4, fator: 0.6, ...COURO, qual: COR.b, camada: DURO, m: 0, ponto: noTronco }); if (n < 2) for (const q of [1, -1]) { const a = sobre(y - 0.008, 0, f + 0.01, 0.0034); g.tubo([a, [a[0] + q * (0.012 + i * 0.002), a[1] - 0.03, a[2] + 0.002, 0.003], [a[0] + q * 0.014, a[1] - 0.058 - (i % 2) * 0.012, a[2], 0.0018]], { lados: 4, fator: 0.6, ...COURO, qual: COR.b, camada: DURO, m: 0, ponto: noTronco }); } }
  });
  const chapeu_vaqueiro = cj((g, n) => {
    const nu = [28, 16, 10][n], nv = [8, 5, 4][n], C = { camada: DURO, qual: COR.a, cor: [0.8, 0.88, 1], ...COURO, rug: 0.62, ...CAB };
    g.grade((u, v, s) => { const az = u * TAU, el = PI / 2 - Math.min(1, v) * (PI / 2 - 0.42), c = Math.cos(el), dx = Math.sin(az) * c, dy = Math.sin(el), dz = Math.cos(az) * c; const R = raioCabeca(dx, dy, dz) + 0.021 + 0.006 * sino(el, 0.9, 0.4); s.x = CX + dx * R; s.y = CY + dy * R * 0.97; s.z = CZ + dz * R; s.k = 0.68 + 0.5 * ruido(dx * 5, dy * 5, dz * 5) - 0.14 * suave(0.75, 1, v); }, { us: volta(nu), vs: faixa(0, 1, nv), fecha: true, ...C, fora: CABECA });
    const abaEm = (az, v) => { const f = Math.max(0, Math.cos(az)), t = Math.max(0, -Math.cos(az)), R = 0.1 + v * (0.066 - 0.022 * f ** 2 - 0.012 * t ** 2); return [CX + Math.sin(az) * R * 0.94, CY + 0.043 + v * v * (0.058 * f ** 1.4 + 0.034 * t ** 1.4 + 0.006), CZ - 0.004 + Math.cos(az) * R * 1.02]; };
    for (const b of [0, 1]) g.grade((u, v, s) => { [s.x, s.y, s.z] = abaEm(u * TAU, v); s.y -= b * 0.0045; s.k = (b ? 0.55 : 0.8) + 0.3 * ruido(s.x * 34, s.y * 34, s.z * 34); }, { us: volta(nu), vs: n ? [0, 0.6, 1] : [0, 0.3, 0.6, 0.85, 1], fecha: true, ...C, fora: [CX, CY + (b ? 2 : -2), CZ] });
    aro(g, n, (a) => abaEm(a, 1), 0.0042, { ...COURO, qual: COR.b, ...CAB }); aro(g, n, (a) => { const p = abaEm(a, 0); return [p[0] * 1.02, p[1] + 0.007, CZ + (p[2] - CZ) * 1.02]; }, 0.0052, { ...COURO, qual: COR.b, ...CAB });
    if (!n) for (let i = 0; i < 4; i++) { const az = (i / 4) * TAU + PI / 4, l = []; for (let j = 0; j <= 5; j++) { const el = PI / 2 - (j / 5) * 1.12, c = Math.cos(el), d = [Math.sin(az) * c, Math.sin(el), Math.cos(az) * c], R = raioCabeca(...d) + 0.0225 + 0.006 * sino(el, 0.9, 0.4); l.push([CX + d[0] * R, CY + d[1] * R * 0.97, CZ + d[2] * R, 0.0017]); } g.tubo(l, { lados: 4, ...COURO, qual: COR.b, camada: DURO, ...CAB }); }
    if (n < 2) { for (const l of [1, -1]) g.tubo([[CX + l * 0.092, CY + 0.035, CZ + 0.012, 0.0036], [CX + l * 0.084, CY - 0.045, CZ + 0.028, 0.0034], [CX + l * 0.052, CY - 0.108, CZ + 0.046, 0.0034], [CX + l * 0.004, CY - 0.13, CZ + 0.058, 0.0044]], { lados: 4, fator: 0.6, ...COURO, qual: COR.b, camada: DURO, ...CAB }); g.tubo([[CX, CY - 0.128, CZ + 0.06, 0.006], [CX + 0.003, CY - 0.15, CZ + 0.062, 0.004], [CX + 0.004, CY - 0.185, CZ + 0.06, 0.0066]], { lados: 5, ...COURO, qual: COR.b, camada: DURO, ...CAB }); }
  });
  const capa_boiadeiro = cj((g, n) => {
    sinoDePano(g, n, { y0: 0.33, larga: 1, vao: 0.34, ombro: 0.13, fora: 0, sem: 2 }); sinoDePano(g, n, { y0: 1.165, larga: 0.5, vao: 0.3, ombro: 0.42, fora: 0.013, sem: 5, vivo: true });
    g.grade((u, v, s) => { const th = 0.16 + u * (TAU - 0.32); tronco(1.478 + v * 0.05, th, 0.022 + 0.012 * v, s, 1); ossosTronco(1.462, s); s.t = 1; s.k = v > 0.97 ? 0.7 : 0.92; }, { nu: [22, 12, 8][n], vs: [0, 0.5, 0.95, 1], sup: 'malha', camada: CAMADA.pano, qual: COR.a, m: MEMBRO.tronco, fora: (p) => [0, p[1], 0] });
    if (n < 2) { const m = fazMolde(n); for (const l of [1, -1]) m.bola(0.011, l * 0.042, 1.447, 0.127, { achata: 0.6, cor: VELHO, sup: 'metal' }); doMolde(g, m, { a: O.peito, m: 0, t: 1.2 }); g.tubo([[0.04, 1.444, 0.134, 0.003], [0, 1.434, 0.142, 0.003], [-0.04, 1.444, 0.134, 0.003]], { lados: 4, sup: 'metal', cor: VELHO, camada: DURO, m: 0, a: O.peito, t: 1.2 }); }
  });
  // ---- gala que mofou ---------------------------------------------------------------------------------------------------
  const casaco_general = cj((g, n) => {
    cascaTronco(g, n, 0.5, 1.484, (y) => 0.024 + 0.006 * suave(1.1, 0.95, y) - 0.007 * sino(y, 1.08, 0.05) + 0.008 * suave(0.97, 0.86, y), { semente: 73, ruga: 0.0035, saia: 0.3, cai: { ...CAI_LARGO, abre: 0.045 }, sup: { sup: 'pano' }, decote: (lado) => 0.006 * Math.max(0, Math.cos(lado)) });
    for (const l of [1, -1]) {
      manga(g, n, l, 0.53, (a) => 0.0215 + 0.004 * sino(a, 0.28, 0.08), { ruga: 0.0045 });
      g.grade((u, j, s) => { const [a, d, q] = [[0.44, 0.02, 0.6], [0.44, 0.0295, 1], [0.531, 0.0305, 1], [0.533, 0.016, 0.5]][j]; braco(a, u * TAU, d, l, s); ossosBraco(a, l, s); s.w = 0; s.a = s.b = l > 0 ? O.antebraco_e : O.antebraco_d; s.k = q; }, { us: volta(NIVEIS[n].braco), vs: [0, 1, 2, 3], fecha: true, ...PANO, qual: COR.b, fora: (p) => [l * REPOUSO[O.braco_e][0], p[1], REPOUSO[O.braco_e][2]] }); // canhão da manga
      // dragona: chapa e franja nascem na superfície da própria manga e andam com ela: nunca afundam no ombro
      const naManga = (a, th, f, s) => { braco(a, th, f, l, s); if (a < 0.02) s.y += f * 0.3 * suave(0.02, -0.03, a); ossosBraco(a, l, s); s.m = 0; s.t = 1.2; }, DR = { sup: 'pano', camada: DURO, cor: VELHO, m: 0, fora: [l * REPOUSO[O.braco_e][0], 1.38, REPOUSO[O.braco_e][2]] };
      const CH = n ? [[-0.046, -0.0042, 1], [-0.043, 0.03, 1.15], [-0.014, 0.0315, 1.2], [-0.008, 0.026, 0.7]] : [[-0.046, -0.0042, 1], [-0.045, 0.022, 1], [-0.042, 0.03, 1.1], [-0.033, 0.0305, 0.9], [-0.03, 0.033, 1.35], [-0.016, 0.0335, 1.35], [-0.012, 0.0315, 1], [-0.008, 0.026, 0.6]];
      g.grade((u, j, s) => { const [a, f, k] = CH[j]; naManga(a, u * TAU, f, s); if (!j) s.y += 0.0125; s.k = k; }, { us: volta([20, 10, 7][n]), vs: CH.map((_, i) => i), fecha: true, ...DR });
      const NF = [48, 16, 8][n]; g.grade((u, v, s) => { const th = l * (PI / 2) + (u - 0.5) * 1.45 * PI, fio = Math.round(u * NF) % 2; naManga(-0.012 + v * (0.056 + 0.008 * ruido(u * 40, 1, l)), th, 0.0325 + v * 0.004 - fio * 0.0035, s); s.k = (fio ? 0.5 : 1.15) * (1 - 0.25 * v); }, { nu: NF, vs: n ? [0, 1] : [0, 0.4, 1], ...DR });
      if (n < 2) for (let i = 0; i < 5; i++) { const p = sobre(1.4 - i * 0.082, l * (0.42 - i * 0.045), 0.03, 0); g.bola(p[0], p[1], p[2], [0.0105, 0.0105, 0.006], { lados: n ? 5 : 8, fatias: n ? 3 : 4, sup: 'metal', cor: VELHO, camada: DURO, m: 0, ponto: noTronco }); }
    }
    g.grade((u, v, s) => { const th = 0.07 + u * (TAU - 0.14); tronco(1.476 + v * 0.05, th, 0.0175 - 0.003 * v, s, 1); ossosTronco(1.465, s); s.t = 1; s.k = v > 0.96 ? 0.65 : 1; }, { nu: [22, 12, 8][n], vs: [0, 0.5, 0.95, 1], ...PANO, qual: COR.b, m: MEMBRO.tronco, fora: (p) => [0, p[1], 0] });
  });
  // ---- ofícios ------------------------------------------------------------------------------------------------------------
  const avental_acougueiro = cj((g, n) => {
    aventalPano(g, n, { barra: 0.36, topo: 1.37, larg: 0.6, duro: 1, folga: 0.029, sup: { sup: 'borracha' } });
    tira(g, faixa(1.1, TAU - 1.1, 13).map((t) => [1.06, t, 0.031]), 0.026, { sup: { sup: 'couro', cor: '#2b2119', qual: COR.propria } });
    const P = [[1.355, 0.5, 0.037], [1.41, 0.6, 0.034], [1.452, 0.88, 0.027], [1.476, 1.4, 0.021], [1.486, 2.1, 0.019], [1.49, PI, 0.019]], L = [...P, ...P.slice(0, -1).reverse().map(([y, t, f]) => [y, TAU - t, f])]; const pts = []; const q = n ? 1 : 4; for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < q; j++) { const t = j / q, m = L[i].map((v, w) => v + (L[i + 1][w] - v) * t); pts.push(sobre(...m, 0.0042)); } pts.push(sobre(...L[L.length - 1], 0.0042)); // a corrente no pescoço
    if (n) g.tubo(pts, { lados: 4, sup: 'metal', cor: '#6b6a64', camada: DURO, m: 0, ponto: noTronco }); else for (let i = 0; i < pts.length - 1; i++) g.tubo([[...pts[i].slice(0, 3), 0.0026], [...[0, 1, 2].map((w) => (pts[i][w] + pts[i + 1][w]) / 2 + (w === 1 ? 0.002 : 0)), 0.0062], [...pts[i + 1].slice(0, 3), 0.0026]], { lados: 4, fator: i % 2 ? 0.45 : 1, sup: 'metal', cor: '#6b6a64', camada: DURO, m: 0, ponto: noTronco });
  });
  const macacao_mergulho = cj((g, n) => {
    const S = { sup: 'borracha' }; cascaTronco(g, n, 0.848, 1.505, (y) => 0.0085 + 0.0075 * suave(1.38, 1.45, y), { semente: 75, justa: true, barra: false, ruga: 0.0016, sup: S, fimDobra: false });
    for (const l of [1, -1]) { manga(g, n, l, 0.535, () => 0.0078, { ruga: 0.0022, sup: S }); calcaPerna(g, n, l, 0.845, () => 0.0085, { ruga: 0.0026, sup: S }); for (const [a, fn, os] of [[0.532, braco, ossosBraco], [0.838, perna, ossosPerna]]) aro(g, n, (t) => { const s = fn(a, t, 0.009, l, {}); return [s.x, s.y, s.z]; }, 0.0055, { ...S, qual: COR.a, cor: [0.6, 0.6, 0.6], m: 0, ponto: (s) => { os(a, l, s); s.w = 0; } }); if (n < 2) g.grade((u, v, s) => { const b = u < 0.01 || u > 0.99 || v < 0.01 || v > 0.99 ? 1 : 0; const a = 0.345 + v * 0.15; perna(a, (u - 0.5) * 2.1, 0.0155 - b * 0.0075, l, s); ossosPerna(a, l, s); s.k = b ? 0.6 : 1.5 + 0.35 * (Math.round(v * 6) % 2); }, { us: [0, 0.07, 0.3, 0.7, 0.93, 1], vs: [0, 0.06, 0.2, 0.36, 0.5, 0.64, 0.8, 0.94, 1], ...S, camada: DURO, qual: COR.a, fora: (p) => [l * REPOUSO[O.coxa_e][0], p[1], 0] }); }
    g.tubo(Array.from({ length: [19, 11, 8][n] }, (_, i, w = [18, 10, 7][n]) => { const th = (i / w) * TAU, s = {}; tronco(1.496, th, 0.02 + 0.008 * Math.max(0, -Math.cos(th)), s, 1); return [s.x, s.y - 0.012 * Math.max(0, -Math.cos(th)), s.z, 0.0135 + 0.007 * Math.max(0, -Math.cos(th))]; }), { lados: n ? 4 : 6, pontas: false, ...S, qual: COR.a, camada: DURO, m: 0, ponto: noTronco }); // o capuz arriado
    if (n < 2) g.tubo([1.46, 1.38, 1.28, 1.18, 1.08, 1.0].map((y) => { const s = {}; tronco(y, PI, 0.011, s, 1); return [0, y, s.z, 0.0048]; }), { lados: 4, sup: 'metal', cor: '#55534a', camada: DURO, m: 0, ponto: noTronco });
  });
  const coturno_antigo = cj((g, n) => { for (const l of [1, -1]) {
    const C = { ...COURO, rug: 0.58 }, Y = 0.455; sola(g, l, n, 0.031, 0.0042, { sup: 'borracha', cor: '#17130f', salto: 0.016 });
    cabedal(g, l, n, { folga: 0.0045, y0: 0.026, sup: C }); cano(g, l, n, Y, 0.018, C); cadarco(g, l, n, '#1a1511', { folga: 0.007 }); const cn = l > 0 ? O.canela_e : O.canela_d, noC = { a: cn, b: cn, w: 0, m: l > 0 ? MEMBRO.perna_e : MEMBRO.perna_d, t: 0.6 };
    if (n < 2) for (let i = 0; i < (n ? 4 : 8); i++) { const y = 0.14 + i * (n ? 0.056 : 0.028), a = {}, b = {}; perna(0.925 - y, 0.36, 0.0205, l, a); perna(0.925 - y - 0.012, -0.36, 0.0205, l, b); g.tubo([[a.x, a.y, a.z, 0.003], [(a.x + b.x) / 2, y + 0.006, Math.max(a.z, b.z) + 0.006, 0.0032], [b.x, b.y, b.z, 0.003]], { lados: 4, sup: 'pano', cor: '#1a1511', camada: DURO, ...noC }); }
    for (const y of n === 2 ? [0.42] : [0.385, 0.428]) { g.grade((u, j, s) => { const [dy, f, q] = [[-0.0115, 0.019, 0.5], [-0.0115, 0.0248, 0.86], [0.0115, 0.0248, 0.86], [0.0115, 0.019, 0.5]][j]; perna(0.925 - y - dy, u * TAU, f, l, s); s.k = q; }, { us: volta(NIVEIS[n].perna), vs: [0, 1, 2, 3], fecha: true, ...C, qual: COR.b, camada: DURO, ...noC, fora: (p) => [l * PX, p[1], 0] }); if (n < 2) { const s = {}; perna(0.925 - y, l * 0.95, 0.027, l, s); const m = fazMolde(n); m.caixa(0.026, 0.03, 0.007, s.x, y, s.z, { ry: l * 0.95, cor: '#6a675c', sup: 'metal' }); m.caixa(0.013, 0.016, 0.009, s.x, y, s.z, { ry: l * 0.95, cor: '#2a2119', sup: 'couro' }); doMolde(g, m, noC); } }
  } });
  const camisa_bordada = cj((g, n) => { const dec = (lado) => 0.004 + 0.018 * Math.max(0, Math.cos(lado)) ** 1.6; fazCamisa(g, n, 0.52, { decote: dec, folga: 0.0125, folgaManga: 0.0165, barra: 0.86, ruga: 0.0055, semGola: true, semente: 77 }); golaFita(g, n, 1.484, 0.022, 0.0125, dec, { sup: { qual: COR.a } }); for (const l of [1, -1]) punho(g, n, l, 0.52); });
  const luva_alta_tensao = cj((g, n) => { for (const l of [1, -1]) {
    mao(g, l, n, { folga: 0.0062, ...COURO, qual: COR.b, camada: DURO }); const F = (a) => 0.0265 + 0.012 * suave(0.5, 0.27, a), noA = (a, s) => { ossosBraco(a, l, s); };
    g.grade((u, j, s) => { const [a, d, q] = [[0.566, -0.016, 0.7], [0.545, -0.002, 1], [0.5, 0, 1], [0.44, 0.001, 0.96], [0.39, 0, 1], [0.34, 0.001, 0.97], [0.29, 0, 1], [0.262, 0.002, 1], [0.258, -0.004, 0.5], [0.3, -0.008, 0.3]][j]; braco(a, u * TAU, F(a) + d + 0.0016 * Math.sin(a * 190 + u * 7), l, s); noA(a, s); s.k = q * (0.5 + 0.5 * ruido(u * 7 + l, a * 26, 2)); }, { us: volta(NIVEIS[n].braco), vs: n === 2 ? [0, 1, 4, 7, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], fecha: true, sup: 'borracha', rug: 0.55, qual: COR.a, cor: [0.72, 0.86, 1], camada: DURO, fora: (p) => [l * REPOUSO[O.braco_e][0], p[1], REPOUSO[O.braco_e][2]] });
    aro(g, n, (t) => { const s = braco(0.262, t, F(0.262) + 0.001, l, {}); return [s.x, s.y, s.z]; }, 0.0058, { sup: 'borracha', qual: COR.a, cor: [0.7, 0.7, 0.7], m: 0, ponto: (s) => noA(0.262, s) }); // boca enrolada
    g.grade((u, j, s) => { const [a, d, q] = [[0.572, -0.002, 0.7], [0.55, 0.004, 1], [0.505, 0.0065, 1], [0.503, -0.001, 0.5]][j]; braco(a, u * TAU, F(a) + d, l, s); noA(a, s); s.k = q; }, { us: volta(NIVEIS[n].braco), vs: [0, 1, 2, 3], fecha: true, ...COURO, qual: COR.b, camada: DURO, fora: (p) => [l * REPOUSO[O.braco_e][0], p[1], REPOUSO[O.braco_e][2]] }); // a luva de couro curta por cima
  } });
  const mascara_gas = cj((g, n) => {
    const nu = [22, 13, 8][n], B = { sup: 'borracha', rug: 0.5, camada: DURO, ...CAB };
    g.grade((u, v, s) => { const x = (u - 0.5) * 2, b = u < 0.01 || u > 0.99 || v < 0.01 || v > 0.99 ? 1 : 0, az = x * (1.18 - 0.1 * v), el = 0.52 - v * 1.62 - 0.12 * x * x * (1 - v), c = Math.cos(el), d = [Math.sin(az) * c, Math.sin(el), Math.cos(az) * c]; const focinho = 0.02 * sino(x, 0, 0.3) * sino(v, 0.66, 0.2); const R = raioCabeca(...d) + (b ? 0.002 : 0.0125) + focinho; s.x = CX + d[0] * R; s.y = CY + d[1] * R; s.z = CZ + d[2] * R; s.k = b ? 0.7 : 1; }, { nu, vs: n === 2 ? [0, 0.3, 0.6, 0.85, 1] : [0, 0.04, 0.16, 0.28, 0.4, 0.52, 0.64, 0.76, 0.88, 0.97, 1], ...B, qual: COR.a, fora: CABECA });
    const N = [16, 9, 6][n]; for (const l of [1, -1]) { // vidro redondo em aro de lata, um pouco virado para fora
      const e = [CX + l * 0.0365, CY + 0.004, CZ + 0.107], dir = 0.3 * l, cd = Math.cos(dir), sd = Math.sin(dir), em = (a, r, f) => { const px = Math.sin(a) * r, py = Math.cos(a) * r; return [e[0] + px * cd + f * sd, e[1] + py, e[2] - px * sd + f * cd]; };
      g.grade((u, j, s) => { const [r, f, q] = [[0.031, -0.02, 0.6], [0.0305, 0.003, 1], [0.0265, 0.006, 1.15], [0.025, 0.003, 0.6]][j]; [s.x, s.y, s.z] = em(u * TAU, r, f); s.k = q; }, { us: volta(N), vs: [0, 1, 2, 3], fecha: true, sup: 'metal', cor: '#4c4a40', camada: DURO, ...CAB, fora: [e[0], e[1], e[2] - 0.01] });
      g.grade((u, v, s) => { [s.x, s.y, s.z] = em(u * TAU, 0.0255 * v, 0.0045 - 0.002 * v); s.k = 0.8 + 0.5 * (1 - v); }, { us: volta(N), vs: [0, 0.5, 1], fecha: true, sup: 'vidro', rug: 0.12, cor: '#1c2523', camada: DURO, ...CAB, fora: [e[0], e[1], e[2] - 0.2] });
    }
    // o filtro: lata grossa de rosca pendurada no queixo
    const q0 = [CX, CY - 0.066, CZ + 0.118], ax = [0, -0.52, 0.854], up = [0, 0.854, 0.52]; const F = [[0.022, -0.012, 0.6], [0.022, 0.014, 0.8], [0.035, 0.016, 1], [0.0365, 0.02, 1], [0.0365, 0.034, 0.9], [0.0345, 0.036, 0.6], [0.0345, 0.04, 0.6], [0.0365, 0.042, 0.95], [0.0365, 0.068, 1], [0.034, 0.072, 1], [0.03, 0.0715, 0.55], [0, 0.07, 0.45]], J = n === 2 ? [0, 2, 9, 11] : n ? [0, 1, 2, 3, 8, 9, 11] : F.map((_, i) => i);
    g.grade((u, j, s) => { const [r, f, q] = F[J[j]], a = u * TAU, px = Math.sin(a) * r, py = Math.cos(a) * r; s.x = q0[0] + px; s.y = q0[1] + up[1] * py + ax[1] * f; s.z = q0[2] + up[2] * py + ax[2] * f; s.k = q; }, { us: volta([18, 10, 7][n]), vs: J.map((_, i) => i), fecha: true, sup: 'metal', cor: '#5a5a46', camada: DURO, ...CAB, b: O.mandibula, w: 0.25, fora: q0 });
    if (n < 2) for (const [y, yt] of [[0.036, 0.05], [-0.03, -0.02]]) for (const l of [1, -1]) { const p = (az, yy) => { const c = Math.sqrt(1 - Math.min(0.9, (yy / 0.1) ** 2)), d = [Math.sin(az) * c, yy / 0.1, Math.cos(az) * c], R = raioCabeca(...d) + 0.0135; return [CX + d[0] * R, CY + d[1] * R, CZ + d[2] * R, 0.0052]; }; g.tubo([p(l * 1.05, y), p(l * 1.6, y + 0.004), p(l * 2.3, yt), p(l * 3.12, yt)], { lados: 4, fator: 0.5, ...B, qual: COR.a, cor: [0.7, 0.7, 0.7] }); }
  });
  // ---- mata e roça ----------------------------------------------------------------------------------------------------------
  const jamaxim = cj((g, n) => {
    const nu = [24, 15, 10][n], nv = [34, 20, 10][n], y0 = 0.93, y1 = 1.745, zc = -0.265, no = { a: O.peito, b: O.abdome, m: 0, t: 1.2, ponto: undefined }; const osso = (s) => { s.w = suave(1.25, 1.0, s.y) * 0.4; };
    const em = (th, v, d = 0) => { const w = 0.124 + 0.052 * v + 0.01 * sino(v, 0.45, 0.3) - d, p = 0.1 + 0.03 * v + 0.01 * sino(v, 0.45, 0.3) - d, sn = Math.sin(th), cs = Math.cos(th); return [Math.sign(sn) * Math.abs(sn) ** 0.72 * w, y0 + v * (y1 - y0), zc - 0.018 * v + Math.sign(cs) * Math.abs(cs) ** 0.72 * p]; };
    for (const dentro of n < 2 ? [0, 1] : [0]) g.grade((u, v, s, i, j) => { const t = dentro ? 0.62 + v * 0.38 : v; [s.x, s.y, s.z] = em(u * TAU, t, dentro ? 0.008 : (j % 2 ? 0.0065 : 0) - (i % 3 ? 0 : 0.003)); /* cipó em voltas deitadas, com a vara de pé a cada três */ osso(s); s.k = dentro ? 0.35 : (j % 2 ? 0.42 : 1.12) * (i % 3 ? 1 : 0.78) * (0.86 + 0.28 * ruido(u * 30, v * 24, 3)); }, { us: volta(nu), nv: dentro ? 2 : nv, fecha: true, sup: 'palha', rug: 0.95, qual: COR.a, camada: DURO, ...no, vira: !!dentro, fora: (p) => [0, p[1], zc] });
    g.grade((u, v, s) => { [s.x, s.y, s.z] = em(u * TAU, 0); s.x *= v; s.z = zc + (s.z - zc) * v; osso(s); s.k = 0.5; }, { us: volta(nu), vs: [0, 1], fecha: true, sup: 'palha', qual: COR.a, camada: DURO, ...no, fora: [0, 2, zc] });
    for (const [v, r, q] of n === 2 ? [[1, 0.011, 1]] : [[0.012, 0.009, 0.7], [0.36, 0.006, 0.7], [0.68, 0.006, 0.7], [1, 0.0115, 1]]) aro(g, n, (t) => em(t, v, -0.004), r, { sup: 'palha', qual: COR.a, cor: [q, q * 0.95, q * 0.85], ...no, ponto: osso });
    if (n < 2) for (const x of [-1, 1]) for (const z of [-1, 1]) g.tubo([0, 0.33, 0.66, 1.02].map((v) => { const p = em(Math.atan2(x, z), v, -0.004); return [p[0], p[1], p[2], 0.0085]; }), { lados: 5, sup: 'madeira', cor: '#5a4328', camada: DURO, ...no, ponto: osso });
    g.bola(0.012, 1.69, zc - 0.014, [0.138, 0.07, 0.1], { lados: [14, 9, 6][n], fatias: [7, 5, 3][n], irregular: 0.45, semente: 3, sup: 'pano', cor: '#3f3a2c', camada: DURO, ...no, ponto: osso }); if (n < 2) g.tubo([[-0.12, 1.715, zc + 0.02, 0.026], [0.0, 1.76, zc - 0.03, 0.03], [0.11, 1.73, zc - 0.05, 0.024]], { lados: n ? 5 : 8, sup: 'pano', cor: '#5d4a3a', camada: DURO, ...no, ponto: osso });
    alcas(g, n, COR.b);
  });
  return { gibao_vaqueiro, chapeu_vaqueiro, capa_boiadeiro, casaco_general, avental_acougueiro, macacao_mergulho, coturno_antigo, camisa_bordada, luva_alta_tensao, mascara_gas, jamaxim, calca_retalhos: calca({ folga: 0.0115, reta: 0.022, ruga: 0.006 }) };
}
/** raro: a cor de gari não vira farda com fita refletiva. bota: altura em que a barra da calça entra no cano. */
export const VESTE_RARAS = {
  gibao_vaqueiro: { peca: 'gibao_vaqueiro', padrao: 'gibao', corB: '#c79a63', cobre: [], raro: true }, chapeu_vaqueiro: { peca: 'chapeu_vaqueiro', corB: '#4a2d18', achata: true, raro: true }, capa_boiadeiro: { peca: 'capa_boiadeiro', corB: '#4e1f1c', cobre: [], raro: true },
  casaco_general: { peca: 'casaco_general', padrao: 'gala', corB: '#4e1a18', cobre: ['tronco'], raro: true }, avental_acougueiro: { peca: 'avental_acougueiro', padrao: 'mancha', cobre: [], raro: true }, macacao_mergulho: { peca: 'macacao_mergulho', padrao: 'neoprene', corB: '#6b5e36', cobre: ['tronco', 'pernas'], tapa: ['tronco', 'pernas'], raro: true },
  coturno_antigo: { peca: 'coturno_antigo', corB: '#1a120c', bota: 0.44, raro: true }, camisa_bordada: { peca: 'camisa_bordada', padrao: 'bordado', corB: '#7c2a24', cobre: ['tronco'], raro: true }, luva_alta_tensao: { peca: 'luva_alta_tensao', corB: '#a08a62', raro: true },
  mascara_gas: { peca: 'mascara_gas', raro: true }, jamaxim: { peca: 'jamaxim', corB: '#6b5432', raro: true }, calca_retalhos: { peca: 'calca_retalhos', padrao: 'retalho', corB: '#b9ab86', cobre: ['pernas'], raro: true },
};
export const COR_RARAS = { gibao_vaqueiro: '#8a5a34', chapeu_vaqueiro: '#7a4c2a', capa_boiadeiro: '#23293a', casaco_general: '#3a4030', avental_acougueiro: '#c9c2b0', macacao_mergulho: '#1b1e20', coturno_antigo: '#2a1d15', camisa_bordada: '#d8cfb8', luva_alta_tensao: '#b0602a', mascara_gas: '#3b3f34', jamaxim: '#9a7d4c', calca_retalhos: '#4c5866' };
