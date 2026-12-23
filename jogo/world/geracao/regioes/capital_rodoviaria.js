// Rodoviária do Eixo, no cruzamento dos dois eixos. Três níveis: o Eixo do Cerrado passa enterrado (Buraco do Eixo), o saguão dos ônibus fica entre as duas pistas do Eixo Monumental,
// e a plataforma de cima cobre tudo e emenda os eixinhos norte e sul. Um vão aberto no meio deixa ver a pista de baixo lá de cima. Escadas rolantes paradas ligam os andares.
import { O, TAU, LIVRE_OU_PATIO, onda, dado, chaveNome } from './obra.js';
import { TAM } from '../../tabelas.js';
import { CRUZ_X, NIVEL, ALTO, EIXO_Z } from '../capital_traco.js';
import { cada, chao, fixo, varios, nomear } from './planalto.js';
const REG = 'esplanada', FUNDO = NIVEL - 5.1; // a mesma cota em que o túnel chega dos dois lados: carro passa sem degrau
/** Plataforma de cima, vão no meio dela, buraco no chão do saguão. Tudo [x0, z0, x1, z1]. */
export const PLATAFORMA = [1936, 5988, 2032, 6172], VAO = [1976, 6060, 1992, 6100], BURACO = [1978, 6066, 1990, 6094];
/** Lances de escada rolante: x do canto, z do primeiro degrau, sentido. Sete degraus de 65 cm e a chegada. */
const LANCES = []; for (const x of [1964, 2001]) LANCES.push({ x, z: 6076, dz: -1 }, { x, z: 6084, dz: 1 });
/** Escada de concreto do saguão até a calçada do Buraco do Eixo, uma de cada lado. */
const DESCIDAS = [{ x: 1971, dx: -1, z: 6100 }, { x: 1996, dx: 1, z: 6056 }];
const em = ([x0, z0, x1, z1], x, z) => x >= x0 && z >= z0 && x < x1 && z < z1;
const lance = (x, z) => LANCES.find((l) => x >= l.x && x < l.x + 3 && (l.dz < 0 ? z <= l.z && z > l.z - 7 : z >= l.z && z < l.z + 7)); // entre os dois lances fica um patamar aberto
const poco = (x, z) => LANCES.some((l) => x >= l.x && x < l.x + 3 && z > 6069 && z < 6091);
const semLaje = (x, z) => em(VAO, x, z) || poco(x, z);
const LOJAS = [ // [x, z, w, d, lado do balcão, tipo de cômodo, nome, móveis]
  [1938, 6055, 12, 7, 1, 'bar', 'Pastelaria Ponto Final', [['fogao', 1, 0], ['fogao', 2, 0], ['panela_fogo', 3, 0], ['pia_cozinha', 4, 0], ['freezer', 7, 0], ['geladeira_bebida', 9, 0], ['balcao', 9, 3, 1], ['balcao', 9, 4, 1], ['caixa_registradora', 9, 5, 1], ['caixote', 1, 5], ['corpo', 4, 3]]],
  [1938, 6063, 12, 6, 1, 'escritorio', 'Guichês da Rodoviária', [['balcao', 8, 1, 1], ['balcao', 8, 2, 1], ['computador', 8, 3, 1], ['cadeira', 6, 2, 1], ['arquivo', 1, 0], ['arquivo', 2, 0], ['armario_aco', 4, 0], ['jornal_velho', 5, 3], ['jornal_velho', 10, 4]]],
  [1938, 6092, 12, 6, 1, 'deposito', 'Guarda-Volumes', [['armario_aco', 1, 0], ['armario_aco', 2, 0], ['armario_aco', 3, 0], ['armario_aco', 4, 0], ['armario_aco', 5, 0], ['prateleira_galpao', 1, 4], ['mala_aberta', 5, 3], ['mochila_largada', 7, 2], ['mala_aberta', 8, 4]]],
  [1938, 6099, 12, 6, 1, 'banheiro', 'Banheiro da Rodoviária', [['vaso_sanitario', 1, 0], ['vaso_sanitario', 3, 0], ['vaso_sanitario', 5, 0], ['pia_banheiro', 1, 5], ['pia_banheiro', 3, 5], ['mofo', 6, 2], ['corpo', 7, 3]]],
  [2018, 6055, 12, 7, 3, 'loja', 'Lanchonete do Embarque', [['balcao', 2, 2, 1], ['balcao', 2, 3, 1], ['geladeira_bebida', 5, 0], ['geladeira_bebida', 7, 0], ['prateleira_mercado', 9, 1], ['caixa_registradora', 2, 4, 1], ['lixeira', 10, 5]]],
  [2018, 6063, 12, 6, 3, 'farmacia', 'Drogaria do Eixo', [['prateleira_farmacia', 4, 0], ['prateleira_farmacia', 6, 0], ['prateleira_farmacia', 8, 0], ['balcao', 3, 3, 1], ['vidro_quebrado', 1, 2], ['vidro_quebrado', 5, 4]]],
  [2018, 6092, 12, 6, 3, 'loja', 'Bazar Saída Leste', [['prateleira_mercado', 3, 0], ['prateleira_mercado', 6, 0], ['balcao', 2, 3, 1], ['roupa_espalhada', 6, 3], ['caixa_papelao', 9, 4]]],
  [2018, 6099, 12, 6, 3, 'delegacia', 'Posto Policial da Rodoviária', [['escrivaninha', 4, 1], ['cadeira', 4, 3], ['armario_aco', 9, 0], ['armario_aco', 10, 0], ['radio', 6, 0], ['arquivo', 7, 0]]],
];
const naLoja = (x, z) => LOJAS.some(([a, b, w, d]) => x >= a && z >= b && x < a + w && z < b + d), naDescida = (x, z) => DESCIDAS.some((q) => z >= q.z && z < q.z + 3 && (q.dx < 0 ? x <= q.x && x > q.x - 10 : x >= q.x && x < q.x + 10));

