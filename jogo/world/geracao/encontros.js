// Encontros: o que faz de um prédio importante um lugar com começo, meio e fim. Roda por último, com sorteio próprio,
// para não mudar o número de nenhum objeto que o setor já tinha.
// A ordem é sempre legível: marco na chegada, bilhete na entrada, rastro no chão até quem ficou com a chave, uma sala fechada
// com luz por dentro, o que ela guarda, e uma saída nos fundos que só abre por dentro. Nem todo prédio recebe um: o resto é respiro.
import { Sorteio, mistura } from '../../core/sementes.js';
import { DU, DV, OP, SOLIDO, COISA, PASSA, DEGRAU, FURO } from './predios_obra.js';
import { largarItem } from './mobilia.js';
import { O } from './regioes/obra.js';

/**
 * peso: quem entra primeiro quando o setor tem muitos. chance: de o prédio ter o encontro. nome: textos (bilhete, cena e placa).
 * cofre / chave / preso: tipos de cômodo, em ordem de gosto. gente: ajuntamento solto [cômodo, quantos]. premio: [item, quantos].
 * marco: o que se vê de fora. rumo: tem placa nas ruas em volta. latas e cacos: o que faz barulho no caminho.
 */
const COMIDA = [['feijoada_lata', 3], ['arroz_1kg', 2], ['agua_mineral', 3], ['sardinha_lata', 3], ['macarrao', 2]];
const FICHAS = {
  hospital: { peso: 10, chance: 1, nome: 'hospital', cofre: ['farmacia', 'deposito'], chave: ['cirurgia', 'enfermaria', 'sala_espera'], preso: ['enfermaria', 'consultorio'], quantos: 3, gente: ['corredor', 5], premio: [['antibiotico', 2], ['kit_sutura', 1], ['gaze_esteril', 3], ['soro_oral', 3], ['analgesico', 2], ['antisseptico', 1]], marco: ['holofote', 'maca', 'corpo_ensacado', 'maca', 'corpo_ensacado', 'cadeira_rodas', 'placa_aviso'], rumo: true, latas: 0.4, cacos: 1 },
  necroterio: { peso: 9, chance: 1, nome: 'necroterio', cofre: ['deposito', 'arquivo', 'escritorio'], chave: ['necroterio', 'sala_espera'], preso: ['frigorifico', 'necroterio'], quantos: 4, premio: [['mascara_pff2', 2], ['luva_borracha', 1], ['uniforme_saude', 1], ['antisseptico', 1], ['alcool_70', 2], ['lanterna', 1], ['pilha', 2]], marco: ['holofote', 'corpo_ensacado', 'corpo_ensacado', 'corpo_ensacado', 'pilha_corpos', 'cone', 'cone'], cacos: 1 },
  delegacia: { peso: 9, chance: 1, nome: 'delegacia', cofre: ['sala_armas', 'arquivo', 'deposito', 'escritorio'], chave: ['delegacia', 'escritorio', 'cozinha'], preso: ['escritorio', 'banheiro'], quantos: 2, gente: ['recepcao', 4], premio: [['revolver', 1], ['municao_revolver', 12], ['colete_tatico', 1], ['cassetete', 1], ['lanterna', 1], ['pilha', 2]], marco: ['bloqueio_policia', 'bloqueio_policia', 'sacos_areia', 'sacos_areia', 'cone', 'cone', 'holofote'], rumo: true, latas: 0.8 },
  // lugar que rende: a sala de armas só abre com a chave de quem mandava, e quem mandava está lá no fundo com a tropa dele
  quartel: { peso: 14, chance: 1, nome: 'quartel', cofre: ['sala_armas'], chave: ['escritorio', 'enfermaria', 'restaurante', 'alojamento'], preso: ['alojamento', 'enfermaria', 'banheiro', 'deposito'], quantos: 4, gente: ['alojamento', 10], premio: [['municao_fuzil', 30], ['colete_balistico', 1], ['radio_comunicador', 1], ['pilha', 4], ['racao', 3]], marco: ['sacos_areia', 'sacos_areia', 'sacos_areia', 'cavalete_farpado', 'corpo_coberto', 'corpo_coberto', 'corpo_coberto', 'holofote'], quem: ['Capitão Amaro', 'farda'], latas: 0.7, cacos: 1 },
  base_tropa: { peso: 13, chance: 1, nome: 'base_tropa', cofre: ['sala_armas'], chave: ['escritorio', 'cozinha', 'alojamento'], preso: ['alojamento', 'banheiro', 'deposito'], quantos: 4, gente: ['alojamento', 7], premio: [['municao_pistola', 24], ['colete_balistico', 1], ['corta_vergalhao', 1], ['granada_fumaca', 2]], marco: ['barreira_concreto', 'barreira_concreto', 'cavalete_farpado', 'corpo_ensacado', 'corpo_ensacado', 'holofote', 'sacos_areia'], quem: ['Tenente Raposo', 'capacete_choque'], cacos: 1, latas: 0.5 },
  posto_rodoviario: { peso: 7, chance: 1, nome: 'posto_rodoviario', cofre: ['sala_armas'], chave: ['quarto', 'cozinha', 'escritorio', 'delegacia', 'deposito'], preso: ['banheiro', 'escritorio'], quantos: 2, gente: ['delegacia', 3], premio: [['municao_revolver', 12], ['cartucho', 8], ['sinalizador', 2], ['gazua', 1]], marco: ['cone', 'cone', 'barreira_concreto', 'cone', 'holofote', 'placa_aviso'], quem: ['Sargento Lima', 'colete_refletivo'], latas: 0.8 },
  loja_caca_pesca: { peso: 6, chance: 1, nome: 'caca_pesca', cofre: ['sala_armas'], chave: ['escritorio', 'deposito', 'loja', 'banheiro'], preso: ['banheiro', 'deposito'], quantos: 1, premio: [['cartucho', 14], ['vara_pesca', 1], ['corda', 1], ['lanterna', 1]], marco: ['sacos_areia', 'caixote', 'canoa_virada', 'mochila_largada', 'corpo_coberto'], quem: ['Seu Abílio', 'chapeu_palha'], latas: 1 },
  escola: { peso: 8, chance: 1, nome: 'escola', cofre: ['deposito', 'cozinha', 'escritorio'], chave: ['sala_aula', 'biblioteca'], preso: ['sala_aula', 'banheiro'], quantos: 3, premio: [...COMIDA, ['leite_po', 2], ['mochila_escolar', 1]], marco: ['mastro_bandeira', 'triciclo', 'mochila_largada', 'boneca_pano', 'sacos_areia', 'mochila_largada', 'placa_aviso'], rumo: true, latas: 0.6 },
  shopping: { peso: 8, chance: 1, nome: 'shopping', cofre: ['loja', 'deposito', 'farmacia'], chave: ['escritorio', 'lan_house', 'salao_beleza', 'loja'], preso: ['banheiro', 'loja'], quantos: 2, gente: ['recepcao', 7], premio: [['mochila_cargueira', 1], ['jaqueta_couro', 1], ['botina', 1], ['lanterna', 1], ['pilha', 4], ['radio_comunicador', 1]], marco: ['outdoor', 'carrinho_mercado', 'carrinho_mercado', 'caixa_papelao', 'mala_aberta', 'carrinho_mercado'], rumo: true, cacos: 1, latas: 0.5 },
  estacao_trem: { peso: 9, chance: 1, nome: 'estacao', cofre: ['escritorio', 'deposito'], chave: ['bar', 'sala_espera', 'banheiro'], preso: ['banheiro', 'deposito'], quantos: 2, gente: ['estacao', 8], premio: [['mochila_cargueira', 1], ['radio_comunicador', 1], ['pilha', 4], ['mapa_bairro', 1], ['corda', 1], ['agua_mineral', 3]], marco: ['sirene', 'mala_aberta', 'mala_aberta', 'mochila_largada', 'carrinho_mao', 'mala_aberta'], rumo: true, cacos: 1 },
  posto_gasolina: { peso: 5, chance: 0.8, nome: 'posto', cofre: ['deposito', 'escritorio'], chave: ['mercado', 'banheiro', 'escritorio'], preso: ['banheiro'], quantos: 1, premio: [['galao_gasolina', 1], ['caixa_ferramentas', 1], ['fita_silver', 1], ['lanterna', 1], ['pilha', 2]], marco: ['cone', 'sacos_areia', 'cone', 'sacos_areia', 'tambor', 'cone'], latas: 1 },
  posto_saude: { peso: 4, chance: 0.6, nome: 'saude', cofre: ['farmacia', 'deposito'], chave: ['consultorio', 'enfermaria'], preso: ['consultorio', 'sala_espera'], quantos: 1, premio: [['antibiotico', 1], ['bandagem', 3], ['soro_oral', 2], ['analgesico', 1]], marco: ['maca', 'cadeira_rodas', 'cone', 'cadeira_plastico', 'cadeira_plastico', 'cadeira_plastico'] },
  frigorifico: { peso: 6, chance: 1, nome: 'fabrica', cofre: ['deposito', 'escritorio'], chave: ['casa_maquinas', 'galpao'], preso: ['frigorifico', 'banheiro'], quantos: 4, gente: ['galpao', 5], premio: [['machado', 1], ['caixa_ferramentas', 1], ['corda', 1], ['galao_gasolina', 1], ['sal', 2]], marco: ['sirene', 'tambor', 'caixote', 'tambor', 'caixote'], cacos: 1 },
  estaleiro: { peso: 8, chance: 1, nome: 'fabrica', cofre: ['deposito', 'escritorio'], chave: ['oficina', 'galpao'], preso: ['banheiro', 'escritorio'], quantos: 2, gente: ['galpao', 6], premio: [['caixa_ferramentas', 1], ['corda', 2], ['galao_gasolina', 1], ['machado', 1], ['prego', 30]], marco: ['sirene', 'barco_seco', 'tambor', 'caixote'], latas: 0.8 },
  galpao: { peso: 3, chance: 0.4, nome: 'fabrica', cofre: ['deposito', 'escritorio'], chave: ['galpao', 'escritorio'], preso: ['banheiro', 'escritorio'], quantos: 2, gente: ['galpao', 4], premio: [['caixa_ferramentas', 1], ['pe_de_cabra', 1], ['prego', 40], ['tabua', 4], ['fita_silver', 1]], marco: ['sirene', 'caixote', 'tambor', 'caixote', 'cone'], latas: 0.7 },
  distribuidora: { peso: 4, chance: 0.5, nome: 'mercado', cofre: ['deposito', 'escritorio'], chave: ['galpao', 'mercado'], preso: ['banheiro', 'escritorio'], quantos: 1, gente: ['galpao', 4], premio: COMIDA, marco: ['carrinho_mercado', 'caixote', 'sacos_areia', 'sacos_areia', 'carrinho_mercado'], latas: 0.8 },
  feira_coberta: { peso: 7, chance: 1, nome: 'mercado', cofre: ['deposito', 'cozinha'], chave: ['mercado'], preso: ['banheiro', 'cozinha'], quantos: 2, gente: ['mercado', 8], premio: [...COMIDA, ['farinha_mandioca', 2]], marco: ['barraca_feira', 'carrinho_feira', 'caixote', 'carrinho_feira', 'carrinho_mercado'], rumo: true, cacos: 1 },
  mercadinho: { peso: 1, chance: 0.16, nome: 'mercado', cofre: ['deposito', 'escritorio'], chave: ['mercado', 'escritorio'], preso: ['banheiro'], quantos: 1, premio: COMIDA.slice(0, 4), marco: ['carrinho_mercado', 'sacos_areia', 'caixote'], latas: 0.7 },
  igreja: { peso: 6, chance: 0.9, nome: 'igreja', cofre: ['deposito', 'escritorio'], chave: ['igreja'], preso: ['escritorio', 'banheiro'], quantos: 2, premio: [['arroz_1kg', 3], ['feijao_cru_1kg', 2], ['vela', 6], ['cobertor', 2], ['agua_mineral', 4]], marco: ['corpo_coberto', 'cruz_madeira', 'corpo_coberto', 'cadeira_plastico', 'corpo_coberto', 'cadeira_plastico'], rumo: true },
  hotel: { peso: 4, chance: 0.6, nome: 'hotel', cofre: ['deposito', 'escritorio', 'hotel_quarto'], chave: ['recepcao', 'restaurante', 'cozinha', 'hotel_quarto', 'sala_espera'], preso: ['hotel_quarto', 'banheiro'], quantos: 2, premio: [['mala_viagem', 1], ['agua_mineral', 3], ['jaqueta_couro', 1], ['lanterna', 1], ['chocolate', 3], ['sabao', 2]], marco: ['mala_aberta', 'mala_aberta', 'cone', 'carrinho_mao'], latas: 0.5 },
};
/** A partir desta área, o prédio comercial da avenida vira centro de compras. */
const AREA_SHOPPING = 600, POR_SETOR = 3;
const BARREIRA = SOLIDO | DEGRAU | FURO;

