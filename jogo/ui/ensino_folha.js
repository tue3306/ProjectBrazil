// O desenho do cartão: título, uma linha por jeito (foto, nome, onde achar, barulho, tempo, tecla) e o outro caminho. Serve à tela do jogo e ao caderno.
import { t } from '../core/texto.js';
import { el, miniaturaDe } from './pecas.js';
if (typeof document !== 'undefined' && !document.querySelector('link[data-ensino]')) document.head.append(el('link', { rel: 'stylesheet', href: '/ui/ensino.css', dataset: { ensino: '1' } }));

const svg = (d, classe = '') => { const n = el('span.ens-svg', { 'aria-hidden': 'true', class: classe }); n.innerHTML = `<svg viewBox="0 0 32 32">${d}</svg>`; return n; };
/** Traço de caneta para o que não tem foto de item: corpo, carro, água, casa, gente. */
const TRACO = {
  ombro: '<circle cx="12" cy="7" r="3.4"/><path d="M7 27l3-8 1-7 7 2 5 5M11 19l6 3 1 6M27 4v25"/>', pe: '<circle cx="9" cy="6" r="3.2"/><path d="M9 10l2 9 9-3M11 19l-3 9M9 12l6 2M26 4v25"/>', dentro: '<path d="M7 4h15v24H7zM18 16h.1M27 12l-5 4 5 4"/>', carro: '<path d="M4 20v-4l4-1 4-6h9l4 6 3 1v4zM9 20a2.6 2.6 0 1 0 .1 0M22 20a2.6 2.6 0 1 0 .1 0"/>',
  olho: '<path d="M3 16c4-6 8-9 13-9s9 3 13 9c-4 6-8 9-13 9S7 22 3 16z"/><circle cx="16" cy="16" r="4"/>', correr: '<circle cx="20" cy="6" r="3"/><path d="M19 10l-6 7 5 4-2 8M13 17l-7 1M18 12l7 5"/>', barulho: '<path d="M5 12h5l7-6v20l-7-6H5zM21 11c2 3 2 7 0 10M25 8c4 5 4 11 0 16"/>', agua: '<path d="M16 4c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z"/>', casa: '<path d="M4 15L16 5l12 10M8 13v14h16V13M14 27v-8h5v8"/>', gente: '<circle cx="11" cy="10" r="4"/><circle cx="22" cy="11" r="3.4"/><path d="M4 26c0-6 3-9 7-9s7 3 7 9M20 17c5 0 8 3 8 8"/>', mao: '<path d="M10 28l-4-9 3-1 3 4V7h3v9-11h3v11-9h3v10-6h3v10c0 5-2 8-5 8z"/>', mapa: '<path d="M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3zM12 5v19M20 8v19"/>', caixa: '<path d="M5 11h22v17H5zM5 11l4-6h14l4 6M16 11v6"/>', bolsa: '<path d="M8 12h16v16H8zM12 12V8a4 4 0 0 1 8 0v4M8 19h16"/>', radio: '<path d="M5 12h22v15H5zM8 12L22 4"/><circle cx="12" cy="19" r="4"/><path d="M20 17h4M20 22h4"/>', roupa: '<path d="M11 5l-8 5 3 6 3-2v14h14V14l3 2 3-6-8-5c-2 3-8 3-10 0z"/>', janela: '<path d="M6 5h20v22H6zM16 5v22M6 16h20"/>', ferramenta: '<path d="M6 27l12-12M17 6a7 7 0 0 0 9 9L15 8z"/>', arma: '<path d="M7 26L24 5l3 2-15 21zM6 22l7 6"/>',
};
const DE = { dentro: 'dentro', ombro: 'ombro', pe: 'pe', longe: 'correr', acorda: 'barulho', outra: 'janela', vidro: 'janela', cabine: 'carro', tranco: 'carro', carro: 'carro', posto: 'carro', sem_luz: 'mao', caixa: 'agua', filtro: 'agua', rio: 'agua', registro: 'mao', geral: 'casa', janela: 'janela', apertar: 'mao', rasgar: 'roupa', largar: 'bolsa', guardar: 'caixa', mao: 'arma', destravar: 'mao', puxar: 'mao', bater: 'arma', olhar: 'olho', gps: 'mapa', casa: 'casa', radio: 'radio', abrir: 'mapa', marcar: 'mapa', seguir: 'correr', ouvir: 'gente', sinais: 'olho', teste: 'mao', chamar: 'gente', grossa: 'roupa', seca: 'roupa', capuz: 'roupa', bancada: 'ferramenta', limpar: 'mao' };
/** Alto-falante com três ondas: acesas conforme o barulho. */
const som = (n) => { const no = svg(`<path class="cheio" d="M4 12h5l7-6v20l-7-6H4z"/>${n ? [['M20 12c1.6 2.6 1.6 5.4 0 8', 1], ['M24 9c3 4.600 3 9.400 0 14', 2], ['M28 6c4.400 6.600 4.400 13.400 0 20', 3]].map(([d, i]) => `<path d="${d}" opacity="${n >= i ? 1 : 0.22}"/>`).join('') : '<path d="M21 12l8 8M29 12l-8 8"/>'}`, 'ens-som'); return no; };
const certo = () => svg('<path d="M6 17l7 7L27 8"/>', 'ens-certo');

