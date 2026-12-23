// O que a pessoa inventa na hora: nadar, descer por lençol, segurar porta com o corpo, desconfiar do guarda-roupa, abrir hidrante, chamar orelhão, ligar sirene, soltar pó, riscar sal e contar (ou não) que foi mordido.
// Cada parte mora num improviso_*.js. Aqui só se liga, anda, salva e responde aos outros:
//   umidade(x, z) → quanto o hidrante aberto molha o ar dali | segura(porta) → quanto da pancada passa, com a pessoa encostada | segurando(porta) | lencois() e jatos() para a cena
import { Sistema } from './sistema.js';
import { t, frases } from '../core/texto.js';
import { existe } from './base_util.js';
import { Nado } from './improviso_agua.js';
import { Passagem } from './improviso_passagem.js';
import { Espreita } from './improviso_espreita.js';
import { Rua } from './improviso_rua.js';
import { Po } from './improviso_po.js';
import { Mordida } from './improviso_mordida.js';
import { Casa } from './improviso_casa.js';
import { Encontro } from './improviso_encontro.js';
import { Costas } from './improviso_costas.js';
import { Televisao } from './improviso_televisao.js';
import { Estudio } from './improviso_estudio.js';
import { Fila } from './improviso_fila.js';
import { Carro } from './improviso_carro.js';
import { Rotina } from './improviso_rotina.js';
import { Buraco } from './improviso_buraco.js';
import { Virada } from './improviso_virada.js';
export class Improviso extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/improviso']; this.nado = new Nado(this); this.passagem = new Passagem(this); this.espreita = new Espreita(this); this.rua = new Rua(this); this.po = new Po(this); this.mordida = new Mordida(this); this.casa = new Casa(this); this.encontro = new Encontro(this); this.costas = new Costas(this); this.televisao = new Televisao(this); this.estudio = new Estudio(this); this.fila = new Fila(this); this.carro = new Carro(this); this.rotina = new Rotina(this); this.buraco = new Buraco(this); this.virada = new Virada(this); this.partes = { nado: this.nado, passagem: this.passagem, espreita: this.espreita, rua: this.rua, po: this.po, mordida: this.mordida, casa: this.casa, encontro: this.encontro, costas: this.costas, televisao: this.televisao, estudio: this.estudio, fila: this.fila, carro: this.carro, rotina: this.rotina, buraco: this.buraco, virada: this.virada }; }
  ligar() { for (const p of Object.values(this.partes)) p.ligar(); }
  passo(dt) { for (const p of Object.values(this.partes)) p.passo?.(dt); }
  minuto(m) { for (const p of Object.values(this.partes)) p.minuto?.(m); }
  salvar() { const d = {}; for (const [n, p] of Object.entries(this.partes)) { const q = p.salvar?.(); if (q !== undefined) d[n] = q; } return d; }
  carregar(d) { for (const [n, p] of Object.entries(this.partes)) p.carregar?.(d && typeof d === 'object' ? d[n] : undefined); }

  // ---- o que as outras partes do jogo perguntam ------------------------------------------------------------------
  umidade(x, z) { return this.rua.umidade(x, z); }
  segura(o) { return this.passagem.segura(o); }
  segurando(o) { return this.passagem.porta?.id === o?.id; }
  lencois() { return this.passagem.lista; }
  /** O carro que leva as cornetas no teto, para a cena. */
  falante() { return this.carro.falante(); }
  /** Serenado com hábito (s.costume = nome da parte): quem guia é a parte. false: voltou a ser como os outros. */
  costume(sis, s, dt, completo) { const p = this[s.costume]; if (p?.costume) return p.costume(sis, s, dt, completo); s.costume = null; return false; }

  // ---- miudezas das partes ---------------------------------------------------------------------------------------
  get sorte() { return this.sim.sementes.para('improviso'); }
  /** Uma das frases da chave, sem repetir sempre a mesma. */
  diz(chave, tom = 'mundo', v) { const l = frases(chave); let s = l.length ? this.sorte.um(l) : t(chave); if (v) s = s.replace(/\{(\w+)\}/g, (q, n) => v[n] ?? q); this.sim.eventos.emitir('frase', { texto: s, tom }); }
  /** Motivo comum de quem não pode mexer agora. */
  impede() { const j = this.sim.jogador; return !j.vivo || j.dormindo || j.veiculo || j.pulo || j.noChao > 0 || j.escondido || this.sim.acoes.atual ? t('motivo.ocupado') : j.agarrado ? t('ameaca.motivo.agarrado') : null; }
  alcanca(o, m = 2.1) { const { mundo, jogador: j } = this.sim; if (!existe(this.sim, o) || o.k !== j.k) return false; if (o.lado === undefined && mundo.comodo(o.x, o.z, o.k)?.id !== mundo.comodo(j.x, j.z, j.k)?.id) return false; /* parede no meio */ const [w, d] = mundo.tamanho(o), dx = Math.max(o.x - j.x, 0, j.x - o.x - w), dz = Math.max(o.z - j.z, 0, j.z - o.z - d); return Math.hypot(dx, dz) < m; }
  /** O que o jogador carrega e é deste tipo ou tem esta etiqueta. */
  achar(lista) { const I = this.sim.itens, l = I.todosDoJogador(); for (const q of lista) { const i = l.find((v) => (v.tipo === q || I.tem(v, q)) && (v.cond ?? 1) > 0.02 && !Object.values(this.sim.jogador.vestindo || {}).includes(v)); if (i) return i; } return null; }
}