export function encontros(obra, base) {
  const { planta: p } = obra, lista = []; let shopping = false;
  for (const e of p.erguidos || []) {
    const { o, c } = e, t = c.tipo; if (c.estado === 'habitada' || c.estado === 'queimada' || !o.p) continue; let f = FICHAS[t];
    if (t === 'predio_comercial' && !shopping && o.W * o.D >= AREA_SHOPPING) { f = FICHAS.shopping; }
    if (!f) continue; const s = new Sorteio(mistura(base, 'encontro', o.p.i)); const chance = f === FICHAS.shopping ? 0.45 : f.chance; if (!s.chance(chance)) continue;
    if (f === FICHAS.shopping) { shopping = true; o.p.nome = `predio.nome.shopping.${s.inteiro(1, 4)}`; } lista.push({ o, c, f, s });
  }
  lista.sort((a, b) => b.f.peso - a.f.peso || a.o.p.i - b.o.p.i); const rumos = new Set();
  for (const e of lista.slice(0, POR_SETOR)) { montar(obra, e); if (e.f.rumo && !rumos.has(e.f.nome)) { rumos.add(e.f.nome); placasDeRumo(obra, e); } }
  for (const e of p.erguidos || []) if (e.o.p && e.o.salas.some((r) => r.tipo === 'sala_armas' && r.cels.length)) chaveDoArsenal(e.o, new Sorteio(mistura(base, 'arsenal', e.o.p.i)));
}
/** Portas da sala de armas: toda ela abre com a mesma chave, a do armário lá dentro. */
function trancarArsenal(o) { let n = 0; for (const r of o.salas) if (r.tipo === 'sala_armas') for (const q of o.portas) if (q.o && (q.para === r || q.de === r)) { Object.assign(q.o, { trancada: true, aberta: false, quebrada: false, tabuas: 0, chave: `${o.p.id}_e` }); n++; } if (n && o.p.estado !== 'saqueada') for (const r of o.salas) if (r.tipo === 'sala_armas') for (const g of r.moveis) if (g.o.tipo === 'caixa_municao') g.o.lacrado = true; /* sala fechada: o cunhete está como ficou */ return n > 0; }
/** Prédio que ficou sem encontro (tem gente morando, queimou, ou o setor já tinha três): a porta blindada não cede no braço, então a chave fica à vista onde se chega andando. Sem lugar para ela, a sala fica aberta. */
function chaveDoArsenal(o, s) {
  if (o.chaveArsenal) return; const antes = o.s; o.s = s; try {
    const P = o.principal?.o ? o.principal : o.portas.find((q) => q.k === 0 && q.o && q.fora); trancarArsenal(o); const [iu, iv] = P ? dentroDe(o, P) : [0, 0], mapa = P && o.salaEm(0, iu, iv) && andar(o, iu, iv); let onde = null, nota = -1e9;
    if (mapa) for (const r of o.salas) { if (r.k !== 0 || r.ar || r.tipo === 'sala_armas') continue; const i = maisFundo(o, r, mapa); if (i < 0) continue; const n = mapa.d[i] + (r.tipo === 'escritorio' || r.tipo === 'delegacia' ? 20 : 0); if (n > nota) { nota = n; onde = i; } }
    if (onde !== null) { largarItem(o, onde % o.W, (onde / o.W) | 0, 0, 'chave', { abre: `${o.p.id}_e`, cond: 1 }); o.chaveArsenal = true; } else for (const q of o.portas) if (q.o?.chave === `${o.p.id}_e`) Object.assign(q.o, { trancada: false, aberta: true });
  } finally { o.s = antes; }
}

