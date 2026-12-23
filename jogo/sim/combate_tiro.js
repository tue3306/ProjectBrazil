// Combate: o que voa. Tiro, recarga em partes, arma suja que trava, mira que fecha com o tempo, flecha, estilingue e tudo o que se arremessa.
import { limitar, giro, anguloPara, seguir } from '../core/contas.js';
import { t } from '../core/texto.js';
import { NADA } from '../world/mundo.js';
import { caiu, especie, ehGente, familia, noChao, fichaDaArma, itemDeTiro, itemDeBater, nivel, gastarFolego, folego, cansar, fatores, panico, dor, claro, duasMaos, barreira, chuvaEm, nomeDoPiso, sortearParte, tiraDaMao, ALTURA_PARTE } from './combate_base.js';
import { ferir, respingar, derrubar, impulso, sangrar } from './combate_corpo.js';
import { impedido, mover, gastarArma, escorregar } from './combate_golpe.js';
import { efeito, apoiado, desvioDoCano } from './combate_mira.js';
import { jato } from './combate_chama.js';
import { estouroDeTropa, tipoDeEstouro } from './combate_tropa.js';

const som = (c, ser, tipo, alcance) => c.sim.som.emitir({ tipo, x: ser.x, z: ser.z, k: ser.k, alcance, fonte: ser });
// ---- munição ----------------------------------------------------------------------------------------------------
const PEDREGOSO = new Set(['brita', 'entulho', 'terra', 'terra_vermelha', 'pedra', 'trilho', 'asfalto_velho', 'paralelepipedo', 'lama']);
export const temPedraNoChao = (c, ser) => PEDREGOSO.has(nomeDoPiso(c.sim, ser.x, ser.z, ser.k));
/** Pilhas de munição que servem nesta arma, no bolso de quem atira. */
export function reserva(c, ser, item) { const F = c.B.fogo[item.tipo]; if (!F) return []; const l = ser === c.sim.jogador ? c.sim.itens.todosDoJogador() : ser.bolsos?.itens || ser.itens || []; return l.filter((i) => F.municao.includes(i.tipo) || (F.liquido && i.liquido && F.liquido.includes(i.liquido.tipo) && i.liquido.litros >= F.litros)); }
export const quantas = (c, ser, item) => reserva(c, ser, item).reduce((n, i) => n + (c.B.fogo[item.tipo].liquido ? Math.floor(i.liquido.litros / c.B.fogo[item.tipo].litros + 1e-6) : i.qtd || 1), 0);

// ---- mira -------------------------------------------------------------------------------------------------------
export function abertura(c, ser, item, firme) { const T = c.B.tiro, F = c.B.fogo[item.tipo], apoio = apoiado(c, ser, item); return efeito(c, item, 'abre', apoio) * (F.abre + (F.fecha - F.abre) * (1 - (1 - firme) ** 1.5)) * (1 - Math.min(0.45, nivel(c, ser, 'tiro') * T.nivel)) * (F.projeteis === 1 && !duasMaos(ser, item) ? T.uma_mao_so : duasMaos(ser, item) ? 1 : T.uma_mao) * (1 + (1 - limitar(claro(c, ser) * 3, 0, 1)) * T.escuro) / limitar(fatores(c, ser).mira || 1, 0.4, 1.5); }

