// Os rostos: cada um é uma escultura de osso, gordura e cartilagem feita por distância, com as próprias medidas.
// O crânio acima da sobrancelha é o mesmo em todos, para cabelo, chapéu e capuz servirem em qualquer um; olho e fenda da boca não mudam de altura.
/** Medida neutra. larg: face; mand: ângulo da mandíbula; q*: queixo (larg, comprido, para a frente); mac: maçã; boch: bochecha; arco: osso da sobrancelha; fundo: órbita; n*: nariz (largo, comprido, ponta, giba, raiz); lab*: lábios;
    boca: largura; sulco: do nariz à boca; bolsa: debaixo do olho; palp: pele da pálpebra de cima; papada, caido (bochecha que cede), magro (cova na têmpora e na face); olho: afastamento em metros. */
export const BASE = { larg: 1, mand: 1, mandY: 0, qLarg: 1, qComp: 0, qFrente: 0, furo: 0, mac: 1, macFora: 0, boch: 0.7, arco: 0, fundo: 1, nLarg: 1, nComp: 0, nPonta: 1, nFrente: 0, giba: 0, raiz: 0, labS: 1, labI: 1, boca: 1, sulco: 0.35, bolsa: 0.25, palp: 0.45, papada: 0, caido: 0, magro: 0.15, olho: 0 };
/** pinta: [afastamento do olho, abertura do olho, altura da sobrancelha, grossura da sobrancelha, caimento do olho, contorno do lábio, largura da boca, ruga] lidos por gente_material.js. */
export const ROSTOS = {
  // homens
  moco: { larg: 0.985, mand: 1.0, qFrente: 0.001, mac: 0.95, boch: 0.75, nLarg: 1.05, nPonta: 1.02, labS: 1.1, labI: 1.12, sulco: 0.15, bolsa: 0.1, palp: 0.4, abre: 1, sobY: 0, sobG: 1.1, cai: 0, ruga: 0 },
  quadrado: { larg: 1.03, mand: 1.1, mandY: -0.002, qLarg: 1.25, qComp: 0.002, qFrente: 0.003, furo: 0.5, mac: 1.05, boch: 0.95, arco: 0.0035, fundo: 1.15, nLarg: 1.24, nPonta: 1.15, nFrente: 0.001, raiz: 0.001, labS: 0.85, labI: 1, boca: 1.08, sulco: 0.5, bolsa: 0.3, palp: 0.75, abre: 0.82, sobY: -0.0018, sobG: 1.4, cai: -0.02, ruga: 0.25 },
  fino: { larg: 0.93, mand: 0.9, qLarg: 0.85, qComp: 0.007, qFrente: 0.002, mac: 1.1, boch: 0.25, arco: 0.0015, fundo: 1.15, nLarg: 0.84, nComp: 0.005, nPonta: 0.9, nFrente: 0.004, giba: 1, raiz: 0.003, labS: 0.7, labI: 0.8, boca: 0.97, sulco: 0.45, bolsa: 0.5, palp: 0.5, magro: 0.7, olho: -0.001, abre: 0.95, sobY: 0.0005, sobG: 0.85, cai: 0.05, ruga: 0.2 },
  redondo: { larg: 1.09, mand: 1.14, qLarg: 1.05, mac: 0.8, boch: 1.7, nLarg: 1.2, nPonta: 1.18, labS: 1, labI: 1.1, sulco: 0.55, bolsa: 0.55, palp: 0.8, papada: 1, caido: 0.45, magro: 0, abre: 0.8, sobY: 0.001, sobG: 0.95, cai: 0.03, ruga: 0.15 },
  velho: { larg: 0.97, mand: 0.97, qComp: 0.004, qFrente: 0.003, mac: 1.12, boch: 0.2, arco: 0.002, fundo: 1.35, nLarg: 1.16, nComp: 0.006, nPonta: 1.2, giba: 0.5, raiz: 0.001, labS: 0.5, labI: 0.6, boca: 1.05, sulco: 0.7, bolsa: 1.1, palp: 1.15, papada: 0.35, caido: 0.9, magro: 0.85, abre: 0.74, sobY: -0.0012, sobG: 1.2, cai: 0.13, ruga: 1 },
  // mulheres
  moca: { larg: 0.95, mand: 0.87, mandY: 0.003, qLarg: 0.82, qComp: -0.003, mac: 0.95, macFora: 0.001, boch: 0.95, arco: -0.0028, fundo: 0.85, nLarg: 0.88, nComp: -0.002, nPonta: 0.94, nFrente: -0.001, labS: 1.3, labI: 1.35, boca: 0.96, sulco: 0.08, bolsa: 0.08, palp: 0.25, magro: 0, abre: 1.07, sobY: 0.0018, sobG: 0.72, cai: -0.06, ruga: 0 },
  angulosa: { larg: 0.94, mand: 0.93, qLarg: 0.8, qComp: 0.003, qFrente: 0.001, mac: 1.35, macFora: 0.002, boch: 0.3, arco: -0.001, fundo: 1.05, nLarg: 0.8, nComp: 0.002, nPonta: 0.86, nFrente: 0.002, giba: 0.35, raiz: 0.002, labS: 0.95, labI: 1, boca: 1.02, sulco: 0.3, bolsa: 0.3, palp: 0.4, magro: 0.5, olho: 0.0008, abre: 1.0, sobY: 0.001, sobG: 0.8, cai: -0.09, ruga: 0.12 },
  cheia: { larg: 1.05, mand: 1.03, mandY: 0.001, qLarg: 0.95, qComp: -0.002, mac: 1.1, macFora: 0.002, boch: 1.65, arco: -0.0025, fundo: 0.8, nLarg: 1.24, nComp: -0.002, nPonta: 1.12, nFrente: -0.001, labS: 1.4, labI: 1.4, boca: 1.06, sulco: 0.18, bolsa: 0.35, palp: 0.55, papada: 0.7, caido: 0.1, magro: 0, abre: 0.98, sobY: 0.001, sobG: 0.9, cai: -0.03, ruga: 0.1 },
  larga: { larg: 1.06, mand: 0.98, qLarg: 0.95, qComp: -0.001, mac: 1.4, macFora: 0.0045, boch: 1, arco: -0.002, fundo: 0.7, nLarg: 1.1, nPonta: 1, nFrente: -0.002, raiz: -0.003, labS: 1.05, labI: 1.15, boca: 1.02, sulco: 0.35, bolsa: 0.35, palp: 1, olho: 0.0015, abre: 0.78, sobY: 0.0015, sobG: 0.85, cai: -0.1, ruga: 0.15 },
  velha: { larg: 0.98, mand: 0.93, qLarg: 0.9, qComp: 0.002, qFrente: 0.003, mac: 1.1, boch: 0.35, arco: -0.0012, fundo: 1.25, nLarg: 1.04, nComp: 0.004, nPonta: 1.08, giba: 0.3, labS: 0.6, labI: 0.7, boca: 0.98, sulco: 0.66, bolsa: 1, palp: 1.1, papada: 0.55, caido: 1, magro: 0.65, abre: 0.78, sobY: 0, sobG: 0.6, cai: 0.12, ruga: 1 },
};
for (const r in ROSTOS) ROSTOS[r] = { ...BASE, ...ROSTOS[r] };
/** Que rosto cabe na pessoa: idade e peso mandam, a sorte escolhe entre os que sobram. */
export function rostoDe(sexo, idade, massa, h) { const f = sexo === 'f'; if (idade >= 57 && (massa < 1.18 || idade > 68)) return f ? 'velha' : 'velho'; if (massa > 1.17) return f ? (h < 0.7 ? 'cheia' : 'larga') : h < 0.72 ? 'redondo' : 'quadrado'; if (idade < 20) return f ? 'moca' : 'moco'; const l = f ? (massa < 0.95 ? ['moca', 'angulosa', 'angulosa', 'larga'] : ['moca', 'angulosa', 'cheia', 'larga']) : massa < 0.95 ? ['moco', 'fino', 'fino', 'moco'] : ['moco', 'quadrado', 'fino', 'quadrado', 'moco']; return l[Math.min(l.length - 1, Math.floor(h * l.length))]; }
/** Meia largura da boca, altura da linha dos lábios em cada x, e a profundidade do canto. A malha da cabeça segue esta linha. */
export const BOCA = { meia: 0.0272, y: -0.0688, zCanto: 0.0762 };
export const linhaBoca = (ax, boca = 1, cai = 0) => { const u = Math.min(1.25, ax / (BOCA.meia * boca)); return BOCA.y + 0.0007 * Math.sin(Math.min(1, u) * Math.PI) - 0.0012 * u * u * (0.35 + cai); };
/** Peças do rosto numa tabela só, lida por um laço sem chamada de função: a malha de perto pede dezenas de milhares de contas e o menu espera por ela.
    Cada linha: forma, como entra, quando vale, maciez, medida, corrente, maciez da corrente, alcance, eixo do lado e as medidas da forma. */