function montar(obra, { o, c, f, s }) {
  const antes = o.s; o.s = s; try {
    const P = o.principal?.o ? o.principal : o.portas.find((q) => q.k === 0 && q.o && q.fora); if (!P) return; const [iu, iv] = dentroDe(o, P); const primeira = o.salaEm(0, iu, iv); if (!primeira) return;
    // 1. a sala que guarda: uma porta só, fechada, com tábua na janela e luz por dentro
    const folhas = o.portas.filter((q) => q.k === 0 && q.o && !q.fora && folha(q) && folha(q) !== primeira && folha(q).cels.length >= 4); const cofreQ = escolher(folhas, f.cofre, (q) => folha(q).tipo, s); const cofre = cofreQ && folha(cofreQ);
    const estava = cofreQ && { trancada: cofreQ.o.trancada, tabuas: cofreQ.o.tabuas }; if (cofreQ) cofreQ.o.trancada = true; const arsenal = trancarArsenal(o);
    const mapa = andar(o, iu, iv); const chega = (r) => r.cels.reduce((m, i) => (mapa.d[i] >= 0 && !(o.nivel(0).oc[i] & BARREIRA) && (m < 0 || mapa.d[i] < mapa.d[m]) ? i : m), -1);
    // 2. quem ficou com a chave: longe da porta, num cômodo aonde se chega sem chave
    const salas = o.salas.filter((r) => r.k === 0 && !r.ar && r !== cofre && r.cels.length >= 4); let melhor = null, nota = -1e9;
    for (const r of salas) { const g = f.chave.indexOf(r.tipo); if (g < 0) continue; const i = maisFundo(o, r, mapa); if (i < 0) continue; const n = Math.min(40, mapa.d[i]) - g * 9 + s.n() * 8; if (n > nota) { nota = n; melhor = { r, i }; } }
    if (!melhor) { if (cofreQ) Object.assign(cofreQ.o, estava); return; }
    const alvo = { u: melhor.i % o.W, v: (melhor.i / o.W) | 0 }; const caminho = trilhaAte(mapa, melhor.i);
    if (cofre) {
      const q = cofreQ.o; Object.assign(q, { trancada: true, aberta: false, quebrada: false, tabuas: 0, cofre: cofre.i }); q.chave = `${o.p.id}_e`; if (q.tipo === 'porta_madeira') q.tipo = 'porta_reforcada';
      for (const j of o.janelas) if (j.sala === cofre && j.o) { j.o.aberta = false; j.o.quebrada = false; if (j.o.tipo !== 'basculante') j.o.tabuas = Math.max(j.o.tabuas || 0, 3); }
    }
    const guarda = cofre || melhor.r; premiar(o, f, guarda, s, cofre ? null : alvo);
    const cp = o.por('corpo', alvo.u, alvo.v, 0, s.inteiro(0, 1) * 2, { estado: s.um(['gasto', 'podre']) }); o.por('poca_sangue', alvo.u, alvo.v, 0, s.inteiro(0, 3)); if (f.quem) { if (cp) cp.o.nome = f.quem[0]; const l = o.chaoLivre(melhor.r, { mesmoComCoisa: true, perto: cp || { ...alvo, du: 1, dv: 1 } }); if (l && o.pl.dados.itens[f.quem[1]]) largarItem(o, l.u, l.v, 0, f.quem[1], { cond: 0.6 }); } if (arsenal) o.chaveArsenal = true; if (cofre || arsenal) { const l = o.chaoLivre(melhor.r, { mesmoComCoisa: true, perto: cp || { ...alvo, du: 1, dv: 1 } }) || alvo; largarItem(o, l.u, l.v, 0, 'chave', { abre: `${o.p.id}_e`, cond: 1 }); }
    // 3. rastro no chão, da entrada até ele; no meio, o que faz barulho
    let conta = 2; for (let n = 1; n < caminho.length - 1; n++) { if (--conta > 0) continue; const i = caminho[n]; conta = s.inteiro(2, 4); o.por(s.chance(0.62) ? 'marca_arrasto' : 'poca_sangue', i % o.W, (i / o.W) | 0, 0, s.inteiro(0, 3)); }
    const oc = o.nivel(0).oc, meio = (de, ate) => { for (let n = Math.floor(caminho.length * de); n < caminho.length * ate; n++) { const i = caminho[n]; if (!(oc[i] & (BARREIRA | COISA | PASSA))) return i; } return -1; };
    if (f.latas && s.chance(f.latas)) { const i = meio(0.45, 0.85); if (i >= 0) o.por('armadilha_latas', i % o.W, (i / o.W) | 0, 0, s.inteiro(0, 1), { armada: true, minha: false }); }
    if (f.cacos) { const i = meio(0.2, 0.6); if (i >= 0) for (const [a, b] of [[0, 0], [1, 0], [0, 1]]) { const u = (i % o.W) + a, v = ((i / o.W) | 0) + b; if (o.salaEm(0, u, v) === o.salaEm(0, i % o.W, (i / o.W) | 0) && !(o.oc(0, u, v) & BARREIRA)) o.por('vidro_quebrado', u, v, 0, s.inteiro(0, 3)); } }
    // 4. quem está preso atrás de uma porta no caminho, e quem está solto na sala grande
    const portasP = folhas.filter((q) => { const r = folha(q); return r !== cofre && r !== melhor.r && !q.o.quebrada && q.o.tipo !== 'porta_vidro' && !r.cela && r.cels.length >= 3 && beira(o, q, r, mapa); }); const pq = escolher(portasP, f.preso, (q) => folha(q).tipo, s);
    if (pq) { const r = folha(pq); pq.o.aberta = false; const l = o.chaoLivre(r, { mesmoComCoisa: true }); if (l) { o.ponto('ninho', l.u, l.v, 0, { preso: true, quantos: Math.min(f.quantos, 1 + (r.cels.length / 6 | 0)) }); const [a, b] = o.salaEm(0, pq.u, pq.v) === r ? [pq.u + DU[pq.l], pq.v + DV[pq.l]] : [pq.u, pq.v]; if (!(o.oc(0, a, b) & BARREIRA)) o.por('poca_sangue', a, b, 0, s.inteiro(0, 3)); } }
    if (f.gente) { const [tipo, tam] = f.gente, r = salas.filter((q) => q.tipo === tipo && chega(q) >= 0).sort((a, b) => b.cels.length - a.cels.length)[0]; const i = r ? maisFundo(o, r, mapa) : -1; if (i >= 0) o.ponto('horda', i % o.W, (i / o.W) | 0, 0, { tam: Math.max(2, Math.min(tam, r.cels.length / 9 | 0)) }); }
    // 5. a saída dos fundos: trancada por dentro. De fora é só parede; de dentro, é o caminho curto para casa
    let sai = null, longe = 9; for (const q of o.portas) { if (q === P || q.k !== 0 || !q.o || !q.fora || q.o.quebrada || q.o.tipo.startsWith('portao')) continue; const [u, v] = dentroDe(o, q), d = mapa.d[v * o.W + u]; if (d < 0 || o.salaEm(0, u, v)?.ar) continue; if (d > longe) { longe = d; sai = q; } }
    if (sai) { Object.assign(sai.o, { trancada: true, aberta: false, tabuas: 0 }); delete sai.o.chave; const [u, v] = dentroDe(o, sai), r = o.salaEm(0, u, v), l = r && o.chaoLivre(r, { mesmoComCoisa: true, perto: { u, v, du: 1, dv: 1 } }); if (l) o.por('lampiao', l.u, l.v, 0, 0, { aceso: true }); }
    // 6. o bilhete da entrada e o que se vê de fora
    const l = o.chaoLivre(primeira, { mesmoComCoisa: true, perto: { u: iu, v: iv, du: 1, dv: 1 } }); if (l) o.por('bilhete', l.u, l.v, 0, 0, { textoId: `mundo.bilhete.enc_${f.nome}_${cofre ? 'entrada' : 'aberto'}` });
    chegada(obra, o, P, f, s); o.ponto('descoberta', iu, iv, 0, { cena: `enc_${f.nome}`, nome: o.p.nome });
  } finally { o.s = antes; }
}
const folha = (q) => (q.para && !q.para.ar && q.para.portas.length === 1 && !q.para.abertos && !q.para.contato ? q.para : q.de && !q.de.ar && q.de.portas.length === 1 && !q.de.abertos && !q.de.contato ? q.de : null);
/** Célula do lado de dentro de uma porta. */
const dentroDe = (o, q) => { const a = o.salaEm(q.k, q.u, q.v), b = o.salaEm(q.k, q.u + DU[q.l], q.v + DV[q.l]); return b && !b.ar && (!a || a.ar) ? [q.u + DU[q.l], q.v + DV[q.l]] : [q.u, q.v]; };
const beira = (o, q, r, mapa) => { const [a, b] = o.salaEm(0, q.u, q.v) === r ? [q.u + DU[q.l], q.v + DV[q.l]] : [q.u, q.v]; return mapa.d[b * o.W + a] >= 0; };
function escolher(l, gosto, tipoDe, s) { for (const t of gosto) { const q = l.filter((x) => tipoDe(x) === t); if (q.length) return s.um(q); } return null; }
/** Passos desde a entrada por onde se anda sem chave e sem arrombar. */
function andar(o, u0, v0) {
  const n = o.nivel(0), { W, D } = o, d = new Int16Array(W * D).fill(-1), de = new Int32Array(W * D).fill(-1), fila = [v0 * W + u0]; d[fila[0]] = 0; const fecha = new Set();
  for (const q of o.portas) if (q.k === 0 && q.o && !q.o.quebrada && (q.o.trancada || q.o.tabuas)) { fecha.add((q.v * W + q.u) * 4 + q.l); fecha.add(((q.v + DV[q.l]) * W + q.u + DU[q.l]) * 4 + OP[q.l]); }
  for (let h = 0; h < fila.length; h++) { const i = fila[h], u = i % W, v = (i / W) | 0; for (let l = 0; l < 4; l++) { if (n.mur[i] & (1 << l) || fecha.has(i * 4 + l)) continue; const a = u + DU[l], b = v + DV[l], j = b * W + a; if (!o.em(a, b) || d[j] >= 0 || n.mapa[j] < 0 || n.oc[j] & BARREIRA) continue; d[j] = d[i] + 1; de[j] = i; fila.push(j); } }
  return { d, de };
}
const maisFundo = (o, r, mapa) => { let m = -1; const { oc } = o.nivel(0); for (const i of r.cels) if (mapa.d[i] >= 0 && !(oc[i] & (BARREIRA | PASSA | COISA)) && (m < 0 || mapa.d[i] > mapa.d[m])) m = i; return m; };
function trilhaAte(mapa, i) { const l = []; for (; i >= 0; i = mapa.de[i]) l.push(i); return l.reverse(); }

