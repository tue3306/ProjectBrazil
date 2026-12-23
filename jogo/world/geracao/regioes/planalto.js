// Marcos do Planalto que atravessam a divisa dos setores: estádio, catedral, Torre do Eixo, Casa das Leis, espelhos d'água e a ponte de arcos.
// Cada marco recebe o lugar: a capital velha (mapa 1) usa os números daqui, a nova chama de capital_marcos.js.
// Tudo sai de coordenadas do mundo: cada setor desenha só a sua parte e as metades sempre casam.
import { O, TAU, LIVRE_OU_PATIO, onda, dado, chaveNome } from './obra.js';
import { TAM, PISO } from '../../tabelas.js';
import { anel } from '../../anel.js';
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const ESTADIO = { x: 628, z: 1648, n: 48, r: 64 }, CATEDRAL = { x: 880, z: 1940, n: 16, r: 13 }, TORRE = { x: 200.5, z: 1918.5 }, LEIS = { x0: 912, x1: 956, z0: 1888, z1: 1952, alto: 4.5 };
/** O desenho do estádio e da catedral é sempre o mesmo: muda só o centro. */
/** Tabuleiro no sentido leste-oeste. arcos: onde cada vão começa; o par de arcos cobre 120 m. */
const PONTE = { z0: 1918, z1: 1930, x0: 1095, x1: 1886, agua0: 1108, agua1: 1800, sobe: 78, alto: 57.6, arcos: [1212, 1332, 1452, 1572], n: 15, passo: 8 };
export function monumentos(obra) {
  const X = obra.x0, Z = obra.z0, toca = (x0, z0, x1, z1) => x1 > X && x0 < X + TAM && z1 > Z && z0 < Z + TAM; if ((obra.ctx.mapa ?? 2) !== 1) return;
  if (toca(540, 1560, 760, 1736)) estadio(obra); if (toca(858, 1918, 900, 1962)) catedral(obra); if (toca(184, 1900, 217, 1936)) torre(obra); if (toca(264, 1914, 628, 1926)) espelhos(obra); if (toca(890, 1880, 970, 1960)) casaDasLeis(obra); if (toca(PONTE.x0, PONTE.z0 - 8, PONTE.x1, PONTE.z1 + 8)) ponte(obra);
}
/** Passa por cada célula do retângulo que é deste setor. Via já pintada fica de fora. */
export function cada(obra, x0, z0, x1, z1, f, via = false) { for (let z = Math.max(z0, obra.z0); z < Math.min(z1, obra.z0 + TAM); z++) for (let x = Math.max(x0, obra.x0); x < Math.min(x1, obra.x0 + TAM); x++) { const i = (z - obra.z0) * TAM + x - obra.x0, oc = obra.ocup[i]; if (!via && (oc === O.PISTA || oc === O.CALCADA || oc === O.LOTE)) continue; f(x, z, i); } }
export const chao = (obra, i, piso, h, oc = O.PATIO) => { obra.c0.piso[i] = PISO[piso]; if (h !== undefined) obra.c0.altura[i] = h; obra.ocup[i] = oc; };
/** Objeto fixo num ponto do mundo, se for deste setor. */
export const fixo = (obra, tipo, x, z, r = 0, ex = {}, k = 0) => { if (!obra.planta.dentro(x, z)) return null; const o = obra.planta.objeto(tipo, x, z, k, r, ex); if (o && k === 0) { const [w, d] = obra.tam(tipo, r); obra.marcarArea(x, z, w, d, O.OBJETO); } return o; };
export const varios = (obra, l) => { for (const [t, x, z, r, e] of l) if (obra.planta.dentro(x, z) && obra.moveis[t]) obra.largar(t, x, z, r || 0, e); };
export const nomear = (obra, x, z, id, nome) => obra.planta.ponto('lugar', x, z, 0, { id, nome: chaveNome(nome) });

