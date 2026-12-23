// Voo dos aviões pequenos: conta pura, sem mundo nem tela. Regras de brinquedo com consequência honesta: precisa de velocidade para ter sustentação, curva fechada custa, peso custa, devagar demais estola, e o chão cobra.
// v: { x, y, z, ang, vel, gama (subida, rad), inclina (rad, + = asa direita embaixo), arfagem, pot (manete 0..1), giro (motor 0..1), motor, engasga, trava, solo, entrada: { pot, volta, sobe, freio }, pecas, ... }
// amb: { chao(x, z) → y | null, piso(x, z) → [atrito, buraco], vento: { x, z } em m/s, rajada 0..1, mao 0..1 (o quanto a pessoa sabe), escuro 0..1, t (segundos), peso (carga ÷ massa), diz(evento, dados) }
import { limitar, misturar, seguir } from '../core/contas.js';
const PI = Math.PI;
/** Mão de quem não sabe, rajada e noite: um balanço suave que não se repete. Só depende do tempo da simulação. */
const onda = (t, a, b) => Math.sin(t * a + b) * 0.6 + Math.sin(t * a * 2.3 + b * 1.7) * 0.4;

/** Velocidade em que a asa larga, com o peso de agora. */
export const estolCom = (m, peso) => m.estol_ms * Math.sqrt(1 + Math.max(0, peso));
/** Metros de pista para sair do chão com esse peso, esse motor e essa hélice (conta de guardanapo, um pouco para mais). */
export function pistaPrecisa(m, B, { peso = 0, forca = 1, atrito = 0.3 } = {}) { const V = B.voo, vd = m.decola_ms * Math.sqrt(1 + peso); const a = m.empuxo_ms2 * forca - V.roda_atrito * atrito - m.arrasto * vd * vd * 0.5; return a <= 0.25 ? Infinity : (vd * vd) / (2 * a) + vd * 1.4; }
/** Quanto o motor empurra, de 0 a 1, com o estado das peças. */
export const forcaDe = (v, m) => (0.4 + 0.6 * limitar(v.pecas.motor ?? 0, 0, 1)) * (m.helice ? 0.3 + 0.7 * limitar(v.pecas.helice ?? 0, 0, 1) : 1) * (v.errado ? 1 - 0.6 * limitar(v.errado, 0, 1) : 1);

export function voar(v, m, B, amb, dt) {
  const V = B.voo, e = v.entrada; if (v.solo && v.motor === 'desligado' && !(v.vel > 0.01) && v.giro < 0.005) { v.vel = 0; v.giro = 0; return; }
  // manete e motor
  const ligado = v.motor === 'ligado'; if (ligado) v.pot = limitar(v.pot + (e.pot || 0) * V.manete_s * dt, 0, 1); else v.pot = limitar(v.pot - V.manete_s * dt, 0, 1);
  const alvoGiro = ligado ? misturar(V.manete_minima, 1, v.pot) * (v.engasga > 0 ? 0.25 + 0.2 * Math.sin(amb.t * 23) : 1) : !v.solo && v.vel > m.estol_ms * 0.9 ? 0.09 : 0; v.giro = seguir(v.giro, alvoGiro, V.motor_taxa, dt); v.engasga = Math.max(0, (v.engasga || 0) - dt); v.trava = Math.max(0, (v.trava || 0) - dt);
  const empuxo = m.empuxo_ms2 * forcaDe(v, m) * (ligado ? Math.max(0, v.giro - V.manete_minima * 0.7) / (1 - V.manete_minima * 0.7) : 0); if (v.solo) rolar(v, m, B, amb, dt, empuxo); else ar(v, m, B, amb, dt, empuxo);
}

