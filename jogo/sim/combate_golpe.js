// Combate: o movimento. Preparo, impacto e recuo de golpe, empurrão, chute, finalização, porta e móvel; arco, parede, vários alvos, lâmina presa, desgaste.
import { limitar, giro, anguloPara } from '../core/contas.js';
import { t } from '../core/texto.js';
import { caiu, GRAU, especie, ehGente, familia, noChao, fichaDaArma, itemDeBater, nivel, folego, gastarFolego, cansaco, cansar, fatores, panico, dor, semBraco, duasMaos, protecao, claro, chuvaEm, chanceDeEscorregar, barreira, pelasCostas, sortearParte, angDe, tiraDaMao, vesteAlgo } from './combate_base.js';
import { ferir, respingar, derrubar, impulso, pose } from './combate_corpo.js';

const fator = (c, ser, id) => (ser === c.sim.jogador ? c.sim.habilidades.fator?.(id) ?? 1 : 1);
const mao = (ser) => (ser.aparencia?.faltando?.includes('braco_d') ? 'e' : 'd');
/** Motivo que impede este ser de lutar agora, ou null. */
export function impedido(c, ser) {
  if (!ser.vivo) return t('combate.motivo.morto'); if (ser.dormindo) return t('combate.motivo.dormindo'); if (ser.escondido) return t('ameaca.motivo.escondido'); if (c.sim.saude.desmaiado?.(ser)) return t('combate.motivo.desmaiado'); if (ser.veiculo) return t('combate.motivo.veiculo'); if (ser.pulo || ser.caindo) return t('combate.motivo.no_ar'); return null;
}
/** Tempo e força deste corpo com esta ficha. */
function esforco(c, ser, d, forte) {
  const G = c.B.golpe, f = fatores(c, ser), cans = cansaco(c, ser), fol = folego(c, ser), n = nivel(c, ser, d.maos === 0 ? 'maos' : d.tipo); let forca = f.forca * (1 - G.cansaco_forca * cans), tempo = (1 / Math.max(0.3, f.acao || 1)) * (1 + G.cansaco_tempo * cans) * (1 - G.nivel_tempo * n); const semFolego = fol < G.sem_folego.limite;
  if (semFolego) { forca *= G.sem_folego.forca; tempo *= G.sem_folego.tempo; } if (d.peso > 1) tempo *= 1 + (d.peso - 1) * G.inercia * limitar(1.4 - f.forca, 0.2, 1); if (d.maos === 2 && !duasMaos(ser, itemDeBater(c, ser))) { forca *= G.uma_mao.dano; tempo *= G.uma_mao.tempo; }
  forca *= 1 + G.nivel_dano * n; if (forte) forca *= G.forte.dano; return { forca, tempo, n, semFolego };
}
function gastar(c, ser, d, mult) { const C = c.B.cansaco, n = nivel(c, ser, d.maos === 0 ? 'maos' : d.tipo); gastarFolego(c, ser, (d.folego * mult) / (1 + c.B.golpe.nivel_folego * n)); cansar(c, ser, ((C.base + d.peso * C.por_quilo) * mult) / (1 + C.nivel * n)); }
/** O corpo mais perto na direção do golpe. */
function naFrente(c, ser, ang, alcance, abre) { let melhor = null, nota = Infinity; for (const s of c.sim.seres()) { if (s === ser || !s.vivo) continue; const dx = s.x - ser.x, dz = s.z - ser.z, d = Math.hypot(dx, dz); if (d > alcance + (s.r || 0.28) || Math.abs((s.y || 0) - (ser.y || 0)) > c.B.golpe.alcance_altura) continue; const a = Math.abs(giro(ang, anguloPara(dx, dz))); if (a > abre) continue; const v = d + a * 0.5; if (v < nota) { nota = v; melhor = s; } } return melhor; }

