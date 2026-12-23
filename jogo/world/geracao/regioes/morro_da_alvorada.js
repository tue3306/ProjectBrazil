// Morro da Alvorada: favela vertical do litoral, o recorte principal do jogo. Aqui ficam o desenho à mão (relevo, rua, escadarias,
// largos, construções com nome e história); o algoritmo está em ../favela.js.
import { C, planejar, tracarRua, erguerFavela } from '../favela.js';
import { mistura } from '../../../core/sementes.js';
import { TAM, AREA, DX, DZ, OPOSTO, PISO, PAREDES } from '../../tabelas.js';
import { onda, dado } from '../terreno.js';
import { DE_FRENTE } from '../canteiro.js';
import { LIVRE, PASSO, RUA, CASA, MATO } from '../favela.js';
import { vestirCaminhos, vestirQuintal, vestirLaje, telheiro, espalharCenas, marcarCasa, corpo, poca } from '../cenas.js';
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const CX = 4372, CZ = 1050, RX = 420, RZ = 348;
const raio = (x, z) => Math.hypot((x - CX) / RX, (z - CZ) / RZ);
/** O morro esculpido: na divisa da região é o relevo do mapa; para dentro fica íngreme, com grotas e um cume plano. */
export function relevoDoMorro(base) {
  return (x, z) => {
    const h = base(x, z), dx = (x - CX) / RX, dz = (z - CZ) / RZ, e = Math.hypot(dx, dz); if (e > 1) return h;
    const r = Math.max(0.1, Math.cbrt(Math.abs(dx) ** 3 + Math.abs(dz) ** 3)); const w = suave(0, 0.3, 1 - e);
    const onda = 3 * Math.sin(x / 37 + 1.3) * Math.sin(z / 43 + 0.4) + 1.6 * Math.sin((x + z * 0.6) / 24); const grota = 6 * Math.exp(-(((x - eixoDaGrota(z)) / 10) ** 2)) * suave(1120, 1170, z) + 5 * Math.exp(-(((z - (1010 + 10 * Math.sin(x / 40))) / 11) ** 2)) * suave(4520, 4570, x);
    return h + w * (28 + 78 * (1 - r) + onda * suave(0.1, 0.25, r) - h) - grota * w;
  };
}
/** A Grota do Sabiá: valão que desce o lado sudoeste. */
export const eixoDaGrota = (z) => 4196 - (z - 1130) * 0.12 + 9 * Math.sin(z / 31);
const passos = (n) => { let i = 0; return () => ++i >= n; };
/** Escadaria torta: de tempos em tempos muda de coluna, porque foi feita casa a casa. eixo 'z' sobe para o norte; 'x' sobe para leste ou oeste. */
function escadaria(nome, eixo, fixo, de, ate, larg = 2, torta = 6) {
  const pontos = [], s = Math.sign(ate - de); let v = de, c = fixo, n = 0; const p = (a, b) => pontos.push(eixo === 'z' ? [a, b] : [b, a]); p(c, v);
  while (v !== ate) { const h = mistura(nome, n++); const prox = v + s * (18 + (h % 17)); v = (ate - prox) * s <= 8 ? ate : prox; p(c, v); if (v !== ate && torta) { c = fixo + ((h >>> 8) % (torta * 2 + 1)) - torta; p(c, v); } }
  return { nome, pontos, larg };
}
export const LARGOS = [
  { nome: 'Largo da Entrada', x0: 4282, z0: 1376, x1: 4318, z1: 1392, piso: 'asfalto_velho' }, { nome: 'Quadra da Alvorada', x0: 4318, z0: 1282, x1: 4348, z1: 1300, piso: 'cimento', tipo: 'quadra' },
  { nome: 'Campo do Alto', x0: 4424, z0: 1072, x1: 4476, z1: 1106, piso: 'terra', tipo: 'campo' }, { nome: 'Largo do Cruzeiro', x0: 4352, z0: 1030, x1: 4384, z1: 1050, piso: 'cimento', tipo: 'cruzeiro' },
  { nome: 'Pracinha do Pinguinho', x0: 4402, z0: 1262, x1: 4420, z1: 1276, piso: 'cimento', tipo: 'pracinha' }, { nome: 'Mirante da Pedra', x0: 4526, z0: 1196, x1: 4540, z1: 1210, piso: 'cimento', tipo: 'mirante' },
  { nome: 'Pátio da Escola', x0: 4366, z0: 1188, x1: 4386, z1: 1202, piso: 'cimento', tipo: 'patio' },
];
export const PLANO = {
  x0: 3904, z0: 688, w: 880, d: 736,
  ruas: (rel) => [{ nome: 'Rua da Alvorada', larg: 6, calcada: 1, pontos: tracarRua(rel, 4300, 1402, [
    { rumo: [0, -1], rampa: 0.1, ate: (x, z) => z < 1366 }, { lado: 1, rampa: 0.078, ate: (x) => x > 4556 }, { lado: 0, rampa: 0.12, ate: passos(4) },
    { lado: -1, rampa: 0.078, ate: (x, z) => x < 4330 && z < 1150 }, { lado: -1, rampa: 0.06, ate: (x, z) => z < 1076 }, { lado: 0, rampa: 0.09, ate: (x, z, y) => y > 95.5 },
  ]) }],
  largos: () => LARGOS,
  // só as trilhas da mata continuam desenhadas à mão: as vielas são rampa e saem da malha de ../favela.js
  escadas: () => [{ ...escadaria('Trilha da Mata', 'z', 4372, 712, 1032, 2, 16), tipo: C.TRILHA }, { ...escadaria('Trilha da Pedreira', 'x', 880, 4110, 4372, 2, 9), tipo: C.TRILHA }],
  // Escadão da Alvorada: a única escadaria do morro, da perna de baixo à de cima da rua
  escadao: { x: 4394, larg: 7, z0: 1196, z1: 1340 },
  deitada: (x, z) => Math.abs((z - CZ) / RZ) * 1.15 <= Math.abs((x - CX) / RX),
  zona: (x, z) => { const n = 14 * Math.sin(x / 29) + 9 * Math.sin(x / 13 + 2); return z < 912 + n + Math.max(0, (Math.abs(x - 4372) - 210) * 0.35) ? 'mata' : raio(x, z) > 0.93 ? 'borda' : 'casas'; },
  natural: (x, z) => raio(x, z) > 0.95,
};
const planos = new WeakMap();
/** O plano sai uma vez por mapa e serve a todos os setores do morro. */
export function planoDoMorro(ctx, terreno) {
  let p = planos.get(ctx.mapas); if (p) return p; const P = PLANO, reg = ctx.mapas.regioes;
  // relevo do mapa em malha de 16 m: é liso, e pedir célula por célula custaria caro
  const gw = (P.w >> 4) + 3, gd = (P.d >> 4) + 3, G = new Float32Array(gw * gd); for (let b = 0; b < gd; b++) for (let a = 0; a < gw; a++) G[b * gw + a] = terreno.altura(P.x0 + a * 16, P.z0 + b * 16);
  const base = (x, z) => { const u = Math.max(0, Math.min(gw - 1.01, (x - P.x0) / 16)), v = Math.max(0, Math.min(gd - 1.01, (z - P.z0) / 16)), i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * gw + i; return (G[q] * (1 - f) + G[q + 1] * f) * (1 - g) + (G[q + gw] * (1 - f) + G[q + gw + 1] * f) * g; };
  p = planejar({ ...P, platos: MARCOS.filter((m) => m.plato), relevo: relevoDoMorro(base), dentro: (x, z) => reg[(z >> 2) * 1536 + (x >> 2)] === 10, ocupado: (x, z) => (z > 1376 && x > 4240 && x < 4360) || x < 3990 ? !!terreno.via(x, z) : false });
  planos.set(ctx.mapas, p); return p;
}


