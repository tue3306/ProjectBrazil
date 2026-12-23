// O que todos os painéis usam: leitura segura da simulação, comando com resposta na tela, redesenho só quando muda,
// lista que casa com os dados sem refazer tudo, menu de ações, arrastar e recado.
import { t, temTexto } from '../../core/texto.js';
import { el, trocar, tocar, botao, prenderFoco, moverFoco, escrever, marcar, dica, fecharDica, normaliza } from '../pecas.js';
export { t, temTexto, el, trocar, tocar, botao, escrever, marcar, dica, fecharDica, normaliza };

// ---- leitura -----------------------------------------------------------------------------------------------------
const avisadas = new Set();
/** Chama sistema.metodo(...args) e devolve a reserva se ainda não existir ou se falhar (a falha vai uma vez para o console). */
export function ler(sistema, metodo, reserva, ...args) {
  const f = sistema?.[metodo]; if (typeof f !== 'function') return f ?? reserva;
  try { return f.apply(sistema, args) ?? reserva; } catch (e) { const c = `${sistema.constructor?.name}.${metodo}:${e.message}`; if (!avisadas.has(c)) { avisadas.add(c); console.error(`Painel não conseguiu ler ${c}`, e); } return reserva; }
}
/** Motivo de um comando não dar, ou null. Comando que ninguém registrou vira texto útil. */
export function motivo(sim, nome, args) { if (!sim.comandos.lista.has(nome)) return t('paineis.sem_comando'); try { return sim.comandos.motivo(nome, args); } catch (e) { console.error(`Validar ${nome}:`, e); return t('paineis.nao_deu'); } }
export const temComando = (sim, nome) => sim.comandos.lista.has(nome);
export const def = (sim, item) => sim.dados.itens[item?.tipo] || null;
export function nomeItem(sim, item) { const d = def(sim, item); const n = d && temTexto(d.nome) ? t(d.nome) : String(item?.tipo ?? '').replaceAll('_', ' '); return n; }
export const nomeMovel = (sim, obj) => { const m = sim.dados.moveis[obj?.tipo]; const s = m && temTexto(m.nome) ? t(m.nome) : String(obj?.tipo ?? '').replaceAll('_', ' '); return s ? s[0].toLocaleUpperCase('pt-BR') + s.slice(1) : s; };
export const numero = (v, casas = 1) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });
export const kg = (v) => (v > 0 && v < 1 ? t('paineis.gramas', { n: numero(Math.max(1, Math.round(v * 1000)), 0) }) : t('paineis.quilos', { n: numero(v, v < 10 ? 1 : 0) }));
export const litros = (v) => t('paineis.litros', { n: numero(v, v < 10 ? 1 : 0) });
/** Minutos de jogo em texto: "40 min", "2 h 10". */
export function duracao(min) { min = Math.max(0, Math.round(min || 0)); if (min < 60) return t('paineis.min', { n: Math.max(1, min) }); const h = Math.floor(min / 60), m = min % 60; return m ? t('paineis.hora_min', { h, m: String(m).padStart(2, '0') }) : t('paineis.horas', { h }); }
export const horaEmTexto = (h) => { const m = Math.round((((h % 24) + 24) % 24) * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}h${String(m % 60).padStart(2, '0')}`; };
export const palavraTendencia = (n) => (n > 0 ? t('paineis.piorando') : n < 0 ? t('paineis.melhorando') : t('paineis.estavel'));

// ---- painel vivo -------------------------------------------------------------------------------------------------
/** Redesenha só quando um evento da lista acontece (no máximo 8 vezes por segundo) ou a cada "cada" segundos, para o que muda devagar. */
export function vivo(jogo, pintar, { eventos = [], cada = 1 } = {}) {
  const { sim } = jogo; let sujo = false, desde = 0, morto = false; const soltar = eventos.map((n) => sim.eventos.em(n, () => { sujo = true; }));
  const pintarJa = () => { sujo = false; desde = 0; try { pintar(); } catch (e) { console.error('Painel:', e); } };
  const v = { vezes: 0, sujar: () => { sujo = true; }, pintar: () => { v.vezes++; pintarJa(); }, quadro: (dt) => { if (morto) return; desde += dt; if ((sujo && desde > 0.12) || (cada && desde > cada)) { v.vezes++; pintarJa(); } }, fechar: () => { morto = true; for (const f of soltar) f(); } }; return v;
}
export const EVENTOS_ITENS = ['comando:feito', 'item:pegou', 'item:usou', 'objeto:mudou', 'objeto:novo', 'objeto:saiu', 'acao:comecou', 'acao:fim', 'acao:cancelou'];

/** Casa os filhos de pai com os dados, pela chave: tira o que saiu, cria o que falta, atualiza e põe em ordem o que ficou. Mantém foco e rolagem. */
export function casar(pai, dados, chave, criar, atualizar) {
  const tem = (pai.__tem ??= new Map()); const quer = new Set(dados.map(chave)); for (const [k, n] of tem) if (!quer.has(k)) { tem.delete(k); n.remove(); }
  let ref = pai.firstChild; const postos = new Set();
  dados.forEach((d, i) => { const k = chave(d, i); if (postos.has(k)) return; postos.add(k); let n = tem.get(k); if (!n) { n = criar(d, i); n.__k = k; tem.set(k, n); } n.__d = d; atualizar?.(n, d, i); if (n === ref) ref = ref.nextSibling; else pai.insertBefore(n, ref); }); return tem;
}

// ---- comando com resposta ----------------------------------------------------------------------------------------
/** Linha no pé do painel que diz o que aconteceu, ou por que não deu. */
export function recado() {
  const no = el('p.recado', { role: 'status', 'aria-live': 'polite' }); let some = 0;
  no.dizer = (texto, tom = 'neutro') => { clearTimeout(some); no.className = `recado tom-${tom} visivel`; no.textContent = texto || ''; if (texto) some = setTimeout(() => no.classList.remove('visivel'), 5200); return no; }; return no;
}
/** Executa e conta no recado. Devolve { ok, motivo }. */
export function mandar(jogo, aviso, nome, args = {}, { som = 'apertar', bom } = {}) {
  const { sim } = jogo; if (!temComando(sim, nome)) { tocar('negar'); aviso?.dizer(t('paineis.sem_comando'), 'ruim'); return { ok: false, motivo: t('paineis.sem_comando') }; }
  let r; try { r = sim.comandos.executar(nome, args); } catch (e) { console.error(`Comando ${nome}:`, e); r = { ok: false, motivo: t('paineis.nao_deu') }; }
  if (r.ok) { if (som) tocar(som); if (bom) aviso?.dizer(bom, 'bom'); else if (r.texto) aviso?.dizer(r.texto, 'bom'); } else { tocar('negar'); aviso?.dizer(r.motivo || t('paineis.nao_deu'), 'ruim'); } return r;
}
/** Faixa que mostra a ação em andamento (enfaixar, transferir, montar...), com botão de parar. */
export function andamento(jogo) {
  const nome = el('span.andamento-nome'), cheio = el('i'), fila = el('small.andamento-fila'); const no = el('div.andamento', { hidden: true }, el('div.andamento-trilho', cheio), nome, fila, botao(t('paineis.parar'), () => jogo.sim.acoes.cancelar('jogador'), { pequeno: true })); let antes = null;
  no.quadro = () => { const a = jogo.sim?.acoes?.atual; if (a !== antes) { antes = a; no.hidden = !a; } if (!a) return; escrever(nome, a.nome || t('paineis.fazendo')); const n = jogo.sim.acoes.fila.length; escrever(fila, n ? t('paineis.na_fila', { n }) : ''); const p = Math.min(1, a.t / (a.segundos || 1)).toFixed(3); if (cheio.__p !== p) { cheio.__p = p; cheio.style.transform = `scaleX(${p})`; } }; return no;
}

// ---- menu de ações -----------------------------------------------------------------------------------------------
let aberto = null;
export const menuAberto = () => !!aberto;
export function fecharMenu(devolver = true) { if (!aberto) return false; const a = aberto; aberto = null; a.solta(devolver); a.no.remove(); return true; }
/** opcoes: [{ texto, fn, motivo, sub, forte }]. Abre no ponto (x, y) da tela e cuida de teclado, borda e foco. */
export function menu(x, y, titulo, opcoes) {
  fecharMenu(false); fecharDica(); const raiz = document.getElementById('tela') || document.body; const lista = el('div.menu-lista', { role: 'menu' });
  opcoes.forEach((o, i) => { const b = el('button.opcao-item', { type: 'button', role: 'menuitem', class: `${o.motivo ? 'impedida' : ''} ${o.forte ? 'forte' : ''}`, 'aria-disabled': o.motivo ? 'true' : undefined }, i < 9 && el('kbd', String(i + 1)), el('span', o.texto), o.sub && el('small', o.sub), o.motivo && el('small.porque', o.motivo)); b.addEventListener('pointerenter', () => b.focus({ preventScroll: true })); b.addEventListener('click', (e) => { e.stopPropagation(); if (o.motivo) { tocar('negar'); b.classList.remove('nega'); void b.offsetWidth; b.classList.add('nega'); return; } fecharMenu(); o.fn?.(); }); lista.append(b); });
  if (!opcoes.length) lista.append(el('p.vazio', t('paineis.menu.nada'))); const no = el('div.menu-acoes', { style: { visibility: 'hidden' } }, titulo && el('h4', titulo), lista); raiz.append(no);
  const r = no.getBoundingClientRect(); no.style.left = `${Math.max(6, Math.min(innerWidth - r.width - 6, x))}px`; no.style.top = `${Math.max(6, Math.min(innerHeight - r.height - 6, y))}px`; no.style.visibility = '';
  const fora = (e) => { if (!no.contains(e.target)) { e.stopPropagation(); fecharMenu(); } }; const solta = prenderFoco(no, lista.querySelector('button')); addEventListener('pointerdown', fora, true);
  tocar('abrir'); aberto = { no, lista, solta: (devolver) => { removeEventListener('pointerdown', fora, true); if (devolver) solta(); } }; return no;
}

/** Teclado do menu aberto. Enquanto ele está na tela, nenhuma tecla passa para o jogo. */
export function teclaDoMenu(e) {
  const bs = [...aberto.lista.querySelectorAll('button')], i = bs.indexOf(document.activeElement); const d = { ArrowDown: 1, ArrowUp: -1, Tab: e.shiftKey ? -1 : 1 }[e.key];
  if (d && bs.length) bs[(i + d + bs.length) % bs.length].focus(); else if (e.key === 'Escape' || e.key === 'ArrowLeft') fecharMenu(); else if (/^[1-9]$/.test(e.key) && bs[+e.key - 1]) bs[+e.key - 1].click(); else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) bs[i]?.click(); return !/^F\d/.test(e.key);
}

// ---- arrastar ----------------------------------------------------------------------------------------------------
/** Arrasta com o mouse, caneta ou dedo. pegar(no, evento) → { carga, fantasma } ou null; soltar(destino, carga, evento). Destinos são nós com data-destino. */
export function arrastar(raiz, { pegar, soltar, pode }) {
  let ini = null, carga = null, fantasma = null, alvo = null, rola = 0; const LIMIAR = 6;
  const largarAlvo = () => { alvo?.classList.remove('recebe', 'recusa'); alvo = null; };
  const fim = () => { cancelAnimationFrame(rola); fantasma?.remove(); fantasma = null; largarAlvo(); carga = null; ini = null; raiz.classList.remove('arrastando'); removeEventListener('pointermove', mover, true); removeEventListener('pointerup', cima, true); removeEventListener('pointercancel', fim, true); removeEventListener('keydown', tecla, true); };
  const tecla = (e) => { if (e.key === 'Escape' && carga) { e.preventDefault(); e.stopPropagation(); fim(); } };
  const rolar = () => { if (!carga) return; const r = alvo?.closest('.rolagem') || document.elementFromPoint(ini.x1, ini.y1)?.closest?.('.rolagem'); if (r) { const b = r.getBoundingClientRect(); const v = ini.y1 < b.top + 40 ? -9 : ini.y1 > b.bottom - 40 ? 9 : 0; if (v) r.scrollTop += v; } rola = requestAnimationFrame(rolar); };
  const mover = (e) => {
    if (!ini) return; ini.x1 = e.clientX; ini.y1 = e.clientY; if (!carga) { if (Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < LIMIAR) return; const p = pegar(ini.no, e); if (!p) return fim(); carga = p.carga; fantasma = el('div.fantasma-item', p.fantasma); (document.getElementById('tela') || document.body).append(fantasma); raiz.classList.add('arrastando'); fecharDica(); tocar('passar'); rola = requestAnimationFrame(rolar); }
    e.preventDefault(); fantasma.style.transform = `translate(${e.clientX + 10}px, ${e.clientY + 8}px)`; const n = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-destino]') || null; if (n !== alvo) { largarAlvo(); alvo = n; if (n) n.classList.add(pode && !pode(n, carga) ? 'recusa' : 'recebe'); }
  };
  const cima = (e) => { const c = carga, a = alvo; if (c) { const engole = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', engole, { capture: true, once: true }); setTimeout(() => removeEventListener('click', engole, { capture: true }), 60); } fim(); if (c && a) soltar(a, c, e); };
  raiz.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; const no = e.target.closest('[data-arrasta]'); const toque = e.target.closest('button,input,select,textarea,a'); if (toque && toque !== no) return; if (!no || !raiz.contains(no)) return; ini = { no, x: e.clientX, y: e.clientY, x1: e.clientX, y1: e.clientY }; addEventListener('pointermove', mover, true); addEventListener('pointerup', cima, true); addEventListener('pointercancel', fim, true); addEventListener('keydown', tecla, true); });
  return fim;
}

/** Texto de "não há nada" com o que fazer a respeito. */
export const vazio = (texto, sub) => el('div.vazio-grande', el('p', texto), sub && el('small', sub));
export const secao = (titulo, ...filhos) => el('section.secao', el('h3.secao-titulo', titulo), ...filhos);
export const guardar = (chave, valor) => { try { localStorage.setItem(`pb.painel.${chave}`, JSON.stringify(valor)); } catch { /* sem espaço: só perde a preferência */ } };
export const lembrar = (chave, padrao) => { try { return JSON.parse(localStorage.getItem(`pb.painel.${chave}`)) ?? padrao; } catch { return padrao; } };

// ---- teclado de painel --------------------------------------------------------------------------------------------
const CLICAVEL = 'button,summary,a[href],[role=button],[role=tab],[role=radio],[role=switch],[role=option]';
/** Embrulha abrir(): a tecla passa pelo menu, pelo componente com foco (no.__tecla), pelo painel, e só então vira clique ou anda com o foco.
    Quem devolve true já resolveu: o evento não chega ao jogo nem ao componente de novo. */
export function comTeclado(abrir) {
  return (caixa, jogo, args) => {
    const p = abrir(caixa, jogo, args || {}) || {}; const dela = p.tecla;
    const resolve = (e) => {
      if (menuAberto()) return teclaDoMenu(e); if (e.ctrlKey || e.altKey || e.metaKey) return false; const alvo = e.target instanceof Element ? e.target : document.activeElement; const dentro = alvo && caixa.contains(alvo) ? alvo : null; for (let n = dentro; n && n !== caixa; n = n.parentElement) if (n.__tecla?.(e)) return true;
      const passo = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; const abasNo = dentro?.closest('.abas-linha')?.parentElement; if (passo?.[0] && abasNo?.passar) { abasNo.passar(passo[0]); abasNo.querySelector('.abas-linha [tabindex="0"]')?.focus(); return true; } const esc = passo?.[0] && dentro?.closest('.escolha'); if (esc) { const bs = [...esc.querySelectorAll('.escolha-op')], n = bs[(bs.indexOf(dentro) + passo[0] + bs.length) % bs.length]; n?.click(); n?.focus(); return true; }
      if (dentro?.tagName === 'SELECT') { if (passo?.[1]) { const n = Math.max(0, Math.min(dentro.options.length - 1, dentro.selectedIndex + passo[1])); if (n !== dentro.selectedIndex) { dentro.selectedIndex = n; dentro.dispatchEvent(new Event('change', { bubbles: true })); } return true; } if (e.key === 'Enter' || e.key === ' ') { try { dentro.showPicker(); } catch { /* o navegador não deixou abrir a lista: as setas trocam */ } return true; } }
      if (dela?.(e)) return true; if ((e.key === 'Enter' || e.key === ' ') && dentro?.matches(CLICAVEL)) { if (!e.repeat) dentro.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); return true; } if (passo) { moverFoco(passo[0], passo[1], caixa); return true; } return false;
    };
    p.tecla = (e) => { const r = resolve(e); if (r) { e.preventDefault?.(); e.stopPropagation?.(); } return r; }; return p;
  };
}
