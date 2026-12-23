// Combate: o que o golpe faz no corpo. Ferida, osso, pedaço, sangue no ritmo do coração, queda, empurrão e o que fica em quem bateu.
import { aparar, amortecerBala } from './combate_tropa.js';
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { NADA } from '../world/mundo.js';
import { DX, DZ } from '../world/tabelas.js';
import { caiu, ALTURA_PARTE, especie, ehGente, familia, barreira, chuvaEm, noChao, vesteAlgo, itemDeBater } from './combate_base.js';

// ---- ferir ------------------------------------------------------------------------------------------------------
const TIPO_GENTE = { corte: 'corte', contusao: 'contusao', perfura: 'perfura', tiro: 'tiro', fogo: 'fogo', carro: 'carro' };
/** Único caminho do combate até qualquer corpo. g: { parte, dano, tipo, dx, dz, de, arma, decepa?, osso?, esmaga? }. Devolve { parte, dano, letal, arrancou, caiu }. */
export function ferir(c, alvo, g) {
  if (g.de && g.tipo !== 'carro' && aparar(c, alvo, g)) return { parte: g.parte ?? 'tronco', dano: 0, letal: false, arrancou: null, caiu: false, segurou: true, aparou: true, especie: especie(c.sim, alvo) };
  const { sim } = c, e = especie(sim, alvo), estavaVivo = alvo.vivo; g.parte ??= 'tronco'; if (g.tipo === 'tiro') amortecerBala(c, alvo, g); const y = (alvo.y || 0) + (noChao(c, alvo) ? 0.25 : ALTURA_PARTE[g.parte] * ((alvo.aparencia?.altura || 1.7) / 1.7));
  if (g.de) { const m = c.marcas.get(alvo.id), nova = { de: g.de.id ?? null, em: sim.segundos }; if (e === 'npc' && alvo.vivo) nova.hostil = c.hostil(alvo) && !alvo.desmaiado && !alvo.atado && m?.hostil !== false; else if (m?.hostil !== undefined) nova.hostil = m.hostil; c.marcas.set(alvo.id, nova); } let r;
  if (e === 'serenado') {
    const quebra = g.osso && g.tipo === 'contusao' && g.parte !== 'cabeca' && g.parte !== 'tronco'; if (g.decepa || g.esmaga || quebra) g.dano = Math.max(g.dano, danoQueZera(c, alvo, g)); r = { ...sim.serenados.ferir(alvo, g) };
    if (g.decepa && !r.arrancou && g.parte !== 'cabeca' && g.parte !== 'tronco' && !alvo.aparencia.faltando.includes(g.parte)) { arrancar(c, alvo, g, y); r.arrancou = g.parte; }
    if (r.letal && g.tipo === 'perfura' && r.parte === 'cabeca') { alvo.aparencia.cabeca_esmagada = false; alvo.aparencia.cabeca_furada = true; }
  } else if (ehGente(e)) r = ferirGente(c, alvo, g, e, y); else r = ferirBicho(c, alvo, g, y);
  r.letal = estavaVivo && !alvo.vivo; r.especie = e;
  if (g.tipo !== 'carro') sim.eventos.emitir('golpe', { de: g.de ?? null, em: alvo, arma: g.arma, parte: r.parte ?? g.parte, dano: r.dano ?? g.dano, letal: r.letal, tipo: g.tipo, x: alvo.x, y, z: alvo.z, dx: g.dx || 0, dz: g.dz || 0 });
  if (r.arrancou) jorrar(c, alvo, r.arrancou, e, g); else if (g.tipo === 'corte' && estavaVivo && familia(g.parte) !== 'perna' && r.dano > c.B.vida[familia(g.parte)] * c.B.sangue.jorro.abre) jorrar(c, alvo, g.parte, e, g, 0.6);
  if (e !== 'serenado') parede(c, alvo, g, y, r); return r;
}
/** Quanto dano faz esta parte do serenado ceder de vez neste golpe (o corpo dele multiplica por tipo e parte). */
function danoQueZera(c, s, g) { const A = c.sim.dados['balance/ameaca'], G = A.golpes[g.tipo] || A.golpes.contusao, m = g.parte === 'cabeca' ? G.cabeca : g.parte === 'tronco' ? G.tronco : G.membro * (A.tipos[s.tipo]?.ossos ?? 1); return (((s.partes?.[g.parte] ?? 0) + 0.5) / Math.max(0.05, m)) * Math.max(0.1, c.sim.opcoes.resistencia_serenados ?? 1); }
function ferirGente(c, alvo, g, e, y) {
  const { sim, B } = c, fam = familia(g.parte), ids = sim.dados.partes; const parte = ids[g.parte] ? g.parte : fam; const grav = limitar(g.dano / B.vida[fam], 0.04, g.teto ?? 1);
  const f = sim.saude.ferir(alvo, { parte, tipo: g.osso && g.tipo === 'contusao' && sim.dados.ferimentos.fratura ? 'fratura' : TIPO_GENTE[g.tipo] || 'contusao', gravidade: grav, sujo: g.sujo ?? 0.3, origem: g.origem ?? (g.de && g.de !== alvo ? g.de : t('combate.causa.pancada')) });
  const r = { parte: g.parte, dano: g.dano, arrancou: null, caiu: false, segurou: f === null };
  sangrar(c, alvo, y, g, limitar(grav * (g.tipo === 'contusao' ? B.contusao.sangra : g.tipo === 'corte' ? B.corte.sangra : B.perfura.sangra) * 0.9, 0.05, 1));
  if (alvo.aparencia) alvo.aparencia.sangue = limitar((alvo.aparencia.sangue || 0) + grav * 0.3, 0, 1);
  if (e === 'npc') {
    const d = c.danos.get(alvo.id) || {}; d[fam] = (d[fam] || 0) + g.dano; c.danos.set(alvo.id, d);
    if (g.decepa) { arrancar(c, alvo, g, y); r.arrancou = g.parte; if (alvo.vivo && (fam === 'cabeca' || fam === 'tronco')) sim.saude.matar(alvo, t(`combate.causa.${fam === 'cabeca' ? 'cabeca' : 'partido'}`)); }
    if (alvo.vivo && (d.cabeca >= B.vida.cabeca * 1.15 || (d.tronco || 0) >= B.vida.tronco * 1.25)) sim.saude.matar(alvo, t(`combate.causa.${TIPO_GENTE[g.tipo] || 'contusao'}`));
  } else if (alvo === sim.jogador) { sim.acoes.cancelar('golpe'); if (c.recarga) c.pararRecarga('golpe'); }
  return r;
}
function ferirBicho(c, alvo, g, y) {
  const { sim } = c; if (typeof sim.animais.ferir === 'function') { const r = sim.animais.ferir(alvo, g); if (r) return { parte: g.parte, dano: g.dano, arrancou: null, caiu: false, ...r }; }
  const ficha = sim.dados.animais[alvo.tipo] || sim.dados.animais[alvo.especie] || {}; alvo.vida = (alvo.vida ?? ficha.vida ?? 30) - g.dano * (g.parte === 'cabeca' ? 2 : 1); sangrar(c, alvo, y, g, limitar(g.dano / 40, 0.1, 1));
  if (alvo.vida <= 0 && alvo.vivo) { alvo.vivo = false; alvo.pose = { acao: 'morto', t: 0, dur: 0 }; sim.eventos.emitir('morte', { ser: alvo, causa: g.tipo }); }
  return { parte: g.parte, dano: g.dano, arrancou: null, caiu: false };
}
/** Tira o pedaço do corpo e joga longe. */
export function arrancar(c, alvo, g, y) {
  const a = (alvo.aparencia ??= {}); (a.faltando ??= []); if (!a.faltando.includes(g.parte)) a.faltando.push(g.parte); if (alvo.partes) alvo.partes[g.parte] = 0; if (g.parte === 'tronco') for (const p of ['perna_e', 'perna_d']) if (!a.faltando.includes(p)) a.faltando.push(p);
  c.sim.eventos.emitir('membro', { ser: alvo, parte: g.parte, x: alvo.x, y, z: alvo.z, k: alvo.k, dx: g.dx || 0, dz: g.dz || 0, forca: limitar(g.dano / 60, 0.3, 1.2) });
  if (g.parte === 'braco_d' && alvo.maos?.dir) { c.soltarNoChao(alvo.maos.dir, alvo); alvo.maos.dir = null; } if (g.parte === 'braco_e' && alvo.maos?.esq) { c.soltarNoChao(alvo.maos.esq, alvo); alvo.maos.esq = null; }
}

