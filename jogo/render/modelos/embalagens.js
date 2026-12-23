// Embalagem impressa: caixa, frasco, lata, pacote, sachê, bisnaga e cartela que recebem um desenho de verdade (estampas.js) em vez de um símbolo colado.
// Medidas em metros; a estampa manda na cara, a peça manda na forma. A frente é +z e o rótulo redondo fica virado um pouco para +x, que é de onde a foto olha.
import { C, LINHO, tom, onda } from './casa_pecas.js';
import { FINO } from '../fino.js';
export const PI = Math.PI;
const ALU = { cor: '#b9bdbd', sup: 'metal', rug: 0.3, metal: 0.85 };

/** Pano com v para cima e a frente para fora (o de casa_pecas é feito para o que está deitado). fn e uv recebem u e v de 0 a 1. */
const folha = (m, nu, nv, fn, { uv, ...op } = {}) => m.pano(nu, nv, (u, v) => fn(u, 1 - v), { ...op, uv: uv ? (u, v) => uv(u, 1 - v) : (u, v) => [0.002 + u * 0.996, 0.998 - v * 0.996] });
/** Folha impressa no plano xy, virada para +z, com o centro em x, y, z. */
export const face = (m, nome, w, h, x, y, z, op = {}) => folha(m, 1, 1, (u, v) => [x + (u - 0.5) * w, y + (v - 0.5) * h, z], { sup: 'papel', rug: 0.55, varia: 0, ...op, cor: '#ffffff', estampa: nome });
/** Caixa de papelão fino impressa: frente (e costas), lado e topo. Estampas: nome, nome:lado, nome:topo.
 * No mundo, de duas faces rentes a menor sobe (pecas_rente.js): a quina é mais viva lá para a face lisa da caixa ser maior que o impresso, senão ela sobe e o cobre. */
export function caixaImpressa(m, nome, { w, h, d, cor = '#d9d3c2', aberta = false, rug = 0.42, lado = `${nome}:lado`, topo = `${nome}:topo` } = {}) {
  m.q(w, h, d, 0, 0, 0, { cor, sup: 'papel', rug, k: FINO.liga ? 0.0014 : 0.0004, gasto: 0.25, gastoCor: '#a98f68', base: 0, varia: 0.02 }); const f = 0.00025, op = { sup: 'papel', rug };
  const g = (r, larg, alt, prof, y, n) => m.grupo(r, () => face(m, n, larg - 0.002, alt - 0.002, 0, y, prof + f, op));
  g({}, w, h, d / 2, h / 2, nome); g({ ry: PI }, w, h, d / 2, h / 2, nome); g({ ry: PI / 2 }, d, h, w / 2, h / 2, lado); g({ ry: -PI / 2 }, d, h, w / 2, h / 2, lado); if (!aberta) m.grupo({ y: h, rx: -PI / 2 }, () => face(m, topo, w - 0.002, d - 0.002, 0, 0, f, op));
  else { m.caixa(w * 0.94, 0.0006, d * 0.88, 0, h + 0.0004, 0, { cor: '#120e0a' }); m.pano(1, 3, (u, v) => [(u - 0.5) * w * 0.98, h + Math.sin(v * 1.5) * d * 0.75, -d / 2 - (1 - Math.cos(v * 1.5)) * d * 0.5], { cor, sup: 'papel', dupla: true, rug }); }
}
/** Rótulo que abraça um redondo. arco: quanto da volta ele cobre (1 = inteira, e o desenho se repete duas vezes se vezes = 2).
 * No mundo o corpo tem poucos lados. O rótulo dobra no meio dos lados dele (lados: os do torno do corpo) e passa por fora das quinas: assim o corpo não o atravessa
 * e as faces não ficam paralelas, que é quando pecas_rente.js sobe uma por cima da outra. O frasco não pode ter peça escondida por dentro no mundo: ela é empurrada para fora e cobre o rótulo. */
