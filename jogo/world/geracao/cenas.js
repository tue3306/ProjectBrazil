// Miudeza de rua, beco e laje, e as cenas de terror: o que aconteceu ali, contado por coisas. Serve a todas as regiões do litoral e das favelas.
import { DX, DZ, OPOSTO, PISO, DEGRAU, K_MAX } from '../tabelas.js';
import { DE_FRENTE } from './canteiro.js';

// ---- sorteios de miudeza (tipo: peso) ---------------------------------------------------------------------------
const NA_PAREDE = { saco_lixo: 15, caixa_papelao: 8, caixote: 7, vaso_balde: 7, vaso_pneu: 5, planta_vaso: 4, cadeira_plastico: 6, tambor: 4, botijao: 3, lixeira: 3, pneus: 3, garrafas_vazias: 7, tanque: 2, entulho: 5, pilha_lenha: 2, carrinho_mao: 2, isopor: 3, cacamba_lixo: 0.6, bica: 0.8, gaiola: 0, mala_aberta: 1.6, colchao: 1.2, triciclo: 0.8, cadeira_rodas: 0.5, maquina_lavar: 0.8, geladeira: 0.6, sofa: 0.8, freezer: 0.4 };
const NO_CHAO = { lixo_solto: 18, folhas_secas: 9, jornal_velho: 7, rachadura: 7, mato_rachadura: 7, poca_sangue: 6, sapato_perdido: 4, roupa_espalhada: 4, vidro_quebrado: 5, capim: 6, tampa_bueiro: 2, pedra_pequena: 1, cinzas: 2, marca_arrasto: 2, mofo: 2, samambaia: 1, corpo_animal: 0.7, boneca_pano: 0.5, mochila_largada: 0.7, fio_eletrico: 0.8 };
const ACHADOS = ['lata_vazia', 'garrafa_pet', 'sacola_plastica', 'jornal', 'caco_vidro', 'pano_limpo', 'retalho', 'chinelo', 'isqueiro', 'corda', 'tabua', 'tijolo', 'prego', 'papelao_item', 'vela', 'brinquedo', 'foto_familia', 'documento', 'chave', 'terco', 'pilha', 'fio_cobre', 'cano_pvc'];
const NO_QUINTAL = { vaso_balde: 7, vaso_pneu: 6, capim: 14, arbusto: 7, tambor: 3, entulho: 5, pilha_lenha: 3, caixote: 3, tanque: 3, pneus: 2, bananeira: 4, cadeira_plastico: 3, garrafas_vazias: 5, lixo_solto: 8, folhas_secas: 8, carrinho_mao: 2, planta_vaso: 4, cova: 0.8, roupa_espalhada: 2, triciclo: 1, mamoeiro: 0, pedra_pequena: 3 };
const NA_LAJE = { cadeira_plastico: 9, vaso_balde: 8, vaso_pneu: 5, planta_vaso: 5, entulho: 6, tambor: 4, caixote: 5, isopor: 3, churrasqueira: 3, lixo_solto: 6, folhas_secas: 7, garrafas_vazias: 5, mesa_plastico: 3, colchao: 2, brinquedo: 0, triciclo: 1.5, boneca_pano: 0.8, balde_goteira: 4, poca_sangue: 3, pneus: 2, pilha_lenha: 1.5, caixa_papelao: 4, ventilador: 0.6 };
const limpo = (q, pesos) => { const r = {}; for (const k in pesos) if (pesos[k] > 0 && q.moveis[k]) r[k] = pesos[k]; return r; };
const guardados = new WeakMap(); const pesosDe = (q) => { let p = guardados.get(q.moveis); if (!p) guardados.set(q.moveis, (p = { parede: limpo(q, NA_PAREDE), chao: limpo(q, NO_CHAO), quintal: limpo(q, NO_QUINTAL), laje: limpo(q, NA_LAJE), achados: ACHADOS.filter((i) => q.ctx.dados.itens[i]) })); return p; };

