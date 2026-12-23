// O que se vê de uma passagem que ninguém planejou: terra batida no pé do buraco, manilha no muro, tábua no prego, ferro serrado, caco de cobogó, tijolo sem massa,
// seta de giz e o risco do móvel no piso. Os seis primeiros ficam num lado de parede: origem no meio do muro, x ao longo dele, z atravessando.
import { Peca, C, tom, onda, mostrar } from './casa_pecas.js';
const PI = Math.PI, TERRA = { cor: '#6b4a34', sup: 'terra', varia: 0.2 }, CONC = { cor: '#8a867c', sup: 'concreto', varia: 0.1 }, FERRO = { cor: '#5a3420', sup: 'metal_enferrujado' };
/** Terra pisada de quem se arrasta por ali, dos dois lados. */
const rastro = (m, larg = 0.3, op = {}) => { for (const s of [-1, 1]) m.mancha(larg, m.s.entre(-0.04, 0.04), 0.004, s * 0.42, { ...TERRA, beira: '#7d6148', larga: 1.05, irregular: 0.3, ...op }); };
const caco = (m, x, z, cor, sup, w = 0.17) => m.qc(w, 0.07, 0.09, x, 0.035, z, { cor: tom(cor, 0.75 + m.s() * 0.45), sup, ry: m.s() * PI, rz: m.s.entre(-0.25, 0.25) });

function buracoBaixo(v) { const m = new Peca(1601 + v, 0.3); rastro(m, 0.32); m.mancha(0.3, 0, 0.006, 0, { ...TERRA, larga: 1.1 }); for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; caco(m, s * m.s.entre(0.3, 0.46), (i < 3 ? 1 : -1) * m.s.entre(0.2, 0.55), C.tijolo, 'tijolo'); } if (v === 1) for (let i = 0; i < 7; i++) m.fio([[0.2 + m.s() * 0.12, 0.8, 0.09], [0.2 + m.s() * 0.12, 0.72 - m.s() * 0.08, 0.1]], 0.003, { cor: '#3a2c20', sup: 'pano' }); /* pelo de cachorro preso na quina */ return m; }

/** Manilha de concreto de um metro, com a bolsa numa ponta: casca, miolo, beira grossa e o escuro lá dentro. */
function manilha(v) {
  const m = new Peca(1605 + v, 0.35), R = 0.52, r = 0.43, L = 0.78, y0 = 0.43, volta = (a, q, z) => [Math.sin(a) * q, y0 + Math.cos(a) * q, z]; const casca = (q, z0, z1, op) => m.pano(26, 4, (u, t) => { const a = u * PI * 2; return volta(a, q * (1 + onda(a, t * 2, v) * 0.006), z0 + (z1 - z0) * t); }, { ...CONC, dupla: true, ...op });
  casca(R, -L, L, { pintar: (x, y) => (y < 0.3 ? ['#4d5140', 0.5 * (1 - y / 0.3)] : null) }); casca(r, -L, L, { cor: '#4a4740' }); casca(R + 0.075, L - 0.17, L, {}); const aro = (a0, a1, z) => m.pano(26, 1, (u, t) => volta(u * PI * 2, a0 + (a1 - a0) * t, z), { ...CONC, dupla: true, cor: '#97938a' }); aro(r, R + 0.075, L); aro(R, R + 0.075, L - 0.17); aro(r, R, -L);
  for (const z of [-0.16, 0.16]) m.pano(18, 2, (u, t) => volta(u * PI * 2, r * 0.995 * t, z), { cor: '#0b0a09', sup: 'liso', dupla: true, rug: 1, varia: 0 }); // o fundo escuro
  m.pano(6, 3, (u, t) => { const a = PI + (u - 0.5) * 1.5; return [Math.sin(a) * (r - 0.012), y0 + Math.cos(a) * (r - 0.012), -L + t * 2 * L]; }, { cor: '#2f2a22', sup: 'terra' }); for (const s of [-1, 1]) { m.monte(0.2, 0.32, s * 0.52, 0, s * 0.42, (q) => (1 - q * q) * 0.2, { ...TERRA, sup: 'terra' }); m.monte(0.17, 0.26, -s * 0.54, 0, s * 0.36, (q) => (1 - q * q) * 0.15, { ...TERRA }); m.mancha(0.2, 0, 0.005, s * 0.95, { ...TERRA, larga: 1.2 }); }
  if (v === 1) { m.fio([[-0.2, y0 + R - 0.02, 0.5], [-0.05, y0 + R + 0.012, 0.52], [0.22, y0 + R - 0.03, 0.46]], 0.006, { cor: '#1f1d1b', sup: 'liso' }); } return m; // trinca na casca
}