// ---- sangue -----------------------------------------------------------------------------------------------------
const EV = (c, ser, tipo, x, y, z, dx, dz, qtd) => c.sim.eventos.emitir('sangue', { x, y, z, k: ser.k, dx, dz, qtd, tipo, ser });
export function sangrar(c, alvo, y, g, qtd) { EV(c, alvo, 'jorro', alvo.x, y, alvo.z, g.dx || 0, g.dz || 0, qtd); if (qtd > 0.55) EV(c, alvo, 'poca', alvo.x + (g.dx || 0) * 0.2, alvo.y || 0, alvo.z + (g.dz || 0) * 0.2, 0, 0, qtd * c.B.sangue.poca); }
/** Sangue na parede atrás de quem levou. */
function parede(c, alvo, g, y, r) {
  if (g.tipo === 'fogo' || !(g.dx || g.dz)) return; const q = limitar((r.dano || g.dano) / 45, 0, 1) * (g.tipo === 'contusao' ? 0.6 : 1); if (q < 0.18) return;
  const ate = c.B.sangue.parede_ate, b = barreira(c.sim.mundo, alvo.x, alvo.z, alvo.k, alvo.x + g.dx * ate, alvo.z + g.dz * ate, 1.2); if (b) c.sim.eventos.emitir('sangue', { x: b.px, y, z: b.pz, k: b.k, dx: g.dx, dz: g.dz, qtd: q, tipo: 'parede', ser: alvo, lado: b.lado });
}
/** Artéria aberta: jatos no ritmo do coração, cada vez mais fracos e mais espaçados. */
export function jorrar(c, alvo, parte, e, g, forca = 1) {
  const J = c.B.sangue.jorro[e === 'serenado' ? 'serenado' : e === 'bicho' ? 'bicho' : 'vivo']; if (c.jorros.length > 24) c.jorros.shift(); if (c.jorros.some((j) => j.ser === alvo && j.parte === parte)) return;
  c.jorros.push({ ser: alvo, parte, t: 0, dura: J.dura * (0.7 + forca * 0.3), bpm: J.bpm, qtd: J.qtd * forca, prox: 0, lado: parte.endsWith('_e') ? -1 : 1, dx: g.dx || 0, dz: g.dz || 0 });
}
export function passoJorros(c, dt) {
  for (let i = c.jorros.length - 1; i >= 0; i--) {
    const j = c.jorros[i], s = j.ser; j.t += dt; const resto = 1 - j.t / j.dura; if (resto <= 0) { c.jorros.splice(i, 1); EV(c, s, 'poca', s.x, s.y || 0, s.z, 0, 0, limitar(j.qtd * 1.1, 0, 1)); continue; }
    if (j.t < j.prox) continue; j.prox = j.t + (60 / j.bpm) * (1 + (1 - resto) * 1.1); const deitado = noChao(c, s) || !s.vivo; const y = (s.y || 0) + (deitado ? 0.18 : ALTURA_PARTE[j.parte]);
    const a = s.ang || 0, tronco = j.parte === 'cabeca' || j.parte === 'tronco'; const dx = tronco ? j.dx * 0.35 : Math.cos(a) * j.lado, dz = tronco ? j.dz * 0.35 : -Math.sin(a) * j.lado; const q = j.qtd * (0.25 + 0.75 * resto); EV(c, s, 'jorro', s.x + dx * 0.2, y, s.z + dz * 0.2, dx, dz, q);
    if (!deitado && c.sorteio.chance(0.5)) EV(c, s, 'pingo', s.x, s.y || 0, s.z, 0, 0, q * 0.5);
  }
}
/** Sangue em quem bateu, na arma e, se for sangue de serenado, o risco dele. */
export function respingar(c, ser, alvo, item, dano, tipo, especieAlvo) {
  if (tipo === 'fogo') return; const S = c.B.sangue, d = Math.hypot(ser.x - alvo.x, ser.z - alvo.z); const perto = limitar(1.6 - d / S.perto, 0.15, 1); const mult = tipo === 'contusao' ? 0.7 : tipo === 'perfura' ? 0.55 : 1; const q = (S.quem_bate + dano * S.por_dano) * perto * mult;
  if (ser.aparencia) ser.aparencia.sangue = limitar((ser.aparencia.sangue || 0) + q, 0, 1); if (item) item.sangue = limitar((item.sangue || 0) + S.arma * mult * (0.5 + dano / 50), 0, 1);
  if (especieAlvo === 'serenado' && (ser === c.sim.jogador || c.sim.npcs.lista.includes(ser))) expor(c, ser, q);
}
const FERIDA_ABERTA = new Set(['aberto', 'limpo', 'infectado']);
export function feridaAberta(c, ser) { const q = c.sim.saude.quadro?.(ser); if (!q?.partes) return false; for (const p of q.partes) for (const f of p.ferimentos || []) if ((FERIDA_ABERTA.has(f.estado) || f.sangra) && !f.curativo && f.tipo !== 'contusao' && f.tipo !== 'fratura' && f.tipo !== 'entorse') return true; return false; }
/** Fluido de serenado em cima de gente: só importa com ferida aberta ou cara descoberta, e a chuva espalha. */
function expor(c, ser, q) {
  const E = c.B.exposicao; let p = 0; if (feridaAberta(c, ser)) p += E.ferida; p += E.rosto * (vesteAlgo(c, ser, 'rosto') ? E.mascara : 1); const dose = E.dose * p * (q / 0.15) * (1 + chuvaEm(c.sim, ser.x, ser.z, ser.k) * E.chuva); if (dose > E.minimo) c.sim.infeccao.expor(ser, 'fluido', limitar(dose, 0, 1));
}
/** A arma suja pinga no caminho; a chuva lava. */
export function pingar(c, ser, dt) {
  const item = itemDeBater(c, ser); if (!item || !(item.sangue > 0.12)) return; c.relogioPingo -= dt * (0.6 + item.sangue); if (c.relogioPingo > 0) return; c.relogioPingo = c.B.sangue.pinga_cada; const ch = chuvaEm(c.sim, ser.x, ser.z, ser.k);
  const a = ser.ang + 0.5; EV(c, ser, 'pingo', ser.x + Math.sin(a) * 0.4, ser.y, ser.z + Math.cos(a) * 0.4, 0, 0, limitar(item.sangue * 0.35, 0.05, 0.4)); item.sangue = Math.max(0.1, item.sangue - c.B.sangue.pinga_gasta - ch * c.B.sangue.chuva_lava);
}