/** Estádio do Planalto: campo no chão, arquibancada em volta, quatro túneis e uma floresta de colunas segurando a cobertura. Virou abrigo, e o abrigo fechou por dentro. */
export function estadio(obra, { x: cx, z: cz, portao = 'leste' } = ESTADIO) {
  const H = obra.terreno.altura(cx, cz), s = obra.sorteio, p = obra.planta, G0 = 34, G1 = 57, FIM = 62, SOBE = 0.42, alto = (r) => H + (r < G0 ? 0 : Math.floor((Math.min(r, G1) - G0) / 2 + 0.5) * 0.78);
  const raio = (x, z) => Math.hypot(x + 0.5 - cx, z + 0.5 - cz), tunel = (x, z) => Math.abs(x + 0.5 - cx) < 3 || Math.abs(z + 0.5 - cz) < 3;
  cada(obra, cx - 80, cz - 80, cx + 80, cz + 80, (x, z, i) => {
    const r = raio(x, z), a = Math.abs(x + 0.5 - cx), b = Math.abs(z + 0.5 - cz); if (r > 80) return; if (r > FIM) { const t = lim((r - 70) / 10, 0, 1); obra.c0.altura[i] = mix(H, obra.c0.altura[i], t); if (r < 72) chao(obra, i, onda(x / 6, z / 6, 31) > 0.72 ? 'grama_seca' : 'cimento'); return; }
    if (r < G0 || tunel(x, z)) { const campo = a < 25 && b < 17, linha = campo && (a >= 24 || b >= 16 || x === cx || (Math.abs(r - 6) < 0.5) || (a > 16 && a < 17 && b < 9) || (a > 16 && b >= 8 && b < 9)); chao(obra, i, campo ? (linha ? 'faixa_branca' : onda(x / 7, z / 7, 32) > 0.66 ? 'terra' : 'grama_seca') : r < G0 ? 'terra_vermelha' : 'cimento', H); return; }
    chao(obra, i, r > G1 ? 'laje' : ((r - G0) | 0) % 6 === 5 ? 'pedra_portuguesa' : 'cimento', alto(r));
    for (let l = 0; l < 4; l++) { const x1 = x + [0, 1, 0, -1][l], z1 = z + [-1, 0, 1, 0][l]; if (raio(x1, z1) > FIM || (r > G0 + 2 && tunel(x1, z1))) p.parede(x, z, 0, l, 'mureta', 'concreto'); }
  });
  for (const q of anel(ESTADIO.n, ESTADIO.r)) fixo(obra, 'coluna_estadio', cx + q.x, cz + q.z, q.r, { variante: q.v });
  varios(obra, [['trave', cx - 25, cz - 2], ['trave', cx + 24, cz - 2], ['barraca_campanha', cx - 14, cz - 12], ['barraca_campanha', cx - 9, cz - 12], ['barraca_campanha', cx - 4, cz - 12], ['barraca_campanha', cx + 3, cz - 12], ['barraca_campanha', cx + 8, cz - 12], ['barraca_campanha', cx - 14, cz + 8], ['barraca_campanha', cx - 9, cz + 8], ['barraca_campanha', cx + 5, cz + 8], ['barraca_campanha', cx + 10, cz + 8], ['holofote', cx - 20, cz - 14], ['holofote', cx + 20, cz + 13], ['gerador', cx - 18, cz - 14], ['pilha_corpos', cx + 14, cz - 2], ['pilha_corpos', cx + 17, cz + 1], ['fogueira', cx, cz + 2, 0, { ligado: false }], ['trailer_lanche', cx + 68, cz - 9, 1], ['trailer_lanche', cx - 9, cz + 68], ['barreira_concreto', cx + 60, cz - 2, 1], ['barreira_concreto', cx - 62, cz + 1, 1], ['placa_aviso', cx + 66, cz + 4, 0, { textoId: 'mundo.placa.triagem' }]]);
  for (let n = 0; n < 60; n++) { const a = dado(n, 1, 41) * TAU, r = dado(n, 2, 41) * 58; varios(obra, [[['corpo', 'lixo_solto', 'garrafas_vazias', 'mochila_largada', 'colchao', 'roupa_espalhada', 'cadeira_plastico', 'papelao', 'poca_sangue', 'mato_rachadura'][n % 10], Math.floor(cx + Math.cos(a) * r), Math.floor(cz + Math.sin(a) * r), n % 4]]); }
  p.ponto('horda', cx, cz, 0, { tam: 26 }); nomear(obra, cx, cz, 'estadio_planalto', 'Estádio do Planalto');
  cada(obra, cx - 72, cz - 72, cx + 72, cz + 72, (x, z, i) => { if (raio(x, z) < 72) obra.ocup[i] = O.LOTE; }); // fecha o lote: rua e pátio dos setores vizinhos não entram
  if (portao !== 'leste') return; // calçadão do Eixo até o portão leste, com mastro dos dois lados
  cada(obra, cx + 70, cz - 5, 757, cz + 5, (x, z, i) => { if (LIVRE_OU_PATIO[obra.ocup[i]]) chao(obra, i, onda(x / 5, z / 5, 33) > 0.74 ? 'grama_seca' : 'cimento'); }); for (let x = cx + 76; x < 752; x += 12) varios(obra, [['mastro_bandeira', x, cz - 6], ['mastro_bandeira', x, cz + 5], ['corpo', x + 4, cz + (s.inteiro(-3, 3)), s.inteiro(0, 3)]]);
}
/** Catedral do Cerrado: dezesseis colunas curvas em volta de uma nave redonda, com espelho d'água e entrada pelo poente. */
export function catedral(obra, { x: cx, z: cz, hx = 934, hz = 1920 } = CATEDRAL) {
  const H = obra.terreno.altura(hx, hz); /* mesma cota da praça ao lado: a água do espelho fica no nível */
  cada(obra, cx - 23, cz - 23, cx + 23, cz + 23, (x, z, i) => { const a = x + 0.5 - cx, b = z + 0.5 - cz, r = Math.hypot(a, b); if (r > 23 || obra.ocup[i] === O.AGUA) return; if (r > 19.5) { obra.c0.altura[i] = mix(H, obra.c0.altura[i], (r - 19.5) / 3.5); return; } const passo = a < 0 && Math.abs(b) < 3; if (r > 14.8 && r < 18.2 && !passo) chao(obra, i, 'agua_rasa', H - 0.3, O.AGUA); else chao(obra, i, r < 11.6 ? 'marmore' : r < 14.8 ? 'cimento' : 'pedra_portuguesa', H); });
  for (const q of anel(CATEDRAL.n, CATEDRAL.r)) fixo(obra, 'coluna_catedral', cx + q.x, cz + q.z, q.r, { variante: q.v }); fixo(obra, 'ponta_catedral', cx, cz); obra.planta.dentro(cx, cz) && obra.planta.objeto('borda_espelho', cx, cz, 0, 0, {});
  varios(obra, [['altar', cx + 7, cz - 1, 1], ['vela_acesa', cx + 6, cz - 3], ['vela_acesa', cx + 6, cz + 2], ['bilhete', cx + 5, cz + 1, 0, { textoId: 'mundo.bilhete.triagem' }], ['caixao', cx + 4, cz - 5], ['corpo_ensacado', cx + 3, cz + 5], ['corpo_ensacado', cx + 5, cz + 5], ['maca', cx - 4, cz + 7]]); for (const b of [-6, -4, -2, 1, 3, 5]) for (const a of [-7, -2]) if (dado(a, b, 44) < 0.85) varios(obra, [['banco_igreja', cx + a, cz + b, dado(a, b, 45) < 0.2 ? 1 : 0]]);
  for (let n = 0; n < 5; n++) { const a = 0.6 + n * 1.02, x = Math.floor(cx + Math.cos(a) * 16.4), z = Math.floor(cz + Math.sin(a) * 16.4); if (obra.o(x, z) === O.AGUA) obra.planta.objeto(['corpo', 'aguape', 'lixo_solto'][n % 3], x, z, 0, n % 4, { boiando: true, estado: 'podre' }); }
  obra.planta.ponto('ninho', cx, cz, 0, { tam: 3, umido: true }); nomear(obra, cx, cz, 'catedral_cerrado', 'Catedral do Cerrado');
}
export function torre(obra, dx = 0, dz = 0) {
  const cx = TORRE.x + dx, cz = TORRE.z + dz, H = obra.terreno.altura(200 + dx, 1918 + dz); cada(obra, 184 + dx, 1902 + dz, 217 + dx, 1936 + dz, (x, z, i) => { const r = Math.hypot(x + 0.5 - cx, z + 0.5 - cz); if (r > 16) return; const t = lim((r - 12.5) / 3.5, 0, 1); obra.c0.altura[i] = mix(H, obra.c0.altura[i], t); if (r < 13) chao(obra, i, 'pedra_portuguesa'); });
  fixo(obra, 'torre_eixo', 199 + dx, 1917 + dz); for (const [x, z] of [[200, 1927], [192, 1914], [208, 1914]]) fixo(obra, 'pe_monumento', x + dx, z + dz); varios(obra, [['holofote', 196, 1908], ['holofote', 205, 1908], ['barraca_feira', 190, 1922, 1], ['barraca_feira', 209, 1922, 3], ['trailer_lanche', 188, 1906], ['placa_aviso', 200, 1906, 0, { textoId: 'mundo.placa.triagem' }], ['cadeira_plastico', 194, 1924], ['corpo', 203, 1923, 1], ['mala_aberta', 204, 1922]].map(([t, x, z, ...q]) => [t, x + dx, z + dz, ...q])); nomear(obra, 200 + dx, 1918 + dz, 'torre_eixo', 'Torre do Eixo');
}
/** Espelhos d'água compridos no meio do gramado, em ritmo: 44 m de água, 8 m de passagem. */
export function espelhos(obra, de = 268, ate = 620, dz = 0) {
  for (let x0 = de; x0 < ate; x0 += 52) { if (x0 + 46 < obra.x0 || x0 - 2 > obra.x0 + TAM) continue; const H = obra.terreno.altura(x0 + 22, 1919 + dz); cada(obra, x0 - 1, 1916 + dz, x0 + 45, 1924 + dz, (x, z, i) => { if (!LIVRE_OU_PATIO[obra.ocup[i]]) return; const borda = x < x0 || x >= x0 + 44 || z < 1917 + dz || z > 1922 + dz; if (borda) chao(obra, i, 'marmore', H + 0.12, O.LOTE); else { chao(obra, i, 'agua_rasa', H - 0.25, O.AGUA); if (dado(x, z, 46) < 0.025) obra.planta.objeto(['corpo', 'aguape', 'lixo_solto', 'aguape', 'garrafas_vazias'][(x + z) % 5], x, z, 0, x % 4, { boiando: true, estado: 'podre' }); } }); }
}
/** Casa das Leis: rampa, plataforma com a cúpula e a bacia, espelho d'água e as duas torres ligadas no alto. */
export function casaDasLeis(obra, dx = 0, dz = 0) {
  const { x0, x1, z0, z1, alto } = LEIS, H = obra.terreno.altura(934 + dx, 1920 + dz), T = H + alto, p = obra.planta, R0 = 1914, R1 = 1926; const pr = { parede: (x, z, ...q) => p.parede(x + dx, z + dz, ...q), objeto: (q, x, z, ...o) => p.objeto(q, x + dx, z + dz, ...o) }, pe = (q, x, z, ...o) => fixo(obra, q, x + dx, z + dz, ...o); // os números do desenho são os da capital velha; dx e dz levam para o lugar
  cada(obra, 892 + dx, z0 - 6 + dz, 972 + dx, z1 + 6 + dz, (xm, zm, i) => { const x = xm - dx, z = zm - dz;
    const dentro = x >= x0 && x < x1 && z >= z0 && z < z1, rampa = x >= 896 && x < x0 && z >= R0 && z < R1; if (dentro) { const borda = x < x0 + 1 || x >= x1 - 1 || z < z0 + 1 || z >= z1 - 1; chao(obra, i, borda ? 'marmore' : 'cimento', T); if (x === x0 && (z < R0 || z >= R1)) pr.parede(x, z, 0, 3, 'guarda_corpo', 'concreto'); if (x === x1 - 1) pr.parede(x, z, 0, 1, 'guarda_corpo', 'concreto'); if (z === z0) pr.parede(x, z, 0, 0, 'guarda_corpo', 'concreto'); if (z === z1 - 1) pr.parede(x, z, 0, 2, 'guarda_corpo', 'concreto'); return; }
    if (rampa) { chao(obra, i, 'marmore', mix(H, T, (x + 0.5 - 896) / 16)); if (z === R0) pr.parede(x, z, 0, 0, 'mureta', 'concreto'); if (z === R1 - 1) pr.parede(x, z, 0, 2, 'mureta', 'concreto'); return; }
    const oeste = x >= 900 && x < 910 && z >= z0 + 2 && z < z1 - 2, leste = x >= 957 && x < 968 && z >= z0 + 8 && z < z1 - 8, ilha = x >= 957 && x < 967 && z >= 1908 && z < 1932; if ((oeste || leste) && !ilha) { chao(obra, i, 'agua_rasa', H - 0.3, O.AGUA); if (dado(x, z, 47) < 0.012) pr.objeto(['corpo', 'aguape', 'lixo_solto'][(x + z) % 3], x, z, 0, x % 4, { boiando: true, estado: 'podre' }); return; }
    if (x >= 896 && x < 969) chao(obra, i, 'marmore', H); else if (obra.ocup[i] !== O.AGUA) obra.c0.altura[i] = mix(H, obra.c0.altura[i], x < 896 ? (896 - x) / 5 : (x - 968) / 5);
  });
  pe('cupula_lei', 926, 1896); pe('bacia_lei', 929, 1931); pe('torre_lei', 958, 1909, 0, { variante: 0 }); pe('torre_lei', 958, 1922, 0, { variante: 1 });
  varios(obra, [['mastro_bandeira', 897, 1906], ['mastro_bandeira', 897, 1933], ['sacos_areia', 914, 1915], ['sacos_areia', 914, 1916], ['sacos_areia', 914, 1917], ['sacos_areia', 914, 1922], ['sacos_areia', 914, 1923], ['sacos_areia', 914, 1924], ['holofote', 916, 1913], ['holofote', 916, 1927], ['barraca_campanha', 916, 1890], ['barraca_campanha', 944, 1919], ['maca', 943, 1923], ['corpo', 906, 1919, 1], ['corpo', 919, 1920, 2], ['pilha_corpos', 922, 1948], ['bloqueio_policia', 895, 1916, 1], ['bloqueio_policia', 895, 1922, 1], ['jornal_velho', 922, 1918], ['jornal_velho', 926, 1922, 2], ['arquivo', 950, 1891], ['cadeira', 948, 1892, 1]].map(([t, x, z, ...q]) => [t, x + dx, z + dz, ...q])); p.ponto('horda', 938 + dx, 1918 + dz, 0, { tam: 9 }); nomear(obra, 934 + dx, 1918 + dz, 'casa_das_leis', 'Casa das Leis');
}
/** Ponte das Asas: 700 m de tabuleiro sobre o lago, quatro pares de arcos que se abrem para fora, e a fila que não chegou do outro lado. */
export function ponte(obra, P = PONTE) {
  const t = obra.terreno, p = obra.planta, s = obra.sorteio, zc = (P.z0 + P.z1) >> 1; const h0 = t.altura(P.agua0 - 6, zc), h1 = t.altura(P.agua1 + 8, zc); const nivel = (x) => (x < P.agua0 - 6 ? NaN : x > P.agua1 + 8 ? NaN : x < P.agua0 + P.sobe ? mix(h0, P.alto, lim((x - P.agua0 + 6) / (P.sobe + 6), 0, 1)) : x > P.agua1 - P.sobe ? mix(h1, P.alto, lim((P.agua1 + 8 - x) / (P.sobe + 8), 0, 1)) : P.alto);
  const meio = P.arcos[P.arcos.length >> 1], natural = new Map(); const doChao = (x) => { let h = natural.get(x); if (h === undefined) natural.set(x, (h = t.altura(x, zc))); return h; };
  cada(obra, P.x0, P.z0, P.x1, P.z1, (x, z, i) => {
    const oc = obra.ocup[i]; if (oc === O.PISTA || oc === O.LOTE) return; const cal = z < P.z0 + 2 || z >= P.z1 - 2, n = nivel(x + 0.5), H = n === n ? n : doChao(x), chaoH = obra.c0.altura[i]; const v = z - P.z0, piso = cal ? 'calcada' : v === 5 && x % 9 < 5 ? 'faixa_amarela' : onda(x / 8, z / 5, 52) > 0.8 ? 'asfalto_velho' : 'asfalto', h = H + (cal ? 0.12 : 0);
    if (oc !== O.AGUA && H - chaoH < 1.2) { if (oc === O.OBJETO || oc === O.DETALHE) obra.tirar(x, z, 1, 1); chao(obra, i, piso, h, cal ? O.CALCADA : O.PISTA); return; }
    p.piso(x, z, 1, h, piso); if (z === P.z0) p.parede(x, z, 1, 0, 'guarda_corpo', 'concreto'); if (z === P.z1 - 1) p.parede(x, z, 1, 2, 'guarda_corpo', 'concreto');
  }, true);
  for (const a of P.arcos) { for (let n = 0; n < P.n; n++) { const x = a + n * P.passo + 4; fixo(obra, 'arco_ponte', x, P.z0, 0, { variante: n }, 1); fixo(obra, 'arco_ponte', x, P.z1 - 1, 2, { variante: P.n - 1 - n }, 1); } } for (const x of [...P.arcos, P.arcos.at(-1) + 120, ...(P.pes || [1130, 1170, 1732, 1772])]) for (const z of [P.z0 + 1, P.z1 - 2]) if (nivel(x) > P.alto - 0.1 && p.dentro(x, z) && obra.o(x, z) === O.AGUA) p.objeto('pe_ponte', x, z, 0, 0);
  for (let x = Math.ceil(Math.max(P.agua0 + 12, obra.x0) / 24) * 24; x < Math.min(P.agua1 - 10, obra.x0 + TAM); x += 24) { fixo(obra, 'poste', x, P.z0, 2, { quebrada: dado(x, 1, 53) < 0.3 }, 1); }
  const coisas = ['mala_aberta', 'corpo', 'mochila_largada', 'poca_sangue', 'bicicleta', 'cone', 'roupa_espalhada', 'corpo', 'vidro_quebrado', 'mancha_oleo', 'sapato_perdido', 'pneu_solto', 'carrinho_mercado', 'boneca_pano', 'marca_pneu', 'cadeira_rodas']; if (obra.z0 <= zc && obra.z0 + TAM > zc) for (let n = 0; n < 34; n++) { const x = obra.x0 + s.inteiro(1, 126), z = s.inteiro(P.z0 + 2, P.z1 - 3), tipo = s.um(coisas); if (x > P.agua0 + 6 && x < P.agua1 && z >= obra.z0 && obra.moveis[tipo]) p.objeto(tipo, x, z, 1, s.inteiro(0, 3)); }
  if (p.dentro(meio, zc)) { for (const z of [P.z0 + 1, P.z0 + 3, P.z0 + 5, P.z0 + 8, P.z0 + 10]) if (p.dentro(meio, z)) p.objeto(z % 2 ? 'barreira_concreto' : 'sacos_areia', meio, z, 1, 1); p.ponto('horda', meio - 12, zc, 1, { tam: 8 }); } nomear(obra, meio, zc, 'ponte_asas', 'Ponte das Asas');
}
