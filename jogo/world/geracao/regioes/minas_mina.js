// A mina de ferro do lado do arraial: cava em caracol, barragem de rejeito, britador, pátio de carga ao lado do trilho; e as galerias velhas de ouro que passam por baixo da vila. Mapa 2.
import { O, TAU, onda, dado, chaveNome, LIVRE_OU_PATIO } from './obra.js';
import { espalhar, historias, sangrar } from '../miudezas.js';
import { TAM, PISO, DX, DZ } from '../../tabelas.js';
import { Sorteio, mistura } from '../../../core/sementes.js';
import { CAVA, BARRAGEM, naLama, naMina, leito } from '../minas_traco.js';
const aqui = (obra, x0, z0, x1, z1) => x1 > obra.x0 && z1 > obra.z0 && x0 < obra.x0 + TAM && z0 < obra.z0 + TAM;
const dentro = (obra, x, z) => obra.planta.dentro(Math.floor(x), Math.floor(z));
export function gerar({ obra, minha, sorteio: s }) {
  const { x0: X, z0: Z, c0, semente: sem } = obra, p = obra.planta;
  // chão ferido: terra vermelha revirada, pedra no barranco, lama na lagoa, capim só no dique
  for (let z = Z; z < Z + TAM; z++) for (let x = X; x < X + TAM; x++) {
    if (!minha(x, z)) continue; const i = obra.i(x, z); if (obra.ocup[i] !== O.LIVRE) continue; const h = c0.altura[i], incl = Math.max(Math.abs(obra.h(x + 1, z) - h), Math.abs(obra.h(x, z + 1) - h)), n = onda(x / 7, z / 7, sem + 91), r = Math.hypot(x - CAVA.x, z - CAVA.z), l = naLama(x, z);
    if (l < 1.02 && z < BARRAGEM.dique - 6) { c0.piso[i] = PISO[l < 0.3 + n * 0.3 ? 'agua_rasa' : 'lama']; if (l < 0.3 + n * 0.3) obra.ocup[i] = O.AGUA; else obra.ocup[i] = O.PATIO; continue; }
    if (z > BARRAGEM.dique - 12 && x > 2326) { c0.piso[i] = PISO[z < BARRAGEM.dique + 1 ? (n > 0.7 ? 'terra' : 'brita') : incl > 0.7 ? 'pedra' : n > 0.45 ? 'grama_seca' : 'terra_vermelha']; continue; }
    if (r < CAVA.fundo - 6 && r < 24 + n * 14) { c0.piso[i] = PISO[r < 12 + n * 12 ? 'agua_rasa' : 'lama']; if (r < 12 + n * 12) obra.ocup[i] = O.AGUA; continue; }
    c0.piso[i] = PISO[incl > 0.8 ? 'pedra' : r < CAVA.r + 8 ? (n > 0.72 ? 'brita' : n < 0.2 ? 'lama' : 'terra_vermelha') : n > 0.66 ? 'terra' : n > 0.36 ? 'terra_vermelha' : 'grama_seca'];
  }
  // pátio: britador, escritório, refeitório, oficina
  for (const [q, pt] of PREDIOS) if (aqui(obra, q.x0, q.z0, q.x0 + 1, q.z0 + 1)) { const b = obra.erguer({ regiao: 'minas_mina', renda: 1, ...q, nome: chaveNome(q.nome) }, { minha, aceita: LIVRE_OU_PATIO, margem: 6, desnivel: 9 }); if (b && pt) p.ponto('descoberta', q.x0 + q.w / 2, q.z0 + q.d + 1, 0, { nome: q.nome, textoId: pt }); }
  if (dentro(obra, 2406, 1308)) for (let n = 0; n < 2; n++) obra.largar('correia_minerio', 2404 + n * 11, 1306, 0);
  // vagões cheios esquecidos no desvio, e o monte de minério ao lado
  for (let n = 0; n < 4; n++) { const x = 2473, z = 1446 + n * 14; if (dentro(obra, x, z) && dentro(obra, x + 2, z + 11)) { obra.tirar(x, z, 3, 12); p.objeto('trilho_vagao', x, z, 0, 0); obra.marcarArea(x, z, 3, 12, O.OBJETO); } }
  for (const [x, z, m, a, e] of CARROS) if (dentro(obra, x, z)) obra.carro(m, x, z, a, e); for (const [t, x, z, r, ex] of SOLTOS) if (dentro(obra, x, z)) obra.largar(t, x, z, r || 0, ex);
  // caminhão e entulho pela rampa da cava
  for (let n = 0; n < 40; n++) { const g = (n / 40) * TAU * 3.4, r = CAVA.r - 6 - (n / 40) * 48, x = CAVA.x + Math.cos(g) * r, z = CAVA.z + Math.sin(g) * r; if (!dentro(obra, x, z)) continue; const v = dado(n, 7, sem); if (v < 0.24) obra.carro(s.um(['caminhao', 'caminhao_carga', 'trator']), x, z, -g, s.um(['abandonado', 'depenado', 'batido'])); else if (v < 0.6) obra.largar(s.um(['pedra_grande', 'pedra_pequena', 'entulho', 'cone', 'tambor', 'pneu_solto', 'placa_aviso']), Math.floor(x), Math.floor(z), s.inteiro(0, 3), { textoId: 'minas.placa_cava' }); else if (v > 0.9 && obra.largar('corpo', Math.floor(x), Math.floor(z), 0, { estado: 'podre' })) sangrar(obra, Math.floor(x), Math.floor(z), s); }
  if (dentro(obra, CAVA.x + 20, CAVA.z + 20)) { p.ponto('descoberta', CAVA.x + 20, CAVA.z + 20, 0, { nome: 'Cava da Serra Funda', textoId: 'minas.cava' }); p.ponto('horda', CAVA.x + 24, CAVA.z + 10, 0, { tam: 7 }); p.ponto('lugar', CAVA.x + 20, CAVA.z + 20, 0, { id: 'cava_mina', nome: chaveNome('Cava da Serra Funda') }); }
  // dique: placa de sirene, régua de nível, tubo por onde a lama escorre
  if (dentro(obra, 2392, 1618)) { obra.largar('sirene', 2380, 1617); obra.largar('placa_aviso', 2394, 1617, 2, { textoId: 'minas.placa_barragem' }); for (let n = 0; n < 5; n++) obra.largar(n % 2 ? 'cone' : 'barreira_concreto', 2352 + n * 16, 1616, 0); p.ponto('descoberta', 2392, 1618, 0, { nome: 'Barragem do Meio', textoId: 'minas.barragem' }); p.ponto('lugar', 2392, 1618, 0, { id: 'barragem_mina', nome: chaveNome('Barragem do Meio') }); }
  for (let n = 0; n < 9; n++) { const x = BARRAGEM.x - 36 + n * 9, z = BARRAGEM.z - 20 + ((n * 7) % 5) * 7; if (dentro(obra, x, z) && naLama(x, z) < 0.95) obra.largar(['tronco', 'arvore_seca', 'tambor', 'corpo_animal', 'cruz_madeira'][n % 5], x, z, n % 4); }
  for (let n = 0; n < 70; n++) { const x = X + s.inteiro(2, 124), z = Z + s.inteiro(2, 124); if (naMina(x, z) < 0.99 && Math.hypot(x - CAVA.x, z - CAVA.z) > CAVA.r) obra.por(s.porPeso({ capim: 8, arvore_seca: 2, cupinzeiro: 1, arbusto: 4, pedra_pequena: 4, pedra_grande: 1.4, tronco: 0.6 }), x, z, s.inteiro(0, 3), undefined, { desnivel: 1.4, minha }); }
  historias(obra, { minha, onde: 'mato', quantas: 1 }); espalhar(obra, { minha, por: 0.05, ruim: 0.5 }); p.ponto('nevoa', X + 64, Z + 64, 0, { forca: 0.65, manha: true });
}
const PREDIOS = [
  [{ nome: 'Britador da Serra Funda', tipo: 'galpao', x0: 2374, z0: 1296, w: 30, d: 22, frente: 2, acab: 'zinco', estado: 'abandonada' }, 'minas.britador'], [{ nome: 'Escritório da Mineração', tipo: 'associacao', x0: 2372, z0: 1332, w: 16, d: 14, frente: 2, acab: 'branco_sujo', estado: 'saqueada', pisos: 2 }, 'minas.escritorio'],
  [{ nome: 'Refeitório da Mina', tipo: 'restaurante', x0: 2398, z0: 1332, w: 16, d: 12, frente: 2, acab: 'bloco', estado: 'mofada' }, null], [{ nome: 'Oficina das Caçambas', tipo: 'galpao', x0: 2374, z0: 1372, w: 26, d: 20, frente: 1, acab: 'bloco', estado: 'saqueada' }, null],
];
const CARROS = [[2240, 1470, 'caminhao', 0.6, 'abandonado'], [2274, 1474, 'caminhao', 2.3, 'depenado'], [2230, 1424, 'trator', 1.4, 'abandonado'], [2282, 1430, 'caminhao_carga', -0.5, 'batido'], [2412, 1356, 'caminhao_carga', 0.1, 'abandonado'], [2422, 1360, 'caminhao', 0.3, 'depenado'], [2410, 1400, 'picape', 1.2, 'abandonado'], [2420, 1380, 'trator', 2.2, 'depenado'], [2396, 1410, 'van', 1.6, 'batido'], [2366, 1612, 'caminhao', 1.57, 'abandonado']];
const SOLTOS = [/* fim da linha: batente e aviso */ ['barreira_concreto', 2474, 1397], ['barreira_concreto', 2477, 1397], ['placa_aviso', 2479, 1399, 2], ['tambor', 2473, 1396], /* a turma da noite deixou o capacete em fila na boca, com uma vela em cada um */ ...[0, 1, 2, 3, 4, 5, 6].flatMap((n) => [['vela_acesa', 2297 - (n % 2), 1441 - n, 0], ['cruz_madeira', 2295, 1441 - n * 2, 1]]), ['mochila_largada', 2296, 1450], ['corpo_coberto', 2293, 1452, 1], ['corpo_coberto', 2293, 1455, 1], ['corpo_coberto', 2293, 1458, 1], ['tambor', 2408, 1322], ['tambor', 2409, 1323], ['pneus', 2404, 1366], ['pneus', 2406, 1368], ['compressor', 2402, 1376], ['cacamba_lixo', 2416, 1346, 1], ['conteiner', 2424, 1322, 1], ['conteiner', 2416, 1398, 0], ['placa_aviso', 2430, 1440, 1, { textoId: 'minas.placa_mina' }], ['cancela', 2438, 1452, 1], ['guarita', 2434, 1434, 0, { variante: 1 }], ['pilha_corpos', 2396, 1352], ['holofote', 2394, 1396], ['holofote', 2370, 1290], ['torre_energia', 2428, 1296]];