/** Enche os caminhos. celulas: [[x, z], ...]; densidade 1 = beco normal. papeis: lista de textoId para as paredes. */
export function vestirCaminhos(q, celulas, { densidade = 1, papeis = [], grafites = [], moveisDeParede } = {}) {
  const { s } = q, P = pesosDe(q), par = moveisDeParede ? limpo(q, moveisDeParede) : P.parede; let n = 0;
  for (const [x, z] of celulas) {
    const v = s.n() / densidade; if (v > 0.42) continue; const r = s.inteiro(0, 3);
    if (v < 0.12) { const l = q.encosto(x, z); if (l >= 0) { if (q.encostar(s.porPeso(par), x, z)) n++; } }
    else if (v < 0.165) { const l = q.encosto(x, z); if (l >= 0 && papeis.length && q.cartaz(x, z, 0, l, s.um(s.chance(0.5) && grafites.length ? grafites : papeis))) n++; }
    else if (v < 0.37) { if (q.por(s.porPeso(P.chao), x, z, 0, r, {}, { sobre: true })) n++; } else if (v < 0.392) { if (q.item(s.um(P.achados), x, z)) n++; }
  }
  return n;
}
export function vestirQuintal(q, celulas, { densidade = 1, bichos = true } = {}) {
  const { s } = q, P = pesosDe(q); let n = 0; for (const [x, z] of celulas) { if (s.n() > 0.24 * densidade) continue; if (q.por(s.porPeso(P.quintal), x, z, 0, s.inteiro(0, 3))) n++; }
  if (bichos) for (const [x, z] of celulas) if (s.chance(0.004)) q.ponto('bicho', x + 0.5, z + 0.5, 0, { especie: s.porPeso({ galinha: 5, gato: 3, cachorro_caramelo: 2, cachorro_preto: 1, rato: 4, sapo: 2, escorpiao: 1.5, aranha: 1 }) }); return n;
}
/** Veste uma laje. cel: [[x, z], ...] do mesmo dono, na camada k. */
export function vestirLaje(q, cel, k, { pobre = false } = {}) {
  const { s } = q, P = pesosDe(q); if (cel.length < 6) return 0; let n = 0; const temCaixa = cel.some(([x, z]) => q.caixas.has(`${x},${z},${k}`)); const sorteada = s.embaralhar(cel); const poe = (tipo, extra, r) => { for (const [x, z] of sorteada) if (q.por(tipo, x, z, k, r ?? s.inteiro(0, 3), extra)) { n++; return [x, z]; } return null; };
  const borda = sorteada.filter(([x, z]) => [0, 1, 2, 3].some((l) => !cel.some(([a, b]) => a === x + DX[l] && b === z + DZ[l])));
  const quina = borda.filter(([x, z]) => [0, 1].every((e) => [e, e + 2].some((l) => !cel.some(([a, b]) => a === x + DX[l] && b === z + DZ[l]))));
  if (!temCaixa && s.chance(0.9)) { for (const [x, z] of [...quina, ...borda, ...sorteada]) if (q.por('caixa_dagua', x, z, k, 0, { cheia: +s.entre(0, 0.6).toFixed(2), tampa: s.chance(0.7) })) { n++; break; } }
  for (const [x, z] of quina) if (s.chance(0.8) && q.por('vergalhoes', x, z, k, s.inteiro(0, 3))) n++; if (s.chance(0.5)) for (const [x, z] of borda) if (q.por('antena', x, z, k, s.inteiro(0, 3))) { n++; break; }
  if (s.chance(0.22)) poe('varal', { roupa: s.inteiro(1, 5) }, s.inteiro(0, 1)); if (s.chance(0.16)) { const f = q.horta; for (let i = 0; i < s.inteiro(3, 6); i++) poe('horta_canteiro', { estado: 'morta' }); void f; }
  for (let i = 0, m = Math.round(cel.length * (pobre ? 0.07 : 0.1)); i < m; i++) { const [x, z] = s.um(cel); if (q.por(s.porPeso(P.laje), x, z, k, s.inteiro(0, 3))) n++; } return n;
}
/** Telheiro de zinco sobre parte da laje: chapa a 2,5 m, na camada de cima. */
export function telheiro(q, x0, z0, w, d, k) {
  if (k + 1 > K_MAX) return false; const h = q.alt(x0, z0, k); for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { if (q.alt(x0 + a, z0 + b, k) !== h || !Number.isNaN(q.alt(x0 + a, z0 + b, k + 1)) || q.dentroDeCasa(x0 + a, z0 + b, k)) return false; }
  for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) q.planta.piso(x0 + a, z0 + b, k + 1, h + 2.5, 'metal'); return true;
}