// ---- tiro -------------------------------------------------------------------------------------------------------
export function atirar(c, ser, op) {
  const ruim = impedido(c, ser); if (ruim) return ruim; const { sim, B, sorteio: S } = c, T = B.tiro, eu = ser === sim.jogador; const item = itemDeTiro(c, ser); if (!item) return t('combate.motivo.sem_tiro'); if (c.golpes.has(ser.id)) return t('combate.motivo.no_meio'); if (c.recargas.has(ser.id)) { const r = c.recargas.get(ser.id); if (!(item.carga > 0) || r.fase === 'destravar') return t('combate.motivo.recarregando'); c.pararRecarga('tiro', ser); } if (caiu(c, ser) && B.fogo[item.tipo].tipo !== 'fogo') return t('combate.motivo.caido');
  const F = B.fogo[item.tipo], ang = Number.isFinite(op.ang) ? op.ang : ser.ang, d = fichaDaArma(c, item.tipo); if (ser.agarrado && F.tipo !== 'fogo') return t('combate.motivo.sem_espaco');
  if (!(item.carga > 0) && !item.travada && F.tipo !== 'fogo') { const r = recarregar(c, ser); return r; }
  if (item.travada || !(item.carga > 0)) { mover(c, ser, { acao: 'atirar', preparo: 0.04, recuo: T.clique, ang, extra: { arma: item.tipo, seco: true }, impacto: () => { som(c, ser, 'recarregar', 6); sim.eventos.emitir('erro_golpe', { de: ser, arma: item.tipo, motivo: item.travada ? 'travada' : 'vazia' }); } }); if (eu) c.pensar(item.travada ? 'travada' : 'vazia', 'medo', 2); return null; }
  const E = folego(c, ser) < 0.1 ? 1.3 : 1; mover(c, ser, { acao: F.tipo === 'fogo' ? 'atirar' : 'golpe_perfura', preparo: F.preparo, recuo: F.recuo * E, ang, freio: 0.8, extra: { arma: item.tipo }, impacto: (g) => { g.ang += desvioDoCano(c, ser); disparar(c, g, ser, item, F, d); prenderDedo(c, ser, item, F, g.ang, { d }); } }); return null;
}
/** Arma automática: os tiros que faltam da rajada saem em passoRajadas, cada um mais alto e mais torto. */
function prenderDedo(c, ser, item, F, ang, op) { if (F.rajada > 1 && item.carga > 0 && !item.travada) c.rajadas.push({ ser, item, ang, falta: F.rajada - 1, espera: F.entre_rajada, n: 1, ...op }); }
export function passoRajadas(c, dt) {
  for (let i = c.rajadas.length - 1; i >= 0; i--) {
    const q = c.rajadas[i], { ser, item } = q, F = c.B.fogo[item.tipo]; if (!ser.vivo || itemDeTiro(c, ser) !== item || !(item.carga > 0) || item.travada || caiu(c, ser)) { c.rajadas.splice(i, 1); continue; } if ((q.espera -= dt) > 0) continue; q.espera += F.entre_rajada;
    const m = ser === c.sim.jogador ? ser.querer.mira : null, ang = (m === null || m === undefined ? q.ang : m + desvioDoCano(c, ser)) + c.sorteio.sino() * c.B.tropa.rajada.torce * q.n; if (q.op) tiroPerdido(c, ser, item, ang, { ...q.op, abre: q.op.abre * (1 + q.n * c.B.tropa.rajada.solta) }); else disparar(c, { ang }, ser, item, F, q.d); q.n++; if (--q.falta <= 0) c.rajadas.splice(i, 1);
  }
}
/** Dedo endurecido no gatilho: com arma automática, sai a rajada inteira. */
export function rajadaPerdida(c, ser, item, ang, op) { const foi = tiroPerdido(c, ser, item, ang, op); if (foi) prenderDedo(c, ser, item, c.B.fogo[item.tipo], ang, { op }); return foi; }
// ---- cápsula ----------------------------------------------------------------------------------------------------
/** O que sobra do tiro. Arma que ejeta larga na hora; a outra guarda e solta quando abre para recarregar. */
function sobrou(c, ser, item, F) { if (!F.capsula) return; if (!F.ejeta) { item.gastas = (item.gastas || 0) + 1; return; } largarCapsulas(c, ser, F.capsula, 1); }
function largarCapsulas(c, ser, tipo, n) {
  const { sim, B, sorteio: S } = c; let q = 0; for (let i = 0; i < n; i++) if (S.chance(B.tropa.capsula.volta)) q++; if (!q) return; const nova = sim.itens.criar(tipo, { qtd: q, umid: 0 });
  for (const o of sim.mundo.objetosPerto(ser.x, ser.z, B.tropa.capsula.junta_m, ser.k)) if (o.tipo === 'item_chao' && o.item?.tipo === tipo) { sim.itens.juntar(o.item, nova); sim.mundo.mudar(o, { item: o.item }); return; } sim.itens.largar(nova, ser.x + Math.cos(ser.ang) * 0.5, ser.z - Math.sin(ser.ang) * 0.5, ser.k);
}
function disparar(c, g, ser, item, F, d) {
  const { sim, B, sorteio: S } = c, T = B.tiro, eu = ser === sim.jogador; gastarFolego(c, ser, F.folego); const molhada = (item.umid || 0) > 0.5 || chuvaEm(sim, ser.x, ser.z, ser.k) > 0.5; const sujo = item.sujo || 0;
  if (F.tipo === 'chama') { jato(c, ser, item, F, g.ang); gastarArma(c, ser, item, { ...d, desgaste: F.desgaste }, 1); if (eu) sim.habilidades.usar(B.habilidades.tiro, B.aprende.erro, 0.5); return; }
  const velha = Math.max(0, T.bala_boa - (item.condBala ?? 1)) * T.bala_velha; if (F.tipo === 'fogo' && S.chance(F.falha + velha + (molhada ? T.umido_falha : 0))) { item.carga--; som(c, ser, 'recarregar', 6); sim.eventos.emitir('erro_golpe', { de: ser, arma: item.tipo, motivo: 'falhou' }); if (eu) c.pensar(velha > T.umido_falha ? 'falhou_velha' : 'falhou', 'medo', 1); return; }
  if (F.trava && S.chance(F.trava * Math.max(0, sujo - T.sujo_trava) + (1 - item.cond) * T.gasta_trava)) { item.travada = true; som(c, ser, 'recarregar', 6); sim.eventos.emitir('erro_golpe', { de: ser, arma: item.tipo, motivo: 'travou' }); if (eu) c.pensar('travou', 'medo', 1); return; }
  const coice = F.coice * efeito(c, item, 'coice', apoiado(c, ser, item)), firme = eu ? c.mira : limitar(T.outros.base + nivel(c, ser, 'tiro') * T.outros.nivel - panico(c, ser) * T.outros.panico, 0.1, 0.95), abre = abertura(c, ser, item, firme) * (ser.agarrado ? 0.5 : 1); item.carga--; item.sujo = limitar(sujo + F.sujeira * efeito(c, item, 'sujeira'), 0, 1); c.conta.tiros++;
  if (F.tipo === 'fogo') {
    const cala = efeito(c, item, 'ruido'); som(c, ser, 'tiro', F.ruido * cala); sobrou(c, ser, item, F); const dentro = !!sim.mundo.comodo(ser.x, ser.z, ser.k); if (cala > 0.6) if (eu || Math.hypot(ser.x - sim.jogador.x, ser.z - sim.jogador.z) < 6) c.surdo(dentro ? T.surdez_dentro : T.surdez, dentro && eu);
    rajada(c, ser, item, F, d, g.ang, abre, firme); sim.eventos.emitir('fumaca', { x: ser.x, z: ser.z, k: ser.k, qtd: 0.3 });
    if (d.maos === 2 && !duasMaos(ser, item) || fatores(c, ser).forca < T.fraco.forca) if (S.chance(coice * T.fraco.chance)) { if (eu) { c.pensar('coice', 'corpo', 6); sim.saude.ferir(ser, { parte: 'braco', tipo: 'contusao', gravidade: T.fraco.fere * coice, origem: t('combate.causa.coice') }); } if (coice > T.fraco.derruba) derrubar(c, ser, null, -Math.sin(g.ang), -Math.cos(g.ang)); }
    impulso(c, ser, -Math.sin(g.ang), -Math.cos(g.ang), coice * T.empurra_quem_atira);
  } else { som(c, ser, F.som, F.ruido); const a = g.ang + S.sino() * abre * 0.5, muni = F.municao[0]; const dist = F.alcance; lancar(c, ser, sim.itens.criar(item.municao || muni, { cond: item.condFlecha ?? 0.9 }), a, F.vel * (T.corda.vel + firme * (1 - T.corda.vel)), (S.sino() * abre * 0.35 + 0.02), { dano: F.dano * (T.corda.dano + firme * (1 - T.corda.dano)), tipo: F.tipo === 'flecha' ? 'perfura' : 'contusao', arma: item.tipo, some: F.tipo === 'pedra', limite: dist, reto: true }); sim.eventos.emitir('tiro', { de: ser, x: ser.x, y: ser.y + 1.35, z: ser.z, dx: Math.sin(a), dz: Math.cos(a), arma: item.tipo, dist }); }
  gastarArma(c, ser, item, { ...d, desgaste: F.desgaste * (1 + T.sujo_gasta * item.sujo) }, 1); if (eu) { c.mira = Math.max(0, c.mira - coice); sim.habilidades.usar(B.habilidades.tiro, B.aprende.tiro, 0.6); if (item.sujo > 0.5) c.pensar('arma_suja', 'corpo', 120); }
}
/** Corpos na linha, do mais perto ao mais longe. */
function naLinha(c, ser, ang, alcance) { const sx = Math.sin(ang), cz = Math.cos(ang), l = []; for (const s of c.sim.seres()) { if (s === ser || !s.vivo) continue; const dx = s.x - ser.x, dz = s.z - ser.z, ao = dx * sx + dz * cz; if (ao < 0.1 || ao > alcance) continue; const lado = dx * cz - dz * sx; if (Math.abs(lado) > 1 + ao * 0.5) continue; l.push({ s, ao, dx, dz }); } l.sort((a, b) => a.ao - b.ao); return l; }
/** Tiro de mão morta (infectado armado): sem mira e sem recarga. op: { abre, gente: fração do dano em gente viva, teto: gravidade máxima da ferida, origem: texto da ferida, poupa: ser que a bala não acha, sem_cabeca }. O som sai sem dono: quem ouve vai atrás do estampido. */
export function tiroPerdido(c, ser, item, ang, op = {}) {
  const F = c.B.fogo[item.tipo], T = c.B.tiro, { sim } = c, j = sim.jogador; if (F?.tipo !== 'fogo' || !(item.carga > 0)) return false; item.carga--; item.sujo = limitar((item.sujo || 0) + F.sujeira, 0, 1); sim.som.emitir({ tipo: 'tiro', x: ser.x, z: ser.z, k: ser.k, alcance: F.ruido, atirador: ser });
  sobrou(c, ser, item, F); if (Math.hypot(ser.x - j.x, ser.z - j.z) < 6) c.surdo(T.surdez, false); rajada(c, ser, item, F, null, ang, op.abre ?? F.abre, 0, op); sim.eventos.emitir('fumaca', { x: ser.x, z: ser.z, k: ser.k, qtd: 0.3 }); return true;
}
function rajada(c, ser, item, F, d, ang, abre, firme, op = {}) {
  const { sim, B, sorteio: S } = c, T = B.tiro, m = sim.mundo, y = ser.y + 1.38, cand = naLinha(c, ser, ang, F.alcance).filter((q) => q.s !== op.poupa), feridos = new Map(); let maior = 0;
  for (let n = 0; n < F.projeteis; n++) {
    const a = ang + S.sino() * abre * 0.5, sx = Math.sin(a), cz = Math.cos(a); let ate = F.alcance, ox = ser.x, oz = ser.z, k = ser.k;
    for (let v = 0; v < 4; v++) { const b = barreira(m, ox, oz, k, ser.x + sx * ate, ser.z + cz * ate, 1.38, true); if (!b) break; const f = b.obj && sim.dados.moveis[b.obj.tipo]; if (f && f.material === 'vidro' && !b.obj.quebrada && !b.obj.grade) { if (sim.construcao.danificar(b.obj, T.vidro, ser, 'batida')) sim.som.emitir({ tipo: 'vidro', x: b.px, z: b.pz, k: b.k, fonte: ser }); if (b.obj.quebrada) continue; } ate = Math.hypot(b.px - ser.x, b.pz - ser.z); if (f?.quebra) sim.construcao.danificar(b.obj, F.dano * 0.5, ser, 'batida'); sim.eventos.emitir('impacto', { x: b.px, y, z: b.pz, k: b.k, lado: b.lado, tipo: 'tiro' }); break; }
    let forca = 1;
    for (const q of cand) {
      if (forca < 0.2) break; const s = q.s, dx = s.x - ser.x, dz = s.z - ser.z, ao = dx * sx + dz * cz; if (ao < 0 || ao > ate + 0.3 || !s.vivo) continue; const lado = Math.abs(dx * cz - dz * sx); if (lado > (s.r || 0.28) + 0.04) continue; if (Math.abs((s.y || 0) - ser.y) > 1.1 && !m.ve(ser.x, ser.z, y, s.x, s.z, (s.y || 0) + 1.2)) continue; const baixo = noChao(c, s); if (!S.chance(limitar((baixo ? T.deitado : 0.95) / Math.max(0.3, abre * ao * 0.9), 0, 1))) continue;
      const gente = op.gente !== undefined && ehGente(especie(sim, s)); const pesos = baixo ? B.partes.caido : B.partes.normal; let parte = S.chance((T.cabeca + firme * T.cabeca_mira * (ao < T.longe.ate ? 1 : T.longe.cabeca)) * (F.projeteis > 1 ? T.chumbo.cabeca : 1)) && !s.aparencia?.faltando?.includes('cabeca') ? 'cabeca' : sortearParte(c, S, pesos, s, { nivelBate: 0 }); if (gente && op.sem_cabeca && parte === 'cabeca') parte = 'tronco'; const cai = F.projeteis > 1 ? limitar(1.1 - (ao / F.alcance) * T.chumbo.cai, T.chumbo.minimo, 1) : 1; const dano = F.dano * cai * forca * (ao < T.perto_ate ? T.perto : 1) * S.entre(B.golpe.variacao[0], B.golpe.variacao[1]) * (gente ? op.gente : 1); const r = feridos.get(s) || { dano: 0, partes: {}, n: 0, ao, sx, cz }; r.dano += dano; r.n++; r.partes[parte] = (r.partes[parte] || 0) + dano; feridos.set(s, r); maior = Math.max(maior, ao); forca = S.chance(F.atravessa) ? forca * T.perde : 0;
    }
    maior = Math.max(maior, forca > 0 ? Math.min(ate, F.alcance) : 0);
  }
  sim.eventos.emitir('tiro', { de: ser, x: ser.x, y, z: ser.z, dx: Math.sin(ang), dz: Math.cos(ang), arma: item.tipo, dist: maior || F.alcance, abafado: efeito(c, item, 'ruido') < 0.6 });
  for (const [s, r] of feridos) { const e = especie(sim, s); let parte = 'tronco', v = 0; for (const p in r.partes) if (r.partes[p] > v) { v = r.partes[p]; parte = p; } const vida = B.vida[familia(parte)]; const G = T.chumbo; const g = { parte, dano: r.dano, tipo: 'tiro', dx: r.sx, dz: r.cz, de: ser, arma: item.tipo, ...(op.origem ? { origem: op.origem, teto: op.teto } : {}), osso: !op.origem, decepa: r.ao < G.decepa_ate && F.projeteis > 1 && parte !== 'tronco' && r.dano > vida * G.decepa && s !== sim.jogador, esmaga: parte === 'cabeca' && r.dano > vida * T.esmaga && s !== sim.jogador }; const levou = ferir(c, s, g); c.conta.acertos++; if (levou.aparou) { impulso(c, s, r.sx, r.cz, limitar(r.dano / T.empurra, 0.05, 0.3), ser); continue; } if (r.ao < T.perto_ate && g.tipo === 'tiro') respingar(c, ser, s, item, r.dano, 'corte', e); if (s.vivo) { if (S.chance(limitar(r.dano / (parte.startsWith('perna') ? T.derruba.perna : T.derruba.corpo), 0, T.derruba.max))) derrubar(c, s, null, r.sx, r.cz, ser); } impulso(c, s, r.sx, r.cz, limitar(r.dano / T.empurra, 0.1, 0.9), ser); }
}

