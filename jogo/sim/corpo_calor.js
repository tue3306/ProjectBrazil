// Troca de calor do corpo com o lugar: ar, umidade, vento, sol, fogo por perto, roupa por parte, roupa molhada e esforço.
// Conta física simplificada (watts por m² de pele). Serve ao que o corpo sente agora e à previsão de uma noite de sono.
import { limitar, degrauSuave } from '../core/contas.js';
export const PARTES_ROUPA = ['cabeca', 'rosto', 'tronco', 'casaco', 'pernas', 'pes', 'maos'];
/** Queima agora? Vale para fogão, fogueira, braseiro, gerador, vela. */
export const aceso = (o) => (o.aceso ?? o.ligado) === true && !o.quebrada;
const MEIO = {}, ROUPA = {}, SALDO = {};

/** O que o lugar faz com quem está nele. Devolve sempre o mesmo objeto (não guarde). */
export function meio(sim, b, x, z, k, saida = MEIO) {
  const a = sim.clima.agora(x, z), comodo = sim.mundo.comodo(x, z, k), coberto = !!comodo || sim.mundo.coberto(x, z, k);
  saida.ar = sim.clima.temperaturaEm(x, z, k); saida.umid = limitar(sim.clima.umidadeEm(x, z, k), 0, 1); saida.dentro = !!comodo; saida.coberto = coberto; saida.comodo = comodo;
  saida.vento = (a.vento?.forca || 0) * (comodo ? b.dentro_vento : coberto ? 0.6 : 1); saida.sol = coberto ? 0 : a.sol || 0; saida.chuva = coberto ? 0 : a.chuva || 0; saida.fogo = 0; saida.ventilador = false; saida.pertoDoFogo = null;
  let copa = 1; // árvore de copa fechada tampa o sol de quem está debaixo
  for (const o of sim.mundo.objetosPerto(x, z, b.fogo_m, k)) {
    const passa = b.copa[o.tipo]; if (passa !== undefined) { if (passa < copa && Math.hypot(o.x + 0.5 - x, o.z + 0.5 - z) <= b.copa_m) copa = passa; continue; } const w = b.fogo_w[o.tipo]; const vent = o.tipo === 'ventilador'; if (!w && !vent) continue; if (!vent && !aceso(o)) continue; const c = sim.mundo.centro(o), d = Math.hypot(c.x - x, c.z - z);
    if (vent) { if (d <= b.ventilador_m && !o.quebrada && sim.energia.funcionando(o) > 0.3) { saida.ventilador = true; saida.vento = Math.min(1, saida.vento + b.ventilador); } continue; }
    saida.fogo += w / (1 + d * d * 0.35); if (!saida.pertoDoFogo && w > 60) saida.pertoDoFogo = o;
  }
  saida.sol *= copa; const focos = sim.fogo.focos; for (let i = 0; i < focos.length; i++) { const f = focos[i]; if (f.k !== k) continue; const d2 = (f.x + 0.5 - x) ** 2 + (f.z + 0.5 - z) ** 2; if (d2 < 64) saida.fogo += (b.incendio_w * (f.forca ?? 0.5)) / (1 + d2 * 0.4); }
  return saida;
}
/** Agasalho vestido: { clo, seca_chuva 0..1, sombra: bool, molhado 0..1 (média das peças e da pele) } */
export function agasalho(sim, b, vestindo, pele = 0, saida = ROUPA) {
  let calor = 0, molhado = 0, chuva = 0, sombra = false; const itens = sim.dados.itens;
  for (let i = 0; i < PARTES_ROUPA.length; i++) {
    const parte = PARTES_ROUPA[i], peso = b.parte[parte], it = vestindo?.[parte], d = it && itens[it.tipo]; if (!d) { molhado += peso * pele; continue; }
    const u = it.umid || 0; calor += peso * (d.calor || 0) * (1 - b.molhada_perde * u); molhado += peso * u; if (d.capuz && it.capuz) calor += b.capuz_calor; if (d.seca_chuva) chuva = Math.max(chuva, d.seca_chuva * (d.capuz && !it.capuz ? b.capuz_baixo : 1)); if (parte === 'cabeca' && d.etiquetas?.includes('sombra')) sombra = true;
  }
  saida.clo = b.clo_base + b.clo_roupa * calor; saida.molhado = limitar(molhado / 1.02, 0, 1); saida.seca_chuva = chuva; saida.sombra = sombra; return saida;
}
/** Sobra ou falta de calor, em W/m². met: esforço. Devolve { saldo, suor (W que o corpo pede para esfriar), suorMax, sente -1 (gelado) a 1 (sufocado) } */
export function balanco(b, m, r, met, op = {}, saida = SALDO) {
  trocar(b, m, r, met, op, saida); if (!(op.coberta > 0) || !op.deitado || saida.saldo <= 0) return saida;
  // Ninguém ferve debaixo da coberta: empurra com o pé e fica só com o que precisa.
  trocar(b, m, r, met, op, saida, true); if (saida.saldo < 0) { saida.saldo = 0; saida.suor = 0; saida.sente = 0; } return saida;
}
function trocar(b, m, r, met, { coberta = 0, deitado = false, chaoFrio = false, calorTraco = 0, frioTraco = 0 }, saida, descoberto = false) {
  if (descoberto) coberta = 0;
  const clo = Math.max(0.03, r.clo + coberta * b.clo_coberta * (1 - 0.5 * r.molhado) + (chaoFrio ? b.clo_chao : deitado ? b.clo_colchao : 0)); const arClo = b.ar_clo / (1 + b.vento_ar * m.vento * (coberta ? 0.5 : 1));
  const produz = met * b.met_w * b.aproveita, sol = m.sol * b.sol_w * (r.sombra ? b.sombra : 1), seco = (b.pele - m.ar) / (0.155 * (clo + arClo)); const evapora = r.molhado * b.evapora_w * (1 - 0.6 * m.umid) * (1 + 1.5 * m.vento) * limitar((34 - m.ar) / 14 + 0.35, 0.2, 1.4);
  const saldo = produz + sol + m.fogo - seco - evapora; const vapor = 0.6108 * Math.exp((17.27 * m.ar) / (m.ar + 237.3)) * m.umid; const suorMax = Math.max(8, b.suor_w_por_kpa * (5.6 - vapor) * (1 + 1.2 * m.vento)); const abafa = Math.max(0, m.ar - b.abafado_de[0]) * Math.max(0, m.umid - b.abafado_de[1]) * b.abafado * (1 - Math.min(0.9, m.vento * 1.4));
  let s = saldo + abafa; const limite = deitado ? b.sente_w.deitado : s > 0 ? b.sente_w.calor : b.sente_w.frio; s = s > 0 ? (s / limite) * (b.suor_ref / suorMax) ** b.suor_alivia * (1 - 0.6 * calorTraco) : (s / limite) * (1 - 0.6 * frioTraco);
  saida.saldo = saldo; saida.suor = Math.max(0, saldo); saida.suorMax = suorMax; saida.sente = limitar(s, -1, 1);
}
/** Um minuto da temperatura de dentro. c: { temp, molhado }. alvo: 37 + febre. Devolve watts gastos tremendo. */
export function minutoDaTemperatura(b, c, s, alvo, resisteFrio = 0, resisteCalor = 0) {
  let treme = 0; const antes = c.temp;
  if (s.saldo > s.suorMax) c.temp += (s.saldo - s.suorMax) * b.aquece_por_min * Math.max(0.3, 1 - 0.6 * resisteCalor);
  else if (s.saldo < -b.aperta_w) { const falta = -s.saldo - b.aperta_w; const forca = c.temp < 33 ? 0.25 : 1; treme = Math.min(falta, b.treme_w * forca); const sobra = falta - treme; if (sobra > 0) c.temp -= sobra * b.esfria_por_min * Math.max(0.3, 1 - 0.6 * resisteFrio); else c.temp += (alvo - c.temp) * b.volta_min * 0.5; }
  if (s.saldo <= s.suorMax && s.saldo >= -b.aperta_w) c.temp += (alvo - c.temp) * b.volta_min;
  c.temp = limitar(c.temp, 24, 44); c.tempSobe = c.temp - antes; return treme;
}
/** 0..4 e o lado: frio (-1) ou calor (1). */
export function nivelDeCalor(b, temp, sente, febre = 0) {
  const t = temp - febre; if (t <= b.niveis_frio[2]) return -4; if (t <= b.niveis_frio[1]) return -3; if (t >= b.niveis_calor[2]) return 4; if (t >= b.niveis_calor[1]) return 3; if (t <= b.niveis_frio[0]) return -2; if (t >= b.niveis_calor[0]) return 2;
  const a = Math.abs(sente); return a < b.sente[0] ? 0 : (a < b.sente[1] ? 1 : 2) * Math.sign(sente);
}
/** Molha e seca as peças do corpo durante um minuto. c.pele: pele molhada 0..1. */
export function minutoDaUmidade(sim, b, c, m, vestindo, met) {
  const seca = b.seca_min * (1 + b.seca_vento * m.vento) * Math.max(0.08, 1.15 - m.umid) * limitar(1 + (m.ar - 20) * 0.04, 0.35, 2) * (1 + (m.fogo > 25 ? b.seca_fogo * Math.min(1, m.fogo / 90) : 0)) * (1 + m.sol) * (1 + (met - 1) * 0.08); let capa = 0, pele = 0; /* capuz baixado molha cabelo e pescoço; tronco e pernas continuam debaixo da capa */
  if (m.chuva > 0) for (const p of PARTES_ROUPA) { const it = vestindo?.[p]; const d = it && sim.dados.itens[it.tipo]; if (d?.seca_chuva) { capa = Math.max(capa, d.seca_chuva); pele = Math.max(pele, d.seca_chuva * (d.capuz && !it.capuz ? b.capuz_baixo : 1)); } } const capuz = !!vestindo?.casaco?.capuz;
  const molha = m.chuva * b.chuva_min; c.pele = limitar(c.pele + molha * (1 - pele) - seca * b.pele_seca, 0, 1);
  for (const p of PARTES_ROUPA) { const it = vestindo?.[p]; if (!it) continue; const d = sim.dados.itens[it.tipo]; const veda = d?.seca_chuva ? 1 : p === 'cabeca' || p === 'rosto' ? (capuz ? Math.max(capa, 0.4) : 0) : p === 'pes' ? (d?.etiquetas?.includes('impermeavel') ? 0.95 : capa * 0.4) : p === 'casaco' ? 0 : p === 'tronco' && vestindo.casaco ? Math.max(capa, 0.35) : capa * (p === 'pernas' ? 0.7 : 1); const u = (it.umid || 0) + molha * (1 - veda) - seca * (p === 'tronco' && vestindo.casaco ? 0.6 : 1); it.umid = u < 0.004 ? 0 : u > 1 ? 1 : u; }
}
/** Mosquito naquele lugar e hora, 0..1. */
export function mosquitos(sim, b, m, x, z, k, hora) {
  const q = b.mosquito; const noite = hora >= q.horas[0] || hora < q.horas[1] ? 1 : q.dia; let v = degrauSuave(q.temp[0], q.temp[1], m.ar) * degrauSuave(q.umidade[0], q.umidade[1], m.umid) * noite * (1 - q.vento * Math.min(1, m.vento * 1.5)); if (v <= 0) return 0;
  for (const o of sim.mundo.objetosPerto(x, z, q.agua_m, k)) if (o.parada > 0.3 || (o.tipo === 'balde_goteira' && (o.litros || 0) > 0.3) || o.tipo === 'pneus') { v += q.agua_parada; break; }
  if (m.dentro && !janelaAberta(sim, m.comodo)) v *= q.fechado; if (m.pertoDoFogo) v *= q.fumaca; return limitar(v, 0, 1);
}
/** Janela ou porta do cômodo aberta, quebrada ou sem folha: quantas. */
export function aberturas(sim, comodo) {
  let n = 0; if (!comodo) return 9; for (const o of sim.mundo.objetosPerto((comodo.x0 + comodo.x1) / 2, (comodo.z0 + comodo.z1) / 2, Math.hypot(comodo.x1 - comodo.x0, comodo.z1 - comodo.z0) / 2 + 1, comodo.k)) if (o.lado !== undefined && (o.aberta || o.quebrada) && (o.tabuas || 0) < 3 && o.x >= comodo.x0 - 1 && o.x <= comodo.x1 && o.z >= comodo.z0 - 1 && o.z <= comodo.z1) n++; return n;
}
const janelaAberta = (sim, comodo) => aberturas(sim, comodo) > 0;
