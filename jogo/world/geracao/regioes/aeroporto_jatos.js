// Jatos grandes de passageiro: não voam, mas se entra neles. Cabine a 3 m do chão (camada 1), com corredor, poltrona, copa, banheiro e a cabine de comando.
// a cresce para o nariz, b para a asa esquerda. Cabine: a de -13 a 12; entrada: 13 a 15; comando: 16 e 17.
import { H, JATOS, CAIDO, doJato, ladoDoJato } from './aeroporto_traco.js';
import { TAU, O, onda } from './obra.js';
import { PISO, TAM } from '../../tabelas.js';
const TAM_JATO = 26;
/** Móvel em coordenada do jato: r é o quarto de volta visto do nariz. Peça maior que uma célula acha o canto certo. */
function naCabine(L, j, k, t, a, b, r = 0, ex) { const R = (r + j.r) % 4, [w, d] = L.tam(t, r), c = [doJato(j, a, b), doJato(j, a + d - 1, b + w - 1)]; return L.por(t, Math.min(c[0][0], c[1][0]), Math.min(c[0][1], c[1][1]), k, R, ex); }
const sala = (L, pr, j, a0, a1, b0, b1, k, tipo, piso, muro = 'parede') => { const p = doJato(j, a0, b0), q = doJato(j, a1, b1), x = Math.min(p[0], q[0]), z = Math.min(p[1], q[1]), w = Math.abs(p[0] - q[0]) + 1, d = Math.abs(p[1] - q[1]) + 1; return L.sala(pr, x, z, w, d, k, tipo, piso, { muro, acab: 'cinza' }); };
const caixaDe = (j, a0, a1, b0, b1) => { const p = doJato(j, a0, b0), q = doJato(j, a1, b1); return { x0: Math.min(p[0], q[0]), z0: Math.min(p[1], q[1]), x1: Math.max(p[0], q[0]) + 1, z1: Math.max(p[1], q[1]) + 1 }; };
/** Porta numa célula do jato. l: 0 cauda, 1 asa esquerda, 2 nariz, 3 asa direita. */
const porta = (L, j, k, a, b, l, tipo, ex) => { const [x, z] = doJato(j, a, b); return L.porta(x, z, k, ladoDoJato(j, l), tipo, ex); };
const vao = (L, j, k, a, b, l) => { const [x, z] = doJato(j, a, b); L.vao(x, z, k, ladoDoJato(j, l)); };

/** Lista de passageiros do 1187 que o mapa conta: quem está em qual poltrona. null: ninguém, e o cinto está fechado. */
const NOMES = { voo1187: { '14A': 'Almerinda Prates', '14B': 'Tadeu Prates', '14C': null, '14D': 'Irene Falcão', '22B': 'Josué Lima' } };
/** Fileiras: duas poltronas, corredor, duas poltronas. Uma parte tem gente presa no cinto; a sim decide quem ainda se mexe. */
function fileiras(L, j, k, de, ate, { cheio = 0.4, id, primeira = 1, aberta = 0.2 }) {
  const s = L.o.sorteio, LETRAS = [[2, 'A'], [1, 'B'], [-1, 'C'], [-2, 'D']], postas = []; // primeiro todas as poltronas: um corpo sentado ocupa duas células e barraria a fila de trás
  for (let a = ate; a >= de; a--) for (const [b, letra] of LETRAS) { const lugar = `${primeira + (ate - a)}${letra}`, vazia = NOMES[id]?.[lugar] === null; if (naCabine(L, j, k, 'poltrona_aviao', a, b, 0, { variante: s.chance(aberta) ? 1 : (j.v ?? 0) % 2 ? 2 : 0, lugar, jato: id, ...(vazia ? { vazia14c: true } : {}) })) postas.push([a, b, lugar]); }
  for (const [a, b, lugar] of postas) { const [x, z] = doJato(j, a, b), ang = (j.r * TAU) / 4, quem = NOMES[id]?.[lugar]; if (quem === null) L.p.ponto('poltrona_vazia', x, z, k, { jato: id, lugar }); else if (quem || s.chance(cheio)) { if (!quem && s.chance(0.27)) L.p.ponto('passageiro', x, z, k, { jato: id, lugar, ang }); else if (quem || s.chance(0.55)) L.fixo('corpo', x, z, k, 0, { pose: 'volante', px: x + 0.5, pz: z + 0.5, ang, lugar, estado: 'podre', sangue: 0.25, arsenal: 'passageiro', ...(quem ? { nome: quem } : {}) }); } }
  for (let a = ate; a >= de; a--) if (s.chance(0.3)) naCabine(L, j, k, ['mala_fechada', 'jornal_velho', 'garrafas_vazias', 'roupa_espalhada', 'poca_sangue', 'sapato_perdido', 'mochila_largada', 'lixo_solto'][(s.n() * 8) | 0], a, 0, (s.n() * 4) | 0);
}
/** Escada encostada na porta: três passadas e o patamar. l: lado do avião em que ela está (1 esquerda, 3 direita). */
function escada(L, j, a, l, tipo = 0) { const f = l === 1 ? 1 : -1, [px, pz] = doJato(j, a, 3 * f), [ex, ez] = doJato(j, a, 6 * f), sobe = ladoDoJato(j, l === 1 ? 3 : 1); L.p.piso(px, pz, 1, H + 3, 'metal'); if (!L.p.dentro(ex, ez)) return; L.p.escada(ex, ez, 0, sobe, 'metal'); L.fixo('escada_aviao', ex, ez, 0, [2, 1, 0, 3][sobe], { variante: tipo }); for (const q of [0, 2]) { const w = ladoDoJato(j, q); L.p.parede(px, pz, 1, w, 'guarda_corpo'); } }