// ---- começar ----------------------------------------------------------------------------------------------------
/** op: { ang, forte?, parte? } */
export function golpear(c, ser, op) {
  const ruim = impedido(c, ser); if (ruim) return ruim; if (caiu(c, ser)) return t('combate.motivo.caido'); const G = c.B.golpe, atual = c.golpes.get(ser.id);
  if (atual) { atual.fila = { ...op, em: c.sim.segundos }; return null; } if (semBraco(ser, 'e') && semBraco(ser, 'd')) return t('combate.motivo.sem_bracos');
  const item = itemDeBater(c, ser), d = fichaDaArma(c, item ? item.tipo : 'maos_vazias'); const preso = ser === c.sim.jogador && !!ser.agarrado; if (preso && !d.curta) return t('combate.motivo.sem_espaco');
  const forte = !!op.forte && !preso, ang = (Number.isFinite(op.ang) ? op.ang : ser.ang) + c.sorteio.sino() * G.tremor * panico(c, ser); const E = esforco(c, ser, d, forte); const frente = naFrente(c, ser, ang, d.alcance + 0.15, 0.7); const baixo = !!frente && noChao(c, frente);
  const modo = preso ? 'estocada' : baixo || (forte && d.tipo !== 'perfura') ? 'cima' : 'normal'; const preparo = d.preparo * E.tempo * (forte ? G.forte.preparo : 1) * (modo === 'cima' ? G.cima.preparo : 1) * (op.encadeado ? G.encadeia : 1), recuo = d.recuo * E.tempo * (forte ? G.forte.recuo : 1);
  const lado = op.encadeado && op.lado === 'd' ? 'e' : 'd'; const acao = modo === 'cima' ? 'golpe_cima' : `golpe_${d.tipo}`;
  const g = { ser, item, d, modo, forte, ang, parte: op.parte || null, t: 0, preparo, dur: preparo + recuo, feito: false, forca: E.forca * (modo === 'cima' && !forte ? G.cima.dano : 1), n: E.n, lado, acao, fila: null };
  c.comecarGolpe(ser, g); pose(ser, acao, g.dur, { arma: item?.tipo ?? null, lado, forca: forte ? 1 : 0.6, impacto: preparo / g.dur }); gastar(c, ser, d, forte ? G.forte.folego : 1); if (E.semFolego && ser === c.sim.jogador) c.pensar('sem_folego', 'corpo', 9); return null;
}
export function passoGolpes(c, dt) {
  for (const [id, g] of c.golpes) {
    const s = g.ser; if (!s.vivo) { c.golpes.delete(id); continue; } g.t += dt; if (!g.feito || g.modo === 'finalizar') s.ang = g.ang; if (s.vel > 0 && !g.solto) s.vel = Math.min(s.vel, g.forte ? c.B.golpe.freio_forte : g.freio ?? c.B.golpe.freio);
    if (g.passo) { g.passo(dt); if (c.golpes.get(id) !== g) continue; } else if (!g.feito && g.t >= g.preparo) { g.feito = true; g.impacto ? g.impacto(g) : impacto(c, g); if (c.golpes.get(id) !== g) continue; }
    if (g.t >= g.dur) { c.golpes.delete(id); const q = g.fila; if (q && c.sim.segundos - q.em < c.B.golpe.fila) { const { em, ...op } = q; const r = golpear(c, s, { ...op, encadeado: true, lado: g.lado }); if (r && s === c.sim.jogador) c.sim.eventos.emitir('comando:negado', { nome: 'Atacar', args: op, motivo: r }); } }
  }
}
/** Movimento simples com um instante de impacto: empurrão, chute, porta, coice de bicho. */
export function mover(c, ser, { acao, preparo, recuo, ang, impacto: fn, extra, freio }) { const g = { ser, item: null, d: null, modo: acao, forte: false, ang, t: 0, preparo, dur: preparo + recuo, feito: false, fila: null, impacto: fn, acao, freio }; c.comecarGolpe(ser, g); pose(ser, acao, g.dur, { impacto: preparo / g.dur, ...extra }); return g; }

// ---- impacto ----------------------------------------------------------------------------------------------------
const ORDEM = (a, b) => a.nota - b.nota;
/** Corpos no arco, do mais visado para o mais de lado. */
export function noArco(c, ser, ang, alcance, arco, { fura = false, deitados = false, maximo = 99 } = {}) {
  const { sim, B } = c, l = [], lim = B.golpe.alcance_altura;
  for (const s of sim.seres()) {
    if (s === ser || !s.vivo || s.pulo) continue; const dx = s.x - ser.x, dz = s.z - ser.z, d = Math.hypot(dx, dz), r = s.r || 0.28; if (d > alcance + r) continue; const dy = Math.abs((s.y || 0) - (ser.y || 0)); if (dy > lim || d > alcance + r - Math.max(0, dy - 0.5) * 0.35) continue; if (s.veiculo) continue;
    const a = Math.abs(giro(ang, anguloPara(dx, dz))); if (d > 0.25 && a > arco / 2 + Math.asin(Math.min(1, r / Math.max(r, d)))) continue; if (!deitados && noChao(c, s)) continue; if (poupa(c, ser, s, a)) continue;
    if (d > 0.4 && barreira(sim.mundo, ser.x, ser.z, ser.k, s.x, s.z, 1.15, fura)) continue; l.push({ s, d, a, nota: a + d * 0.35 });
  }
  l.sort(ORDEM); if (l.length > maximo) l.length = maximo; return l;
}
/** Ninguém acerta de propósito quem está do seu lado, a não ser mirando nele (ou no pânico). */
function poupa(c, ser, s, a) { const { sim } = c, e = especie(sim, s), eu = especie(sim, ser); if (eu === 'serenado') return e === 'serenado'; if (e === 'serenado') return false; const amigo = eu === 'jogador' ? (e === 'npc' && !c.hostil(s)) || (e === 'bicho' && !!(s.dono || s.amigo)) : e === 'jogador' ? !c.hostil(ser) : e === 'npc' ? (ser.grupo ?? 0) === (s.grupo ?? 1) : !!s.dono; const P = c.B.golpe.companheiro; if (!amigo || a < P.reto) return false; return !c.sorteio.chance(P.chance + panico(c, ser) * P.panico); }

