// A enseada do mapa novo, ao sul da Praia do Farol: a praia de sempre termina numa ponta de pedra com o forte, a costa vira para o oeste numa segunda praia e atrás dela fica a lagoa.
// Só o mapa 2 tem isto. Função pura: quem pinta o mapa (desenho.js), quem dá a altura (terreno.js) e quem ergue a orla leem daqui.
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const LAGOA = { x: 4800, z: 4036, a: 172, b: 76 }, ILHA = { x: 4752, z: 4026, r: 23 }, MORRO = { x: 4868, z: 3818, r: 130 };
/** Retângulo do mapa que esta mão redesenha, em metros. A oeste de 4480 nada muda. */
export const CAIXA = { x0: 4480, z0: 3680, x1: 5760, z1: 5056 };
// linha do mar, do norte para o sul: fim da primeira praia, ponta, segunda praia, costão da enseada
const COSTA = [[5128, 3680], [5168, 3752], [5214, 3820], [5258, 3890], [5300, 3960], [5352, 4024], [5430, 4058], [5530, 4066], [5612, 4092], [5652, 4146], [5640, 4204], [5574, 4238], [5480, 4250], [5400, 4280], [5300, 4318], [5160, 4344], [5000, 4352], [4860, 4340], [4752, 4328], [4692, 4350], [4652, 4410], [4640, 4500], [4664, 4600], [4728, 4690], [4836, 4766], [4980, 4826], [5140, 4874], [5290, 4930], [5390, 4994], [5416, 5056]];
const curva = (() => { const s = [], P = (i) => COSTA[Math.max(0, Math.min(COSTA.length - 1, i))]; for (let i = 0; i < COSTA.length - 1; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); for (let k = 0; k < 12; k++) { const t = k / 12, t2 = t * t, t3 = t2 * t, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3); s.push([f(0), f(1)]); } } s.push(P(COSTA.length - 1)); return s; })();
/** Onde o mar começa e acaba numa linha z: lista de x em que terra e água trocam, da esquerda para a direita. O mar aberto fica à direita. */
export function trocas(z) { const l = []; for (let i = 0; i < curva.length - 1; i++) { const [x0, z0] = curva[i], [x1, z1] = curva[i + 1]; if ((z0 <= z) !== (z1 <= z)) l.push(x0 + ((z - z0) / (z1 - z0)) * (x1 - x0)); } return l.sort((a, b) => a - b); }
/** Metros até a beira da lagoa: positivo em terra, negativo na água. A ilhota conta como terra. */
export function daLagoa(x, z) {
  const u = (x - LAGOA.x) / LAGOA.a, v = (z - LAGOA.z) / LAGOA.b, r = Math.hypot(u, v) || 1e-6, an = Math.atan2(v, u), torto = 1 + 0.07 * Math.sin(an * 3 + 0.6) + 0.045 * Math.sin(an * 5 + 2.1), g = Math.hypot(x - LAGOA.x, z - LAGOA.z) * (1 - torto / r); const i = ILHA.r - Math.hypot(x - ILHA.x, z - ILHA.z); return i > 0 ? i : g < 0 ? Math.max(g, i) : g;
}
export const naIlha = (x, z) => Math.hypot(x - ILHA.x, z - ILHA.z) < ILHA.r + 3;
/** 0 fora, 1 no meio da ponta de pedra. */
export const naPonta = (x, z) => suave(5372, 5440, x + (z - 4160) * 0.12) * suave(4010, 4040, z) * (1 - suave(4290, 4320, z));
/** Quanto do nível de praia (areia rente e avenida baixa) vale aqui, no mapa novo e ao sul de z 3680: some na ponta e no costão. */
export const praiaRasa = (x, z) => (1 - naPonta(x, z)) * (1 - suave(4352, 4400, z)) * (suave(4484, 4570, x) + (suave(4650, 4735, x) - suave(4484, 4570, x)) * suave(4210, 4320, z));
/** Altura da ponta: sobe em degrau de pedra do mar até o chapadão do forte. c: metros até a água. */
export const alturaDaPonta = (c) => 0.15 + 2.1 * suave(1, 8, c) + 1.6 * suave(10, 15, c) + 1.55 * suave(19, 25, c);
/** O morro do túnel, 0 fora e 1 no alto. */
export const cupula = (x, z) => { const d = Math.hypot(x - MORRO.x, (z - MORRO.z) * 1.12) / MORRO.r; return d >= 1 ? 0 : 1 - suave(0.12, 1, d); };
/** Lado para onde a praia olha: 2 (sul) na segunda praia, 1 (leste) na primeira. */
export const olhaParaSul = (sz) => sz >= 32;
/** Postos de salvamento numerados, do farol para a lagoa. [número, x ou null, z ou null]: a coordenada que falta é achada na areia. */
export const POSTOS = [[1, null, 3292], [2, null, 3426], [3, null, 3552], [4, null, 3694], [5, null, 3806], [6, null, 3930], [7, 5236, null], [8, 5110, null], [9, 4980, null], [10, 4850, null]];
/** Pinta a enseada por cima do mapa já completo. R: número de cada região; L: pixels por linha (4 m cada). */
export function pintarEnseada(altura, regioes, R, L, onda) {
  const { x0, z0, x1, z1 } = CAIXA, M = 65535 / 120, bloco = (v) => Math.floor(v / 32) * 32 + 16;
  for (let j = z0 >> 2; j < z1 >> 2; j++) {
    const z = j * 4 + 2, t = trocas(z); for (let a = x0 >> 2; a < x1 >> 2; a++) {
      const x = a * 4 + 2, i = j * L + a; let n = 0; for (const q of t) if (q > x) n++; const mar = t.length ? n % 2 === 0 : regioes[i] === 0;
      if (mar || daLagoa(x, z) < 0) { regioes[i] = 0; altura[i] = 0; continue; }
      const cp = cupula(x, z), sul = z > 4356 || (z > 4300 && x < 4730), perto = t.length ? Math.min(...t.map((q) => Math.abs(q - x))) : 999, bx = bloco(x), bz = bloco(z);
      if (cp > 0.02) { regioes[i] = R.serra_mata; altura[i] = (8 + 25 * cp) * M; continue; }
      if (sul) { // costão: mata que cai em pedra no fundo da enseada; o subúrbio continua atrás
        const mata = z > 4700 ? 1 : 1 - suave(150, 230, perto + (onda(x / 60, z / 60, 74) - 0.5) * 90); if (mata > 0.5 || x > 4640) { regioes[i] = R.serra_mata; const h = (9 + 24 * suave(16, 150, perto) * (0.6 + 0.7 * onda(x / 120, z / 120, 75))) * M, w = suave(4480, 4600, x) * (1 - suave(4940, 5050, z)); altura[i] = altura[i] ? altura[i] + (h - altura[i]) * w : h; } continue;
      }
      if (bx > 4560 || (bx > 4512 && bz > 3900)) { if (regioes[i] === 0 || regioes[i] === R.suburbio || regioes[i] === R.orla) regioes[i] = R.orla; const h = Math.max(naPonta(x, z) * 6, 4) * M, w = suave(4490, 4570, x) * suave(3680, 3730, z); altura[i] = altura[i] ? altura[i] + (h - altura[i]) * w : h; }
    }
  }
}
/** O encaixe da malha de ruas come a beira do morro em quadrados: aqui ela volta a ser redonda. */
export function arredondar(reg, R, L) { const r = MORRO.r + 4; for (let j = (MORRO.z - r) >> 2; j < (MORRO.z + r) >> 2; j++) for (let a = (MORRO.x - r) >> 2; a < (MORRO.x + r) >> 2; a++) { const i = j * L + a; if (!reg[i]) continue; const c = cupula(a * 4 + 2, j * 4 + 2) > 0.02; if (c) reg[i] = R.serra_mata; else if (reg[i] === R.serra_mata) reg[i] = R.orla; } }
