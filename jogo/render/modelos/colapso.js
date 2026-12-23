// Marcas do colapso no chão: dinheiro que não vale mais nada, a cal do campinho e o helicóptero caído. Nota inventada, sem número nem rosto de verdade; aeronave sem emblema.
import { Peca, onda, mostrar } from './casa_pecas.js';

const NOTAS = ['#a9c29c', '#c3a0c0', '#cbb878', '#98b8c4', '#cf9a86'];
/** Uma cédula solta, torta como papel que caiu. */
const nota = (m, x, y, z, a, cor) => m.grupo({ x, y, z, ry: a }, () => { const s = m.s() * 9; m.pano(4, 2, (u, t) => [(u - 0.5) * 0.17, 0.004 + Math.abs(onda(u, t, s)) * 0.022, (t - 0.5) * 0.078], { cor, sup: 'papel' }); m.caixa(0.05, 0.001, 0.05, 0.035, 0.02, 0, { cor: '#d8d2b4', sup: 'papel' }); });
/** Maço cintado. */
const maco = (m, x, y, z, a, cor) => m.grupo({ x, y, z, ry: a }, () => { m.caixa(0.17, 0.035, 0.078, 0, 0.0175, 0, { cor, sup: 'papel' }); m.caixa(0.03, 0.037, 0.081, 0, 0.0185, 0, { cor: '#d9d3bd', sup: 'papel' }); });
function cedulas(v) {
  const m = new Peca(1801 + v), n = [15, 24, 20][v]; for (let i = 0; i < n; i++) { const a = m.s() * 6.283, d = Math.sqrt(m.s()) * 0.52; nota(m, Math.cos(a) * d, i * 0.0012, Math.sin(a) * d, m.s() * 6.283, m.s.um(NOTAS)); }
  if (v === 1) for (let i = 0; i < 5; i++) maco(m, m.s.entre(-0.3, 0.3), 0.01, m.s.entre(-0.3, 0.3), m.s() * 6.283, NOTAS[i % 5]);
  if (v === 2) for (let q = 0; q < 4; q++) for (let i = 0; i < 4 - q; i++) for (const l of [-1, 1]) maco(m, (i - (3 - q) / 2) * 0.18, q * 0.036, l * 0.045, m.s.entre(-0.06, 0.06), NOTAS[(i + q) % 5]);
  return m;
}
/** Risco de cal de um metro, gasto, no sentido do x. */
function linha_cal(v) { const m = new Peca(1811 + v); for (let i = 0; i < 7; i++) { if (m.s() < 0.14) continue; m.mancha(0.085 + m.s() * 0.03, -0.45 + i * 0.15, 0.004, m.s.entre(-0.015, 0.015), { cor: '#cfc7b4', beira: '#b99a7c', sup: 'terra' }); } return m; }