function rolar(v, m, B, amb, dt, empuxo) {
  const V = B.voo, e = v.entrada, [atrito, buraco] = amb.piso(v.x, v.z), pneu = v.pecas.pneu ?? 1, furado = pneu < B.desgaste.pneu_ruim; const vs = estolCom(m, amb.peso);
  const segura = V.roda_atrito * atrito * (furado ? 4 : 1) + (e.freio > 0 ? V.freio_ms2 * e.freio : 0) + (v.quebrado ? 5 : 0); const a = empuxo - m.arrasto * v.vel * v.vel * (e.freio > 0 ? 2.2 : 1); const antes = v.vel; v.vel = Math.max(0, v.vel + (a - (v.vel > 0.05 || a > segura ? segura : a)) * dt); if (v.vel < 0.05 && a <= segura) v.vel = 0;
  const puxa = furado ? 0.35 : 0, lado = limitar((e.volta || 0) + puxa * Math.min(1, v.vel / 6) + (1 - amb.mao) * V.tremor * onda(amb.t, 1.1, 2) * Math.min(1, v.vel / 14), -1, 1); v.ang -= lado * V.chao_vira * Math.min(1, v.vel / 2.5) * (v.vel > V.chao_vira_ms ? V.chao_vira_ms / v.vel : 1) * dt; v.inclina = seguir(v.inclina, furado ? 0.05 : 0, 5, dt);
  if (v.vel > 4 && buraco > 0) { const q = buraco * (v.vel / 30) ** 2 * dt; v.pecas.pneu = Math.max(0, pneu - q * 0.14); v.tranco = Math.min(1, (v.tranco || 0) + buraco * dt * v.vel * 0.12); } v.tranco = Math.max(0, (v.tranco || 0) - dt * 1.6);
  // vento de lado empurra quem já está leve
  const leve = limitar(v.vel / vs - 0.55, 0, 0.6); v.x += Math.sin(v.ang) * v.vel * dt + amb.vento.x * leve * 0.35 * dt; v.z += Math.cos(v.ang) * v.vel * dt + amb.vento.z * leve * 0.35 * dt;
  const nariz = e.sobe > 0 && v.vel > vs * 0.75 ? 0.1 : v.vel < antes - 0.01 && e.freio > 0 ? -0.02 : 0; v.arfagem = seguir(v.arfagem, nariz + (v.tranco || 0) * 0.03 * onda(amb.t, 17, 1), 4, dt); v.gama = 0;
  const y = amb.chao(v.x, v.z); if (y !== null) { const d = y - v.y; if (d > 0.55 && v.vel > 2) { amb.diz('degrau', { vel: v.vel * 0.7 }); v.y = y; } else if (d < -0.7 && v.vel > vs * 0.6) { v.solo = false; v.gama = -0.02; return; } else v.y = Math.abs(d) < 0.9 ? seguir(v.y, y, 14, dt) : y; }
  if (!v.quebrado && !furado && ((e.sobe > 0 && v.vel >= vs * 1.06) || v.vel > vs * 1.42)) { v.solo = false; v.gama = 0.05; v.altoMax = 0; amb.diz('decolou', {}); }
}