/** Garrafa cheia e galão com o que sobrou: item do mapa não passa por Itens.criar. */
const liquidoDe = (d, tipo, s) => (tipo === 'galao_gasolina' ? { liquido: { tipo: 'gasolina', litros: s.inteiro(5, 9) } } : d.vem ? { liquido: { tipo: d.vem.tipo, litros: +(d.liquido_l * (d.vem.cheio ?? 1)).toFixed(3), tratada: !!d.vem.tratada } } : {});
/** O que a sala guarda, junto de um armário e de um lampião que alguém deixou aceso. Sem sala fechada, fica com o corpo. */
function premiar(o, f, r, s, perto) {
  const D = o.pl.dados.itens, junto = perto ? { ...perto, du: 1, dv: 1 } : o.soltar(r, 'papelao', { sorte: 4, naPassagem: true }) || o.chaoLivre(r, { mesmoComCoisa: true }); if (!junto) return;
  for (const [tipo, qtd] of f.premio) { if (!D[tipo] || !qtd) continue; const empilha = qtd > 6 || tipo === 'pilha'; for (let n = empilha ? 1 : qtd; n > 0; n--) { const l = o.chaoLivre(r, { mesmoComCoisa: true, perto: junto }); if (l) largarItem(o, l.u, l.v, 0, tipo, { qtd: empilha ? qtd : 1, cond: +s.entre(0.65, 0.95).toFixed(2), ...liquidoDe(D[tipo], tipo, s) }); } }
  if (perto) return; const l = o.chaoLivre(r, { mesmoComCoisa: true, perto: junto }); if (l) { o.por('lampiao', l.u, l.v, 0, 0, { aceso: true }); o.por('bilhete', l.u, l.v, 0, 0, { textoId: `mundo.bilhete.enc_${f.nome}_cofre` }); }
}

