// O que passa por cima e por baixo do centro da Garoa: o Viaduto dos Alfaiates, com casa e barraca morando embaixo, e o metrô, que liga o espigão, o vale e o pátio de trens sem pegar garoa.
import { O, onda, dado, chaveNome } from './obra.js';
import { TAM } from '../../tabelas.js';
import { Sorteio, mistura } from '../../../core/sementes.js';
import { VIADUTO, VALE } from '../garoa_traco.js';
import { salasDaEstacao } from './garoa_estacao.js';
const V = VIADUTO, REG = 'garoa_centro', FOLGA = 2.95, BRANCO = 'azulejo_branco';
const toca = (o, x0, z0, x1, z1) => x1 > o.x0 && z1 > o.z0 && x0 < o.x0 + TAM && z0 < o.z0 + TAM;
/** Faixa do vão que fica livre de prédio: o tabuleiro e uma rua de serviço de cada lado. */
export const VAO = { z0: V.z0 - 8, z1: V.z1 + 8 };
/** Escadão do vale para o tabuleiro: sobe para oeste, encostado na borda sul. */
const ESCADAO = { x: 4340, z: V.z1, n: 15 };
/** Casas debaixo do tabuleiro: [x, z, w, d, lado da porta, nome, móveis]. */
const CASAS = [
  [4298, 5818, 8, 5, 0, 'Casa da Dona Iolanda', [['cama_casal', 1, 2], ['fogao', 6, 3], ['geladeira', 5, 3], ['mesa', 4, 1], ['guarda_roupa', 1, 0], ['oratorio', 7, 2]]], [4308, 5818, 7, 5, 0, 'Oficina do Sapateiro', [['bancada', 1, 3], ['cadeira', 2, 2], ['prateleira_ferramenta', 5, 3], ['caixote', 5, 1], ['sapato_perdido', 3, 1]]], [4317, 5818, 8, 5, 0, 'Pensão do Vão', [['beliche', 1, 0], ['beliche', 1, 3], ['beliche', 6, 3], ['colchao', 6, 0], ['mochila_largada', 4, 3]]],
  [4298, 5825, 7, 5, 2, 'Bar Boca do Vão', [['balcao', 2, 1], ['balcao', 3, 1], ['geladeira_bebida', 1, 0], ['prateleira_mercado', 3, 0], ['mesa_plastico', 5, 3], ['cadeira_plastico', 5, 2]]], [4307, 5825, 8, 5, 2, 'Casa dos Dois Irmãos', [['cama_solteiro', 1, 0], ['cama_solteiro', 3, 0], ['fogareiro', 6, 0], ['televisao', 6, 2], ['roupa_espalhada', 4, 3]]],
  [4364, 5818, 8, 5, 0, 'Brechó do Viaduto', [['guarda_roupa', 1, 3], ['guarda_roupa', 4, 3], ['roupa_espalhada', 3, 1], ['roupa_espalhada', 5, 2], ['caixa_papelao', 6, 3]]], [4374, 5818, 7, 5, 0, 'Barbearia do Vão', [['cadeira', 2, 2], ['cadeira', 4, 2], ['balcao', 2, 4], ['balcao', 3, 4], ['lixeira', 5, 4]]],
  [4366, 5825, 9, 5, 2, 'Creche da Tia Bené', [['colchao', 1, 0], ['colchao', 3, 0], ['colchao', 5, 0], ['mesa', 6, 2], ['boneca_pano', 4, 3], ['triciclo', 7, 0]]], [4377, 5825, 7, 5, 2, 'Casa do Vigia', [['cama_solteiro', 1, 0], ['radio', 3, 0], ['mesa', 4, 0], ['fogareiro', 5, 3]]],
];
const TIPO = { 'Oficina do Sapateiro': 'loja', 'Bar Boca do Vão': 'bar', 'Brechó do Viaduto': 'loja', 'Barbearia do Vão': 'loja' }, PILAR = [4276, 4296, 4315, 4331, 4343, 4361, 4373, 4385, 4395, 4406, 4427];
/** Antes dos lotes: o tabuleiro, o aterro das pontas, os pilares, o escadão e as casas de baixo. */
export function viaduto(B) {
  const { o, planta: p, x0, z0 } = B; if (!toca(o, V.x0, VAO.z0, V.x1, VAO.z1)) return; const a = Math.max(V.x0, x0), b = Math.min(V.x1, x0 + TAM);
  // rua de serviço dos dois lados e o chão do vão: paralelepípedo, com terra onde ninguém varre
  for (let z = VAO.z0; z < VAO.z1; z++) for (let x = a; x < b; x++) { const i = o.i(x, z); if (i < 0 || o.ocup[i] === O.PISTA || o.ocup[i] === O.CALCADA) continue; const n = onda(x / 7, z / 7, 95); o.chao(x, z, z >= V.z0 && z < V.z1 ? (n > 0.66 ? 'terra' : 'cimento') : n > 0.76 ? 'cimento' : 'paralelepipedo'); o.marcar(x, z, O.CALCADA); }
  const pr = p.predio({ tipo: 'passagem', nome: chaveNome('Viaduto dos Alfaiates'), x0: a, z0: V.z0, x1: b, z1: V.z1, base: VALE.x > b ? 70 : 69, pisos: 1, cobertura: 'nenhuma', acab: 'concreto', estado: 'saqueada', renda: 1, regiao: REG, frente: 2, vista: [V.x0, V.z0, V.x1, V.z1] }), c = o.s.comodos.length; o.s.comodos.push({ i: c, id: `c${o.sx}_${o.sz}_${c}`, predio: pr.i, tipo: 'corredor', k: 0, x0: a, z0: V.z0, x1: b, z1: V.z1, area: (b - a) * (V.z1 - V.z0) });
  const ponta0 = o.h(V.x0 - 1, V.z0 + 8), ponta1 = o.h(V.x1, V.z0 + 8); const nivel = (x) => { const u = x + 0.5 - V.x0, v = V.x1 - x - 0.5; return u < 12 && ponta0 === ponta0 ? ponta0 + (V.h - ponta0) * (u / 12) : v < 12 && ponta1 === ponta1 ? ponta1 + (V.h - ponta1) * (v / 12) : V.h; };
  for (let z = V.z0; z < V.z1; z++) for (let x = a; x < b; x++) {
    const i = o.i(x, z), e = Math.min(z - V.z0, V.z1 - 1 - z), h = nivel(x) + (e < 2 ? 0.12 : 0), m = Math.abs(z + 0.5 - (V.z0 + V.z1) / 2) < 0.6, piso = e < 2 ? 'pedra_portuguesa' : m && x % 9 < 4 ? 'faixa_amarela' : onda(x / 8, z / 8, 96) > 0.72 ? 'asfalto_velho' : 'asfalto', porta = z === V.z1 - 1 && x <= ESCADAO.x - ESCADAO.n && x > ESCADAO.x - ESCADAO.n - 3;
    if (h - o.c0.altura[i] < FOLGA && o.ocup[i] !== O.PISTA) { o.chao(x, z, piso, h); o.marcar(x, z, e < 2 ? O.CALCADA : O.PISTA); if (e === 0) p.parede(x, z, 0, z === V.z0 ? 0 : 2, 'guarda_corpo', 'concreto'); continue; }
    p.piso(x, z, 1, h, piso); o.c0.comodo[i] = c; if (e === 0 && !porta) p.parede(x, z, 1, z === V.z0 ? 0 : 2, 'guarda_corpo', 'concreto');
  }
  // escadão: cada célula sobe um degrau; o último patamar encosta no tabuleiro
  if (p.dentro(ESCADAO.x, ESCADAO.z)) { const { x, z, n } = ESCADAO, pe = o.h(x + 1, z); for (let q = 0; q < n + 2; q++) for (let w = 0; w < 2; w++) { const X = x - q, Z = z + w, h = Math.min(V.h + 0.12, pe + ((V.h + 0.12 - pe) / n) * (q + 1)); o.chao(X, Z, q >= n ? 'cimento' : 'degrau_cimento', h); o.marcar(X, Z, O.LOTE); if (w) p.parede(X, Z, 0, 2, 'guarda_corpo', 'concreto'); else if (q < n) p.parede(X, Z, 0, 0, 'guarda_corpo', 'concreto'); if (q === n + 1) p.parede(X, Z, 0, 3, 'guarda_corpo', 'concreto'); } }
  for (const [x, z, w, d, lado, nome, moveis] of CASAS) casa(o, p, x, z, w, d, lado, nome, moveis);
  for (const x of PILAR) for (const z of [V.z0 + 1, V.z1 - 2]) { if (!p.dentro(x, z) || CASAS.some(([a0, b0, w, d]) => x >= a0 && x < a0 + w && z >= b0 && z < b0 + d)) continue; const g = o.h(x, z), v = Math.round((V.h - 0.35 - g - 3) * 2); if (v < 0 || v > 14 || o.o(x, z) === O.PISTA) continue; o.chao(x, z, 'cimento', V.h - 0.35 - 3 - v / 2); p.objeto('pilar_viaduto', x, z, 0, 0, { variante: v }); o.marcar(x, z, O.OBJETO); }
  if (p.dentro(4330, 5836)) { B.nomear('Viaduto dos Alfaiates', 'garoa.viaduto', { x0: 4329, x1: 4330, z0: 5838, z1: 5839, lado: 2 }); p.ponto('horda', 4300, 5824, 1, { tam: 9 }); } B.depois(() => gente(B, a, b));
  /* CENA: a barreira em cima do viaduto, com vigia dos dois lados: de um deles as cadeiras ficaram viradas */
  for (const [q, u, v, r, ex] of [['barricada_tabuas', 0, 2, 1], ['barricada_tabuas', 0, 5, 1], ['barricada_tabuas', 0, 10, 1], ['tambor_fogo', -3, 5, 0], ['cadeira_plastico', -4, 3, 1], ['cadeira_plastico', -5, 7, 0], ['corpo', 3, 6, 1, { sangue: 0.8, estado: 'gasto' }], ['mochila_largada', 4, 8, 0], ['cadeira_plastico', 4, 3, 2], ['garrafas_vazias', -4, 9, 0], ['sacos_areia', 1, 7, 1]]) { const x = 4392 + u, z = V.z0 + v, m = o.moveis?.[q]; if (!m) continue; const [w, d] = r % 2 ? [m.tam[1], m.tam[0]] : m.tam; if (p.dentro(x, z) && p.dentro(x + w - 1, z + d - 1) && p.livre(x, z, w, d, 1)) p.objeto(q, x, z, 1, r, ex); }
}
/** Cômodo de tijolo encostado no vão: piso reto, porta para a rua de serviço, sem telhado, porque o teto é o viaduto. */
function casa(o, p, x, z, w, d, lado, nome, moveis) {
  if (!p.dentro(x, z) || !p.dentro(x + w - 1, z + d - 1)) return; let h = 0; for (let v = 0; v < d; v++) for (let u = 0; u < w; u++) h = Math.max(h, o.h(x + u, z + v)); const base = h + 0.05, acab = ['tijolo', 'reboco_cru', 'bloco', 'azul_velho', 'amarelo_velho'][(dado(x, z, 97) * 5) | 0], tipo = TIPO[nome] || 'quarto';
  const pr = p.predio({ tipo: TIPO[nome] ? 'loja' : 'barraco', nome: chaveNome(nome), x0: x, z0: z, x1: x + w, z1: z + d, base, pisos: 1, cobertura: 'nenhuma', acab, estado: 'abandonada', renda: 0, regiao: REG, frente: lado }); for (let v = 0; v < d; v++) for (let u = 0; u < w; u++) o.c0.altura[o.i(x + u, z + v)] = base; p.sala(pr, x, z, w, d, 0, { tipo, piso: 'cimento_queimado' }); p.contorno(x, z, w, d, 0, 'parede', acab);
  const m = w >> 1, zf = lado === 0 ? z : z + d - 1; p.porta(x + m, zf, 0, lado, TIPO[nome] ? 'porta_enrolar' : 'porta_madeira', { aberta: dado(x, z, 98) < 0.6 }); for (const u of [1, w - 2]) if (Math.abs(u - m) > 1) p.janela(x + u, zf, 0, lado, 'janela_madeira', { quebrada: true }); for (const [t, a, b, r = 0] of moveis) if (o.moveis[t] && p.livre(x + a, z + b, ...o.moveis[t].tam, 0)) p.objeto(t, x + a, z + b, 0, r); o.marcarArea(x, z, w, d, O.LOTE);
}
/** Barraca, sofá e fogareiro entre os pilares: aquele chão nunca molha. */
function gente(B, a, b) {
  const { q, o, s } = B; for (let n = 0; n < 46; n++) { const x = s.inteiro(Math.max(a, 4295), Math.min(b, 4412) - 3), z = s.inteiro(V.z0, V.z1 - 2); if (x < a || Math.abs(x - VALE.x) < 7 || o.c0.altura[o.i(x, z)] > V.h - 3) continue; q.por(s.porPeso({ barraca_campanha: 2, colchao: 5, sofa: 2.4, varal: 2, papelao: 6, caixote: 5, carrinho_mercado: 3, tambor_fogo: 1, garrafas_vazias: 4, roupa_espalhada: 5, cinzas: 2, saco_lixo: 5, corpo: 1.4, cadeira_plastico: 3, panela_fogo: 1, triciclo: 0.6, tapume: 3 }), x, z, 0, s.inteiro(0, 3)); }
  for (let n = 0; n < 30; n++) { const x = s.inteiro(a, b - 1), z = s.inteiro(V.z0 + 1, V.z1 - 2); if (o.planta.altura(x, z, 1) === o.planta.altura(x, z, 1)) q.por(s.porPeso({ corpo: 3, mala_aberta: 3, mochila_largada: 3, lixo_solto: 6, sapato_perdido: 4, poca_sangue: 5, cone: 2, vidro_quebrado: 5, barreira_concreto: 1.4, mato_rachadura: 5, jornal_velho: 3 }), x, z, 1, s.inteiro(0, 3)); }
  if (o.planta.dentro(4320, 5824)) { q.bilhete(4334, 5822, 0, 'garoa.bilhete_viaduto'); q.ponto('nascer', 4336, 5824, 0); q.ponto('luz', 4326, 5824, 0, { cor: '#ffb060', forca: 0.7 }); }
}