function impacto(c, g) {
  const { sim, B } = c, { ser, d, item } = g, G = B.golpe, fura = d.tipo === 'perfura' && d.arco < 45; const est = g.modo === 'estocada'; const sx = Math.sin(g.ang), cz = Math.cos(g.ang);
  if (!est && !c.impulsos.some((i) => i.ser === ser)) sim.mundo.mover(ser, sx * (fura ? G.avanco_perfura : G.avanco), cz * (fura ? G.avanco_perfura : G.avanco));
  const som = (ruido) => sim.som.emitir({ tipo: 'golpe', x: ser.x, z: ser.z, k: ser.k, alcance: ruido, fonte: ser });
  // arma comprida em lugar apertado: a ponta pega na parede antes de chegar em alguém
  if (!est && !fura && g.modo !== 'cima' && d.comp > 0.5) { const b = raspa(c, g); if (b) { som(B.parede.ruido); return naParede(c, g, b); } }
  const arco = d.arco * GRAU * (g.forte ? G.forte.arco : 1) * (g.modo === 'cima' ? G.cima.arco : 1); const alvos = est ? agarradores(c, ser) : noArco(c, ser, g.ang, d.alcance, Math.max(arco, 24 * GRAU), { fura, deitados: g.modo === 'cima', maximo: d.alvos + (g.n >= 6 && d.alvos > 1 ? 1 : 0) });
  if (g.modo === 'cima' && alvos.length > 1 && !noChao(c, alvos[0].s)) { const p = alvos.filter((a) => !noChao(c, a.s)); alvos.length = 0; alvos.push(...p); }
  let acertos = 0, forca = g.forca;
  for (const a of alvos) { if (forca < 0.18) break; if (!c.sorteio.chance(est ? B.agarrao.facada_acerto - panico(c, ser) * B.agarrao.facada_panico : chanceDeAcerto(c, g, a.s, a.d))) continue; const r = acertar(c, g, a.s, forca); acertos++; forca *= 1 - G.perda_por_alvo; if (r?.presa) break; if (c.golpes.get(ser.id) !== g) break; }
  if (acertos) { som(d.ruido); c.conta.acertos++; if (ser === sim.jogador) sim.mente.abalar({ panico: B.medo.golpe, motivo: t('combate.motivo_mental.briga') }); return; }
  if (est) { c.conta.erros++; sim.eventos.emitir('erro_golpe', { de: ser, arma: d.id, motivo: 'vazio' }); return; }
  if (cortarMato(c, g)) { som(d.ruido); if (item) gastarArma(c, ser, item, d, B.golpe.mato.gasta); return; }
  const ponta = barreira(sim.mundo, ser.x, ser.z, ser.k, ser.x + sx * d.alcance, ser.z + cz * d.alcance, 1.1, fura); if (ponta?.obj && !alvos.length) { som(d.ruido); return noObjeto(c, g, ponta.obj); }
  if (!alvos.length) { const baixo = moveisNaFrente(c, ser, sx, cz, d.alcance); if (baixo) { som(d.ruido); return noObjeto(c, g, baixo); } }
  errou(c, g, ponta);
}
export function chanceDeAcerto(c, g, alvo, dist) { const A = c.B.golpe.acerto, { ser } = g; let p = A.base + A.nivel * g.n - A.panico * panico(c, ser) - A.dor * dor(c, ser) - A.cansaco * cansaco(c, ser) - A.escuro * (1 - limitar(claro(c, ser) * 3, 0, 1)) - A.chuva * chuvaEm(c.sim, ser.x, ser.z, ser.k) - A.alvo_rapido * Math.min(3, alvo.vel || 0); if (noChao(c, alvo)) p += A.caido; if (dist > g.d.alcance) p -= 0.08; return limitar(p, A.min, A.max); }
/** A arma encosta em parede, poste ou móvel alto antes de chegar? Quem tem prática encurta o arco. */
function raspa(c, g) { const { ser, d } = g, P = c.B.parede, meio = d.arco * GRAU * 0.5 * (g.forte ? c.B.golpe.forte.arco : 1) * (1 - Math.min(0.5, P.nivel * g.n)), s = g.lado === 'd' ? -1 : 1, raio = P.braco + d.comp; for (const u of [1, 0.6]) { const a = g.ang + s * meio * u; const b = barreira(c.sim.mundo, ser.x, ser.z, ser.k, ser.x + Math.sin(a) * raio, ser.z + Math.cos(a) * raio, 1.2); if (b) return b; } return null; }
function naParede(c, g, b) {
  const { sim, B } = c, { ser, item, d } = g; g.dur += d.recuo * (B.parede.tempo - 1); ser.pose.dur = g.dur; sim.eventos.emitir('erro_golpe', { de: ser, arma: d.id, motivo: 'parede', x: b.px, y: (ser.y || 0) + 1.2, z: b.pz }); if (b.obj) sim.construcao.danificar(b.obj, d.dano * d.objeto * B.parede.forca, ser, d.tipo === 'corte' ? 'corte' : 'batida');
  gastarArma(c, ser, item, d, B.desgaste.parede); if (ser === sim.jogador) { c.pensar('parede', 'corpo', 12); if (!item && c.sorteio.chance(0.5)) sim.saude.ferir(ser, { parte: 'mao', tipo: 'contusao', gravidade: B.parede.mao, origem: t('combate.causa.parede') }); } voltou(c, g, B.golpe.volta.parede); deslizaDaMao(c, g, 2);
}
/** Arma com corrente que não acha corpo volta em quem bateu. */
function voltou(c, g, mult) {
  const { ser, d, n } = g, V = c.B.golpe.volta, S = c.sorteio; if (!d.volta || !S.chance((d.volta * mult) / (1 + n * V.nivel))) return; const parte = S.chance(V.cabeca) ? 'cabeca' : S.chance(0.5) ? 'perna_d' : 'braco_e';
  if (ser === c.sim.jogador) { c.pensar('volta', 'corpo', 6); c.sim.saude.ferir(ser, { parte, tipo: 'contusao', gravidade: S.entre(V.gravidade[0], V.gravidade[1]), origem: t('combate.causa.volta') }); } else ferir(c, ser, { parte, tipo: 'contusao', dano: d.dano * V.gravidade[1], dx: -Math.sin(g.ang), dz: -Math.cos(g.ang), de: null, arma: d.id });
}
function errou(c, g, ponta) {
  const { sim, B } = c, { ser, d, item } = g; c.conta.erros++; sim.eventos.emitir('erro_golpe', { de: ser, arma: d.id, motivo: ponta ? 'parede' : 'vazio' }); if (ponta && !(d.tipo === 'perfura' && d.arco < 45)) { sim.som.emitir({ tipo: 'golpe', x: ser.x, z: ser.z, k: ser.k, alcance: B.parede.ruido, fonte: ser }); gastarArma(c, ser, item, d, B.desgaste.parede); }
  const pesada = limitar(d.peso * 0.22, 0, 0.8); g.dur += d.recuo * pesada * (B.golpe.tropeco - 1) * 2; ser.pose.dur = g.dur; if (ser === sim.jogador) sim.habilidades.usar(B.habilidades[d.maos === 0 ? 'maos' : d.tipo], B.aprende.erro, 0.4); voltou(c, g, 1); escorregar(c, ser, B.golpe.escorrega.erro * (g.forte ? B.golpe.escorrega.forte : 1) * (0.6 + pesada));
}
export function escorregar(c, ser, mult = 1) { const e = especie(c.sim, ser); if (!ehGente(e)) return false; if (!c.sorteio.chance(limitar((chanceDeEscorregar(c, ser) * mult) / fator(c, ser, 'equilibrio'), 0, 0.6))) return false; if (ser === c.sim.jogador) c.pensar(c.naPoca(ser.x, ser.z, ser.k) ? 'escorregou_sangue' : 'escorregou', 'corpo', 4); derrubar(c, ser, null); return true; }
const agarradores = (c, ser) => c.quemSegura(ser).map((s) => ({ s, d: 0.5, a: 0, nota: 0 })).slice(0, 1);
/** Lâmina que não achou corpo abre caminho no mato: capim, samambaia e arbusto caem na passada. Pé dura mais que uma lâmina curta de uma vez só. */
function cortarMato(c, g) {
  const { ser, d } = g, m = c.sim.mundo, M = c.B.golpe.mato; if (d.tipo !== 'corte' || d.dano < M.dano || !ehGente(especie(c.sim, ser))) return false; let n = 0; const meio = d.arco * GRAU * 0.4;
  for (const a of [0, -meio, meio]) for (const u of [0.4, d.alcance]) { const x = Math.floor(ser.x + Math.sin(g.ang + a) * u), z = Math.floor(ser.z + Math.cos(g.ang + a) * u); for (const o of [...m.objetosEm(x, z, ser.k)]) { const f = m.dados.moveis[o.tipo]; if (f.material !== 'planta' || f.solido || o.lado !== undefined || (f.vida || 0) > M.vida || o.solo || o.tipo.startsWith('planta_')) continue; const falta = (Number.isFinite(o.cortado) ? o.cortado : f.vida) - d.dano * g.forca; n++; if (falta > 0) m.mudar(o, { cortado: falta }); else { if (o.itens) for (const i of [...o.itens]) c.sim.itens.largar(i, x + 0.5, z + 0.5, o.k); m.tirar(o); c.sim.eventos.emitir('cortou_mato', { de: ser, x: x + 0.5, z: z + 0.5, k: ser.k, tipo: o.tipo }); } } } return n > 0;
}
function moveisNaFrente(c, ser, sx, cz, alcance) { const m = c.sim.mundo; for (const u of [0.6, alcance]) { const x = Math.floor(ser.x + sx * u), z = Math.floor(ser.z + cz * u); for (const o of m.objetosEm(x, z, ser.k)) { const f = m.dados.moveis[o.tipo]; if (o.lado === undefined && f.solido && f.quebra && !o.quebrada) return o; } } return null; }
function noObjeto(c, g, obj) {
  const { sim, B } = c, { ser, d, item } = g, f = sim.dados.moveis[obj.tipo]; const material = f.material; const dano = d.dano * g.forca * d.objeto * (material === 'metal' && d.tipo === 'corte' ? 0.35 : 1); const quebrou = f.quebra ? sim.construcao.danificar(obj, dano, ser, d.tipo === 'corte' ? 'corte' : 'batida') : false; if (!f.quebra) sim.eventos.emitir('objeto:golpe', { obj, dano: 0, quem: ser, tipo: d.tipo }); const x = obj.x + 0.5, z = obj.z + 0.5;
  if (material === 'vidro') { if (quebrou) sim.som.emitir({ tipo: 'vidro', x, z, k: obj.k, fonte: ser }); /* o que corta é o caco: vidro inteiro só dói */ if (quebrou && !item && ser === sim.jogador && !vesteAlgo(c, ser, 'maos')) { c.pensar('vidro_na_mao', 'corpo', 3); sim.saude.ferir(ser, { parte: 'mao', tipo: 'corte', gravidade: c.sorteio.entre(B.golpe.vidro_na_mao[0], B.golpe.vidro_na_mao[1]), sujo: 0.3, origem: t('combate.causa.vidro') }); } }
  else sim.som.emitir({ tipo: quebrou && material === 'madeira' ? 'quebra_madeira' : 'arrombar', x, z, k: obj.k, fonte: ser, alcance: quebrou ? undefined : limitar(d.ruido * 2.2, 8, 35) }); if (item) gastarArma(c, ser, item, d, B.desgaste.objeto); else if (!(material === 'vidro' && quebrou) && ser === sim.jogador && c.sorteio.chance(0.3)) sim.saude.ferir(ser, { parte: 'mao', tipo: 'contusao', gravidade: B.parede.mao, origem: t('combate.causa.parede') });
}

