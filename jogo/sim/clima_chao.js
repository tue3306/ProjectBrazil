// Barro: a chuva encharca a terra e a terra passa a segurar o pé, sujar a roupa e derrubar quem corre. Asfalto e calçada não mudam.
//   lamaEm(x, z, k) → 0..1; andarEm(x, z, k) → multiplicador de velocidade (1 = chão firme). Serve para gente, serenado e bicho.
import { misturar, degrauSuave } from '../core/contas.js';
import { PISOS } from '../world/tabelas.js';
import { t } from '../core/texto.js';

export class Barro {
  constructor(sim, clima) { this.sim = sim; this.clima = clima; this.b = clima.b.lama; this.vira = PISOS.map((n) => this.b.pisos[n] ?? 0); this.ax = NaN; this.az = NaN; this.ak = 0; this.metros = 0; this.preso = 0; this.falou = -1e9; this.firme = 0; }
  lamaEm(x, z, k = 0) { const p = this.vira[this.sim.mundo.piso(x, z, k)]; if (!p || k < 0) return 0; const m = this.clima.agora(x, z).molhado; return m <= this.b.de || this.sim.mundo.coberto(x, z, k) ? 0 : p * degrauSuave(this.b.de, this.b.ate, m); }
  andarEm(x, z, k = 0) { const l = this.lamaEm(x, z, k); return l ? misturar(1, this.b.anda, l) : 1; }
  /** Roda logo depois do jogador andar: o barro devolve parte de cada passo. */
  passo(dt) {
    const { sim, b } = this, j = sim.jogador, dx = j.x - this.ax, dz = j.z - this.az, d2 = dx * dx + dz * dz, solto = j.vivo && !j.veiculo && !j.dormindo && !j.pulo && !j.caindo && !j.agarrado && j.k === this.ak; this.preso = 0;
    if (solto && j.vel > 0.05 && d2 > 1e-9 && d2 < 0.36 + dt * dt * 64) {
      const l = this.lamaEm(j.x, j.z, j.k); if (l > 0.02) { this.preso = l; const volta = 1 - misturar(1, b.anda, l), d = Math.sqrt(d2) * (1 - volta); const bateu = j.bateu; sim.mundo.mover(j, -dx * volta, -dz * volta); j.bateu = bateu; this.#sujar(d, l, j); }
    }
    this.ax = j.x; this.az = j.z; this.ak = j.k;
  }
  #sujar(d, l, j) {
    const { sim, b } = this; this.metros += d; if (this.metros < 1) return; const m = this.metros; this.metros = 0; sim.corpo.sujar?.(b.suja_m * m * l, 'terra'); if (l > 0.5 && sim.tempo.minutos - this.falou > b.frase_cada_min) { this.falou = sim.tempo.minutos; sim.eventos.emitir('frase', { texto: t('clima.barro.puxa'), tom: 'corpo' }); }
    if (!sim.jogador.querer.correr || j.vel < b.cai_vel || sim.segundos < this.firme) return; const e = Math.max(0.3, 1 - (sim.habilidades.efeito?.('equilibrio') || 0)) * (2 - Math.max(0.2, Math.min(1, sim.corpo.fatores().equilibrio ?? 1))); if (!sim.sementes.para('barro').chance(b.cai_m * m * l * e)) return;
    this.firme = sim.segundos + b.firme_s; j.cairNoChao(b.cai_s, 'lama'); sim.corpo.sujar?.(b.cai_suja, 'terra'); sim.som.emitir({ tipo: 'corpo_cai', x: j.x, z: j.z, k: j.k, fonte: j }); sim.eventos.emitir('frase', { texto: t('clima.barro.caiu'), tom: 'corpo' });
  }
  salvar() { return { falou: this.falou, metros: this.metros }; }
  carregar(d) { this.falou = Number.isFinite(d?.falou) ? d.falou : -1e9; this.metros = Number.isFinite(d?.metros) ? d.metros : 0; this.ax = this.az = NaN; }
}
