// O estúdio do jornal: câmera com tripé de roda, refletor de pé, bancada comprida e o painel do fundo. A frente de tudo é +z, como a da televisão da sala.
import { Peca, C, tom, mostrar, papel, copo, caneca, trapo } from './casa_pecas.js';
const PI = Math.PI, PRETO = { cor: '#1b1c1f', sup: 'plastico' }, METAL = { cor: C.aco_escuro, sup: 'metal' };

/** Câmera grande de estúdio, com o visor virado para trás, a luz vermelha em cima e o cabo descendo até o chão. */
function camera(v) {
  const m = new Peca(2201 + v), luz = new Peca(1, 0);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, x = Math.cos(a), z = Math.sin(a); m.vara([0, 0.92, 0], [x * 0.38, 0.09, z * 0.38], 0.019, { ...METAL, lados: 8 }); m.vara([0, 0.4, 0], [x * 0.25, 0.4, z * 0.25], 0.009, { ...METAL, lados: 6 }); m.tubo(0.045, 0.045, 0.026, x * 0.38, 0.045, z * 0.38, { cor: C.preto, sup: 'borracha', rz: PI / 2, ry: -a, lados: 12 }); }
  m.tubo(0.034, 0.042, 0.42, 0, 0.94, 0, { cor: C.aco, sup: 'metal', lados: 12 }); m.tubo(0.075, 0.06, 0.07, 0, 1.17, 0, { ...PRETO, lados: 14 });
  m.grupo({ y: 1.22, rx: 0.03 }, () => {
    m.q(0.24, 0.27, 0.5, 0, 0, -0.04, { ...PRETO, cor: '#25272b', k: 0.02 }); m.q(0.17, 0.06, 0.3, 0, 0.27, -0.06, { ...PRETO, k: 0.012 }); m.vara([0, 0.4, -0.18], [0, 0.4, 0.08], 0.013, { ...PRETO, lados: 8 }); for (const z of [-0.18, 0.08]) m.vara([0, 0.31, z], [0, 0.4, z], 0.011, { ...PRETO, lados: 7 });
    m.torno([[0, 0], [0.07, 0], [0.07, 0.1], [0.085, 0.11], [0.085, 0.19], [0.1, 0.24], [0.09, 0.24], [0.072, 0.17], [0, 0.16]], 0, 0.14, 0.2, { ...PRETO, cor: '#141517', rx: PI / 2, lados: 22 }); m.bola(0.072, 0, 0.14, 0.35, { cor: '#18222e', sup: 'vidro', rug: 0.04, s: [1, 1, 0.35], lados: 18 }); m.tubo(0.087, 0.087, 0.03, 0, 0.14, 0.31, { cor: '#6b2a22', sup: 'plastico', rx: PI / 2, lados: 22, aberto: true });
    m.grupo({ x: -0.2, y: 0.23, z: -0.08 }, () => { m.q(0.13, 0.1, 0.17, 0, 0, 0, { ...PRETO, k: 0.012 }); m.tubo(0.03, 0.045, 0.06, 0, 0.05, -0.11, { cor: C.preto, sup: 'borracha', rx: PI / 2, lados: 12 }); });
    for (let i = 0; i < 4; i++) m.tubo(0.009, 0.009, 0.008, 0.124, 0.06 + i * 0.045, -0.16, { cor: ['#8d2a22', C.aco, C.aco, '#3b5a44'][i], sup: 'plastico', rz: PI / 2, lados: 8 }); m.caixa(0.004, 0.1, 0.16, 0.123, 0.15, 0.03, { cor: '#4b4e55', sup: 'metal' });
    luz.grupo({ y: 1.22, rx: 0.03 }, () => luz.q(0.034, 0.02, 0.022, 0, 0.33, 0.08, { cor: '#ff2a18', sup: 'liso', brilho: 3, k: 0.004 }));
    for (const s of [-1, 1]) m.vara([s * 0.07, -0.01, -0.2], [s * 0.2, -0.13, -0.56], 0.01, { ...METAL, lados: 7 }); for (const s of [-1, 1]) m.vara([s * 0.175, -0.106, -0.49], [s * 0.2, -0.13, -0.56], 0.017, { cor: C.preto, sup: 'borracha', lados: 8 });
  });
  m.fio([[0.06, 1.3, -0.3], [0.14, 0.9, -0.3], [0.12, 0.35, -0.22], [0.2, 0.02, -0.3], [0.36, 0.012, -0.36], [0.48, 0.012, -0.24]], 0.011, { cor: '#16171a', sup: 'borracha', lados: 7 }); trapo(m, 0, 1.52, -0.12, 0.24, 0.2, { cor: '#5c5548', alto: 0.02 }); return [{ molde: m, papel: 'corpo' }, { molde: luz, papel: 'luz' }];
}
/** Refletor de pé alto, com quatro abas de lata em volta da boca e um peso de areia segurando a base. */
function refletor(v) {
  const m = new Peca(2211 + v), luz = new Peca(1, 0); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; m.vara([0, 0.62, 0], [Math.cos(a) * 0.4, 0.02, Math.sin(a) * 0.4], 0.013, { ...METAL, lados: 7 }); m.bola(0.02, Math.cos(a) * 0.4, 0.02, Math.sin(a) * 0.4, { cor: C.borracha, sup: 'borracha', lados: 7 }); }
  m.vara([0, 0.3, 0], [0, 1.3, 0], 0.016, { cor: C.aco, sup: 'metal', lados: 9 }); m.vara([0, 1.25, 0], [0, 1.86, 0], 0.011, { cor: C.aco, sup: 'metal', lados: 9 }); m.tubo(0.027, 0.027, 0.05, 0, 1.28, 0, { ...PRETO, lados: 10 }); m.vara([0.02, 1.28, 0], [0.07, 1.28, 0], 0.008, { ...PRETO, lados: 6 });
  const cabeca = { y: 1.92, rx: 0.32 }; m.grupo(cabeca, () => {
    m.torno([[0, 0], [0.09, 0], [0.13, 0.05], [0.145, 0.2], [0.145, 0.26], [0.135, 0.26], [0.13, 0.2], [0, 0.17]], 0, 0, -0.14, { cor: '#2b2d31', sup: 'metal', rx: PI / 2, lados: 24 }); for (let i = 0; i < 5; i++) m.tubo(0.149, 0.149, 0.006, 0, 0, -0.06 + i * 0.03, { cor: '#1c1d20', sup: 'metal', rx: PI / 2, lados: 24, aberto: true });
    for (let i = 0; i < 4; i++) m.grupo({ rz: (i * PI) / 2 }, () => m.grupo({ y: 0.14, z: 0.12, rx: i % 2 ? 0.5 : 0.72 }, () => m.caixa(0.25, 0.004, 0.17, 0, 0.01, 0.085, { cor: '#232428', sup: 'metal', gasto: 0.8 }))); for (const s of [-1, 1]) m.vara([s * 0.155, 0, -0.01], [s * 0.05, -0.17, 0], 0.008, { ...METAL, lados: 6 }); m.vara([-0.155, 0, -0.01], [0.155, 0, -0.01], 0.006, { ...METAL, lados: 6 });
  });
  luz.grupo(cabeca, () => luz.torno([[0.128, 0], [0.09, 0.014], [0, 0.022]], 0, 0, 0.045, { cor: '#fff0cf', sup: 'liso', brilho: 3.2, rx: PI / 2, lados: 24 }));
  m.pedra(0.11, 0.17, 0.05, -0.12, { cor: '#4a3a26', sup: 'couro', irregular: 0.3, s: [1.3, 0.5, 0.8] }); m.fio([[0, 1.8, -0.1], [0.04, 1.1, -0.04], [0.05, 0.4, -0.05], [0.18, 0.012, -0.28], [0.44, 0.012, -0.3]], 0.008, { cor: '#17171a', sup: 'borracha', lados: 6 }); return [{ molde: m, papel: 'corpo' }, { molde: luz, papel: 'luz' }];
}
/** Bancada do jornal: só a frente é bonita. Do lado de quem senta é compensado cru, com fita e fio. */
function bancada(v) {
  const m = new Peca(2221 + v), azul = '#22384c', cru = { cor: C.compensado, sup: 'madeira' };
  for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6 - 0.5, a = u * 0.34; m.grupo({ x: u * 2.7, z: 0.3 - Math.abs(u) * Math.abs(u) * 0.62, ry: a }, () => { m.q(0.462, 0.74, 0.03, 0, 0, 0, { cor: i % 2 ? azul : tom(azul, 1.14), sup: 'plastico', rug: 0.4, k: 0.004 }); m.caixa(0.462, 0.035, 0.012, 0, 0.6, 0.02, { cor: '#a99a6c', sup: 'metal', rug: 0.35 }); m.caixa(0.462, 0.07, 0.012, 0, 0.035, 0.018, { cor: '#14161a', sup: 'plastico' }); }); }
  m.chapa([[-1.42, -0.3], [1.42, -0.3], [1.4, 0.2], [0.9, 0.34], [0, 0.4], [-0.9, 0.34], [-1.4, 0.2]], 0.035, 0, 0.775, 0, { cor: '#1f2226', sup: 'plastico', rug: 0.24, rx: PI / 2 }); for (const x of [-1.3, 0, 1.3]) m.q(0.03, 0.74, 0.46, x, 0, -0.02, cru); m.q(2.6, 0.02, 0.3, 0, 0.36, -0.06, cru);
  papel(m, -0.12, 0.78, -0.12, { ry: 0.08, linhas: 9, w: 0.21, d: 0.29 }); papel(m, 0.13, 0.782, -0.1, { ry: -0.2, linhas: 7, w: 0.21, d: 0.29, amassado: 0.02 }); papel(m, 0.72, 0.012, 0.5, { ry: 0.9, linhas: 8, w: 0.21, d: 0.29 }); copo(m, 0.46, 0.776, -0.1, { liquido: '#7d8a86' }); caneca(m, -0.62, 0.776, -0.08, { ry: 0.7 });
  m.grupo({ x: 0.3, y: 0.776, z: 0.08 }, () => { m.tubo(0.05, 0.055, 0.018, 0, 0.009, 0, { ...PRETO, lados: 14 }); m.fio([[0, 0.02, 0], [0.01, 0.13, -0.01], [-0.03, 0.22, -0.07]], 0.006, { ...PRETO, lados: 7 }); m.pilula(0.013, 0.05, -0.036, 0.236, -0.085, { cor: C.preto, sup: 'borracha', rx: -0.7, lados: 9 }); });
  m.fio([[0.3, 0.77, 0.02], [0.32, 0.5, -0.2], [0.4, 0.05, -0.3], [0.9, 0.012, -0.42]], 0.006, { cor: '#17171a', sup: 'borracha', lados: 5 }); if (v) m.mancha(0.24, -0.3, 0.777, 0.02, { cor: C.sangue_seco, sup: 'sangue' }); return m;
}
/** Painel do fundo: cidade desenhada em faixas, sem nome nem marca, com a umidade subindo e uma placa solta. */
function painel(v) {
  const m = new Peca(2231 + v), z = -0.38, cores = ['#1c2d3d', '#243a4e', '#2c475e']; for (let i = 0; i < 3; i++) m.grupo({ x: (i - 1) * 0.98, rz: i === 2 ? -0.018 : 0 }, () => { m.q(0.965, 2.34, 0.03, 0, 0.03, z, { cor: cores[i % 3], sup: 'plastico', rug: 0.55, k: 0.005 }); m.mancha(0.4, (i - 1) * 0.12, 0.22, z + 0.0165, { cor: i === 1 ? '#3a4338' : '#2c3834', sup: 'papel', rx: PI / 2 }); });
  const s = m.s; let x = -1.4; while (x < 1.36) { const w = s.entre(0.1, 0.24), h = s.entre(0.24, 0.92); if (x + w > 1.42) break; m.caixa(w - 0.012, h, 0.01, x + w / 2, 0.82 + h / 2, z + 0.021, { cor: s.um(['#5f7f93', '#486679', '#7793a0', '#39566a']), sup: 'plastico', rug: 0.5 }); for (let q = 0; q < h * 9; q++) if (s.chance(0.4)) m.caixa(0.018, 0.022, 0.004, x + 0.03 + s() * (w - 0.07), 0.88 + s() * (h - 0.1), z + 0.028, { cor: '#c9b37a', sup: 'liso' }); x += w; }
  m.caixa(2.86, 0.05, 0.014, 0, 0.8, z + 0.022, { cor: '#a99a6c', sup: 'metal', rug: 0.35 }); m.caixa(2.86, 0.02, 0.012, 0, 0.74, z + 0.021, { cor: '#7d2a22', sup: 'plastico' }); for (const q of [-1.2, 0, 1.2]) { m.vara([q, 0.02, z - 0.02], [q, 2.2, z - 0.02], 0.016, { cor: C.pinus, sup: 'madeira', lados: 4 }); } for (const q of [-1.2, 1.2]) m.pedra(0.09, q, 0.04, z + 0.06, { cor: '#4a3a26', sup: 'couro', irregular: 0.3, s: [1.2, 0.5, 0.8] }); return m;
}
export const MODELOS = { camera_estudio: camera, refletor_estudio: refletor, bancada_jornal: bancada, painel_estudio: painel };
export const VARIANTES = { camera_estudio: 1, refletor_estudio: 1, bancada_jornal: 2, painel_estudio: 1 };
export const vitrine = () => mostrar(MODELOS, VARIANTES);
