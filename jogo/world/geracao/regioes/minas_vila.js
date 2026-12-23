// Arraial do Sino Quebrado (vila colonial em ladeira) e Alto da Pedreira (o bairro de encosta que nasceu da pedreira). Mapa 2.
// Usam o mesmo algoritmo de ../favela.js, com forma diferente: na vila quase não há viela, a casa é geminada, de telha, e a rua é de pedra; na pedreira o bairro sobe em terraço de pedra, com quintal.
import { C, planejar, erguerFavela, LIVRE, PASSO, RUA, CASA, MATO } from '../favela.js';
import { TAM, AREA, DX, DZ, PISO } from '../../tabelas.js';
import { mistura } from '../../../core/sementes.js';
import { onda, dado } from '../terreno.js';
import { vestirCaminhos, vestirQuintal, vestirLaje, espalharCenas, marcarCasa, corpo, poca } from '../cenas.js';
import { VILA, FAVELA, naVila, naFavela, regiaoDeMinas, leito, nivelDoRibeirao, alturaDaRua } from '../minas_traco.js';
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Largos com o nível deles: a rua que passa por um largo chega no mesmo nível. */
export const LARGOS_VILA = [
  { nome: 'Largo do Sino', x0: 2736, z0: 1434, x1: 2768, z1: 1458, y: 79.6, piso: 'pedra', tipo: 'sino' }, { nome: 'Chafariz das Lavadeiras', x0: 2778, z0: 1574, x1: 2796, z1: 1587, y: 76.4, piso: 'pedra', tipo: 'chafariz' },
  { nome: 'Alto do Cruzeiro', x0: 2817, z0: 1238, x1: 2837, z1: 1255, y: 114.6, piso: 'pedra', tipo: 'cruzeiro' }, { nome: 'Cemitério do Rosário', x0: 2886, z0: 1468, x1: 2912, z1: 1492, y: 95.4, piso: 'grama', tipo: 'cemiterio' },
  { nome: 'Boca da Linha', x0: 2600, z0: 1395, x1: 2614, z1: 1408, y: 70, aba: 1.5, piso: 'terra', tipo: 'boca' }, { nome: 'Boca das Lavadeiras', x0: 2810, z0: 1548, x1: 2823, z1: 1565, y: 77.4, aba: 1.5, piso: 'terra', tipo: 'boca' },
  { nome: 'Largo da Estação', x0: 2604, z0: 1436, x1: 2620, z1: 1470, y: 67.6, piso: 'paralelepipedo', tipo: 'estacao' },
];
export const LARGOS_PEDREIRA = [
  { nome: 'Pedreira Velha', x0: 2828, z0: 1040, x1: 2868, z1: 1076, y: 99, piso: 'pedra', tipo: 'pedreira' }, { nome: 'Campinho da Laje', x0: 2652, z0: 1060, x1: 2680, z1: 1086, y: 73.6, piso: 'terra', tipo: 'campinho' },
  { nome: 'Boca da Pedreira', x0: 2735, z0: 1191, x1: 2748, z1: 1204, y: 87, aba: 1.5, piso: 'terra', tipo: 'boca' }, { nome: 'Largo da Bica', x0: 2756, z0: 1130, x1: 2770, z1: 1142, y: 91, piso: 'pedra', tipo: 'bica' },
];
const niveis = [...LARGOS_VILA, ...LARGOS_PEDREIRA];
const nivelDaRua = (x, z) => { let h = alturaDaRua(x, z); for (const l of niveis) { const e = Math.hypot(Math.max(l.x0 - x, 0, x - l.x1), Math.max(l.z0 - z, 0, z - l.z1)); if (e < 16) h = l.y + (h - l.y) * suave(0, 16, e); } return h; };
/** Rua desenhada à mão: curva pelos pontos, uma amostra a cada 4 m, na altura da encosta. */
function rua(nome, larg, calcada, pts) {
  const P = (i) => pts[lim(i, 0, pts.length - 1)], pontos = []; for (let i = 0; i < pts.length - 1; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4)); for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3); const x = f(0), z = f(1); pontos.push({ x, z, y: nivelDaRua(x, z) }); } }
  return { nome, larg, calcada, pontos };
}
/** Onde cada estrada de fora encosta na vila. O nível sai daqui para data/vias.json. */
export const PORTAS = { sul: [2718, 1636], oeste: [2542, 1502], leste: [2964, 1466], norte: [2728, 1216], pedreira: [2700, 976] };
const RUAS_VILA = () => [
  rua('Rua Direita', 5, 1, [PORTAS.sul, [2722, 1604], [2742, 1566], [2752, 1524], [2746, 1482], [2752, 1452], [2742, 1416], [2718, 1386], [2700, 1364]]),
  rua('Ladeira do Rosário', 5, 1, [[2752, 1448], [2784, 1452], [2814, 1476], [2842, 1514], [2870, 1522], [2908, 1508], [2940, 1480], PORTAS.leste]),
  rua('Rua do Chafariz', 4.4, 1, [[2742, 1566], [2782, 1568], [2826, 1572], [2858, 1556], [2870, 1522]]),
  rua('Rua da Ponte', 5, 1, [[2752, 1448], [2714, 1458], [2676, 1478], [2636, 1488], [2600, 1498], [2570, 1501], PORTAS.oeste]),
  rua('Rua de Cima', 4.4, 1, [[2700, 1364], [2668, 1374], [2648, 1402], [2654, 1440], [2676, 1478]]),
  rua('Rua da Pedreira', 4.4, 1, [[2700, 1364], [2736, 1360], [2770, 1338], [2786, 1300], [2772, 1262], [2744, 1238], PORTAS.norte]),
  rua('Beco do Tropeiro', 3.6, 0.6, [[2784, 1452], [2806, 1424], [2812, 1388], [2794, 1352], [2770, 1338]]),
  rua('Rua das Mangueiras', 4, 0.6, [[2676, 1478], [2686, 1520], [2694, 1560], [2722, 1604]]),
];
const RUAS_PEDREIRA = () => [
  rua('Ladeira da Pedreira', 4.6, 1, [PORTAS.norte, [2716, 1186], [2728, 1160], [2760, 1146], [2792, 1130], [2812, 1100], [2820, 1072], [2806, 1040], [2776, 1022], [2738, 1010], PORTAS.pedreira]),
  rua('Rua do Britador', 4.2, 0.8, [[2716, 1186], [2690, 1160], [2676, 1124], [2688, 1090], [2700, 1052], [2712, 1020], [2738, 1010]]),
];
const pixel = (x, z) => regiaoDeMinas((x >> 2) * 4 + 2, (z >> 2) * 4 + 2);
/** Só perto das portas e do trilho vale perguntar pelas vias: é caro. */
const naViaDe = (terreno) => (x, z) => ((x > 2572 && x < 2594) || (z > 1624 && x > 2700 && x < 2740) || (x < 2556 && z > 1486 && z < 1518) || (x > 2946 && z > 1448 && z < 1486) || (z < 992 && x > 2684 && x < 2716)) && !!terreno.via(x, z);
const passos = (l) => l.map(([x, z]) => [x, z]);
export const PLANO_VILA = {
  x0: 2528, z0: 1208, w: 448, d: 440, ruas: RUAS_VILA, largos: () => LARGOS_VILA,
  escadas: () => [{ nome: 'Subida do Cruzeiro', tipo: C.ESCADA, larg: 3, pontos: passos([[2786, 1298], [2798, 1298], [2798, 1284], [2810, 1284], [2810, 1268], [2824, 1268], [2824, 1254]]) }, { nome: 'Escadinha da Matriz', tipo: C.ESCADA, larg: 2, pontos: passos([[2726, 1396], [2726, 1420], [2734, 1420]]) }, { nome: 'Beco da Estação', tipo: C.BECO, larg: 2, pontos: passos([[2619, 1452], [2636, 1452], [2636, 1440], [2652, 1440]]) }, { nome: 'Beco das Lavadeiras', tipo: C.BECO, larg: 2, pontos: passos([[2786, 1573], [2786, 1560], [2800, 1560], [2800, 1520], [2820, 1520], [2820, 1490]]) }, { nome: 'Trilha do Ribeirão', tipo: C.TRILHA, larg: 2, pontos: passos([[2606, 1500], [2606, 1560], [2594, 1560], [2594, 1612], [2640, 1612], [2700, 1612], [2700, 1604]]) }],
  deitada: () => false, zona: (x, z) => { const n = 5 * Math.sin(x / 17) + 4 * Math.sin(z / 13 + x / 40); return naVila(x, z) > 0.94 + n * 0.004 || (Math.hypot(x - 2826, z - 1262) < 46 + n && z < 1312) || x < 2584 ? 'mata' : 'quintal'; }, natural: (x, z) => naVila(x, z) > 0.97,
};
/** O bairro sobe em terraços: uma fileira de casas, uma faixa de quintal e pomar, outra fileira. Só ele é assim: o Morro é maciço e o Sol da Chapada é espalhado. */
const faixa = (x, z) => { const v = (alturaDaRua(x, z) + 1.2 * Math.sin(x / 23 + z / 31)) / 8.4; return v - Math.floor(v); };
export const PLANO_PEDREIRA = {
  x0: 2556, z0: 960, w: 360, d: 270, ruas: RUAS_PEDREIRA, largos: () => LARGOS_PEDREIRA,
  escadas: () => [{ nome: 'Escada da Bica', tipo: C.ESCADA, larg: 3, pontos: passos([[2690, 1136], [2722, 1136], [2722, 1122], [2757, 1122], [2757, 1131]]) }, { nome: 'Escada do Britador', tipo: C.ESCADA, larg: 2, pontos: passos([[2692, 1072], [2736, 1072], [2736, 1060], [2776, 1060], [2776, 1052], [2816, 1052]]) }],
  deitada: () => true, zona: (x, z) => { const n = 7 * Math.sin(x / 19 + 2) + 5 * Math.sin(z / 11); return x > 2832 + n || z < 1000 + n * 0.6 || x < 2612 + n * 0.5 || naFavela(x, z) > 0.95 ? 'mata' : faixa(x, z) < 0.6 ? 'casas' : 'quintal'; }, natural: (x, z) => naFavela(x, z) > 0.97,
};
const planos = new WeakMap();
function plano(ctx, terreno, qual) {
  let g = planos.get(ctx.mapas); if (!g) planos.set(ctx.mapas, (g = {})); if (g[qual]) return g[qual]; const P = qual === 'vila' ? PLANO_VILA : PLANO_PEDREIRA, nome = qual === 'vila' ? 'minas_vila' : 'minas_favela', K = qual === 'vila' ? CONTEUDO_VILA : CONTEUDO_PEDREIRA;
  return (g[qual] = planejar({ ...P, platos: K.marcos.filter((m) => m.plato), relevo: alturaDaRua, dentro: (x, z) => pixel(x, z) === nome, ocupado: naViaDe(terreno) }));
}

