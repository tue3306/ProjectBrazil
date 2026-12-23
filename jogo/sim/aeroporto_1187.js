// O 1187, o segredo do lugar. Ninguém desceu dele porque o estalo do cinto chamava os mortos: quem soltou foi pego, quem ficou preso esperou sentado até o fim. A luz de "apertar os cintos" continua acesa sem bateria nenhuma.
// Na 14C não há ninguém e o cinto está fechado. Olhar o bolso é de graça. Soltar o cinto abre todos os outros: a cabine inteira levanta, a luz apaga, e o homem dos bastões entende que o avião chegou.
// Comandos: OlharBolso { obj } | SoltarCinto { obj }. Livre depois disso: nem Sinaleiro, nem o toque de três notas no terminal.
import { t } from '../core/texto.js';
import { lembrar } from '../actors/serenado_sentidos.js';
import { mudar } from '../actors/serenado_mente.js';
import { JATOS, doJato } from '../world/geracao/regioes/aeroporto_traco.js';
const J = JATOS.find((j) => j.id === 'voo1187'), LUZES = [10, 5, 0, -5, -10].map((a, i) => { const [x, z] = doJato(J, a, 0); return { id: `cinto_1187_${i}`, tipo: 'lampada', x: x + 0.5, y: 0, z: z + 0.5, k: 1, cor: '#ffae45', alcance: 5.2, forca: 0.42, pisca: false }; });
export const dentro1187 = (x, z, k) => { if (k !== 1) return false; const [a, b] = [J.z + 0.5 - z, J.x + 0.5 - x]; return a > -13.6 && a < 18 && Math.abs(b) < 3; };
export class Voo1187 {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); }
  /** bolso: já olhou. livre: o cinto foi solto. solta: segundos desde o estalo, enquanto a cena corre. */
  zerar() { this.bolso = false; this.livre = false; this.solta = null; this.entrou = false; this.avisou = 0; }
  get b() { return this.a.b.voo1187; }
  ligar() {
    const { sim, a } = this, e14c = (o) => !!o?.vazia14c;
    sim.comandos.registrar('OlharBolso', { validar: (_, { obj }) => (!e14c(obj) ? t('motivo.longe') : a.impede(obj) || (this.bolso ? t('aeroporto.motivo.bolso_vazio') : null)), executar: (_, { obj }) => { sim.acoes.comecar({ nome: t('aeroporto.fazendo.bolso'), segundos: this.b.bolso_s, pose: 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'vasculhar', cada: 2 }, aoFim: () => { this.bolso = true; const j = sim.jogador; sim.acontecimentos.palco.bilhete('aeroporto.bilhete.bolso14c', Math.floor(j.x), Math.floor(j.z), j.k); a.diz('bolso14c', 'medo'); } }); } });
    sim.comandos.registrar('SoltarCinto', { validar: (_, { obj }) => (!e14c(obj) ? t('motivo.longe') : a.impede(obj) || (this.livre || this.solta !== null ? t('aeroporto.motivo.cinto_solto') : null)), executar: (_, { obj }) => { sim.acoes.comecar({ nome: t('aeroporto.fazendo.cinto'), segundos: this.b.cinto_s, pose: 'mexer', alvo: sim.mundo.centro(obj), aoFim: () => this.#estalo(obj) }); } });
    sim.interacoes.registrar((_, al) => (al.tipo === 'objeto' && e14c(al.obj) ? [...(this.bolso ? [] : [{ texto: t('aeroporto.op.bolso'), comando: 'OlharBolso', args: { obj: al.obj }, prioridade: 12 }]), ...(this.livre ? [] : [{ texto: t('aeroporto.op.cinto'), comando: 'SoltarCinto', args: { obj: al.obj }, prioridade: 9 }])] : null));
  }
  #estalo(o) { const { sim, a } = this, c = sim.mundo.centro(o); this.solta = 0; a.som('estalo', c.x, c.z, 1, 14); a.diz('cinto_14c', 'medo'); sim.mente.abalar({ panico: 0.18, motivo: 'saude.causa.susto' }); sim.eventos.emitir('aeroporto:1187', { fase: 'estalo' }); }
  /** Primeiro o silêncio, depois os cintos todos, um atrás do outro. Aí eles ficam de pé. */
  #cena(dt) {
    const { sim, a, b } = this, antes = this.solta; this.solta += dt; const vivos = [...a.cabine.vivos.values()].filter((s) => s.vivo && dentro1187(s.x, s.z, s.k));
    if (antes < b.silencio_s && this.solta >= b.silencio_s) { this.livre = true; a.diz('luz_apagou', 'medo'); for (const s of vivos) a.som('estalo', s.x, s.z, 1, 10); }
    if (this.solta < b.levanta_s) return; this.solta = null; const S = sim.serenados, j = sim.jogador;
    for (const c of a.cabine.pts.keys()) if (c.startsWith('voo1187')) { a.cabine.mortos[c] = 1; a.cabine.vivos.delete(c); }
    for (const s of vivos) { s.costume = null; s.preso = false; s.poltrona = null; s.x = J.x + 0.5 + a.sorte.entre(-0.2, 0.2); s.agito = 1; if (dentro1187(j.x, j.z, j.k)) { s.alvo = j; s.vendo = sim.segundos; lembrar(S, s, j.x, j.z, j.k, 1, 'som:estalo'); mudar(S, s, 'perseguindo', 'som:estalo'); } else mudar(S, s, 'vagando', 'cinto'); }
    a.som('coro', J.x, J.z, 1, b.coro_m); a.cronica('v1187', 6); a.sinaleiro.livrar(); sim.eventos.emitir('aeroporto:1187', { fase: 'livre' });
  }
  passo(dt) {
    if (this.solta !== null) this.#cena(dt); const j = this.sim.jogador; if (!this.a.perto || !dentro1187(j.x, j.z, j.k)) return; if (!this.entrou) { this.entrou = true; this.a.diz('dentro_1187', 'medo'); }
    if (this.livre || this.solta !== null) return; const [x, z] = doJato(J, 1, -1); if (Math.hypot(j.x - x - 0.5, j.z - z - 0.5) < 2.4 && !this.avisou) { this.avisou = 1; this.a.diz('perto_14c', 'medo'); }
  }
  luzes() { const j = this.sim.jogador; if (this.livre || Math.hypot(j.x - J.x, j.z - J.z) > 90) return []; if (!LUZES[0].y) { const y = this.sim.mundo.altura(J.x, J.z, 1); if (!Number.isFinite(y)) return []; for (const l of LUZES) l.y = y + 1.9; } return LUZES; }
  salvar() { return { bolso: this.bolso, livre: this.livre || this.solta !== null, entrou: this.entrou, avisou: this.avisou }; }
  carregar(d) { this.zerar(); this.bolso = d?.bolso === true; this.livre = d?.livre === true; this.entrou = d?.entrou === true; this.avisou = d?.avisou ? 1 : 0; if (this.livre) this.a.sinaleiro.morto = true; }
}
