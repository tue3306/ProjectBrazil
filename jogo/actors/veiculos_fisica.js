// Direção: motor empurra, piso segura, peso resiste. Tudo em sub-passos de até 1/60 s, então 60, 15 ou 4 passos por segundo dão o mesmo resultado.
import { PISOS, PISO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { limitar, seguir, giro } from '../core/contas.js';
import { colidir, tocarRodas } from './veiculos_colisao.js';
import { impulsoDoMotor } from './veiculos_motor.js';

const AGUA_FUNDA = PISO.agua_funda, AGUA_RASA = PISO.agua_rasa;
export const ehBarco = (m) => m.classe === 'barco';
/** Quanto o piso segura, rola, treme e afunda, já com a pista molhada. Tabela em balance › pisos, uma vez por jogo. */
export function tabelaDePisos(b) { const padrao = b.pisos.cimento; return PISOS.map((n) => { const p = b.pisos[n] || (n === 'nada' ? b.pisos.nada : padrao); return { nome: n, seco: p.seco, molhado: p.molhado, rola: p.rola, rolaM: p.rola_molhado ?? p.rola, aspero: p.aspero, afunda: p.afunda, afundaM: p.afunda_molhado ?? p.afunda }; }); }

/** Medidas e peso do momento. Refeito quando a carga, a gente ou as peças mudam (sis.tocar). */
export function medir(sis, v) {
  const m = sis.modelo(v), b = sis.b, f = (v.f ??= {}); const dirigido = v.bancos?.[0]?.quem === 'jogador';
  f.m = m; f.hl = m.comp / 2; f.hw = (dirigido && m.guidao ? m.guidao : m.larg) / 2; f.L = m.varal ?? Math.max(0.6, (m.eixo_d ?? 0) - (m.eixo_t ?? 0));
  let kg = m.massa + sis.pesoDaCarga(v); for (const q of v.bancos || []) if (q) kg += b.atropelar.massa_corpo; for (const id of v.modulos || []) kg += b.modulos[id]?.kg || 0; for (const c in v.tanque) if (c !== 'nasc') kg += v.tanque[c] * b.combustivel.litros_kg;
  f.massa = kg; f.inercia = kg * (m.comp * m.comp + m.larg * m.larg) / 12; f.arrasto = (m.potencia * 1000) / m.vmax ** 3; f.carga = kg / m.massa;
  let murchos = 0, puxa = 0, borracha = 0, n = 0; const p = v.pecas || {}; for (const id in p) if (id.startsWith('pneu') || id.startsWith('roda')) { const e = p[id] ?? 0; n++; borracha += e < b.fisica.pneu_murcho_de ? b.fisica.pneu_murcho_aderencia : 0.78 + 0.22 * Math.min(1, e * 1.6); if (e < b.fisica.pneu_murcho_de) { murchos++; if (id === 'pneu_de' || id === 'roda_e') puxa -= 1.4; else if (id === 'pneu_dd' || id === 'roda_d') puxa += 1.4; else if (id === 'pneu_te') puxa -= 0.7; else if (id === 'pneu_td') puxa += 0.7; } if (p[id] === null) borracha -= 0.2; }
  f.murchos = murchos; f.puxa = puxa; f.borracha = n ? Math.max(0.2, borracha / n) : 1; f.semRoda = Object.keys(p).some((id) => (id.startsWith('pneu') || id.startsWith('roda')) && p[id] === null);
  f.freio = 'freio' in p ? 0.12 + 0.88 * Math.min(1, (p.freio ?? 0) * 1.5) : 1; f.torto = (v.torto || 0) * b.fisica.torto_puxa; f.frente = Math.max(m.frente || 0, v.modulos?.includes('quebra_mato') ? b.modulos.quebra_mato.protege_frente : 0); if (v.tombado && m.bitola) f.hw = Math.max(m.larg, Math.abs(v.capotado) === 2 ? 0 : m.alto) / 2; const fs = ['farol', 'farol_esq', 'farol_dir'].filter((id) => id in p); v.farol_quebrado = fs.length > 0 && !fs.some((id) => p[id] > 0.05); f.sujo = false; return f;
}
/** Chão debaixo de um ponto, perto da altura h. Devolve a camada; a altura vai em saida.h. */
const saida = { h: 0, k: 0 };
function chao(mundo, x, z, h, tol) { const cx = Math.floor(x), cz = Math.floor(z); let k = mundo.camadaPerto(cx, cz, h, tol); if (k === NADA) k = mundo.camadaAbaixo(cx, cz, h + 0.2); if (k === NADA) { saida.k = NADA; saida.h = h; return NADA; } const a = mundo.alturaSuave(x, z, k); saida.h = Number.isNaN(a) ? h : a; saida.k = k; return k; }

/** Um sub-passo de um veículo solto no mundo. */
export function andar(sis, v, dt) {
  const { sim } = sis, mundo = sim.mundo, F = sis.b.fisica; const f = v.f && !v.f.sujo ? v.f : medir(sis, v), m = f.m; if (ehBarco(m)) return navegar(sis, v, dt);
  const G = F.gravidade, e = v.entrada; const s = Math.sin(v.ang), c = Math.cos(v.ang); let vf = v.vx * s + v.vz * c, vl = -v.vx * c + v.vz * s;
  // chão nos eixos: altura, inclinação e o que cada roda pisa
  const xd = v.x + s * f.L * 0.5, zd = v.z + c * f.L * 0.5, xt = v.x - s * f.L * 0.5, zt = v.z - c * f.L * 0.5, tol = m.sobe + 0.3; const sa = Math.tan(v.arfagem) * f.L * 0.5;
  chao(mundo, xd, zd, v.y + sa, tol); const hd = saida.h, kd = saida.k; chao(mundo, xt, zt, v.y - sa, tol); const ht = saida.h, kt = saida.k; let he = 0, hr = 0; if (m.bitola) { chao(mundo, v.x + c * m.bitola, v.z - s * m.bitola, v.y, tol); he = saida.h; chao(mundo, v.x - c * m.bitola, v.z + s * m.bitola, v.y, tol); hr = saida.h; }
  if (kd === NADA && kt === NADA) { v.vx *= Math.exp(-F.sem_mundo_freia * dt); v.vz *= Math.exp(-F.sem_mundo_freia * dt); return; }
  const solo = (hd + ht) / 2, desce = Math.max(0, -vf * limitar((hd - ht) / f.L, -0.3, 0.3)); /* quanto o próprio chão desce por segundo: em ladeira o carro acompanha, não voa nem "cai" */ const noAr = v.y - solo > 0.16 + desce * 0.06 || v.vy < -0.01;
  if (noAr) { v.vy -= G * dt; v.y += v.vy * dt; if (v.y <= solo) { const q = -v.vy - desce; v.y = solo; v.vy = 0; if (q > F.queda_dano_de) sis.aterrissou(v, q); } } else { v.y = seguir(v.y, solo, 17, dt); v.vy = 0; }
  const inc = limitar(Math.atan2(hd - ht, f.L), -0.85, 0.85), rol = m.bitola ? limitar(Math.atan2(he - hr, m.bitola * 2), -0.7, 0.7) : 0; v.arfagem = seguir(v.arfagem, inc, 12, dt); v.rolagem = seguir(v.rolagem, rol + (m.bitola ? 0 : limitar(-v.giro * vf * 0.07, -0.6, 0.6)), 10, dt);
  // piso (média do que está debaixo)
  if ((f.tPiso = (f.tPiso ?? 0) - dt - Math.abs(vf) * dt * 0.12) <= 0) { f.tPiso = 0.05; lerPiso(sis, v, f, xd, zd, kd, xt, zt, kt); }
  let mu = f.mu * m.aderencia * f.borracha * (v.calco > 0 ? 1.35 : 1); const peso = f.massa * G * Math.cos(inc); let resiste = f.rola * (1 + v.atolado * 1.5) * peso + (f.murchos * F.pneu_murcho_rola + (f.semRoda ? 0.4 : 0)) * peso + v.segura; const vab = Math.abs(vf);
  // motor, pedal, cavalo ou empurrão
  let forca = 0; const quer = e.acel, ladeira = -f.massa * G * Math.sin(inc); const impulso = impulsoDoMotor(sis, v, vf, dt); let freia = e.freio > 0.5 && v.motorista ? F.freio_mao_forca : 0; v.patina = false;
  if (quer < 0 && vf > F.re_abaixo) freia = Math.max(freia, -quer); else if (quer > 0 && vf < -F.re_abaixo) freia = Math.max(freia, quer); else if (impulso !== 0 && !noAr) { const max = Math.min(m.forca, (m.potencia * 1000) / Math.max(vab, 1.4)); forca = impulso * max; if (impulso < 0) forca *= vab > m.re ? 0 : 0.6; const passa = Math.abs(inc) - m.rampa; if (passa > 0 && forca * inc > 0) forca *= Math.max(0, 1 - passa * 5); }
  forca += v.empurrao; const segura = mu * peso * m.tracao; if (Math.abs(forca) > segura + Math.abs(v.empurrao)) { v.patina = true; forca = Math.sign(forca) * segura * F.patina_rende + v.empurrao; }
  if (m.bitola && Math.abs(rol) > F.capota_rola && vab > F.capota_vel && !v.tombado) sis.capotar(v, Math.sign(rol), 5 + vab * 0.45);
  if (!v.motorista && !v.solto) freia = Math.max(freia, v.arrastado > 0 ? 0.3 : 1); else if (v.motorista && !v.solto && quer === 0 && vab < F.segura_abaixo) freia = 1; else if (quer === 0 && v.motor === 'ligado') resiste += F.freio_motor * f.massa * 0.35;
  let ax = (forca + ladeira - f.arrasto * vf * vab) / f.massa; if (noAr) ax = 0; vf += ax * dt; const para = noAr ? 0 : (Math.min(freia * f.freio * m.freio * f.massa, mu * peso) + resiste) / f.massa * dt; if (Math.abs(vf) <= para) vf = 0; else vf -= Math.sign(vf) * para;
  // atolar: roda girando em falso em chão mole
  if (f.afunda > 0.22 && v.patina && Math.abs(vf) < 0.7) v.atolado = Math.min(1, v.atolado + dt * f.afunda * 0.16); else if (v.atolado > 0 && Math.abs(vf) > 1.1) v.atolado = Math.max(0, v.atolado - dt * 0.6);
  // volante: a roda vira aos poucos, e em velocidade vira menos
  const jeito = (m.curva ?? F.lateral_max) * limitar(1.08 - 0.3 * (f.carga - 1), 0.62, 1.04), gira = m.gira ?? 1; const alvoE = v.rebocado ? v.esterco : limitar(e.volante, -1, 1) * Math.min(m.esterco, Math.atan((f.L * jeito * G) / Math.max(1, vf * vf)) + 0.012), mao = sis.maoDeDirecao(v), taxa = (Math.abs(alvoE) < Math.abs(v.esterco) ? F.volante_volta_por_s : F.volante_por_s) * (m.mao ?? 1) * (1 + mao * 0.05); if (!v.rebocado) v.esterco += limitar(alvoE - v.esterco, -taxa * m.esterco * dt, taxa * m.esterco * dt);
  const puxao = (f.torto + f.puxa * F.pneu_puxa) * (vab > 0.5 ? 1 : 0); const maoF = e.freio > 0.5 && v.motorista && vab > 3; const muL = mu * (1 + mao * 0.025) * (maoF ? (gira < 0.7 ? F.mao_pesado_lateral : F.freio_mao_lateral) : 1) * (v.patina ? F.patina_lateral : 1);
  if (!noAr) { let alvoG = (-vf * Math.tan(v.esterco + puxao)) / f.L; const lim = (mu * G * 1.12) / Math.max(1.5, vab); alvoG = limitar(alvoG, -lim, lim) * (maoF ? 1 + (F.freio_mao_giro - 1) * limitar(gira * 2 - 1, 0, 1) : 1); v.giro = seguir(v.giro, alvoG, F.giro_segue * gira * Math.min(1, mu * 1.3), dt); if (m.tomba) balancar(sis, v, m, F, limitar(-vf * v.giro / G, -muL * 1.05, muL * 1.05), vab, dt); vl += G * Math.sin(v.rolagem) * (m.bitola ? dt : 0); const dl = muL * G * Math.cos(inc) * dt; if (Math.abs(vl) <= dl) vl = 0; else { vl -= Math.sign(vl) * dl; } }
  v.derrapa = seguir(v.derrapa, noAr ? 0 : limitar(Math.abs(vl) / 4 + (v.patina && vab > 1 ? 0.25 : 0) + (freia > 0.8 && vab > 5 && mu < m.freio / G ? 0.4 : 0), 0, 1), 12, dt); if (Math.abs(vf) < F.parado && !forca && Math.abs(vl) < F.parado && (Math.abs(ladeira) / f.massa) * dt <= para) vf = 0;
  const x0 = v.x, z0 = v.z; v.vx = s * vf - c * vl; v.vz = c * vf + s * vl; v.x += v.vx * dt; v.z += v.vz * dt; v.ang += v.giro * dt; if (v.ang > Math.PI) { v.ang -= Math.PI * 2; v.anga -= Math.PI * 2; } else if (v.ang < -Math.PI) { v.ang += Math.PI * 2; v.anga += Math.PI * 2; }
  if (v.vx || v.vz || v.giro) { colidir(sis, v, dt); const k = mundo.camadaPerto(Math.floor(v.x), Math.floor(v.z), v.y, 1.2); if (k !== NADA) v.k = k; else { const q = mundo.camadaAbaixo(v.x, v.z, v.y); if (q !== NADA) v.k = q; } }
  const andou = Math.hypot(v.x - x0, v.z - z0); v.vel = v.vx * Math.sin(v.ang) + v.vz * Math.cos(v.ang); if (andou > 0) { v.km += andou / 1000; sis.rodou(v, andou); v.rodas = (v.rodas + (vf * dt) / Math.max(0.2, m.roda_r)) % (Math.PI * 200); tocarRodas(sis, v, andou, dt); }
  const mod = f.piso; if (mod === AGUA_FUNDA) sis.afundar(v, dt); else { if (v.afunda > 0) v.afunda = Math.max(0, v.afunda - dt); if (mod === AGUA_RASA && vab > 7) sis.respingar(v, dt); }
}
/** A carroceria pesada balança para fora da curva e passa do ponto quando o volante vira de repente para o outro lado. Passou do limite, tomba. bal: g de lado que as molas sentem. */
function balancar(sis, v, m, F, g, vab, dt) {
  const w = F.balanco_w / Math.sqrt(limitar(m.massa / 1200, 0.8, 4)) * 1.6; v.balV = (v.balV || 0) + (w * w * (g - (v.bal || 0)) - 2 * F.balanco_freia * w * (v.balV || 0)) * dt; v.bal = (v.bal || 0) + v.balV * dt; const q = Math.abs(v.bal) / (m.tomba * (v.tombado ? 9 : 1)); if (q < F.balanco_avisa || vab < F.capota_vel) { v.tVira = 0; return; }
  v.derrapa = Math.max(v.derrapa, 0.45); if (q < 1) { if (sis.dentro(v)) sis.dizer('veiculos.frase.quase_tomba', 'medo', 9); return; } if (vab > F.balanco_vel && (v.tVira = (v.tVira || 0) + dt) > 0.12) { v.tVira = 0; const lado = -Math.sign(v.bal); v.bal = v.balV = 0; sis.capotar(v, lado, 5 + vab * 0.4); }
}
function lerPiso(sis, v, f, xd, zd, kd, xt, zt, kt) {
  const { mundo } = sis.sim; const a = sis.pisos[kd === NADA ? 0 : mundo.piso(xd, zd, kd)] || sis.pisos[0], b = sis.pisos[kt === NADA ? 0 : mundo.piso(xt, zt, kt)] || sis.pisos[0]; const w = sis.coberta(v) ? 0 : sis.pistaMolhada; const u = 1 - w;
  f.mu = ((a.seco + b.seco) * u + (a.molhado + b.molhado) * w) / 2; f.rola = ((a.rola + b.rola) * u + (a.rolaM + b.rolaM) * w) / 2; f.aspero = (a.aspero + b.aspero) / 2; f.afunda = ((a.afunda + b.afunda) * u + (a.afundaM + b.afundaM) * w) / 2; f.piso = mundo.piso(v.x, v.z, v.k); f.nomePiso = a.nome; const leve = f.m.flutua; if (leve) { f.rola *= 1 - leve * Math.min(1, f.afunda * 2.5); f.afunda *= 1 - leve; }
}
/** Barco: a água segura pouco, o leme só responde com andamento, e a margem é parede. */
function navegar(sis, v, dt) {
  const F = sis.b.fisica, f = v.f, m = f.m, e = v.entrada; const s = Math.sin(v.ang), c = Math.cos(v.ang); let vf = v.vx * s + v.vz * c, vl = -v.vx * c + v.vz * s; const naAgua = sis.naAgua(v);
  if (!naAgua) { v.vx = v.vz = v.giro = 0; v.vel = 0; if (v.empurrao) { const lado = Math.sign(v.empurrao); v.x += s * lado * 0.3 * dt; v.z += c * lado * 0.3 * dt; } return; }
  const cheio = 1 + (v.agua || 0) * 1.6; let forca = impulsoDoMotor(sis, v, vf, dt) * Math.min(m.forca, (m.potencia * 1000) / Math.max(Math.abs(vf), 0.8)); if (forca < 0) forca *= Math.abs(vf) > m.re ? 0 : 0.55; forca += v.empurrao;
  const vento = sis.vento; vf += ((forca - f.arrasto * vf * Math.abs(vf)) / (f.massa * cheio)) * dt; vf *= Math.exp(-F.barco_arrasto * (e.freio > 0.5 ? 3 : 1) * dt); vl *= Math.exp(-F.barco_lateral * dt); const deriva = v.preso ? 0 : 0.05 * vento.forca; const alvo = -limitar(e.volante, -1, 1) * (m.remo ? F.remo_giro * (0.35 + 0.65 * Math.min(1, Math.abs(vf))) : F.barco_giro * Math.min(1, Math.abs(vf) / 2.2)) * (vf < -0.2 ? -1 : 1); v.esterco = limitar(e.volante, -1, 1) * m.esterco; v.giro = seguir(v.giro, alvo, 1.6, dt);
  v.vx = s * vf - c * vl + vento.x * deriva * dt; v.vz = c * vf + s * vl + vento.z * deriva * dt; if (Math.abs(vf) < 0.02 && !forca) { v.vx *= 0.98; v.vz *= 0.98; }
  if (!v.motorista && Math.hypot(v.vx, v.vz) < 0.06) v.vx = v.vz = 0; v.x += v.vx * dt; v.z += v.vz * dt; v.ang += v.giro * dt; if (v.ang > Math.PI) { v.ang -= Math.PI * 2; v.anga -= Math.PI * 2; } else if (v.ang < -Math.PI) { v.ang += Math.PI * 2; v.anga += Math.PI * 2; }
  const h = sis.sim.mundo.altura(v.x, v.z, v.k); if (!Number.isNaN(h)) v.y = seguir(v.y, h - (v.agua || 0) * 0.35, 6, dt); const onda = sis.sim.segundos; v.arfagem = Math.sin(onda * 0.9 + v.fase) * 0.02 * (1 + vento.forca * 3); v.rolagem = Math.sin(onda * 1.3 + v.fase * 2) * 0.03 * (1 + vento.forca * 3) + v.giro * vf * 0.03;
  if (v.vx || v.vz || v.giro) colidir(sis, v, dt); v.vel = v.vx * Math.sin(v.ang) + v.vz * Math.cos(v.ang); v.km += (Math.abs(v.vel) * dt) / 1000;
}
/** Corda ou corrente entre a traseira de quem puxa e a frente de quem vem atrás. */
export function puxar(sis, a, b, dt) {
  const R = sis.b.reboque, fa = a.f, fb = b.f; if (!fa || !fb) return; const sa = Math.sin(a.ang), ca = Math.cos(a.ang), sb = Math.sin(b.ang), cb = Math.cos(b.ang); const ax = -sa * fa.hl, az = -ca * fa.hl, bx = sb * fb.hl, bz = cb * fb.hl;
  const dx = a.x + ax - b.x - bx, dz = a.z + az - b.z - bz, d = Math.hypot(dx, dz) || 1e-6, max = a.corda === 'corrente' ? R.corrente_m : R.corda_m; const nx = dx / d, nz = dz / d; const rumo = giro(b.ang, Math.atan2(nx, nz)); b.esterco = limitar(-rumo, -fb.m.esterco || -0.6, fb.m.esterco || 0.6); a.esticada = d / max; if (d <= max) return;
  const rel = (b.vx + b.giro * bz - a.vx - a.giro * az) * nx + (b.vz - b.giro * bx - a.vz + a.giro * ax) * nz; const duro = a.corda === 'corrente' ? R.corrente_dura : 1; const tensao = Math.max(0, (d - max) * R.mola * duro - rel * R.amorte * duro), j = tensao * dt; a.tensao = tensao;
  if (tensao > (a.corda === 'corrente' ? R.corrente_n : R.corda_n) * (a.cordaCond ?? 1)) { sis.cordaArrebentou(a, b); return; }
  a.vx -= (nx * j) / fa.massa; a.vz -= (nz * j) / fa.massa; a.giro -= ((nx * az - nz * ax) * j) / fa.inercia * 0.4; b.vx += (nx * j) / fb.massa; b.vz += (nz * j) / fb.massa; b.giro += ((nx * bz - nz * bx) * j) / fb.inercia; const sobra = Math.max(0, d - max - R.estica); if (sobra > 0) { b.x += nx * sobra * 0.5; b.z += nz * sobra * 0.5; }
}
