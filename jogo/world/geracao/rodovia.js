// A BR-103 no chão: asfalto, remendo, buraco, acostamento, canteiro, mureta, defensa, placas, marco de quilômetro, telefone, radar e ponto de ônibus. As cenas ficam em rodovia_cenas.js; a tinta da pista é desenhada em render/rodovia_tinta.js.
// Tudo com sorteio próprio: nada daqui muda o número do que as outras partes do setor já sorteavam.
import { TAM, PISO } from '../tabelas.js';
import { O, onda, dado, TAU } from './regioes/obra.js';
import { Sorteio, mistura } from '../../core/sementes.js';
import { forma, curvaEm, kmDe, volta, distancias, sPerto, ABERTURA } from './rodovia_forma.js';
import { PLACAS_RODOVIA, placaDeDistancia } from '../rodovia_placas.js';
import { cenasDaBR, livreDeCena } from './rodovia_cenas.js';
const LADO = TAM + 12, MARGEM = 6; const lista = (...l) => { const a = new Uint8Array(256); for (const v of l) a[v] = 1; return a; };
export const BEIRA = { aceita: lista(O.LIVRE, O.CALCADA), desnivel: 1.8 }, NO_CANTEIRO = { aceita: lista(O.PATIO, O.CALCADA, O.LIVRE, O.PISTA), desnivel: 1.2 };
/** Quais trechos de linha passam pelo setor: { l, s0, s1 }. */
export function* trechosDaBR(obra, folga = 12) { for (const l of obra.terreno.linhas) { if (!l.via.br) continue; let ini = -1; for (let i = 0; i < l.xs.length; i++) { const d = l.xs[i] > obra.x0 - folga && l.xs[i] < obra.x0 + TAM + folga && l.zs[i] > obra.z0 - folga && l.zs[i] < obra.z0 + TAM + folga; if (d && ini < 0) ini = i; if ((!d || i === l.xs.length - 1) && ini >= 0) { yield { l, s0: l.c[ini], s1: l.c[Math.max(ini, d ? i : i - 1)] }; ini = -1; } } } }
const noSetor = (o, x, z) => x >= o.x0 && z >= o.z0 && x < o.x0 + TAM && z < o.z0 + TAM;
/** Ponto da via, com o lado: lat positivo é a direita de quem volta (s caindo). */
export function em(obra, l, s, lat = 0) { const p = obra.terreno.naVia(l.id, s); return { x: p.x + Math.cos(p.ang) * lat, z: p.z - Math.sin(p.ang) * lat, ang: p.ang, h: p.altura }; }
export const emTunel = (l, s, folga = 0) => l.tuneis.some((t) => s > t.s0 - folga && s < t.s1 + folga);
export const emPonte = (l, s, folga = 0) => l.viadutos.some((v) => Math.abs(v.s - s) < 92 + folga) || (l.vaos || []).some((v) => s > v.s0 - folga && s < v.s1 + folga);
/** Quem é da estrada nova (feita por esta equipe) e quem é rodovia antiga que virou BR no mapa novo. */
export const nova = (l) => l.id.startsWith('br_');
/** Estrada estreita que desce da BR (a da praia) e as alças dos trevos: têm 6 a 8 m entre barrancos e não há por onde desviar. */
export const alca = (l) => l.id.startsWith('alca_'), ramal = (l) => l.id === 'ramal_praia' || alca(l);

