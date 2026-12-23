// O que está escrito nas placas da BR-103. A geração escolhe o número (variante) e o desenho em render/modelos/rodovia.js lê a mesma lista.
// Só acrescentar no fim: a posição na lista é a variante guardada no objeto.
/** Cidades que a placa verde pode citar. A ordem é a mesma de balance/rodovia.cidades. */
export const CIDADES_PLACA = [['porto', 'PORTO'], ['suburbio', 'SUBÚRBIO'], ['garoa', 'GAROA'], ['vila_das_redes', 'VILA DAS REDES'], ['capital', 'CAPITAL'], ['buriti', 'BURITI'], ['guariroba', 'GUARIROBA'], ['sol_da_chapada', 'SOL DA CHAPADA'], ['praia', 'PRAIA']];
const BASE = 4000, PASSO = 200; export const VARIANTES_PLACA = BASE ** 3;
/** Junta até três linhas (cidade e distância em centenas de metros) num número só. -1 quando não há o que dizer. */
export function placaDeDistancia(dados, lista) {
  const l = lista.filter((c) => c.m > 250).slice(0, 3); if (!l.length) return -1; let v = 0; for (let i = l.length - 1; i >= 0; i--) { const q = CIDADES_PLACA.findIndex(([id]) => id === l[i].nome); if (q < 0) continue; v = v * BASE + (q + 1) * PASSO + Math.min(PASSO - 1, Math.max(1, Math.round(l[i].m / 100))); } return v;
}
/** O contrário: [['CAPITAL', '4,2 km'], ...]. Abaixo de um quilômetro a placa diz em metros. */
export function lerPlaca(v) { const r = []; while (v > 0 && r.length < 3) { const q = v % BASE; v = Math.floor(v / BASE); const c = CIDADES_PLACA[Math.floor(q / PASSO) - 1], d = q % PASSO; if (c) r.push([c[1], d < 10 ? `${d * 100} m` : `${d % 10 && d < 100 ? (d / 10).toFixed(1).replace('.', ',') : Math.round(d / 10)} km`]); } return r; }
/** Variante de placa_rodovia por nome. */
export const PLACAS_RODOVIA = Object.fromEntries(['br', 'cem', 'oitenta', 'sessenta', 'curva_d', 'curva_e', 'marcador', 'boi', 'capivara', 'declive', 'retorno', 'posto', 'pedagio', 'balanca', 'tunel', 'pista_simples', 'ponte', 'nao_ultrapasse', 'radar', 'use_o_telefone', 'fim_da_dupla', 'parada', 'policia'].map((n, i) => [n, i]));
/** Placas grandes de um lugar só: linha de cima, linha de baixo e seta (d, e, f = em frente). cor: v verde, a azul, m marrom. */
export const SAIDAS = [
  { a: 'SAÍDA', b: 'GAROA', s: 'd', c: 'v' }, { a: 'SAÍDA', b: 'VILA DAS REDES', s: 'd', c: 'v' }, { a: 'SAÍDA', b: 'SUBÚRBIO', s: 'd', c: 'v' }, { a: 'CAPITAL', b: 'ASA SUL', s: 'd', c: 'v' }, { a: 'RETORNO', b: 'A 300 m', s: 'e', c: 'v' }, { a: 'POSTO', b: 'A 200 m', s: 'd', c: 'a' }, { a: 'PEDÁGIO', b: 'A 500 m', s: 'f', c: 'v' }, { a: 'BALANÇA', b: 'CAMINHÕES', s: 'd', c: 'v' }, { a: 'MIRANTE', b: 'DA DESCIDA', s: 'd', c: 'm' }, { a: 'BR-103 SUL', b: 'CAPITAL', s: 'f', c: 'v' }, { a: 'BR-103 NORTE', b: 'PORTO', s: 'f', c: 'v' }, { a: 'ESTRADA', b: 'DO LAGO SUL', s: 'd', c: 'v' }, { a: 'BR-103', b: 'BOA VIAGEM', s: 'f', c: 'v' }, { a: 'AEROPORTO', b: 'DO PLANALTO', s: 'e', c: 'v' }, { a: 'AEROPORTO', b: 'DO PLANALTO', s: 'd', c: 'v' },
];
export const SAIDA = Object.fromEntries(['garoa', 'redes', 'suburbio', 'capital', 'retorno', 'posto', 'pedagio', 'balanca', 'mirante', 'sul', 'norte', 'lago', 'boa_viagem', 'aeroporto_e', 'aeroporto_d'].map((n, i) => [n, i]));
/** Tabuletas escritas à mão por quem passou ou ficou: compensado, tampa de caixote, lataria. [nome, linha de cima, linha de baixo, fundo, tinta]. */
export const TABULETAS = [
  ['silencio', 'SILÊNCIO', 'ELES DORMEM', '#6d5a41', '#c9c3b0'], ['moto_passa', 'MOTO PASSA', 'PELO MEIO', '#6d5a41', '#c9c3b0'], ['nao_pare', 'NÃO PARE', 'NÃO BUZINE', '#8c8678', '#7d1f18'], ['volte', 'TUDO PARADO', 'VOLTE', '#8c8678', '#7d1f18'],
  ['pedagio_morador', 'PARE', 'AQUI PAGA', '#6d5a41', '#c9a23a'], ['pedagio_morador_volta', 'VÁ COM DEUS', 'E DEVAGAR', '#6d5a41', '#c9c3b0'], ['ponte', 'PONTE CAIU', 'VÁ PELO OUTRO LADO', '#8c8678', '#7d1f18'], ['gas', 'AR RUIM', 'NINGUÉM VOLTOU', '#6d5a41', '#7fae4c'],
  ['pamonha', 'PAMONHA', 'CURAL E MILHO', '#b88a2c', '#3a2416'], ['caldo', 'CALDO DE CANA', 'GELADO', '#4f7a46', '#ded6bd'], ['peixe', 'PEIXE FRESCO', 'DIRETO DO BARCO', '#3f6f86', '#ded6bd'], ['coco', 'COCO GELADO', 'E MEL PURO', '#4f7a46', '#ded6bd'],
  ['borracheiro', 'BORRACHEIRO', '24 HORAS', '#c4bfae', '#8c241b'], ['almoco', 'COMIDA CASEIRA', 'PRATO FEITO', '#a3402c', '#e0d7bd'], ['motel', 'MOTEL', 'BEIRA DO LAGO', '#7a3350', '#e0d0b8'], ['serra', 'SERRA FECHADA', 'BARRO NA PISTA', '#8c8678', '#7d1f18'],
];
export const TABULETA = Object.fromEntries(TABULETAS.map(([n], i) => [n, i]));
/** Pórtico do canteiro: o que lê quem vai no sentido da cena (ida) e quem vem contra (volta). */
export const PORTICOS = [{ ida: ['GAROA', 'CAPITAL'], volta: ['PORTO', 'SERRA'] }, { ida: ['VILA DAS REDES', 'CAPITAL'], volta: ['GAROA', 'SUBÚRBIO'] }, { ida: ['CAPITAL', 'BURITI'], volta: ['VILA DAS REDES', 'GAROA'] }];