/** O vão de quatro tábuas: duas ainda pendem do prego de cima, abertas feito cortina; uma ficou torta na beira e outra caiu no mato. */
function tabuaSolta(v) {
  const m = new Peca(1611 + v, 0.3), H = 1.9, cs = ['#77624a', '#86735a', '#665441', '#8a5a50']; const tabua = (cor) => { m.qc(0.152, H, 0.022, 0, H / 2 - 1.62, 0, { cor, sup: 'tabua_velha', k: 0.006 }); m.tubo(0.012, 0.012, 0.012, 0, 0, 0.018, { ...FERRO, lados: 6, rx: PI / 2 }); }; const s = v ? -1 : 1;
  m.grupo({ x: -0.25 * s, y: 1.62, z: 0.034, rz: -0.3 * s, rx: -0.05 }, () => tabua(cs[0])); m.grupo({ x: 0.13 * s, y: 1.62, z: 0.062, rz: 0.47 * s, rx: 0.08 }, () => tabua(cs[v ? 3 : 1])); m.grupo({ x: 0.27 * s, y: 1.62, z: 0.03, rz: 0.1 * s, rx: 0.02 }, () => tabua(cs[2]));
  m.grupo({ x: 0.12 * s, y: 0.03, z: 0.52, ry: 0.35 * s, rz: PI / 2 }, () => m.qc(0.022, 1.3, 0.15, 0, 0, 0, { cor: cs[1], sup: 'tabua_velha', k: 0.006 })); rastro(m, 0.28); m.mancha(0.3, 0, 0.005, 0, TERRA); return m;
}
function gradeSerrada() { const m = new Peca(1617, 0.3); for (const [x, z, g] of [[-0.12, 0.4, 0.5], [0.2, 0.52, 1.2]]) m.vara([x - Math.cos(g) * 0.4, 0.012, z - Math.sin(g) * 0.4], [x + Math.cos(g) * 0.4, 0.012, z + Math.sin(g) * 0.4], 0.01, { ...FERRO, lados: 6 }); m.mancha(0.22, 0, 0.012, 0.02, { cor: '#4a2a18', beira: '#7a4a2a', sup: 'terra', larga: 1.5 }); rastro(m, 0.24); /* tira de pano que ficou na ponta */ m.pano(2, 5, (u, t) => [-0.05 + (u - 0.5) * 0.07, 1.06 - t * 0.26, 0.02 + Math.sin(t * 5) * 0.02], { cor: '#7a3a34', dupla: true }); return m; }
function cobogoRompido(v) { const m = new Peca(1619 + v, 0.3); for (let i = 0; i < 12; i++) { const s = i % 3 ? 1 : -1; m.grupo({ x: m.s.entre(-0.42, 0.42), y: 0.03, z: s * m.s.entre(0.12, 0.62), ry: m.s() * 6, rz: m.s.entre(-0.3, 0.3) }, () => { const w = m.s.entre(0.08, 0.2); m.qc(w, 0.05, 0.04, 0, 0, 0, CONC); if (i % 2) m.qc(0.04, 0.05, w * 0.8, w * 0.4, 0, w * 0.3, CONC); }); } m.mancha(0.4, 0, 0.005, 0.1, { cor: '#a39d8e', beira: '#8a8474', sup: 'terra' }); return m; }

/** O reboco caiu e mostra o tijolo baiano assentado sem massa: um ou dois já saindo do lugar, e o farelo no chão. */
function tijoloSolto(v) {
  const m = new Peca(1623 + v, 0.25), L = 0.29, A = 0.182; for (const s of [-1, 1]) { m.q(0.8, 0.94, 0.01, 0, 0, s * 0.072, { cor: '#1c1512', sup: 'liso', rug: 1, k: 0.002, varia: 0 }); for (let l = 0; l < 5; l++) for (let q = -1; q < 4; q++) { const x0 = Math.max(-0.4, -0.43 + q * L + (l % 2) * L * 0.5), x1 = Math.min(0.4, x0 < -0.399 ? -0.43 + (q + 1) * L + (l % 2) * L * 0.5 - 0.014 : x0 + L - 0.014); if (x1 - x0 < 0.05 || (l === 4 && m.s() > 0.7)) continue; const sai = m.s() > 0.8 ? 0.045 : 0; m.q(x1 - x0, A - 0.014, 0.05, (x0 + x1) / 2, 0.004 + l * A, s * (0.062 + sai), { cor: tom(C.tijolo, 0.62 + m.s() * 0.4), sup: 'concreto', rug: 1, k: 0.01 }); } m.mancha(0.2, m.s.entre(-0.15, 0.15), 0.004, s * 0.2, { cor: '#8d573c', beira: '#7a5a48', sup: 'terra', larga: 1.6 }); caco(m, m.s.entre(-0.3, 0.3), s * 0.3, C.tijolo, 'tijolo', 0.12); } return m;
}