export function rotuloImpresso(m, nome, r, y, h, { arco = 0.62, r2 = r, meio = 0.42, vezes = 1, rug = 0.5, sup = 'papel', lados = 14 } = {}) {
  const op = { cor: '#ffffff', sup, rug, estampa: nome }; if (FINO.liga) return folha(m, 10, 1, (u, v) => { const a = meio + (u - 0.5) * arco * PI * 2, R = r + (r2 - r) * v; return [Math.sin(a) * R, y + v * h, Math.cos(a) * R]; }, { ...op, uv: (u, v) => [u * vezes, 0.002 + v * 0.996] });
  const P = (PI * 2) / lados, a0 = meio - arco * PI, a1 = meio + arco * PI, A = [a0]; for (let k = Math.ceil((a0 + 0.03) / P - 0.5); (k + 0.5) * P < a1 - 0.03; k++) A.push((k + 0.5) * P); A.push(a1); const n = A.length - 1, em = (u) => A[Math.round(u * n)];
  return folha(m, n, 1, (u, v) => { const a = em(u), R = (r + (r2 - r) * v + 0.0004) / Math.cos(a - Math.round(a / P) * P); return [Math.sin(a) * R, y + v * h, Math.cos(a) * R]; }, { ...op, uv: (u, v) => [((em(u) - a0) / (a1 - a0)) * vezes, 0.002 + v * 0.996] });
}
/** Tampa de rosca com estrias. */
export function tampa(m, r, h, y, { cor = C.osso, estrias = 36, sup = 'plastico', rug = 0.4, x = 0, z = 0 } = {}) {
  m.torno([[0, 0], [r, 0], [r, h * 0.9], [r * 0.93, h], [0, h]], x, y, z, { cor, sup, rug, lados: 14 }); if (FINO.liga) for (let i = 0; i < estrias; i++) { const a = (i / estrias) * PI * 2; m.caixa(r * 0.075, h * 0.74, r * 0.06, x + Math.sin(a) * r, y + h * 0.43, z + Math.cos(a) * r, { cor: tom(cor, 0.92), sup, rug, ry: a }); }
}
/** Lata lisa impressa de ponta a ponta (refrigerante, cerveja, óleo). */
export function lataImpressa(m, nome, { h = 0.122, r = 0.033, topo = 0.82, anel = '#b9bdbd', arco = 1, meio = 0.42 } = {}) {
  const L = FINO.liga ? 12 : 12; m.torno([[0, 0.004], [r * 0.7, 0.003], [r * 0.76, 0], [r * 0.82, 0.002], [r * 0.99, h * 0.085], [r, h * 0.1], [r, h * 0.86], [r * 0.985, h * 0.885], [r * topo, h * 0.965], [r * topo * 1.03, h * 0.985], [r * topo * 1.02, h], [r * topo * 0.97, h], [r * topo * 0.93, h * 0.972], [0, h * 0.972]], 0, 0, 0, { ...ALU, cor: anel, lados: L });
  rotuloImpresso(m, nome, r * 1.0025, h * 0.1, h * 0.76, { arco, meio, rug: 0.24, sup: 'metal', lados: L });
  m.grupo({ y: h * 0.975, ry: 0.5 }, () => { m.torno([[r * 0.19, 0], [r * 0.27, 0.0002], [r * 0.27, 0.0011], [r * 0.19, 0.0011], [r * 0.19, 0]], 0, 0.0007, -r * 0.08, { ...ALU, lados: 10, s: [1, 1, 1.5] }); m.bola(0.0016, 0, 0.0016, r * 0.18, { ...ALU, lados: 8, s: [1, 0.6, 1] }); m.torno([[r * 0.3, 0], [r * 0.33, 0.0004], [r * 0.3, 0.0004]], 0, 0, r * 0.36, { ...ALU, cor: '#7c8080', lados: 10, s: [1, 1, 0.85] }); });
}
/** Lata de mantimento: friso, aro e papel impresso em volta. */
export function latariaImpressa(m, nome, { h = 0.1, r = 0.036, arco = 1, meio = 0.42, chave = true } = {}) {
  const P = [[0, 0.0015], [r * 0.93, 0.0015], [r * 0.95, 0], [r * 1.015, 0.0005], [r * 1.015, 0.0035], [r * 0.985, 0.005]]; for (let i = 0; i < 4; i++) { const y = h * (0.12 + i * 0.022); P.push([r * 0.985, y], [r * 0.965, y + h * 0.008], [r * 0.985, y + h * 0.016]); } P.push([r * 0.985, h - 0.005], [r * 1.015, h - 0.0035], [r * 1.015, h - 0.0003], [r * 0.95, h], [r * 0.93, h - 0.0028], [0, h - 0.0028]);
  m.torno(P, 0, 0, 0, { ...ALU, cor: '#a7aaa7', lados: 12 }); rotuloImpresso(m, nome, r * 1.001, h * 0.075, h * 0.85, { arco, meio, lados: 12 });
  if (chave) { m.grupo({ y: h - 0.0024, ry: 0.4 }, () => { m.torno([[r * 0.2, 0], [r * 0.27, 0], [r * 0.27, 0.0012], [r * 0.2, 0.0012], [r * 0.2, 0]], 0, 0.0008, -r * 0.18, { ...ALU, lados: 10, s: [1, 1, 1.25] }); m.q(r * 0.2, 0.0012, r * 0.42, 0, 0.0006, r * 0.3, { ...ALU, k: 0.0004 }); m.bola(0.0022, 0, 0.0018, r * 0.48, { ...ALU, lados: 8, s: [1, 0.6, 1] }); }); }
}
/** Pacote de plástico ou papel, cheio, com solda serrilhada em cima e embaixo e o desenho na frente inteira. cheio: barriga; mole: amassado. */
export function pacoteImpresso(m, nome, { w = 0.13, h = 0.2, d = 0.06, mole = 1, rug = 0.3, sup = 'plastico', costas, solda = 0.012, grao = 0 } = {}) {
  const s = m.s() * 9, barriga = (u, t) => Math.max(0, Math.sin(Math.min(1, Math.max(0, t)) * PI)) ** 0.45 * Math.max(0, 1 - Math.abs(u - 0.5) ** 3.2 * 9.2) ** 0.5; const ruga = (u, t, k) => (onda(u * 2.6, t * 3.1, s + k) * 0.0032 + onda(u * 9, t * 4, s * 2 + k) * 0.0009 * (1 + 2 * Math.abs(t - 0.5))) * mole + (grao ? Math.sin(u * 60 + s) * Math.sin(t * 95 - s) * grao : 0);
  const cara = (lado, op) => folha(m, 9, 11, (u, t) => { const b = barriga(u, t), x = (u - 0.5) * w * (1 - 0.055 * b), ponta = Math.min(1, Math.min(t, 1 - t) * 14); return [lado * x, t * h, lado * ((d / 2) * b + ruga(u, t, lado) * b + Math.sin(u * 42 + s) * 0.0007 * (1 - ponta) * mole)]; }, { sup, rug, varia: 0, ...op });
  cara(1, { cor: '#ffffff', estampa: nome }); cara(-1, costas ? { cor: costas } : { cor: '#ffffff', estampa: nome });
  for (const y of [solda / 2, h - solda / 2]) { m.caixa(w * 0.985, solda, 0.0012, 0, y, 0, { cor: '#c9c4b4', sup, rug }); if (FINO.liga) for (let i = 0; i < 5; i++) m.caixa(w * 0.985, 0.0005, 0.002, 0, y + (i - 2) * solda * 0.18, 0, { cor: '#aaa594', sup, rug }); }
}
/** Comprimido, cápsula ou drágea. */
export function pilula(m, tipo, x, y, z, { cor = '#e9e4d6', cor2 = '#a8261c', ry = 0, e = 1 } = {}) {
  m.grupo({ x, y, z, ry, s: e }, () => { if (tipo === 'capsula') m.grupo({ rz: PI / 2 }, () => { m.torno([[0, -0.0085], [0.0018, -0.0081], [0.003, -0.0068], [0.0034, -0.005], [0.0034, 0]], 0, 0, 0, { cor, sup: 'plastico', rug: 0.16, lados: 12 }); m.torno([[0.0036, -0.001], [0.0036, 0.005], [0.0031, 0.0068], [0.0019, 0.0081], [0, 0.0085]], 0, 0, 0, { cor: cor2, sup: 'plastico', rug: 0.16, lados: 12 }); });
    else if (tipo === 'dragea') m.bola(0.005, 0, 0, 0, { cor, sup: 'liso', rug: 0.22, lados: 12, s: [1.35, 0.72, 0.9] }); else { m.torno([[0, -0.0018], [0.0042, -0.0016], [0.0048, -0.0009], [0.0048, 0.0009], [0.0042, 0.0016], [0, 0.0018]], 0, 0, 0, { cor, sup: 'liso', rug: 0.6, lados: 12 }); m.caixa(0.0078, 0.0003, 0.0006, 0, 0.00175, 0, { cor: tom(cor, 0.72) }); } });
}
/** Cartela deitada: alumínio, bolhas de plástico com o comprimido dentro e as já usadas estouradas. */
export function cartela(m, x, y, z, { nx = 5, nz = 2, tipo = 'comprimido', cor = '#e9e4d6', cor2, bolha = '#aab4b4', usados = [6, 8, 9], ry = 0, passo = [0.0165, 0.0165] } = {}) {
  m.grupo({ x, y, z, ry }, () => { const w = nx * passo[0] + 0.005, d = nz * passo[1] + 0.004; m.q(w, 0.0009, d, 0, 0, 0, { ...ALU, k: 0.00035, base: 0 }); m.q(w * 0.985, 0.0007, d * 0.97, 0, 0.0008, 0, { ...ALU, cor: bolha, metal: 0.55, rug: 0.24, k: 0.0003, base: 0 });
    for (let i = 0; i < nx * nz; i++) { const a = ((i % nx) - (nx - 1) / 2) * passo[0], b = (Math.floor(i / nx) - (nz - 1) / 2) * passo[1]; const c = tipo === 'capsula', L = [c ? 0.0072 : 0.0064, 1, c ? 0.0048 : 0.0064];
      if (usados.includes(i)) { m.mancha(L[0] * 0.8, a, 0.0018, b, { cor: '#2b2825', sup: 'metal', lados: 9, irregular: 0.18, larga: 1.05, alto: 0 }); if (FINO.liga) for (let k = 0; k < 6; k++) { const t = k * 1.05 + i; m.pano(2, 2, (u, v) => [a + Math.cos(t + (u - 0.5) * 0.8) * L[0] * (0.92 - v * 0.42), 0.0016 + Math.sin(v * 1.6) * 0.0017, b + Math.sin(t + (u - 0.5) * 0.8) * L[2] * (0.92 - v * 0.42)], { ...ALU, cor: '#cdd3d2', dupla: true }); } }
      else { pilula(m, tipo, a, 0.0042, b, { cor, cor2, ry: c ? 0 : i, e: 0.92 }); m.torno([[1.12, 0], [1.02, 0.06], [0.96, 0.4], [1.12, 0]], a, 0.0014, b, { cor: '#dfe9e6', sup: 'vidro', rug: 0.1, lados: 12, s: [L[0], 0.0035, L[2]] }); } } });
}
/** Bisnaga de alumínio ou plástico, deitada, achatada na solda e com a estampa por cima. */
export function bisnagaImpressa(m, nome, { L = 0.115, r = 0.014, corpo = '#d8d6cc', cor = C.vermelho, sup = 'plastico' } = {}) {
  const raio = (t) => { const q = Math.min(1, t / 0.72); return [r * (0.16 + 0.84 * Math.sin((q * PI) / 2) ** 0.9), r * (1.42 - 0.42 * q)]; }; /* altura e meia largura ao longo do corpo */
  m.grupo({ y: r }, () => { m.pano(12, 9, (u, t) => { const [a, b] = raio(t), g = u * PI * 2 + PI; return [(t - 0.5) * L, Math.cos(g) * -a + onda(u * 3, t * 2.2, 4) * 0.0007 * (1 - t), Math.sin(g) * b]; }, { cor: '#ffffff', sup, rug: 0.3, estampa: nome, uv: (u, t) => [t, u * 2 + 0.74] });
    m.caixa(0.007, r * 0.28, r * 2.9, -L / 2 - 0.0025, 0, 0, { cor: tom(corpo, 0.85), sup }); if (FINO.liga) for (let i = 0; i < 4; i++) m.caixa(0.0006, r * 0.36, r * 2.9, -L / 2 - 0.005 + i * 0.0016, 0, 0, { cor: tom(corpo, 0.65), sup });
    m.grupo({ x: L / 2, rz: -PI / 2 }, () => { m.torno([[r, 0], [r * 0.95, 0.002], [r * 0.5, 0.0052], [r * 0.45, 0.0075], [0, 0.0075]], 0, 0, 0, { cor: corpo, sup, rug: 0.3, lados: 12 }); m.grupo({}, () => tampa(m, r * 0.66, 0.016, 0.0062, { cor, estrias: 22 })); }); });
}
export { ALU, LINHO };
