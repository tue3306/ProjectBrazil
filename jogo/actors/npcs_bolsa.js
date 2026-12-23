// O que o companheiro carrega, na mão do jogador: pedir de volta, mandar vestir e mandar empunhar.
// Comandos daqui: PedirItem { ser, item }, MandarUsar { ser, item }. Vale para quem segue ou mora com o jogador.
import { t } from '../core/texto.js';

export class Bolsa {
  constructor(npcs) { this.n = npcs; this.sim = npcs.sim; }
  get C() { return this.n.B.bolsa; }
  def(i) { return this.sim.dados.itens[i.tipo]; }
  /** Tudo o que se vê com a pessoa: [{ item, onde: 'bolso'|'mao'|'corpo', slot?, usa: 'vestir'|'empunhar'|null }] */
  lista(s) {
    const l = []; for (const m of ['dir', 'esq']) if (s.maos?.[m]) l.push({ item: s.maos[m], onde: 'mao', mao: m, usa: null }); for (const [slot, i] of Object.entries(s.vestindo || {})) if (i?.tipo && this.def(i)) l.push({ item: i, onde: 'corpo', slot, usa: null });
    for (const i of s.bolsos?.itens || []) { const d = this.def(i); if (d) l.push({ item: i, onde: 'bolso', usa: d.veste && !i.itens?.length ? 'vestir' : this.sim.itens.tem(i, 'arma') || this.sim.itens.tem(i, 'luz') ? 'empunhar' : null }); } return l;
  }
  #acha(s, item) { return item && s ? this.lista(s).find((x) => x.item === item || x.item.id === item.id) || null : null; }
  #base(s) { return this.n.conversar.motivo(s) || (!(s.segue || s.morador) ? t('sociedade.motivo.nao_segue') : null); }
  /** Por que ela não entrega isto; null = entrega. O que o jogador deu volta fácil; o que é dela, depende da confiança e da falta que faz. */
  nega(s, q) {
    const i = q.item, C = this.C; if (q.onde === 'corpo') { if (['tronco', 'pernas'].includes(q.slot)) return 'corpo'; if (!i.meu && s.op.conf < C.roupa_conf) return 'minha'; } if (this.n.vida.comestivel(i) && s.nec.fome > C.fome) return 'fome'; if (i.liquido?.tipo === 'agua' && s.nec.sede > C.fome) return 'sede';
    if (this.sim.itens.tem(i, 'curativo') && this.n.feridaAberta(s)) return 'ferida'; if (this.sim.itens.tem(i, 'arma') && s.op.conf < C.arma_conf && (i.meu || q.onde === 'mao')) return 'arma'; if (s.toca && i.tipo === 'violao') return 'minha'; return i.meu || s.op.conf >= C.dela_conf ? null : 'minha';
  }
  #tirar(s, q) { const i = q.item; if (q.onde === 'mao') s.maos[q.mao] = null; else if (q.onde === 'corpo') { delete s.vestindo[q.slot]; if (s.aparencia.roupas) delete s.aparencia.roupas[q.slot]; } else { const k = s.bolsos.itens.indexOf(i); if (k >= 0) s.bolsos.itens.splice(k, 1); } delete i.empunhado; return i; }
  #fala(s, sub, v) { const x = t(`sociedade.bolsa.${sub}.${this.n.sorteio.inteiro(0, 1)}`, v); if (this.n.conversar.com(s)) this.n.conversar.diz(x); else this.n.fala.dizer(s, x); return x; }

