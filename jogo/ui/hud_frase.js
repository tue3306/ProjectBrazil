// Uma frase por vez. Corpo, aviso, rádio, dica, próximo passo e pensamento disputam o mesmo papel; ganha o que mais importa.
import { t } from '../core/texto.js'; import { el, trocar, marcar, escrever } from './pecas.js'; import { desenhoDoCorpo } from './corpo_resumo.js';
/** Peso de cada tipo. Acima de 80 passa na frente do corpo; perigo e ferida nova passam na frente de tudo. */
const PESO = { ferida: 100, perigo: 95, ruim: 90, bom: 86, caderno: 86, achado: 86, neutro: 85, corpo: 80, casa: 72, radio: 66, primeiro: 62, dica: 56, passo: 50, ideia: 40 };
export class Frase {
  constructor() { this.fila = []; this.agora = null; this.fig = el('span.fr-fig', { 'aria-hidden': 'true' }); this.rotulo = el('b.fr-rotulo'); this.texto = el('span.fr-texto'); this.como = el('span.fr-como'); this.casa = el('span.fr-casa'); this.botao = el('button.fr-botao', { type: 'button', onclick: () => this.agora?.aoFechar?.() }); this.no = el('div.hud-frase', { hidden: true, role: 'status', 'aria-live': 'polite' }, this.fig, el('span.fr-textos', this.rotulo, this.texto, this.como, this.casa), this.botao); }
  zerar() { this.fila = []; this.agora = null; this.no.hidden = true; this.cara = ''; }
  /** d: { tipo, texto, chave?, dura (s), espera? (s que aguenta na fila), rotulo?, como?, fig?, botao?, aoFechar?, casa? }. Com a mesma chave, só atualiza. */
  por(d, agora) { d.chave ||= `${d.tipo}:${d.texto}`; const v = this.fila.find((x) => x.chave === d.chave); if (v) { Object.assign(v, d); return v; } d.peso = PESO[d.tipo] ?? 45; d.nasceu = agora; d.visto = 0; this.fila.push(d); if (this.fila.length > 14) this.fila = this.fila.filter((x) => x === this.agora || x.fixo || x.peso >= 80 || agora - x.nasceu < 6); return d; }
  tirar(chave) { this.fila = this.fila.filter((x) => x.chave !== chave); }
  tem(chave) { return this.fila.some((x) => x.chave === chave); }
  /** minimo: peso que a situação deixa passar (Infinity: nada). Devolve o que está à vista, ou null. */
  quadro(dt, agora, minimo = 0) {
    this.fila = this.fila.filter((x) => x.fixo || (x.visto < x.dura && (x === this.agora || agora - x.nasceu < (x.espera ?? 20)))); let m = null; for (const x of this.fila) if (x.peso >= minimo && (!m || x.peso > m.peso || (x.peso === m.peso && x.nasceu < m.nasceu))) m = x;
    /* quem começou a ser lido fica pelo menos dois segundos, a não ser que chegue coisa bem mais grave */
    const a = this.agora; if (a && m && m !== a && this.fila.includes(a) && a.peso >= minimo && a.visto < 2 && m.peso - a.peso < 25) m = a; this.agora = m; if (m) m.visto += dt; this.#pintar(m); return m;
  }
  #pintar(m) {
    if (this.no.hidden !== !m) this.no.hidden = !m; if (!m) { this.cara = ''; return; } const cara = `${m.tipo}|${m.rotulo || ''}|${m.texto}|${m.como || ''}|${m.botao || ''}|${m.fig || ''}|${m.casa ? JSON.stringify(m.casa) : ''}`; if (cara === this.cara) return; const outra = this.chaveAtual !== m.chave; this.cara = cara; this.chaveAtual = m.chave; this.no.className = `hud-frase fr-${m.tipo}${m.grave ? ' fr-grave' : ''}`; if (outra) { void this.no.offsetWidth; this.no.classList.add('fr-entra'); }
    escrever(this.rotulo, m.rotulo || ''); escrever(this.texto, m.texto || ''); escrever(this.como, m.como || ''); escrever(this.botao, m.botao || ''); this.botao.hidden = !m.botao; trocar(this.fig, m.fig ? desenhoDoCorpo(m.fig) : null); this.fig.hidden = !m.fig; trocar(this.casa, m.casa ? m.casa.map((c) => el('span.casa-item', { class: c.bom ? 'bom' : 'ruim' }, desenhoDoCorpo(`casa_${c.id}`), el('span', t(`tela.casa.${c.id}.${c.estado}`)))) : null); this.casa.hidden = !m.casa; marcar(this.no, 'com-botao', !!m.botao);
  }
}
