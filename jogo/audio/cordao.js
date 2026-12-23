// O som do cordão (sim/cordao.js): de longe, vento surdo que não refresca e assobio em arame; dentro, o próprio peito. A tosse sai da simulação, porque atrai serenado.
import { limitar, degrauSuave } from '../core/contas.js'; import { vozDe } from './tabelas.js';
/** Chamado a cada quadro por novos.js. Não guarda nada fora de A.gas. */
export function doCordao(A, dt) {
  const { sim, m } = A, C = sim.cordao, j = sim.jogador; if (!C?.vale || !j) return; const B = C.B, f = C.ondeFolga; if (!(f < B.faixa.vista_m)) return; const q = (A.gas ??= { ar: 0, lado: 0 }), S = m.s;
  const perto = 1 - degrauSuave(B.faixa.gas_m * 0.35, B.faixa.vista_m, f), dentro = sim.mundo.coberto?.(Math.floor(j.x), Math.floor(j.z), j.k) || sim.veiculos.meu ? 0.55 : 1, r = C.paraFora(j.x, j.z), corte = 700 + 5200 * perto * dentro;
  m.manter('cordao:vento', 'gas_vento', { x: j.x + r.x * Math.max(6, Math.min(f, 40)), z: j.z + r.z * Math.max(6, Math.min(f, 40)), k: 0, livre: true, ref: 60, ate: 1e4, sala: 0, vol: perto * dentro, corte, guarda: 1.5, sai: 3, entra: 3, prio: 1, motivo: 'cordao' });
  const fio = degrauSuave(0.35, 0.95, perto) * (0.55 + 0.45 * (sim.clima.agora(j.x, j.z).vento?.forca ?? 0.3)); if (fio > 0.02) m.manter('cordao:assobio', 'gas_assobio', { x: j.x + r.x * 30, z: j.z + r.z * 30, k: 0, livre: true, ref: 40, ate: 1e4, vol: fio * dentro, guarda: 1.5, sai: 4, entra: 4, motivo: 'cordao' });
  if (!j.vivo || (q.ar -= dt) > 0 || f > B.faixa.gas_m * 1.05) return; const eu = { x: j.x, z: j.z, k: j.k, ...vozDe(j), canal: 'corpo', fonte: j };
  if (C.fim > 0.12) { q.ar = 0.95; m.tocar('sufoca', { ...eu, vol: 0.7 + 0.5 * C.fim, taxa: 1.1 - 0.25 * C.fim, prio: 2 }); return; }
  const mascara = C.protecao(j) >= 0.5; if (mascara) { q.ar = 3 - 1.3 * limitar(j.vel / 4.6 + C.exposto, 0, 1) + S.n() * 0.3; m.tocar('respira_mascara', { ...eu, vol: 0.75, taxa: 0.95 + 0.25 * limitar(j.vel / 4.6 + C.exposto, 0, 1), prio: 1 }); return; }
  if (C.exposto > 0.2) { q.ar = 2.3 - 1.1 * C.exposto + S.n() * 0.4; m.tocar('respira_forte', { ...eu, vol: 0.4 + 0.6 * C.exposto, taxa: 0.92, corte: 5200 }); } else q.ar = 0.5;
}
