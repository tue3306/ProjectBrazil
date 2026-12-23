// Motor, marcha, combustível, bateria, calor e tudo o que faz barulho num veículo. Também a perna de quem pedala, o braço de quem rema e o cavalo.
import { limitar, seguir } from '../core/contas.js';
import { gastarPeca } from './veiculos_estrago.js';
import { t } from '../core/texto.js';

export const TIPOS = ['gasolina', 'etanol', 'diesel'];
export const litros = (v) => (v.tanque ? v.tanque.gasolina + v.tanque.etanol + v.tanque.diesel : 0);
/** O que há no tanque: { litros, tipo (o que manda), errado 0..1, agua 0..1, etanol 0..1, qualidade 0..1, dias } */
export function combustivel(sis, v) {
  const q = v.tanque, B = sis.b.combustivel, l = litros(v), serve = sis.modelo(v).combustiveis || []; if (!q || l <= 0.001) return { litros: 0, tipo: null, errado: 0, agua: 0, etanol: 0, qualidade: 0, dias: 0 };
  const tipo = TIPOS.reduce((a, b) => (q[b] > q[a] ? b : a), 'gasolina'); let errado = 0; for (const c of TIPOS) if (!serve.includes(c)) errado += q[c]; errado /= l; const agua = q.agua / (l + q.agua); const dias = Math.max(0, (sis.sim.tempo.minutos - q.nasc) / 1440), f = B[tipo];
  const idade = dias <= f.bom_dias ? 1 : Math.max(B.qualidade_min, 1 - ((dias - f.bom_dias) / (f.ruim_dias - f.bom_dias)) * (1 - B.qualidade_min)); return { litros: l, tipo, errado, agua, etanol: q.etanol / l, dias, qualidade: limitar(idade * (1 - Math.min(1, agua * B.agua_estraga)) * (1 - Math.min(1, errado * 1.4) * B.errado_estraga), 0, 1) };
}
/** Põe combustível no tanque, com a idade média e a água que vier junto. Devolve quanto coube. */
export function abastecer(sis, v, tipo, l, { nasc = sis.sim.tempo.minutos, agua = 0 } = {}) { const max = sis.tanqueMax(v), tem = litros(v) + v.tanque.agua, cabe = Math.max(0, Math.min(l, max - tem)); if (cabe <= 0) return 0; const puro = tipo === 'agua' ? 0 : cabe * (1 - agua), antes = litros(v); if (puro > 0) { v.tanque.nasc = antes > 0 ? (v.tanque.nasc * antes + nasc * puro) / (antes + puro) : nasc; v.tanque[tipo] += puro; } v.tanque.agua += cabe - puro; sis.tocado(v); if (v.f) v.f.sujo = true; return cabe; }
/** Tira do tanque, na proporção do que há. Devolve { tipo, litros, agua, nasc } */
export function tirarDoTanque(sis, v, l) { const tem = litros(v), q = Math.min(l, tem), f = combustivel(sis, v), sai = { tipo: f.tipo, litros: q, agua: f.agua, nasc: v.tanque.nasc, etanol: f.etanol, errado: 0 }; if (q > 0) { const r = 1 - q / tem; for (const c of [...TIPOS, 'agua']) v.tanque[c] *= r; if (litros(v) < 0.005) for (const c of TIPOS) v.tanque[c] = 0; } sis.tocado(v); return sai; }