// ---- galerias ------------------------------------------------------------------------------------------------------
/** Pontos da rede: [x, z, altura do piso]. Bocas: na cava, no barranco da linha, atrás do chafariz e na pedreira. */
export const NOS = { cava: [2301, 1446, 59.4], poco: [2420, 1446, 57.2], fundo: [2556, 1446, 55.2], sobe: [2626, 1446, 58.6], salao: [2706, 1446, 64], sino: [2752, 1446, 65.6], cruz: [2790, 1446, 67], leste: [2816, 1446, 68], esquina: [2706, 1401, 66.6], linha: [2614, 1401, 70], lavadeiras: [2816, 1548, 77.4], norte: [2790, 1197, 83.6], pedreira: [2748, 1197, 87] };
const TRECHOS = [['cava', 'poco', 1], ['poco', 'fundo', 1], ['fundo', 'sobe', 1], ['sobe', 'salao', 1], ['salao', 'sino'], ['sino', 'cruz'], ['cruz', 'leste'], ['salao', 'esquina'], ['esquina', 'linha'], ['leste', 'lavadeiras'], ['cruz', 'norte'], ['norte', 'pedreira']].map(([a, b, trilho]) => ({ a: NOS[a], b: NOS[b], trilho, emX: NOS[a][1] === NOS[b][1] }));
/** Salões: [x0, z0, x1, z1, altura]. O do meio foi capela de mineiro. */
const SALOES = [[2700, 1441, 2712, 1452, 64], [2550, 1441, 2562, 1452, 55.2], [2785, 1300, 2795, 1312, 76]];
/** Bocas: onde a galeria dá no chão de fora. lado: para onde se sai. */
export const BOCAS = [['cava', 3], ['linha', 3], ['lavadeiras', 2], ['pedreira', 3]].map(([n, lado]) => ({ n, x: NOS[n][0], z: NOS[n][1], h: NOS[n][2], lado }));
const MEIA = 1.5, GAL = { x0: 2290, z0: 1190, x1: 2824, z1: 1556 };
function pisoDaGaleria(x, z) {
  for (const q of SALOES) if (x >= q[0] && z >= q[1] && x < q[2] && z < q[3]) return { h: q[4], salao: true }; const cx = x + 0.5, cz = z + 0.5; let melhor = null, dd = 99;
  for (const t of TRECHOS) { const [ax, az, ah] = t.a, [bx, bz, bh] = t.b, u = t.emX ? cx : cz, a = t.emX ? ax : az, b = t.emX ? bx : bz, v = Math.abs(t.emX ? cz - az - 0.5 : cx - ax - 0.5); const lo = Math.min(a, b), hi = Math.max(a, b); if (v > MEIA || u < lo - (solta(t, lo) ? 0 : MEIA - 0.5) || u > hi + (solta(t, hi) ? 0 : MEIA + 0.5)) continue; if (v < dd) { dd = v; const f = Math.max(0, Math.min(1, (u - a) / (b - a))); melhor = { h: ah + (bh - ah) * f, meio: v < 0.4, trilho: t.trilho, emX: t.emX, u: Math.floor(u) }; } }
  return melhor;
}
/** Ponta que dá para fora: não passa um centímetro da boca. */
const solta = (t, v) => BOCAS.some((b) => (t.emX ? b.z === t.a[1] && b.x === v : b.x === t.a[0] && b.z === v));
/** Fura a camada -1 por baixo do que já existe. Depois de todas as regiões. */
export function galerias(obra, base) {
  if (!aqui(obra, GAL.x0, GAL.z0, GAL.x1, GAL.z1)) return; const { planta: p, c0 } = obra, s = new Sorteio(mistura(base, 'galerias_minas')), cel = []; let pr = null, com = null, ci = 0;
  for (let z = obra.z0; z < obra.z0 + TAM; z++) for (let x = obra.x0; x < obra.x0 + TAM; x++) {
    const g = pisoDaGaleria(x, z); if (!g) continue; const i = obra.i(x, z), alto = c0.altura[i], fundo = obra.s.camadas[-1]; if (fundo && fundo.altura[i] === fundo.altura[i]) continue;
    if (alto < g.h + 2.8) { if (obra.ocup[i] !== O.LOTE && Math.abs(alto - g.h) > 0.3) { obra.tirar(x, z, 1, 1); c0.altura[i] = g.h; c0.piso[i] = PISO.terra; obra.ocup[i] = O.PATIO; } continue; }
    if (!pr) { pr = p.predio({ tipo: 'passagem', nome: chaveNome('Galeria Velha'), x0: x, z0: z, x1: x + 1, z1: z + 1, base: g.h + 3, pisos: 0, subsolos: 1, cobertura: 'nenhuma', acab: 'pedra', estado: 'mofada', renda: 0, regiao: 'minas_vila' }); ci = obra.s.comodos.length; com = { i: ci, id: `c${obra.sx}_${obra.sz}_${ci}`, predio: pr.i, tipo: 'tunel', k: -1, x0: x, z0: z, x1: x + 1, z1: z + 1, area: 0 }; obra.s.comodos.push(com); }
    for (const q of [pr, com]) { q.x0 = Math.min(q.x0, x); q.z0 = Math.min(q.z0, z); q.x1 = Math.max(q.x1, x + 1); q.z1 = Math.max(q.z1, z + 1); } com.area++; pr.base = Math.min(pr.base, g.h + 3);
    const n = onda(x / 5, z / 5, obra.semente + 73), molhada = g.h < 56.4 ? n > 0.3 : n > 0.8; p.piso(x, z, -1, g.h, molhada ? 'agua_rasa' : g.trilho && g.meio ? 'trilho' : n > 0.55 ? 'lama' : g.salao ? 'pedra' : 'terra', ci); cel.push([x, z, g, molhada]);
    for (let l = 0; l < 4; l++) { const a = x + DX[l], b = z + DZ[l]; if (pisoDaGaleria(a, b)) continue; if (BOCAS.some((q) => q.lado === l && Math.abs((l % 2 ? b - q.z : a - q.x)) <= 1 && Math.abs(l % 2 ? a - q.x : b - q.z) <= 1)) continue; p.parede(x, z, -1, l, 'parede', 'pedra'); }
  }
  const poe = (t, x, z, r, ex) => p.objeto(t, x, z, -1, r, ex); let k = 0;
  for (const [x, z, g, molhada] of cel) {
    if (g.salao) { const v = s.n(); if (v < 0.05) poe(s.um(['vela_acesa', 'ossada', 'caixote', 'tambor', 'mochila_largada', 'cinzas', 'imagem_santo', 'corpo']), x, z, s.inteiro(0, 3)); continue; }
    if (g.meio && g.u % 7 === 0) poe('escora_galeria', x, z, g.emX ? 1 : 0, { variante: (g.u / 7) % 2 | 0 }); else if (g.trilho && g.meio && g.u % 53 === 11) poe('vagonete', x, z, g.emX ? 1 : 0);
    else if (!g.meio && !molhada) { const v = s.n(); if (v < 0.055) poe(s.porPeso({ mofo: 7, pedra_pequena: 6, entulho: 3, garrafas_vazias: 2, ossada: 1, lixo_solto: 2, poca_sangue: 2, marca_arrasto: 1, sapato_perdido: 1, caixote: 1 }), x, z, s.inteiro(0, 3)); else if (v > 0.996) poe('corpo', x, z, s.inteiro(0, 3), { estado: 'podre' }); }
    if (g.meio && g.u % 61 === 30) { p.ponto('ninho', x, z, -1, { tam: s.inteiro(3, 6), umido: true }); if (!molhada) poe('ninho_sereno', x, z, 0); } if (g.meio && g.u % 97 === 40 && !molhada) poe('bilhete', x, z, 0, { textoId: `minas.bilhete_galeria_${(k++ % 3) + 1}` });
  }
  for (const b of BOCAS) { const x = b.x + (b.lado === 3 ? -1 : 0), z = b.z + (b.lado === 2 ? 1 : 0); if (!dentro(obra, x, z)) continue; const o = p.objeto('boca_mina', x, z, 0, b.lado === 2 ? 0 : 3); if (o) obra.vistos = Math.max(obra.vistos, obra.s.objetos.length); p.ponto('lugar', x, z, 0, { id: `boca_${b.n}`, nome: chaveNome(NOME_BOCA[b.n]) }); p.ponto('descoberta', x, z, 0, { nome: NOME_BOCA[b.n], textoId: `minas.boca_${b.n}` }); }
}
const NOME_BOCA = { cava: 'Boca da Cava', linha: 'Boca da Linha', lavadeiras: 'Boca das Lavadeiras', pedreira: 'Boca da Pedreira' };
export { leito };