// ---- acertar ----------------------------------------------------------------------------------------------------
export function acertar(c, g, alvo, forca, forcada = null) {
  const { sim, B, sorteio: S } = c, { ser, d, item } = g, G = B.golpe; const e = especie(sim, alvo), dx = Math.sin(g.ang), dz = Math.cos(g.ang), medo = panico(c, ser); const dy = (ser.y || 0) - (alvo.y || 0), caido = noChao(c, alvo), costas = pelasCostas(alvo, g.ang);
  const pesos = g.pesos || (g.modo === 'estocada' ? B.partes.cima : e === 'bicho' ? B.partes.bicho : caido ? B.partes.caido : dy < -G.desnivel ? B.partes.baixo : dy > G.desnivel || g.modo === 'cima' ? B.partes.cima : B.partes.normal); const parte = forcada || sortearParte(c, S, pesos, alvo, { nivelBate: g.n, medo, pedida: g.parte }); const fam = familia(parte);
  const fio = item && d.tipo !== 'contusao' ? G.fio_minimo + (1 - G.fio_minimo) * item.cond : 1; let dano = d.dano * forca * fio * S.entre(G.variacao[0], G.variacao[1]) * fator(c, ser, 'golpe'); if (caido) dano *= G.caido; else if (dy > G.desnivel) dano *= G.de_cima; else if (dy < -G.desnivel) dano *= G.de_baixo;
  if (costas && !caido) dano *= G.costas; const parado = e === 'serenado' && ['dormente', 'vagando', 'despertando'].includes(alvo.estado); if (parado && (costas || alvo.estado === 'dormente')) dano *= G.surpresa; if (g.modo === 'estocada') dano *= B.agarrao.facada; if (fam === 'cabeca' && d.tipo === 'perfura') dano *= B.perfura.cabeca;
  if (e === 'serenado') dano *= 1 - protecao(c, alvo, parte, d.tipo); const podre = alvo.aparencia?.podre || 0, vida = B.vida[fam], resta = e === 'serenado' ? limitar((alvo.partes?.[parte] ?? vida) / vida, 0, 1) : limitar(1 - ((c.danos.get(alvo.id)?.[fam] || 0) / vida), 0, 1); const rel = dano / vida;
  let decepa = false, esmaga = false, osso = false;
  if (e !== 'bicho' && alvo !== sim.jogador) {
    if (d.decepa > 0) { const D = B.corte; let p = d.decepa * (rel * D.decepa_dano + (1 - resta) * D.decepa_resto - D.decepa_minimo) * (g.forte ? G.forte.decepa : 1) * (fam === 'cabeca' ? D.cabeca : fam === 'tronco' ? (rel > 0.3 ? D.tronco : 0) : 1) * (1 + podre * D.podre) * (ehGente(e) ? D.vivo : 1); if (costas && fam === 'cabeca') p *= D.nuca; decepa = S.chance(limitar(p, 0, 0.95)); }
    if (!decepa && fam === 'cabeca' && d.esmaga > 0 && rel > B.contusao.esmaga_minimo) esmaga = S.chance(limitar(d.esmaga * B.contusao.esmaga * rel * (caido ? B.contusao.esmaga_caido : B.contusao.esmaga_em_pe), 0, 0.97));
  }
  if (fam !== 'tronco') osso = S.chance(limitar(B[d.tipo].osso * rel, 0, 0.9));
  const r = ferir(c, alvo, { parte, dano, tipo: d.tipo, dx, dz, de: ser, arma: d.id, item, decepa, esmaga, osso, forca, costas });
  respingar(c, ser, alvo, item, dano, d.tipo, e); const vivoAinda = alvo.vivo;
  if (vivoAinda && !caido && !r.caiu) {
    const D = B.derruba; let p = d.derruba * (g.forte ? G.forte.derruba : 1) * forca * (D[fam] ?? 1) * (costas ? D.costas : 1) * (chuvaEm(sim, alvo.x, alvo.z, alvo.k) > 0 ? D.molhado : 1); if (osso && fam === 'perna') p = Math.max(p, D.perna_quebrada); if (S.chance(limitar(p, 0, 0.95))) r.caiu = derrubar(c, alvo, null, dx, dz, ser); else if (e === 'serenado' && d.empurra * forca > 0.2) alvo.tonto = Math.max(alvo.tonto || 0, limitar(d.empurra * forca, 0, 0.8) * D.atordoa);
  }
  if (d.empurra > 0) impulso(c, alvo, dx, dz, d.empurra * limitar(forca, 0.4, 1.8) * (vivoAinda ? 1 : 0.7), ser);
  if (alvo === sim.jogador && c.golpes.has(alvo.id) && !c.golpes.get(alvo.id).feito && S.chance(0.5)) c.largarGolpe(alvo);
  if (ser === sim.jogador) sim.habilidades.usar(B.habilidades[d.maos === 0 ? 'maos' : d.tipo], r.letal ? B.aprende.morte : B.aprende.acerto, limitar(0.35 + (caido || parado ? -0.2 : 0.2) + sim.serenados.perto(ser.x, ser.z, 4).length * 0.08, 0.05, 1));
  if (item) { gastarArma(c, ser, item, d, (osso ? B.desgaste.osso : 1) * (g.forte ? B.desgaste.forte : 1)); if (d.corta_mao && ser === sim.jogador && !vesteAlgo(c, ser, 'maos') && S.chance(d.corta_mao)) { c.pensar('corta_mao', 'corpo', 8); sim.saude.ferir(ser, { parte: 'mao', tipo: 'corte', gravidade: S.entre(G.caco_na_mao[0], G.caco_na_mao[1]), sujo: 0.6, origem: t('combate.causa.caco') }); } }
  if (item && maoTem(ser, item) && d.prende > 0 && g.modo !== 'finalizar') { const p = d.prende * (fam === 'tronco' ? B.perfura.prende_tronco : 1) * (osso ? B.presa.osso : 1) * (g.forte ? B.presa.forte : 1) * (1 - Math.min(0.5, g.n * B.presa.nivel)); if (!decepa && S.chance(p)) { prender(c, ser, alvo, item, g); r.presa = true; } }
  if (!r.presa) deslizaDaMao(c, g, 1); return r;
}
const maoTem = (ser, item) => ser.maos?.dir === item || ser.maos?.esq === item;
/** Cabo molhado de chuva e sangue escapa da mão. */
function deslizaDaMao(c, g, mult) { const { ser, item } = g; if (!item || !maoTem(ser, item)) return; const K = c.B.golpe.cabo; let p = Math.max(0, (item.sangue || 0) - K.limite) * K.sangue + chuvaEm(c.sim, ser.x, ser.z, ser.k) * K.molhado; if (p <= 0) return; if (vesteAlgo(c, ser, 'maos')) p *= K.luva; if (g.d.maos === 2) p *= K.duas_maos; if (g.forte) p *= K.forte; p *= mult * (1 + panico(c, ser)); if (!c.sorteio.chance(p)) return; tiraDaMao(c, ser, item); c.soltarNoChao(item, ser, 0.9); if (ser === c.sim.jogador) c.avisar('combate.aviso.escapou', { arma: c.nomeDe(item) }); }
export function gastarArma(c, ser, item, d, mult = 1) {
  if (!item || !d.desgaste) return false; const D = c.B.desgaste, antes = item.cond; const n = nivel(c, ser, d.tipo); item.cond = Math.max(0, item.cond - (d.desgaste * mult * ((item.umid || 0) > 0.6 ? D.umido : 1)) / (1 + D.nivel * n)); const estala = item.cond < D.aviso && c.sorteio.chance((D.aviso - item.cond) * D.estala);
  if (item.cond <= 0 || estala) { quebrar(c, ser, item, d); return true; } if (antes >= D.aviso && item.cond < D.aviso && ser === c.sim.jogador) c.avisar(d.vira ? 'combate.aviso.rachando' : 'combate.aviso.gasta', { arma: c.nomeDe(item) }); return false;
}
export function quebrar(c, ser, item, d) {
  const { sim } = c, nome = c.nomeDe(item); sim.som.emitir({ tipo: d.vidro ? 'vidro' : 'quebra_madeira', x: ser.x, z: ser.z, k: ser.k, fonte: ser, alcance: d.vidro ? c.B.desgaste.ruido_vidro : c.B.desgaste.ruido }); sim.eventos.emitir('arma:quebrou', { de: ser, tipo: item.tipo, vira: d.vira ?? null });
  if (d.vira && sim.dados.itens[d.vira]) { item.tipo = d.vira; item.cond = c.sorteio.entre(c.B.desgaste.sobra[0], c.B.desgaste.sobra[1]); delete item.usos; delete item.itens; delete item.liquido; sim.itens.mexeu?.(); if (ser === sim.jogador) c.avisar('combate.aviso.quebrou_sobra', { arma: nome, sobra: c.nomeDe(item) }); }
  else { tiraDaMao(c, ser, item); if (sim.dados.itens.caco_vidro && d.vidro) c.soltarNoChao(sim.itens.criar('caco_vidro'), ser); else if (d.peso > 0.5 && sim.dados.itens.sucata_metal && sim.dados.itens[item.tipo]?.etiquetas.includes('metal')) c.soltarNoChao(sim.itens.criar('sucata_metal'), ser); if (ser === sim.jogador) c.avisar('combate.aviso.quebrou', { arma: nome }); }
}
// ---- lâmina presa -----------------------------------------------------------------------------------------------
function prender(c, ser, alvo, item, g) {
  const P = c.B.presa, f = fatores(c, ser).forca * (1 - cansaco(c, ser) * 0.4); const dura = c.sorteio.entre(P.puxa[0], P.puxa[1]) / Math.max(0.35, f * P.forca + 0.35) / (1 + g.n * P.nivel); if (ser === c.sim.jogador) c.pensar('presa', 'corpo', 5);
  c.largarGolpe(ser); const p = { ser, item, d: g.d, modo: 'puxar', forte: false, ang: g.ang, t: 0, preparo: dura, dur: dura + 0.18, feito: false, n: g.n, lado: 'd', fila: null, freio: 0.35, acao: 'finalizar', alvo };
  p.passo = () => { const longe = Math.hypot(alvo.x - ser.x, alvo.z - ser.z); if (longe > P.solta_longe) { largarNoCorpo(c, ser, alvo, item); c.golpes.delete(ser.id); return; } p.ang = angDe(ser, alvo); if (!p.feito && p.t >= p.preparo) { p.feito = true; const fam = c.sorteio.um(['tronco', 'cabeca']); if (alvo.vivo) ferir(c, alvo, { parte: fam, dano: g.d.dano * P.rasga, tipo: 'corte', dx: -Math.sin(p.ang), dz: -Math.cos(p.ang), de: ser, arma: g.d.id }); respingar(c, ser, alvo, item, g.d.dano * P.respinga, 'corte', especie(c.sim, alvo)); c.sim.som.emitir({ tipo: 'golpe', x: ser.x, z: ser.z, k: ser.k, alcance: 4, fonte: ser }); } };
  c.comecarGolpe(ser, p); pose(ser, 'finalizar', p.dur, { arma: item.tipo, puxa: true, impacto: p.preparo / p.dur });
}
/** A arma fica no corpo: dá para arrancar depois. */
export function largarNoCorpo(c, ser, alvo, item) { tiraDaMao(c, ser, item); c.cravar(alvo, item); if (ser === c.sim.jogador) c.avisar('combate.aviso.ficou_no_corpo', { arma: c.nomeDe(item) }); }