// ---- construções com nome ----------------------------------------------------------------------------------------
const M = (nome, tipo, x, z, w, d, mais = {}) => ({ nome, tipo, x, z, w, d, naRua: true, historia: mais.id ? `minas.${mais.id}` : undefined, ...mais });
const VILA_MARCOS = [
  M('Matriz do Arraial', 'igreja', 2700, 1350, 24, 32, { plato: [2688, 1314, 24, 32, 2, 12], id: 'matriz', acab: 'cal', cobertura: 'telha', cena: 'igreja', torres: 2 }), M('Igreja do Rosário', 'igreja', 2868, 1512, 18, 26, { plato: [2859, 1480, 18, 26, 2, 9], id: 'rosario', acab: 'cal', cobertura: 'telha', cena: 'igreja', torres: 2, estado: 'mofada' }),
  M('Estação do Arraial', 'estacao_trem', 2602, 1452, 14, 28, { plato: [2590, 1438, 14, 28, 1, 0], nivel: 67.6, id: 'estacao', acab: 'amarelo_velho', cobertura: 'telha' }), M('Capelinha do Cruzeiro', 'igrejinha', 2826, 1240, 7, 9, { plato: [2820, 1227, 8, 10, 2, 1], nivel: 114.6, id: 'capelinha', acab: 'cal', cobertura: 'telha', cena: 'velas' }),
  M('Casa da Câmara Velha', 'biblioteca', 2740, 1424, 14, 14, { id: 'camara', acab: 'cal', pisos: 2, cobertura: 'telha' }), M('Venda do Tropeiro', 'mercadinho', 2772, 1456, 10, 12, { id: 'venda', acab: 'cal', cobertura: 'telha', estado: 'saqueada' }), M('Botequim da Ladeira', 'bar', 2748, 1500, 8, 10, { id: 'botequim', acab: 'branco_sujo', cobertura: 'telha' }),
  M('Farmácia da Ladeira', 'farmacia', 2744, 1470, 8, 11, { id: 'farmacia', acab: 'cal', cobertura: 'telha', estado: 'saqueada' }), M('Padaria do Forno de Barro', 'padaria', 2722, 1398, 9, 11, { id: 'padaria', acab: 'amarelo_velho', cobertura: 'telha' }), M('Queijaria Serra Fria', 'loja', 2704, 1458, 8, 11, { id: 'queijaria', acab: 'cal', cobertura: 'telha' }),
  M('Pouso Três Janelas', 'restaurante', 2796, 1462, 12, 13, { id: 'pouso', acab: 'cal', pisos: 2, cobertura: 'telha' }), M('Escola do Arraial', 'escola', 2668, 1374, 16, 14, { id: 'escola', acab: 'branco_sujo', cobertura: 'telha', pisos: 1 }), M('Posto de Saúde da Serra', 'posto_saude', 2680, 1486, 13, 12, { id: 'posto', acab: 'branco_sujo', cobertura: 'telha' }),
  M('Oficina do Santeiro', 'loja', 2826, 1498, 8, 10, { id: 'santeiro', acab: 'azul_velho', cobertura: 'telha' }), M('Selaria do Anacleto', 'loja', 2740, 1572, 8, 10, { id: 'selaria', acab: 'cal', cobertura: 'telha' }), M('Casa do Sineiro', 'casa_simples', 2712, 1384, 8, 10, { id: 'sineiro', acab: 'cal', cobertura: 'telha', estado: 'abandonada' }),
];
const PEDREIRA_MARCOS = [
  M('Associação do Alto da Pedreira', 'associacao', 2752, 1148, 12, 12, { id: 'associacao', acab: 'verde_velho', pisos: 2, estado: 'habitada', cena: 'assembleia' }), M('Cozinha Comunitária da Laje', 'restaurante', 2694, 1096, 10, 10, { id: 'cozinha', acab: 'amarelo_velho', cobertura: 'laje' }), M('Escola da Pedreira', 'escola', 2688, 1160, 16, 12, { id: 'escola_pedreira', acab: 'azul_velho', pisos: 1 }),
  M('Venda da Dona Filó', 'mercadinho', 2716, 1184, 8, 9, { id: 'filo', acab: 'cal', estado: 'saqueada' }), M('Bar do Britador', 'bar', 2678, 1124, 8, 9, { id: 'bar_britador', acab: 'reboco_cru' }), M('Igrejinha da Pedra', 'igrejinha', 2800, 1122, 8, 11, { id: 'igrejinha_pedra', acab: 'pedra', cobertura: 'telha', cena: 'velas' }),
  M('Oficina de Cantaria', 'galpao', 2814, 1064, 12, 13, { id: 'cantaria', acab: 'pedra', cobertura: 'zinco' }), M('Creche Pé de Moleque', 'creche', 2744, 1014, 11, 11, { id: 'creche_pedreira', acab: 'rosa_velho' }), M('Casa do Cisco', 'casa_morro', 2790, 1132, 8, 9, { id: 'cisco', pisos: 1, acab: 'cal', cobertura: 'telha', cena: 'velas' }),
];

