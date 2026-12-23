// Aprender a pilotar. Livro, simulador, professor e horas no ar: cada um ensina até um ponto, e nenhum ensina tudo. nivel vai de 0 a 1 e o voo (actors/avioes_voo.js) treme conforme o que falta.
// Comandos: EstudarVoo { item | obj } | TreinarSimulador { obj }. A aula do professor chama aula(), de sim/aeroporto_gente.js.
import { t } from '../core/texto.js';
export class Escola {
  constructor(a) { this.a = a; this.sim = a.sim; this.zerar(); }
  zerar() { this.pontos = 0; this.dia = -1; this.hoje = { manual: 0, simulador: 0, aula: 0 }; }
  get b() { return this.a.b.escola; }
  get nivel() { return Math.min(1, this.pontos / 100); }
  #dia() { const d = this.sim.tempo.dia; if (d !== this.dia) { this.dia = d; this.hoje = { manual: 0, simulador: 0, aula: 0 }; } return this.hoje; }
  ligar() {
    const { sim, a } = this, manual = (q) => (q?.item && sim.itens.tem(q.item, 'manual_voo') ? q.item : null);
    sim.comandos.registrar('EstudarVoo', { validar: (_, q) => (!manual(q) ? t('motivo.longe') : a.impede() || (this.pontos >= this.b.manual_ate ? t('aeroporto.motivo.manual_acabou') : this.#dia().manual >= this.b.manual_dia ? t('aeroporto.motivo.estudei') : sim.mapa.escuro() ? t('historia.motivo.escuro_ler') : null)), executar: () => { sim.acoes.comecar({ nome: t('aeroporto.fazendo.manual'), segundos: this.b.manual_s, pose: 'ler', aoFim: () => { this.#dia().manual++; this.#aprende(this.b.manual_soma, this.b.manual_ate, 'manual'); } }); } });
    sim.comandos.registrar('TreinarSimulador', { validar: (_, { obj }) => (!obj?.simulador ? t('motivo.longe') : a.impede(obj) || (this.pontos >= this.b.simulador_ate ? t('aeroporto.motivo.simulador_acabou') : this.#dia().simulador >= this.b.simulador_dia ? t('aeroporto.motivo.estudei') : this.#bateria() ? null : t('aeroporto.motivo.sem_bateria'))), executar: (_, { obj }) => { sim.acoes.comecar({ nome: t('aeroporto.fazendo.simulador'), segundos: this.b.simulador_s, pose: 'mexer', alvo: sim.mundo.centro(obj), som: { tipo: 'manivela', cada: 5 }, aoFim: () => { const i = this.#bateria(); if (!i) return; i.carga = Math.max(0, (i.carga ?? 0.6) - this.b.bateria_usa); this.#dia().simulador++; this.#aprende(this.b.simulador_soma, this.b.simulador_ate, 'simulador'); } }); } });
    sim.interacoes.registrar((_, al) => (al.tipo === 'item' && sim.itens.tem(al.item, 'manual_voo') ? [{ texto: t('aeroporto.op.manual'), comando: 'EstudarVoo', args: { item: al.item }, prioridade: 12 }] : al.tipo === 'objeto' && al.obj.simulador ? [{ texto: t('aeroporto.op.simulador'), comando: 'TreinarSimulador', args: { obj: al.obj }, prioridade: 12 }] : null));
  }
  #bateria() { for (const { item } of this.sim.itens.porPerto((i) => (i.tipo === 'bateria_carro' || i.tipo === 'bateria_aviao') && (i.carga ?? 0.6) > this.b.bateria_usa && (i.cond ?? 1) > 0.1)) return item; return null; }
  #aprende(soma, ate, de) { this.pontos = Math.min(ate, Math.max(this.pontos, Math.min(ate, this.pontos + soma))); this.a.diz(de); this.#conta(); }
  #conta() { this.sim.eventos.emitir('aviso', { texto: t('aeroporto.nivel', { n: Math.round(this.pontos) }), tipo: 'bom' }); this.sim.eventos.emitir('aeroporto:aprendeu', { pontos: this.pontos }); }
  /** Aula com o professor: rende mais, uma por dia. Devolve false se hoje já foi. */
  aula() { if (this.#dia().aula >= 1 || this.pontos >= this.b.aula_ate) return false; this.hoje.aula++; this.pontos = Math.min(this.b.aula_ate, this.pontos + this.b.aula_soma); this.#conta(); return true; }
  /** Por que não dá aula agora, ou null. */
  falta() { return this.pontos >= this.b.aula_ate ? t('aeroporto.motivo.aula_acabou') : this.#dia().aula >= 1 ? t('aeroporto.motivo.estudei') : null; }
  /** No ar aprende-se o resto, minuto a minuto. */
  passo(dt) { const V = this.sim.avioes, v = V?.meu; if (v && V.noAr(v) && this.pontos < 100) this.pontos = Math.min(100, this.pontos + (this.b.voo_min * dt) / 60); }
  salvar() { return { pontos: this.pontos, dia: this.dia, hoje: this.hoje }; }
  carregar(d) { this.zerar(); if (Number.isFinite(d?.pontos)) this.pontos = Math.min(100, Math.max(0, d.pontos)); if (Number.isFinite(d?.dia)) this.dia = d.dia; for (const k of Object.keys(this.hoje)) if (Number.isFinite(d?.hoje?.[k])) this.hoje[k] = d.hoje[k]; }
}
