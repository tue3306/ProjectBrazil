// O avião que se ouve: partida, ronco que sobe com a manete, vento na asa, roda no chão, motor que morre. A hélice foi gravada a 1500 giros e a turbina a meia força: a velocidade da gravação acompanha a manete. De dentro o ronco vem pela lataria, mais surdo.
import { limitar } from '../core/contas.js';
const antes = new WeakMap();
export function roncar(seres, sim, m) {
  const j = sim.jogador; for (const v of sim.avioes?.lista || []) {
    let a = antes.get(v); if (!a) antes.set(v, (a = { motor: v.motor, partida: false, quebrado: v.quebrado, engasga: 0, solo: v.solo })); const d = Math.hypot(v.x - j.x, v.z - j.z); if (d > 620 || v.longe) continue; const meu = j.veiculo === v.id, alto = Math.max(0, v.y - (sim.avioes.chao(v.x, v.z) ?? v.y)), jato = v.modelo === 'jatinho', p = { x: v.x, z: v.z, k: 0, guarda: 0.4, sai: 0.5, livre: meu, ref: jato ? 18 : 16, queda: 0.6, ate: 620 };
    if (!!v.partida !== a.partida) { a.partida = !!v.partida; if (a.partida) m.tocar('partida', { ...p, vol: 0.8, taxa: jato ? 0.7 : 0.88 }); }
    if (v.motor !== a.motor) { if (v.motor === 'ligado') m.tocar('motor_pega', { ...p, vol: 0.9, taxa: 0.82 }); else m.tocar('motor_morre', { ...p, vol: 0.9, taxa: 0.8 }); a.motor = v.motor; } if (v.quebrado && !a.quebrado) { m.tocar('batida_carro', { ...p, vol: 1.1, prio: 3, taxa: 0.8 }); m.tocar('vidro_quebra', { ...p, atraso: 0.12 }); } a.quebrado = v.quebrado;
    const falha = v.engasga > 0 ? 0.5 + 0.5 * Math.abs(Math.sin(seres.t * 11) * Math.sin(seres.t * 4.3)) : 1; if (v.engasga > 0 && a.engasga <= 0) m.tocar('motor_falha', { ...p, vol: 0.8 }); a.engasga = v.engasga;
    if (v.giro > 0.09) { const g = limitar(v.giro, 0, 1), cheio = meu ? 0.42 : 0.88; m.manter(`aviao:${v.id}:g`, jato ? 'turbina' : 'helice', { ...p, vol: cheio * (jato ? 0.4 + 0.85 * g : 0.6 + 0.6 * g) * falha, taxa: (jato ? 0.52 + 0.78 * g : 0.5 + 1.1 * g) * (0.94 + 0.06 * falha), corte: meu ? (jato ? 1900 : 2400) : undefined }); }
    if (meu && v.vel > 9) m.manter(`aviao:${v.id}:v`, 'vento', { ...p, vol: limitar(v.vel / 70, 0, 0.6) * (v.solo ? 0.5 : 1), taxa: 0.9 + v.vel / 90 }); if (v.solo && v.vel > 1.5 && alto < 1) m.manter(`aviao:${v.id}:r`, 'pneu_rola', { ...p, vol: limitar(v.vel / 22, 0.08, 0.8), taxa: 0.7 + Math.min(0.7, v.vel / 45) }); if (v.solo && !a.solo && !v.quebrado) m.tocar('freada', { ...p, vol: 0.55, taxa: 1.1 }); a.solo = v.solo;
  }
}
