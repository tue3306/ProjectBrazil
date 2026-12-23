// Ouvir antes de ver: quem chega por trás, no escuro ou do outro lado da parede arrasta o pé, e isso vira aviso com lado e distância.
// O mesmo aviso serve ao som e à legenda, então quem não escuta recebe igual. Diz também quando os bichos calam e quando a noite fecha.
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
const OLHA_S = 0.5, ALCANCE = 15, CUSTO = 19, GERAL_S = 2.4, CADA_S = 6.5, COLADO_S = 3.5, ESCURO = 0.07, PARADO = new Set(['dormente', 'morto', 'caido', 'despertando']);
export class Perto {
  constructor(sim, som) { this.sim = sim; this.som = som; this.prox = 0; this.livre = 0; this.antes = new Map(); this.calou = -1e9; this.cantavam = 0; this.fechou = -1; }
  passo() {
    const { sim } = this, seg = sim.segundos; if (seg < this.prox && seg > this.prox - 5) return; this.prox = seg + OLHA_S; const j = sim.jogador; if (!j.vivo || j.dormindo || j.desmaiado || j.veiculo != null) { this.antes.clear(); return; }
    let melhor = null, menor = 1e9; for (const s of sim.serenados.lista) {
      if (!s.vivo || PARADO.has(s.estado)) continue; const dx = s.x - j.x, dz = s.z - j.z; if (dx > ALCANCE || dx < -ALCANCE || dz > ALCANCE || dz < -ALCANCE || Math.abs((s.k ?? 0) - j.k) > 1) continue; const d = Math.hypot(dx, dz); if (d > ALCANCE) continue;
      let q = this.antes.get(s.id); if (!q) this.antes.set(s.id, (q = { d, dito: -1e9 })); const chega = q.d - d > 0.1; q.d = d; q.t = seg; if (!chega || !((s.vel || 0) > 0.1) || seg < this.livre || seg - q.dito < (d < 5 ? COLADO_S : CADA_S) || d >= menor || this.#vejo(s, dx, dz, d)) continue; melhor = s; menor = d;
    }
    if (this.antes.size > 40) for (const [id, q] of this.antes) if (seg - q.t > 4 && seg - q.dito > 10) this.antes.delete(id); if (!melhor) return;
    const m = this.som.custo(j, melhor, CUSTO), ouvido = 1 + limitar(sim.habilidades.efeito?.('audicao') || 0, -0.6, 1); if (!(m < CUSTO)) return; const forca = limitar((1 - m / (CUSTO * ouvido)) * (1 - 0.65 * this.som.ruidoEm(j.x, j.z, j.k)), 0, 1); if (forca < 0.1) return;
    this.antes.get(melhor.id).dito = seg; this.livre = seg + GERAL_S; const n = menor || 1; sim.eventos.emitir('ouviu', { tipo: 'passo_arrastado', x: melhor.x, z: melhor.z, k: melhor.k ?? 0, forca, dist: menor, dx: (melhor.x - j.x) / n, dz: (melhor.z - j.z) / n, importante: true, texto: t('clima.som.passo_arrastado'), fonte: melhor, chegando: true });
  }
  /** O jogador está vendo este? Às costas, atrás de parede ou no breu, não. */
  #vejo(s, dx, dz, d) { const { sim } = this, j = sim.jogador; if (d > 1.5 && (dx * Math.sin(j.ang || 0) + dz * Math.cos(j.ang || 0)) / d < -0.15) return false; if (!sim.mundo.ve(j.x, j.z, (j.y || 0) + 1.6, s.x, s.z, (s.y || 0) + 1.1)) return false; return sim.energia.claridade(s.x, s.z, s.k ?? 0) >= ESCURO; }
  minuto() {
    const { sim } = this, { tempo, jogador: j } = sim, h = tempo.hora, agora = tempo.minutos; if (!j.vivo || j.dormindo || j.k < 0) return; const fora = !sim.mundo.comodo(j.x, j.z, j.k), dia = Math.floor(agora / 1440);
    if (h >= 18.3 && h < 18.8 && this.fechou !== dia && this.fechou !== -1) { this.fechou = dia; sim.eventos.emitir('frase', { texto: t(fora ? 'clima.anoitece.fora' : 'clima.anoitece.dentro'), tom: 'mundo' }); } else if (this.fechou === -1) this.fechou = h >= 18.3 ? dia : dia - 1;
    let perigo = 0; for (const s of sim.serenados.lista) if (s.vivo && s.estado !== 'dormente') { const d = Math.hypot(s.x - j.x, s.z - j.z); if (d < 48) perigo += Math.max(0.25, s.atividade ?? 0.5) * (1 - d / 48) * (s.k === j.k ? 1 : 0.6); }
    const f = sim.clima.agora(j.x, j.z), canta = (f.chuva || 0) < 0.08 && (h > 18.9 || h < 5 ? f.temp > 13 : h > 9 && h < 17.8 && f.temp > 25); if (canta && perigo < 0.15) this.cantavam++; else if (canta && perigo > 0.55) { if (this.cantavam > 12 && agora - this.calou > 150) { this.calou = agora; sim.eventos.emitir('frase', { texto: t('clima.calaram'), tom: 'medo' }); } this.cantavam = 0; } else if (!canta) this.cantavam = 0;
  }
}
