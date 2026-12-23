// Luz e fogo que a pessoa leva ou junta em volta de si: a melhor luz com uma tecla, a pilha que acaba, a tocha que espanta, a fogueira que seca o ar, a roda de conversa e o fogo de rua.
// Cada parte mora num lume_*.js. O que os outros perguntam:
//   umidade(x, z, k, u) → quanto o fogo tira da umidade dali (0 ou negativo) | luzes() → luz a mais para energia_luz | mao.estado() → o medidor da tela | fogos.estagio(o) → alta, acesa, brasa, cinza_quente, cinza_morna, cinza_fria, montada
// Eventos: 'luz:acendeu' { item }, 'luz:apagou' { item }, 'luz:pilha' { item, fase: 'abre' | 'fecha' }, 'luz:falhou' { item }, 'luz:acabou' { item }, 'luz:espantou' { ser, x, z }, 'luz:fincou' { obj }, 'luz:estalou' { item }, 'luz:visao' { ligada }, 'fogueira:estagio' { obj, de, para }, 'fogueira:sentou' { obj }, 'fogueira:conversa' { ser, pista }, 'fogueira:carvao' { obj }, 'lugar:fogo' { obj, tipo }
import { Sistema } from './sistema.js';
import { t, frases } from '../core/texto.js';
import { LumeMao } from './lume_mao.js';
import { LumeTocha } from './lume_tocha.js';
import { LumeFogos } from './lume_fogos.js';
import { LumeRoda } from './lume_roda.js';
import { LumeChao } from './lume_chao.js';
import { LumeRua } from './lume_rua.js';
import { LumeArdendo } from './lume_ardendo.js';
export class Lume extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/lume']; this.mao = new LumeMao(this); this.tocha = new LumeTocha(this); this.fogos = new LumeFogos(this); this.roda = new LumeRoda(this); this.chao = new LumeChao(this); this.rua = new LumeRua(this); this.ardendo = new LumeArdendo(this); this.partes = { mao: this.mao, tocha: this.tocha, fogos: this.fogos, roda: this.roda, chao: this.chao, rua: this.rua }; }
  ligar() { for (const p of Object.values(this.partes)) p.ligar?.(); this.sim.eventos.em('explosao', (e) => this.marcar(e)); }
  /** O chão fica queimado onde estourou; vai no jogo salvo como qualquer objeto. */
  marcar({ x, z, k = 0, forca = 0.6 }) { const m = this.sim.mundo, a = Math.floor(x), b = Math.floor(z); if (!Number.isFinite(m.altura(a, b, k)) || m.objetosPerto(x, z, 1.6, k).some((o) => o.tipo === 'marca_explosao')) return; m.por({ tipo: 'marca_explosao', x: a, z: b, k, r: 0, forca: Math.round(forca * 100) / 100 }); }
  passo(dt) { for (const n in this.partes) this.partes[n].passo?.(dt); }
  minuto(m) { for (const n in this.partes) this.partes[n].minuto?.(m); }
  salvar() { const d = {}; for (const n in this.partes) { const q = this.partes[n].salvar?.(); if (q !== undefined) d[n] = q; } return d; }
  carregar(d) { for (const n in this.partes) this.partes[n].carregar?.(d && typeof d === 'object' ? d[n] : undefined); }
  // ---- o que as outras partes do jogo perguntam ------------------------------------------------------------------
  umidade(x, z, k, u) { return this.fogos.umidade(x, z, k, u); }
  luzes() { const a = this.ardendo.luzes(), b = this.chao.luzes(); return a.length ? [...a, ...b] : b; }
  // ---- miudezas das partes ---------------------------------------------------------------------------------------
  get sorte() { return this.sim.sementes.para('lume'); }
  /** Uma das frases da chave, sem repetir sempre a mesma. */
  diz(chave, tom = 'mundo', v) { const l = frases(chave); let s = l.length ? this.sorte.um(l) : t(chave); if (v) s = s.replace(/\{(\w+)\}/g, (q, n) => v[n] ?? q); this.sim.eventos.emitir('frase', { texto: s, tom }); }
  impede() { const j = this.sim.jogador; return !j.vivo || j.dormindo || j.pulo || j.noChao > 0 || this.sim.acoes.atual ? t('motivo.ocupado') : j.agarrado ? t('ameaca.motivo.agarrado') : null; }
}
