// Máquina que trabalha sozinha: moinho e serra puxam da tomada, comem o que está dentro delas e devolvem pronto, enquanto a pessoa faz outra coisa.
// Quem dá a força é a energia (rua, gerador, bateria ou painel). As receitas ficam em balance/infra.json › maquinas.
import { t } from '../core/texto.js';
import { limitar } from '../core/contas.js';
import { perto, existe, frase, aviso, barulho, numero } from './infra_base.js';

const POUCO = 0.004;
export class Maquinas {
  constructor(sim, energia) { this.sim = sim; this.E = energia; this.b = sim.dados['balance/infra'].maquinas; this.vivas = new Set(); this.som = 0; }
  e(o) { return !!this.b.tipos[o?.tipo]; }
  ligar() {
    const { sim } = this, em = sim.eventos;
    em.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) { const o = sim.mundo.objetos.get(id); if (this.e(o)) this.vivas.add(o); } });
    em.em('setor:saindo', ({ setor }) => { for (const id of setor.ids) this.vivas.delete(sim.mundo.objetos.get(id)); });
    em.em('objeto:novo', ({ obj }) => { if (this.e(obj)) this.vivas.add(obj); }); em.em('objeto:saiu', ({ obj }) => this.vivas.delete(obj));
    sim.comandos.registrar('OlharMaquina', { validar: (s, { obj }) => (!existe(s, obj) || !this.e(obj) ? t('infra.motivo.nao_serve') : perto(s, obj) ? null : t('motivo.longe')), executar: (s, { obj }) => { s.eventos.emitir('aviso', { texto: this.estado(obj), tipo: 'neutro' }); } });
    sim.interacoes.registrar((s, alvo) => (alvo.tipo === 'objeto' && this.e(alvo.obj) ? [{ texto: t('infra.op.olhar_maquina'), comando: 'OlharMaquina', args: { obj: alvo.obj }, prioridade: 2 }] : null));
  }
  /** O primeiro serviço que dá para fazer com o que está dentro. */
  servico(o) { const l = o.itens; if (!l?.length) return null; for (const r of this.b.tipos[o.tipo].faz) { let n = 0; for (const i of l) if (i.tipo === r.de && this.presta(i)) n += i.qtd ?? 1; if (n >= r.usa - POUCO) return { r, n }; } return null; }
  presta(i) { return !(this.sim.dados.itens[i.tipo].validade_dias && this.sim.itens.T.frescor(i) < 0.12); }
  estado(o) {
    const D = this.sim.dados.itens, nome = (id) => t(D[id].nome).toLowerCase(), s = this.servico(o); if (o.quebrada) return t('motivo.quebrada'); if (this.E.queimado(o)) return t('infra.motivo.queimado');
    if (!s) return t('infra.maquina.vazia', { lista: this.b.tipos[o.tipo].faz.map((r) => `${nome(r.de)} → ${nome(r.para)}`).join(', ') }); const f = this.E.funcionando(o); if (!this.E.ligado(o)) return t('infra.maquina.desligada', { de: nome(s.r.de), para: nome(s.r.para) }); if (f <= 0.05) return t('infra.maquina.sem_forca');
    return t(f < 0.7 ? 'infra.maquina.fraca' : 'infra.maquina.andando', { de: nome(s.r.de), para: nome(s.r.para), min: Math.max(1, Math.ceil((Math.floor(s.n / s.r.usa + POUCO) * s.r.min - numero(o.fez, 0, 0, s.r.min)) / Math.max(0.1, f))) });
  }
  minuto() { for (const o of this.vivas) if (!o.quebrada && this.E.ligado(o)) this.#andar(o); }
  #andar(o) {
    const { sim } = this, f = this.E.funcionando(o); if (f <= 0.05) return; const s = this.servico(o); if (!s) return this.#parar(o, 'acabou'); const m = sim.mundo, T = this.b.tipos[o.tipo]; let fez = (o.quer === s.r.de ? numero(o.fez, 0, 0, s.r.min) : 0) + limitar(f, 0, 1);
    if (fez < s.r.min) { m.mudar(o, { fez, quer: s.r.de }); return; } fez = 0; let falta = s.r.usa, umid = 0, velho = 0; const l = [...o.itens];
    for (let n = l.length - 1; n >= 0 && falta > POUCO; n--) { const i = l[n]; if (i.tipo !== s.r.de || !this.presta(i)) continue; const q = Math.min(falta, i.qtd ?? 1); falta -= q; umid += (q / s.r.usa) * (i.umid || 0); if (sim.dados.itens[i.tipo].validade_dias) velho = Math.max(velho, 1 - sim.itens.T.frescor(i)); i.qtd = Math.round(((i.qtd ?? 1) - q) * 1e4) / 1e4; if (i.qtd <= POUCO) l.splice(n, 1); }
    const V = sim.dados.itens[s.r.para].validade_dias, novo = sim.itens.criar(s.r.para, { qtd: s.r.da, umid: Math.round(umid * 100) / 100 }); if (V && velho > 0.02) { novo.velho = Math.round(velho * 0.6 * V * 1440); novo.visto = Math.floor(sim.tempo.minutos); } sim.itens.guardarEm(novo, l); sim.itens.mexeu();
    const cond = Math.max(0, numero(o.cond, 1, 0, 1) - T.gasta); m.mudar(o, { itens: l, fez, quer: s.r.de, cond, guardado: true }); sim.eventos.emitir('maquina:fez', { obj: o, item: s.r.para, x: o.x + 0.5, z: o.z + 0.5, k: o.k });
    if (cond <= 0) { m.mudar(o, { queimado: true, ligado: false, cond: 0.45 }); if (this.#ouve(o)) aviso(sim, 'infra.maquina.queimou', { nome: this.E.nome(o) }, 'ruim'); return; } if (!this.servico(o)) this.#parar(o, 'acabou');
  }
  #parar(o, motivo) { this.sim.mundo.mudar(o, { ligado: false, fez: 0 }); if (this.#ouve(o)) frase(this.sim, `infra.maquina.${motivo}`, { nome: this.E.nome(o) }); }
  #ouve(o) { const j = this.sim.jogador; return Math.hypot(o.x - j.x, o.z - j.z) < this.b.ouve_m; }
  trabalhando(o) { return this.E.funcionando(o) > 0.05 && !!this.servico(o); }
  /** Barulho de motor enquanto trabalha: é o preço dela. */
  passo(dt) { if (!this.vivas.size || (this.som -= dt) > 0) return; this.som = this.b.som_cada_s; for (const o of this.vivas) if (!o.quebrada && this.trabalhando(o)) barulho(this.sim, 'motor', o, null, { alcance: this.b.tipos[o.tipo].alcance }); }
}