// ---- chão -------------------------------------------------------------------------------------------------------
/** O que sobrou do lado que caiu da ponte: a laje desce até a água dos dois lados do rombo. Devolve quantos metros ela baixou. */
export function quedaDaPonte(l, s, lado, d) { for (const v of l.vaos || []) { const c = v.cai; if (!c || lado !== c.lado || d < 1 || s <= c.s0 || s >= c.s1) continue; return Math.min(6, Math.min(s - c.s0, c.s1 - s) * 0.55); } return 0; }
/** Piso de uma célula da BR. */
export function pisoDaBR(l, d, s, x, z, sem, lado, obraDeArte = false) {
  const f = forma(l, s), g = onda(x / 7, z / 7, sem + 11), fino = onda(x / 2.4, z / 2.4, sem + 23); if (d < f.c) return obraDeArte ? 'cimento' : g > 0.66 ? 'terra' : g > 0.36 ? 'grama_seca' : 'grama';
  if (d > f.m) return obraDeArte ? 'cimento' : g > 0.6 ? 'terra' : g > 0.34 ? 'grama_seca' : fino > 0.6 ? 'brita' : 'terra';
  if (d > f.b + 0.35) return !obraDeArte && d > f.m - 1 && fino + g > 1.35 ? 'grama_seca' : g > 0.8 ? 'cimento' : 'asfalto_velho'; // acostamento, com o mato entrando pela beira
  const faixa = Math.floor(((d - f.c) / FAIXA_M) | 0) * lado, bloco = Math.floor((s + dado(faixa + 40, l.n, 71) * 30) / 17), r = dado(bloco, faixa + 9, sem + 31); // remendo: um pedaço inteiro da faixa refeito, com corte reto
  if (r < 0.09) return 'asfalto_velho'; return g > 0.88 ? 'asfalto_velho' : 'asfalto';
}
const FAIXA_M = 3.5;
/** Uma célula da pista no chão (camada 0). Devolve a ocupação dela. */
export function pintarCelula(obra, l, i, d, s, lado, x, z) { const f = forma(l, s); obra.c0.piso[i] = PISO[pisoDaBR(l, d, s, x, z, obra.semente, lado)]; return d < f.c ? O.PATIO : d > f.m ? O.CALCADA : O.PISTA; }