const COLS = 24, ELIPSE = 0, CAPSULA = 1, SOMA = 0, CAVA = 1, SEMPRE = 1, NUCA = 2, FRENTE = 4, BAIXO = 8, MEIO = 16, GARGANTA = 32;
/** Distância até a pele do rosto. Origem no centro da cabeça; frente é +z. */
export function sdfRosto(F) {
  const P = { ...BASE, ...F }, { larg, mand, mandY, qLarg, qComp, qFrente, furo, mac, macFora, boch, arco, fundo, nLarg, nComp, nPonta, nFrente, giba, raiz, labS, labI, boca, sulco, bolsa, palp, papada, caido, magro, olho } = P;
  const B = BOCA.meia * boca, zc = BOCA.zCanto, S = 0.45 + 0.55 * labS, I_ = 0.45 + 0.55 * labI, cai = 0.25, yb = (u) => linhaBoca(B * u, boca, cai), ex = 0.0312 + olho;
  const l = []; let vale = SEMPRE, lado = 0; // lado 1: a peça se repete dos dois lados
  /* q: quanto da peça entra (0 a 1). O tamanho dela não muda com q: elipse muito fina erra a distância e rasga a malha. */
  const poe = (forma, como, k, q, elo, kElo, alcance, m) => l.push([forma, como, vale, k, Math.min(1, q), elo, kElo, alcance, lado, ...m]);
  const elip = (como, k, cx, cy, cz, a, b, c, q = 1) => poe(ELIPSE, como, k, q, 3, 1, Math.max(a, b, c), [cx, cy, cz, 1 / a, 1 / b, 1 / c, 1 / (a * a), 1 / (b * b), 1 / (c * c), Math.min(a, b, c), cx, cy, cz]);
  /* cadeia de cápsulas emendadas: pontos [x, y, z, raio]. Elo 1 começa, 2 termina, 4 começa guardando a cadeia anterior e fica com a mais perto das duas. */
  const cadeia = (como, k, kElo, pts, q = 1, comeca = 1, termina = 2) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, ay, az, ra] = pts[i], [bx, by, bz, rb] = pts[i + 1], dx = bx - ax, dy = by - ay, dz = bz - az, c = Math.hypot(dx, dy, dz); poe(CAPSULA, como, k, q, (i ? 0 : comeca) | (i === pts.length - 2 ? termina : 0), kElo, pts.length === 2 ? c / 2 + Math.max(ra, rb) : 9, [ax, ay, az, dx, dy, dz, 1 / (c * c), ra, rb - ra, 0, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2]); } };
  const capsula = (como, k, ax, ay, az, bx, by, bz, ra, rb, q) => cadeia(como, k, 1, [[ax, ay, az, ra], [bx, by, bz, rb]], q);
  elip(SOMA, 1, 0, 0.026, -0.014, 0.0755, 0.0905, 0.0945);                                                     // crânio
  vale = NUCA; elip(SOMA, 0.04, 0, -0.012, -0.042, 0.055, 0.05, 0.052);
  vale = SEMPRE;
  elip(SOMA, 0.022, 0, -0.018, 0.0205, 0.0585 * larg, 0.07, 0.0625);                                           // face
  elip(SOMA, 0.018, 0, -0.0565, 0.0415, 0.0395 * (0.7 + 0.3 * larg), 0.034, 0.0468);                           // osso dos dentes de cima
  elip(SOMA, 0.018, 0, -0.079 - qComp * 0.6, 0.0255, 0.0405 * (0.4 + 0.6 * mand), 0.033, 0.0535);              // assoalho do maxilar
  lado = 1;
  cadeia(SOMA, 0.014, 0.012, [[0.0545 * larg, -0.022, -0.012, 0.0095], [0.0462 * mand, -0.0655 + mandY, -0.003, 0.0098], [0.0345 * (0.5 * mand + 0.5 * qLarg), -0.0885 + mandY * 0.4 - qComp * 0.5, 0.0305, 0.0108], [0.0158 * qLarg, -0.1012 - qComp, 0.0615 + qFrente, 0.0122]]); // ramo, ângulo e corpo da mandíbula
  lado = 0; elip(SOMA, 0.012, 0, -0.0995 - qComp, 0.0712 + qFrente, 0.0205 * qLarg, 0.0145, 0.0182);            // queixo
  lado = 1; if (magro > 0) { elip(CAVA, 0.02, 0.088, 0.024, 0.045, 0.017, 0.026, 0.026, magro); elip(CAVA, 0.024, 0.071, -0.05, 0.049, 0.0185, 0.0225, 0.0195, magro); } // têmpora e cova da face
  vale = FRENTE;
  capsula(SOMA, 0.018, 0.0405 + macFora, -0.0215, 0.0565 + 0.0022 * mac, 0.0628 + macFora, -0.0105, 0.0265, 0.0112 * mac, 0.0072 * mac); // maçã e arco do osso
  if (boch > 0) elip(SOMA, 0.024, 0.0355, -0.0455, 0.0505, 0.0135 + 0.0052 * boch, 0.0225, 0.012 + 0.0052 * boch); // bochecha
  if (caido > 0) elip(SOMA, 0.018, 0.0365, -0.0855 - qComp * 0.5, 0.039, 0.0122, 0.0125, 0.0175, caido);        // bochecha que cedeu
  capsula(SOMA, 0.02, 0.006, 0.0175, 0.0797 + arco, 0.043, 0.0205, 0.0615 + arco * 0.5, 0.0092, 0.0084);        // osso da sobrancelha
  capsula(SOMA, 0.018, 0.0462, 0.0165, 0.0535, 0.0532 + macFora * 0.5, -0.0035, 0.0425, 0.0052, 0.0052);         // beirada de fora da órbita, da sobrancelha à maçã
  elip(CAVA, 0.012, 0.0305 + olho, 0.0008, 0.0955, 0.0192, 0.0128 * (0.7 + 0.3 * fundo), 0.0166 * fundo);       // órbita
  elip(SOMA, 0.0042, ex, -0.0004, 0.0665, 0.0165, 0.0126, 0.0149);                                              // globo com as pálpebras
  if (palp > 0) capsula(SOMA, 0.007, ex - 0.0105, 0.0092, 0.0742, ex + 0.0128, 0.0072, 0.0665, 0.0036 * (0.5 + 0.5 * palp), 0.0044 * (0.4 + 0.6 * palp)); // pele da pálpebra de cima
  if (bolsa > 0) capsula(SOMA, 0.0085, ex - 0.0095, -0.0134, 0.0708, ex + 0.009, -0.0138, 0.0668, 0.0032 * bolsa, 0.0034 * bolsa); // bolsa
  lado = 0; capsula(SOMA, 0.0125, 0, 0.0105, 0.0792 + raiz, 0, -0.0295 - nComp, 0.0958 + nFrente, 0.0062 + 0.0007 * nLarg, 0.0081 + 0.0012 * nLarg); // dorso do nariz
  if (giba > 0) elip(SOMA, 0.009, 0, -0.0075, 0.0907 + raiz * 0.5, 0.0062, 0.0115, 0.0062, giba);
  elip(SOMA, 0.0075, 0, -0.0352 - nComp, 0.0987 + nFrente, 0.0107 * nPonta, 0.0088 * nPonta, 0.0101 * nPonta);  // ponta
  lado = 1; elip(SOMA, 0.0058, 0.0132 * nLarg, -0.0384 - nComp, 0.0888 + nFrente * 0.4, 0.0069 * (0.6 + 0.4 * nLarg), 0.0074, 0.0096); // asas
  capsula(CAVA, 0.0048, 0.0222 * (0.45 + 0.55 * nLarg), -0.0315 - nComp, 0.0862, 0.0232 * (0.45 + 0.55 * nLarg), -0.0425 - nComp, 0.0838, 0.0012, 0.0014); // dobra atrás da asa
  lado = 0; capsula(SOMA, 0.0065, 0, -0.0418 - nComp, 0.0958 + nFrente * 0.7, 0, -0.0492 - nComp * 0.5, 0.0862, 0.0036, 0.003); // base do nariz
  vale = BAIXO; lado = 1;
  elip(CAVA, 0.0048, 0.0074 * nLarg, -0.0478 - nComp, 0.0938 + nFrente * 0.6, 0.0038 * nLarg, 0.0026, 0.0056);  // narina, rasa: o escuro dela é pintado
  cadeia(SOMA, 0.0068, 0.004, [[0, yb(0) + 0.0041, 0.0848 + 0.0012 * labS, 0.0057 * S], [0.0062, yb(0.23) + 0.0046 * (0.8 + 0.2 * S), 0.0847 + 0.0012 * labS, 0.0057 * S], [B * 0.56, yb(0.56) + 0.0032, 0.0828 + 0.0008 * labS, 0.0047 * S], [B * 0.97, yb(0.97) + 0.0004, zc - 0.0006, 0.0018]], 1, 1, 0); // lábio de cima
  cadeia(SOMA, 0.0068, 0.004, [[0, yb(0) - 0.0058 * (0.75 + 0.25 * I_), 0.0836 + 0.0013 * labI, 0.0061 * I_], [B * 0.36, yb(0.36) - 0.0058 * (0.75 + 0.25 * I_), 0.0833 + 0.0013 * labI, 0.006 * I_], [B * 0.7, yb(0.7) - 0.004, 0.0801 + 0.0008 * labI, 0.0044 * I_], [B * 0.97, yb(0.97) - 0.0006, zc - 0.0008, 0.0016]], 1, 4, 2); // lábio de baixo
  vale = MEIO; lado = 0; capsula(CAVA, 0.0045, 0, -0.0525 - nComp * 0.5, 0.0935, 0, yb(0) + 0.0092, 0.0952, 0.0012, 0.0018); // filtro
  vale = BAIXO; lado = 1;
  cadeia(CAVA, 0.0022, 0.002, [[0, yb(0), 0.0918, 0.0014], [B * 0.45, yb(0.45), 0.0899, 0.0014], [B * 0.8, yb(0.8), 0.0851, 0.0013], [B * 1.0, yb(1.0), 0.0806, 0.001]]); // fenda
  elip(CAVA, 0.01, B * 1.12, yb(1.05) - 0.0012, zc + 0.0068, 0.0042, 0.0062, 0.0046);                            // canto da boca
  capsula(CAVA, 0.011, 0, -0.0868 - 0.0008 * labI, 0.0962, 0.0145, -0.0862, 0.0905, 0.0032, 0.0018);            // debaixo do lábio
  if (sulco > 0) cadeia(CAVA, 0.0105, 0.004, [[0.0205 * (0.5 + 0.5 * nLarg), -0.0365 - nComp, 0.0862, 0.0016 * sulco], [0.0285, -0.051, 0.0815, 0.002 * sulco], [0.0365, -0.0685, 0.0715, 0.001 * sulco]], 0.12 + sulco * 0.95); // sulco do nariz à boca
  if (caido > 0) capsula(CAVA, 0.0068, 0.0285 * boca, -0.0775, 0.0765, 0.0285, -0.0955 - qComp, 0.0645, 0.0006 * caido, 0.0009 * caido, caido * 0.85);
  lado = 0; if (furo > 0) elip(CAVA, 0.01, 0, -0.1 - qComp, 0.0905 + qFrente, 0.0036, 0.0062, 0.0042, furo); // furinho do queixo, raso
  vale = GARGANTA; if (papada > 0) elip(SOMA, 0.03, 0, -0.1065 - qComp * 0.6, 0.026, 0.038, 0.0205, 0.034, papada);
  const N = l.length, T = new Float64Array(N * COLS); for (let i = 0; i < N; i++) for (let j = 0; j < l[i].length; j++) T[i * COLS + j] = l[i][j];
  return (x, y, z) => {
    const ax = Math.sqrt(x * x + 0.00002) - 0.00447 * Math.exp(-x * x * 9000); /* os dois lados se juntam sem vinco no meio */
    let onde = SEMPRE, ate = N; if (z < 0.02 && y < 0.05) onde |= NUCA; if (z < -0.075 || y > 0.095) ate = 2; if (z > 0.005) { onde |= FRENTE; if (y < -0.03) { onde |= BAIXO; if (ax < 0.013) onde |= MEIO; } } if (y < -0.05) onde |= GARGANTA;
    let d = 0, c = 0, g = 0;
    for (let i = 0; i < ate; i++) {
      const o = i * COLS; if (!(onde & T[o + 2])) continue; const X = T[o + 8] ? ax : x, k = T[o + 3], como = T[o + 1], elo = T[o + 5], R = T[o + 7];
      if (i && R < 9) { const lim = (como ? k - d : k + d) + R + 0.004, u = X - T[o + 19], v = y - T[o + 20], w = z - T[o + 21]; if (lim <= 0 || u * u + v * v + w * w > lim * lim) continue; } // longe demais para mexer na pele
      let e; if (T[o] === ELIPSE) { const px = X - T[o + 9], py = y - T[o + 10], pz = z - T[o + 11], a = px * T[o + 12], b = py * T[o + 13], f = pz * T[o + 14], a2 = px * T[o + 15], b2 = py * T[o + 16], f2 = pz * T[o + 17], k0 = Math.sqrt(a * a + b * b + f * f), k1 = Math.sqrt(a2 * a2 + b2 * b2 + f2 * f2); e = k1 < 1e-9 ? -T[o + 18] : (k0 * (k0 - 1)) / k1; }
      else { const px = X - T[o + 9], py = y - T[o + 10], pz = z - T[o + 11], dx = T[o + 12], dy = T[o + 13], dz = T[o + 14]; let h = (px * dx + py * dy + pz * dz) * T[o + 15]; h = h < 0 ? 0 : h > 1 ? 1 : h; const u = px - dx * h, v = py - dy * h, w = pz - dz * h; e = Math.sqrt(u * u + v * v + w * w) - (T[o + 16] + T[o + 17] * h); }
      if (elo & 4) { g = c; c = e; } else if (elo & 1) { g = 9; c = e; } else { const q = T[o + 6], h = q - Math.abs(c - e); c = c < e ? c : e; if (h > 0) c -= (h * h * 0.25) / q; }
      if (!(elo & 2)) continue; if (g < c) c = g; if (!i) { d = c; continue; }
      const h = k - Math.abs(como ? d + c : d - c); let r; if (como) { r = d > -c ? d : -c; if (h > 0) r += (h * h * 0.25) / k; } else { r = d < c ? d : c; if (h > 0) r -= (h * h * 0.25) / k; } d += (r - d) * T[o + 4];
    }
    return d;
  };
}
