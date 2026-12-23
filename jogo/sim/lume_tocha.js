// Fogo na mão: faz serenado recuar um instante, espanta bicho, pega em mato seco e pode ser fincado no chão.
import { t } from '../core/texto.js';
import { giro, anguloPara } from '../core/contas.js';
import { pose } from '../actors/serenado_mente.js';
import { celulaLivre } from './energia_comandos.js';
export class LumeTocha {
  constructor(l) { this.l = l; this.sim = l.sim; this.b = l.b.tocha; this.t = 0; this.folga = new Map(); this.disse = -1e9; }
  /** Tocha acesa na mão, ou null. */
  acesa() { const m = this.sim.jogador.maos; for (const n of ['dir', 'esq']) if (m[n]?.aceso && m[n].tipo === 'tocha') return m[n]; return null; }
  passo(dt) { if ((this.t -= dt) > 0) return; const T = 0.25; this.t = T; const { sim } = this, j = sim.jogador; if (!j.vivo || j.veiculo || !this.acesa()) return; this.#espanta(j); this.#bichos(j); this.#mato(j, T); }
  #espanta(j) {
    const { sim, b } = this, S = sim.serenados, agora = sim.segundos; for (const s of S.lista) {
      if (!s.vivo || s.k !== j.k || s.estado === 'dormente' || s.agarra) continue; const dx = s.x - j.x, dz = s.z - j.z, d = Math.hypot(dx, dz); if (d > b.recua_m || d < 0.05 || Math.abs(giro(j.ang || 0, anguloPara(dx, dz))) > b.arco || agora - (this.folga.get(s.id) ?? -1e9) < b.folga_s) continue; if (!sim.mundo.ve(j.x, j.z, j.y + 1.3, s.x, s.z, (s.y || 0) + 1.2)) continue;
      this.folga.set(s.id, agora); s.tonto = Math.max(s.tonto, b.tonto_s); s.preparo = 0; s.empurraT = 0.22; s.ex = ((dx / d) * b.empurra_m) / 0.22; s.ez = ((dz / d) * b.empurra_m) / 0.22; pose(s, 'atingido', 0.5); sim.eventos.emitir('luz:espantou', { ser: s, x: s.x, z: s.z }); S.som?.('gemido', s); if (agora - this.disse > 90) { this.disse = agora; this.l.diz('lume.tocha.espantou'); }
    } if (this.folga.size > 80) for (const [id, q] of this.folga) if (agora - q > 60) this.folga.delete(id);
  }
  #bichos(j) { const { sim, b } = this; for (const a of sim.animais.lista) { if (!a.vivo || a.montado || a.colo || (a.confianca || 0) > 0.5 || a.k !== j.k) continue; const d = Math.hypot(a.x - j.x, a.z - j.z); if (d > b.bicho_m) continue; a.medo = Math.min(1, a.medo + 0.2); a.perigo = { ser: j, x: j.x, z: j.z, d, nota: 0.9, quando: sim.segundos, como: 'viu' }; } }
  /** Capim seco encosta na chama e pega, mais fácil correndo. */
  #mato(j, T) { const { sim, b } = this, F = sim.fogo, x = Math.floor(j.x), z = Math.floor(j.z); if (!(F.opcao > 0) || sim.mundo.comodo(x, z, j.k)) return; const c = F.combustivel(x, z, j.k); if (!(c.pega > 0.3) || F.seco(x, z, j.k) < b.mato_seco || F.em(x, z, j.k)) return; if (!this.l.sorte.chance((j.vel > 3 ? b.mato_correndo_s : b.mato_s) * c.pega * T)) return; const lx = Math.floor(j.x + Math.sin(j.ang) * 1.4), lz = Math.floor(j.z + Math.cos(j.ang) * 1.4); if (F.acender(lx, lz, j.k, 0.3, 'brasa')) this.l.diz('lume.tocha.pegou_mato', 'medo'); }
  livre() { return celulaLivre(this.sim); }
  carregar() { this.folga.clear(); }
}
