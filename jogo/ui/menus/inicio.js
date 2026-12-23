// Primeira tela: a sala com a vela, a janela, o nome do jogo e três linhas para escolher.
import { t } from '../../core/texto.js'; import { armazem } from '../../core/armazem.js'; import { el, tocar } from '../pecas.js'; import { lugarDoSalvo } from './mundos.js'; import { item } from './moldura.js'; import { nomeDoJogo } from './letreiro.js'; import { VERSAO_DO_JOGO } from '../../core/versao.js';
export function inicio(tela) {
  const { jogo } = tela; let salvo = null; const jogar = item(t('tela.inicio.jogar'), () => tela.irPara('pessoas')), continuar = item(t('tela.inicio.continuar'), (b) => { if (!salvo) return; b.setAttribute('aria-disabled', 'true'); jogo.continuar(salvo.id); }), outros = item(t('tela.inicio.outros_mundos'), () => tela.irPara('mundos')); continuar.hidden = outros.hidden = true;
  const no = el('div.inicio', nomeDoJogo(), el('nav.inicio-lista', { 'aria-label': t('tela.inicio.menu') }, continuar, jogar, outros, item(t('tela.inicio.opcoes'), () => tela.irPara('opcoes'))), el('p.inicio-versao', t('tela.inicio.versao', { versao: VERSAO_DO_JOGO })));
  armazem.listar().then((l) => {
    if (!no.isConnected && tela.pagina?.nome !== 'inicio') return; salvo = l.find((m) => !m.estragado) || null; const c = salvo?.cabecalho;
    if (salvo) { continuar.hidden = false; const onde = lugarDoSalvo(jogo.dados, c); continuar.sub(c.vivo === false ? t('tela.inicio.continuar_morto', { nome: c.nome, dia: c.dia }) : `${t('tela.inicio.continuar_dia', { nome: c.nome, dia: c.dia })}${onde ? `, ${onde}` : ''}`); if ([document.body, jogar, null].includes(document.activeElement)) continuar.focus({ preventScroll: true }); }
    if (l.length > (salvo ? 1 : 0)) outros.hidden = false;
  }).catch((e) => { console.warn(e); });
  return { no, foco: jogar, quadro() { const f = tela.fundo; if (f?.trovao) { f.trovao = false; tocar('trovao'); } } };
}