// ---- mobília ----------------------------------------------------------------------------------------------------
const giroReto = (a) => ((Math.round(a / (TAU / 4)) % 4) + 4) % 4;
/** Objeto virado para o rumo exato da estrada: r é o quarto de volta mais perto e giro o resto; fx e fz acertam o ponto dentro da célula. */
export function virado(e, rumo) { const r = giroReto(rumo), x = Math.floor(e.x), z = Math.floor(e.z); let g = rumo - Math.round(rumo / (TAU / 4)) * (TAU / 4); return { x, z, r, giro: Math.round(g * 1000) / 1000 }; }
/** Fincar na beira. lado: +1 ou -1 (lat); de frente para quem vem por aquele lado. */
export function fincar(obra, l, s, lat, tipo, extra, op = BEIRA, k = 0) { const e = em(obra, l, s, lat); if (!noSetor(obra, Math.floor(e.x), Math.floor(e.z))) return null; const v = virado(e, lat < 0 ? e.ang + TAU / 2 : e.ang); return obra.por(tipo, v.x, v.z, v.r, { giro: v.giro, ...extra }, op); }
/** Fila contínua de peças de 1 m ao longo da via: defensa, mureta. Uma peça por célula, no lugar exato. */
export function fileira(obra, l, s0, s1, lat, tipo, { extra, op = BEIRA, k = 0, pula, gira = 0 } = {}) {
  let ante = -1; for (let u = Math.ceil(s0 * 2) / 2; u < s1; u += 0.5) { if (pula?.(u)) continue; const q = typeof lat === 'function' ? lat(u) : lat; if (q === null) continue; const e = em(obra, l, u, q), x = Math.floor(e.x), z = Math.floor(e.z), c = x * 8192 + z; if (c === ante || !noSetor(obra, x, z)) continue; ante = c;
    // o pé da peça fica na linha certa, no ponto dela mais perto do meio da célula
    const dx = x + 0.5 - e.x, dz = z + 0.5 - e.z, ao = dx * Math.sin(e.ang) + dz * Math.cos(e.ang), px = e.x + Math.sin(e.ang) * ao, pz = e.z + Math.cos(e.ang) * ao; const v = virado(e, e.ang + TAU / 4 + gira); const dados = { giro: v.giro, fx: Math.round((px - x - 0.5) * 100) / 100, fz: Math.round((pz - z - 0.5) * 100) / 100, ...(typeof extra === 'function' ? extra(u) : extra) };
    if (k) { obra.planta.objeto(tipo, x, z, k, v.r, dados); } else obra.por(tipo, x, z, v.r, dados, op); }
}
/** Tudo o que se finca na BR deste setor. Chamada por mobiliarVias, antes dos lugares e das regiões. */
export function mobiliarBR(obra) {
  if (!obra.ctx.dados['balance/rodovia']) return; const guarda = obra.sorteio, base = mistura(String(obra.ctx.semente), 'rodovia', obra.sx, obra.sz); for (const t of trechosDaBR(obra, 42)) { obra.sorteio = new Sorteio(mistura(base, 'cena', t.l.id)); cenasDaBR(obra, t); } for (const t of trechosDaBR(obra)) { obra.sorteio = new Sorteio(mistura(base, 'br', t.l.id)); if (nova(t.l)) { separar(obra, t); defensas(obra, t); } sinalizar(obra, t); if (nova(t.l)) { beira(obra, t); trafego(obra, t); } } obra.sorteio = guarda; fechar(obra);
}
/** A pista e o canteiro da estrada nova ficam reservados: o que as outras partes do setor espalham (caixote, tanque, tronco) não cai no meio de quem vem a 100 por hora. O que há na pista é o que esta equipe pôs. */
function fechar(obra) { const f = obra.terreno.ficha(obra.sx, obra.sz), L = obra.terreno.linhas; for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) { const i = z * TAM + x, oc = obra.ocup[i]; if (oc !== O.PISTA && oc !== O.PATIO && oc !== O.DETALHE) continue; const n = f.via[(z + MARGEM) * LADO + x + MARGEM]; if (n >= 0 && L[n].via.br) obra.ocup[i] = O.CARRO; } fecharRamal(obra, f, L); }
/** No ramal e nas alças a faixa do meio fica livre de coisa dura (o entulho vai para a beira) e a mata não nasce encostada no asfalto. */
function fecharRamal(obra, f, L) {
  const doRamal = (x, z) => { const a = x + MARGEM, b = z + MARGEM; if (a < 0 || b < 0 || a >= LADO || b >= LADO) return -1; const j = b * LADO + a, n = f.via[j]; return n >= 0 && ramal(L[n]) ? f.vd[j] : -1; };
  if (!L.some((l) => ramal(l))) return; for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) { const i = z * TAM + x, oc = obra.ocup[i], d = doRamal(x, z); if (d >= 0) { if ((oc === O.PISTA || oc === O.PATIO || oc === O.DETALHE) && d < 2.8) obra.ocup[i] = O.CARRO; continue; } if (oc !== O.LIVRE) continue; let perto = false; for (let q = 1; q < 3 && !perto; q++) perto = doRamal(x + q, z) >= 0 || doRamal(x - q, z) >= 0 || doRamal(x, z + q) >= 0 || doRamal(x, z - q) >= 0; if (perto) obra.ocup[i] = O.CARRO; }
}
/** Canteiro: mureta de concreto perto de cidade, trevo e ponte; no resto, capim, arbusto e árvore torta. */
function separar(obra, { l, s0, s1 }) {
  if (!l.via.canteiro) return; const B = obra.ctx.dados['balance/rodovia'], s = obra.sorteio; const mureta = (u) => emPonte(l, u, 26) || (l.via.br && B.mureta.some((m) => m.via === l.id && u > sPerto(l, m.de) && u < sPerto(l, m.ate))); const fecha = (u) => forma(l, u).c > 0.7;
  const noCorpo = (u) => l.viadutos.some((v) => Math.abs(v.s - u) < 92 && alto(obra, l, u)) || (l.vaos || []).some((v) => u > v.s0 && u < v.s1); const fura = (u) => (l.vaos || []).some((v) => v.cai && ((u > v.cai.s0 - 50 && u < v.cai.s0 - 9) || (u > v.cai.s1 + 9 && u < v.cai.s1 + 50))); /* 41 m sem mureta de cada lado da queda: dá para um caminhão trocar de pista sem parar */
  const falha = (u) => dado(Math.floor(u / 40), l.n, 611) < 0.16 && u % 40 < 5; // mureta estourada por uma batida: dá para passar para o outro lado
  fileira(obra, l, s0, s1, 0, 'mureta_br', { op: NO_CANTEIRO, pula: (u) => !mureta(u) || !fecha(u) || noCorpo(u) || falha(u), extra: (u) => ({ variante: dado(Math.floor(u), l.n, 612) < 0.12 ? 1 + ((u | 0) % 2) : 0 }) });
  fileira(obra, l, s0, s1, 0, 'mureta_br', { k: 1, pula: (u) => !fecha(u) || !noCorpo(u) || fura(u), extra: { variante: 0 } });
  for (let u = Math.ceil(s0 / 3) * 3; u < s1; u += 3) { if (mureta(u) || !fecha(u)) continue; const e = em(obra, l, u + s.n() * 2, (s.n() - 0.5) * 2), x = Math.floor(e.x), z = Math.floor(e.z); if (obra.o(x, z) !== O.PATIO) continue; const q = s.n(); if (q < 0.34) obra.largar('capim', x, z); else if (q < 0.4) obra.largar('arbusto', x, z); else if (q < 0.43) obra.largar(s.um(['pneu_solto', 'lixo_solto', 'pedra_pequena', 'garrafas_vazias', 'corpo_animal']), x, z); }
}
/** A pista está no tabuleiro (camada 1) neste ponto do viaduto? */
export function alto(obra, l, u) { const e = em(obra, l, u, 0); return e.h - obra.h(Math.floor(e.x), Math.floor(e.z)) > 1.2; }
/** Defensa metálica: do lado de fora das curvas, no aterro alto e na chegada da ponte. Some em pedaços onde alguém já passou direto. */
function defensas(obra, { l, s0, s1 }) {
  for (const lado of [-1, 1]) fileira(obra, l, s0, s1, (u) => lado * (forma(l, u).m + 1.2), 'defensa', { extra: (u) => ({ variante: dado(Math.floor(u / 3), l.n, 621) < 0.1 ? 1 : 0 }), pula: (u) => {
    if (emTunel(l, u, 2) || cruza(obra, l, u, lado) || !livreDeCena(l, u, lado)) return true; const c = curvaEm(l, u), fora = c * lado < -1 / 900, q = em(obra, l, u, lado * (forma(l, u).m + 8)), alta = em(obra, l, u, 0).h - obra.h(Math.floor(q.x), Math.floor(q.z)) > 1.7, perto = emPonte(l, u, 34); return !(fora || alta || perto) || onda(u / 11, lado * 5 + l.n, 622) > 0.84; } });
}
/** Outra via encosta na BR deste lado? Então a beira fica aberta. */
export function cruza(obra, l, u, lado, folga = 5) { const m = forma(l, u).m; for (const d of [2, 7]) { const e = em(obra, l, u, lado * (m + d)); for (const a of [-folga, 0, folga]) { const x = e.x + Math.sin(e.ang) * a, z = e.z + Math.cos(e.ang) * a, v = obra.terreno.via(x, z); if (v && v.id !== l.id) return true; } } return false; }
/** Placas, quilômetro, telefone e radar. Vale para a BR inteira, velha e nova. */
function sinalizar(obra, { l, s0, s1 }) {
  const D = obra.ctx.dados, B = D['balance/rodovia'], P = B.placas, livre = (u, r = 6) => u > 8 && u < l.comprimento - 8 && !emTunel(l, u, r) && !emPonte(l, u, r);
  const pe = (u, lado, tipo, extra, off = 1.9) => { if (!livre(u) || cruza(obra, l, u, lado, 2)) return null; for (const a of [0, 3, -3, 6, -6]) { const o = fincar(obra, l, u + a, lado * (forma(l, u).m + off), tipo, extra); if (o) return o; } return null; };
  // marco de quilômetro: um a cada mil metros da volta, dos dois lados
  for (const t of volta(D)) { if (t.l.id !== l.id) continue; for (let km = Math.ceil(t.km0 / 1000); km * 1000 <= t.km0 + t.ate - t.de; km++) { const s = t.sobe > 0 ? t.de + km * 1000 - t.km0 : t.ate - (km * 1000 - t.km0); if (s < s0 - 4 || s > s1 + 4) continue; for (const lado of [-1, 1]) pe(s, lado, 'marco_km', { variante: km }, 1.5); } }
  const cada = (passo, fase, fn) => { for (let k = Math.floor((s0 - fase) / passo); k * passo + fase <= s1; k++) { const u = k * passo + fase; if (u >= s0 && u < s1) fn(u, k); } };
  // placa verde de cidade: a distância é a medida de verdade, pela estrada
  for (const lado of [-1, 1]) cada(P.cidade_m, lado > 0 ? 310 : 520, (u) => { const v = placaDeDistancia(D, distancias(D, l.id, u, lado < 0 ? 1 : -1)); if (v >= 0) pe(u, lado, 'placa_br', { variante: v }, 3.4); });
  // escudo com o número da estrada, velocidade, curva, bicho
  for (const lado of [-1, 1]) { cada(P.escudo_m, lado > 0 ? 90 : 640, (u) => pe(u, lado, 'placa_rodovia', { variante: PLACAS_RODOVIA.br })); cada(P.velocidade_m, lado > 0 ? 420 : 170, (u) => pe(u, lado, 'placa_rodovia', { variante: l.via.canteiro ? PLACAS_RODOVIA.cem : PLACAS_RODOVIA.oitenta })); cada(P.bicho_m, lado > 0 ? 760 : 1180, (u) => pe(u, lado, 'placa_rodovia', { variante: dado(u, l.n, 631) < 0.5 ? PLACAS_RODOVIA.boi : PLACAS_RODOVIA.capivara })); }
  for (let u = Math.ceil(s0 / 12) * 12; u < s1; u += 12) { const c = curvaEm(l, u, 40), antes = curvaEm(l, u - 40, 40), depois = curvaEm(l, u + 40, 40), forte = 1 / 420; if (Math.abs(c) > forte && Math.abs(antes) <= forte) pe(u - 46, -1, 'placa_rodovia', { variante: c < 0 ? PLACAS_RODOVIA.curva_d : PLACAS_RODOVIA.curva_e }); if (Math.abs(c) > forte && Math.abs(depois) <= forte) pe(u + 46, 1, 'placa_rodovia', { variante: c < 0 ? PLACAS_RODOVIA.curva_e : PLACAS_RODOVIA.curva_d }); if (Math.abs(c) > 1 / 260 && u % 24 === 0) pe(u, c > 0 ? -1 : 1, 'placa_rodovia', { variante: PLACAS_RODOVIA.marcador }, 2.2); }
  if (!nova(l)) return; for (const lado of [-1, 1]) cada(P.telefone_m, lado > 0 ? 260 : 900, (u) => pe(u, lado, 'telefone_sos', undefined, 1.8)); cada(P.radar_m, 700, (u, k) => pe(u, k % 2 ? 1 : -1, 'radar_br', undefined, 1.6));
}
/** Mato, lixo e pedaço de pneu no acostamento; buraco e rachadura na pista (tudo miúdo: carro passa por cima). */
function beira(obra, { l, s0, s1 }) {
  const s = obra.sorteio; for (let u = Math.ceil(s0); u < s1; u += 2) { if (emTunel(l, u, 3)) continue; const f = forma(l, u); if (!emPonte(l, u, 2)) for (const lado of [-1, 1]) if (s.chance(0.5)) { const e = em(obra, l, u + s.n() * 2, lado * (f.m + 0.3 + s.n() * 2.4)), x = Math.floor(e.x), z = Math.floor(e.z); if (obra.o(x, z) === O.CALCADA || obra.o(x, z) === O.LIVRE) obra.largar(s.porPeso(MATO), x, z, s.inteiro(0, 3)); }
    if (s.chance(0.16) && !emPonte(l, u, 2)) { const e = em(obra, l, u, (s.n() * 2 - 1) * f.m), x = Math.floor(e.x), z = Math.floor(e.z); if (obra.o(x, z) === O.PISTA) obra.largar(s.porPeso(NA_PISTA), x, z, s.inteiro(0, 3)); } }
}
const MATO = { capim: 60, arbusto: 7, lixo_solto: 6, folhas_secas: 5, garrafas_vazias: 4, pneu_solto: 2, pedra_pequena: 5, saco_lixo: 1.5, corpo_animal: 0.5, sapato_perdido: 0.7 };
const NA_PISTA = { mato_rachadura: 30, rachadura: 24, buraco_asfalto: 10, mancha_oleo: 12, marca_pneu: 9, folhas_secas: 6, pneu_solto: 2, vidro_quebrado: 3, lixo_solto: 3, sapato_perdido: 1 };
/** Carro largado aqui e ali, quase sempre no acostamento: a pista de dentro fica livre para correr. */
function trafego(obra, { l, s0, s1 }) {
  const B = obra.ctx.dados['balance/rodovia'].trafego, s = obra.sorteio; for (let k = Math.ceil(s0 / 23); k * 23 < s1; k++) for (const lado of [-1, 1]) { const u = k * 23 + s.n() * 6; if (emTunel(l, u, 9) || emPonte(l, u, 14) || !livreDeCena(l, u, lado) || cruza(obra, l, u, lado, 9)) continue; if (dado(k * 2 + (lado > 0 ? 1 : 0), l.n, 641) > B.chance * (0.3 + onda(u / 130, l.n + lado, 642) * 1.5)) continue;
    const f = forma(l, u), fora = s.chance(B.no_acostamento), lat = fora ? f.b + 1.5 : f.b - 1.7, e = em(obra, l, u, lado * lat); if (!noSetor(obra, Math.floor(e.x), Math.floor(e.z))) continue; const q = s.n(); obra.carro(s.porPeso(B.frota), e.x, e.z, e.ang + (lado > 0 ? TAU / 2 : 0) + (s.n() - 0.5) * (fora ? 0.16 : 0.5), q < 0.08 ? 'queimado' : q < 0.2 ? 'batido' : q < 0.34 ? 'depenado' : 'abandonado'); }
}
export { kmDe, ABERTURA, LADO, MARGEM, noSetor, giroReto };