/** Marcha e giro. Preenche v.marcha e v.rotacao. */
function cambio(sis, v, m, vab, acel, dt) {
  const M = sis.b.motor; if (v.troca > 0) v.troca -= dt; if (v.marcha < 1) v.marcha = 1; const teto = (g) => m.vmax * Math.pow(g / m.marchas, 0.92); const u = vab / teto(v.marcha);
  if (u > M.sobe_marcha && v.marcha < m.marchas && acel > 0) { v.marcha++; v.troca = M.corte_troca_s; } else if (v.marcha > 1 && vab / teto(v.marcha - 1) < M.desce_marcha + 0.24) { v.marcha--; v.troca = M.corte_troca_s * 0.6; }
  const alvo = limitar(M.lenta + (1 - M.lenta) * (v.patina ? Math.max(0.55, acel) : (vab / teto(v.marcha)) * 0.92 + acel * 0.1), M.lenta, 1); v.rotacao = seguir(v.rotacao, v.troca > 0 ? alvo * 0.7 : alvo, 7, dt);
}
/** Quanto do empurrão máximo vai para a roda agora, de -1 (ré) a 1. Chamado a cada sub-passo. */
export function impulsoDoMotor(sis, v, vf, dt) {
  const m = v.f.m, e = v.entrada, M = sis.b.motor, vab = Math.abs(vf); let q = v.motorista ? limitar(e.acel, -1, 1) : 0; if (v.disparada > 0) q = 1;
  if (m.classe === 'carrinho') return 0; if (m.animal) return q === 0 || !v.cavaloPuxa ? 0 : q * v.cavaloPuxa;
  if (m.classe === 'bicicleta' || m.remo) { if (!v.motorista || q === 0) return 0; const peca = m.remo ? v.pecas.remo : v.pecas.corrente; if (!peca) return m.remo ? q * 0.18 : 0; return q * v.perna * (e.forte ? 1 : 0.66) * (1 + sis.b.bicicleta.arranque * Math.max(0, 1 - vab / sis.b.bicicleta.arranque_ate)) * (0.7 + 0.3 * Math.min(1, peca * 2)); }
  if (v.motor !== 'ligado') { v.rotacao = seguir(v.rotacao, v.partida ? 0.12 : 0, 5, dt); return 0; }
  const freando = q < 0 && vf > sis.b.fisica.re_abaixo; cambio(sis, v, m, vab, freando ? 0 : Math.abs(q), dt); if (q < 0 && !freando) { v.marcha = -1; v.rotacao = seguir(v.rotacao, M.lenta + (1 - M.lenta) * limitar(vab / m.re, 0, 1), 7, dt); } if (v.engasgo > 0 || q === 0 || freando || v.troca > 0) return 0; return q * v.rende;
}
const pior = (a, id, v) => (v < a.v ? { id, v } : a);
/** O que mais atrapalha este motor agora: { id, v 0..1 (1 = nada) } */
export function diagnostico(sis, v) {
  const p = v.pecas, c = combustivel(sis, v), M = sis.b.motor; let a = { id: 'nada', v: 1 }; if ('motor' in p) a = pior(a, 'motor', Math.min(1, (p.motor ?? 0) / M.falha_de)); if ('velas' in p) a = pior(a, 'velas', Math.min(1, (p.velas ?? 0) / 0.4)); if (c.litros > 0) { a = pior(a, c.agua > 0.04 ? 'agua' : c.errado > 0.2 ? 'errado' : 'velho', Math.min(1, c.qualidade / 0.6)); } else a = { id: 'seco', v: 0 }; if (v.afogado > 0) a = { id: 'molhado', v: 0 }; return a;
}
const precisaBateria = (sis, v) => !sis.modelo(v).pedal && 'bateria' in v.pecas; export const forcaDaBateria = (v) => (v.pecas.bateria > 0.05 ? v.carga * (0.45 + 0.55 * v.pecas.bateria) : 0);
/** Gira a chave (ou junta os fios, ou dá no pedal). tranco: pega com o carro andando, sem bateria. */
export function darPartida(sis, v, { tranco = false } = {}) {
  const M = sis.b.motor, S = sis.sorteio; const f = forcaDaBateria(v), sem = precisaBateria(sis, v) && !tranco; if (sem) v.carga = Math.max(0, v.carga - M.partida_carga); const fraca = sem && f < M.gira_firme; v.partida = { t: 0, dur: tranco ? 0.35 : sem && f < M.gira_de ? 0.5 : S.entre(...M.partida_s) * (fraca ? 1.5 : 1), tranco, forca: tranco ? 1 : sem ? f : 1 }; sis.acordar(v); sis.tocado(v); if (!(sem && f < M.gira_de)) sis.som(v, 'motor', sis.b.som.partida);
}
function fimDaPartida(sis, v) {
  const { tranco, forca } = v.partida, M = sis.b.motor, S = sis.sorteio, p = v.pecas; v.partida = null; const nao = (qual) => { if (sis.dentro(v)) sis.dizer(`veiculos.partida.${qual}`, 'corpo', 0); sis.sim.eventos.emitir('veiculo:partida', { veiculo: v, pegou: false, motivo: qual }); return false; };
  if (!tranco && precisaBateria(sis, v) && forca < M.gira_de) return nao('sem_bateria'); if ('motor' in p && !(p.motor > M.motor_min)) return nao('motor_morto'); if (litros(v) < 0.05) { if (sis.dentro(v) && !(sis.sim.segundos - (sis.avisouSeco ?? -99) < 45)) { sis.avisouSeco = sis.sim.segundos; sis.avisar('veiculos.aviso.seco', 'ruim'); } return nao('seco'); } if (v.afogado > 0) return nao('molhado'); if ('velas' in p && !(p.velas > M.vela_min)) return nao('velas');
  const c = combustivel(sis, v), temp = sis.sim.clima.temperaturaEm(v.x, v.z, v.k); const frio = c.etanol > 0.6 && temp < M.frio_etanol_de && v.temperatura < 0.3; let chance = (0.4 + 0.6 * Math.min(1, (p.motor ?? 1) * 1.7)) * (0.35 + 0.65 * Math.min(1, (p.velas ?? 1) * 2)) * (0.15 + 0.85 * Math.min(1, c.qualidade * 1.5)) * (frio ? M.frio_etanol : 1) * (forca < M.gira_firme && !tranco ? 0.62 : 1); if (tranco) chance *= M.tranco_chance;
  if (!S.chance(chance)) { const d = diagnostico(sis, v); return nao(frio ? 'frio' : d.v < 0.85 ? d.id : forca < M.gira_firme && !tranco ? 'fraca' : 'tosse'); }
  v.motor = 'ligado'; v.rotacao = 0.3; v.tFalha = S.entre(...M.falha_cada_s); v.engasgo = 0; if (sis.dentro(v)) sis.dizer(v.jaPegou ? 'veiculos.partida.pegou' : 'veiculos.partida.pegou_primeira', 'corpo', v.jaPegou ? 40 : 0); if (!v.jaPegou && sis.dentro(v)) { sis.sim.cronica.registrar(t('veiculos.cronica.pegou', { veiculo: sis.nome(v) }), 0.25); sis.sim.mente.aliviar({ tristeza: 0.06, estresse: 0.05, motivo: t('veiculos.motivo.pegou') }); } v.jaPegou = true; sis.sim.eventos.emitir('veiculo:partida', { veiculo: v, pegou: true }); sis.sim.habilidades.usar('mecanica', 0.2, 0.2); return true;
}
/** Apaga o motor. motivo: 'chave'|'seco'|'morreu'|'agua'|'batida'|'fundiu'|'quente'|'desmontou' */
export function morrer(sis, v, motivo) { if (v.motor !== 'ligado') return; v.motor = 'desligado'; v.engasgo = 0; v.falhando = false; sis.tocado(v); sis.sim.eventos.emitir('veiculo:motor', { veiculo: v, ligado: false, motivo }); if (motivo !== 'chave' && motivo !== 'desmontou' && sis.dentro(v)) sis.dizer(`veiculos.morre.${motivo}`, 'corpo', 0); }

