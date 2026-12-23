// Quem está em chamas clareia o que há em volta: serenado, bicho-gente ou o próprio jogador. O desenho (render/chamas.js) usa a mesma conta.
const VAZIO = [];
/** Quanto do corpo arde, de 0 a 1: pega rápido e morre aos poucos. Serenado conta em `fogo`, gente em `queimando`, os dois em segundos que faltam. */
export const ardendo = (s) => { const f = Math.max(s.fogo > 0 ? s.fogo : 0, s.queimando > 0 ? s.queimando : 0); return f > 0 ? Math.min(1, 0.25 + f / 3) : 0; };
export class LumeArdendo {
  constructor(lume) { this.l = lume; this.sim = lume.sim; this.b = lume.b.ardendo; this.saida = []; }
  /** Os mais perto da pessoa primeiro; passou do teto, os de longe ardem sem clarear. */
  luzes() {
    const { sim, b, saida } = this, j = sim.jogador; let n = 0; const ver = (s) => { const f = ardendo(s); if (!f || s.oculto || (s.x - j.x) ** 2 + (s.z - j.z) ** 2 > b.longe_m ** 2) return; const e = saida[n] ??= { id: '', tipo: 'fogo', x: 0, y: 0, z: 0, k: 0, cor: b.cor, alcance: 0, forca: 0, pisca: true }; n++; e.id = `arde_${s.id ?? 'jogador'}`; e.x = s.x; e.z = s.z; e.k = s.k; e.y = (s.y || 0) + (s.vivo === false ? 0.5 : 1.3); e.forca = b.forca * f; e.alcance = b.alcance_m * (0.6 + 0.4 * f); };
    ver(j); for (const s of sim.serenados.lista) if (s.fogo > 0 || s.queimando > 0) ver(s); for (const p of sim.npcs.lista) if (p.queimando > 0) ver(p); if (!n) return VAZIO; saida.length = n; if (n > b.luzes) { const d = (e) => (e.x - j.x) ** 2 + (e.z - j.z) ** 2; saida.sort((p, q) => d(p) - d(q)); saida.length = b.luzes; } return saida;
  }
}