const LATA = '#39424a', FAIXA = '#b9b6a8', FULIGEM = '#17171a', VIDRO = '#0c1215';
const queimou = (x, y, z) => { const q = Math.hypot(x * 0.8 + 0.3, z + 1.2) + Math.sin(x * 5 + z * 3) * 0.25; return q < 1.7 ? [FULIGEM, Math.min(0.92, 1.9 - q)] : null; };
/** Cabine deitada de lado, nariz para +z, vidro furado, uma pá fincada no chão e a outra dobrada por cima. */
function helicoptero_caido(v) {
  const m = new Peca(1821 + v); m.monte(2.3, 3.0, 0, 0.0, 0, (q, x, z) => (1 - q * q) * 0.2 + onda(x * 2, z * 2, v) * 0.04, { cor: '#4a3626', sup: 'terra' });
  m.grupo({ y: 1.02, rz: 1.12, rx: 0.1 }, () => {
    m.com({ cor: LATA, sup: 'metal', rug: 0.7, metal: 0.25, pintar: queimou }); m.bola(1.0, 0, 0, 1.35, { s: [1, 0.96, 1.5], lados: 16 }); m.caixa(1.86, 1.55, 2.9, 0, 0.08, -0.4, { raio: 0.32 }); m.caixa(1.15, 0.5, 2.1, 0, 1.02, -0.65, { raio: 0.18 }); m.com({});
    m.bola(0.9, 0, 0.16, 1.6, { cor: VIDRO, s: [1, 0.84, 1.24], rug: 0.12, metal: 0.2, lados: 14 }); for (const l of [-1, 1]) { m.caixa(0.05, 0.66, 0.95, l * 0.935, 0.24, -0.15, { cor: VIDRO, rug: 0.2 }); m.caixa(0.06, 0.16, 2.8, l * 0.93, -0.32, -0.4, { cor: FAIXA, sup: 'metal' }); }
    m.caixa(0.09, 1.25, 1.05, 0.99, 0.05, -1.05, { cor: '#0b0b0c', sup: 'metal' }); // porta de correr arrancada: um buraco preto
    for (const l of [-1, 1]) { m.vara([l * 1.02, -1.42, -1.7], [l * 1.02, -1.42, 1.9], 0.055, { cor: '#1f211d', sup: 'metal' }); m.vara([l * 1.02, -1.42, 1.9], [l * 1.02, -1.15, 2.35], 0.055, { cor: '#1f211d', sup: 'metal' }); for (const z of [-0.9, 0.9]) m.vara([l * 1.02, -1.42, z], [l * 0.65, -0.6, z], 0.05, { cor: '#1f211d', sup: 'metal' }); }
    m.tubo(0.13, 0.17, 0.5, 0, 1.45, -0.5, { cor: '#1d1f1c', sup: 'metal' }); m.vara([0, 0.1, -1.7], [0, 0.3, -2.7], 0.42, { r2: 0.3, cor: FULIGEM, sup: 'metal_enferrujado', lados: 9 }); for (let i = 0; i < 7; i++) { const a = i * 0.9; m.chapa([[0, 0], [0.16, 0.05], [0.07, 0.42]], 0.015, Math.cos(a) * 0.24, 0.3 + Math.sin(a) * 0.24, -2.655, { cor: '#6d6f6c', sup: 'metal', rz: a, rx: -1.3 }); }
  });
  const pa = (a, b, c, cor = '#191b18') => { m.vara(a, b, 0.075, { cor, sup: 'metal', lados: 4 }); if (c) m.vara(b, c, 0.07, { r2: 0.05, cor, sup: 'metal', lados: 4 }); };
  pa([-1.35, 1.5, -0.4], [-2.4, 0.05, 0.9]); pa([-1.35, 1.55, -0.45], [-1.5, 2.2, -1.9], [-2.1, 1.1, -3.1]); pa([-1.3, 1.6, -0.35], [0.4, 2.3, 0.5], [1.7, 1.75, 1.5]);
  for (let i = 0; i < 16; i++) { const a = m.s() * 6.283, d = 1.7 + m.s() * 1.2; m.chapa([[0, 0], [0.22, 0.03], [0.17, 0.2], [0.03, 0.15]], 0.012, Math.cos(a) * d, 0.012 + m.s() * 0.03, Math.sin(a) * d * 1.2, { cor: m.s.um([LATA, FAIXA, '#2a2c2c', '#7c8288']), sup: 'metal', rx: -1.52 + m.s() * 0.2, rz: m.s() * 6 }); } m.mancha(0.5, 1.5, 0.05, 0.9, { cor: '#4a1512', beira: '#2e0d0c', sup: 'sangue' }); return m;
}
/** A cauda quebrou no ar e caiu à parte. */
function cauda_helicoptero(v) {
  const m = new Peca(1831 + v); m.vara([0, 0.42, 2.0], [0.12, 0.34, -1.6], 0.34, { r2: 0.17, cor: LATA, sup: 'metal', lados: 10 }); m.vara([0, 0.42, 2.02], [0, 0.43, 2.2], 0.3, { cor: FULIGEM, sup: 'metal_enferrujado', lados: 9 }); m.vara([0.03, 0.4, 0.6], [0.05, 0.38, 0.1], 0.31, { r2: 0.29, cor: FAIXA, sup: 'metal', lados: 10 });
  m.grupo({ x: 0.12, y: 0.34, z: -1.7, rz: 0.7 }, () => { m.caixa(0.1, 1.35, 0.7, 0, 0.62, -0.1, { cor: LATA, sup: 'metal', rx: -0.35 }); m.caixa(1.3, 0.07, 0.42, 0, 0.05, 0.5, { cor: LATA, sup: 'metal' }); for (let i = 0; i < 3; i++) m.vara([0.03, 0.95, -0.35], [0.12, 0.95 + Math.cos(i * 2.1) * 0.7, -0.35 + Math.sin(i * 2.1) * 0.7], 0.045, { r2: 0.03, cor: '#191b18', sup: 'metal', lados: 4 }); }); m.fio([[0, 0.5, 2.1], [0.2, 0.2, 2.5], [0.5, 0.03, 2.6]], 0.012, { cor: '#7a2a20' }); m.fio([[-0.1, 0.4, 2.1], [-0.3, 0.1, 2.4], [-0.4, 0.03, 2.9]], 0.012, { cor: '#1a1a1a' }); return m;
}

export const MODELOS = { cedulas, linha_cal, helicoptero_caido, cauda_helicoptero };
export const VARIANTES = { cedulas: 3, linha_cal: 3 };
export const vitrine = () => mostrar(MODELOS, VARIANTES);
