// O chão pintado do aeroporto: placa de concreto de 5 m com junta escura, óleo e borracha onde o avião para, faixa amarela de rolagem em curva lisa, número da vaga e a terra queimada da queda.
// O corpo pisa a grade de sempre; aqui só entra desenho, um dedo acima do concreto. Traçado do mapa 2.
import { H, TAXI, LIGACOES, PATIO, PATIO_MANUTENCAO, PATIO_LEVE, PATIO_MILITAR, HANGARES, HANGAR_X, JATOS, CAIDO, LOTES, doJato } from '../world/geracao/regioes/aeroporto_traco.js';
import { versaoDe } from '../world/mapas.js';
import { PISO_VISUAL } from './chao_cores.js';
import { CHAO, lin, mescla } from './caneta.js';
import { B, acaso, onda } from './chao_bloco.js';
const PLACA = 5, EIXO = 1012, AMARELA = lin('#c1932b'), BRANCA = lin('#b9b6aa'), GASTA = lin('#6f6a5f'), CONCRETO = lin('#8f8b81'), JUNTA = lin('#26231f'), FUNDO = lin('#262523'), FULIGEM = lin('#1d1a18'), TERRA_SECA = lin('#514537');
const PATIOS = [PATIO, PATIO_MANUTENCAO, PATIO_LEVE, PATIO_MILITAR], lim = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), sobe = (a, b, v) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Vagas do pátio grande: z da faixa e número. A primeira está vazia: foi de lá que saiu o avião que caiu. */
const VAGAS = [[4972, 1], ...JATOS.filter((j) => j.r === 3).map((j, i) => [j.z, i + 2])], FIM_VAGA = 898, HANG = HANGARES.map(([z], i) => [z + 9, i + 5]), EIXO_LEVE = 984;
/** Quarto de volta de a até b, com o canto em c. */
const curva = (a, c, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [a[0] * u * u + 2 * c[0] * u * t + b[0] * t * t, a[1] * u * u + 2 * c[1] * u * t + b[1] * t * t]; });
/** Faixas amarelas: cada uma é uma linha de pontos; o avião põe a roda do nariz em cima. */
const LINHAS = (() => {
  const l = []; for (const [z] of VAGAS) { l.push([...curva([EIXO, z - 20], [EIXO, z], [EIXO - 20, z]), [FIM_VAGA, z]]); l.push(curva([EIXO, z + 20], [EIXO, z], [EIXO - 20, z])); l.push([[FIM_VAGA, z - 3], [FIM_VAGA, z + 3]]); }
  l.push([[EIXO_LEVE, 5382], [EIXO_LEVE, 5494]]); for (const s of [-1, 1]) l.push(curva([EIXO, 5438 + s * 12], [EIXO, 5438], [EIXO - 14, 5438])); l.push([[EIXO - 14, 5438], [EIXO_LEVE, 5438]]);
  for (const [z] of HANG) { l.push([...curva([EIXO_LEVE, z - 9], [EIXO_LEVE, z], [EIXO_LEVE - 9, z], 8), [HANGAR_X + 24, z]]); l.push(curva([EIXO_LEVE, z + 9], [EIXO_LEVE, z], [EIXO_LEVE - 9, z], 8)); } l.push([[EIXO, 5557], [966, 5557]]);
  for (const [a, b] of LIGACOES) { const c = (a + b) >> 1; for (const s of [-1, 1]) if (c + s * 12 > TAXI.z0 && c + s * 12 < TAXI.z1) l.push(curva([EIXO, c + s * 12], [EIXO, c], [EIXO + 12, c], 9)); } return l;
})();
/** Onde o óleo pinga: [x, z, raio, força]. Embaixo dos motores e do trem de quem para na vaga, e nas amarras do pátio pequeno. */
const PINGOS = (() => { const l = []; for (const [z, n] of VAGAS) { const j = { x: 921, z, r: 3 }; for (const [a, b, r, f] of [[2, 6.4, 2.1, 0.75], [2.4, -6.4, 2.4, 0.8], [-2.2, 2.7, 1.5, 0.6], [-2.2, -2.7, 1.5, 0.6], [14, 0, 1.1, 0.55], [-19, 0.4, 1.3, 0.5]]) { const [x, y] = doJato(j, a, b); l.push([x, y, r * (0.8 + acaso(n, a | 0, 7) * 0.5), f]); } }
  for (const [z, n] of HANG) for (const [x, r] of [[956, 1.2], [962, 0.9], [972, 0.7]]) l.push([x + acaso(n, x, 8) * 2, z + (acaso(n, x, 9) - 0.5) * 2.4, r, 0.7]); for (const z of [5276, 5290, 5304]) l.push([1001, z, 1.6, 0.75]); l.push([975, 5552, 2, 0.6], [988, 5562, 1.6, 0.6]); return l; })();