// ---- recarga ----------------------------------------------------------------------------------------------------
export function motivoRecarga(c, ser) { const item = itemDeTiro(c, ser); if (!item) return t('combate.motivo.sem_tiro'); const F = c.B.fogo[item.tipo]; if (item.travada) return null; if ((item.carga || 0) >= F.capacidade) return t('combate.motivo.cheia'); if (quantas(c, ser, item) > 0) return null; if (item.tipo === 'estilingue' && temPedraNoChao(c, ser)) return null; return t(F.tipo === 'chama' ? 'combate.motivo.sem_combustivel' : F.tipo === 'fogo' ? 'combate.motivo.sem_municao' : F.tipo === 'flecha' ? 'combate.motivo.sem_flecha' : 'combate.motivo.sem_pedra'); }
export function recarregar(c, ser) {
  const ruim = impedido(c, ser); if (ruim) return ruim; const m = motivoRecarga(c, ser); if (m) return m; if (ser.agarrado) return t('combate.motivo.agarrado'); if (c.golpes.has(ser.id)) return t('combate.motivo.no_meio'); if (c.recargas.has(ser.id)) return null; const item = itemDeTiro(c, ser); if (ser === c.sim.jogador) c.sim.acoes.cancelar('recarga'); const r = { ser, item, fase: '', t: 0, dura: 0, postas: 0 }; c.recargas.set(ser.id, r); fase(c, r, item.travada ? 'destravar' : 'abrir'); if (item.gastas > 0) { largarCapsulas(c, ser, c.B.fogo[item.tipo].capsula || 'capsula_vazia', item.gastas); delete item.gastas; } return null;
}
function fase(c, r, nome) { const F = c.B.fogo[r.item.tipo], T = c.B.tiro, f = fatores(c, r.ser), n = nivel(c, r.ser, 'tiro'), mexe = (1 + panico(c, r.ser) * T.recarga.panico + (r.ser.vel > 0.2 ? T.recarga.andando : 0)) / Math.max(0.35, f.acao || 1) / (1 + n * T.nivel_tempo) * efeito(c, r.item, 'recarga'); r.fase = nome; r.t = 0; r.dura = (nome === 'destravar' ? T.trava_tempo : nome === 'abrir' ? F.recarga_abre : nome === 'por' ? F.recarga_um : F.recarga_fecha) * mexe; r.ser.pose = { acao: 'recarregar', t: 0, dur: r.dura, arma: r.item.tipo, fase: nome }; if (F.tipo !== 'chama' || nome !== 'por') som(c, r.ser, F.tipo === 'chama' ? 'agua' : 'recarregar', F.tipo === 'chama' ? 5 : undefined); }
export function passoRecargas(c, dt) {
  for (const [id, r] of c.recargas) {
    const s = r.ser, { sim, B, sorteio: S } = c, F = B.fogo[r.item.tipo]; if (!s.vivo || itemDeTiro(c, s) !== r.item) { c.recargas.delete(id); continue; } if (s.vel > 0) s.vel = Math.min(s.vel, 1.1); r.t += dt; if (s.pose.acao === 'parado') s.pose = { acao: 'recarregar', t: r.t, dur: r.dura, arma: r.item.tipo, fase: r.fase }; if (r.t < r.dura) continue;
    if (r.fase === 'destravar') { r.item.travada = false; if (r.item.carga > 0) { r.item.carga--; } if (s === sim.jogador) c.pensar('destravou', 'corpo', 0); if (motivoRecarga(c, s)) { c.recargas.delete(id); s.pose = { acao: 'parado', t: 0, dur: 0 }; continue; } fase(c, r, 'abrir'); continue; }
    if (r.fase === 'fechar') { c.recargas.delete(id); s.pose = { acao: 'parado', t: 0, dur: 0 }; if (s === sim.jogador) sim.habilidades.usar(B.habilidades.tiro, 0.1, 0.2); continue; }
    if (r.fase === 'por') {
      const pilha = reserva(c, s, r.item)[0]; if (pilha && F.tipo === 'fogo' && S.chance(panico(c, s) * B.tiro.deixa_cair)) { const tipo = pilha.tipo; gastarUm(c, s, pilha); c.soltarNoChao(sim.itens.criar(tipo), s); if (s === sim.jogador) c.pensar('caiu_bala', 'medo', 1); }
      else if (pilha && F.liquido) { if (s === sim.jogador) sim.itens.gastar(pilha, F.litros); else pilha.liquido.litros -= F.litros; r.item.carga = (r.item.carga || 0) + 1; }
      else if (pilha) { const tem = r.item.carga || 0; r.item.condBala = ((r.item.condBala ?? 1) * tem + (pilha.cond ?? 1)) / (tem + 1); r.item.municao = pilha.tipo; r.item.condFlecha = pilha.cond; gastarUm(c, s, pilha); r.item.carga = (r.item.carga || 0) + 1; r.postas++; } else if (r.item.tipo === 'estilingue' && temPedraNoChao(c, s)) { r.item.municao = 'pedra'; r.item.carga = 1; }
    }
    fase(c, r, (r.item.carga || 0) < F.capacidade && !motivoRecarga(c, s) ? 'por' : 'fechar');
  }
}
function gastarUm(c, ser, pilha) { if (ser === c.sim.jogador) c.sim.itens.gastar(pilha, 1); else { pilha.qtd = (pilha.qtd || 1) - 1; if (pilha.qtd <= 0) { const l = ser.bolsos?.itens || ser.itens || [], i = l.indexOf(pilha); if (i >= 0) l.splice(i, 1); } } }

