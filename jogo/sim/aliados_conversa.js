// As conversas da companhia: a oferta na rua, a pergunta difícil, a parte exigida, o perdão. Cada escolha fica em aliados.op.* e a fala em aliados.*.
import { limitar } from '../core/contas.js';
import { t } from '../core/texto.js';
import { variacao } from './historia_cena.js';

export class Papo {
  constructor(a) { this.a = a; this.sim = a.sim; }
  get n() { return this.sim.npcs; }
  get labia() { return this.sim.habilidades.nivel('conversa'); }
  diz(cv, chave, v) { cv.diz(variacao(chave, this.a.r, v)); }
  escolher(cv, l) { const at = cv.atual; if (!at) return; at.no = 'escolha'; at.escolhas = l; }
  op(id, faz, v, motivo = null) { return { id: `al_${id}`, texto: t(`aliados.op.${id}`, v), motivo, faz }; }

  // ---- quem oferece ajuda na rua ----------------------------------------------------------------------------------------------------------
  oferta(cv, s) {
    const n = this.n, i = n.comidaDoJogador(), cheio = n.comunidade.folga() <= 0 ? t('aliados.motivo.cheio') : null; this.diz(cv, `aliados.oferta.${s.oficio === 'guarda' ? 'guarda' : 'pede'}`, { nome: s.apelido });
    this.escolher(cv, [
      this.op('pagar_comida', (c) => { const x = n.comidaDoJogador(); if (!x) return this.diz(c, 'aliados.oferta.sem_comida'); n.receber(s, x, { conversa: true }); this.a.contratar(s, 'comida'); this.diz(c, 'aliados.oferta.fechado'); }, { item: i ? this.sim.itens.nome(i).toLowerCase() : t('aliados.comida') }, cheio || (i ? null : t('aliados.motivo.sem_comida'))),
      this.op('dividir', (c) => { this.a.contratar(s, 'parte'); this.diz(c, 'aliados.oferta.metade'); }, null, cheio),
      this.op('porque', (c) => { this.diz(c, `aliados.porque.${this.a.indole(s)}`); const l = this.#resto(s); this.escolher(c, l); }),
      this.op('sozinho', (c) => { this.diz(c, 'aliados.oferta.nega'); n.vida.lembrar(s, 'recusou', { peso: 0.4 }); c.fechar(); n.encontros.acabar('negado'); }) ]);
  }
  /** Depois de perguntar por que ele quer ajudar: as mesmas saídas, sem repetir a pergunta. */
  #resto(s) { const n = this.n, i = n.comidaDoJogador(), cheio = n.comunidade.folga() <= 0 ? t('aliados.motivo.cheio') : null; return [this.op('pagar_comida', (c) => { const x = n.comidaDoJogador(); if (!x) return this.diz(c, 'aliados.oferta.sem_comida'); n.receber(s, x, { conversa: true }); this.a.contratar(s, 'comida'); this.diz(c, 'aliados.oferta.fechado'); }, { item: i ? this.sim.itens.nome(i).toLowerCase() : t('aliados.comida') }, cheio || (i ? null : t('aliados.motivo.sem_comida'))), this.op('dividir', (c) => { this.a.contratar(s, 'parte'); this.diz(c, 'aliados.oferta.metade'); }, null, cheio), this.op('sozinho', (c) => { this.diz(c, 'aliados.oferta.nega'); c.fechar(); n.encontros.acabar('negado'); })]; }

  // ---- a pergunta difícil ------------------------------------------------------------------------------------------------------------------------
  suspeita(cv, s) {
    const T = s.trama; if (!T?.feitos.length) return; this.diz(cv, 'aliados.papo.abre'); const l = T.feitos.slice(-4).map((f) => ({ id: `al_s_${f.id}`, texto: t(`aliados.acusa.${f.id}`), motivo: null, faz: (c) => this.confrontar(c, s, f.id) }));
    if (!((T.vigiado || 0) > this.a.agora)) l.push(this.op('vigiar', (c) => { T.vigiado = Math.round(this.a.agora + this.a.B.trama.vigia_dias * 1440); s.op.conf = Math.max(0, s.op.conf - 0.02); this.diz(c, 'aliados.papo.vigiar'); })); l.push(this.op('mandar', (c) => { this.diz(c, 'aliados.papo.mandado'); this.a.devolver(s); c.fechar(); this.n.comunidade.dispensar(s); }), this.op('deixa', (c) => this.diz(c, 'aliados.papo.deixa'))); this.escolher(cv, l);
  }
  confrontar(cv, s, sinal) {
    const C = this.a.B.confronto, T = s.trama, i = this.a.indole(s); if (!T) return; this.sim.habilidades.usar('conversa', 1.5, 0.6); if (i === 'firme') { this.diz(cv, `aliados.inocente.${['pergunta', 'mochila', 'some'].includes(sinal) ? sinal : 'geral'}`); s.op.conf = Math.max(0, s.op.conf - C.ofende); s.trama = null; return; }
    const prova = T.pego || T.feitos.some((f) => f.id === 'teste' || f.id === 'conhecido' || f.id === 'pego'), chance = C.base + T.feitos.length * C.por_sinal + this.labia * C.por_conversa + (prova ? C.prova : 0) + s.op.medo * C.medo - (T.negou || 0) * 0.1; if (!this.a.r.chance(limitar(chance, 0.05, 0.95))) { T.negou = (T.negou || 0) + 1; T.hora = Math.min(T.hora, this.a.agora + C.apressa_h * 60); s.estresse = limitar(s.estresse + 0.12, 0, 1); s.op.conf = Math.max(0, s.op.conf - 0.03); this.diz(cv, 'aliados.nega'); return; }
    this.confessa(cv, s, `aliados.confessa.${s.motivo || 'fome'}`);
  }
  confessa(cv, s, fala) { this.diz(cv, fala); this.escolher(cv, [this.#ajuda(s), this.op('perdoar', (c) => this.perdoar(c, s, false)), this.op('mandar', (c) => { this.diz(c, 'aliados.papo.mandado'); this.a.devolver(s); c.fechar(); if (s.segue || s.morador) this.n.comunidade.dispensar(s); else this.#some(s); })].filter(Boolean)); }
  /** Resolver o motivo pesa mais do que perdoar de boca: comida para quem tem fome, um pagamento para quem deve. */
  #ajuda(s) { const n = this.n, E = this.sim.escambo, i = s.motivo === 'fome' ? n.comidaDoJogador() : n.assalto.valiosos().find((q) => E.valor(q) > 3) || null; if (s.motivo === 'medo') return this.op('proteger', (c) => this.perdoar(c, s, true)); return this.op(s.motivo === 'divida' ? 'quitar' : 'dar_de_comer', (c) => { if (!i) return; const u = i.qtd > 1 ? this.sim.itens.separar(i, 1) : (this.sim.itens.tirar(i), i); s.bolsos.itens.push(u); n.vida.lembrar(s, 'ajudou'); this.perdoar(c, s, true); }, { item: i ? this.sim.itens.nome(i).toLowerCase() : '' }, i ? null : t('aliados.motivo.sem_o_que_dar')); }
  /** Ninguém fica sabendo se pegou: a resposta é parecida, e o jeito de olhar é a única pista. */
  perdoar(cv, s, ajudou) {
    const P = this.a.B.perdao, i = this.a.indole(s), n = this.n, chance = P.vira[i] + (ajudou ? P.ajuda : 0) + this.labia * P.por_conversa + Math.max(0, s.op.afeto) * 0.2 - (s.perdoado || 0) * P.repete, virou = this.a.r.chance(limitar(chance, 0.03, 0.97)); s.perdoado = (s.perdoado || 0) + 1; s.trama = null; s.teste = null; s.inimigo = null; n.vida.lembrar(s, 'poupou'); this.sim.mente.aliviar({ culpa: 0.05, tristeza: 0.04 });
    if (virou) { s.indole = 'firme'; s.motivo = null; s.tracos.lealdade = Math.max(0.78, s.tracos.lealdade); s.tracos.honestidade = Math.max(0.62, s.tracos.honestidade); s.op.conf = Math.max(P.conf, s.op.conf); } else if (s.segue || s.morador) this.a.trama.comecar(s, 2); this.sim.cronica.registrar(t('aliados.cronica.perdoei', { nome: s.apelido }), 0.4, { tipo: 'gente', ser: s.id });
    if (s.traiu) { const l = s.roubou && !s.roubou.resolvido ? s.roubou.itens.filter((x) => s.bolsos.itens.includes(x)) : []; for (const x of l) { s.bolsos.itens.splice(s.bolsos.itens.indexOf(x), 1); this.sim.itens.dar(x); } if (s.roubou) s.roubou.resolvido = true; s.traiu = null; this.a.trama.sumidos = this.a.trama.sumidos.filter((v) => v.ser !== s.id); } this.diz(cv, virou ? 'aliados.perdoado.firme' : 'aliados.perdoado.torto');
  }
  /** Reencontro com quem traiu. */
  traidor(cv, s) { this.confessa(cv, s, `aliados.traidor.${s.motivo || 'fome'}`); }
  #some(s) { s.papel = { tipo: 'passagem', x: Math.round(s.x + 70), z: Math.round(s.z), casa: true }; if (s.ia) s.ia.meta = null; }
  /** "Metade é minha, e não é pedido." */
  exigir(cv, s) {
    const n = this.n, sim = this.sim, leva = (q) => { const l = n.assalto.valiosos().slice(0, q); for (const x of l) { sim.itens.tirar(x); s.bolsos.itens.push(x); } return l.map((x) => sim.itens.nome(x).toLowerCase()).slice(0, 4).join(', '); }; this.diz(cv, 'aliados.exige.abre');
    this.escolher(cv, [
      this.op('exige_dar', (c) => { const l = leva(Math.max(1, Math.ceil(n.assalto.valiosos().length * this.a.B.trama.exige * 0.5))); this.a.avisar('sociedade.aviso.levaram', { itens: l }, 'ruim'); s.trama = null; this.a.trama.comecar(s, 1); this.diz(c, 'aliados.exige.dado'); }),
      this.op('exige_acerto', (c) => { if (this.a.r.chance(0.35 + this.labia * 0.05 + s.op.conf * 0.3)) { sim.escambo.dever(s, 4, 4); s.trama.hora = this.a.agora + 3 * 1440; s.trama.exigiu = false; this.diz(c, 'aliados.exige.acerto'); } else { this.diz(c, 'aliados.exige.sai'); this.#rompe(c, s, leva); } }),
      this.op('exige_nao', (c) => { this.diz(c, 'aliados.exige.sai'); this.#rompe(c, s, leva); }) ]);
  }
  /** Vai embora levando o que já estava com ele, e com raiva suficiente para lembrar o caminho. */
  #rompe(cv, s, leva) { cv.fechar(); const meus = s.bolsos.itens.filter((i) => i.meu), peguei = !this.n.armaDe(this.sim.jogador) && s.tracos.coragem > 0.5 ? leva(1) : ''; if (peguei) this.a.avisar('sociedade.aviso.levaram', { itens: peguei }, 'ruim'); s.traiu = this.a.agora; if (meus.length) s.roubou = { itens: meus, em: this.a.agora, resolvido: false }; this.a.trama.sumidos.push({ ser: s.id, volta: Math.round(this.a.agora + this.a.r.entre(...this.a.B.trama.volta_dias) * 1440) }); s.trama = null; s.combinado = null; this.n.comunidade.desligar(s); this.n.comunidade.irEmbora(s); this.sim.cronica.registrar(t('aliados.cronica.rompeu', { nome: s.apelido }), 0.5, { tipo: 'gente', ser: s.id }); }
}