// ---- o que se ergue ----------------------------------------------------------------------------------------------
const ESTADOS = { abandonada: 52, saqueada: 22, mofada: 14, habitada: 8, queimada: 3 };
const agua = (x, z) => { const d = Math.abs(x + 0.5 - leito(z)); return d < 2.4 ? 'agua_rasa' : d < 3.7 ? (onda(x / 3, z / 3, 88) > 0.45 ? 'pedra' : 'lama') : null; };
const largoEm = (l) => (x, z) => l.find((q) => x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1)?.piso ?? 'pedra';
/** Pé de moleque: pedra irregular no meio, laje de pedra na beira, capim onde ninguém pisa mais. */
const pedraDaRua = (x, z, n, m) => (n > 0.84 ? 'grama_seca' : m < 0.03 ? 'terra' : 'paralelepipedo');
const CONTEUDO_VILA = {
  regiao: 'minas_vila', marcos: VILA_MARCOS, semMiolo: true, face: () => 2, pisoDoLargo: largoEm(LARGOS_VILA), agua, pisoDaRua: pedraDaRua, pisoDaCalcada: (x, z, n) => (n > 0.86 ? 'terra' : 'pedra'), pisoDoBeco: (x, z, n) => (n > 0.72 ? 'terra' : 'pedra'),
  lote: (etapa, x, z, s) => (etapa === 'rua' ? { wmin: 6, wmax: 11, w: s.inteiro(7, 9), dmin: 9, dmax: 19, d: s.inteiro(13, 17), recuo: 2 } : { wmin: 6, wmax: 9, w: 7, dmin: 7, dmax: 13, d: 10, recuo: 1 }),
  casa: (etapa, l, o) => {
    const { s } = o; const acab = s.porPeso({ cal: 13, branco_sujo: 5, amarelo_velho: 1.2, azul_velho: 0.7, rosa_velho: 0.6 }), estado = s.porPeso(ESTADOS); if (etapa === 'rua' && s.chance(0.035)) return null; // um ou outro lote virou quintal
    if (l.frente >= 6 && l.fundos >= 12) return { tipo: 'sobrado_colonial', cobertura: 'telha', pisos: +s.porPeso({ 1: 52, 2: 48 }), acab, estado, renda: s.inteiro(1, 2), recuo: 'pedra' }; return { tipo: 'casa_simples', cobertura: 'telha', pisos: 1, acab, estado, renda: 1, recuo: 'pedra' };
  },
  menor: () => null, erguer: {}, vestir: (o) => vestir(o, true),
};
const CONTEUDO_PEDREIRA = {
  regiao: 'minas_favela', semRedeDeLaje: true, marcos: PEDREIRA_MARCOS, face: () => 3, pisoDoLargo: largoEm(LARGOS_PEDREIRA), agua, pisoDaRua: (x, z, n, m) => (n > 0.8 || m < 0.05 ? 'terra' : 'paralelepipedo'), pisoDaCalcada: (x, z, n) => (n > 0.7 ? 'terra' : 'pedra'), pisoDoBeco: (x, z, n) => (n > 0.6 ? 'terra' : n > 0.35 ? 'pedra' : 'cimento'),
  lote: (etapa, x, z, s) => (etapa === 'rua' ? { wmin: 5, wmax: 10, w: s.inteiro(6, 9), dmin: 6, dmax: 12, d: 10, recuo: 3 } : { wmin: 5, wmax: 9, w: s.inteiro(6, 8), dmin: 6, dmax: 11, d: 9, recuo: 2 }),
  casa: (etapa, l, o) => {
    const { s } = o, estado = s.porPeso(ESTADOS); if (s.chance(etapa === 'rua' ? 0.08 : 0.2)) return null; const alto = l.base > 96; const acab = s.porPeso({ pedra: 7, cal: 9, tijolo: 4.5, reboco_cru: 3, branco_sujo: 4, amarelo_velho: 1.2, azul_velho: 0.8, verde_velho: 0.6, rosa_velho: 0.5 });
    if (etapa === 'rua' && s.chance(0.26)) return { tipo: s.porPeso({ bar: 2, mercadinho: 1, salao_beleza: 1.4, loja: 2.4, oficina_moto: 1, padaria: 0.5 }), cobertura: s.chance(0.7) ? 'telha' : 'laje', pisos: s.inteiro(1, 2), acab, estado, renda: 1 };
    if (l.frente * l.fundos < 34 && s.chance(0.35)) return { tipo: 'barraco', pisos: 1, estado, renda: 0, recuo: 'terra' }; return { tipo: 'casa_morro', pisos: alto ? 1 : +s.porPeso({ 1: 64, 2: 34 }), cobertura: s.porPeso({ telha: 74, laje: 18, zinco: 8 }), acab, estado, renda: 1, recuo: 'pedra' };
  },
  menor: (l) => (l.frente >= 4 && l.fundos >= 4 ? 'barraco' : null), erguer: {}, vestir: (o) => vestir(o, false),
};
export function gerarVila(a) { return erguerFavela({ ...a, plano: plano(a.ctx, a.terreno, 'vila'), conteudo: CONTEUDO_VILA }); }
export function gerarPedreira(a) { return erguerFavela({ ...a, plano: plano(a.ctx, a.terreno, 'pedreira'), conteudo: CONTEUDO_PEDREIRA }); }

