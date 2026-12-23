// As doze roupas raras: uma de cada no mundo. Estão onde o dono delas estaria, num móvel que alguém ainda não abriu. Vestida, cada uma ajuda um pouco.
// sim.roupas_raras: achadas { id: { dia, onde } }, efeito(id) soma do que está no corpo. Chamado por saque.js ao preparar um móvel e por habilidades.js.
import { Sistema } from './sistema.js';
import { t, frases } from '../core/texto.js';
export class RoupasRaras extends Sistema {
  constructor(sim) { super(sim); this.b = sim.dados['balance/raras']; this.achadas = {}; this.tentou = {}; /** Minuto em que a última saiu: a sorte descansa uns dias. */ this.ultima = -1e9; this.veste = ''; this.soma = {}; }
  ligar() {
    const e = this.sim.eventos; e.em('jogador:nasceu', () => { this.veste = ''; }); // o mundo continua: o que já saiu do móvel não volta
    e.em('recipiente:abriu', ({ obj }) => { const i = obj?.itens?.find((q) => this.b.pecas[q.tipo] && !this.achadas[q.tipo]?.vista); if (i) this.#vista(i); }); e.em('item:pegou', (d) => { const i = d?.item; if (i && this.b.pecas[i.tipo] && !this.achadas[i.tipo]?.vista) this.#vista(i); });
  }
  /** Primeira vez que a pessoa põe o olho nela. */
  #vista(i) { const { sim } = this, a = (this.achadas[i.tipo] ??= { dia: sim.tempo.dia }); a.vista = true; const nome = t(sim.dados.itens[i.tipo].nome); sim.eventos.emitir('aviso', { texto: t('raras.achou', { nome }), tipo: 'bom' }); sim.eventos.emitir('frase', { texto: sim.sementes.para('raras').um(frases('raras.pensa')), tom: 'mundo' }); sim.eventos.emitir('raras:achou', { tipo: i.tipo, quantas: Object.values(this.achadas).filter((x) => x.vista).length }); sim.cronica.registrar(t('raras.cronica', { nome }), 0.4, { tipo: 'achado' }); }
  /** Cabe uma peça rara neste móvel? Devolve o item pronto ou null. tabela: nome do loot do móvel; L: lugar (predio, regiao); s: sorteio do móvel. */
  talvez(tabela, L, s) {
    const { b } = this, predio = L.predio?.tipo; if (!predio || !b.moveis.includes(tabela)) return null; const descansa = this.sim.tempo.minutos - this.ultima < b.folga_dias * 1440; let r = null;
    for (const [id, p] of Object.entries(b.pecas)) { if (this.achadas[id] || !p.predios.includes(predio) || (p.regioes.length && !p.regioes.includes(L.regiao))) continue; const n = this.tentou[id] || 0; this.tentou[id] = n + 1; if (r || descansa || !s.chance(Math.min(b.teto, b.chance + b.sobe * n) * p.peso)) continue; r = id; }
    if (!r) return null; this.ultima = this.sim.tempo.minutos; this.achadas[r] = { dia: this.sim.tempo.dia, onde: L.predio.id }; return this.sim.itens.criar(r, { cond: Math.round(s.entre(0.72, 0.95) * 100) / 100, sujo: Math.round(s.entre(0.05, 0.3) * 100) / 100, historia: `${t(`raras.historia.${r}`)} ${t('raras.unica')}` });
  }
  /** Soma dos efeitos do que está vestido. Peça em farrapos ajuda pela metade. */
  efeito(id) { const v = this.sim.jogador?.vestindo; if (!v) return 0; let c = ''; for (const s in v) if (v[s] && this.b.pecas[v[s].tipo]) c += `${v[s].tipo}${(v[s].cond ?? 1) < 0.3 ? '-' : '+'}`; if (c !== this.veste) { this.veste = c; this.soma = {}; for (const s in v) { const p = v[s] && this.b.pecas[v[s].tipo]; if (p) for (const k in p.efeitos) this.soma[k] = (this.soma[k] || 0) + p.efeitos[k] * ((v[s].cond ?? 1) < 0.3 && p.efeitos[k] ? 0.5 : 1); } } return this.soma[id] || 0; }
  salvar() { return { achadas: this.achadas, tentou: this.tentou, ultima: this.ultima }; }
  carregar(d) { this.achadas = {}; for (const [k, v] of Object.entries(d?.achadas || {})) if (this.b.pecas[k] && v && typeof v === 'object') this.achadas[k] = v; this.tentou = {}; for (const [k, v] of Object.entries(d?.tentou || {})) if (this.b.pecas[k] && Number.isFinite(v)) this.tentou[k] = v; this.ultima = Number.isFinite(d?.ultima) ? d.ultima : -1e9; }
}