  ligar() {
    const { sim } = this, c = sim.comandos, nome = (i) => sim.itens.nome(i).toLowerCase();
    c.registrar('PedirItem', { validar: (_, { ser, item }) => this.#base(ser) || (this.#acha(ser, item) ? null : t('sociedade.motivo.sem_item_dela')), executar: (_, { ser, item }) => {
      const q = this.#acha(ser, item), por = this.nega(ser, q); if (por) { const fala = this.#fala(ser, `nega_${por}`, { item: nome(q.item) }); if (por === 'minha') this.n.vida.lembrar(ser, 'pediu_demais'); return { ok: false, motivo: fala }; }
      const i = this.#tirar(ser, q), dela = !i.meu; delete i.meu; if (dela && ser.op.conf < this.C.dela_sem_custo) this.n.vida.lembrar(ser, 'pediu_demais', { peso: 0.6 }); this.#fala(ser, 'entrega', { item: nome(i) }); sim.jogador.fazer('mexer', 0.5); if (ser.pose.acao === 'parado') ser.pose = { acao: 'mexer', t: 0, dur: 0.6 }; const coube = sim.itens.dar(i); sim.eventos.emitir('bolsa:pediu', { ser, item: i }); return { coube };
    } });
    /* "carrega isto": muda de costas, continua seu */
    const cabe = (s, i) => { const l = this.lista(s).filter((q) => q.onde === 'bolso').map((q) => q.item); const v = l.reduce((a, q) => a + sim.itens.volume(q), sim.itens.volume(i)), kg = l.reduce((a, q) => a + sim.itens.kg(q), sim.itens.kg(i)); return v <= (s.bolsos.vol || 14) && kg <= sim.dados['balance/aliados'].tarefas.carga_kg; };
    c.registrar('MandarCarregar', { validar: (_, { ser, item }) => this.#base(ser) || (!item || item.itens?.length || !sim.itens.todosDoJogador().includes(item) || Object.values(sim.jogador.vestindo || {}).includes(item) ? t('sociedade.motivo.sem_item') : cabe(ser, item) ? null : t('aliados.motivo.nao_cabe')), executar: (_, { ser, item }) => { sim.itens.tirar(item); item.meu = true; ser.bolsos.itens.push(item); ser.pose = { acao: 'mexer', t: 0, dur: 0.8 }; sim.jogador.fazer('mexer', 0.5); this.n.fala.dizer(ser, t(`aliados.carrega.${this.n.sorteio.inteiro(0, 2)}`, { item: nome(item) })); return { ser }; } });
    sim.interacoes.registrar((_, a) => { if (a.tipo !== 'item' || !a.item || a.item.itens?.length) return null; const j = sim.jogador; let ser = null, d0 = 3; for (const s of this.n.lista) { const d = Math.hypot(s.x - j.x, s.z - j.z); if (s.vivo && (s.segue || s.morador) && !s.dormindo && s.k === j.k && d < d0) { d0 = d; ser = s; } } return ser && sim.itens.todosDoJogador().includes(a.item) ? [{ texto: t('aliados.acao.carrega', { nome: ser.apelido }), comando: 'MandarCarregar', args: { ser, item: a.item }, prioridade: 0 }] : null; });
    c.registrar('MandarUsar', { validar: (_, { ser, item }) => this.#base(ser) || (this.#acha(ser, item)?.usa ? null : t('sociedade.motivo.sem_item_dela')), executar: (_, { ser, item }) => {
      const q = this.#acha(ser, item), i = this.#tirar(ser, q); if (q.usa === 'vestir') { const slot = this.def(i).veste, antes = ser.vestindo[slot]; if (antes) ser.bolsos.itens.push(antes); ser.vestindo[slot] = i; (ser.aparencia.roupas ??= {})[slot] = { tipo: i.tipo, cor: i.cor || this.def(i).cores?.[0] || '#4a4a48' }; } else { const m = sim.itens.tem(i, 'luz') && !sim.itens.tem(i, 'arma') ? 'esq' : 'dir', antes = ser.maos[m]; if (antes) ser.bolsos.itens.push(antes); ser.maos[m] = i; }
      ser.pose = { acao: 'mexer', t: 0, dur: 1.2 }; this.#fala(ser, q.usa, { item: nome(i) }); sim.som.emitir({ tipo: 'tranca', x: ser.x, z: ser.z, k: ser.k, fonte: ser, alcance: 2 }); return { usa: q.usa };
    } });
  }
}