// ---- vestir ------------------------------------------------------------------------------------------------------
const PAPEIS = ['aviso_sino', 'aviso_agua', 'procura', 'missa', 'vende_queijo', 'barragem', 'toque'].map((n) => `minas.cartaz_${n}`), RISCOS = ['risco_sino', 'risco_nevoa', 'risco_mina', 'risco_nome'].map((n) => `minas.${n}`);
const CENAS_DAQUI = { velorio: 3, fuga: 2.4, corredor_de_sangue: 2, brinquedo_sozinho: 1.6, fila_da_agua: 2, barricada_rompida: 1.6, linha_de_latas: 2, partida_parada: 1.6, triagem: 0.6 };
const NA_PAREDE = { planta_vaso: 9, vaso_lata: 9, pilha_lenha: 6, banco_praca: 4, cadeira_plastico: 3, tambor: 1.5, balde_goteira: 3, caixote: 3, vaso_balde: 4, imagem_santo: 1.6, bicicleta: 0, saco_lixo: 2, lixeira: 1 };
function vestir(o, vila) {
  const { q, est, s, casas } = o, caminhos = [], rua = [], quintais = [], mata = [];
  for (let i = 0; i < AREA; i++) { const v = est[i]; if (v === CASA || !q.meu[i]) continue; const x = q.x0 + (i % TAM), z = q.z0 + ((i / TAM) | 0); if (v === RUA) rua.push([x, z]); else if (v === PASSO || v === 6) caminhos.push([x, z]); else if (v === LIVRE) quintais.push([x, z]); else if (v === MATO) mata.push([x, z]); }
  for (const l of vila ? LARGOS_VILA : LARGOS_PEDREIRA) if (l.x1 > q.x0 && l.z1 > q.z0 && l.x0 < q.x0 + TAM && l.z0 < q.z0 + TAM) LARGO[l.tipo]?.(q, l, s); for (const c of casas) if (c.marco) doMarco(o, c);
  pontes(o, rua); lombadas(o); dezCenas(q); naRua(o, vila); parapeitos(o, [...caminhos, ...rua]); vestirMata(o, mata); const passa = (x, z) => { const i = q.i(x, z); return i >= 0 && (est[i] === PASSO || est[i] === RUA) && !q.dentroDeCasa(x, z) && q.ocupado(x, z) < 2; };
  const soltos = [...caminhos, ...(vila ? rua : [])].filter(([x, z]) => !q.dentroDeCasa(x, z)); if (soltos.length > 80) espalharCenas(q, { celulas: soltos, passa }, vila ? 4 : 5, CENAS_DAQUI);
  portas(o); if (!vila) casas.forEach((c, n) => { if (!c.teto) return; for (const k in o.tetos) { const cel = []; for (let z = c.z0; z < c.z0 + c.d; z++) for (let x = c.x0; x < c.x0 + c.w; x++) if (o.tetos[k][q.i(x, z)] === n + 1) cel.push([x, z]); if (cel.length > 5) vestirLaje(q, cel, +k, { pobre: true }); } });
  quintal(o, quintais, vila); vestirCaminhos(q, soltos, { densidade: vila ? 0.55 : 0.8, papeis: PAPEIS, grafites: RISCOS, moveisDeParede: NA_PAREDE }); if (!vila) vestirCaminhos(q, rua, { densidade: 0.5, papeis: PAPEIS, grafites: RISCOS, moveisDeParede: NA_PAREDE });
  for (const c of casas) if (c.p.estado === 'mofada' && s.chance(0.45)) q.ponto('ninho', c.x0 + c.w / 2, c.z0 + c.d / 2, 0, { quantos: s.inteiro(1, 4) }); if (q.meu[(64 * TAM) + 64]) q.ponto('nevoa', q.x0 + 64, q.z0 + 64, 0, { forca: vila ? 0.9 : 0.75, manha: true });
}
/** Portas marcadas por quem passou. */
function portas(o) { const { q, s, casas } = o; for (const p of q.portas) { if (p.k !== 0 || !s.chance(0.12)) continue; const x = p.x + DX[p.lado], z = p.z + DZ[p.lado]; if (!q.dentroDeCasa(p.x, p.z) || q.dentroDeCasa(x, z)) continue; const c = casas.find((h) => p.x >= h.x0 && p.x < h.x0 + h.w && p.z >= h.z0 && p.z < h.z0 + h.d); if (c && !c.marco && c.p.estado !== 'habitada') marcarCasa(q, p, s.um(['x', 'arrombada', 'bilhete'])); } }
/** Ponte de pedra onde a rua cruza o ribeirão: peitoril dos dois lados e o arco por baixo. */
function pontes(o, rua) { const { q, est } = o; for (const [x, z] of rua) { const d = Math.abs(x + 0.5 - leito(z)); if (d > 9) continue; for (const l of [0, 2]) { const i = q.i(x, z + DZ[l]); if (i >= 0 && est[i] !== RUA && est[i] !== PASSO) { q.planta.parede(x, z, 0, l, 'mureta', 'pedra'); if (d < 0.5 && nivelDoRibeirao(z) < q.alt(x, z) - 1) q.por('arco_pedra', x, z + DZ[l], 0, 0, {}, { sobre: true, livre: true }); } } } }
/** Lampião de rua, carroça e carro largado, bandeirola velha de junho, pedra solta. */
function naRua(o, vila) {
  const { q, P, s } = o; let andado = 0, ultimo = -99; const aqui = (x, z) => q.dono(Math.floor(x), Math.floor(z));
  for (const r of P.ruas) for (let i = 1; i < r.pontos.length; i++) {
    const a = r.pontos[i - 1], b = r.pontos[i], ang = Math.atan2(b.x - a.x, b.z - a.z), nx = Math.cos(ang), nz = -Math.sin(ang), m = r.larg / 2; andado += Math.hypot(b.x - a.x, b.z - a.z); if (!aqui(b.x, b.z)) continue;
    if (andado - ultimo > (vila ? 19 : 24) && !(vila && Math.hypot(b.x - 2752, b.z - 1444) < 9)) /* nada na frente do sino */ for (const d of [m + 0.4, -m - 0.4, m + 0.9, -m - 0.9]) if (q.por(vila ? 'poste_ornamental' : 'poste_madeira', Math.floor(b.x + nx * d), Math.floor(b.z + nz * d))) { ultimo = andado; break; }
    if (s.chance(vila ? 0.075 : 0.13)) { const d = s.um([-1, 1]) * (m - 1.1); q.veiculo(s.porPeso(vila ? { hatch: 5, picape: 5, carroca: 3, moto: 4, perua: 2, bicicleta: 3 } : { hatch: 4, picape: 3, moto: 7, bicicleta: 4, perua: 2 }), b.x + nx * d, b.z + nz * d, ang + (d > 0 ? Math.PI : 0) + (s.chance(0.3) ? s.entre(-0.4, 0.4) : 0), s.porPeso({ abandonado: 6, batido: 2, depenado: 2, queimado: 0.6 })); }
    if (s.chance(0.16)) q.por('bandeirola', Math.floor(b.x), Math.floor(b.z), 0, Math.abs(Math.sin(ang)) > 0.7 ? 1 : 0, { rasgada: true }, { sobre: true }); if (s.chance(0.12)) q.por(s.um(['pedra_pequena', 'poca_sangue', 'folhas_secas', 'mato_rachadura', 'roupa_espalhada']), Math.floor(b.x), Math.floor(b.z), 0, s.inteiro(0, 3), {}, { sobre: true });
  }
}
/** Lombada de pedra: uma fileira de lado a lado da pista, na entrada da vila, na praça e na frente das escolas. eixo 'x': a rua corre de leste a oeste ali. */
const LOMBADAS = [[2720, 1622, 'z'], [2752, 1502, 'z'], [2774, 1450, 'x'], [2651, 1412, 'z'], [2952, 1472, 'x'], [2560, 1501, 'x'], [2677, 1132, 'z'], [2818, 1084, 'z'], [2714, 1194, 'z']];
function lombadas(o) { const { q, est } = o; for (const [x, z, eixo] of LOMBADAS) for (let v = -6; v <= 6; v++) { const a = eixo === 'x' ? x : x + v, b = eixo === 'x' ? z + v : z, i = q.i(a, b); if (i >= 0 && est[i] === RUA) q.por('lombada', a, b, 0, eixo === 'x' ? 0 : 1, { variante: 2 + (v & 1) }, { sobre: true }); } }
/** Dez cenas contadas só por objetos: [x, z, [tipo, dx, dz, giro, extra]...]. O que não couber no lugar fica de fora. */
const linha = (tipo, n, dx, dz, r = 0, ex) => Array.from({ length: n }, (_, i) => [tipo, Math.round(i * dx), Math.round(i * dz), r, ex]);
const DEZ = [
  // 1. O almoço de domingo saiu para a rua: mesa comprida, prato para todos, uma cadeira caída longe
  [2747, 1476, ...linha('mesa_plastico', 4, 0, 2), ...linha('cadeira_plastico', 4, 0, 2, 1).map((c) => [c[0], -1, c[2], 1]), ...linha('cadeira_plastico', 3, 0, 2, 3).map((c) => [c[0], 1, c[2], 3]), ['panela_fogo', 0, 8, 0], ['cadeira_plastico', 4, 5, 2], ['poca_sangue', 3, 4, 0], ['marca_arrasto', 4, 7, 0]],
  // 2. A procissão parou no meio da ladeira: o andor no chão, vela dos dois lados, sapato de quem correu
  [2708, 1376, ['imagem_santo', 0, 0, 0], ['caixote', 1, 0, 0], ...linha('vela_acesa', 6, 2, 3), ...linha('vela_acesa', 6, 2, 3).map((c) => [c[0], c[1] + 3, c[2] - 2]), ['sapato_perdido', 5, 5, 0], ['sapato_perdido', 8, 9, 2], ['lencol_socorro', 3, 5, 0]],
  // 3. A fila da água ficou: balde atrás de balde até a bica
  [2786, 1579, ...linha('balde_goteira', 7, -1.4, -0.9), ['cadeira_plastico', -5, -1, 1], ['corpo', -7, -5, 1, { sangue: 0.4, estado: 'gasto' }]],
  // 4. Mudança na carroça: colchão, mala e a cama da criança
  [2720, 1590, ['colchao', 0, 0, 0], ['mala_aberta', 2, 1, 0], ['mala_aberta', -1, 3, 1], ['cadeira', 2, 3, 2], ['boneca_pano', 1, 4, 0], ['corpo_animal', 0, 6, 0]],
  // 5. A casa do sineiro foi cercada de sal
  [2712, 1396, ['saco_lixo', 2, 0, 0], ...linha('linha_cal', 6, 1, 0), ['vela_acesa', 3, 1, 0], ['bilhete', 1, 1, 0, { textoId: 'minas.cartaz_aviso_sino' }]],
  // 6. A partida de truco: quatro cadeiras, dinheiro na mesa, ninguém levou
  [2747, 1488, ['mesa_domino', 0, 0, 0], ['cedulas', 1, 1, 0], ['garrafas_vazias', -1, 1, 0], ['garrafas_vazias', 1, -1, 0]],
  // 7. A escola fez uma fila de cadeira para medir a neblina
  [2658, 1373, ...linha('carteira_escolar', 5, 2, 0, 3), ['quadro_negro', 1, 1, 2], ['mochila_largada', 3, -1, 0], ['mochila_largada', 7, 1, 0]],
  // 8. Barricada no portão do oeste, aberta por dentro
  [2566, 1500, ['barricada_tabuas', 0, -2, 1], ['barricada_tabuas', 0, 2, 1], ['sacos_areia', 1, -1, 1], ['tambor', 2, 2, 0], ['corpo', 3, 0, 1, { sangue: 1, estado: 'gasto' }], ['pegadas', 4, 1, 1]],
  // 9. Velório na calçada do Rosário: o caixão pequeno ficou aberto
  [2866, 1510, ['caixao', 0, 0, 1], ...linha('vela_acesa', 4, 1, 0).map((c) => [c[0], c[1], -1]), ['cadeira', -2, 1, 1], ['cadeira', -2, 3, 1], ['planta_vaso', 3, 1, 0]],
  // 10. O bairro da pedreira desceu com o que tinha: panela, rede e o rádio, na boca da rua
  [2722, 1206, ['panela_fogo', 0, 0, 0], ['mochila_largada', 2, 1, 0], ['radio', 1, 2, 0], ['roupa_espalhada', -1, 2, 0], ['triciclo', 3, 3, 1], ['poca_sangue', 0, 4, 0], ['marca_arrasto', 0, 6, 0]],
];
function dezCenas(q) { for (const [x, z, ...l] of DEZ) for (const [t, dx, dz, r = 0, ex = {}] of l) q.por(t, x + dx, z + dz, 0, r, ex, { sobre: true }); }
/** Onde o caminho dá num barranco, muro baixo de pedra seca. */
function parapeitos(o, cel) { const { q } = o; for (const [x, z] of cel) { const h = q.alt(x, z); for (let l = 0; l < 4; l++) { const X = x + DX[l], Z = z + DZ[l]; if (!(h - q.alt(X, Z) > 1.5) || q.reservado(x, z) || q.dentroDeCasa(X, Z)) continue; let laje = false; for (const k in o.tetos) if (Math.abs(q.alt(X, Z, +k) - h) < 1.2) laje = true; if (laje) continue; q.planta.parede(x, z, 0, l, 'mureta', 'pedra'); (o.cercas ??= []).push({ x, z, l }); } } }
function quintal(o, cel, vila) {
  const { q, s, est } = o; const secos = cel.filter(([x, z]) => !q.dentroDeCasa(x, z)); let n = 0; for (const [x, z] of s.embaralhar(secos)) { if (n > (vila ? 34 : 18)) break; if (![0, 1, 2, 3].every((l) => est[q.i(x + DX[l] * 2, z + DZ[l] * 2)] === LIVRE)) continue; const v = s.n(); if (v < 0.62 ? q.por(s.porPeso({ mangueira: 4, bananeira: 5, arvore_copa: 5, arvore_seca: 1.4, ipe: 0.8, bambu: 0.8 }), x, z) : v < 0.7 ? q.por('galinheiro', x, z, 0, s.inteiro(0, 3), { vazio: s.chance(0.6) }) : v < 0.86 ? canteiros(q, x, z) : v < 0.93 ? q.por('fogao_lenha', x, z, 0, s.inteiro(0, 3)) : q.por(s.um(['poco', 'tanque', 'cisterna']), x, z)) n++; }
  // divisa de quintal: muro de pedra seca, onde a grade de 16 m passa por chão livre
  for (const [x, z] of secos) { if (q.reservado(x, z)) continue; const cx = Math.floor(x / 21), cz = Math.floor(z / 24), a = x === cx * 21 + (mistura('divisa', cx) % 9), b = z === cz * 24 + (mistura('divisa', cz, 1) % 9); if (!a && !b) continue; if (a ? mistura('divisa', cx, z >> 5, 2) % 100 > 66 : mistura('divisa', cz, x >> 5, 3) % 100 > 62) continue; if (dado(x >> 1, z >> 1, 733) > 0.93) continue; /* pedra que caiu */ const l = a ? 1 : 2, i = q.i(x + DX[l], z + DZ[l]); if (i < 0 || est[i] !== LIVRE || Math.abs(q.alt(x, z) - q.alt(x + DX[l], z + DZ[l])) > 0.6) continue; q.planta.parede(x, z, 0, l, 'mureta', 'pedra'); (o.cercas ??= []).push({ x, z, l }); }
  vestirQuintal(q, secos, { densidade: vila ? 0.6 : 0.9 });
}
function canteiros(q, x, z) { let n = 0; const c = q.s.um(['couve', 'abobora', 'mandioca', 'feijao']); for (let b = 0; b < 3; b += 2) for (let a = 0; a < 4; a++) if (q.por('horta_canteiro', x + a, z + b, 0, 0, { cultura: c, morta: q.s.chance(0.6) })) n++; return n; }
function vestirMata(o, cel) {
  const { q, s } = o; for (const [x, z] of cel) { const d = Math.abs(x + 0.5 - leito(z)); if (d < 4.4) { if (s.chance(0.1)) q.por(s.porPeso({ pedra_pequena: 6, taboa: 5, samambaia: 4, garrafas_vazias: 1, roupa_espalhada: 0.7, corpo: 0.25, pedra_grande: 1 }), x, z, 0, s.inteiro(0, 3)); continue; }
    const m = onda(x / 14, z / 14, 77), v = s.n(); if (v < 0.055 * (0.35 + m)) q.por(s.porPeso({ arvore_copa: 9, pinheiro: 3, bananeira: 2, bambu: 2, ipe: 1, arvore_seca: 1.4, mangueira: 1 }), x, z); else if (v < 0.15) q.por(s.porPeso({ samambaia: 5, arbusto: 7, capim: 8, pedra_pequena: 3, folhas_secas: 3, tronco: 0.5, pedra_grande: 1.2, cupinzeiro: 0.4 }), x, z, 0, s.inteiro(0, 3)); else if (v > 0.9988) q.ponto('bicho', x + 0.5, z + 0.5, 0, { especie: s.porPeso({ jararaca: 3, urubu: 2, sapo: 2, tatu: 1.4, mico: 2 }) }); }
}
/** Torre sineira, velas e o que ficou de cada igreja; placa de quem tem história. */
function doMarco(o, c) {
  const { q, s } = o, { marco: m, p } = c; if (m.torres) { const l = q.setor.comodos.filter((r) => r && r.predio === p.i && r.tipo === 'deposito' && r.k === 0 && r.x1 - r.x0 === 3 && r.z1 - r.z0 === 3).sort((a, b) => a.x0 - b.x0); const frente = l.length ? Math.max(...l.map((r) => r.z1)) : 0; l.filter((r) => r.z1 === frente).forEach((r, n) => { const x = r.x0 + 1, z = r.z0 + 1; q.planta.objeto('torre_sineira', x, z, 0, 0, { variante: m.id === 'matriz' ? n : 2 + n }); }); const par = l.filter((r) => r.z1 === frente); if (par.length === 2) q.planta.objeto('frontao_igreja', (par[0].x0 + par[1].x0 + 2) >> 1, frente - 1, 0, 0, { variante: m.id === 'matriz' ? 0 : 1 }); }
  const e = [c.px, c.pz]; if (m.cena === 'igreja') { for (let n = 0; n < 12; n++) q.por('vela_acesa', e[0] + s.inteiro(-6, 6), e[1] + s.inteiro(0, 5), 0, 0, { ligado: s.chance(0.15) }, { sobre: true }); q.espalhar(e[0], e[1] + 4, 0, 6, [['banco_praca', 3], ['planta_vaso', 3], ['corpo_coberto', 3], ['sapato_perdido', 2], ['folhas_secas', 4]]); }
  else if (m.cena === 'velas') for (let n = 0; n < 8; n++) q.por('vela_acesa', e[0] + s.inteiro(-3, 3), e[1] + s.inteiro(0, 3), 0, 0, { ligado: s.chance(0.3) }, { sobre: true }); else if (m.cena === 'assembleia') q.espalhar(e[0], e[1], 0, 4, [['cadeira_plastico', 6], ['mesa_plastico', 1], ['tambor', 1]]);
}
const LARGO = {
  /** Pátio cortado no barranco, na frente da boca da galeria. */
  boca(q, l) { q.espalhar((l.x0 + l.x1) >> 1, (l.z0 + l.z1) >> 1, 0, 6, [['pedra_pequena', 5], ['entulho', 3], ['caixote', 2], ['tambor', 1], ['pilha_lenha', 1], ['samambaia', 3]]); },
  /** O sino que rachou está em terra, pendurado em três paus, no meio do largo. */
  sino(q, l, s) { const x = (l.x0 + l.x1) >> 1, z = (l.z0 + l.z1) >> 1; q.por('sineira', x - 1, z - 4, 0, 0, {}, { livre: true }); for (const [a, b] of [[-9, -7], [9, -7], [-9, 7], [9, 7]]) q.por('arvore_copa', x + a, z + b, 0, 0, {}, { livre: true }); for (const [a, b, r] of [[-6, -8, 0], [6, -8, 0], [-6, 9, 2], [6, 9, 2]]) q.por('banco_praca', x + a, z + b, 0, r); q.espalhar(x, z, 0, 9, [['folhas_secas', 9], ['corpo', 3], ['sapato_perdido', 3], ['garrafas_vazias', 3], ['cadeira_plastico', 4], ['vaso_lata', 3], ['cinzas', 1]]); q.ponto('descoberta', x + 0.5, z - 1, 0, { nome: l.nome, textoId: 'minas.sino' }); q.ponto('horda', x, z + 3, 0, { quantos: s.inteiro(5, 9) }); },
  chafariz(q, l, s) { q.por('chafariz_pedra', l.x0 + 6, l.z1 - 3, 0, 2, {}, { livre: true }); q.por('tanque', l.x0 + 2, l.z1 - 3); q.por('tanque', l.x1 - 4, l.z1 - 3); q.espalhar(l.x0 + 9, l.z0 + 5, 0, 5, [['balde_goteira', 4], ['roupa_espalhada', 5], ['tambor', 1], ['corpo', 1], ['samambaia', 3]]); q.ponto('descoberta', l.x0 + 9, l.z0 + 6, 0, { nome: l.nome, textoId: 'minas.chafariz' }); void s; },
  cruzeiro(q, l, s) { const x = l.x1 - 4, z = l.z0 + 11; q.por('cruzeiro_alto', x, z, 0, 0, {}, { livre: true }); for (let n = 0; n < 12; n++) q.por('vela_acesa', x + s.inteiro(-3, 2), z + s.inteiro(-1, 3), 0, 0, { ligado: s.chance(0.2) }, { sobre: true }); q.espalhar(x - 6, z, 0, 5, [['banco_praca', 2], ['imagem_santo', 2], ['planta_vaso', 3], ['pedra_pequena', 5]]); q.ponto('descoberta', x - 1, z + 1, 0, { nome: l.nome, textoId: 'minas.cruzeiro' }); },
  cemiterio(q, l, s) { for (let z = l.z0 + 3; z < l.z1 - 3; z += 4) for (let x = l.x0 + 2; x < l.x1 - 2; x += 3) { const v = s.n(); if (v < 0.42) q.por('tumulo', x, z); else if (v < 0.74) { if (q.por('cova', x, z, 0, 0, { aberta: s.chance(0.3) })) q.por('cruz_madeira', x, z - 1, 0, 0, {}, { sobre: true }); } } q.espalhar(l.x0 + 12, l.z0 + 12, 0, 9, [['capim', 7], ['vela_acesa', 4], ['caixao', 1], ['corpo_ensacado', 2]]); q.item('pa', l.x0 + 4, l.z1 - 3); q.ponto('descoberta', l.x0 + 12, l.z0 + 12, 0, { nome: l.nome, textoId: 'minas.cemiterio' }); },
  estacao(q, l, s) { q.espalhar(l.x0 + 7, l.z0 + 15, 0, 8, [['mala_aberta', 4], ['mochila_largada', 2], ['banco_praca', 2], ['roupa_espalhada', 4], ['caixote', 4], ['poca_sangue', 2], ['corpo', 1]]); q.veiculo('picape', l.x0 + 9, l.z0 + 27, 0, 'abandonado'); void s; },
  /** A pedreira que deu a pedra da vila: paredão, bloco cortado pela metade, guindaste de pau. */
  pedreira(q, l, s) { for (let n = 0; n < 26; n++) q.por(s.porPeso({ pedra_grande: 7, pedra_pequena: 6, entulho: 3, caixote: 1, tambor: 1 }), s.inteiro(l.x0 + 1, l.x1 - 4), s.inteiro(l.z0 + 1, l.z1 - 4), 0, s.inteiro(0, 3)); q.veiculo('caminhao', l.x0 + 9, l.z0 + 20, 0.3, 'depenado'); q.item('marreta', l.x0 + 12, l.z0 + 9); q.ponto('descoberta', l.x0 + 20, l.z0 + 18, 0, { nome: l.nome, textoId: 'minas.pedreira' }); },
  campinho(q, l) { const cz = ((l.z0 + l.z1) >> 1) - 2; q.por('trave', l.x0 + 1, cz); q.por('trave', l.x1 - 2, cz, 0, 2); q.espalhar(l.x0 + 14, cz, 0, 9, [['capim', 6], ['garrafas_vazias', 3], ['sapato_perdido', 2], ['banco_praca', 2], ['corpo', 1]]); q.ponto('descoberta', l.x0 + 14, cz, 0, { nome: l.nome, textoId: 'minas.campinho' }); },
  bica(q, l) { q.por('bica', l.x0 + 6, l.z0 + 1, 0, 0, {}, { livre: true }); q.espalhar(l.x0 + 7, l.z0 + 6, 0, 4, [['balde_goteira', 5], ['tambor', 2], ['cadeira_plastico', 2], ['samambaia', 2]]); q.ponto('descoberta', l.x0 + 7, l.z0 + 6, 0, { nome: l.nome, textoId: 'minas.bica' }); },
};
export { corpo, poca, PISO };