/** A rodoviária é um prédio só: quem está debaixo da laje enxerga o saguão inteiro. Cada setor registra a sua parte; `vista` guarda o retângulo todo. */
function predioDaqui(obra) {
  const p = obra.planta, [x0, z0, x1, z1] = PLATAFORMA, a = Math.max(z0, obra.z0), b = Math.min(z1, obra.z0 + TAM); if (!p.dentro(x0, a)) return null; const pr = p.predio({ tipo: 'estacao_trem', nome: chaveNome('Rodoviária do Eixo'), x0, z0: a, x1, z1: b, base: NIVEL + 0.15, pisos: 1, cobertura: 'nenhuma', acab: 'concreto', estado: 'saqueada', renda: 2, regiao: REG, frente: 2, vista: [x0, z0, x1, z1] });
  const c = obra.s.comodos.length; obra.s.comodos.push({ i: c, id: `c${obra.sx}_${obra.sz}_${c}`, predio: pr.i, tipo: 'estacao', k: 0, x0, z0: a, x1, z1: b, area: (x1 - x0) * (b - a) }); return { pr, c };
}
export function rodoviaria(obra) { const aqui = predioDaqui(obra); saguao(obra, aqui); plataforma(obra, aqui); if (obra.planta.dentro(CRUZ_X, 5960)) alto(obra, 5944, 5988); if (obra.planta.dentro(CRUZ_X, 6190)) alto(obra, 6172, 6216); }