/** Litros por segundo agora. consumo_l_min = litros por minuto a 60 km/h, que é o mesmo que litros por quilômetro nessa velocidade. Devagar gasta menos, correndo gasta mais, peso e reboque pesam na conta, soltar o pé quase não gasta e motor ligado parado também bebe. */
export function gastoAgora(sis, m, { vab = 0, acel = 0, massa = m.massa, ganha = 0, patina = false } = {}) {
  const M = sis.b.motor, q = vab / M.cruzeiro_ms, vel = Math.min(M.gasto_max, M.gasto_base + (1 - M.gasto_base) * q * q), peso = Math.pow(Math.max(1, massa / m.massa), M.gasto_peso), pe = acel > 0.02 ? 1 + M.arranca_gasto * ganha : M.solto_gasto;
  return m.consumo_l_min * ((vab / 1000) * vel * peso * pe + (M.lenta_gasto / 60) * Math.max(0, 1 - vab / M.lenta_ate_ms) + (patina ? (M.patina_gasto / 60) * acel : 0));
}
/** Uma vez por passo do jogo, só para veículo acordado. */
export function cuidarDoMotor(sis, v, dt) {
  const { sim, b } = sis, M = b.motor, m = v.f.m, S = sis.sorteio, p = v.pecas; const min = dt / sim.tempo.segundosPorMinuto; if (v.partida && (v.partida.t += dt) >= v.partida.dur) fimDaPartida(sis, v); if (m.classe === 'bicicleta' || m.remo) remar(sis, v, m, dt); else if (m.animal) cavalo(sis, v, dt);
  if (v.motor === 'ligado') {
    const c = combustivel(sis, v), acel = Math.abs(v.entrada.acel) * (v.motorista ? 1 : 0), vab = Math.abs(v.vel); const eco = (1 + sis.efeito('consumo_veiculo')) * (v.variante === 'exercito' ? b.nascer.exercito.consumo : 1); const puxado = v.reboca && sis.porId(v.reboca), ganha = limitar((vab - (v.vabA ?? vab)) / Math.max(dt, 0.001) / 3, 0, 1); v.vabA = vab; const gasto = gastoAgora(sis, m, { vab, acel, ganha, patina: !!v.patina, massa: v.f.massa + (puxado ? puxado.f?.massa || sis.modelo(puxado).massa : 0) }) * (1 + (M.etanol_gasto - 1) * c.etanol) * (1 + (1 - Math.min(1, p.motor ?? 1)) * 0.4) * eco; v.gasto = gasto; v.mediaL ??= m.consumo_l_min * eco; if (vab > 3 && acel > 0.02) v.mediaL = seguir(v.mediaL, limitar(gasto / (vab / 1000), m.consumo_l_min * 0.4, m.consumo_l_min * 5), 0.06, dt); tirarQuieto(v, gasto * dt); if (litros(v) <= 0) morrer(sis, v, 'seco');
    v.carga = Math.min(1, v.carga + M.carga_por_min * min * (p.bateria > 0.05 ? 1 : 0)); const temRad = 'radiador' in p; const agua = temRad ? Math.min(1, (p.radiador ?? 0) * 1.7) * Math.min(1, v.aguaRad * 1.6) : 1; const esfria = agua * (1 - M.vento_esfria + M.vento_esfria * Math.min(1, vab / 8)); const alvo = 0.32 + 0.34 * v.rotacao * (0.4 + 0.6 * acel) * Math.min(1.5, v.f.carga) + (1 - esfria) * M.sem_agua_calor; v.temperatura = seguir(v.temperatura, alvo, alvo > v.temperatura ? M.esquenta_por_s : M.esfria_por_s, dt);
    if (temRad) { const furo = 1 - Math.min(1, (p.radiador ?? 0) * 1.6); if (furo > 0 || v.temperatura > M.ferve_de) v.aguaRad = Math.max(0, v.aguaRad - (M.agua_perde_por_s * furo + (v.temperatura > M.ferve_de ? M.agua_perde_por_s * 3 : 0)) * dt); }
    if (v.temperatura > M.ferve_de) { gastarPeca(sis, v, 'motor', M.desgaste_quente * min * (1 + (v.temperatura - M.ferve_de) * 8)); if (sis.dentro(v)) sis.dizer('veiculos.frase.ferveu', 'medo', 22); if (v.temperatura > M.funde_de) { p.motor = 0; morrer(sis, v, 'fundiu'); } } gastarPeca(sis, v, 'motor', M.desgaste_por_min * min * (0.4 + v.rotacao)); if ('velas' in p) gastarPeca(sis, v, 'velas', M.desgaste_por_min * min * 0.6);
    if (c.errado > 0.15) gastarPeca(sis, v, 'motor', b.combustivel.errado_desgaste_min * min * c.errado);
    const d = diagnostico(sis, v), ruim = 1 - d.v; v.rende = (M.potencia_min + (1 - M.potencia_min) * Math.min(1, (p.motor ?? 1) * 1.6)) * (0.5 + 0.5 * Math.min(1, c.qualidade * 1.5)) * (c.etanol > 0.5 ? M.etanol_forca : 1) * (v.temperatura > M.ferve_de ? 0.62 : 1); v.falhando = ruim > 0.12;
    if (v.engasgo > 0) v.engasgo -= dt; else if (ruim > 0.12 && (v.tFalha -= dt * (0.4 + ruim * 1.6)) <= 0) { v.tFalha = S.entre(...M.falha_cada_s); v.engasgo = S.entre(...M.tranco_s) * (0.6 + ruim); if (S.chance(M.morre_chance * ruim * (vab < 4 ? 1.6 : 0.7))) morrer(sis, v, 'morreu'); else if (sis.dentro(v)) sis.dizer(`veiculos.engasga.${d.id}`, 'corpo', 16); }
    if ((v.kmQuebra ??= v.km) + 0.25 < v.km) { v.kmQuebra = v.km; quebraNoCaminho(sis, v); } if ((v.tSom = (v.tSom ?? 0) - dt) <= 0) { v.tSom = b.som.motor_cada_s; const s = b.som, ruido = m.som * (s.lenta + (1 - s.lenta) * v.rotacao) * (1 + (1 - Math.min(1, (p.motor ?? 1) * 1.4)) * (M.fumaca_som - 1)); sim.som.emitir({ tipo: 'motor', x: v.x, z: v.z, k: v.k, fonte: v, alcance: ruido, rotacao: v.rotacao }); }
  } else { v.temperatura = seguir(v.temperatura, 0, M.esfria_por_s, dt); v.falhando = false; if (Math.abs(v.vel) > 3 && (v.tSom = (v.tSom ?? 0) - dt) <= 0) { v.tSom = b.som.casco_cada_s; if (m.classe === 'barco') sim.som.emitir({ tipo: 'agua', x: v.x, z: v.z, k: v.k, fonte: v, alcance: m.som }); else sim.som.emitir({ tipo: 'agachado', x: v.x, z: v.z, k: v.k, fonte: v, alcance: 'motor' in p ? 8 : m.som * Math.min(1.6, Math.abs(v.vel) / 5) * (1 + v.f.aspero) }); } }
  if (p.tanque < M.furo_tanque_de && litros(v) > 0) { tirarQuieto(v, (M.furo_l_min / 60) * (1 - p.tanque / M.furo_tanque_de) * dt); if (sis.dentro(v) && v.motor === 'ligado') sis.dizer('veiculos.frase.vaza_combustivel', 'corpo', 60); }
  if (v.afogado > 0) v.afogado = Math.max(0, v.afogado - min / 60); v.fumaca = seguir(v.fumaca, v.motor === 'ligado' ? limitar((v.temperatura - 0.85) * 3, 0, 1) + (p.motor < 0.3 ? 0.35 : 0) : v.temperatura > 0.95 ? 0.6 : 0, 1.5, dt); eletrica(sis, v, dt, min);
}
function tirarQuieto(v, l) { const tem = litros(v); if (tem <= 0) return; const r = Math.max(0, 1 - l / tem); for (const c of TIPOS) v.tanque[c] *= r; v.tanque.agua *= r; if (tem * r < 0.004) for (const c of TIPOS) v.tanque[c] = 0; }
/** Luz, buzina, rádio, sirene e alarme: tudo sai da bateria. */
function eletrica(sis, v, dt, min) {
  const { sim, b } = sis, B = b.bateria, s = b.som; let gasta = 0; const f = forcaDaBateria(v); if (v.farol) gasta += B.farol_min; if (v.sirene) gasta += B.sirene_min; if (v.busca) gasta += B.farol_min * 1.5; if (v.buzinaPresa > 0) gasta += B.alarme_min; if (v.radio) gasta += B.radio_min; if (v.alarme.toca > 0) gasta += B.alarme_min; if (gasta && !(v.motor === 'ligado' && v.pecas.bateria > 0.05)) v.carga = Math.max(0, v.carga - gasta * min);
  if (f < B.farol_de && (v.farol || v.radio || v.sirene || v.busca || v.buzinaPresa > 0 || v.alarme.toca > 0) && !('bateria' in v.pecas ? v.motor === 'ligado' && v.pecas.bateria > 0.05 : true)) { if (sis.dentro(v)) sis.dizer('veiculos.frase.bateria_acabou', 'corpo', 0); v.farol = v.radio = v.sirene = v.busca = false; v.alarme.toca = v.buzinaPresa = 0; sis.tocado(v); }
  const toca = (nome, cada, tipo, alcance) => { if ((v[nome] = (v[nome] ?? 0) - dt) <= 0) { v[nome] = cada; sim.som.emitir({ tipo, x: v.x, z: v.z, k: v.k, fonte: v, ...(alcance ? { alcance } : {}) }); } };
  if (v.alarme.toca > 0) { v.alarme.toca -= dt; toca('tAlarme', s.alarme_cada_s, 'alarme'); } if (v.sirene) toca('tSirene', s.sirene_cada_s, 'sirene'); if (v.radio) toca('tRadio', s.radio_cada_s, 'radio'); if (v.buzinando > 0) { v.buzinando -= dt; toca('tBuzina', s.buzina_cada_s, 'buzina'); } else if (v.buzinaPresa > 0) { v.buzinaPresa -= dt; toca('tBuzina', s.buzina_cada_s, 'buzina'); if (v.buzinaPresa <= 0) { v.buzinaPresa = 0; sis.tocado(v); } }
}
/** Peça gasta avisa antes: um barulho, um cheiro, um pedal mole. Quem para e conserta escapa; quem segue fica na estrada. */
function quebraNoCaminho(sis, v) {
  const M = sis.b.motor, S = sis.sorteio, q = v.vaiQuebrar; if (q && typeof q === 'object') { if (!(v.pecas[q.peca] > 0 && v.pecas[q.peca] < M.quebra_de && Number.isFinite(q.km))) v.vaiQuebrar = null; else if (v.km >= q.km) { v.vaiQuebrar = null; quebrou(sis, v, q.peca); } return; }
  const ids = Object.keys(v.pecas).filter((id) => v.pecas[id] > 0 && !id.startsWith('porta') && !id.startsWith('vidro')); let pio = 1; for (const id of ids) pio = Math.min(pio, v.pecas[id]); if (pio > M.quebra_de || !S.chance(M.quebra_por_km * 0.25 * (sis.sim.opcoes.quebras ?? 1) * (1 + (M.quebra_de - pio) * 6))) return;
  const ruins = ids.filter((id) => v.pecas[id] < M.quebra_de).sort((a, c) => v.pecas[a] - v.pecas[c]); if (!ruins.length) return; const peca = ruins[S.inteiro(0, Math.min(2, ruins.length - 1))]; v.vaiQuebrar = { peca, km: v.km + S.entre(...M.quebra_avisa_km) }; sis.tocado(v); if (sis.dentro(v)) sis.dizer(`veiculos.sinal.${nomeDaPane(peca)}`, 'corpo', 0);
}
const PANES = ['motor', 'radiador', 'bateria', 'velas', 'freio', 'tanque', 'pneu', 'farol', 'corrente'], nomeDaPane = (id) => { const n = id.split('_')[0]; return PANES.includes(n) ? n : 'motor'; };
function quebrou(sis, v, id) {
  const S = sis.sorteio, nome = id.split('_')[0]; if (nome !== 'farol' && nome !== 'bateria') sis.som(v, 'golpe', 16); v.tranco = Math.max(v.tranco || 0, 0.35); gastarPeca(sis, v, id, nome === 'motor' ? 0.12 : v.pecas[id] * S.entre(0.5, 0.95)); if (nome === 'radiador') v.aguaRad *= 0.4; if (sis.dentro(v)) sis.dizer(`veiculos.quebra.${nomeDaPane(id)}`, 'corpo', 0); sis.sim.eventos.emitir('veiculo:quebrou', { veiculo: v, peca: id });
}
/** Perna e braço: gastam o fôlego de quem conduz. */
function remar(sis, v, m, dt) {
  const { sim, b } = sis, B = b.bicicleta; if (!v.motorista || v.bancos[0]?.quem !== 'jogador') { v.perna = 0; return; } const j = sim.jogador, q = Math.abs(v.entrada.acel), f = sim.corpo.fatores(), fol = j.corpo?.folego ?? 1; v.perna = (fol < B.cansado ? B.cansado_forca : 1) * Math.min(1.2, f.forca ?? 1); if (q < 0.05) return;
  const sobe = 1 + Math.max(0, v.arfagem) * 10 * (B.ladeira - 1), forte = v.entrada.forte && fol >= B.cansado; sim.corpo.gastar((m.remo ? B.remo_s : forte ? B.folego_forte_s : B.folego_s) * q * sobe * dt, (forte ? 0.16 : 0.08) * q * dt); if (fol < B.cansado) sis.dizer(m.remo ? 'veiculos.frase.cansou_remo' : 'veiculos.frase.cansou_bike', 'corpo', 45);
  if (m.remo && (v.tSom = (v.tSom ?? 0) - dt) <= 0) { v.tSom = b.som.rema_cada_s; sim.som.emitir({ tipo: 'agua', x: v.x, z: v.z, k: v.k, fonte: v, alcance: m.som }); }
}
/** Cavalo da carroça: cansa, descansa, e perde a cabeça perto dos infectados. */
function cavalo(sis, v, dt) {
  const { sim, b } = sis, B = b.cavalo, g = v.cavalo ? sis.animal(v.cavalo) : null; if (!g || g.vivo === false) { if (v.cavalo) { v.cavalo = null; v.cavaloPuxa = 0; sis.tocado(v); if (sis.dentro(v)) sis.dizer('veiculos.frase.cavalo_morreu', 'medo', 0); } v.cavaloPuxa = 0; return; }
  const q = Math.abs(v.entrada.acel) * (v.motorista ? 1 : 0), vab = Math.abs(v.vel); v.cavaloFolego = limitar(v.cavaloFolego + (vab < 0.4 ? B.recupera_s : -(vab > 3.2 ? B.folego_forte_s : B.folego_s) * (0.6 + 0.4 * v.f.carga)) * dt, 0, 1); v.cavaloPuxa = B.forca * (v.cavaloFolego < 0.12 ? 0.3 : v.cavaloFolego < 0.35 ? 0.65 : 1) * (0.5 + 0.5 * Math.min(1, (v.pecas.arreio ?? 1) * 2)) * (v.entrada.forte || q === 0 || v.disparada > 0 ? 1 : 0.6);
  if ((v.tMedo = (v.tMedo ?? 0) - dt) <= 0) { v.tMedo = 0.5; const perto = sim.serenados.perto(v.x, v.z, B.assusta_raio).length; v.medo = limitar(v.medo + (perto ? B.assusta_por_s * Math.min(3, perto) : -B.acalma_s) * 0.5, 0, 1); if (perto && v.medo > 0.4 && sis.dentro(v)) sis.dizer('veiculos.frase.cavalo_nervoso', 'medo', 20); }
  if (v.disparada > 0) { v.disparada -= dt; if (v.motorista) v.entrada.volante = Math.sin(sim.segundos * 2.1 + v.fase) * 0.5; if (v.disparada <= 0) { v.medo = 0.4; v.entrada.volante = 0; } } else if (v.medo > B.dispara_de && v.motorista) { v.disparada = sis.sorteio.entre(...B.dispara_s); if (sis.dentro(v)) sis.dizer('veiculos.frase.cavalo_disparou', 'medo', 0); sim.eventos.emitir('ameaca', { ser: null, veiculo: v }); }
}