/** Menor distância até uma linha de pontos. */
const longe = (l, x, z) => { let d = 1e9; for (let i = 0; i + 1 < l.length; i++) { const [ax, az] = l[i], dx = l[i + 1][0] - ax, dz = l[i + 1][1] - az, t = lim(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)); d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return d; };
const caixas = LINHAS.map((l) => l.reduce((c, [x, z]) => [Math.min(c[0], x), Math.min(c[1], z), Math.max(c[2], x), Math.max(c[3], z)], [1e9, 1e9, -1e9, -1e9]));
const toca = (c, x0, z0, x1, z1, f) => c[0] - f < x1 && c[2] + f > x0 && c[1] - f < z1 && c[3] + f > z0;
/** Quanto o concreto escurece em cada ponto: poeira larga, óleo, e a borracha das duas pernas do trem ao longo da faixa. */
function tomDoChao(x, z, pingos, linhas) {
  let f = 0.86 + onda(x / 11, z / 11, 141) * 0.2; for (const [a, b, r, q] of pingos) { const d = Math.hypot(x - a, z - b) + (onda(x / 0.9, z / 0.9, 142) - 0.5) * r * 0.9; f *= 1 - q * sobe(r, r * 0.25, d); }
  for (const l of linhas) { const d = longe(l, x, z), roda = Math.max(0, 1 - Math.abs(d - 2.7) / 0.55), nariz = Math.max(0, 1 - Math.abs(d - 0.45) / 0.5); f *= 1 - (roda * 0.42 + nariz * 0.2) * sobe(0.25, 0.6, onda(x / 6, z / 6, 143)); } return f;
}
/** Traços de cada algarismo num quadro de 4 × 7: [x0, y0, x1, y1]. */
const T7 = { a: [0, 6, 4, 7], b: [3, 3, 4, 7], c: [3, 0, 4, 4], d: [0, 0, 4, 1], e: [0, 0, 1, 4], f: [0, 3, 1, 7], g: [0, 3, 4, 4], h: [1.5, 0, 2.5, 7] }, NUM = { 1: 'h', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };

export function tintaDoAeroporto(bl, pen) {
  if (bl.x0 + B <= 890 || bl.x0 >= 1070 || bl.z0 + B <= 4560 || bl.z0 >= 5600 || versaoDe(bl.sim.dados) < 2) return; const c = bl.cam[0]; if (!c) return; const X1 = bl.x0 + B, Z1 = bl.z0 + B;
  const piso = (x, z) => { const a = Math.floor(x) - bl.x0, b = Math.floor(z) - bl.z0; if (a < 0 || b < 0 || a >= B || b >= B) return null; const i = bl.i(a, b); return c.sala[i] || Number.isNaN(c.h[i]) || Math.abs(c.h[i] - H) > 0.05 ? null : PISO_VISUAL[c.p[i]]; }, duro = (x, z) => { const v = piso(x, z); return !!v && !v.natural; };
  const quadro = (p, y, cor, f = 1) => { pen.usar('concreto', cor, 0.86); pen.face(...p.map(([x, z]) => [x - bl.x0, y, z - bl.z0]), [0, 1, 0], f); }; pen.tipo = 1 | CHAO; pen.solo = 0; pen.semMancha();
  // placas
  for (const r of PATIOS) { if (!toca(r, bl.x0, bl.z0, X1, Z1, 0)) continue; for (let z = r[1]; z < r[3]; z += PLACA) for (let x = r[0]; x < r[2]; x += PLACA) {
    const a = Math.max(x, bl.x0), b = Math.max(z, bl.z0), d = Math.min(x + PLACA, X1, r[2]), e = Math.min(z + PLACA, Z1, r[3]); if (a >= d || b >= e) continue; let bom = true; for (let v = b; v < e && bom; v++) for (let u = a; u < d; u++) if (!duro(u, v)) { bom = false; break; } const s = acaso(x, z, 140);
    if (!bom) { for (let v = b; v < e; v++) for (let u = a; u < d; u++) if (duro(u, v)) { if (u === x) quadro([[u - 0.05, v], [u + 0.05, v], [u + 0.05, v + 1], [u - 0.05, v + 1]], H + 0.017, JUNTA); if (v === z) quadro([[u, v - 0.05], [u + 1, v - 0.05], [u + 1, v + 0.05], [u, v + 0.05]], H + 0.017, JUNTA); } continue; }
    if (s < 0.978) { // as outras ficam com a laje rachada de baixo à mostra
      const pingos = PINGOS.filter(([px, pz, pr]) => px + pr * 1.5 > a && px - pr * 1.5 < d && pz + pr * 1.5 > b && pz - pr * 1.5 < e); for (let q = 0; q < 2; q++) if (acaso(x + q, z, 144) > 0.86) pingos.push([x + 0.8 + acaso(x, z + q, 145) * 3.4, z + 0.8 + acaso(x, z + q, 146) * 3.4, 0.3 + acaso(x, z + q, 147) * 0.7, 0.55]); const linhas = LINHAS.filter((_, i) => i < VAGAS.length * 3 && toca(caixas[i], a, b, d, e, 3.4));
      const p = pingos.length || linhas.length ? 0.5 : PLACA, nu = Math.max(1, Math.ceil((d - a) / p)), nv = Math.max(1, Math.ceil((e - b) / p)), tom = 0.9 + s * 0.17; pen.usar('concreto', CONCRETO, 0.88); const ini = pen.n; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = a + ((d - a) * i) / nu, v = b + ((e - b) * j) / nv; pen.v(u - bl.x0, H + 0.012, v - bl.z0, 0, 1, 0, tom * tomDoChao(u, v, pingos, linhas)); } const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = ini + j * w + i; pen.tri(o, o + w, o + 1); pen.tri(o + 1, o + w, o + w + 1); }
    }
    if (a === x) quadro([[x - 0.05, b], [x + 0.05, b], [x + 0.05, e], [x - 0.05, e]], H + 0.017, JUNTA); if (b === z) quadro([[a, z - 0.05], [d, z - 0.05], [d, z + 0.05], [a, z + 0.05]], H + 0.017, JUNTA);
    if (s > 0.3 && s < 0.42 && a === x && b === z) { const g = 0.25 + acaso(x, z, 148) * 0.5; quadro([[x, z], [x + g, z], [x + g * 0.4, z + g * 0.5], [x, z + g]], H + 0.018, JUNTA, 1.3); } // quina comida
  } }
  // faixas
  const traco = (ax, az, bx, bz, w, cor, vivo = 1) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L)), nx = (-(bz - az) / L) * (w / 2), nz = ((bx - ax) / L) * (w / 2); for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, x0 = ax + (bx - ax) * t, z0 = az + (bz - az) * t, x1 = ax + (bx - ax) * u, z1 = az + (bz - az) * u, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; if (!duro(mx, mz)) continue; const falha = acaso(Math.floor(mx * 2), Math.floor(mz * 2), 149), gasto = onda(mx / 5, mz / 5, 150); if (falha > 0.95) continue; quadro([[x0 + nx, z0 + nz], [x0 - nx, z0 - nz], [x1 - nx, z1 - nz], [x1 + nx, z1 + nz]], H + 0.022, mescla(cor, GASTA, lim(gasto * 0.75 - 0.1 + 1 - vivo)), 0.9 + falha * 0.16); } };
  LINHAS.forEach((l, k) => { if (toca(caixas[k], bl.x0, bl.z0, X1, Z1, 1)) for (let i = 0; i + 1 < l.length; i++) traco(l[i][0], l[i][1], l[i + 1][0], l[i + 1][1], k < VAGAS.length * 3 ? 0.24 : 0.17, AMARELA); });
  if (bl.x0 <= 999 && X1 > 997) for (let z = 4948; z < 5248; z += 6) traco(998, z, 998, z + 3, 0.16, BRANCA, 0.85); if (bl.x0 <= 946 && X1 > 944) for (let z = 5176; z < 5248; z += 5) traco(945, z, 945, z + 2.5, 0.14, BRANCA, 0.8);
  // número da vaga: algarismo amarelo em quadro escuro, de frente para quem chega do sul
  for (const [z, n, x, e] of [...VAGAS.map(([z, n]) => [z - 5.6, n, 960, 0.62]), ...HANG.map(([z, n]) => [z - 3.4, n, 964, 0.36])]) { if (!duro(x, z)) continue; const y = H + 0.021, m = 0.9 * e, p = (u, v) => [x - 2 * e + u * e, z + 3.5 * e - v * e]; quadro([p(-m / e, 7 + m / e), p(4 + m / e, 7 + m / e), p(4 + m / e, -m / e), p(-m / e, -m / e)], y, FUNDO, 1.1); for (const k of NUM[n]) { const [a, b, c2, d] = T7[k]; quadro([p(a, d), p(c2, d), p(c2, b), p(a, b)], y + 0.005, mescla(AMARELA, GASTA, 0.12 + onda(x + a, z + b, 151) * 0.3)); } }
}
/** Terra do aeroporto: seca e sem vermelho; preta de fogo no rastro e em volta do avião caído. Devolve quem muda a cor da célula, ou nada. */
export function tisnaDoAeroporto(bl) {
  if (versaoDe(bl.sim.dados) < 2 || !LOTES.some((r) => toca(r, bl.x0, bl.z0, bl.x0 + B, bl.z0 + B, 2))) return null; const perto = bl.x0 < 1130 && bl.x0 + B > 1020 && bl.z0 < 4620 && bl.z0 + B > 4470;
  return (cor, X, Z, v) => { if (X < 748 || X >= 1136) return cor; let r = v.sup === 'terra' ? mescla(cor, TERRA_SECA, 0.78) : cor; if (!perto) return r; const fogo = Math.hypot((X - CAIDO.x - 1) / 1.1, (Z - 4524) / 1.7), trilha = Math.abs(X - 1070.5 - Math.sin(Z / 9) * 0.8), n = onda(X / 3.1, Z / 3.1, 152) * 0.6 + onda(X / 1.3, Z / 1.3, 153) * 0.4; const q = Math.max(sobe(20, 5, fogo + n * 9), Z > 4500 && Z < 4564 ? sobe(10, 3, trilha + n * 5) * 0.75 : 0); return mescla(r, FULIGEM, q * 0.86); };
}
/** Parede de chapa dos hangares: folha inteira, uma faixa de cor só, rodapé de concreto e ferrugem que desce do parafuso. */
const FAIXAS = ['#3d5f70', '#6f4030', '#4c6146'];
export function chapaDeHangar(pen, m, caixa, idade) {
  const { l, x, z, h, X, Z, p, t2 } = m, u = l % 2 ? Z : X, claro = 0.93 + acaso(u >> 2, l, 160) * 0.1, velho = lim(0.3 + idade * 0.4 + onda(u / 5, l * 9, 161) * 0.35), base = lin(p.tipo === 'hangar_militar' ? '#5f6650' : '#8b8f89').map((v) => v * claro), faixa = lin(p.tipo === 'hangar_militar' ? '#454b39' : FAIXAS[(p.d ?? p.z1 - p.z0) > 20 ? 1 : 0]), d1 = t2 ? 0 : 0.014; pen.mancha(0.16, 0, 0, velho);
  for (const [a, b, cor, o] of [[0.32, 1.72, base, 0], [1.72, 2.26, faixa, 0.004], [2.26, 3.02, base, 0]]) { pen.usar('zinco', cor, 0.62, 0.22, 0, 1); caixa(pen, l, x, z, 0, 1, h + a, h + b, -0.02 - o, d1 + (t2 ? 0 : o), a < 0.4 ? 'nslo' : b > 3 ? 'cnslo' : 'nslo', 1, a < 0.4 ? 0.62 : 0.96); }
  pen.semMancha(); pen.usar('concreto', lin('#7b776d'), 0.95); caixa(pen, l, x, z, 0, 1, h - 0.05, h + 0.33, -0.06, t2 ? 0 : 0.05, 'cnlso', 1, 0.6);
  if (((u % 4) + 4) % 4 === 0) { pen.usar('metal', lin('#5a5f5e'), 0.6, 0.3); caixa(pen, l, x, z, -0.07, 0.07, h, h + 3, -0.2, -0.02, 'cnlso', 0.9, 0.7); } for (const y of [1.15, 2.7]) { pen.usar('metal', lin('#5a5f5e'), 0.6, 0.3); caixa(pen, l, x, z, 0, 1, h + y, h + y + 0.08, -0.1, -0.02, 'cnlso', 0.9, 0.8); }
}