function ar(v, m, B, amb, dt, empuxo) {
  const V = B.voo, e = v.entrada, P = v.pecas, vs = estolCom(m, amb.peso), chao = amb.chao(v.x, v.z), h = chao === null ? 60 : v.y - chao; const sem = 1 - amb.mao, treme = V.tremor * sem + V.noite_tremor * amb.escuro * (0.35 + 0.65 * sem) + 0.3 * amb.rajada;
  const obedece = misturar(V.sem_mao, 1, amb.mao) * (0.45 + 0.55 * limitar((P.comando ?? 1) / 0.6, 0, 1)); const preso = v.trava > 0;
  const volta = preso ? v.travado?.volta ?? 0 : limitar((e.volta || 0) + treme * onda(amb.t, 0.9, 1.3), -1, 1), sobe = preso ? v.travado?.sobe ?? 0 : limitar((e.sobe || 0) + treme * 0.55 * onda(amb.t, 0.7, 4.1), -1, 1); if (!preso) v.travado = { volta: volta * 0.7, sobe: sobe * 0.5 };
  v.inclina = seguir(v.inclina, volta * m.rola_rad * Math.min(1, 0.35 + h / 14), V.rola_taxa * obedece, dt); const n = 1 / Math.max(0.35, Math.cos(v.inclina)), sust = (v.vel / vs) ** 2 / n; v.margem = sust;
  let quer = sobe > 0 ? sobe * m.sobe_rad * limitar((sust - 1) * 2.2, 0, 1) : sobe * m.desce_rad; if (h > m.teto_m) quer = Math.min(quer, -0.02 * (h - m.teto_m) * 0.2);
  // quem sabe arredonda perto do chão; quem não sabe tem de fazer isso na mão
  if (h < 6) quer = Math.max(quer, misturar(-m.desce_rad, -0.07, amb.mao * (1 - h / 9)));
  if (v.estolado) { quer = h < 3 ? -0.14 : V.estol_nariz_rad; v.inclina += onda(amb.t, 2.1, 0.4) * dt * 1.4 * (0.4 + sem); if (v.vel > vs * V.estol_sai * Math.sqrt(n) || h < 0.4) v.estolado = false; }
  else if (sust < 1) { quer = Math.min(quer, -(1 - sust) * 0.9 - 0.03); v.semAr = (v.semAr || 0) + dt; if (v.semAr > 0.7 && sust < 0.9 && h > 3) { v.estolado = true; amb.diz('estol', { h }); } } else v.semAr = 0;
  v.gama = seguir(v.gama, quer, V.nariz_taxa * (0.5 + 0.5 * obedece), dt); v.arfagem = seguir(v.arfagem, v.gama + limitar((1.6 - sust) * 0.12, -0.05, 0.14), 3, dt);
  const arrasto = m.arrasto * v.vel * v.vel + m.induzido_ms2 * n * n * Math.min(4, (vs / Math.max(8, v.vel)) ** 2) + (v.quebrado ? 1.5 : 0); v.vel = limitar(v.vel + (empuxo - arrasto - V.gravidade * Math.sin(v.gama)) * dt, 6, m.maximo_ms * 1.1);
  v.ang -= (V.gravidade * Math.tan(v.inclina)) / Math.max(14, v.vel) * m.vira * dt; const c = Math.cos(v.gama) * v.vel; v.x += (Math.sin(v.ang) * c + amb.vento.x) * dt; v.z += (Math.cos(v.ang) * c + amb.vento.z) * dt; v.y += (Math.sin(v.gama) * v.vel + amb.rajada * 1.3 * onda(amb.t, 1.7, 3)) * dt; v.altoMax = Math.max(v.altoMax || 0, h);
  const y = amb.chao(v.x, v.z); if (y !== null && v.y <= y) tocar(v, m, B, amb, y, vs);
}

/** O chão. Bom: rola. Duro: pula e estraga a roda. Forte demais, de asa baixa ou de nariz: quebra, ou mata. */
function tocar(v, m, B, amb, y, vs) {
  const V = B.voo, desce = Math.max(0, -Math.sin(v.gama) * v.vel), [, buraco] = amb.piso(v.x, v.z), bom = V.toque_bom_ms + V.toque_mao * amb.mao, asa = Math.abs(v.inclina) > V.asa_no_chao_rad; v.y = y; const novo = v.altoMax > 1.5;
  if (desce >= V.toque_mata_ms || (asa && v.vel > vs * 0.7) || buraco >= 1) { v.solo = true; v.gama = 0; amb.diz('caiu', { desce, vel: v.vel, asa, buraco }); return; }
  if (desce > V.toque_duro_ms + V.toque_mao * amb.mao) { v.solo = true; v.gama = 0; amb.diz('quebrou', { desce, vel: v.vel }); return; }
  if (desce > bom) { v.pecas.pneu = Math.max(0, (v.pecas.pneu ?? 1) - (0.16 + 0.12 * (desce - bom))); v.tranco = 1; amb.diz('duro', { desce }); if (v.vel > vs * 0.9) { v.gama = Math.min(0.12, desce * 0.018); v.y = y + 0.05; return; } } else if (novo) { v.pecas.pneu = Math.max(0, (v.pecas.pneu ?? 1) - B.desgaste.pneu_toque); amb.diz('pousou', { desce, vel: v.vel }); }
  v.solo = true; v.gama = 0; v.altoMax = 0; v.estolado = false; v.inclina *= 0.3;
}
/** Diferença de rumo entre o avião e um ponto, de -PI a PI (para bússola e para o piloto que ajuda). */
export const rumoAte = (v, x, z) => { let d = Math.atan2(x - v.x, z - v.z) - v.ang; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return d; };