// ---- construções com nome: função, história e uma cena própria --------------------------------------------------
const M = (nome, tipo, x, z, w, d, mais = {}) => ({ nome, tipo, x, z, w, d, historia: `alvorada.${mais.id || tipo}`, ...mais });
export const MARCOS = [
  // Rua da Alvorada, parte baixa
  M('Bar do Seu Nonô', 'bar', 4296, 1370, 8, 8, { naRua: true, id: 'bar_nono', acab: 'amarelo_velho', pisos: 2 }), M('Mercadinho Dois Irmãos', 'mercadinho', 4310, 1364, 10, 10, { naRua: true, id: 'mercadinho', acab: 'verde_velho', estado: 'saqueada', cena: 'barricada' }),
  M('Oficina de Moto do Tiquinho', 'oficina_moto', 4331, 1378, 8, 8, { naRua: true, id: 'oficina', cena: 'motos' }), M('Padaria Pão da Alvorada', 'padaria', 4345, 1370, 9, 9, { naRua: true, id: 'padaria', acab: 'laranja_velho' }),
  M('Salão da Ivonete', 'salao_beleza', 4357, 1359, 6, 7, { naRua: true, id: 'salao', acab: 'rosa_velho' }), M('Farmácia Santa Rita', 'farmacia', 4372, 1349, 8, 8, { naRua: true, id: 'farmacia', acab: 'branco_sujo', estado: 'saqueada', cena: 'arrombada' }),
  M('Pensão da Dona Cida', 'restaurante', 4385, 1341, 9, 9, { naRua: true, id: 'pensao', pisos: 2, acab: 'azul_velho', cena: 'mesa_posta' }), M('Lan House Conexão', 'lan_house', 4398, 1332, 7, 8, { naRua: true, id: 'lanhouse', acab: 'vinho_velho' }),
  M('Associação de Moradores da Alvorada', 'associacao', 4411, 1321, 11, 11, { plato: [4403, 1307, 13, 12, 2, 9], naRua: true, id: 'associacao', acab: 'amarelo_velho', estado: 'habitada', pisos: 2, cena: 'assembleia', npc: ['lider_comunitaria', 'pedreiro'] }), M('Posto de Saúde Dona Marlene', 'posto_saude', 4434, 1302, 12, 11, { plato: [4426, 1281, 13, 12, 2, 15], naRua: true, id: 'posto', acab: 'branco_sujo', cena: 'triagem', npc: ['enfermeira'] }),
  M('Igreja Luz da Alvorada', 'igrejinha', 4449, 1294, 8, 11, { plato: [4443, 1281, 9, 9, 2, 3], naRua: true, id: 'igreja', acab: 'cal', cena: 'velorio' }), M('Depósito Constrói Fácil', 'deposito_construcao', 4465, 1287, 11, 10, { plato: [4457, 1297, 12, 11, 0, 9], naRua: true, id: 'deposito', cena: 'mutirao' }),
  M('Gás e Água do Zuza', 'distribuidora', 4376, 1346, 8, 8, { naRua: true, id: 'distribuidora', lados: [0, 2, 1, 3], estado: 'saqueada' }), M('Banca da Neide', 'banca', 4305, 1384, 5, 5, { id: 'banca' }),
  // parte de cima da rua
  M('Escola Municipal Professora Jurema', 'escola', 4384, 1189, 16, 11, { plato: [4364, 1203, 24, 16, 0, 1], naRua: true, id: 'escola', acab: 'azul_velho', pisos: 2, cena: 'abrigo' }), M('Creche Cantinho do Sabiá', 'creche', 4356, 1179, 11, 11, { plato: [4353, 1161, 12, 12, 2, 5], naRua: true, id: 'creche', acab: 'verde_velho', cena: 'brinquedo' }),
  M('Barbearia do Cléber', 'salao_beleza', 4443, 1218, 6, 6, { naRua: true, id: 'barbearia' }), M('Bar da Laje', 'bar', 4428, 1215, 8, 9, { naRua: true, id: 'bar_laje', pisos: 2, cena: 'partida' }), M('Aviamentos da Rosângela', 'loja', 4412, 1208, 6, 8, { naRua: true, id: 'aviamentos', acab: 'rosa_velho' }),
  M('Casa do Norte do Raimundo', 'mercadinho', 4460, 1219, 9, 9, { naRua: true, id: 'casa_do_norte', acab: 'laranja_velho' }), M('Biblioteca Caixote de Livros', 'biblioteca', 4340, 1176, 9, 9, { plato: [4326, 1155, 12, 12, 2, 5], naRua: true, id: 'biblioteca', acab: 'tijolo' }), M('Rádio Comunitária Alvorada', 'loja', 4324, 1172, 6, 8, { naRua: true, id: 'radio', pisos: 2, cena: 'radio' }),
  M('Costura Mãos do Morro', 'loja', 4310, 1164, 7, 8, { naRua: true, id: 'costura' }),
  // becos
  M('Barracão do Bloco Acorda Alvorada', 'associacao', 4334, 1280, 14, 11, { plato: [4321, 1301, 15, 12, 0, 1], id: 'barracao', cena: 'fantasias' }), M('Casa de Dona Zica, parteira', 'casa_morro', 4362, 1250, 7, 9, { id: 'dona_zica', pisos: 1, acab: 'azul_velho', estado: 'habitada', cena: 'horta', npc: ['parteira'] }),
  M('Obra do Josué', 'casa_morro', 4290, 1240, 8, 9, { id: 'josue', pisos: 3, acab: 'bloco', cena: 'mutirao' }), M('Casa Azul da Enfermeira Lúcia', 'casa_morro', 4399, 1264, 7, 9, { id: 'lucia', pisos: 2, acab: 'azul_velho', cena: 'porta_x' }), M("Casa das Caixas-d'Água", 'casa_morro', 4262, 1200, 8, 10, { id: 'caixas', pisos: 1, acab: 'reboco_cru', cena: 'caixas' }),
  M('Laje da Tia Bené', 'casa_morro', 4330, 1230, 8, 10, { id: 'tia_bene', pisos: 1, acab: 'verde_velho', cena: 'horta' }), M('Capela do Rosário', 'igrejinha', 4240, 1290, 7, 10, { id: 'capela', acab: 'cal', cena: 'velas' }), M('Vendinha da Escadaria', 'mercadinho', 4362, 1308, 7, 7, { id: 'vendinha', acab: 'amarelo_velho', estado: 'saqueada' }),
  M('Casa da Barricada', 'casa_morro', 4326, 1322, 7, 9, { id: 'casa_barricada', pisos: 2, cena: 'barricada' }), M('Casa do Altar', 'casa_morro', 4434, 1250, 7, 9, { id: 'altar', pisos: 1, acab: 'rosa_velho', cena: 'velorio' }), M('Sobrado do Professor Anselmo', 'casa_morro', 4290, 1312, 8, 10, { id: 'anselmo', pisos: 3, acab: 'branco_sujo', cena: 'socorro' }),
  M('Galpão da Reciclagem', 'galpao', 4254, 1356, 14, 11, { plato: [4262, 1350, 14, 12, 1, 22], id: 'reciclagem', acab: 'zinco', cena: 'sucata' }), M('Estação de Baixo do Teleférico', 'torre_teleferico', 4270, 1384, 10, 10, { plato: [4262, 1377, 10, 10, 1, 11], id: 'teleferico_baixo', acab: 'concreto', cena: 'gondola' }),
  // o alto
  M('Estação de Cima do Teleférico', 'torre_teleferico', 4340, 1036, 10, 10, { plato: [4336, 1033, 10, 10, 2, 4], id: 'teleferico_alto', acab: 'concreto', cena: 'gondola' }), M('Reservatório do Alto', 'reservatorio', 4386, 1040, 11, 10, { plato: [4386, 1033, 11, 11, 3, 3], id: 'reservatorio', erguer: 'reservatorio' }), M('Capela do Cruzeiro', 'igrejinha', 4364, 1029, 7, 10, { plato: [4364, 1025, 8, 10, 2, 1], id: 'capela_cruzeiro', acab: 'cal', cena: 'velas' }),
  M('Casa da Sirene', 'casa_morro', 4322, 1058, 7, 8, { id: 'sirene', pisos: 2, acab: 'laranja_velho', cena: 'sirene' }), M('Bar do Vento', 'bar', 4604, 1088, 8, 8, { id: 'bar_vento', cena: 'partida' }), M('Ateliê do Mestre Dário', 'casa_morro', 4538, 1194, 8, 8, { id: 'atelie', pisos: 2, acab: 'vinho_velho', cena: 'fantasias' }),
  M('Vendinha da Maré', 'mercadinho', 4660, 1050, 8, 8, { id: 'vendinha_mare' }), M('Igrejinha do Apito', 'igrejinha', 4040, 1062, 8, 10, { id: 'igrejinha_apito', cena: 'velorio' }), M('Casa do Maquinista', 'casa_morro', 3996, 1100, 8, 8, { id: 'maquinista', pisos: 1 }), M('Creche da Baixada do Trem', 'creche', 4090, 1100, 11, 10, { plato: [4084, 1085, 12, 12, 2, 8], id: 'creche_trem', cena: 'brinquedo' }),
  M('Barraco da Vigia', 'barraco', 4600, 1012, 5, 6, { id: 'vigia', cena: 'socorro' }), M('Horta Comunitária da Lua', 'barraco', 4560, 934, 5, 5, { id: 'horta_lua', cena: 'horta' }), M('Oficina do Compadre', 'oficina_moto', 4070, 1140, 8, 8, { id: 'compadre', cena: 'motos' }), M('Casa da Maré Alta', 'casa_morro', 4680, 972, 8, 8, { id: 'mare_alta', pisos: 2, cena: 'porta_x' }),
];