// ---- o que voa --------------------------------------------------------------------------------------------------
/** Põe um item no ar. sobe: inclinação em rad. */
export function lancar(c, de, item, ang, vel, sobe, op = {}) { const sx = Math.sin(ang), cz = Math.cos(ang), y = de.y + c.B.arremesso.altura - 0.15; const p = { id: `p${++c.nProjetil}`, tipo: item.tipo, item, de: de.id, x: de.x + sx * 0.35, y, z: de.z + cz * 0.35, k: de.k, xa: 0, ya: 0, za: 0, vx: sx * vel * Math.cos(sobe), vy: vel * Math.sin(sobe), vz: cz * vel * Math.cos(sobe), gira: 0, t: 0, andou: 0, dano: op.dano ?? 0, golpe: op.tipo || 'contusao', arma: op.arma || item.tipo, some: !!op.some, limite: op.limite ?? 60, reto: !!op.reto, aceso: !!op.aceso, sorte: op.sorte ?? 1 }; p.xa = p.x; p.ya = p.y; p.za = p.z; c.projeteis.push(p); return p; }
const quem = (c, id) => { if (id === c.sim.jogador.id) return c.sim.jogador; return c.sim.serenados.porId?.(id) || c.sim.npcs.lista.find((s) => s.id === id) || c.sim.animais.lista.find((s) => s.id === id) || null; };
export function passoProjeteis(c, dt) {
  const { sim, B } = c, m = sim.mundo, A = B.arremesso;
  for (let i = c.projeteis.length - 1; i >= 0; i--) {
    const p = c.projeteis[i]; p.xa = p.x; p.ya = p.y; p.za = p.z; p.t += dt; const v = Math.hypot(p.vx, p.vz), n = Math.max(1, Math.ceil((v * dt) / 0.3)), h = dt / n; let fim = false;
    for (let q = 0; q < n && !fim; q++) {
      const nx = p.x + p.vx * h, nz = p.z + p.vz * h; p.vy -= 9.8 * (p.reto ? 0.55 : 1) * h; const ny = p.y + p.vy * h, chao0 = m.altura(p.x, p.z, p.k); const b = barreira(m, p.x, p.z, p.k, nx, nz, Math.max(0.05, p.y - (Number.isNaN(chao0) ? p.y : chao0)), true);
      if (b) { const f = b.obj && sim.dados.moveis[b.obj.tipo]; if (f?.material === 'vidro' && !b.obj.quebrada && !b.obj.grade && (b.obj.tabuas || 0) < 3 && sim.construcao.danificar(b.obj, A.vidro + p.dano, quem(c, p.de), 'batida')) { sim.som.emitir({ tipo: 'vidro', x: b.px, z: b.pz, k: b.k, fonte: quem(c, p.de) }); p.vx *= 0.6; p.vz *= 0.6; continue; } if (f?.quebra && b.obj.lado !== undefined) sim.construcao.danificar(b.obj, p.dano * 0.4, quem(c, p.de), 'batida'); p.x = b.px - p.vx * 0.012; p.z = b.pz - p.vz * 0.012; p.vx *= -0.12; p.vz *= -0.12; p.dano *= 0.2; if (pousar(c, p, true)) fim = true; else continue; break; }
      p.x = nx; p.z = nz; p.y = ny; p.andou += v * h; p.gira += v * h * 2.2; const kn = m.camadaAbaixo(p.x, p.z, p.y + 0.12); if (kn !== NADA) p.k = kn; const alvo = p.dano > 1 && acharAlvo(c, p, A.raio); if (alvo) { fim = acertarNoAr(c, p, alvo); if (fim) break; } const chao = m.altura(p.x, p.z, p.k); if (Number.isNaN(chao) || p.y <= chao + 0.03) { if (!Number.isNaN(chao)) p.y = chao; pousar(c, p, false); fim = true; } else if (p.t > 6 || p.andou > p.limite * 2) { pousar(c, p, false); fim = true; }
    }
    if (fim) c.projeteis.splice(i, 1);
  }
}
function acharAlvo(c, p, raio) { let melhor = null, d0 = raio; for (const s of c.sim.seres()) { if (!s.vivo || (s.id === p.de && p.andou < 1.2) || p.bateu === s.id) continue; const d = Math.hypot(s.x - p.x, s.z - p.z) - ((s.r || 0.28) - 0.28); const alto = noChao(c, s) ? 0.55 : (s.aparencia?.altura ?? s.altura ?? 1.7) + 0.1; if (d < d0 && p.y > (s.y || 0) - 0.1 && p.y < (s.y || 0) + alto) { d0 = d; melhor = s; } } return melhor && c.sorteio.chance(limitar(p.sorte * (1.25 - d0 / raio * 0.5), 0, 1)) ? melhor : ((p.bateu = melhor?.id ?? p.bateu), null); }
function acertarNoAr(c, p, s) {
  const { sim, B, sorteio: S } = c, A = B.arremesso, de = quem(c, p.de), v = Math.hypot(p.vx, p.vz) || 1, dx = p.vx / v, dz = p.vz / v; if (p.aceso) { estourar(c, p); return true; } const alt = p.y - (s.y || 0), baixo = noChao(c, s); const parte = baixo ? sortearParte(c, S, B.partes.caido, s) : alt > 1.42 && !s.aparencia?.faltando?.includes('cabeca') ? 'cabeca' : alt < 0.75 ? S.um(['perna_e', 'perna_d']) : sortearParte(c, S, { tronco: 60, braco_e: 14, braco_d: 14, cabeca: 8 }, s); const e = especie(sim, s); const r = ferir(c, s, { parte, dano: p.dano * S.entre(B.golpe.variacao[0], B.golpe.variacao[1]), tipo: p.golpe, dx, dz, de, arma: p.arma, item: p.item, osso: p.golpe === 'contusao' && p.dano > A.osso }); c.conta.acertos++; if (de === sim.jogador) sim.habilidades.usar(B.habilidades.arremesso, B.aprende.acerto, 0.6);
  if (s.vivo && p.golpe === 'contusao') { if (S.chance(limitar(p.dano / A.derruba + (parte === 'cabeca' ? A.derruba_cabeca : 0), 0, 0.7))) derrubar(c, s, null, dx, dz, de); else if (e === 'serenado') sim.serenados.empurrar(s, dx, dz, limitar(p.dano / 60, 0.1, 0.45)); } if (vidro(c, p)) return true;
  if (p.golpe !== 'contusao' && !r.segurou && S.chance(A.crava)) { if (p.arma === 'arco_improvisado' && S.chance(B.tiro.flecha_quebra)) return true; p.item.sangue = 0.7; p.item.cond = Math.max(0.05, (p.item.cond ?? 1) - A.gasta); c.cravar(s, p.item); return true; } if (p.some) return true; p.vx *= -0.1; p.vz *= -0.1; p.dano = 0; return false;
}
const quebravel = (c, tipo) => !!c.B.armas[tipo]?.vidro || !!c.sim.dados.itens[tipo]?.etiquetas.some((e) => e === 'vidro') || c.B.arremesso.vidros.includes(tipo);
function vidro(c, p) { if (!quebravel(c, p.tipo)) return false; c.sim.som.emitir({ tipo: 'vidro', x: p.x, z: p.z, k: p.k, alcance: c.B.arremesso.ruido_vidro, fonte: quem(c, p.de) }); if (c.sim.dados.itens.caco_vidro) c.sim.itens.largar(c.sim.itens.criar('caco_vidro'), p.x, p.z, p.k); c.sim.eventos.emitir('impacto', { x: p.x, y: p.y, z: p.z, k: p.k, tipo: 'vidro' }); return true; }
/** Chegou no chão ou na parede. Devolve true se acabou o voo. */
function pousar(c, p, naParede) {
  const { sim, B } = c, A = B.arremesso; if (p.aceso) { estourar(c, p); return true; } if (vidro(c, p)) return true; const kg = sim.dados.itens[p.tipo]?.peso_kg || 0.1; const alc = p.reto ? 6 : limitar(3 + kg * 4, 3, A.ruido); sim.som.emitir({ tipo: 'golpe', x: p.x, z: p.z, k: p.k, alcance: alc, fonte: null }); if (naParede && !p.reto) { p.vy = Math.min(p.vy, 0); return false; } if (naParede && p.reto || !p.some) { if (p.arma === 'arco_improvisado' && c.sorteio.chance(B.tiro.flecha_quebra)) return true; if (!p.some) sim.itens.largar(p.item, p.x, p.z, p.k); } return true;
}
/** Coquetel e rojão. */
function estourar(c, p) {
  const { sim, B } = c, A = B.arremesso, de = quem(c, p.de), x = Math.floor(p.x), z = Math.floor(p.z); if (estouroDeTropa(c, p, de)) return; if (sim.dados.itens[p.tipo]?.etiquetas.includes('rojao')) { sim.som.emitir({ tipo: 'rojao', x: p.x, z: p.z, k: p.k, fonte: de }); sim.eventos.emitir('impacto', { x: p.x, y: p.y, z: p.z, k: p.k, tipo: 'rojao' }); return; }
  sim.som.emitir({ tipo: 'vidro', x: p.x, z: p.z, k: p.k, fonte: de }); const ch = chuvaEm(sim, p.x, p.z, p.k); sim.fogo.acender(x, z, p.k, A.chama * (1 - ch * 0.5), 'coquetel'); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (c.sorteio.chance(A.chama_espalha * (1 - ch * 0.6)) && !barreira(sim.mundo, p.x, p.z, p.k, x + dx + 0.5, z + dz + 0.5, 0.4)) sim.fogo.acender(x + dx, z + dz, p.k, A.chama * 0.6, 'coquetel');
  for (const s of [...sim.seres()]) { if (!s.vivo || Math.hypot(s.x - p.x, s.z - p.z) > A.chama_raio || Math.abs((s.y || 0) - p.y) > 2) continue; const e = especie(sim, s); if (e === 'serenado' && sim.serenados.queimar) sim.serenados.queimar(s, A.chama * (1 - ch * 0.6)); ferir(c, s, { parte: 'tronco', dano: A.chama_dano, tipo: 'fogo', dx: 0, dz: 0, de, arma: p.tipo }); }
}
export function motivoArremesso(c, ser, item) {
  if (!item) return t('combate.motivo.nada'); const ruim = impedido(c, ser); if (ruim) return ruim; if (caiu(c, ser)) return t('combate.motivo.caido'); if (ser.agarrado) return t('combate.motivo.agarrado'); if (c.golpes.has(ser.id)) return t('combate.motivo.no_meio'); const { sim, B } = c, def = sim.dados.itens[item.tipo], kg = def?.peso_kg ?? 1; if (kg > B.arremesso.max_quilos) return t('combate.motivo.pesado'); if (ser === sim.jogador && ser.maos.dir !== item && ser.maos.esq !== item && !sim.itens.todosDoJogador().includes(item)) return t('combate.motivo.nao_tenho');
  if (def?.etiquetas.some((e) => e === 'fogo_arma' || e === 'rojao') && ser === sim.jogador && !sim.itens.todosDoJogador().some((i) => sim.itens.tem(i, 'acende') && i !== item)) return t('combate.motivo.sem_fogo'); return null;
}
export function arremessar(c, ser, item, x, z) {
  const ruim = motivoArremesso(c, ser, item); if (ruim) return ruim; const { sim, B, sorteio: S } = c, A = B.arremesso, def = sim.dados.itens[item.tipo], kg = def.peso_kg || 0.1, f = fatores(c, ser), n = nivel(c, ser, 'arremesso'); let dx = x - ser.x, dz = z - ser.z, d = Math.hypot(dx, dz); const ang = d > 0.05 ? anguloPara(dx, dz) : ser.ang; const alcance = (A.alcance * limitar(f.forca, 0.4, 1.4)) / (1 + kg * A.quilo_alcance); d = limitar(d, 0.8, alcance); const deTropa = tipoDeEstouro(def), aceso = !!deTropa || def.etiquetas.some((e) => e === 'fogo_arma' || e === 'rojao'); gastarFolego(c, ser, A.folego * (1 + kg * A.quilo_folego)); cansar(c, ser, A.cansa + kg * A.cansa_quilo);
  mover(c, ser, { acao: 'golpe_cima', preparo: (A.preparo + kg * A.quilo_preparo + (aceso && !deTropa ? A.acende : 0)) / Math.max(0.4, f.acao || 1), recuo: A.recuo, ang, extra: { arma: item.tipo, arremesso: true }, impacto: () => {
    let voa = item; if ((item.qtd || 1) > 1) { voa = sim.itens.criar(item.tipo, { cond: item.cond }); ser === sim.jogador ? sim.itens.gastar(item, 1) : item.qtd--; } else if (!c.tirarDoCorpo(ser, item)) return;
    const erro = (A.erro - n * A.erro_nivel + panico(c, ser) * A.panico) * (1 + kg * A.quilo_erro), a = ang + S.sino() * erro * 0.35, dist = Math.max(0.5, d * (1 + S.sino() * erro * 0.35)); const vel = (A.vel * limitar(f.forca, 0.5, 1.3)) / (1 + kg * A.quilo_vel), y0 = ser.y + A.altura - 0.15, alvo = naLinha(c, ser, a, dist + 0.8).find((q) => Math.abs(q.ao - dist) < 0.9); const yf = alvo && !aceso ? (alvo.s.y || 0) + (noChao(c, alvo.s) ? 0.2 : 1.15 + S.entre(-0.2, 0.5)) : (sim.mundo.altura(ser.x + Math.sin(a) * dist, ser.z + Math.cos(a) * dist, ser.k) || ser.y); const tempo = dist / vel; const vy = (yf - y0 + 4.9 * tempo * tempo) / tempo; const da = fichaDaArma(c, item.tipo); const ponta = da.tipo !== 'contusao' && S.chance(A.ponta + n * A.ponta_nivel);
    const p = lancar(c, ser, voa, a, vel, 0, { dano: aceso ? 2 : A.dano_base + A.dano_por_quilo * Math.sqrt(kg) * limitar(vel / 10, 0.5, 1.3) + (ponta ? da.dano * A.ponta_dano : 0), tipo: ponta ? da.tipo : 'contusao', arma: item.tipo, aceso, sorte: 1.1 - erro }); p.vy = vy; sim.eventos.emitir('arremesso', { de: ser, tipo: item.tipo, x: ser.x + Math.sin(a) * dist, z: ser.z + Math.cos(a) * dist }); escorregar(c, ser, 0.6);
  } }); return null;
}
