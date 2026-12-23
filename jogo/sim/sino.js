// O sino rachado do arraial (Minas, mapa 2). Quem puxa a corda chama todos os serenados para um lado só: serve para limpar o caminho do outro, ou para matar quem tocou.
// Comando: TocarSino { obj }. Números em data/balance/crises.json › sino. O alcance do som está em data/sons.json › sino.
import { Sistema } from './sistema.js';
import { t } from '../core/texto.js';
import { perto, aviso } from './infra_base.js';

export class Sino extends Sistema {
  constructor(sim) { super(sim); /** Toques que ainda faltam: { x, z, resta, em } (em: segundo do próximo). */ this.toques = []; }
  get B() { return this.sim.dados['balance/crises'].sino; }
  ehSino(o) { return !!this.sim.dados.moveis[o?.tipo]?.marcas?.includes('sino'); }
  quente(o) { return Number.isFinite(o.tocado) && this.sim.tempo.minutos - o.tocado < this.B.espera_min; }
  ligar() {
    const { comandos: c, interacoes } = this.sim;
    c.registrar('TocarSino', { validar: (_, { obj }) => (!this.ehSino(obj) || !this.sim.mundo.objetos.has(obj.id) || !perto(this.sim, obj, this.B.perto_m) ? t('motivo.longe') : this.quente(obj) ? t('minas.sino_quente') : this.sim.acoes.atual ? t('motivo.ocupado') : null),
      executar: (_, { obj }) => this.sim.acoes.comecar({ nome: t('minas.acao.tocando_sino'), segundos: this.B.puxa_s, pose: 'mexer', alvo: this.sim.mundo.centro(obj), aoFim: () => this.tocar(obj) }) });
    interacoes.registrar((_, a) => (a.tipo === 'objeto' && this.ehSino(a.obj) ? [{ texto: t('minas.acao.tocar_sino'), comando: 'TocarSino', args: { obj: a.obj }, prioridade: 20 }] : null));
  }
  tocar(o) { const { sim } = this, c = sim.mundo.centro(o); sim.mundo.mudar(o, { tocado: Math.floor(sim.tempo.minutos) }); this.toques.push({ x: c.x, z: c.z, resta: this.B.toques, em: sim.segundos }); aviso(sim, 'minas.sino_tocou'); sim.eventos.emitir('sino', { x: c.x, z: c.z }); }
  passo() {
    if (!this.toques.length) return; const { sim } = this; for (const q of this.toques) if (sim.segundos >= q.em) { q.em = sim.segundos + this.B.cada_s; q.resta--; sim.som.emitir({ tipo: 'sino', x: q.x, z: q.z, k: 0, fonte: null }); } this.toques = this.toques.filter((q) => q.resta > 0);
  }
  salvar() { return this.toques.length ? this.toques.map((q) => ({ x: q.x, z: q.z, resta: q.resta, em: Math.max(0, q.em - this.sim.segundos) })) : undefined; }
  carregar(d) { this.toques = (Array.isArray(d) ? d : []).filter((q) => Number.isFinite(q?.x) && Number.isFinite(q?.z) && q.resta > 0).slice(0, 4).map((q) => ({ x: q.x, z: q.z, resta: Math.min(20, q.resta | 0), em: this.sim.segundos + (Number(q.em) || 0) })); }
}