// ---- o que se ergue ---------------------------------------------------------------------------------------------
const CORES = { tijolo: 96, reboco_cru: 10, chapisco: 5, bloco: 9, azul_velho: 5, amarelo_velho: 5, verde_velho: 5, rosa_velho: 4, laranja_velho: 4, branco_sujo: 4, vinho_velho: 2, mofado: 2 };
const ESTADOS = { abandonada: 46, saqueada: 30, mofada: 11, habitada: 7, queimada: 4 };
/** O barranco que desceu na chuva de março levou nove casas. */
const deslizou = (x, z) => { const u = x - (4136 + 10 * Math.sin(z / 17)), v = z - 1262; return v > -34 && v < 40 && Math.abs(u) < 7 + (v + 34) * 0.16 + 3 * Math.sin(z / 5); };
const naGrota = (x, z) => (z > 1134 && z < 1392 ? Math.abs(x + 0.5 - eixoDaGrota(z)) : 99);
export const CONTEUDO = {
  regiao: 'morro_da_alvorada', marcos: MARCOS,
  face: (x, z) => { const dx = (x - CX) / RX, dz = (z - CZ) / RZ; return Math.abs(dz) * 1.15 > Math.abs(dx) ? (dz > 0 ? 2 : 0) : dx > 0 ? 1 : 3; },
  pisoDoLargo: (x, z) => LARGOS.find((l) => x >= l.x0 && x < l.x1 && z >= l.z0 && z < l.z1)?.piso,
  agua: (x, z) => { const g = naGrota(x, z); if (g < 1.3) return 'agua_rasa'; if (g < 2.6) return 'lama'; if (deslizou(x, z)) return onda(x / 4, z / 4, 91) > 0.5 ? 'lama' : 'entulho'; return null; },
  lote: (etapa, x, z, s) => (etapa === 'rua' ? { wmin: 5, wmax: 10, w: s.inteiro(6, 9), dmin: 6, dmax: 11, d: 10, recuo: 3 } : { wmin: 5, wmax: 9, w: s.inteiro(6, 9), dmin: 5, dmax: 12, d: 10, recuo: 1 }),
  casa: (etapa, l, o) => {
    const { s } = o; const alto = l.base > 82, area = l.frente * l.fundos;
    if (etapa === 'rua') { const n = (o.nRua = (o.nRua || 0) + 1); const tipo = n % 3 === 0 ? 'casa_morro' : s.porPeso({ bar: 3, mercadinho: 1.5, salao_beleza: 2, loja: 3.4, lan_house: 0.7, oficina_moto: 1.2, padaria: 0.7, igrejinha: 0.8, restaurante: 1, casa_morro: 5 }); return { tipo, cobertura: 'laje', pisos: tipo === 'casa_morro' ? s.inteiro(2, 4) : s.inteiro(1, 3), acab: s.porPeso(CORES), estado: s.porPeso(ESTADOS), renda: 1, recuo: 'calcada' }; }
    // de frente para o Escadão mora o comércio miúdo: bar, salão, vendinha
    const E = o.P.escadao; if (E && l.px >= E.x0 - 2 && l.px <= E.x1 + 1 && l.pz >= E.z0 && l.pz < E.z1 && s.chance(0.6)) return { tipo: s.porPeso({ bar: 4, mercadinho: 2, salao_beleza: 2, loja: 3, lan_house: 1 }), cobertura: 'laje', pisos: s.inteiro(1, 3), acab: s.porPeso({ amarelo_velho: 3, azul_velho: 3, rosa_velho: 2, verde_velho: 3, laranja_velho: 2, tijolo: 7 }), estado: s.porPeso(ESTADOS), renda: 1, recuo: 'cimento' };
    if (s.chance(alto ? 0.36 : 0.06) || (area < 32 && s.chance(0.45))) return { tipo: 'barraco', pisos: 1, estado: s.porPeso(ESTADOS), renda: 0, recuo: 'terra' };
    const ant = o.casas.at(-1); const pisos = ant && ant.base === l.base && Math.abs(ant.x0 - l.x0) + Math.abs(ant.z0 - l.z0) < 13 && s.chance(0.5) ? ant.pisos : +s.porPeso({ 1: 36, 2: 40, 3: alto ? 8 : 19, 4: alto ? 0 : 5 });
    return { tipo: 'casa_morro', pisos, cobertura: s.porPeso({ laje: 77, zinco: 17, telha: 6 }), acab: s.porPeso(CORES), estado: s.porPeso(ESTADOS), renda: alto ? 0 : 1 };
  },
  menor: (l) => (l.frente >= 4 && l.fundos >= 4 ? 'barraco' : null), erguer: { reservatorio }, vestir,
};
/** Reservatório: casa de bombas embaixo, tanque aberto em cima com passarela em volta. Quem manda aqui manda na água do morro. */
function reservatorio(q, l) {
  const { planta: p, s } = q, { x0, z0, w, d, base } = l; const b = p.predio({ tipo: 'reservatorio', nome: 'Reservatório do Alto', x0, z0, x1: x0 + w, z1: z0 + d, base, pisos: 1, cobertura: 'laje', acab: 'concreto', estado: 'abandonada', renda: 0, regiao: 'morro_da_alvorada' });
  p.sala(b, x0, z0, w, d, 0, { tipo: 'casa_maquinas', piso: 'cimento' }); p.contorno(x0, z0, w, d, 0, 'parede', 'concreto'); for (let a = 0; a < w; a++) for (let c = 0; c < d; c++) { const beira = !a || !c || a === w - 1 || c === d - 1; p.piso(x0 + a, z0 + c, 1, base + (beira ? 3 : 2.2), beira ? 'laje' : 'agua_rasa'); }
  p.contorno(x0, z0, w, d, 1, 'guarda_corpo', 'concreto'); q.sincronizar(); for (let c = 0; c < d; c++) for (let a = 1; a <= 3; a++) q.reservar(x0 - a, z0 + c); for (let c = 1; c < d - 1; c += 3) { q.por('compressor', x0 + 2, z0 + c); q.por('tambor', x0 + w - 2, z0 + c); } q.por('gerador', x0 + 4, z0 + 2); q.por('bancada', x0 + 5, z0 + d - 2); q.por('lampada', x0 + 5, z0 + 5, 0, 0, {}, { sobre: true });
  corpo(q, x0 + 4, z0 + 4, 1, { molhado: 1, boiando: true }); corpo(q, x0 + 6, z0 + 6, 1, { molhado: 1, boiando: true }); q.por('poca_sangue', x0, z0 + 3, 1, 0, {}, { sobre: true }); q.ponto('reservatorio', x0 + w / 2, z0 + d / 2, 1, { litros: 60000, contaminada: true }); q.ponto('ninho', x0 + 5, z0 + 5, 0, { quantos: s.inteiro(2, 4) }); return b;
}
export function gerar(a) { const plano = planoDoMorro(a.ctx, a.terreno); return erguerFavela({ ...a, plano, conteudo: CONTEUDO }); }