/** Traço de giz no chão: falhado, da grossura de um dedo. */
const giz = (m, x0, z0, x1, z1, cor = '#d9d4c4') => { const n = Math.max(3, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.05)), nx = -(z1 - z0), nz = x1 - x0, c = Math.hypot(nx, nz) || 1; let i = 0; while (i < n) { const k = Math.min(n, i + 2 + Math.floor(m.s() * 4)); m.pano(1, Math.max(1, k - i), (u, t) => { const q = (i + (k - i) * t) / n, w = (u - 0.5) * 0.026 * (0.7 + 0.5 * Math.sin(q * 40 + x0 * 9)); const e = Math.sin(q * 6 + z0 * 7) * 0.008; return [x0 + (x1 - x0) * q + (nx / c) * (w + e), 0.0035, z0 + (z1 - z0) * q + (nz / c) * (w + e)]; }, { cor, sup: 'liso', dupla: true, rug: 1, varia: 0.12 }); i = k + (m.s() > 0.7 ? 1 : 0); } };
/** A seta aponta para +z: quem gera o mapa vira para a passagem. 0: seta. 1: seta e olho. 2: última casa da amarelinha com a seta saindo dela. */
function gizChao(v) {
  const m = new Peca(1629 + v, 0); const seta = (z0, z1) => { giz(m, 0, z0, 0.01, z1); giz(m, 0.01, z1, -0.13, z1 - 0.14); giz(m, 0.01, z1, 0.14, z1 - 0.13); };
  if (v === 0) seta(-0.36, 0.38); else if (v === 1) { seta(-0.02, 0.42); for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2, b = ((i + 1) / 9) * PI * 2; giz(m, Math.cos(a) * 0.2, -0.27 + Math.sin(a) * 0.1, Math.cos(b) * 0.2, -0.27 + Math.sin(b) * 0.1); } giz(m, -0.03, -0.27, 0.04, -0.26); giz(m, 0, -0.3, 0.01, -0.23); } else { for (const [a, b, c, d] of [[-0.3, -0.42, 0.3, -0.42], [-0.3, -0.05, 0.3, -0.05], [-0.3, -0.42, -0.3, -0.05], [0.3, -0.42, 0.3, -0.05], [0, -0.42, 0, -0.05]]) giz(m, a, b, c, d, '#c9a9a4'); seta(0.02, 0.42); } return m;
}
/** Dois riscos claros e o pó: os pés do móvel, sempre pelo mesmo caminho. Arrasta ao longo de x. */
function riscoPiso(v) { const m = new Peca(1633 + v, 0); for (const z of [-0.36, 0.02]) for (let i = 0; i < 4; i++) { const d = i * 0.014, curva = 0.05 + v * 0.05; m.pano(8, 1, (u, t) => [-0.47 + u * 0.94, 0.0035 + i * 0.0002, z + d + Math.sin(u * PI) * curva + (t - 0.5) * 0.009 * (0.5 + Math.sin(u * 9 + i) * 0.4)], { cor: i % 2 ? '#c2ab84' : '#a88f68', sup: 'madeira', dupla: true, varia: 0.1 }); } m.mancha(0.09, 0.4, 0.003, -0.1, { cor: '#b9a27a', sup: 'terra', larga: 1.8 }); return m; }

export const MODELOS = { buraco_baixo: buracoBaixo, manilha_muro: manilha, tabua_solta: tabuaSolta, grade_serrada: gradeSerrada, cobogo_rompido: cobogoRompido, tijolo_solto: tijoloSolto, giz_chao: gizChao, risco_piso: riscoPiso };
export const VARIANTES = { buraco_baixo: 2, manilha_muro: 2, tabua_solta: 2, cobogo_rompido: 2, tijolo_solto: 2, giz_chao: 3, risco_piso: 2 };
export const vitrine = () => mostrar(MODELOS, VARIANTES);
