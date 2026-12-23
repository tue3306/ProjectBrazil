// As peças de todos os menus: a folha das páginas, a linha de escolher e os dias riscados na parede. As regras de cada uma estão em docs/PADROES_DE_TELA.md.
import { t } from '../../core/texto.js'; import { el, botao, tocar } from '../pecas.js'; import { svg } from './desenhos.js';
/** Linha de menu: texto puro. Escolhida, a vela chega perto e um risco aparece do lado. principal: a única ação de peso da página. */
export function item(texto, fn, { sub, principal = false, classe = '' } = {}) {
  const s = el('small.opm-sub', sub || ''), x = el('span.opm-texto', texto), b = el('button.opm', { type: 'button', class: `${principal ? 'principal' : ''} ${classe}`, onclick: () => { if (b.getAttribute('aria-disabled')) return tocar('negar'); tocar('comecar'); fn(b); } }, x, s);
  b.sub = (v) => { s.textContent = v; s.hidden = !v; return b; }; b.escrever = (v) => { x.textContent = v; return b; }; b.sub(sub || ''); b.addEventListener('pointerenter', () => { tocar('passar'); if (!principal) b.focus({ preventScroll: true }); }); b.addEventListener('focus', () => { if (!b.matches(':hover')) tocar('passar'); }); return b;
}
/** Os dias contados em riscos, de cinco em cinco, como quem marca na parede. Passou de `ate`, mostra os últimos cheios e o número ao lado diz o resto. */
export function riscos(dias, { ate = 25 } = {}) {
  const n = Math.max(0, Math.min(ate, Math.floor(dias) || 0)); let d = '', x = 3, s = 11; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647 - 0.5) * 2; for (let i = 0; i < n; i++) { if (i % 5 === 4) { d += `M${(x - 27).toFixed(1)} ${(22 + r() * 2).toFixed(1)}L${(x + 1).toFixed(1)} ${(7 + r() * 2).toFixed(1)}`; x += 11; } else { d += `M${(x + r()).toFixed(1)} ${(3 + r() * 1.5).toFixed(1)}L${(x + r() * 1.4).toFixed(1)} ${(27 + r() * 1.5).toFixed(1)}`; x += 6.5; } }
  return svg(`viewBox="0 0 ${Math.max(8, x).toFixed(0)} 30"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>`, 'riscos');
}
/** A folha das páginas de menu: título, corpo e a linha de voltar. */
export function pagina(tela, titulo, corpo, { classe, rodape, voltarTexto } = {}) { const voltar = botao(voltarTexto || t('tela.voltar'), () => tela.voltar(), { tecla: 'Esc', som: 'fechar', classe: 'claro' }); const no = el('section.pagina', { class: classe, 'aria-label': titulo }, el('header.pagina-topo', el('h1.pagina-titulo', titulo)), el('div.pagina-corpo', corpo), el('footer.pagina-pe', voltar, rodape)); return { no, voltar }; }
