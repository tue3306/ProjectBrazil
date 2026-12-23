// O fim de quem não morreu: a conta da vida até aqui, e a escolha de parar ou de continuar no mesmo mundo.
import { t } from '../../core/texto.js'; import { el, botao } from '../pecas.js'; import { item } from './moldura.js';
export function epilogo(tela, dado = {}) {
  const { sim, jogo } = tela; const continuar = () => { sim.comandos.executar('ContinuarVivendo', {}); tela.limparMenus(); }; const seguir = item(t('historia.acao.continuar'), continuar, { principal: true });
  const no = el('section.epi-folha', { 'aria-label': dado.titulo || '' }, el('header', el('h1.cartaz', dado.titulo || '')), el('div.rolagem.epi-corpo', { tabIndex: 0 }, (dado.paragrafos || []).map((p, i) => { const n = el('p', p); n.style.animationDelay = `${0.5 + i * 0.35}s`; return n; }), dado.escolha && el('p.epi-escolha', dado.escolha)), el('div.epi-botoes', seguir, botao(t('tela.morte.menu'), async () => { try { await jogo.sair(); } catch (e) { tela.erro(t('tela.nao_salvou', { motivo: e.message })); } }, { classe: 'claro' })));
  return { no, foco: seguir, voltar: () => { continuar(); return true; } };
}
