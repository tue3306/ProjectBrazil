// Três vontades por dia, tiradas da situação. Ninguém cobra: o dia vira e outras aparecem. Quem cumpre as três lembra de um lugar que valia a pena revistar.
import { Sistema } from './sistema.js';
import { t, frases } from '../core/texto.js';
const DIA = 1440; const num = (v) => (Number.isFinite(v) ? v : 0);
/** serve(sim): faz sentido hoje? de: quanto precisa. */
const POOL = {
  revistar: { serve: () => true }, lugares: { serve: () => true }, calado: { serve: (s) => s.tempo.dia > 1 }, longe: { serve: (s) => !!s.mapa.seguros()[0] }, agua: { serve: () => true }, cozinhar: { serve: () => true },
  reforco: { serve: () => true }, conversa: { serve: (s) => s.npcs.lista.some((n) => n.vivo && Math.hypot(n.x - s.jogador.x, n.z - s.jogador.z) < 160) }, ler: { serve: () => true }, enterrar: { serve: (s) => s.tempo.dia > 2 && s.sementes.para('tarefas').chance(0.5) }, fabricar: { serve: () => true },
  inteiro: { serve: (s) => s.tempo.dia > 1, noFim: true }, combustivel: { serve: (s) => s.tempo.dia > 1 && s.veiculos.lista.length > 0 }, radio: { serve: (s) => s.tempo.dia < 60 },
};
export class Tarefas extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/inicio'].tarefas; this.hoje = null; this.usadas = []; }
  get vale() { return (this.sim.opcoes.modo ?? 'vida') === 'vida' && this.sim.jogador.vivo; }
  ligar() {
    const e = this.sim.eventos, eu = (s) => !s || s === this.sim.jogador;
    e.em('jogador:nasceu', () => { if (this.sim.carregando) return; this.hoje = null; this.usadas = []; this.em = this.sim.tempo.minutos + this.b.primeira_min; });
    e.em('recipiente:abriu', ({ obj }) => { const h = this.hoje; if (!h || !obj?.id || h.vistos.includes(obj.id)) return; if (h.vistos.length < 60) h.vistos.push(obj.id); this.mais('revistar'); }); e.em('item:encheu', () => this.mais('agua')); e.em('cozinhou', () => this.mais('cozinhar')); e.em('leu', () => this.mais('ler')); e.em('radio', (r) => r?.rua || this.mais('radio')); e.em('dialogo', () => this.mais('conversa')); e.em('fabricou', () => this.mais('fabricar')); e.em('obra:pronta', () => this.mais('reforco')); e.em('corpo:enterrado', () => this.mais('enterrar'));
    e.em('comando:feito', ({ nome }) => { if (nome === 'Reforcar' || nome === 'Pregar' || nome === 'EscorarPorta') this.mais('reforco'); if (nome === 'Sifonar' || nome === 'AbastecerVeiculo' || nome === 'EncherNoTambor') this.mais('combustivel'); });
    e.em('morte', ({ ser, causa, por }) => { if (ser?.serenado && eu(por) && por && causa !== 'tiro' && causa !== 'explosao') this.mais('calado'); }); e.em('golpe', (g) => { if (g.em === this.sim.jogador && g.dano > 0 && this.hoje) this.hoje.ferido = true; });
  }
  /** Soma n na tarefa, se ela for de hoje e ainda não acabou. */
  mais(id, n = 1) { const q = this.hoje?.l.find((x) => x.id === id); if (!q || q.feita) return; q.n = Math.min(q.de, q.n + n); if (q.n >= q.de) this.#feita(q); }
  #feita(q) {
    q.feita = true; const { sim } = this, feitas = this.hoje.l.filter((x) => x.feita).length; sim.eventos.emitir('tarefa:feita', { id: q.id, feitas }); sim.eventos.emitir('aviso', { texto: t('tarefa.feita', { nome: this.nome(q) }), tipo: 'bom' }); const A = this.b.alivio; sim.mente.aliviar?.({ tedio: A, tristeza: A * 0.6, medo: A * 0.4 });
    if (feitas === this.hoje.l.length && !this.hoje.premio) { this.hoje.premio = true; this.#premio(); }
  }
  nome(q) { return t(`tarefa.${q.id}`, { n: q.de }); }
  minuto(m) {
    if (!this.vale) return; const { sim } = this, h = this.hoje, dia = sim.tempo.dia; if (!h) { if (m >= num(this.em)) this.#sortear(dia); return; } if (h.dia !== dia && sim.tempo.hora >= this.b.hora) { this.#virar(h); this.#sortear(dia); return; } if (m % 3) return;
    const j = sim.jogador, l = h.l.find((x) => x.id === 'longe' && !x.feita); if (l) { const c = sim.mapa.seguros()[0]; if (c) { const d = Math.hypot(c.x - j.x, c.z - j.z); if (d > l.de) l.foi = true; if (!l.foi) l.n = Math.max(l.n, Math.min(l.de - 1, Math.round(d))); else if (d < 30) { l.n = l.de; this.#feita(l); } } }
    const g = h.l.find((x) => x.id === 'lugares' && !x.feita); if (g) { const n = sim.mapa.lugares().filter((x) => x.visitado).length - h.lugares; if (n > g.n) { g.n = Math.min(g.de, n); if (g.n >= g.de) this.#feita(g); } }
  }
  /** O dia acabou: passar inteiro só se sabe no fim. */
  #virar(h) { const q = h.l.find((x) => x.id === 'inteiro' && !x.feita); if (q && !h.ferido) { q.n = q.de; this.#feita(q); } }
  #sortear(dia) {
    const { sim } = this, s = sim.sementes.para('tarefas'), pode = Object.keys(POOL).filter((id) => this.b.quanto[id] && !this.usadas.includes(id) && POOL[id].serve(sim)), l = []; while (l.length < 3 && pode.length) { const id = pode.splice(Math.floor(s.n() * pode.length), 1)[0], [a, b] = this.b.quanto[id]; l.push({ id, n: 0, de: a === b ? a : s.inteiro(a, b) }); }
    this.hoje = { dia, l, vistos: [], ferido: false, premio: false, lugares: sim.mapa.lugares().filter((x) => x.visitado).length }; this.usadas = [...this.usadas, ...l.map((x) => x.id)].slice(-6); sim.eventos.emitir('tarefas', { dia });
  }
  /** Lembrança que vira lugar no mapa, com uma sacola de verdade lá dentro. */
  #premio() {
    const { sim } = this, s = sim.sementes.para('tarefas'), j = sim.jogador, b = this.b.premio; let alvo = null; for (const q of sim.mundo.setores.values()) for (const p of q.predios) { const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2, d = Math.hypot(x - j.x, z - j.z), f = sim.mapa.fichas.get(p.id); if (d < b.de_m || d > b.ate_m || f?.via === 'esteve' || !this.#vaga(p)) continue; const nota = s.n(); if (!alvo || nota > alvo.nota) alvo = { p, nota }; }
    const temas = Object.entries(b.temas), [tema, itens] = temas[Math.floor(s.n() * temas.length)]; const I = sim.itens, bolsa = I.criar(this.b.premio.bolsa, { historia: t('tarefa.premio.sacola') }); for (const [tipo, n] of itens) { const d = sim.dados.itens[tipo], junta = !d.veste && !d.recipiente_l && !d.liquido_l; for (let i = 0; i < (junta ? 1 : n); i++) bolsa.itens.push(I.criar(tipo, { qtd: junta ? n : 1 })); }
    if (!alvo) { I.largar(bolsa, j.x, j.z, j.k); sim.eventos.emitir('frase', { texto: t('tarefa.premio.aqui'), tom: 'mundo' }); return; } const v = this.#vaga(alvo.p); I.largar(bolsa, v.x + 0.5, v.z + 0.5, 0); sim.mapa.conhecer({ id: alvo.p.id, tipo: alvo.p.tipo, x: Math.round(v.x), z: Math.round(v.z), via: 'pista' });
    const frase = s.um(frases('tarefa.premio.lembrei')).replace('{tema}', t(`tarefa.tema.${tema}`)); sim.mapa.anotar({ texto: frase, x: v.x, z: v.z, k: 0, tipo: 'pista', marca: `tarefa_${this.hoje.dia}` }); sim.eventos.emitir('frase', { texto: frase, tom: 'mundo' }); sim.eventos.emitir('aviso', { texto: t('tarefa.premio.mapa'), tipo: 'bom' });
  }
  /** Um canto livre e coberto no térreo do prédio. */
  #vaga(p) { const m = this.sim.mundo; for (let z = p.z0 + 1; z < p.z1 - 1; z++) for (let x = p.x0 + 1; x < p.x1 - 1; x++) if (!m.solido(x, z, 0) && m.predio(x, z, 0)?.id === p.id && !m.objetosEm(x, z, 0).length) return { x, z }; return null; }
  /** Para o caderno, na mesma forma dos objetivos. */
  quadro() { const h = this.hoje; if (!h || !this.vale) return []; return [{ id: 'hoje', titulo: t('tarefa.titulo'), texto: t(h.premio ? 'tarefa.texto_feito' : 'tarefa.texto'), feito: h.l.every((x) => x.feita), opcional: true, etapas: h.l.map((q) => ({ texto: q.de > 1 && !q.feita ? t('tarefa.conta', { nome: this.nome(q), n: q.n, de: q.de }) : this.nome(q), feita: !!q.feita })) }]; }
  salvar() { return { hoje: this.hoje, usadas: this.usadas, em: this.em }; }
  carregar(d) { const h = d?.hoje; this.hoje = h && Array.isArray(h.l) ? { ...h, l: h.l.filter((x) => POOL[x?.id]), vistos: Array.isArray(h.vistos) ? h.vistos : [] } : null; this.usadas = Array.isArray(d?.usadas) ? d.usadas : []; this.em = num(d?.em); }
}