/** Um jato inteiro, parado. op: portas abertas, cheio (0 a 1), escadas [[a, lado]], id dos textos. */
export function jato(L, j, op) {
  const p = L.p, C = caixaDe(j, -13, 17, -2, 2); if (!L.toca(j.x - TAM_JATO, j.z - TAM_JATO, TAM_JATO * 2, TAM_JATO * 2)) return null; const s = L.o.sorteio;
  // turbinas e trem barram no chão; podem cair no setor vizinho
  for (const f of [1, -1]) { const R = j.r, [w, d] = L.tam('turbina_jato', R), [cx, cz] = doJato(j, 2, 6.4 * f); if (!(op.semMotor === f)) L.por('turbina_jato', Math.round(cx + 0.5 - w / 2), Math.round(cz + 0.5 - d / 2), 0, R, { variante: j.v }); const [tx, tz] = doJato(j, -2, 3 * f); L.por('trem_pouso', tx, tz, 0, R, { variante: 0 }); } { const [tx, tz] = doJato(j, 14, 0); L.por('trem_pouso', tx, tz, 0, j.r, { variante: 1 }); }
  if (!p.dentro(j.x, j.z)) return null;
  const pr = p.predio({ tipo: 'aviao', nome: 'mundo.nome.aviao_grande', ...C, base: H, pisos: 2, cobertura: 'casca', acab: 'cinza', estado: 'saqueada', renda: 2, regiao: 'cerrado', frente: 3, vazado: true, jato: j.id }); L.fixo('jato_casco', j.x, j.z, 0, j.r, { variante: j.v }); L.fixo('jato_teto', j.x, j.z, 0, j.r, { variante: j.v, fachada: pr.id });
  sala(L, pr, j, -13, 15, -2, 2, 1, 'cabine_aviao', 'carpete'); sala(L, pr, j, 16, 17, -1, 1, 1, 'comando_aviao', 'metal'); porta(L, j, 1, 16, 0, 0, 'porta_reforcada', op.comando || { trancada: true });
  // copa e banheiro na frente e atrás
  for (const [t, a, b, r, ex] of [['copa_aviao', 12, -2, 1], ['copa_aviao', 12, -1, 1], ['copa_aviao', 12, 2, 3], ['carrinho_servico', 13, -1, 1], ['copa_aviao', -13, 2, 0], ['copa_aviao', -13, 1, 0], ['vaso_sanitario', -13, -2, 0], ['pia_banheiro', -12, -2, 1], ['copa_aviao', -13, -1, 0]]) naCabine(L, j, 1, t, a, b, r, ex);
  naCabine(L, j, 1, 'painel_cabine', 17, -1, 2); for (const b of [-1, 1]) naCabine(L, j, 1, 'assento_piloto', 16, b, 0); fileiras(L, j, 1, -9, 11, { cheio: op.cheio ?? 0.4, id: j.id, primeira: op.primeira ?? 1 }); naCabine(L, j, 1, 'corpo', -11, 0, 0, { estado: 'podre' }); naCabine(L, j, 1, 'carrinho_servico', op.carrinho ?? 3, 0, 0);
  for (const [t, a, b] of op.coisas || []) naCabine(L, j, 1, t, a, b, (s.n() * 4) | 0);
  porta(L, j, 1, 14, 2, 1, 'porta_metal', op.frente || { aberta: true }); if (op.direita) porta(L, j, 1, 14, -2, 3, 'porta_metal', op.direita); if (op.tras) porta(L, j, 1, -12, op.tras.lado === 3 ? -2 : 2, op.tras.lado, 'porta_metal', op.tras.porta || { aberta: true });
  for (const [a, l, t] of op.escadas || []) escada(L, j, a, l, t); if (op.bilhete) { const [a, b, textoId] = op.bilhete; naCabine(L, j, 1, 'bilhete', a, b, 0, { textoId }); }
  { const [x, z] = doJato(j, 0, 0); p.ponto('lugar', x, z, 1, { id: `jato_${j.id}`, nome: `mundo.nome.jato_${j.id}` }); } return pr;
}
export function jatosDoPatio(L) {
  const [A, B, C, D] = JATOS;
  jato(L, A, { cheio: 0.3, comando: { trancada: false }, tras: { lado: 1 }, escadas: [[-12, 1, 0]], coisas: [['mala_aberta', 14, 0], ['mochila_largada', 15, 1]], bilhete: [15, -1, 'aeroporto.bilhete.portao1'] });
  jato(L, B, { cheio: 0.62, frente: { trancada: true }, tras: { lado: 3, porta: { aberta: true } }, coisas: [['corpo', 13, 0], ['cortina_plastica', 9, 0]], bilhete: [14, 0, 'aeroporto.bilhete.portao2'] }); { const [x, z] = doJato(B, -12, -3); if (L.p.dentro(x, z)) { const l = ladoDoJato(B, 3); L.p.escada(...doJato(B, -12, -6), 0, ladoDoJato(B, 1), 'metal'); L.p.piso(x, z, 1, H + 3, 'metal'); L.fixo('escada_aviao', ...doJato(B, -12, -6), 0, [2, 1, 0, 3][ladoDoJato(B, 1)], { variante: 1 }); void l; } }
  jato(L, C, { cheio: 0.18, direita: { aberta: true }, coisas: [['maca', 6, 0], ['soro', 7, 2], ['corpo_ensacado', -10, 0]], bilhete: [13, 1, 'aeroporto.bilhete.portao3'] });
  jato(L, D, { cheio: 0.72, primeira: 4, carrinho: -4, frente: { trancada: true, tabuas: 2 }, tras: { lado: 3, porta: { trancada: false } }, escadas: [[14, 1, 0]], coisas: [['mala_fechada', 13, 1], ['boneca_pano', 4, 0]], bilhete: [15, 0, 'aeroporto.bilhete.voo1187'] }); naCabine(L, D, 1, 'bilhete', -11, 1, 0, { textoId: 'aeroporto.bilhete.cintos' }); { const [x, z] = doJato(D, -12, -3); if (L.p.dentro(x, z)) { L.p.escada(...doJato(D, -12, -6), 0, ladoDoJato(D, 1), 'metal'); L.p.piso(x, z, 1, H + 3, 'metal'); L.fixo('escada_aviao', ...doJato(D, -12, -6), 0, [2, 1, 0, 3][ladoDoJato(D, 1)], { variante: 0 }); } }
}
/** Terra que o avião rasgou: a vala da barriga no meio, um risco de motor de cada lado e o barro empurrado nas beiras. Fundo raso: dá para atravessar a pé. */
function sulcos(L) {
  const { o } = L, { c0, ocup, x0, z0 } = o; for (let z = Math.max(z0, 4494); z < Math.min(z0 + TAM, 4561); z++) for (let x = Math.max(x0, 1054); x < Math.min(x0 + TAM, 1088); x++) {
    const i = (z - z0) * TAM + x - x0; if (ocup[i] === O.AGUA) continue; const v = z > 4527 ? 1 : 0.2, d = Math.abs(x - 1070.5 - Math.sin(z / 9) * 0.8), larg = 3.4 + onda(x / 3, z / 5, 90) * 2.2, motor = Math.min(Math.abs(d - 7), 9) + onda(x / 2, z / 4, 91) * 1.1, risco = z > 4530 && motor < 1.3;
    if (d < larg) { c0.piso[i] = PISO.terra; c0.altura[i] = H - 0.42 * v * (1 - (d / larg) ** 2); } else if (d < larg + 1.6) { c0.piso[i] = PISO.terra; c0.altura[i] = H + 0.26 * v * (0.5 + onda(x / 2, z / 2, 93)); } else if (risco) { c0.piso[i] = PISO.terra; c0.altura[i] = H - 0.24 * v; } else if (d < 13 && onda(x / 4, z / 5, 94) > 0.45 + d * 0.025) c0.piso[i] = PISO.terra; else continue; if (ocup[i] === O.LIVRE) ocup[i] = O.PATIO;
  }
}
/** O que passou direto pelo fim da pista: frente de barriga no chão, cauda e asa para trás, pedaço pela pista inteira. */
export function jatoCaido(L) {
  const j = CAIDO, p = L.p, s = L.o.sorteio; if (!L.toca(1030, 4488, 110, 130)) return; const C = caixaDe(j, -9, 13, -2, 2);
  // sulco de terra que a barriga abriu, da pista até onde parou
  sulcos(L);
  if (p.dentro(j.x, j.z)) {
    const pr = p.predio({ tipo: 'aviao', nome: 'mundo.nome.aviao_caido', ...C, base: H + 0.6, pisos: 1, cobertura: 'casca', acab: 'queimado', estado: 'queimada', renda: 2, regiao: 'cerrado', frente: 2, jato: 'caido' }); L.fixo('jato_caido', j.x, j.z, 0, j.r); L.fixo('jato_caido_teto', j.x, j.z, 0, j.r, { fachada: pr.id }); sala(L, pr, j, -9, 11, -2, 2, 0, 'cabine_aviao', 'carpete'); sala(L, pr, j, 12, 13, -1, 1, 0, 'comando_aviao', 'metal'); porta(L, j, 0, 12, 0, 0, 'porta_reforcada', { aberta: true, quebrada: true }); for (const b of [-1, 0, 1]) vao(L, j, 0, -9, b, 0); porta(L, j, 0, 10, 2, 1, 'porta_metal', { aberta: true });
    naCabine(L, j, 0, 'painel_cabine', 13, -1, 2); for (const b of [-1, 1]) naCabine(L, j, 0, 'assento_piloto', 12, b, 0); naCabine(L, j, 0, 'corpo', 11, 0, 0, { estado: 'podre' }); for (const [t, a, b, r] of [['copa_aviao', 9, -2, 1], ['copa_aviao', 9, -1, 1], ['carrinho_servico', 8, 0, 1]]) naCabine(L, j, 0, t, a, b, r); fileiras(L, j, 0, -7, 7, { cheio: 0.4, id: 'caido', aberta: 0.6 }); { const [x, z] = doJato(j, 11, -1); L.por('bilhete', x, z, 0, 0, { textoId: 'aeroporto.bilhete.caido' }); }
    p.ponto('lugar', j.x, j.z, 0, { id: 'jato_caido', nome: 'mundo.nome.aviao_caido' }); L.horda(j.x + 6, j.z + 12, 0, 6); p.ponto('bicho', j.x - 12, j.z + 6, 0, { especie: 'urubu', qtd: 6 });
  }
  L.fixo('jato_caido_cauda', 1090, 4546, 0, 1); L.fixo('asa_jato_caida', 1098, 4522, 0, 1); L.fixo('turbina_jato', 1052, 4540, 0, 1, { variante: 3 }); L.fixo('trem_pouso', 1084, 4572, 0, 1);
  // o que ficou na pista: tem que sair antes de qualquer decolagem
  for (const [x, z, v] of [[1066, 4572, 0], [1074, 4584, 1], [1086, 4590, 2], [1070, 4604, 0], [1080, 4618, 1], [1088, 4640, 2], [1068, 4652, 1], [1076, 4676, 0]]) L.por('destrocos_aviao', x, z, 0, v, { variante: v, pista: true });
  L.espalhar(1060, 4530, 36, 70, 0, 26, ['mala_aberta', 'roupa_espalhada', 'corpo', 'mala_fechada', 'sapato_perdido', 'cinzas', 'corpo', 'poca_sangue', 'entulho', 'mala_fechada', 'jornal_velho', 'mancha_oleo']); void s;
}