// ---- cenas ------------------------------------------------------------------------------------------------------
const corpo = (q, x, z, k = 0, extra = {}) => q.por('corpo', x, z, k, q.s.inteiro(0, 3), { sangue: +q.s.entre(0.4, 1).toFixed(2), estado: q.s.um(['novo', 'gasto', 'podre']), ...extra }, { sobre: true });
const poca = (q, x, z, k = 0, f = 1) => q.por('poca_sangue', x, z, k, q.s.inteiro(0, 3), { sangue: f }, { sobre: true });
/** Trechos retos de caminho livre com pelo menos n células. passa(x, z) → é caminho? */
export function trechoReto(q, celulas, n, passa) {
  const { s } = q; for (let t = 0; t < 60; t++) { const [x, z] = s.um(celulas), l = s.inteiro(0, 3); const h = q.alt(x, z); let m = 0; while (m < n + 3 && passa(x + DX[l] * m, z + DZ[l] * m) && Math.abs(q.alt(x + DX[l] * m, z + DZ[l] * m) - h) < 0.6 * (m + 1) && Math.abs(q.alt(x + DX[l] * m, z + DZ[l] * m) - h) < 3) m++; if (m >= n) return { x, z, l, n: m, em: (i) => [x + DX[l] * i, z + DZ[l] * i] }; } return null;
}
export const CENAS = {
  /** Corredor de sangue: alguém foi arrastado parede a parede até o fim. */
  corredor_de_sangue(q, op) {
    const t = trechoReto(q, op.celulas, 7, op.passa); if (!t) return null; const { s } = q; for (let i = 0; i < t.n; i++) { const [x, z] = t.em(i); if (i < t.n - 1 && s.chance(0.8)) q.por('marca_arrasto', x, z, 0, t.l % 2 ? 1 : 0, { sangue: 1 }, { sobre: true }); else poca(q, x, z); for (const l of [(t.l + 1) % 4, (t.l + 3) % 4]) if (s.chance(0.35)) q.cartaz(x, z, 0, l, 'cena.mao_de_sangue', { sangue: 1, marca: 'maos' }); }
    const [x, z] = t.em(t.n - 1); corpo(q, x, z, 0, { sangue: 1, faltando: s.um([['perna_d'], ['braco_e'], ['perna_e', 'braco_d'], []]) }); const [a, b] = t.em(0); q.por('sapato_perdido', a, b, 0, s.inteiro(0, 3), {}, { sobre: true }); q.item('lanterna', ...t.em(1)); return [x, z];
  },
  /** Vela em volta de um corpo coberto, cadeiras em roda, ninguém para rezar. */
  velorio(q, op) {
    const { s } = q; for (const [x, z] of s.embaralhar(op.celulas).slice(0, 40)) { const o = q.por('corpo_coberto', x, z, 0, s.inteiro(0, 1), { coberto: true }); if (!o) continue; const [w, d] = q.tam('corpo_coberto', o.r); for (let b = -1; b <= d; b++) for (let a = -1; a <= w; a++) if ((a < 0 || b < 0 || a === w || b === d) && s.chance(0.7)) q.por('vela_acesa', x + a, z + b, 0, 0, { ligado: s.chance(0.45), resto: +s.entre(0.05, 0.5).toFixed(2) }, { sobre: true }); q.espalhar(x, z, 0, 3, [['cadeira_plastico', s.inteiro(2, 4)], ['planta_vaso', 1], ['imagem_santo', 1]]); q.bilhete(x + 1, z + d, 0, 'cena.velorio'); q.ponto('luz', x + 0.5, z + 0.5, 0, { cor: '#ffb060', forca: 0.5 }); return [x, z]; } return null;
  },
  /** Um brinquedo no meio do nada. O sangue para um passo antes. */
  brinquedo_sozinho(q, op) { const { s } = q; for (const [x, z] of s.embaralhar(op.celulas).slice(0, 30)) { if (q.encosto(x, z) >= 0 || q.ocupado(x, z)) continue; const o = q.por(s.um(['triciclo', 'boneca_pano']), x, z, 0, s.inteiro(0, 3)); if (!o) continue; const l = s.inteiro(0, 3); for (let n = 2; n < 6; n++) poca(q, x + DX[l] * n, z + DZ[l] * n, 0, 0.3 + n * 0.1); q.por('sapato_perdido', x + DX[l] * 2, z + DZ[l] * 2, 0, 0, { infantil: true }, { sobre: true }); return [x, z]; } return null; },
  /** Fila da água: marcas no chão a cada passo, balde guardando lugar de quem não volta. */
  fila_da_agua(q, op) {
    const t = trechoReto(q, op.celulas, 8, op.passa); if (!t) return null; const { s } = q; const [x, z] = t.em(0); let fonte = null; for (const [a, b] of [[x, z], [x - DX[t.l], z - DZ[t.l]]]) if ((fonte = q.por('bica', a, b, 0, DE_FRENTE[t.l], { seca: s.chance(0.6) }))) break; if (!fonte) fonte = q.por('tambor', x, z);
    for (let i = 1; i < t.n; i++) { const [a, b] = t.em(i); if (i % 2) q.pintar(a, b, 'faixa_branca'); else if (s.chance(0.7)) q.por(s.um(['vaso_balde', 'balde_goteira', 'garrafas_vazias', 'balde_goteira']), a, b, 0, 0, { fila: i }, { sobre: true }); } const l = q.encosto(...t.em(1)); if (l >= 0) q.cartaz(...t.em(1), 0, l, 'cena.fila_agua'); return [x, z];
  },
  /** Barricada na boca do beco, quebrada de dentro para fora. */
  barricada_rompida(q, op) {
    const t = trechoReto(q, op.celulas, 6, op.passa); if (!t) return null; const { s } = q; const [x, z] = t.em(2), p = (t.l + 1) % 4; let n = 0; for (const e of [-2, -1, 0, 1, 2]) { const a = x + DX[p] * e, b = z + DZ[p] * e; if (e === 0) { q.por('vidro_quebrado', a, b, 0, 0, {}, { sobre: true }); continue; } if (q.por(s.um(['barricada_tabuas', 'sacos_areia', 'pneus', 'caixote', 'sofa', 'entulho']), a, b, 0, DE_FRENTE[t.l])) n++; }
    for (let i = 3; i < 6; i++) { const [a, b] = t.em(i); if (s.chance(0.75)) corpo(q, a, b, 0, { sangue: 1 }); else poca(q, a, b); } q.espalhar(x, z, 0, 3, [['poca_sangue', 3], ['sapato_perdido', 2], ['roupa_espalhada', 1]]); q.item('facao', ...t.em(1)); const l = q.encosto(...t.em(0)); if (l >= 0) q.cartaz(...t.em(0), 0, l, 'cena.barricada'); return n ? [x, z] : null;
  },
  /** Fila de sacos pretos e uma maca: a triagem que não deu conta. */
  triagem(q, op) { const { s } = q; for (const [x, z] of s.embaralhar(op.celulas).slice(0, 50)) { if (!q.por('maca', x, z, 0, 0, { sangue: 1 })) continue; let n = 0; for (let i = 0; i < 7; i++) if (q.por('corpo_ensacado', x + 2 + i, z, 0, 0, {}, { sobre: true })) n++; q.espalhar(x, z, 0, 4, [['soro', 2], ['corpo_ensacado', 3], ['lixo_solto', 3], ['cadeira_rodas', 1], ['poca_sangue', 3], ['placa_aviso', 1]]); return [x, z]; } return null; },
  /** Fogueira de corpos já fria. */
  fogueira_de_corpos(q, op) { const { s } = q; for (const [x, z] of s.embaralhar(op.celulas).slice(0, 50)) { if (!q.por('pilha_corpos', x, z, 0, 0, { queimado: true })) continue; for (let b = -2; b <= 3; b++) for (let a = -2; a <= 3; a++) if (s.chance(0.6)) q.por('cinzas', x + a, z + b, 0, s.inteiro(0, 3), {}, { sobre: true }); q.espalhar(x, z, 0, 4, [['ossada', 2], ['tambor', 2], ['galao', 0], ['corpo_ensacado', 2], ['tronco_queimado', 1]].filter(([t]) => q.moveis[t])); q.bilhete(x + 3, z + 3, 0, 'cena.fogueira'); return [x, z]; } return null; },
  /** Mesa de bar com a partida pela metade. */
  partida_parada(q, op) { const { s } = q; for (const [x, z] of s.embaralhar(op.celulas).slice(0, 40)) { if (!q.por('mesa_plastico', x, z, 0, 0, { domino: true })) continue; for (let l = 0; l < 4; l++) if (s.chance(0.8)) q.por('cadeira_plastico', x + DX[l], z + DZ[l], 0, DE_FRENTE[OPOSTO[l]], { caida: s.chance(0.4) }); q.espalhar(x, z, 0, 2, [['garrafas_vazias', 2], ['poca_sangue', 1], ['sapato_perdido', 1]]); return [x, z]; } return null; },
  /** Quem caiu no meio da fuga: mala aberta, foto, trilha de coisas. */
  fuga(q, op) { const t = trechoReto(q, op.celulas, 6, op.passa); if (!t) return null; const { s } = q; q.por('mala_aberta', ...t.em(0), 0, s.inteiro(0, 3), {}, { sobre: true }); q.por('roupa_espalhada', ...t.em(1), 0, s.inteiro(0, 3), {}, { sobre: true }); q.item('foto_familia', ...t.em(2)); q.por('sapato_perdido', ...t.em(3), 0, 0, {}, { sobre: true }); poca(q, ...t.em(4)); corpo(q, ...t.em(5), 0, { com_mala: true }); return t.em(0); },
  /** Mutirão: tijolo empilhado, saco de cimento, placa com o nome de quem vinha no sábado. */
  mutirao(q, op) { const { s } = q; for (const [x, z] of s.embaralhar(op.celulas).slice(0, 40)) { if (!q.encostar('entulho', x, z, 0, { material: 'tijolo' })) continue; q.espalhar(x, z, 0, 3, [['carrinho_mao', 1], ['sacos_areia', 2], ['caixote', 1], ['tambor', 1], ['vergalhoes', 1], ['escada_mao', 1]]); q.item('colher_pedreiro', x + 1, z); q.item('cimento_saco', x, z + 1); const l = q.encosto(x, z); if (l >= 0) q.cartaz(x + DX[(l + 1) % 4], z + DZ[(l + 1) % 4], 0, l, 'cena.mutirao'); return [x, z]; } return null; },
  /** O cachorro que não sai de perto. */
  cachorro_de_guarda(q, op) { const { s } = q; for (const [x, z] of s.embaralhar(op.celulas).slice(0, 30)) if (corpo(q, x, z, 0, { estado: 'podre' })) { q.ponto('bicho', x + 1.5, z + 0.5, 0, { especie: 'cachorro_caramelo', guarda: true }); q.por('vaso_balde', x + 1, z + 1, 0, 0, {}, { sobre: true }); return [x, z]; } return null; },
  /** Rua cercada de lata e barbante: alarme de quem dormia ali. */
  linha_de_latas(q, op) { const t = trechoReto(q, op.celulas, 5, op.passa); if (!t) return null; q.por('armadilha_latas', ...t.em(1), 0, t.l % 2, { armada: q.s.chance(0.5) }, { sobre: true }); q.por('papelao', ...t.em(3), 0, 0, {}, { sobre: true }); q.por('cinzas', ...t.em(4), 0, 0, {}, { sobre: true }); q.item('lata_vazia', ...t.em(2)); return t.em(1); },
  /** Covas rasas com cruz de ripa. */
  covas(q, op) { const { s } = q; for (const [x, z] of s.embaralhar(op.celulas).slice(0, 50)) { if (!q.por('cova', x, z, 0, 0, { nome: s.inteiro(0, 40) })) continue; for (let i = -2; i <= 2; i++) { if (i) q.por('cova', x + i * 2, z, 0, 0, { aberta: s.chance(0.15) }); if (s.chance(0.8)) q.por('cruz_madeira', x + i * 2, z - 1, 0, 0, {}, { sobre: true }); if (s.chance(0.3)) q.por('vela_acesa', x + i * 2, z + 2, 0, 0, { ligado: false }, { sobre: true }); } q.item('pa', x + 1, z + 2); return [x, z]; } return null; },
};
/** Põe algumas cenas sorteadas, longe umas das outras. */
export function espalharCenas(q, op, quantas, pesos) {
  const { s } = q, feitas = []; const P = { ...pesos }; for (let t = 0; t < quantas * 4 && feitas.length < quantas; t++) { const nome = s.porPeso(P); const cel = feitas.length ? op.celulas.filter(([x, z]) => feitas.every((f) => Math.abs(f.x - x) + Math.abs(f.z - z) > 18)) : op.celulas; if (cel.length < 12) break; const r = CENAS[nome]?.(q, { ...op, celulas: cel }); if (r) { feitas.push({ nome, x: r[0], z: r[1] }); q.cenas.push({ nome, x: r[0], z: r[1] }); q.ponto('cena', r[0], r[1], 0, { nome }); P[nome] *= 0.25; } }
  return feitas;
}
/** Casa marcada: X na porta, tábua por fora, e o que ficou preso lá dentro. */
export function marcarCasa(q, porta, jeito) {
  const { s } = q; const x = porta.x + DX[porta.lado], z = porta.z + DZ[porta.lado]; const lados = [(porta.lado + 1) % 4, (porta.lado + 3) % 4];
  if (jeito === 'x') { Object.assign(porta, { trancada: true, tabuas: s.inteiro(2, 4), marca: 'x' }); poca(q, x, z, porta.k, 0.8); for (const l of lados) if (q.cartaz(x + DX[l], z + DZ[l], porta.k, OPOSTO[porta.lado], 'cena.porta_x', { marca: 'x' })) break; if (q.dentroDeCasa(porta.x, porta.z, porta.k)) { q.ponto('ninho', porta.x + 0.5 - DX[porta.lado] * 2, porta.z + 0.5 - DZ[porta.lado] * 2, porta.k, { preso: true, quantos: s.inteiro(1, 3) }); } }
  else if (jeito === 'arrombada') { Object.assign(porta, { quebrada: true, aberta: true, sangue: 1 }); q.por('vidro_quebrado', x, z, porta.k, 0, {}, { sobre: true }); q.por('marca_arrasto', x, z, porta.k, porta.lado % 2, { sangue: 1 }, { sobre: true }); poca(q, x + DX[porta.lado], z + DZ[porta.lado], porta.k); }
  else if (jeito === 'cadeado') Object.assign(porta, { trancada: true, cadeado: true }); else if (jeito === 'bilhete') { Object.assign(porta, { trancada: s.chance(0.5) }); for (const l of lados) if (q.cartaz(x + DX[l], z + DZ[l], porta.k, OPOSTO[porta.lado], s.um(['cena.volto_ja', 'cena.fomos_para_o_alto', 'cena.mae_me_espera', 'cena.nao_bata']))) break; }
}
export { corpo, poca, DEGRAU, PISO };