// ---- metrô ----------------------------------------------------------------------------------------------------------
/** Eixo do túnel: [x, z, altura do trilho]. Do espigão até a rampa que sai no pátio de trens. */
export const LINHA = [[4128, 5760, 75.6], [4185, 5760, 75.4], [4300, 5760, 64.9], [4338, 5760, 64.9], [4508, 5760, 66.8], [4508, 6056, 72]];
/** Estações: piso de embarque dos dois lados do trilho, com escada para a calçada na ponta. */
export const ESTACOES = [{ nome: 'Estação Alto do Espigão', id: 'espigao', x0: 4142, x1: 4185, y: 75.4 }, { nome: 'Estação Vale', id: 'vale', x0: 4300, x1: 4338, y: 64.9 }];
const MEIA = 3.5, CAIS = 9, ALTO_CAIS = 0.72, ESC = [[5751, 5753], [5767, 5769]];
function pisoDoMetro(x, z) {
  const cx = x + 0.5, cz = z + 0.5; for (const e of ESTACOES) if (x >= e.x0 && x < e.x1 && Math.abs(cz - 5760) < CAIS) { const d = Math.abs(cz - 5760); return d < MEIA ? { h: e.y, d, emX: true, u: x, est: e } : { h: e.y + ALTO_CAIS, d, emX: true, u: x, est: e, cais: true }; }
  for (let n = 1; n < LINHA.length; n++) { const [ax, az, ah] = LINHA[n - 1], [bx, bz, bh] = LINHA[n], emX = az === bz, u = emX ? cx : cz, i = emX ? ax : az, f = emX ? bx : bz, d = Math.abs(emX ? cz - az : cx - ax), canto = n === LINHA.length - 1; if (d > MEIA || u < i - (canto ? MEIA : 0) || u > f + (n === LINHA.length - 2 ? MEIA : 0)) continue; const t = Math.max(0, Math.min(1, (u - i) / (f - i))); return { h: ah + (bh - ah) * t, d, emX, u: emX ? x : z }; }
  return null;
}
/** Abre o túnel por baixo do que já existe, as escadas nas calçadas e a rampa do pátio. Depois de todas as regiões. */
export function metro(obra, base) {
  if (!toca(obra, 4120, 5745, 4516, 6062)) return; const { planta: p, c0 } = obra, s = new Sorteio(mistura(base, 'metro_garoa')), cel = []; let pr = null, com = null, ci = 0; const rampa = [];
  for (let z = obra.z0; z < obra.z0 + TAM; z++) for (let x = obra.x0; x < obra.x0 + TAM; x++) {
    const g = pisoDoMetro(x, z); if (!g) continue; const i = obra.i(x, z), alto = c0.altura[i], fundo = obra.s.camadas[-1]; if (fundo && fundo.altura[i] === fundo.altura[i]) continue;
    if (alto < g.h + 2.8) { if (obra.ocup[i] !== O.LOTE) { obra.tirar(x, z, 1, 1); c0.altura[i] = g.h; c0.piso[i] = 0; obra.chao(x, z, Math.abs(g.d - 2) < 0.6 ? 'trilho' : 'brita', g.h); obra.ocup[i] = O.PATIO; rampa.push([x, z, g]); } continue; }
    if (!pr) { pr = p.predio({ tipo: 'passagem', nome: chaveNome('Metrô da Garoa'), x0: x, z0: z, x1: x + 1, z1: z + 1, base: g.h + 3, pisos: 0, subsolos: 1, cobertura: 'nenhuma', acab: 'concreto', estado: 'mofada', renda: 0, regiao: REG }); ci = obra.s.comodos.length; com = { i: ci, id: `c${obra.sx}_${obra.sz}_${ci}`, predio: pr.i, tipo: 'tunel', k: -1, x0: x, z0: z, x1: x + 1, z1: z + 1, area: 0 }; obra.s.comodos.push(com); }
    for (const q of [pr, com]) { q.x0 = Math.min(q.x0, x); q.z0 = Math.min(q.z0, z); q.x1 = Math.max(q.x1, x + 1); q.z1 = Math.max(q.z1, z + 1); } com.area++; pr.base = Math.min(pr.base, g.h + 3); const n = onda(x / 5, z / 5, obra.semente + 74), molha = !g.cais && g.h < 65.4 && n > 0.45;
    p.piso(x, z, -1, g.h, g.cais ? (g.d < MEIA + 1 ? 'faixa_amarela' : n > 0.74 ? 'cimento_queimado' : 'azulejo_piso') : molha ? 'agua_rasa' : Math.abs(g.d - 2) < 0.6 ? 'trilho' : 'brita', ci); cel.push([x, z, g, molha]);
    for (let l = 0; l < 4; l++) { const a = x + [0, 1, 0, -1][l], b = z + [-1, 0, 1, 0][l]; if (pisoDoMetro(a, b)) continue; if (g.cais && l === 1 && x === g.est.x1 - 1 && ESC.some(([q, w]) => z >= q && z < w)) continue; p.parede(x, z, -1, l, 'parede', g.est ? BRANCO : 'concreto'); }
  }
  for (const e of ESTACOES) for (const [za, zb] of ESC) descida(obra, e, za, zb);
  const portas = new Set(), soleira = (x, z) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (portas.has(`${x + a},${z + b}`)) return true; return false; }; for (const e of ESTACOES) for (const c of salasDaEstacao(obra, e, e.y + ALTO_CAIS, [5760 - CAIS, 5759 + CAIS], base)) portas.add(c);
  for (const [x, z, g] of rampa) for (let l = 0; l < 4; l++) { const a = x + [0, 1, 0, -1][l], b = z + [-1, 0, 1, 0][l]; if (pisoDoMetro(a, b)) continue; const h = obra.h(a, b); if (h > g.h + 0.7) p.parede(a, b, 0, (l + 2) % 4, 'guarda_corpo', 'concreto'); }
  const poe = (t, x, z, r, ex) => { if (!obra.moveis[t]) return null; const [w, d] = r % 2 ? [obra.moveis[t].tam[1], obra.moveis[t].tam[0]] : obra.moveis[t].tam; return p.dentro(x, z) && p.dentro(x + w - 1, z + d - 1) && p.livre(x, z, w, d, -1) ? p.objeto(t, x, z, -1, r, ex) : null; };
  for (const [x, r] of [[4302, 1], [4315, 1], [4146, 1], [4400, 1], [4413, 1]]) poe('trilho_vagao', x, 5757, r, { estado: 'abandonado' }); poe('trilho_vagao', 4509, 5880, 0, { estado: 'queimado' }); poe('trilho_vagao', 4505, 5930, 0, { estado: 'abandonado' }); for (let z = 5757; z < 5764; z++) { poe('entulho', 4129, z, 0); poe(z % 2 ? 'barreira_concreto' : 'entulho', 4131, z, 0); }
  /* CENA: o último trem: as malas em fila na faixa amarela, cada uma guardando o lugar do dono */
  for (let n = 0; n < 9; n++) { poe(n % 3 === 1 ? 'mochila_largada' : 'mala_aberta', 4152 + n * 2, 5755, n % 4); if (n % 4 === 2) poe('corpo', 4152 + n * 2, 5753, 1, { sangue: 0.4, estado: 'gasto' }); }
  let k = 0; for (const [x, z, g, molha] of cel) {
    const v = s.n(); if (g.cais) { if (soleira(x, z)) continue; const borda = g.d > CAIS - 1.6; if (borda && g.u % 6 === 2) poe(['banco_praca', 'lixeira', 'orelhao', 'banco_praca', 'armario_aco'][(g.u / 6 | 0) % 5], x, z, z < 5760 ? 0 : 2); else if (g.d > 6 && g.d < 7 && g.u % 8 === 4) poe('pilar_concreto', x, z, 0); else if (v < 0.075) poe(s.porPeso({ mala_aberta: 3, mochila_largada: 3, jornal_velho: 6, lixo_solto: 6, sapato_perdido: 3, corpo: 2, poca_sangue: 4, colchao: 3, papelao: 4, garrafas_vazias: 4, vela_acesa: 1, cadeira_rodas: 0.4, tambor_fogo: 0.5, roupa_espalhada: 3 }), x, z, s.inteiro(0, 3)); continue; }
    if (g.d < 0.6 && g.u % 9 === 0 && !g.est) poe('luz_fria', x, z, g.emX ? 1 : 0); if (!molha && g.d < 0.6 && v < 0.05) poe(s.porPeso({ pedra_pequena: 5, entulho: 3, garrafas_vazias: 2, corpo: 1.6, poca_sangue: 2, marca_arrasto: 2, sapato_perdido: 2, mochila_largada: 1, ossada: 0.6 }), x, z, s.inteiro(0, 3)); else if (g.d > 2.8 && !molha && v < 0.04) poe(s.porPeso({ mofo: 6, cano_parede: 1, lixo_solto: 3, caixote: 1 }), x, z, 0);
    if (g.d < 0.6 && g.u % 67 === 40) { p.ponto('ninho', x, z, -1, { tam: s.inteiro(3, 7), umido: true }); if (!molha) poe('ninho_sereno', x, z, 0); } if (g.d < 0.6 && g.u % 101 === 50 && !molha) poe('bilhete', x, z, 0, { textoId: `garoa.bilhete_metro_${(k++ % 3) + 1}` });
  }
  if (p.dentro(4508, 6040)) { p.ponto('lugar', 4508, 6040, 0, { id: 'boca_patio', nome: chaveNome('Rampa do Pátio') }); p.ponto('descoberta', 4508, 6040, 0, { nome: 'Rampa do Pátio', textoId: 'garoa.boca_patio' }); }
}
/** Escada da calçada para o cais: o corte é aberto em cima, com parapeito, e a última célula encosta no piso de baixo. */
function descida(obra, e, za, zb) {
  const { planta: p } = obra, x0 = e.x1, y = e.y + ALTO_CAIS; if (!p.dentro(x0, za)) return; let n = 5; while (n < 12 && (obra.h(x0 + n, za) - y) / n > 0.62) n++; const topo = obra.h(x0 + n, za);
  for (let q = 0; q < n; q++) for (let z = za; z < zb; z++) { const x = x0 + q, i = obra.i(x, z); if (i < 0) continue; obra.tirar(x, z, 1, 1); obra.chao(x, z, 'degrau_cimento', y + ((topo - y) / n) * q); obra.marcar(x, z, O.LOTE); if (z === za) p.parede(x, z - 1, 0, 2, 'guarda_corpo', 'concreto'); if (z === zb - 1) p.parede(x, z + 1, 0, 0, 'guarda_corpo', 'concreto'); if (!q) { p.parede(x0 - 1, z, -1, 1, 'nada'); p.parede(x0 - 1, z, 0, 1, 'guarda_corpo', 'concreto'); } }
  obra.largar('placa_rua', x0 + n + 1, za === 5751 ? za - 1 : zb, 0, { textoId: `garoa.placa_${e.id}` }); if (za > 5760) { p.ponto('lugar', x0 + n, za, 0, { id: `metro_${e.id}`, nome: chaveNome(e.nome) }); p.ponto('descoberta', x0 + n, za, 0, { nome: e.nome, textoId: `garoa.metro_${e.id}` }); }
}