// ---- vestir -----------------------------------------------------------------------------------------------------
const PAPEIS = ['aviso_agua', 'aviso_mutirao', 'aviso_chuva', 'aviso_reuniao', 'procura_filho', 'procura_mae', 'procura_cachorro', 'aluga_se', 'aula_violao', 'vacina', 'culto', 'jogo_domingo', 'nao_beba', 'toque_recolher', 'troca_comida', 'gato_luz'].map((n) => `alvorada.cartaz_${n}`);
const GRAFITES = ['grafite_acorda', 'grafite_aqui_mora_gente', 'grafite_sereno', 'grafite_nome', 'grafite_flor', 'grafite_seta', 'grafite_contagem', 'grafite_deus', 'grafite_nao_desce'].map((n) => `alvorada.${n}`);
const CENAS_DO_MORRO = { corredor_de_sangue: 3, velorio: 2, brinquedo_sozinho: 2, fila_da_agua: 2.4, barricada_rompida: 2.6, fuga: 3, mutirao: 2, cachorro_de_guarda: 1.4, linha_de_latas: 2, partida_parada: 1, fogueira_de_corpos: 0.8, triagem: 0.5 };
function vestir(o) {
  const { q, P, est, s, casas } = o; const caminhos = [], rua = [], quintais = [], mata = [];
  for (let i = 0; i < AREA; i++) { const v = est[i]; if (v === CASA || !q.meu[i]) continue; const x = q.x0 + (i % TAM), z = q.z0 + ((i / TAM) | 0); if (v === RUA) rua.push([x, z]); else if (v === PASSO || v === 6) caminhos.push([x, z]); else if (v === LIVRE) quintais.push([x, z]); else if (v === MATO) mata.push([x, z]); }
  largos(o); vestirEscadao(o); naRua(o, rua); for (const c of casas) if (c.marco) cenaDoMarco(o, c);
  postesDoBeco(o, caminhos); parapeitos(o, caminhos); vestirMata(o, mata); pontesDaGrota(o);
  const passa = (x, z) => { const i = q.i(x, z); return i >= 0 && (est[i] === PASSO || est[i] === RUA) && !q.dentroDeCasa(x, z) && q.ocupado(x, z) < 2; };
  const deBeco = caminhos.filter(([x, z]) => !q.dentroDeCasa(x, z)); if (deBeco.length > 80) espalharCenas(q, { celulas: deBeco, passa }, 7, CENAS_DO_MORRO);
  casasPorFora(o); tetos(o); quintaisDoMorro(o, quintais); for (const [x, z] of deBeco) { const v = s.n(); if (v < 0.011) q.encostar('moto_depenada', x, z); else if (v < 0.034) q.encostar('material_obra', x, z, 0, { variante: s.inteiro(0, 3) }); } vestirCaminhos(q, deBeco, { densidade: 1, papeis: PAPEIS, grafites: GRAFITES }); vestirCaminhos(q, rua, { densidade: 0.75, papeis: PAPEIS, grafites: GRAFITES });
  for (const c of casas) if (c.p.estado === 'mofada' && s.chance(0.5)) q.ponto('ninho', c.x0 + c.w / 2, c.z0 + c.d / 2, 0, { quantos: s.inteiro(1, 4) }); void P;
}
/** Portas marcadas, roupa na janela, toldo, luz de vela em casa com gente. */
function casasPorFora(o) {
  const { q, s, casas } = o; const deFora = new Map(); for (const p of q.portas) { if (p.k !== 0) continue; const x = p.x + DX[p.lado], z = p.z + DZ[p.lado]; if (q.dentroDeCasa(p.x, p.z) && !q.dentroDeCasa(x, z)) { const c = casas.find((h) => p.x >= h.x0 && p.x < h.x0 + h.w && p.z >= h.z0 && p.z < h.z0 + h.d); if (c) (deFora.get(c) || deFora.set(c, []).get(c)).push(p); } }
  for (const [c, l] of deFora) { if (c.marco || c.p.estado === 'habitada') continue; const v = s.n(), p = l[0]; if (v < 0.09) marcarCasa(q, p, 'x'); else if (v < 0.2) marcarCasa(q, p, 'arrombada'); else if (v < 0.27) marcarCasa(q, p, 'bilhete'); else if (v < 0.35 && l.length > 1) marcarCasa(q, p, 'cadeado'); }
}
function celulasDoTeto(o, c, n) { const l = {}; for (const k in o.tetos) for (let z = c.z0; z < c.z0 + c.d; z++) for (let x = c.x0; x < c.x0 + c.w; x++) if (o.tetos[k][o.q.i(x, z)] === n + 1) (l[k] ??= []).push([x, z]); return l; }
function tetos(o) {
  const { q, s, casas } = o;
  casas.forEach((c, n) => { if (!c.teto) return; const porK = celulasDoTeto(o, c, n); for (const k in porK) { const cel = porK[k]; if (cel.length >= 16 && s.chance(0.24)) telheiro(q, c.x0 + (s.chance(0.5) ? 0 : Math.max(0, c.w - 4)), c.z0, Math.min(4, c.w), Math.min(4, c.d), +k); vestirLaje(q, cel, +k, { pobre: c.base > 82 }); } const v = s.n(), [k, cel] = Object.entries(porK)[0]; if (cel.length < 20) return;
    if (v < 0.035) lajeDeSocorro(q, cel, +k); else if (v < 0.075) acampamentoNaLaje(q, cel, +k); else if (v < 0.1) for (const [x, z] of s.embaralhar(cel).slice(0, 6)) if (corpo(q, x, z, +k, { estado: 'podre' })) { q.ponto('bicho', x + 0.5, z + 1.5, +k, { especie: 'urubu' }); break; } });
}
/** Lençol com pedido de socorro, balde de chuva, e quem esperou o helicóptero. */
function lajeDeSocorro(q, cel, k) { const { s } = q; for (const [x, z] of s.embaralhar(cel)) if (q.por('lencol_socorro', x, z, k, 0, { textoId: 'cena.lencol_socorro' })) { q.espalhar(x, z, k, 3, [['balde_goteira', 3], ['colchao', 1], ['garrafas_vazias', 2], ['cinzas', 1], ['roupa_espalhada', 1]]); for (const [a, b] of s.embaralhar(cel).slice(0, 5)) if (corpo(q, a, b, k, { estado: 'podre' })) break; q.ponto('descoberta', x, z, k, { textoId: 'cena.lencol_socorro' }); return true; } return false; }
function acampamentoNaLaje(q, cel, k) { const { s } = q; const [x, z] = s.um(cel); q.espalhar(x, z, k, 3, [['colchao', 2], ['papelao', 1], ['fogareiro', 1], ['garrafas_vazias', 2], ['isopor', 1], ['cadeira_plastico', 2], ['armadilha_latas', 1], ['balde_goteira', 2]]); q.bilhete(x, z, k, 'cena.acampamento'); }
/** Poste de madeira nas esquinas de beco, com o emaranhado de gatos para as casas em volta. */
function postesDoBeco(o, caminhos) {
  const { q, s, casas } = o, feitos = []; for (const [x, z] of s.embaralhar(caminhos)) { if (feitos.length > 22) break; if (feitos.some((f) => Math.abs(f[0] - x) + Math.abs(f[1] - z) < 19) || q.encosto(x, z) < 0) continue; if (!q.por(s.chance(0.3) ? 'poste' : 'poste_madeira', x, z)) continue; feitos.push([x, z]); let n = 0; for (const c of casas) { if (n > 6) break; const cx = Math.max(c.x0, Math.min(x, c.x0 + c.w)), cz = Math.max(c.z0, Math.min(z, c.z0 + c.d)); if (Math.hypot(cx - x, cz - z) < 9 && s.chance(0.75)) { n++; q.ponto('fio', x + 0.5, z + 0.5, 0, { gato: true, x2: cx, z2: cz, y2: c.base + 2.7 + 3 * (s.inteiro(1, c.pisos) - 1) }); } } if (s.chance(0.25)) q.por('pipa_presa', x, z, 0, 0, {}, { sobre: true }); for (let i = 0; i < feitos.length - 1; i++) { const f = feitos[i]; if (Math.hypot(f[0] - x, f[1] - z) < 32) { q.ponto('fio', x + 0.5, z + 0.5, 0, { x2: f[0] + 0.5, z2: f[1] + 0.5 }); break; } } }
}
/** Escadão da Alvorada: corrimão no meio, mureta nas beiras, poste e gente de menos em cada patamar. */
function vestirEscadao(o) {
  const { q, P, s, est } = o, E = P.escadao; if (!E || E.x1 <= q.x0 || E.x0 >= q.x0 + TAM) return; const meio = (E.x0 + E.x1) >> 1; let n = 0;
  for (let z = E.z0; z < E.z1; z++) { if (!q.dono(meio, z)) continue; const plano = E.plano(z); if (!plano) q.planta.parede(meio, z, 0, 1, 'guarda_corpo');
    for (const [x, l] of [[E.x0, 3], [E.x1 - 1, 1]]) { const i = q.i(x + DX[l], z), porta = PAREDES[q.planta.qualParede(x + DX[l], z, 0, OPOSTO[l])].anda && q.planta.qualParede(x + DX[l], z, 0, OPOSTO[l]) > 0, livre = i >= 0 && (plano ? est[i] !== CASA && est[i] !== PASSO && est[i] !== RUA : !porta); if (livre) { q.planta.parede(x, z, 0, l, 'mureta', 'reboco_cru'); } }
    if (plano && !E.plano(z - 1) && n++ % 1 === 0) { const f = z + 1; q.por('poste', E.x0, f); if (n % 2) { q.por('mesa_plastico', E.x1 - 2, f); q.por('cadeira_plastico', E.x1 - 3, f, 0, 1); q.por('cadeira_plastico', E.x1 - 1, f, 0, 3, { virada: s.chance(0.5) }); } else q.encostar(s.um(['barraca_feira', 'orelhao', 'imagem_santo', 'planta_vaso']), E.x1 - 1, f); q.por('bandeirola', meio, f, 0, 0, { rasgada: true }, { sobre: true }); if (s.chance(0.7)) poca(q, meio + s.inteiro(-2, 2), f); q.espalhar(meio, f, 0, 3, [['garrafas_vazias', 2], ['lixo_solto', 2], ['sapato_perdido', 1], ['vela_acesa', 1], ['corpo', 1]]); if (n === 2) q.ponto('descoberta', meio + 0.5, f, 0, { nome: 'Escadão da Alvorada', textoId: 'alvorada.escadao' }); } }
}
/** Guarda-corpo improvisado onde o beco dá num barranco, nunca na passagem para a laje. */
function parapeitos(o, caminhos) {
  const { q } = o; for (const [x, z] of caminhos) { const h = q.alt(x, z); for (let l = 0; l < 4; l++) { const X = x + DX[l], Z = z + DZ[l]; const a = q.alt(X, Z); if (!(h - a > 1.6) || q.reservado(x, z)) continue; let laje = false; for (const k in o.tetos) if (Math.abs(q.alt(X, Z, +k) - h) < 1.2) laje = true; const v = dado(x >> 4, (z >> 4) + l * 77, 505); if (laje) continue; /* um trecho inteiro do mesmo jeito, sem dente */ q.planta.parede(x, z, 0, l, v < 0.36 ? 'guarda_corpo' : v < 0.78 ? 'mureta' : 'cerca', v < 0.3 ? 'bloco' : 'chapisco'); (o.cercas ??= []).push({ x, z, l }); } }
}
function quintaisDoMorro(o, cel) {
  const { q, s } = o; const secos = cel.filter(([x, z]) => !q.dentroDeCasa(x, z)); let grandes = 0;
  for (const [x, z] of s.embaralhar(secos)) { if (grandes > 16) break; const folga = [0, 1, 2, 3].every((l) => o.est[q.i(x + DX[l] * 2, z + DZ[l] * 2)] === LIVRE); if (!folga) continue; const v = s.n(); if (v < 0.5 ? q.por(s.porPeso({ mangueira: 2, bananeira: 5, coqueiro: 1, arvore_copa: 2, arvore_seca: 2, bambu: 1 }), x, z) : v < 0.64 ? q.por('galinheiro', x, z, 0, s.inteiro(0, 3), { vazio: s.chance(0.6) }) : v < 0.8 ? canteiros(q, x, z) : q.por('caixa_dagua', x, z, 0, 0, { caida: s.chance(0.4) })) grandes++; }
  vestirQuintal(q, secos, { densidade: 1.1 }); const { est } = o; for (const [x, z] of secos) for (let l = 0; l < 4; l++) { const i = q.i(x + DX[l], z + DZ[l]); if (i >= 0 && est[i] === PASSO && Math.abs(q.alt(x, z) - q.alt(x + DX[l], z + DZ[l])) < 0.5 && dado(x >> 3, (z >> 3) + l, 611) < 0.42 && !q.reservado(x, z)) { q.planta.parede(x, z, 0, l, dado(x >> 3, z >> 3, 612) < 0.5 ? 'cerca' : 'mureta', 'bloco'); (o.cercas ??= []).push({ x, z, l }); } }
}
function canteiros(q, x, z) { let n = 0; for (let b = 0; b < 3; b += 2) for (let a = 0; a < 4; a++) if (q.por('horta_canteiro', x + a, z + b, 0, 0, { estado: 'morta' })) n++; if (n) q.por('espantalho', x + 1, z + 1); return n; }
/** Postes, fiação, carro largado na subida, moto caída, ônibus atravessado na entrada. */
function naRua(o, rua) {
  const { q, P, s } = o; let ultimo = -99, ant = null; const naqui = (x, z) => q.dono(Math.floor(x), Math.floor(z)); let andado = 0;
  for (const r of P.ruas) for (let i = 1; i < r.pontos.length; i++) {
    const a = r.pontos[i - 1], b = r.pontos[i], ang = Math.atan2(b.x - a.x, b.z - a.z), nx = Math.cos(ang), nz = -Math.sin(ang); andado += Math.hypot(b.x - a.x, b.z - a.z); if (!naqui(b.x, b.z)) continue; const lado = i % 14 < 7 ? 1 : -1;
    if (i % 2) for (let t = 0.1; t < 0.75; t += 0.12) { const x = Math.floor(a.x + (b.x - a.x) * t), z = Math.floor(a.z + (b.z - a.z) * t), j = q.i(x, z); if (j >= 0 && q.planta.camada(0).piso[j] === PISO.asfalto_velho && dado(x, z, 7341) > 0.12) q.pintar(x, z, 'faixa_amarela'); } // eixo tracejado, gasto
    if (andado - ultimo > 21) for (const d of [3.4, 3.9, -3.4, -3.9]) { const x = Math.floor(b.x + nx * d * lado), z = Math.floor(b.z + nz * d * lado); if (q.por('poste', x, z, 0, 0)) { ultimo = andado; if (s.chance(0.35)) q.por('transformador', x, z + 1, 0, 0, {}, { sobre: true }); if (ant) q.ponto('fio', x + 0.5, z + 0.5, 0, { x2: ant[0] + 0.5, z2: ant[1] + 0.5, rua: true }); ant = [x, z]; if (s.chance(0.2)) q.por('fio_eletrico', x, z + 1, 0, 0, { caido: true }, { sobre: true }); break; } }
    if (s.chance(0.2)) { const modelo = s.porPeso({ hatch: 6, sedan: 3, picape: 3, van: 2, perua: 2, moto: 7, bicicleta: 3 }); const d = s.um([-1.9, 1.9]); q.veiculo(modelo, b.x + nx * d, b.z + nz * d, ang + (s.chance(0.3) ? s.entre(-0.5, 0.5) : 0) + (d > 0 ? Math.PI : 0), s.porPeso({ abandonado: 5, batido: 3, depenado: 3, queimado: 1 }), { cor: s.um(['#d9d6cd', '#8c8f92', '#2e3134', '#7a2620', '#2d4a66', '#b98a2f']) }); }
    if (s.chance(0.14)) q.por(s.um(['buraco_asfalto', 'rachadura', 'marca_pneu', 'mancha_oleo', 'poca_sangue', 'tampa_bueiro']), Math.floor(b.x), Math.floor(b.z), 0, s.inteiro(0, 3), {}, { sobre: true }); if (s.chance(0.1)) q.por('bandeirola', Math.floor(b.x), Math.floor(b.z), 0, Math.abs(Math.sin(ang)) > 0.7 ? 1 : 0, { rasgada: true }, { sobre: true });
  }
  if (rua.length > 60) for (let n = 0; n < 5; n++) { const [x, z] = s.um(rua); q.encostar(s.um(['barraca_feira', 'orelhao', 'placa_rua', 'carrinho_feira', 'cacamba_lixo']), x, z); }
  for (const nome of ['Escadão do Largo', 'Escadaria Dona Zica']) void nome;
}
/** Tábua por cima do valão para quem mora do outro lado. */
function pontesDaGrota(o) { const { q, s } = o; for (let z = q.z0 + 4; z < q.z0 + TAM; z += 11) { const e = Math.floor(eixoDaGrota(z)); if (naGrota(e, z) > 1.3 || !q.dono(e, z)) continue; const a = q.alt(e - 3, z), b = q.alt(e + 3, z); if (!(Math.abs(a - b) < 0.5)) continue; for (let x = e - 2; x <= e + 2; x++) if (!q.dentroDeCasa(x, z)) q.planta.piso(x, z, 0, a, 'tabua_ponte'); if (s.chance(0.6)) q.por('capim', e + 3, z + 1); } }
function vestirMata(o, cel) {
  const { q, s } = o; for (const [x, z] of cel) {
    const g = naGrota(x, z); if (g < 3) { if (s.chance(0.12)) q.por(s.porPeso({ lixo_solto: 5, garrafas_vazias: 4, pneu_solto: 3, sapato_perdido: 1, taboa: 3, corpo_animal: 0.6, corpo: 0.25, sofa: 0.4, geladeira: 0.3 }), x, z, 0, s.inteiro(0, 3)); continue; }
    if (deslizou(x, z)) { if (s.chance(0.2)) q.por(s.porPeso({ entulho: 9, vergalhoes: 3, roupa_espalhada: 3, tronco: 1.4, cadeira_plastico: 1, sapato_perdido: 2, geladeira: 0.5, colchao: 0.8, caixa_dagua: 0.5, cruz_madeira: 1.4, vela_acesa: 0.8, corpo: 0.5, pedra_pequena: 4, lixo_solto: 3 }), x, z, 0, s.inteiro(0, 3)); continue; }
    const m = onda(x / 14, z / 14, 77), v = s.n(); if (v < 0.075 * (0.35 + m)) q.por(s.porPeso({ arvore_copa: 9, bananeira: 4, bambu: 2, ipe: 0.6, coqueiro: 2.4, arvore_seca: 1, mangueira: 1 }), x, z); else if (v < 0.17) q.por(s.porPeso({ samambaia: 6, arbusto: 6, capim: 7, pedra_pequena: 2, folhas_secas: 3, tronco: 0.5, pedra_grande: 0.5, cupinzeiro: 0.3, lixo_solto: 0.6 }), x, z, 0, s.inteiro(0, 3)); else if (v > 0.9988) q.ponto('bicho', x + 0.5, z + 0.5, 0, { especie: s.porPeso({ mico: 5, jararaca: 3, urubu: 2, sapo: 2, tatu: 1, aranha: 2 }) });
  }
}
// ---- largos -----------------------------------------------------------------------------------------------------
const riscar = (q, x0, z0, x1, z1, piso = 'faixa_branca') => { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) q.pintar(x, z, piso); };
function largos(o) {
  const { q, s } = o; for (const l of LARGOS) { if (l.x1 <= q.x0 || l.z1 <= q.z0 || l.x0 >= q.x0 + TAM || l.z0 >= q.z0 + TAM) continue; LARGO_FAZ[l.tipo || 'entrada']?.(q, l, s, o); }
}
const LARGO_FAZ = {
  /** A quadra virou abrigo na primeira semana. Colchões em fila, nome no papelão, e o fundo que ninguém limpou. */
  quadra(q, l, s) {
    riscar(q, l.x0 + 1, l.z0 + 1, l.x1 - 1, l.z0 + 2); riscar(q, l.x0 + 1, l.z1 - 2, l.x1 - 1, l.z1 - 1); riscar(q, l.x0 + 1, l.z0 + 1, l.x0 + 2, l.z1 - 1); riscar(q, l.x1 - 2, l.z0 + 1, l.x1 - 1, l.z1 - 1); riscar(q, (l.x0 + l.x1) >> 1, l.z0 + 1, ((l.x0 + l.x1) >> 1) + 1, l.z1 - 1); const cz = ((l.z0 + l.z1) >> 1) - 2; q.por('trave', l.x0 + 1, cz, 0, 0); q.por('trave', l.x1 - 2, cz, 0, 2);
    for (let x = l.x0 + 4; x < l.x1 - 3; x += 3) for (let z = l.z0 + 3; z < l.z1 - 3; z += 4) { if (Math.abs(z - cz - 1) < 2 && s.chance(0.5)) continue; const v = s.n(); if (v < 0.42) q.por('colchao', x, z, 0, 0, { sangue: s.chance(0.35) ? 0.8 : 0 }); else if (v < 0.56) q.por('papelao', x, z); else if (v < 0.68) corpo(q, x, z); else if (v < 0.76) q.por('corpo_coberto', x, z); if (s.chance(0.35)) q.por(s.um(['mala_aberta', 'roupa_espalhada', 'sapato_perdido', 'boneca_pano', 'garrafas_vazias', 'mochila_largada']), x + 1, z + 1, 0, s.inteiro(0, 3), {}, { sobre: true }); }
    for (let x = l.x0; x < l.x1; x++) if (dado(x >> 2, l.z0, 9) < 0.6) q.planta.parede(x, l.z0, 0, 0, 'grade'); q.ponto('descoberta', l.x0 + 15, l.z0 + 9, 0, { nome: 'Quadra da Alvorada', textoId: 'alvorada.quadra' }); q.ponto('horda', l.x0 + 15, l.z0 + 9, 0, { quantos: s.inteiro(5, 9) });
  },
  /** Campo do Alto: metade é campo, metade é cemitério. */
  campo(q, l, s) {
    for (let z = l.z0; z < l.z1; z++) for (let x = l.x0; x < l.x1; x++) { const n = onda(x / 7, z / 7, 31); q.pintar(x, z, n > 0.62 ? 'grama_seca' : n > 0.55 ? 'mato_alto' : 'terra'); } const cz = ((l.z0 + l.z1) >> 1) - 2; q.por('trave', l.x0 + 1, cz); q.por('trave', l.x1 - 2, cz, 0, 2); riscar(q, l.x0 + 1, l.z0 + 1, l.x0 + 30, l.z0 + 2);
    let n = 0; for (let x = l.x0 + 26; x < l.x1 - 4; x += 3) for (let z = l.z0 + 3; z < l.z1 - 4; z += 4) { if (Math.abs(z - cz) < 3 && x > l.x1 - 8) continue; if (q.por('cova', x, z, 0, 0, { nome: n++, aberta: x > l.x1 - 14 && s.chance(0.35) })) { if (s.chance(0.82)) q.por('cruz_madeira', x, z - 1, 0, 0, { nome: n }, { sobre: true }); if (s.chance(0.14)) q.por('vela_acesa', x + 1, z, 0, 0, { ligado: false }, { sobre: true }); if (s.chance(0.1)) q.por('boneca_pano', x, z + 1, 0, 0, {}, { sobre: true }); } }
    q.espalhar(l.x1 - 8, cz + 8, 0, 4, [['caixao', 1], ['corpo_ensacado', 4], ['carrinho_mao', 1], ['tambor', 1]]); q.item('pa', l.x1 - 9, cz + 6); q.bilhete(l.x0 + 25, cz + 2, 0, 'alvorada.lista_do_campo'); q.ponto('descoberta', l.x0 + 30, cz, 0, { nome: 'Campo do Alto', textoId: 'alvorada.campo' }); for (let i = 0; i < 3; i++) q.ponto('bicho', l.x1 - 6 - i, cz + 9, 0, { especie: 'urubu' });
  },
  cruzeiro(q, l, s) { const x = l.x0 + 22, z = l.z0 + 5; q.por('cruz_madeira', x, z, 0, 0, { grande: true }, { sobre: true }); for (let i = 0; i < 14; i++) q.por('vela_acesa', x + s.inteiro(-3, 3), z + s.inteiro(-1, 3), 0, 0, { ligado: s.chance(0.2) }, { sobre: true }); q.por('imagem_santo', x + 1, z); q.por('sirene', l.x1 - 3, l.z0 + 2, 0, 0, { estado: 'armada' }); q.espalhar(x, z + 5, 0, 6, [['banco_praca', 3], ['planta_vaso', 3], ['roupa_espalhada', 2], ['corpo_coberto', 2], ['sapato_perdido', 3]]); q.ponto('descoberta', x, z + 2, 0, { nome: 'Largo do Cruzeiro', textoId: 'alvorada.cruzeiro' }); q.ponto('luz', x + 0.5, z + 1, 0, { cor: '#ffb060', forca: 0.7 }); },
  pracinha(q, l, s) { const x = l.x0, z = l.z0; q.por('escorregador', x + 2, z + 2); q.por('balanco', x + 7, z + 2, 0, 0, { sangue: 0.7 }); q.por('gangorra', x + 12, z + 3, 0, 1); q.por('mesa_concreto', x + 3, z + 9); q.por('mesa_concreto', x + 12, z + 9); q.por('mangueira', x + 8, z + 8); q.por('triciclo', x + 8, z + 5); poca(q, x + 8, z + 4); poca(q, x + 9, z + 4); q.espalhar(x + 9, z + 7, 0, 6, [['banco_praca', 3], ['folhas_secas', 8], ['boneca_pano', 1], ['garrafas_vazias', 3], ['lixeira', 1], ['sapato_perdido', 2]]); q.ponto('descoberta', x + 9, z + 6, 0, { nome: 'Pracinha do Pinguinho', textoId: 'alvorada.pracinha' }); void s; },
  mirante(q, l, s) { for (let x = l.x0; x < l.x1; x++) if (q.alt(x, l.z1) < q.alt(x, l.z1 - 1) - 1) q.planta.parede(x, l.z1 - 1, 0, 2, 'guarda_corpo', 'concreto'); q.por('banco_praca', l.x0 + 3, l.z1 - 3, 0, 2); q.por('banco_praca', l.x0 + 8, l.z1 - 3, 0, 2); q.por('lencol_socorro', l.x0 + 5, l.z0 + 5, 0, 0, { textoId: 'alvorada.mirante_lencol' }); q.espalhar(l.x0 + 7, l.z0 + 7, 0, 5, [['garrafas_vazias', 3], ['cinzas', 2], ['cadeira_praia', 2], ['corpo', 1], ['lixo_solto', 3]]); q.ponto('descoberta', l.x0 + 7, l.z0 + 9, 0, { nome: 'Mirante da Pedra', textoId: 'alvorada.mirante' }); void s; },
  /** Pátio da escola: amarelinha, mastro sem bandeira e a fila que virou cordão de isolamento. */
  patio(q, l, s) { for (let n = 0; n < 8; n++) if (n % 3 !== 2) q.pintar(l.x0 + 4 + n, l.z0 + 5, 'faixa_branca'); else { q.pintar(l.x0 + 4 + n, l.z0 + 4, 'faixa_branca'); q.pintar(l.x0 + 4 + n, l.z0 + 6, 'faixa_branca'); } q.por('mastro_bandeira', l.x0 + 2, l.z0 + 2); for (let n = 0; n < 7; n++) q.por('carteira_escolar', l.x0 + 3 + n * 2, l.z1 - 2, 0, s.inteiro(0, 3), { virada: s.chance(0.5) }); q.espalhar(l.x0 + 10, l.z0 + 8, 0, 5, [['mochila_largada', 4], ['corpo_ensacado', 3], ['cone', 3], ['placa_aviso', 1], ['roupa_espalhada', 2], ['boneca_pano', 1]]); },
  entrada(q, l, s) { q.por('placa_onibus', l.x0 + 2, l.z1 - 2, 0, 2); q.por('orelhao', l.x0 + 6, l.z1 - 2); q.espalhar(l.x0 + 8, l.z0 + 8, 0, 6, [['barraca_feira', 2], ['cone', 4], ['barreira_concreto', 2], ['placa_aviso', 1], ['caixote', 4], ['lixo_solto', 6], ['poca_sangue', 4], ['corpo', 2]]); q.espalhar(l.x1 - 7, l.z0 + 7, 0, 6, [['barraca_campanha', 1], ['corpo_ensacado', 5], ['maca', 1], ['holofote', 1], ['cacamba_lixo', 1], ['mala_aberta', 3]]); q.veiculo('onibus', l.x1 - 8, l.z1 - 4, Math.PI / 2 + 0.12, 'batido', { linha: '014 Alvorada', cor: '#c9962a' }); q.ponto('horda', l.x0 + 18, l.z0 + 8, 0, { quantos: s.inteiro(6, 11) }); q.ponto('descoberta', l.x0 + 18, l.z0 + 10, 0, { nome: 'Largo da Entrada', textoId: 'alvorada.largo' }); },
};
// ---- cena própria de cada construção ----------------------------------------------------------------------------
function cenaDoMarco(o, c) {
  const { q, s } = o, m = c.marco; const n = DX[c.lado], w = DZ[c.lado], fx = c.fx + c.tx * (c.frente >> 1) + n, fz = c.fz + c.tz * (c.frente >> 1) + w; const teto = Object.entries(celulasDoTeto(o, c, o.casas.indexOf(c)))[0]; const frente = (lista, r = 3) => q.espalhar(fx + n, fz + w, 0, r, lista);
  if (m.npc) m.npc.forEach((papel, i) => q.ponto('npc', c.x0 + 2 + i, c.z0 + (c.d >> 1), 0, { papel, lugar: m.nome, grupo: 'associacao_alvorada' })); for (const f of (CENA_DO_MARCO[m.cena] || (() => {})).call(null, { o, q, s, c, fx, fz, frente, teto }) || []) void f;
  for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1], [3, 0], [-3, 0], [0, 3], [0, -3]]) { const placa = q.dentroDeCasa(c.px + a, c.pz + b) ? -1 : q.encosto(c.px + a, c.pz + b); if (placa >= 0 && q.cartaz(c.px + a, c.pz + b, 0, placa, m.historia + '_placa', { nome: m.nome })) break; }
}
const CENA_DO_MARCO = {
  barricada({ q, s, c, fx, fz, frente }) { for (const p of q.portas) if (p.k === 0 && p.x >= c.x0 && p.x < c.x0 + c.w && p.z >= c.z0 && p.z < c.z0 + c.d && p.lado === c.lado) { marcarCasa(q, p, 'arrombada'); break; } frente([['barricada_tabuas', 3], ['sacos_areia', 2], ['vidro_quebrado', 3], ['corpo', 2], ['poca_sangue', 4], ['carrinho_mercado', 1]]); q.bilhete(fx, fz, 0, 'cena.barricada_bilhete'); void s; },
  motos({ q, fx, fz, frente }) { for (let i = -2; i <= 2; i++) q.veiculo('moto', fx + i * 1.6, fz + 1, i * 0.2, i % 2 ? 'depenado' : 'abandonado'); frente([['pneus', 2], ['mancha_oleo', 3], ['caixote', 1]]); }, arrombada({ q, c, frente }) { for (const p of q.portas) if (p.k === 0 && p.x >= c.x0 && p.x < c.x0 + c.w && p.z >= c.z0 && p.z < c.z0 + c.d && p.lado === c.lado) { marcarCasa(q, p, 'arrombada'); break; } frente([['vidro_quebrado', 3], ['caixa_papelao', 3], ['lixo_solto', 4], ['corpo', 1], ['cadeira_rodas', 1]]); },
  mesa_posta({ frente }) { frente([['mesa_plastico', 2], ['cadeira_plastico', 5], ['garrafas_vazias', 2], ['poca_sangue', 1]]); },
  assembleia({ q, fx, fz, frente }) { frente([['cadeira_plastico', 9], ['mesa', 1], ['tambor', 2], ['bandeirola', 1], ['sacos_areia', 3], ['vela_acesa', 3]], 4); q.bilhete(fx, fz, 0, 'alvorada.ata_da_assembleia'); q.ponto('encontro', fx + 0.5, fz + 0.5, 0, { grupo: 'associacao_alvorada' }); },
  triagem({ q, s, fx, fz, frente }) { frente([['maca', 3], ['soro', 3], ['corpo_ensacado', 7], ['cadeira_rodas', 2], ['cone', 3], ['placa_aviso', 2], ['poca_sangue', 5], ['lixo_solto', 4]], 6); q.veiculo('ambulancia', fx + 5, fz + 2, Math.PI / 2, 'batido'); q.bilhete(fx, fz + 1, 0, 'alvorada.ficha_do_posto'); q.ponto('horda', fx, fz, 0, { quantos: s.inteiro(3, 6) }); },
  velorio({ q, s, fx, fz, frente }) { frente([['corpo_coberto', 3], ['vela_acesa', 12], ['cadeira_plastico', 4], ['imagem_santo', 1], ['planta_vaso', 2]], 3); q.bilhete(fx, fz, 0, 'cena.velorio'); q.ponto('luz', fx + 0.5, fz + 0.5, 0, { cor: '#ffb060', forca: 0.6 }); void s; }, velas({ frente }) { frente([['vela_acesa', 9], ['planta_vaso', 3], ['imagem_santo', 1], ['corpo_coberto', 1]]); },
  mutirao({ q, fx, fz, frente }) { frente([['entulho', 3], ['sacos_areia', 3], ['carrinho_mao', 2], ['vergalhoes', 2], ['escada_mao', 1], ['tambor', 1]], 4); q.item('colher_pedreiro', fx, fz); q.bilhete(fx + 1, fz, 0, 'cena.mutirao'); }, abrigo({ q, frente, fx, fz }) { frente([['colchao', 3], ['mochila_largada', 4], ['carteira_escolar', 5], ['corpo', 2], ['poca_sangue', 4], ['mala_aberta', 2]], 5); q.bilhete(fx, fz, 0, 'alvorada.quadro_da_escola'); },
  brinquedo({ q, frente, fx, fz }) { frente([['triciclo', 2], ['boneca_pano', 3], ['sapato_perdido', 4], ['mochila_largada', 2], ['poca_sangue', 2]], 4); q.bilhete(fx, fz, 0, 'alvorada.caderno_da_creche'); }, partida({ frente }) { frente([['mesa_plastico', 2], ['cadeira_plastico', 6], ['garrafas_vazias', 4], ['corpo', 1], ['poca_sangue', 2]], 4); },
  radio({ q, teto, frente, fx, fz }) { frente([['fio_eletrico', 2], ['caixote', 2]]); q.bilhete(fx, fz, 0, 'alvorada.roteiro_da_radio'); if (teto) for (const [x, z] of teto[1]) if (q.por('antena', x, z, +teto[0], 0, { grande: true })) break; q.ponto('radio', fx, fz, 0, { nome: 'Rádio Comunitária Alvorada' }); }, fantasias({ frente }) { frente([['roupa_espalhada', 6], ['tambor', 3], ['mastro_bandeira', 0], ['caixote', 2], ['bandeirola', 1]], 4); },
  porta_x({ q, c }) { for (const p of q.portas) if (p.k === 0 && p.x >= c.x0 && p.x < c.x0 + c.w && p.z >= c.z0 && p.z < c.z0 + c.d && p.lado === c.lado) { marcarCasa(q, p, 'x'); break; } }, sirene({ q, fx, fz }) { for (let r = 0; r < 5; r++) if (q.por('sirene', fx + r - 2, fz)) break; q.bilhete(fx, fz, 0, 'alvorada.manual_da_sirene'); },
  /** Quem juntou água de chuva para o beco inteiro. */
  caixas({ q, s, teto, frente }) { if (teto) { const cel = s.embaralhar(teto[1]); let n = 0; for (const [x, z] of cel) if (n < 5 && q.por('caixa_dagua', x, z, +teto[0], 0, { cheia: +s.entre(0.3, 0.95).toFixed(2) })) n++; } frente([['tambor', 4], ['balde_goteira', 6], ['calha', 1]], 3); },
  horta({ q, s, teto }) { if (!teto) return; for (const [x, z] of teto[1]) if ((x + z) % 3 && s.chance(0.55)) q.por('horta_canteiro', x, z, +teto[0], 0, { estado: s.um(['morta', 'viva', 'morta']), planta: s.um(['couve', 'tomate', 'mandioca']) }); q.ponto('bicho', teto[1][0][0] + 0.5, teto[1][0][1] + 0.5, +teto[0], { especie: 'galinha' }); }, socorro({ q, teto }) { if (teto) lajeDeSocorro(q, teto[1], +teto[0]); },
  sucata({ q, frente }) { frente([['pneus', 4], ['cacamba_lixo', 2], ['geladeira', 1], ['freezer', 1], ['caixa_papelao', 6], ['garrafas_vazias', 5], ['maquina_lavar', 1], ['carrinho_feira', 2]], 5); void q; }, gondola({ q, s, fx, fz, frente }) { frente([['gaiola_teleferico', 1], ['vidro_quebrado', 3], ['corpo', 2], ['poca_sangue', 3], ['placa_aviso', 1]], 5); q.ponto('cabo', fx, fz, 0, { de: [4275, 1379], para: [4345, 1031] }); void s; },
};
void OPOSTO; void DE_FRENTE; void PISO;