/** Marco na frente da porta principal: a passagem do meio fica sempre livre. */
function chegada(obra, o, P, f, s) {
  const [iu, iv] = dentroDe(o, P), l = iu === P.u && iv === P.v ? P.l : OP[P.l], [du, dv] = [DU[l], DV[l]];
  for (const tipo of f.marco) {
    const m = o.moveisT[tipo]; if (!m) continue;
    for (let volta = 0; volta < 16; volta++) {
      const longe = s.inteiro(2, volta < 8 ? 6 : 11), lado = (s.chance(0.5) ? 1 : -1) * s.inteiro(2, volta < 8 ? 6 : 10), u = iu + du * longe + dv * lado, v = iv + dv * longe + du * lado, face = s.inteiro(0, 3), r = o.salaEm(0, u, v);
      if (r) { if (r.ar && o.cabe(r, tipo, u, v, face)) { o.por(tipo, u, v, 0, face, extraDe(tipo, f)); break; } continue; }
      const x = o.x(u, v), z = o.z(u, v); if (m.solido && [[0, 0], [1, 0], [0, 1], [2, 0], [0, 2]].some(([a, b]) => obra.o(x + a, z + b) === O.PISTA)) continue; if (obra.largar(tipo, x, z, face, extraDe(tipo, f))) break;
    }
  }
}
const extraDe = (tipo, f) => (tipo === 'placa_aviso' ? { textoId: `mundo.placa.enc_${f.nome}` } : tipo === 'corpo_coberto' ? { coberto: true } : tipo === 'outdoor' ? { textoId: 'mundo.placa.enc_shopping' } : undefined);

/** Até duas placas de calçada nas ruas em volta, dizendo para que lado do mapa fica. */
function placasDeRumo(obra, { o, f, s }) {
  const p = o.p, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, usados = new Set();
  for (let n = 0; n < 90 && usados.size < 2; n++) {
    const x = obra.x0 + s.inteiro(2, 125), z = obra.z0 + s.inteiro(2, 125); if (obra.o(x, z) !== O.CALCADA) continue; const a = cx - x, b = cz - z, d = Math.hypot(a, b); if (d < 28 || d > 85) continue;
    const lado = Math.abs(a) > Math.abs(b) ? (a > 0 ? 1 : 3) : b > 0 ? 2 : 0; if (usados.has(lado)) continue; const rua = [[0, 1], [1, 0], [0, -1], [-1, 0]].findIndex(([i, j]) => obra.o(x + i * 2, z + j * 2) === O.PISTA); if (rua < 0) continue;
    if (obra.largar('placa_aviso', x, z, rua, { textoId: `mundo.placa.rumo_${f.nome}_${lado}` })) usados.add(lado);
  }
}
