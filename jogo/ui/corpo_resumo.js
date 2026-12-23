// O corpo de relance: desenho a tinta, palavra e riscos de contagem (um a quatro). Forma, nome e quantidade: nunca só a cor.
import { t } from '../core/texto.js'; import { el, trocar } from './pecas.js';
const RISCO = {
  sangra: 'M10 2C6 8 4 10 4 13a6 6 0 0 0 12 0c0-3-2-5-6-11z M7 13c0 2 1 3 3 3', ferida: 'M3 14L14 3l3 3L6 17z M8 9l3 3 M10 7l3 3', sede: 'M5 3h10l-1.500 14h-7z M6 9c3-1.500 5 1.500 8 0', fome: 'M5 2v5a2 2 0 0 0 4 0V2 M7 2v16 M14 18V2c-3 1-3 7 0 9', sono: 'M15 13A7 7 0 1 1 8 3a6 6 0 0 0 7 10z', frio: 'M10 2v16 M3 6l14 8 M17 6L3 14', calor: 'M10 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M10 1v2 M10 17v2 M1 10h2 M17 10h2 M4 4l1 1 M15 15l1 1 M16 4l-1 1 M5 15l-1 1', carga: 'M4 8h12v10H4z M7 8V5a3 3 0 0 1 6 0v3 M4 12h12', panico: 'M2 10h4l2-6 3 12 2-6h5',
  casa_porta: 'M5 18V2h10v16 M2 18h16 M12 10v1.500', casa_luz: 'M10 2a5 5 0 0 0-3 9v3h6v-3a5 5 0 0 0-3-9z M8 17h4', casa_agua: 'M3 6h9a3 3 0 0 1 3 3v2 M3 4v4 M8 6V3 M6 3h4 M15 14v3',
};
export const desenhoDoCorpo = (id) => desenho(RISCO[id] ? id : 'ferida');
const desenho = (id) => { const n = el('span.cr-fig', { 'aria-hidden': 'true' }); n.innerHTML = `<svg viewBox="0 0 20 20"><path d="${RISCO[id]}"/></svg>`; return n; };
/** O que há para mostrar agora: [{ id, n (1..4), conta? }]. niveis: os do HUD; frases: o mapa de frases, de onde saem os ferimentos; lado: < 0 é frio. */
export function lerResumo(niveis, frases, lado) {
  const l = [], nv = (id) => niveis.find((x) => x.id === id)?.nivel || 0, f = [...frases.values()].filter((x) => x.chave.startsWith('f:')), sangra = f.filter((x) => x.nivel >= 4).length, aberta = f.length - sangra;
  if (sangra) l.push({ id: 'sangra', n: Math.min(4, sangra + 2) }); if (aberta) l.push({ id: 'ferida', n: Math.min(4, aberta) }); for (const id of ['sede', 'fome', 'sono']) if (nv(id)) l.push({ id, n: nv(id) }); if (nv('temperatura') >= 2) l.push({ id: lado < 0 ? 'frio' : 'calor', n: nv('temperatura') }); if (nv('carga') >= 2) l.push({ id: 'carga', n: nv('carga') }); if (nv('panico') >= 2) l.push({ id: 'panico', n: nv('panico') }); return l;
}
export class CorpoResumo {
  constructor() { this.no = el('ul.corpo-resumo', { hidden: true, 'aria-label': t('tela.corpo.titulo') }); this.cara = ''; }
  /** Devolve true se há algo escrito. */
  por(l) {
    const c = l.map((x) => x.id + x.n).join(); if (c !== this.cara) { this.cara = c; this.no.hidden = !l.length; trocar(this.no, l.map(({ id, n }) => { n = Math.min(4, n); return el('li', { class: n >= 3 ? 'grave' : '', 'aria-label': t('tela.corpo.leitura', { o: t(`tela.corpo.${id}`), n: t(`tela.corpo.nivel.${n}`) }) }, desenho(id), el('span.cr-nome', t(`tela.corpo.${id}`)), el('span.cr-riscos', { 'aria-hidden': 'true' }, Array.from({ length: n }, () => el('i')))); })); } return l.length > 0;
  }
}