// ---- deslocar e derrubar ----------------------------------------------------------------------------------------
const TEMPO_IMPULSO = 0.24;
export function impulso(c, ser, dx, dz, metros, de = null) { if (c.voos.has(ser)) return; const n = Math.hypot(dx, dz); if (n < 1e-6 || metros <= 0.01) return; const pesa = ser.aparencia?.massa || 1; let i = c.impulsos.find((p) => p.ser === ser); if (!i) c.impulsos.push((i = {})); Object.assign(i, { ser, dx: dx / n, dz: dz / n, m: metros / pesa, t: 0, bateu: false, de, op: { cair: metros > 0.25 } }); }
export function passoImpulsos(c, dt) {
  const m = c.sim.mundo;
  for (let n = c.impulsos.length - 1; n >= 0; n--) {
    const i = c.impulsos[n], s = i.ser; if (s.pulo || s.caindo) { c.impulsos.splice(n, 1); continue; } const u0 = i.t / TEMPO_IMPULSO; i.t = Math.min(TEMPO_IMPULSO, i.t + dt); const u1 = i.t / TEMPO_IMPULSO; const anda = i.m * (u1 * (2 - u1) - u0 * (2 - u0)); const yAntes = m.altura(s.x, s.z, s.k);
    m.mover(s, i.dx * anda, i.dz * anda, i.op);
    if (s.caindo) { const kNovo = s.k, alt = yAntes - m.altura(s.x, s.z, kNovo); c.impulsos.splice(n, 1); if (s.serenado) { s.queda = 0; s.vy = -0.5; } else if (s !== c.sim.jogador) { s.caindo = false; c.quedas.push({ ser: s, alt, t: 0, dura: Math.sqrt((2 * Math.max(0.1, alt)) / 9.8), y0: yAntes, de: i.de }); } continue; }
    if (s.bateu && !i.bateu) { i.bateu = true; baterNoObstaculo(c, i, s.bateu); }
    if (i.t >= TEMPO_IMPULSO) c.impulsos.splice(n, 1);
  }
}
export function baterNoObstaculo(c, i, b) {
  const E = c.B.empurrar, s = i.ser, resto = i.m * (1 - i.t / TEMPO_IMPULSO) + 0.15; if (resto < 0.25) return; const forca = limitar(resto, 0, 1.4); const { sim } = c, obj = b.obj || (b.lado !== undefined ? sim.mundo.abertura(b.x - DX[b.lado], b.z - DZ[b.lado], s.k, b.lado) : null);
  if (obj && sim.dados.moveis[obj.tipo]?.material === 'vidro' && !obj.quebrada && !obj.grade && (obj.tabuas || 0) < 3) { const q = sim.construcao.danificar(obj, 60, i.de ?? s, 'batida'); if (q) { sim.som.emitir({ tipo: 'vidro', x: s.x, z: s.z, k: s.k, fonte: i.de ?? s }); ferir(c, s, { parte: c.sorteio.um(['cabeca', 'braco_e', 'braco_d', 'tronco']), dano: E.vidro * forca, tipo: 'corte', dx: i.dx, dz: i.dz, de: i.de, arma: 'vidro' }); } return; }
  sim.som.emitir({ tipo: 'corpo_cai', x: s.x, z: s.z, k: s.k, fonte: s }); ferir(c, s, { parte: c.sorteio.chance(0.45) ? 'cabeca' : 'tronco', dano: E.parede * forca, tipo: 'contusao', dx: i.dx, dz: i.dz, de: i.de, arma: 'parede' });
  if (s.vivo && c.sorteio.chance(E.contra_parede * forca)) derrubar(c, s, null, i.dx, i.dz, i.de);
}
/** Quem foi jogado da laje cai de verdade: o corpo desce em arco e paga no chão. */
export function passoQuedas(c, dt) {
  const m = c.sim.mundo, Q = c.B.queda;
  for (let n = c.quedas.length - 1; n >= 0; n--) {
    const q = c.quedas[n], s = q.ser; q.t += dt; const chao = m.altura(s.x, s.z, s.k); if (q.t < q.dura) { s.y = Math.max(chao, q.y0 - 4.9 * q.t * q.t); continue; }
    c.quedas.splice(n, 1); s.y = chao; if (q.alt < Q.sem_dano * 0.5) continue; c.sim.som.emitir({ tipo: 'corpo_cai', x: s.x, z: s.z, k: s.k, fonte: s, alcance: 7 + q.alt * 2 });
    if (q.alt > Q.sem_dano) { const parte = c.sorteio.chance(Q.cabeca) ? 'cabeca' : c.sorteio.um(['perna_e', 'perna_d', 'tronco']); ferir(c, s, { parte, dano: q.alt * Q.por_metro, tipo: 'contusao', osso: true, dx: 0, dz: 0, de: q.de, arma: 'queda' }); EV(c, s, 'poca', s.x, s.y, s.z, 0, 0, limitar(q.alt / 6, 0.2, 1)); }
    if (s.vivo) derrubar(c, s, Q.chao_base + q.alt * Q.chao_por_metro, 0, 0, q.de);
  }
}
/** Derruba qualquer ser. No serenado quem manda é o sistema dele. */
export function derrubar(c, ser, segundos, dx = 0, dz = 0, de = null) {
  const { sim, B } = c; if (!ser.vivo) return false; const e = especie(sim, ser);
  if (e === 'serenado') { if (ser.estado === 'caido' || ser.rasteja) return true; sim.serenados.derrubar(ser, segundos ?? c.sorteio.entre(B.derruba.tempo[0], B.derruba.tempo[1]), dx, dz); return ser.estado === 'caido'; }
  if (caiu(c, ser)) return true; const dura = segundos ?? c.sorteio.entre(B.derruba.tempo[0], B.derruba.tempo[1]) * (e === 'jogador' ? 0.45 : 1); const extra = B.queda.levanta * (1 + c.dorDe(ser) * B.queda.dor + c.cansacoDe(ser) * B.queda.cansaco);
  if (e === 'jogador') { ser.cairNoChao(B.queda.chao * 0.4 + dura + extra, 'golpe'); c.largarGolpe(ser); ser.fazer('cair', 0.4, { motivo: 'golpe' }); sim.som.emitir({ tipo: 'corpo_cai', x: ser.x, z: ser.z, k: ser.k, fonte: ser }); if (c.recarga) c.pararRecarga('caiu'); if (ser.agarrado) c.piorarLuta(0.25); return true; }
  c.chao.set(ser.id, { ser, t: 0, chao: B.queda.chao * 0.4 + dura, fim: B.queda.chao * 0.4 + dura + extra }); c.largarGolpe(ser); pose(ser, 'cair', 0.4); sim.som.emitir({ tipo: 'corpo_cai', x: ser.x, z: ser.z, k: ser.k, fonte: ser }); return true;
}
export function passoChao(c, dt) {
  for (const [id, q] of c.chao) {
    const s = q.ser; q.t += dt; if (!s.vivo) { c.chao.delete(id); continue; } s.vel = 0;
    if (q.t >= q.fim) { c.chao.delete(id); continue; } if (q.t >= q.chao) { if (s.pose.acao !== 'levantar') pose(s, 'levantar', q.fim - q.chao); } else if (q.t > 0.4 && s.pose.acao !== 'caido' && s.pose.acao !== 'chutar') pose(s, 'caido', q.chao - q.t + 0.05);
  }
}
export function pose(ser, acao, dur, extra) { ser.pose = { acao, t: 0, dur, ...extra }; }
/** Há piso livre logo depois deste ponto? (para saber se o empurrão joga da laje) */
export const naBeirada = (m, x, z, k, lado) => m.beirada(Math.floor(x), Math.floor(z), k, lado) !== NADA;
