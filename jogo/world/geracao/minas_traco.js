// O traço de Minas, no meio da serra: Arraial do Sino Quebrado, Alto da Pedreira e a mina. Só existe no mapa 2. Função pura: o desenho do mapa, o terreno e as três regiões leem daqui.
// Oeste → leste: cava e barragem, ribeirão com o trilho e a estação, ladeira da matriz, largo do sino, igreja do Rosário, rio do Breu. O bairro da pedreira fica ao norte, encosta acima.
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Metros do mundo que esta mão redesenha. */
export const CAIXA = { x0: 2032, z0: 900, x1: 3040, z1: 1760 };
export const VILA = { x: 2752, z: 1428, a: 216, b: 212 }, FAVELA = { x: 2736, z: 1094, a: 172, b: 122 }, MINA = { x: 2282, z: 1462, a: 186, b: 196 };
/** 0 no meio, 1 na divisa: quadrado de cantos bem redondos, com a beira torta. */
const dentro = (R, x, z) => Math.cbrt(Math.abs((x - R.x) / R.a) ** 3 + Math.abs((z - R.z) / R.b) ** 3) + 0.022 * Math.sin(x / 19 + z / 33) + 0.018 * Math.sin(z / 14 - x / 41);
export const naVila = (x, z) => dentro(VILA, x, z), naFavela = (x, z) => dentro(FAVELA, x, z), naMina = (x, z) => dentro(MINA, x, z);
/** Região de Minas num ponto, ou null. A vila manda onde duas se encostam. */
export function regiaoDeMinas(x, z) { if (x < CAIXA.x0 || x > CAIXA.x1 || z < CAIXA.z0 || z > CAIXA.z1) return null; return naVila(x, z) < 1 ? 'minas_vila' : naFavela(x, z) < 1 && z < 1230 ? 'minas_favela' : naMina(x, z) < 1 ? 'minas_mina' : null; }
/** Ribeirão do Sino: x do leito em cada z, e a altura da água. Nasce debaixo da pedreira e desce pelo fundo da vila até a barragem. */
const LEITO = [[960, 2632, 70], [1090, 2606, 68], [1210, 2590, 66], [1330, 2572, 64], [1430, 2560, 62.5], [1530, 2556, 61], [1610, 2534, 59.5], [1700, 2500, 57]];
const noLeito = (z, c) => { if (z <= LEITO[0][0]) return LEITO[0][c]; for (let i = 1; i < LEITO.length; i++) if (z < LEITO[i][0]) { const [a, b] = [LEITO[i - 1], LEITO[i]]; return a[c] + (b[c] - a[c]) * suave(a[0], b[0], z); } return LEITO.at(-1)[c]; };
export const leito = (z) => noLeito(z, 1) + 5 * Math.sin(z / 27) + 2 * Math.sin(z / 9), nivelDoRibeirao = (z) => noLeito(z, 2);
/** Morros da vila e do bairro: [x, z, altura, raio]. O do cruzeiro é o mais alto. */
export const MORROS = { matriz: [2700, 1332, 27, 86], rosario: [2868, 1492, 25, 80], cruzeiro: [2826, 1246, 37, 84], pedreira: [2858, 1062, 40, 118] };
const sino = (m, x, z) => m[2] * Math.exp(-(((x - m[0]) / m[3]) ** 2) - ((z - m[1]) / m[3]) ** 2);
/** Encosta da vila e do bairro, sem o canal do ribeirão. */
function encosta(x, z) {
  let h = 75 + sino(MORROS.matriz, x, z) + sino(MORROS.rosario, x, z) + sino(MORROS.cruzeiro, x, z) + sino(MORROS.pedreira, x, z) + 1.5 * Math.sin(x / 37 + 1) * Math.sin(z / 43) + 0.8 * Math.sin((x - z * 0.7) / 21); const d = x - noLeito(z, 1), v = nivelDoRibeirao(z) + 2.4; return h + (v - h) * Math.exp(-((d / 62) ** 2));
}
/** Altura das ruas: a encosta sem buraco. Toda rua lê daqui, e por isso duas ruas se encontram no mesmo nível. */
export const alturaDaRua = encosta;
/** O canal do ribeirão, com barranco dos dois lados. */
const canal = (x, z, h) => { const d = Math.abs(x - leito(z)); return d > 11 ? h : h + (nivelDoRibeirao(z) - h) * (1 - suave(2.6, 9, d)); };
/** A cava: rampa em caracol, com 10 m de largura e 5 m de barranco a cada volta. Dois escorregos de entulho cortam caminho. */
export const CAVA = { x: 2256, z: 1446, r: 104, borda: 86, passo: 11, cai: 5.2, fundo: 48 };
export function alturaDaCava(x, z) {
  const dx = x - CAVA.x, dz = z - CAVA.z, r = Math.hypot(dx, dz) * (1 + 0.05 * Math.sin(Math.atan2(dz, dx) * 3 + 0.8) + 0.03 * Math.sin(Math.atan2(dz, dx) * 7)), g = Math.atan2(dz, dx) / (Math.PI * 2) + 0.5; const u = (CAVA.r - r) / CAVA.passo; if (u <= 0) return CAVA.borda; const piso = CAVA.borda - ((CAVA.r - CAVA.fundo) / CAVA.passo) * CAVA.cai;
  const volta = Math.max(0, Math.floor(u - g) + g), rampa = Math.abs(Math.sin(Math.PI * (g - 0.02))) * r < 4 || Math.abs(Math.sin(Math.PI * (g - 0.36))) * r < 3.4 ? u : volta; return r < CAVA.fundo ? piso : Math.max(piso, CAVA.borda - rampa * CAVA.cai);
}
/** Barragem de rejeito: lagoa de lama de nível parado atrás de um dique reto, que desce em bancadas para o vale. */
export const BARRAGEM = { x: 2392, z: 1580, a: 44, b: 34, lama: 66, crista: 69.4, dique: 1622 };
export const naLama = (x, z) => Math.hypot((x - BARRAGEM.x) / BARRAGEM.a, (z - BARRAGEM.z) / BARRAGEM.b) + 0.06 * Math.sin(x / 9) * Math.sin(z / 7);
function alturaDaMina(x, z) {
  const B = BARRAGEM; let h = 85 - 15 * suave(2380, 2470, x) + 1.2 * Math.sin(x / 23) * Math.sin(z / 29); const lago = naLama(x, z); const c = alturaDaCava(x, z), rc = Math.hypot(x - CAVA.x, z - CAVA.z); if (rc < CAVA.r + 26) h = rc < CAVA.r ? Math.min(c, CAVA.borda) : CAVA.borda + (h - CAVA.borda) * suave(CAVA.r, CAVA.r + 26, rc);
  if (z > B.dique && x > 2320) { const t = z - B.dique; const d = B.crista - Math.floor(t / 7) * 4 - suave(4, 7, t % 7) * 4; h = Math.max(54, d) + (h - Math.max(54, d)) * suave(2360, 2326, x); } else if (lago < 2.8 && rc > CAVA.r) { /* margem em rampa contínua, abaixo de 0,6 m por metro: mais que isso o chão é desenhado em colunas */ const m = lago < 1 ? B.lama - 0.4 + suave(0.82, 1, lago) * 0.4 : B.lama + (lago - 1) * 20; h = Math.min(h, z > B.dique - 12 && lago >= 1 ? Math.max(B.crista, m) : m); } return h;
}
/** Altura do chão com Minas por cima da serra. h: a serra como era. Na divisa volta a ser ela, em 60 m. */
export function relevoDeMinas(x, z, h) {
  if (x < CAIXA.x0 || x > CAIXA.x1 || z < CAIXA.z0 || z > CAIXA.z1) return h; const v = Math.min(naVila(x, z), naFavela(x, z)), m = naMina(x, z); const wv = 1 - suave(1.02, 1.42, v), wm = 1 - suave(1.02, 1.36, m); if (wv <= 0 && wm <= 0) return h;
  let q = h; if (wm > 0) q += (alturaDaMina(x, z) - q) * wm; if (wv > 0) q += (canal(x, z, encosta(x, z)) - q) * wv; return q;
}
