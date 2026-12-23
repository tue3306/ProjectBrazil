// Diretor de ritmo. Mede o aperto dos últimos minutos e, quando a calma se estica, faz o mundo dar sinal de vida: um portão, um cachorro, um vidro longe.
// Ele nunca cria infectado nem mexe em quem está perto: o som é de verdade e só chama quem já existe.
import { limitar } from '../core/contas.js';
/** O dia tem maré: manhã quieta, medo que cresce no fim da tarde, noite de ouvido em pé. */
const parteDoDia = (h) => (h >= 5 && h < 11 ? 'manha' : h >= 11 && h < 17 ? 'tarde' : h >= 17 && h < 22 ? 'noitinha' : 'noite');
const SINAIS = { latido: 4, batida_porta: 3, quebra_madeira: 2, latas: 3, vidro: 2, alarme: 0.6, corpo_cai: 2, quieto: 3 };
export class Diretor {
  constructor(pop) {
    this.pop = pop; this.sim = pop.sim; this.D = pop.B.diretor; this.tensao = 0; this.calmoHa = 0; this.ultimo = 0; /** Minuto do último aperto de verdade: enquanto não esfria, nenhuma horda nova se junta. */ this.picoEm = -1e9; this.R = pop.B.respiro; const D = this.D, ev = this.sim.eventos, soma = (v) => { this.tensao = limitar(this.tensao + v, 0, 1); };
    ev.em('ameaca', () => soma(D.sobe_viu * (1 - this.tensao))); ev.em('agarrou', ({ alvo }) => { if (alvo === this.sim.jogador) soma(D.sobe_agarrou); }); ev.em('ameaca:feriu', () => soma(D.sobe_feriu)); ev.em('jogador:nasceu', () => { this.tensao = 0; this.calmoHa = 0; this.picoEm = -1e9; });
  }
  /** Depois de um sufoco, a pessoa ganha horas para lamber a ferida. */
  tregua(agora) { return agora - this.picoEm < this.R.tregua_min; }
  minuto(agora) {
    const { D, sim, pop } = this, R = sim.serenados.resumo; this.tensao *= 0.5 ** (1 / D.meia_min); if (R.cacando) this.tensao = limitar(this.tensao + D.sobe_perto * R.cacando, 0, 1); this.calmoHa = this.tensao < D.calmo_abaixo ? this.calmoHa + 1 : 0; if (this.tensao >= this.R.pico) this.picoEm = agora; const mare = this.R[parteDoDia((agora % 1440) / 60)];
    const j = sim.jogador, ev = sim.opcoes.eventos ?? 1; if (!j.vivo || j.dormindo || ev === 0 || ev === false || ev === 'desligados' || this.calmoHa * mare < D.calmo_min || agora - this.ultimo < D.folga_min || pop.semGente(j.x, j.z)) return; if (!pop.sorteio.chance(0.12 * mare * (typeof ev === 'number' ? ev : 1))) return; this.sinal(agora);
  }
  /** Devolve { tipo, x, z } do que aconteceu, ou null. */
  sinal(agora = Math.floor(this.sim.tempo.minutos)) {
    const { sim, pop, D } = this, so = pop.sorteio, j = sim.jogador, tipo = so.porPeso(SINAIS); this.ultimo = agora; if (tipo === 'quieto') { sim.serenados.dizer('ameaca.quieto', 'medo', 200); return { tipo, x: j.x, z: j.z }; }
    for (let n = 0; n < 20; n++) { const a = so.n() * Math.PI * 2, d = so.entre(...D.longe_m), x = j.x + Math.sin(a) * d, z = j.z + Math.cos(a) * d; if (!sim.mundo.pronto(x, z) || !(pop.lugares.peso(Math.floor(x), Math.floor(z), 0, so) > 0) || sim.mundo.ve(j.x, j.z, j.y + 1.5, x, z, sim.mundo.altura(x, z, 0) + 1)) continue; sim.som.emitir({ tipo, x, z, k: 0, fonte: null }); if (so.chance(0.6)) sim.serenados.dizer('ameaca.longe', 'mundo', 180); return { tipo, x, z }; } return null;
  }
  salvar() { return { tensao: Math.round(this.tensao * 1000) / 1000, calmoHa: this.calmoHa, ultimo: this.ultimo, picoEm: Math.max(-1e6, this.picoEm) }; }
  carregar(d) { this.tensao = limitar(Number(d?.tensao) || 0, 0, 1); this.calmoHa = Number(d?.calmoHa) || 0; this.ultimo = Number(d?.ultimo) || 0; this.picoEm = Number.isFinite(d?.picoEm) ? d.picoEm : -1e9; }
}