// ---- empurrar, chutar, recuar -----------------------------------------------------------------------------------
export function empurrar(c, ser, op) {
  const ruim = impedido(c, ser); if (ruim) return ruim; if (caiu(c, ser)) return t('combate.motivo.caido'); if (c.ocupado(ser)) return t('combate.motivo.no_meio'); if (semBraco(ser, 'e') && semBraco(ser, 'd')) return t('combate.motivo.sem_bracos'); const E = c.B.empurrar, d = fichaDaArma(c, 'maos_vazias'), { forca, tempo, n, semFolego } = esforco(c, ser, d, false); const ang = Number.isFinite(op.ang) ? op.ang : ser.ang; gastarFolego(c, ser, E.folego / (1 + n * E.nivel_folego)); cansar(c, ser, E.cansa);
  mover(c, ser, { acao: 'empurrar', preparo: E.preparo * tempo, recuo: E.recuo * tempo, ang, impacto: (g) => { const l = noArco(c, ser, g.ang, E.alcance, E.arco * GRAU, { deitados: false, maximo: E.alvos }); let f = forca * (semFolego ? E.sem_folego : 1) * (semBraco(ser, 'e') || semBraco(ser, 'd') ? E.um_braco : 1); for (const a of l) { const bem = c.sorteio.chance(chanceDeAcerto(c, { ser, n, d }, a.s, a.d)); empurrao(c, ser, a.s, g.ang, bem ? f : f * E.sem_jeito, n); f *= E.por_alvo; } if (l.length) c.sim.som.emitir({ tipo: 'golpe', x: ser.x, z: ser.z, k: ser.k, alcance: E.ruido, fonte: ser }); else { const b = barreira(c.sim.mundo, ser.x, ser.z, ser.k, ser.x + Math.sin(g.ang) * 0.9, ser.z + Math.cos(g.ang) * 0.9, 1.1); if (!b) escorregar(c, ser, 0.8); } if (l.length && ser === c.sim.jogador) c.sim.habilidades.usar(c.B.habilidades.maos, c.B.aprende.acerto * 0.6, 0.4); } }); return null;
}
/** Efeito de um emprurrão num corpo: anda para trás, cai, cai da laje, bate na parede. */
export function empurrao(c, ser, alvo, ang, forca, n = 0) {
  const { sim, B } = c, E = B.empurrar, dx = Math.sin(ang), dz = Math.cos(ang), e = especie(sim, alvo); const beira = sim.mundo.beirada(Math.floor(alvo.x), Math.floor(alvo.z), alvo.k, Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0) !== -99; const p = limitar((E.derruba + n * E.nivel_derruba) * forca * (pelasCostas(alvo, ang) ? E.costas : 1) * (chuvaEm(sim, alvo.x, alvo.z, alvo.k) > 0 ? B.derruba.molhado : 1) * (alvo.vel > 1.6 ? E.correndo : 1), 0, 0.85); const cai = c.sorteio.chance(p); let r = 'nada';
  if (e === 'serenado') { r = sim.serenados.empurrar(alvo, dx, dz, cai ? 1 : limitar(E.cambaleia * forca, 0.1, 0.62)); alvo.empurraT = 0; if (alvo.estado === 'despertando') return r; } else { if (cai) derrubar(c, alvo, null, dx, dz, ser); else pose(alvo, 'atingido', E.atordoa); if (e === 'jogador') sim.acoes.cancelar('empurrao'); r = cai ? 'caiu' : 'cambaleou'; if (e === 'npc' && ser === sim.jogador) c.violencia(ser, alvo, false, B.gente.empurrao); }
  impulso(c, alvo, dx, dz, E.distancia * limitar(forca, 0.3, 1.5) * (beira ? E.beirada : 1) * (r === 'caiu' ? 1.15 : 1), ser); c.marcas.set(alvo.id, { de: ser.id, em: sim.segundos }); return r;
}
export function chutar(c, ser, op) {
  const ruim = impedido(c, ser); if (ruim) return ruim; if (c.golpes.has(ser.id)) return t('combate.motivo.no_meio'); const f = ser.aparencia?.faltando || []; if (f.includes('perna_e') || f.includes('perna_d')) return t('combate.motivo.sem_perna'); if (ser.agarrado) return t('combate.motivo.sem_espaco'); const { sim, B } = c, K = B.chutar, noSolo = caiu(c, ser), base = fichaDaArma(c, 'maos_vazias'), E = esforco(c, ser, base, false); const ang = Number.isFinite(op.ang) ? op.ang : ser.ang; gastarFolego(c, ser, K.folego); cansar(c, ser, K.cansa); const bota = vesteAlgo(c, ser, 'pes', 'protege') ? K.dano_bota : vesteAlgo(c, ser, 'pes') ? 1 : K.descalco;
  const d = { ...base, id: 'chute', dano: K.dano * bota, tipo: 'contusao', empurra: K.empurra, derruba: K.derruba, esmaga: K.esmaga, decepa: 0, prende: 0, desgaste: 0, comp: 0, alcance: K.alcance, objeto: 1, ruido: K.ruido };
  const preparo = (noSolo ? K.caido.preparo : K.preparo) * E.tempo; mover(c, ser, { acao: 'chutar', preparo, recuo: K.recuo * E.tempo, ang, impacto: (g) => {
    const l = noArco(c, ser, g.ang, K.alcance, K.arco * GRAU, { deitados: true, maximo: 1 }); const a = l[0]; if (a && c.sorteio.chance(chanceDeAcerto(c, { ser, n: E.n, d }, a.s, a.d))) { const cai = noChao(c, a.s); acertar(c, { ser, d: { ...d, dano: (cai ? K.dano_caido : K.dano) * bota, ...(noSolo ? { empurra: K.caido.empurra, derruba: K.caido.derruba } : {}) }, item: null, ang: g.ang, n: E.n, modo: 'chute', forte: false, pesos: cai ? B.partes.chute : B.partes.chute_em_pe }, a.s, E.forca); sim.som.emitir({ tipo: 'golpe', x: ser.x, z: ser.z, k: ser.k, alcance: K.ruido, fonte: ser }); return; }
    const b = barreira(sim.mundo, ser.x, ser.z, ser.k, ser.x + Math.sin(g.ang) * K.alcance, ser.z + Math.cos(g.ang) * K.alcance, 0.8); if (b?.obj && !a) { const m = sim.dados.moveis[b.obj.tipo]; if (m.quebra) sim.construcao.danificar(b.obj, K.objeto * bota * E.forca, ser, 'batida'); sim.som.emitir({ tipo: 'arrombar', x: b.px, z: b.pz, k: ser.k, alcance: K.ruido_porta, fonte: ser }); return; }
    sim.eventos.emitir('erro_golpe', { de: ser, arma: 'chute', motivo: 'vazio' }); if (!noSolo) escorregar(c, ser, 2);
  } }); return null;
}
export function recuar(c, ser, op) {
  const ruim = impedido(c, ser); if (ruim) return ruim; if (caiu(c, ser)) return t('combate.motivo.caido'); if (ser.agarrado) return t('combate.motivo.agarrado'); const R = c.B.recuar, g0 = c.golpes.get(ser.id); if (g0 && !(g0.feito || g0.t < g0.preparo * 0.5 || g0.modo === 'puxar')) return t('combate.motivo.no_meio'); if ((c.recuos.get(ser.id) ?? -9) + R.espera > c.sim.segundos) return t('combate.motivo.sem_equilibrio');
  if (g0?.modo === 'puxar') largarNoCorpo(c, ser, g0.alvo, g0.item); c.largarGolpe(ser); c.recuos.set(ser.id, c.sim.segundos); const ang = Number.isFinite(op.ang) ? op.ang : ser.ang + Math.PI; gastarFolego(c, ser, R.folego); const f = fatores(c, ser).velocidade * (folego(c, ser) < 0.1 ? R.sem_folego : 1); impulso(c, ser, Math.sin(ang), Math.cos(ang), R.distancia * limitar(f, 0.4, 1.2)); c.impulsos.at(-1).op = { cair: false }; escorregar(c, ser, R.escorrega); return null;
}
// ---- bicho e gente sem arma --------------------------------------------------------------------------------------
export function natural(c, ser, alvo, tipo) {
  const N = c.B.bicho[tipo]; if (!N) return t('combate.motivo.nada'); if (!ser.vivo || !alvo?.vivo) return t('combate.motivo.morto'); if (c.golpes.has(ser.id) || caiu(c, ser)) return t('combate.motivo.no_meio'); const alc = N.alcance + (ser.r || 0.3) * 0.5 + (alvo.r || 0.28); if (Math.hypot(alvo.x - ser.x, alvo.z - ser.z) > alc || Math.abs((alvo.y || 0) - (ser.y || 0)) > 1.2) return t('motivo.longe');
  mover(c, ser, { acao: tipo === 'mordida' ? 'morder' : 'golpe_contusao', preparo: N.preparo, recuo: N.recuo, ang: angDe(ser, alvo), impacto: (g) => {
    if (!alvo.vivo || Math.hypot(alvo.x - ser.x, alvo.z - ser.z) > alc + 0.25 || barreira(c.sim.mundo, ser.x, ser.z, ser.k, alvo.x, alvo.z, 0.7)) { c.sim.eventos.emitir('erro_golpe', { de: ser, arma: tipo, motivo: 'vazio' }); return; } const e = especie(c.sim, alvo), dx = Math.sin(g.ang), dz = Math.cos(g.ang), baixo = (ser.aparencia?.altura ?? ser.altura ?? 0.6) < 0.9; const parte = sortearParte(c, c.sorteio, baixo && !noChao(c, alvo) ? c.B.partes.baixo : c.B.partes.normal, alvo);
    if (ehGente(e)) { const grav = c.sorteio.entre(N.gravidade[0], N.gravidade[1]), ids = c.sim.dados.partes; const f = c.sim.saude.ferir(alvo, { parte: ids[parte] ? parte : familia(parte), tipo: N.tipo, gravidade: grav, sujo: 0.6, origem: ser }); c.sim.eventos.emitir('golpe', { de: ser, em: alvo, arma: tipo, parte, dano: N.dano, letal: !alvo.vivo, tipo: N.tipo === 'contusao' ? 'contusao' : 'perfura', x: alvo.x, y: (alvo.y || 0) + 0.8, z: alvo.z, dx, dz, segurou: f === null }); c.marcas.set(alvo.id, { de: ser.id, em: c.sim.segundos }); if (alvo === c.sim.jogador) c.sim.acoes.cancelar('golpe'); }
    else ferir(c, alvo, { parte, dano: N.dano * c.sorteio.entre(0.8, 1.2), tipo: N.tipo === 'contusao' ? 'contusao' : 'perfura', dx, dz, de: ser, arma: tipo }); if (alvo.vivo && c.sorteio.chance(N.derruba)) derrubar(c, alvo, null, dx, dz, ser); if (N.derruba > 0.5) impulso(c, alvo, dx, dz, 1.1, ser);
  } }); return null;
}
