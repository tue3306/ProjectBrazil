// Sinal de rua: placa de trânsito em dez desenhos (cano torto, tinta descascada, ferrugem nos furos) e a lombada de concreto zebrada de amarelo e preto, gasta no trilho dos pneus.
import { Peca, C, tom, mostrar } from './casa_pecas.js';
const PI = Math.PI, CANO = { cor: '#77756c', sup: 'metal', varia: 0.12 }, COSTAS = { cor: '#6d6b64', sup: 'metal_enferrujado' }, VERM = '#8f2a20', BRANCO = '#c2bba8', AMAR = '#b8902f', PRETO = '#201e1b', AZUL = '#2c4a72';
const LETRA = { P: ['110', '101', '110', '100', '100'], A: ['010', '101', '111', '101', '101'], R: ['110', '101', '110', '101', '101'], E: ['111', '100', '110', '100', '111'], 0: ['111', '101', '101', '101', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 6: ['111', '100', '111', '101', '111'] };
const Y = 2.16;
/** Texto em pastilhas, virado para +z. */
function texto(m, t, h, y, cor, z = 0.034) { const p = h / 5, L = t.length * 4 - 1; [...t].forEach((c, i) => LETRA[c].forEach((l, j) => [...l].forEach((b, k) => { if (b === '1' && m.s() > 0.03) m.caixa(p * 1.03, p * 1.03, 0.006, (i * 4 + k - L / 2 + 0.5) * p, y + (2 - j) * p, z, { cor, sup: 'metal', varia: 0.08 }); }))); }
/** Chapa de n lados com beirada de outra cor. giro: 0 deixa um lado para cima. */
function chapa(m, n, r, cor, beira, giro) { m.tubo(r, r, 0.014, 0, Y, 0.012, { ...COSTAS, rx: PI / 2, ry: 0, lados: n, giro }); m.grupo({ y: Y, z: 0.02, rx: PI / 2 }, () => { m.grupo({ ry: giro }, () => { m.tubo(r, r, 0.012, 0, 0, 0, { cor: beira, sup: 'ferrugem_pintura', lados: n }); m.tubo(r * 0.87, r * 0.87, 0.012, 0, 0.005, 0, { cor, sup: 'ferrugem_pintura', lados: n }); }); }); }
const seta = (m, x, y, a, h, cor) => m.grupo({ x, y, z: 0.034, rz: a }, () => { m.caixa(0.06, h, 0.006, 0, -0.03, 0, { cor, sup: 'metal' }); for (const s of [-1, 1]) m.caixa(0.055, 0.17, 0.006, s * 0.052, h / 2 - 0.05, 0, { cor, sup: 'metal', rz: s * 0.8 }); });
const boneco = (m, x, y, k) => { m.caixa(0.07 * k, 0.07 * k, 0.006, x, y + 0.15 * k, 0.034, { cor: PRETO, sup: 'metal' }); m.caixa(0.08 * k, 0.15 * k, 0.006, x, y + 0.03 * k, 0.034, { cor: PRETO, sup: 'metal' }); for (const s of [-1, 1]) m.caixa(0.035 * k, 0.15 * k, 0.006, x + s * 0.04 * k, y - 0.1 * k, 0.034, { cor: PRETO, sup: 'metal', rz: s * 0.3 }); };
const DESENHO = [
  (m) => { chapa(m, 8, 0.36, VERM, BRANCO, PI / 8); texto(m, 'PARE', 0.17, Y, BRANCO); },
  (m) => { m.grupo({ y: Y, z: 0.02 }, () => { for (let i = 0; i < 7; i++) { const t = i / 7, w = 0.74 * (1 - t); m.caixa(w, 0.098, 0.012, 0, 0.24 - i * 0.094, 0, { cor: VERM, sup: 'ferrugem_pintura' }); if (i > 0 && i < 5) m.caixa(w - 0.2, 0.097, 0.012, 0, 0.24 - i * 0.094, 0.006, { cor: BRANCO, sup: 'ferrugem_pintura' }); } }); },
  (m) => { chapa(m, 22, 0.34, BRANCO, VERM, 0); texto(m, '40', 0.27, Y, PRETO); }, (m) => { chapa(m, 22, 0.34, BRANCO, VERM, 0); texto(m, '60', 0.27, Y, PRETO); },
  (m) => { chapa(m, 4, 0.44, AMAR, PRETO, 0); m.caixa(0.42, 0.035, 0.006, 0, Y - 0.08, 0.034, { cor: PRETO, sup: 'metal' }); for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.045; m.caixa(0.047, 0.09 * Math.cos((i - 3) * 0.42), 0.006, x, Y - 0.06 + 0.045 * Math.cos((i - 3) * 0.42), 0.034, { cor: PRETO, sup: 'metal' }); } },
  (m) => { chapa(m, 4, 0.44, AMAR, PRETO, 0); boneco(m, -0.09, Y, 1.15); boneco(m, 0.1, Y - 0.03, 0.9); },
  (m) => { m.bloco(0.52, 0.6, 0.02, 0, Y - 0.3, 0.02, { cor: AZUL, sup: 'ferrugem_pintura' }); m.caixa(0.085, 0.36, 0.008, 0, Y - 0.05, 0.034, { cor: BRANCO, sup: 'metal' }); m.caixa(0.3, 0.1, 0.008, 0, Y + 0.16, 0.036, { cor: VERM, sup: 'metal' }); },
  (m) => { m.bloco(0.74, 0.28, 0.02, 0, Y - 0.14, 0.02, { cor: PRETO, sup: 'ferrugem_pintura' }); seta(m, 0.02, Y, -PI / 2, 0.5, BRANCO); },
  (m) => { for (const s of [-1, 1]) m.grupo({ y: Y, z: 0.03 + s * 0.006, rz: s * PI / 4 }, () => { m.caixa(1.1, 0.13, 0.014, 0, 0, 0, { cor: BRANCO, sup: 'ferrugem_pintura' }); for (const x of [-0.4, 0.4]) m.caixa(0.18, 0.132, 0.016, x, 0, 0, { cor: VERM, sup: 'ferrugem_pintura' }); }); },
  (m) => { chapa(m, 22, 0.34, BRANCO, VERM, 0); texto(m, '30', 0.27, Y, PRETO); },
];
function placaTransito(v) { const m = new Peca(2301 + v), torto = [0, 0.05, -0.03, 0.02, 0, -0.06, 0.03, 0, -0.04, 0.05][v]; m.monte(0.2, 0.18, 0, 0.002, 0, (q) => (1 - q * q) * 0.05, { cor: '#7d776b', sup: 'concreto' }); m.grupo({ rz: torto, rx: torto * 0.5 }, () => { m.tubo(0.032, 0.032, 2.66, 0, 1.28, -0.02, { ...CANO, lados: 10 }); m.tubo(0.034, 0.036, 0.5, 0, 0.26, -0.02, { cor: '#5f4a38', sup: 'metal_enferrujado', lados: 10 }); DESENHO[v](m); for (const y of [0.13, -0.13]) m.tubo(0.013, 0.013, 0.012, 0, Y + y, 0.04, { cor: '#4a3627', sup: 'metal_enferrujado', rx: PI / 2, lados: 6 }); }); return m; }
/** Uma fatia de 1 m de lombada: 2 m no sentido da pista (x), emendada na vizinha. v: 0 preta, 1 amarela, 2 e 3 as de terra e cimento cru. */
function lombada(v) {
  const m = new Peca(2331 + v), crua = v > 1, cor = crua ? (v === 2 ? '#7a7468' : '#827b6c') : v ? '#a98833' : '#2b2926', H = 0.1, N = 12, h = (t) => H * Math.sin(PI * t) ** 0.8;
  m.pano(N, 6, (a, b) => [(a - 0.5) * 1.9, 0.004 + h(a), (b - 0.5) * 1.0], { cor, sup: 'concreto', varia: 0.18 });
  if (!crua) { for (let i = 0; i < 5; i++) { const a = m.s.entre(0.2, 0.8), z = m.s.entre(-0.42, 0.42), w = m.s.entre(0.1, 0.32); m.pano(3, 2, (u, q) => { const t = Math.max(0, Math.min(1, a + (u - 0.5) * w * 0.7)); return [(t - 0.5) * 1.9, 0.0075 + h(t), z + (q - 0.5) * w * 0.55]; }, { cor: tom('#6b675e', 0.8 + m.s() * 0.3), sup: 'concreto' }); } }
  for (const z of [-0.2, 0.24]) if (m.s() < 0.8) m.pano(6, 1, (u, q) => { const t = 0.12 + u * 0.76; return [(t - 0.5) * 1.9, 0.009 + h(t), z + (q - 0.5) * 0.13]; }, { cor: '#34312c', sup: 'concreto' }); void C; return m;
}
/** Boca de lobo: a grelha no asfalto, torta e entupida de folha, e a tampa de concreto por cima do meio-fio, com a boca preta embaixo. A frente (+z) encosta na calçada. */
function bocaDeLobo(v) {
  const m = new Peca(2351 + v), CONC = { cor: '#8a857a', sup: 'concreto', varia: 0.14 }, falta = 1 + v * 2; m.caixa(0.92, 0.012, 0.5, 0, 0.004, 0.16, { cor: '#14120f', sup: 'concreto' }); for (const z of [-0.09, 0.41]) m.caixa(0.96, 0.03, 0.05, 0, 0.012, z, { ...CONC, cor: '#6f6b62' }); for (const x of [-0.47, 0.47]) m.caixa(0.05, 0.03, 0.5, x, 0.012, 0.16, { ...CONC, cor: '#6f6b62' });
  for (let i = 0; i < 9; i++) if (i !== falta) m.caixa(0.045, 0.028, 0.47, -0.4 + i * 0.1, 0.014, 0.16, { cor: '#5a4636', sup: 'metal_enferrujado', varia: 0.2, ry: i === falta + 1 ? 0.13 : 0 }); m.caixa(0.96, 0.11, 0.05, 0, 0.055, 0.475, { cor: '#0d0c0a', sup: 'concreto' }); m.caixa(1.24, 0.075, 0.62, 0, 0.158, 0.78, { ...CONC, rz: v ? 0.012 : 0, rx: v ? -0.02 : 0 }); m.caixa(0.16, 0.012, 0.05, 0.2, 0.2, 0.78, { cor: '#4a4037', sup: 'metal_enferrujado' });
  for (let i = 0; i < 7; i++) m.caixa(m.s.entre(0.05, 0.12), 0.01, m.s.entre(0.04, 0.09), m.s.entre(-0.42, 0.42), 0.033, m.s.entre(-0.02, 0.36), { cor: tom(['#5b4a2c', '#6b5a35', '#7a7a70'][i % 3], 0.8 + m.s() * 0.4), sup: 'concreto', ry: m.s() * 3 }); return m;
}
export const MODELOS = { placa_transito: placaTransito, lombada, boca_lobo: bocaDeLobo };
export const VARIANTES = { placa_transito: 10, lombada: 4, boca_lobo: 2 };
export const vitrine = () => mostrar(MODELOS, VARIANTES);