function saguao(obra, aqui) {
  const p = obra.planta, H = NIVEL; if (!p.dentro(CRUZ_X, EIXO_Z)) return;
  cada(obra, 1922, 6033, 2046, 6127, (x, z, i) => {
    const baia = z < 6052 || z >= 6108, u = (x - 1938) % 11; if (em(BURACO, x, z)) { p.furo(x, z, -1); chao(obra, i, Math.abs(x - 1984) < 1 ? 'grama_seca' : onda(x / 6, z / 6, 36) > 0.7 ? 'asfalto_velho' : 'asfalto', FUNDO, O.PISTA); return; }
    if (baia) { const faixa = x >= 1938 && x < 2032 && u === 0 && (z < 6049 ? z > 6037 : z > 6111 && z < 6123); chao(obra, i, faixa ? 'faixa_amarela' : onda(x / 7, z / 7, 37) > 0.62 ? 'asfalto' : 'asfalto_velho', H); return; }
    const borda = z === 6052 || z === 6107; chao(obra, i, borda ? 'faixa_amarela' : x < 1936 || x >= 2032 ? 'pedra_portuguesa' : (x + z) % 9 === 0 || onda(x / 5, z / 5, 38) > 0.78 ? 'cimento' : 'ceramica_vermelha', H + 0.15);
  }, false);
  // o que o gerador do túnel deixou no trecho aberto agora está a céu aberto, na camada 0
  for (const l of [obra.s.objetos, obra.s.pontos]) for (const o of l) if (o.k === -1 && em(BURACO, o.x, o.z)) o.k = 0;
  cerca(obra, BURACO, 0);
  // escadas rolantes: a célula do térreo sobe em degraus de 65 cm até encontrar a laje
  for (const l of LANCES) { for (let n = 0; n < 7; n++) for (let a = 0; a < 3; a++) { const x = l.x + a, z = l.z + l.dz * n, i = obra.i(x, z); if (i < 0) continue; chao(obra, i, 'metal', H + 0.15 + ((ALTO - H - 0.15) / 8) * (n + 1), O.LOTE); if (a === 0) p.parede(x, z, 0, 3, 'mureta', 'concreto'); if (a === 2) p.parede(x, z, 0, 1, 'mureta', 'concreto'); } p.objeto('escada_rolante', l.x + 1, l.z + l.dz * 3, 0, l.dz > 0 ? 0 : 2, {}); }
  for (const q of DESCIDAS) for (let n = 0; n < 9; n++) for (let a = 0; a < 3; a++) { const x = q.x + q.dx * n, z = q.z + a, i = obra.i(x, z); if (i < 0) continue; chao(obra, i, 'degrau_cimento', FUNDO + 0.12 + ((H + 0.15 - FUNDO - 0.12) / 9) * n, O.LOTE); if (n) { if (a === 0) p.parede(x, z - 1, 0, 2, 'guarda_corpo', 'concreto'); if (a === 2) p.parede(x, z + 1, 0, 0, 'guarda_corpo', 'concreto'); } else { p.parede(q.dx < 0 ? 1972 : 1995, z, -1, q.dx < 0 ? 3 : 1, 'nada'); p.parede(q.dx < 0 ? 1972 : 1995, z, 0, q.dx < 0 ? 3 : 1, 'guarda_corpo', 'concreto'); } }
  for (const [x, z, w, d, lado, tipo, nome, moveis] of LOJAS) boxe(obra, x, z, w, d, lado, tipo, nome, moveis, H + 0.15, 0, aqui.pr);
  // pilares que seguram a laje
  for (const x of [1937, 1952, 1961, 1973, 1994, 2006, 2016, 2030]) for (const z of [6034, 6053, 6070, 6089, 6106, 6125]) { if (naLoja(x, z) || lance(x, z) || poco(x, z) || em(BURACO, x, z) || naDescida(x, z)) continue; fixo(obra, 'pilar_rodoviaria', x, z); }
  // baias: um ônibus aqui e outro ali, a maioria não saiu
  for (const [z, ang, n0] of [[6043.5, 0, 0], [6117.5, TAU / 2, 20]]) for (let q = 0; q < 8; q++) { const x = 1943.5 + q * 11, d = dado(q, n0, 64); if (d < 0.62) obra.carro('onibus', x, z, ang + (dado(q, n0, 65) < 0.2 ? 0.12 : 0), d < 0.08 ? 'queimado' : d < 0.2 ? 'depenado' : d < 0.3 ? 'batido' : 'abandonado'); varios(obra, [['placa_onibus', Math.floor(x) - 3, z < 6080 ? 6050 : 6109]]); }
  for (let q = 0; q < 8; q++) varios(obra, [['banco_praca', 1941 + q * 11, 6053, 2], ['banco_praca', 1941 + q * 11, 6105, 0], [q % 2 ? 'lixeira_dupla' : 'lixeira', 1945 + q * 11, 6053], [q % 3 ? 'orelhao' : 'lixeira', 1945 + q * 11, 6106]]);
  const cair = ['mala_aberta', 'mochila_largada', 'corpo', 'roupa_espalhada', 'sapato_perdido', 'saco_lixo', 'poca_sangue', 'jornal_velho', 'corpo', 'papelao', 'garrafas_vazias', 'cadeira_rodas', 'colchao', 'boneca_pano']; for (let n = 0; n < 130; n++) varios(obra, [[cair[(dado(n, 1, 66) * cair.length) | 0], 1938 + ((dado(n, 2, 66) * 92) | 0), 6037 + ((dado(n, 3, 66) * 88) | 0), n % 4]]);
  // fila que virou barricada, na frente da lanchonete
  for (let q = 0; q < 12; q++) varios(obra, [[['sacos_areia', 'mesa', 'barricada_tabuas', 'sofa', 'sacos_areia', 'freezer'][q % 6], 2008, 6052 + q, 1]]); varios(obra, [['fogueira', 2012, 6058, 0, { ligado: false }], ['colchao', 2010, 6061], ['bilhete', 2011, 6064, 0, { textoId: 'mundo.bilhete.rodoviaria' }], ['placa_aviso', 1984, 6054, 0, { textoId: 'mundo.placa.rodoviaria' }], ['placa_aviso', 1984, 6104, 2, { textoId: 'mundo.placa.rodoviaria' }], ['carrinho_pipoca', 1955, 6082], ['triciclo', 1957, 6090]]);
  p.ponto('horda', 1955, 6080, 0, { tam: 14 }); p.ponto('horda', 2012, 6086, 0, { tam: 14 }); p.ponto('horda', 1960, 6044, 0, { tam: 8 }); p.ponto('horda', 2000, 6118, 0, { tam: 8 }); p.ponto('ninho', 1984, 6080, 0, { tam: 4, umido: true }); p.ponto('descoberta', 2011, 6064, 0, { cena: 'barricada' }); nomear(obra, 1984, 6102, 'rodoviaria', 'Rodoviária do Eixo');
}
/** Guarda-corpo em volta de um buraco, nas células de fora. */
function cerca(obra, [x0, z0, x1, z1], k, abre = () => false) { const p = obra.planta, um = (x, z, l) => { if (!abre(x, z) && p.dentro(x, z)) p.parede(x, z, k, l, 'guarda_corpo', 'concreto'); }; for (let x = x0; x < x1; x++) { um(x, z0 - 1, 2); um(x, z1, 0); } for (let z = z0; z < z1; z++) { um(x0 - 1, z, 1); um(x1, z, 3); } }
/** Loja de box: três paredes, balcão aberto e porta de enrolar. O teto é a laje da plataforma. */
function boxe(obra, x, z, w, d, lado, tipo, nome, moveis, h, k = 0, dono = null, fora = 'azulejo_branco') {
  const p = obra.planta; if (!p.dentro(x, z) || !p.dentro(x + w - 1, z + d - 1)) return; const base = h - k * 3, pr = dono || p.predio({ tipo: 'loja', nome: chaveNome(nome), x0: x, z0: z, x1: x + w, z1: z + d, base, pisos: 1 + k, cobertura: k ? 'laje' : 'nenhuma', acab: fora, estado: 'saqueada', renda: 2, regiao: REG, frente: lado });
  if (!k) obra.tirar(x, z, w, d); p.sala(pr, x, z, w, d, k, { tipo, piso: tipo === 'banheiro' || tipo === 'bar' ? 'azulejo_piso' : 'ceramica_clara' }); p.contorno(x, z, w, d, k, 'parede', fora); if (k) for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) p.piso(x + a, z + b, k + 1, h + 3, 'laje', 0);
  const fx = lado === 1 ? x + w - 1 : lado === 3 ? x : 0, fz = lado === 0 ? z : lado === 2 ? z + d - 1 : 0, n = lado % 2 ? d : w, m = n >> 1; for (let q = 1; q < n - 1; q++) { const a = lado % 2 ? fx : x + q, b = lado % 2 ? z + q : fz; if (q === m) p.porta(a, b, k, lado, 'porta_enrolar', { aberta: true }); else if (tipo !== 'banheiro' && tipo !== 'deposito') p.parede(a, b, k, lado, Math.abs(q - m) === 1 ? 'vao' : 'mureta', fora); }
  for (const [t, a, b, r = 0] of moveis) if (obra.moveis[t] && p.livre(x + a, z + b, ...(r % 2 ? [obra.moveis[t].tam[1], obra.moveis[t].tam[0]] : obra.moveis[t].tam), k)) p.objeto(t, x + a, z + b, k, r); if (!k) obra.marcarArea(x, z, w, d, O.LOTE);
}
/** Laje de cima: as duas pistas dos eixinhos, a praça no meio, o vão e a pastelaria de cima. */
function plataforma(obra, aqui) {
  const p = obra.planta, [x0, z0, x1, z1] = PLATAFORMA, pistas = [1950, 2018];
  cada(obra, x0, z0, x1, z1, (x, z, i) => {
    if (semLaje(x, z)) { if (aqui && !em(BURACO, x, z) && !obra.c0.comodo[i]) obra.c0.comodo[i] = aqui.c; return; } const d = Math.min(...pistas.map((c) => Math.abs(x + 0.5 - c))), via = d < 4.5, cal = !via && d < 6.5, piso = via ? (d < 0.5 && z % 8 < 4 ? 'faixa_amarela' : onda(x / 7, z / 7, 39) > 0.76 ? 'asfalto_velho' : 'asfalto') : cal ? 'calcada' : x < 1944 || x >= 2025 ? 'cimento' : ((x + z) >> 2) % 5 === 0 ? 'cimento' : onda(x / 6, z / 6, 40) > 0.84 ? 'mato_alto' : 'pedra_portuguesa', h = ALTO + (cal ? 0.12 : 0);
    if (h - obra.c0.altura[i] < 1.2 && obra.ocup[i] !== O.PISTA) { chao(obra, i, piso === 'mato_alto' ? 'grama_seca' : piso, h, via ? O.PISTA : O.PATIO); return; } p.piso(x, z, 1, h, piso === 'mato_alto' ? 'terra' : piso); if (aqui && !obra.c0.comodo[i] && !em(BURACO, x, z)) obra.c0.comodo[i] = aqui.c; if (x === x0) p.parede(x, z, 1, 3, 'guarda_corpo', 'concreto'); if (x === x1 - 1) p.parede(x, z, 1, 1, 'guarda_corpo', 'concreto');
  }, true);
  if (!p.dentro(CRUZ_X, EIXO_Z)) return; cerca(obra, VAO, 1); for (const x of [1964, 2001]) cerca(obra, [x, 6070, x + 3, 6091], 1, (a, b) => b === 6069 || b === 6091);
  const por = (t, x, z, r = 0, e = {}) => { if (!obra.moveis[t] || !p.dentro(x, z) || Number.isNaN(p.altura(x, z, 1))) return; const [w, d] = r % 2 ? [obra.moveis[t].tam[1], obra.moveis[t].tam[0]] : obra.moveis[t].tam; if (p.livre(x, z, w, d, 1)) p.objeto(t, x, z, 1, r, e); };
  boxe(obra, 1978, 6042, 12, 7, 2, 'bar', 'Pastelaria do Alto', [['fogao', 1, 0], ['fogao', 2, 0], ['panela_fogo', 3, 0], ['pia_cozinha', 4, 0], ['freezer', 7, 0], ['geladeira_bebida', 9, 0], ['balcao', 2, 5], ['balcao', 9, 5], ['caixote', 10, 3]], ALTO, 1, null, 'amarelo_velho'); boxe(obra, 1979, 6112, 10, 6, 0, 'loja', 'Banca do Buraco', [['prateleira_mercado', 1, 4], ['prateleira_mercado', 4, 4], ['jornal_velho', 3, 2], ['jornal_velho', 6, 2], ['balcao', 7, 1]], ALTO, 1, null, 'azul_velho');
  boxe(obra, 1960, 6112, 9, 6, 0, 'loja', 'Chaveiro Volta Já', [['bancada', 1, 4], ['prateleira_mercado', 5, 4], ['balcao', 6, 1], ['cadeira', 2, 2]], ALTO, 1, null, 'laranja_velho'); boxe(obra, 1998, 6042, 10, 6, 2, 'loja', 'Doces da Plataforma', [['prateleira_mercado', 1, 0], ['prateleira_mercado', 4, 0], ['freezer', 7, 1], ['balcao', 2, 4], ['caixa_papelao', 8, 3]], ALTO, 1, null, 'vinho_velho');
  // camelódromo: corredores de barraca que tomaram a plataforma, com o que sobrou da última correria
  for (const [z0b, linhas] of [[6004, 8], [6124, 11]]) for (let n = 0; n < linhas; n++) for (const [c, x] of [1960, 1966, 1971, 1977, 1988, 1994, 1999, 2005].entries()) { const z = z0b + n * 4, d = dado(x, z, 68); if (d < 0.42) por('barraca_feira', x, z, c % 2 ? 3 : 1, { quebrada: d > 0.17 }); else if (d < 0.6) por('guarda_sol', x, z); else if (d < 0.7) { por('mesa_plastico', x, z); por('cadeira_plastico', x + 1, z, c % 4); } else if (d < 0.76) por('carrinho_feira', x, z, c % 4); else if (d < 0.82) por('caixa_papelao', x, z, c % 4); }
  for (let q = 0; q < 6; q++) { por('banco_praca', 1970, 6040 + q * 16, 1); por('banco_praca', 1998, 6044 + q * 14, 3); por(q % 2 ? 'poste_ornamental' : 'lixeira', 1960, 6036 + q * 17); por(q % 2 ? 'lixeira' : 'poste_ornamental', 2009, 6036 + q * 17); por('barraca_feira', 1964 + (q % 2) * 4, 6034 + ((q / 2) | 0) * 8, 2, { quebrada: q % 3 === 0 }); por('barraca_feira', 1998 + (q % 2) * 5, 6108 + ((q / 2) | 0) * 6, 0, { quebrada: q % 2 === 0 }); por('mesa_plastico', 1974 + q * 3, 6051); por('cadeira_plastico', 1975 + q * 3, 6053, q % 4); }
  const cair = ['corpo', 'jornal_velho', 'garrafas_vazias', 'mala_aberta', 'roupa_espalhada', 'poca_sangue', 'saco_lixo', 'corpo', 'cone', 'lixo_solto', 'papelao', 'mato_rachadura', 'mochila_largada']; for (let n = 0; n < 90; n++) por(cair[(dado(n, 1, 67) * cair.length) | 0], 1938 + ((dado(n, 2, 67) * 92) | 0), 6018 + ((dado(n, 3, 67) * 124) | 0), n % 4, { estado: 'podre' });
  for (let q = 0; q < 10; q++) { por(q % 3 ? 'barreira_concreto' : 'sacos_areia', 1945 + q, 6078, 0); por('sacos_areia', 2013 + q, 6098 + (q % 2), 0); } p.ponto('horda', 1970, 6050, 1, { tam: 8 }); p.ponto('horda', 1998, 6110, 1, { tam: 8 });
}
/** Chegada dos eixinhos no nível de cima, ao norte e ao sul: ponto de ônibus, táxi parado, árvore. */
function alto(obra, z0, z1) {
  const s = obra.sorteio; obra.patio(1958, z0, 52, z1 - z0, 'pedra_portuguesa', { falha: 0.3, outro: 'grama_seca' }); for (let q = 0; q < 6; q++) varios(obra, [['ipe', 1962 + q * 9, z0 + 10], [q % 2 ? 'banco_praca' : 'poste_ornamental', 1966 + q * 8, z0 + 16, q % 4], ['barraca_feira', 1962 + q * 8, z0 + 24, 0, { quebrada: q % 2 === 0 }], ['corpo', 1964 + q * 7, z0 + 30, q % 4]]); varios(obra, [['placa_onibus', 1957, z0 + 8], ['placa_onibus', 2011, z0 + 30], ['trailer_lanche', 1972, z0 + 34], ['orelhao', 1959, z0 + 20], ['orelhao', 1959, z0 + 21]]);
  for (let q = 0; q < 7; q++) obra.carro(q % 3 ? 'sedan' : 'hatch', 1955.6 + (q % 2) * 56.8, z0 + 4 + q * 5.6, 0, s.um(['abandonado', 'depenado', 'batido', 'queimado']), { cor: '#e4e1d8' }); obra.planta.ponto('horda', 1984, z0 + 20, 0, { tam: 9 }); void LIVRE_OU_PATIO; void TAM;
}
