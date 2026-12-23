// O traço de São Paulo (a Garoa), no planalto do alto da serra. Só existe no mapa 2. Função pura: o desenho do mapa, o terreno e as três regiões leem daqui.
// Norte → sul: centro (espigão, avenida, vale com viaduto), faixa fabril com o pátio de trens a leste, e o Jardim Nova Aurora descendo dos dois lados de um córrego.
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Metros do mundo que esta mão redesenha. */
export const CAIXA = { x0: 3860, z0: 5400, x1: 4720, z1: 7010 };
/** O centro e a faixa fabril acompanham a malha de ruas: a divisa cai sempre em cima de uma rua. */
export const CENTRO = { x0: 3968, z0: 5504, x1: 4608, z1: 6016 }, FABRIL = { x0: 3968, z0: 6016, x1: 4608, z1: 6400 }, AURORA = { x: 4256, z: 6656, a: 244, b: 252 };
export const naAurora = (x, z) => Math.cbrt(Math.abs((x - AURORA.x) / AURORA.a) ** 3 + Math.abs((z - AURORA.z) / AURORA.b) ** 3) + 0.02 * Math.sin(x / 21 + z / 37) + 0.016 * Math.sin(z / 15 - x / 43);
const no = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;
/** Região da Garoa num ponto, ou null. */
export function regiaoDaGaroa(x, z) { if (x < CAIXA.x0 || x > CAIXA.x1 || z < CAIXA.z0 || z > CAIXA.z1) return null; return no(CENTRO, x, z) ? 'garoa_centro' : no(FABRIL, x, z) ? 'garoa_fabril' : z >= FABRIL.z1 && naAurora(x, z) < 1 ? 'garoa_periferia' : null; }
/** Onde a garoa cai: as três regiões e um pouco de volta, 0 a 1. */
export function garoaEm(x, z) { if (x < CAIXA.x0 || x > CAIXA.x1 || z < CAIXA.z0 || z > CAIXA.z1) return 0; const dx = Math.max(CENTRO.x0 - x, 0, x - CENTRO.x1), dz = Math.max(CENTRO.z0 - z, 0, z - 6900); return 1 - suave(10, 90, Math.hypot(dx, dz)); }
/** Espigão: a crista por onde corre a avenida. Vale: a rua de baixo que o viaduto pula, de uma borda à outra. */
export const ESPIGAO = { x: 4072, alto: 8, larg: 92 }, VALE = { x: 4352, fundo: 9, larg: 74 };
/** Viaduto dos Alfaiates: tabuleiro reto, na altura das duas bordas. z0 a z1 é a largura, com calçada dos dois lados. */
export const VIADUTO = { x0: 4231, x1: 4473, z0: 5816, z1: 5832, h: 78.3 };
const PLANO = 78;
function alturaDoCentro(x, z) { const s = suave(5480, 5620, z) * (1 - 0.4 * suave(5900, 6060, z)); return PLANO + ESPIGAO.alto * Math.exp(-(((x - ESPIGAO.x) / ESPIGAO.larg) ** 2)) - VALE.fundo * s * Math.exp(-(((x - VALE.x) / VALE.larg) ** 2)) + 0.7 * Math.sin(x / 61) * Math.sin(z / 77); }
/** Terraço da ferrovia: plano, um pouco abaixo do centro. */
const FERRO = 72, alturaDaFabrica = (x, z) => FERRO + 3.4 * (1 - suave(3990, 4200, x)) + 0.5 * Math.sin(x / 47) * Math.sin(z / 39);
/** Córrego da Aurora: x, z e nível da água, de noroeste para sudeste, até cair na serra. */
export const CORREGO = [[4020, 6500, 65.4], [4090, 6552, 64], [4168, 6590, 62.8], [4240, 6650, 61.4], [4316, 6690, 60.2], [4380, 6756, 58.8], [4452, 6812, 57.2], [4530, 6880, 54.6], [4600, 6930, 48]];
/** { d, y }: metros até o eixo do córrego e o nível da água ali. */
export function noCorrego(x, z) { let d = 1e9, y = 0, dx = 0, dz = 0; for (let i = 1; i < CORREGO.length; i++) { const [ax, az, ah] = CORREGO[i - 1], [bx, bz, bh] = CORREGO[i], vx = bx - ax, vz = bz - az, t = lim(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1), e = Math.hypot(x - ax - vx * t, z - az - vz * t); if (e < d) { d = e; y = ah + (bh - ah) * t; const n = Math.hypot(vx, vz); dx = vx / n; dz = vz / n; } } return { d, y, dx, dz }; }
/** A encosta do Jardim Nova Aurora, sem a caixa do córrego: fundo de vale largo, ladeira comprida, topo quase plano. Toda rua lê daqui. */
export function encostaDaAurora(x, z) { const c = noCorrego(x, z); const v = c.y + 2.7; return v + (80 - v) * (1 - Math.exp(-((Math.max(0, c.d - 12) / 128) ** 2))) * 0.92 + 0.9 * Math.sin(x / 33) * Math.sin(z / 41); }
export const MEIA_CALHA = 3;
/** Altura do chão com São Paulo por cima da serra. h: a serra como era. Na divisa volta a ser ela em rampa que não vira coluna. */
export function relevoDaGaroa(x, z, h) {
  if (x < CAIXA.x0 || x > CAIXA.x1 || z < CAIXA.z0 || z > CAIXA.z1) return h;
  const dx = Math.max(CENTRO.x0 - x, 0, x - CENTRO.x1), dz = Math.max(CENTRO.z0 - z, 0); const a = naAurora(x, z); const fora = z < FABRIL.z1 ? Math.hypot(dx, dz) : Math.min(Math.hypot(dx, z - FABRIL.z1), Math.max(0, (a - 1) * 240)); const w = 1 - suave(6, 104, fora); if (w <= 0) return h;
  const c = alturaDoCentro(x, z), f = alturaDaFabrica(x, z), k = suave(5960, 6072, z); let q = c + (f - c) * k; const s = suave(6380, 6452, z); if (s > 0) { q += (encostaDaAurora(x, z) - q) * s; const r = noCorrego(x, z); if (r.d < MEIA_CALHA + 1 && s > 0.99) q = r.y - 0.4; }
  return h + (q - h) * w;
}