/** r: receita de ensino_receita.js. aoFazer(linha): clique numa linha que dá para fazer já. teclas(linha) → ['X', '3'] | ['E'] | null. maximo: o resto vira "mais N". */
export function folhaDoEnsino(r, { aoFazer = null, teclas = () => null, maximo = 99, aoMais = null, teclaMais = '', semTopo = false } = {}) {
  const linhas = r.linhas.slice(0, maximo), sobra = r.linhas.length - linhas.length;
  const li = (l, i) => {
    const tk = teclas(l), da = l.da && !!aoFazer, foto = l.foto && !(l.id in DE && !l.pede?.length) ? miniaturaDe(l.foto) : svg(TRACO[DE[l.id]] || TRACO.mao);
    const dentro = [el('span.ens-foto', r.passos ? el('i.ens-n', String(i + 1)) : l.tem && certo(), foto), el('span.ens-textos', el('b', l.nome), l.sub && el('small', l.sub)), (l.barulho != null || l.tempo) && el('span.ens-conta', l.barulho != null && el('span.ens-barulho', { class: `b${l.barulho}` }, som(l.barulho), el('span', t(`ensino.barulho.${l.barulho}`))), l.tempo && el('span.ens-tempo', svg('<circle cx="16" cy="17" r="11"/><path d="M16 10v7l5 3"/>'), l.tempo)), tk?.length ? el('span.ens-teclas', tk.map((x) => el('kbd', x))) : null].filter(Boolean);
    return el('li', { class: [l.da ? 'da' : '', l.falta ? 'falta' : '', l.tem ? 'tem' : ''].join(' ') }, da ? el('button.ens-linha', { type: 'button', onclick: () => aoFazer(l) }, dentro) : el('div.ens-linha', dentro));
  };
  return [!semTopo && el('header.ens-topo', el('span.ens-chamada', r.chamada), el('b.ens-titulo', r.titulo)), r.nota && el('p.ens-nota', r.nota), el('ol.ens-linhas', linhas.map(li)), sobra > 0 && el('button.ens-mais', { type: 'button', onclick: aoMais }, el('span', t(sobra === 1 ? 'ensino.mais' : 'ensino.mais_n', { n: sobra })), teclaMais && el('kbd', teclaMais)), r.saida && el('p.ens-saida', svg('<path d="M4 20c4-9 11-12 21-10M18 4l8 6-7 7"/>'), el('span', r.saida))].filter(Boolean);
}
/** Uma linha só, para quem já viu: "Porta de ferro: pé de cabra, maçarico ou C4  [X] ver como". */
export const tiraDoEnsino = (r, tecla, aoAbrir) => [el('span.ens-frase', r.curto), el('button.ens-abre', { type: 'button', onclick: aoAbrir }, el('kbd', tecla), el('span', t('ensino.mostrar')))];
