// Peças de interface usadas por todas as telas: papel, etiqueta, azulejo, botões que explicam por que não dá, listas, abas, dicas.
// Regras: nada de innerHTML com texto do jogo; todo botão faz algo; botão impedido continua focável e diz o motivo.
import { fotoDoItem } from '../sim/documento.js';
import { t, temTexto } from '../core/texto.js';

let som = () => {};
/** A tela liga aqui o som dos botões: fn(tipo) com 'passar' | 'apertar' | 'negar' | 'abrir' | 'fechar' | 'papel'. */
export const definirSom = (fn) => { som = fn || (() => {}); };
export const tocar = (tipo) => { try { som(tipo); } catch { /* som nunca derruba a tela */ } };

/** Texto com reserva, para o que aparece antes de os textos carregarem. */
export const tt = (chave, reserva, valores) => (temTexto(chave) ? t(chave, valores) : reserva ?? chave);

/** el('div.folha#id', { class, style, title, onclick, on: { evento: fn }, dataset, aria-*... }, ...filhos). Filho pode ser texto, nó, lista ou vazio. */
export function el(tag, props, ...filhos) {
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { filhos.unshift(props); props = null; }
  const [, nome = 'div', resto = ''] = /^([a-z0-9]*)(.*)$/i.exec(tag); const no = document.createElement(nome || 'div');
  for (const p of resto.match(/[.#][^.#]+/g) || []) if (p[0] === '#') no.id = p.slice(1); else no.classList.add(p.slice(1));
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || (v === false && !k.startsWith('aria-'))) continue;
    if (k.startsWith('aria-')) { no.setAttribute(k, String(v)); continue; }
    if (k === 'class' || k === 'className') no.classList.add(...String(v).split(/\s+/).filter(Boolean));
    else if (k === 'style') { if (typeof v === 'string') no.style.cssText = v; else for (const [c, w] of Object.entries(v)) if (w !== undefined && w !== null) c.startsWith('--') ? no.style.setProperty(c, w) : (no.style[c] = w); }
    else if (k === 'on') for (const [e, f] of Object.entries(v)) no.addEventListener(e, f);
    else if (k === 'dataset') Object.assign(no.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') no.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'texto') no.textContent = v;
    else if (k in no && !k.includes('-') && k !== 'list' && k !== 'form' && k !== 'role') { try { no[k] = v; } catch { no.setAttribute(k, v); } }
    else no.setAttribute(k, v === true ? '' : v);
  }
  if (no.classList.contains('folha')) { const h = [...no.className].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); no.style.setProperty('--onde', `${h % 61}rem ${(h >> 7) % 59}rem`); }
  por(no, filhos); return no;
}
function por(no, filhos) { for (const f of filhos) { if (f === null || f === undefined || f === false || f === true) continue; if (Array.isArray(f)) por(no, f); else no.append(f instanceof Node ? f : String(f)); } }
/** Troca todo o conteúdo de um nó. */
export const trocar = (no, ...filhos) => { no.replaceChildren(); por(no, filhos); return no; };
/** Só escreve no DOM quando mudou (para o HUD, que roda a cada quadro). */
export const escrever = (no, texto) => { if (no.__txt !== texto) { no.__txt = texto; no.textContent = texto; } };
export const marcar = (no, classe, sim) => { const k = `__c_${classe}`; if (no[k] !== !!sim) { no[k] = !!sim; no.classList.toggle(classe, !!sim); } };
export const estilo = (no, prop, valor) => { const k = `__s_${prop}`; if (no[k] !== valor) { no[k] = valor; prop.startsWith('--') ? no.style.setProperty(prop, valor) : (no.style[prop] = valor); } };
/** Tira acento e caixa, para busca. */
export const normaliza = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Desenho de tecla. */
export const tecla = (nome) => el('kbd.tecla', nome);

/** Botão. opcoes: { motivo (texto: fica impedido e diz por quê), tecla, classe, perigo, ajuda (dica), pequeno, som, rotulo (aria-label), sub (segunda linha) }.
 *  O nó ganha .impedir(motivo|null) e .escrever(texto). */
export function botao(texto, fn, { motivo = null, tecla: tk, classe, perigo, ajuda, pequeno, som: tipoSom = 'apertar', rotulo, sub } = {}) {
  const linha = el('span.botao-texto', texto); const porque = el('small.botao-motivo'); const b = el('button.botao', { type: 'button', class: classe, 'aria-label': rotulo }, linha, sub && el('small.botao-sub', sub), tk && tecla(tk), porque);
  if (perigo) b.classList.add('perigo'); if (pequeno) b.classList.add('pequeno'); let atual = null;
  b.impedir = (m) => { m = m || null; if (m === atual) return b; atual = m; b.classList.toggle('impedido', !!m); m ? b.setAttribute('aria-disabled', 'true') : b.removeAttribute('aria-disabled'); porque.textContent = m || ''; return b; };
  b.escrever = (s) => { linha.textContent = s; return b; }; b.impedir(motivo);
  b.addEventListener('click', (e) => { e.stopPropagation(); if (atual) { tocar('negar'); b.classList.remove('nega'); void b.offsetWidth; b.classList.add('nega'); return; } tocar(tipoSom); fn?.(e, b); });
  b.addEventListener('pointerenter', () => { if (!atual) tocar('passar'); });
  if (ajuda) dica(b, ajuda); return b;
}

/** Folha de papel manchado. tipo: 'papel' | 'bloco' (furos em cima) | 'lambe' (cartaz rasgado) | 'etiqueta' | 'azulejo' | 'cimento' */
export const folha = (tipo, props, ...filhos) => el(`div.folha.${tipo}`, props, ...filhos);

/** Lista escolhível pelo teclado e mouse. desenhar(item, i) → nó ou texto. opcoes: { vazio, chave(item), escolhido, aoEscolher(item), aoAbrir(item) (duplo clique ou Enter), rotulo }
 *  O nó ganha .por(itens), .escolher(chave), .atual */
export function lista(itens, desenhar, { vazio = '', chave = (x) => x.id, escolhido = null, aoEscolher, aoAbrir, rotulo, classe } = {}) {
  const no = el('div.lista', { role: 'listbox', class: classe, 'aria-label': rotulo }); no.atual = escolhido; let dados = [];
  const marcarAtual = () => { for (const f of no.children) { const s = f.__chave !== undefined && f.__chave === no.atual; f.classList.toggle('escolhido', s); if (f.__chave !== undefined) { f.setAttribute('aria-selected', s); f.tabIndex = s ? 0 : -1; } } const c = [...no.children].filter((f) => f.__chave !== undefined); if (c.length && !c.some((f) => f.tabIndex === 0)) c[0].tabIndex = 0; };
  no.escolher = (k, avisar = false) => { no.atual = k; marcarAtual(); if (avisar) { const d = dados.find((x) => chave(x) === k); if (d) aoEscolher?.(d); } return no; };
  no.por = (novos) => { dados = novos || []; const foco = document.activeElement?.__chave; const tinha = no.contains(document.activeElement); no.replaceChildren(); if (!dados.length && vazio) no.append(el('p.vazio', vazio)); dados.forEach((d, i) => { const n = desenhar(d, i); const f = el('div.linha', { role: 'option' }, n); f.__chave = chave(d); f.addEventListener('click', () => { tocar('passar'); no.escolher(f.__chave, true); }); if (aoAbrir) f.addEventListener('dblclick', () => aoAbrir(d)); no.append(f); if (tinha && f.__chave === foco) queueMicrotask(() => f.focus()); }); marcarAtual(); return no; };
  no.addEventListener('keydown', (e) => { const l = [...no.children].filter((f) => f.__chave !== undefined); const i = l.indexOf(document.activeElement); if (i < 0) return; const passo = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key]; if (passo || e.key === 'Home' || e.key === 'End') { const n = e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : Math.max(0, Math.min(l.length - 1, i + passo)); if (n === i) return; e.preventDefault(); e.stopPropagation(); l[n].focus(); no.escolher(l[n].__chave, true); l[n].scrollIntoView({ block: 'nearest' }); } else if (e.key === 'Enter' && aoAbrir) { e.preventDefault(); aoAbrir(dados[i]); } });
  return no.por(itens);
}

/** Abas de fichário. paginas: [{ id, texto, abrir(caixa) → função de limpeza ou nada }]. O nó ganha .ir(id) e .atual */
export function abas(paginas, { atual = paginas[0]?.id, aoMudar, classe } = {}) {
  const corpo = el('div.abas-corpo', { role: 'tabpanel' }); let limpar = null;
  const orelhas = paginas.map((p) => { const b = el('button.aba', { type: 'button', role: 'tab', 'aria-selected': 'false' }, p.texto); b.addEventListener('click', () => { if (no.atual !== p.id) tocar('papel'); no.ir(p.id); }); return b; });
  const barraAbas = el('div.abas-linha', { role: 'tablist' }, orelhas); const no = el('div.abas', { class: classe }, barraAbas, corpo);
  no.ir = (id) => { const i = Math.max(0, paginas.findIndex((p) => p.id === id)); if (typeof limpar === 'function') limpar(); limpar = null; no.atual = paginas[i].id; orelhas.forEach((o, n) => { o.classList.toggle('atual', n === i); o.setAttribute('aria-selected', n === i); o.tabIndex = n === i ? 0 : -1; }); corpo.replaceChildren(); corpo.scrollTop = 0; limpar = paginas[i].abrir(corpo); aoMudar?.(no.atual); return no; };
  no.passar = (d) => { const i = paginas.findIndex((p) => p.id === no.atual); no.ir(paginas[(i + d + paginas.length) % paginas.length].id); return no; }; no.fechar = () => { if (typeof limpar === 'function') limpar(); limpar = null; };
  barraAbas.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); no.passar(d); orelhas.find((o) => o.tabIndex === 0)?.focus(); });
  return no.ir(atual);
}

/** Barra pintada à mão. opcoes: { texto, tom: 'neutro'|'bom'|'ruim'|'agua', rotulo }. O nó ganha .por(0..1, texto?) */
export function barra(valor = 0, { texto = '', tom = 'neutro', rotulo } = {}) {
  const cheio = el('i.barra-cheio'), rot = el('span.barra-texto', texto); const no = el('div.barra', { class: `tom-${tom}`, role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': rotulo || texto || undefined }, cheio, rot);
  no.por = (v, tx) => { v = Math.max(0, Math.min(1, v || 0)); estilo(cheio, 'transform', `scaleX(${v.toFixed(3)})`); const p = String(Math.round(v * 100)); if (no.__p !== p) { no.__p = p; no.setAttribute('aria-valuenow', p); } if (tx !== undefined) escrever(rot, tx); return no; };
  return no.por(valor);
}

/* ---- dica: um bilhete só, que segue quem está com o mouse ou o foco ---- */
let bilhete = null, donoDica = null, esperaDica = 0;
const fecharDica = () => { clearTimeout(esperaDica); donoDica = null; bilhete?.classList.remove('visivel'); };
function abrirDica(no, conteudo) {
  const c = typeof conteudo === 'function' ? conteudo() : conteudo; if (!c) return; const raiz = document.getElementById('tela') || document.body;
  bilhete ??= el('div.dica', { role: 'tooltip', id: 'dica-aberta' }); if (bilhete.parentNode !== raiz) raiz.append(bilhete); trocar(bilhete, c); bilhete.classList.add('visivel'); donoDica = no;
  const a = no.getBoundingClientRect(), b = bilhete.getBoundingClientRect(), m = 8; let x = a.left + a.width / 2 - b.width / 2, y = a.top - b.height - m; if (y < m) y = a.bottom + m; if (y + b.height > innerHeight - m) { y = Math.max(m, innerHeight - b.height - m); if (a.right + b.width + m < innerWidth) x = a.right + m; else x = a.left - b.width - m; }
  bilhete.style.left = `${Math.max(m, Math.min(innerWidth - b.width - m, x))}px`; bilhete.style.top = `${y}px`;
}
/** Bilhete de explicação ao passar o mouse ou focar. conteudo: texto, nó, lista ou função que devolve isso. */
export function dica(no, conteudo) {
  no.__dica = conteudo; if (no.__temDica) return no; no.__temDica = true; const abre = (ms) => () => { clearTimeout(esperaDica); esperaDica = setTimeout(() => { if (no.isConnected) abrirDica(no, no.__dica); }, ms); }; const fecha = () => { if (donoDica === no || !donoDica) fecharDica(); };
  no.addEventListener('pointerenter', abre(260)); no.addEventListener('pointerleave', fecha); no.addEventListener('focus', () => { if (no.matches(':focus-visible')) abre(420)(); }); no.addEventListener('blur', fecha); no.addEventListener('pointerdown', fecha); return no;
}
export { fecharDica };

/* ---- foco e janelas ---- */
export const FOCAVEIS = 'button:not([disabled]):not([tabindex="-1"]),input:not([disabled]):not([tabindex="-1"]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"],a[href]';
export const visivel = (n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden'; };
export const focaveis = (caixa) => [...caixa.querySelectorAll(FOCAVEIS)].filter(visivel);
/** Mantém o Tab dentro da caixa. Devolve a função que desfaz e devolve o foco a quem estava. */
export function prenderFoco(caixa, primeiro) {
  const antes = document.activeElement; const ouvir = (e) => { if (e.key !== 'Tab') return; const f = focaveis(caixa); if (!f.length) return e.preventDefault(); const a = f[0], z = f[f.length - 1]; if (!caixa.contains(document.activeElement)) { e.preventDefault(); a.focus(); } else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } };
  caixa.addEventListener('keydown', ouvir); (primeiro || focaveis(caixa)[0])?.focus({ preventScroll: true }); return () => { caixa.removeEventListener('keydown', ouvir); if (antes?.isConnected) antes.focus({ preventScroll: true }); };
}
/** Anda com o foco para o vizinho mais próximo naquela direção (setas do teclado e controle). dx, dy: -1, 0 ou 1. */
export function moverFoco(dx, dy, caixa = document.body) {
  const l = focaveis(caixa); if (!l.length) return null; const a = document.activeElement; if (!a || !caixa.contains(a) || a === document.body) { l[0].focus(); return l[0]; } const ra = a.getBoundingClientRect(), ax = ra.left + ra.width / 2, ay = ra.top + ra.height / 2; let melhor = null, nota = Infinity;
  for (const n of l) { if (n === a) continue; const r = n.getBoundingClientRect(); const x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay; const frente = x * dx + y * dy; if (frente <= 4) continue; const borda = dx ? Math.max(0, dx > 0 ? r.left - ra.right : ra.left - r.right) : Math.max(0, dy > 0 ? r.top - ra.bottom : ra.top - r.bottom); const lado = dx ? Math.max(0, Math.abs(y) - (r.height + ra.height) / 2) : Math.max(0, Math.abs(x) - (r.width + ra.width) / 2); const v = borda + lado * 3 + Math.abs(dx ? y : x) * 0.2; if (v < nota) { nota = v; melhor = n; } }
  if (melhor) { melhor.focus(); melhor.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } return melhor;
}

let perguntaAberta = null;
/** Pergunta com sim e não por cima de tudo. { titulo, texto, sim, nao, perigo } → Promise<bool>. Esc responde não. */
export function confirmar({ titulo, texto, sim = tt('tela.sim', 'Sim'), nao = tt('tela.nao', 'Não'), perigo = false }) {
  perguntaAberta?.(false); const raiz = document.getElementById('tela') || document.body;
  return new Promise((pronto) => {
    const fechar = (r) => { if (perguntaAberta !== fechar) return; perguntaAberta = null; solta(); veu.remove(); pronto(r); }; perguntaAberta = fechar; const bNao = botao(nao, () => fechar(false), { som: 'fechar' });
    const caixa = folha('papel', { class: 'pergunta', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': titulo }, el('h2.cartaz', titulo), texto && (Array.isArray(texto) ? texto : [texto]).map((p) => el('p', p)), el('div.pergunta-botoes', botao(sim, () => fechar(true), { perigo, classe: 'forte' }), bNao));
    const veu = el('div.veu.pergunta-veu', { on: { pointerdown: (e) => { if (e.target === veu) fechar(false); }, keydown: (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(false); } } } }, caixa); raiz.append(veu); tocar('abrir'); const solta = prenderFoco(caixa, bNao);
  });
}
export const perguntando = () => !!perguntaAberta;
export const responderPergunta = (r) => perguntaAberta?.(r);

/** Campo de busca. aoMudar(texto já sem acento e em minúsculas, texto cru). O nó ganha .valor e .limpar() */
export function campoBusca({ dica: texto = tt('tela.buscar', 'Procurar'), aoMudar, classe } = {}) {
  const i = el('input.busca-campo', { type: 'search', placeholder: texto, 'aria-label': texto, spellcheck: false, autocomplete: 'off' }); const x = el('button.busca-limpar', { type: 'button', 'aria-label': tt('tela.limpar_busca', 'Limpar a busca') }, '×'); const no = el('div.busca', { class: classe }, i, x);
  const avisar = () => { no.classList.toggle('cheia', !!i.value); aoMudar?.(normaliza(i.value), i.value); }; i.addEventListener('input', avisar); i.addEventListener('keydown', (e) => { if (e.key === 'Escape' && i.value) { e.preventDefault(); no.limpar(); } e.stopPropagation(); }); x.addEventListener('click', () => { no.limpar(); i.focus(); });
  no.limpar = () => { i.value = ''; avisar(); }; Object.defineProperty(no, 'valor', { get: () => normaliza(i.value) }); no.campo = i; return no;
}

/** Interruptor liga/desliga. */
export function interruptor(texto, ligado, aoMudar, { ajuda } = {}) {
  const b = el('button.interruptor', { type: 'button', role: 'switch', 'aria-checked': !!ligado }, el('span.interruptor-texto', texto), el('span.chave-luz', el('i')), el('span.interruptor-estado', ligado ? tt('tela.ligado', 'ligado') : tt('tela.desligado', 'desligado')));
  b.por = (v) => { b.setAttribute('aria-checked', !!v); b.lastChild.textContent = v ? tt('tela.ligado', 'ligado') : tt('tela.desligado', 'desligado'); return b; }; b.addEventListener('click', () => { const v = b.getAttribute('aria-checked') !== 'true'; b.por(v); tocar('apertar'); aoMudar?.(v); }); if (ajuda) dica(b, ajuda); return b;
}
/** Escolha de um entre poucos, com carimbo no escolhido. opcoes: [{ id, texto, ajuda }]. O nó ganha .por(id) e .valor */
export function escolha(opcoes, atual, aoMudar, { rotulo, classe } = {}) {
  const no = el('div.escolha', { role: 'radiogroup', 'aria-label': rotulo, class: classe }); const bs = opcoes.map((o) => { const b = el('button.escolha-op', { type: 'button', role: 'radio' }, o.texto); b.addEventListener('click', () => { if (no.valor === o.id) return; no.por(o.id); tocar('apertar'); aoMudar?.(o.id); }); if (o.ajuda) dica(b, o.ajuda); no.append(b); return b; });
  no.por = (id) => { no.valor = id; bs.forEach((b, i) => { const s = opcoes[i].id === id; b.setAttribute('aria-checked', s); b.classList.toggle('atual', s); b.tabIndex = s ? 0 : -1; }); if (!opcoes.some((o) => o.id === id) && bs[0]) bs[0].tabIndex = 0; return no; };
  no.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const i = Math.max(0, opcoes.findIndex((o) => o.id === no.valor)); const n = (i + d + opcoes.length) % opcoes.length; bs[n].click(); bs[n].focus(); }); return no.por(atual);
}
/** Régua deslizante com o valor escrito. { min, max, passo, mostrar(v) → texto, aoMudar(v), rotulo } */
export function deslizante(valor, { min = 0, max = 1, passo = 0.05, mostrar = (v) => v, aoMudar, rotulo } = {}) {
  const i = el('input.regua', { type: 'range', min, max, step: passo, 'aria-label': rotulo }); i.value = valor; const v = el('output.regua-valor'); const no = el('div.deslizante', i, v);
  const pintar = () => { const n = +i.value; v.textContent = mostrar(n); i.setAttribute('aria-valuetext', mostrar(n)); i.style.setProperty('--parte', (n - min) / (max - min || 1)); }; i.addEventListener('input', () => { pintar(); aoMudar?.(+i.value); }); no.por = (n) => { i.value = n; pintar(); return no; }; Object.defineProperty(no, 'valor', { get: () => +i.value }); pintar(); return no;
}
/** Seletor com setas para listas longas: ‹ texto ›. opcoes: [{ id, texto, cor? }] */
export function seletor(opcoes, atual, aoMudar, { rotulo } = {}) {
  const v = el('span.seletor-valor', { 'aria-live': 'polite' }); const ir = (d) => { const i = opcoes.findIndex((o) => o.id === no.valor); const o = opcoes[(i + d + opcoes.length) % opcoes.length]; no.por(o.id); tocar('passar'); aoMudar?.(o.id); };
  const no = el('div.seletor', { role: 'group', 'aria-label': rotulo }, el('button.seta', { type: 'button', 'aria-label': `${rotulo || ''}: ${tt('tela.anterior', 'anterior')}`, onclick: () => ir(-1) }, '‹'), v, el('button.seta', { type: 'button', 'aria-label': `${rotulo || ''}: ${tt('tela.proximo', 'próximo')}`, onclick: () => ir(1) }, '›'));
  no.por = (id) => { no.valor = id; const o = opcoes.find((x) => x.id === id); v.textContent = o?.texto ?? ''; v.style.setProperty('--amostra', o?.cor || 'transparent'); v.classList.toggle('com-amostra', !!o?.cor); return no; }; return no.por(atual);
}

/* ---- miniatura de item ---- */
let miniaturas = null; const jaTem = new Map();
/** Desenho do item (render/miniaturas.js). Enquanto não chega, ou se falhar, mostra a inicial do nome. */
/** Enquanto a foto do item não chega (ou se ela falhar), um embrulho desenhado: nunca uma letra solta. */
const EMBRULHO = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity=".55"><path d="M9 18 25 11l15 6-1 17-15 7-15-7z"/><path d="M9 18l15 6 16-7M24 24v17M17 14.500l15 6"/></svg>';
/** tipoItem: o tipo, ou o item inteiro (o documento mostra o nome e o rosto de quem é). */
export function miniaturaDe(tipoItem, { nome } = {}) {
  if (typeof tipoItem === 'object') tipoItem = fotoDoItem(tipoItem);
  const no = el('span.miniatura', { 'aria-hidden': 'true', title: '' }); no.innerHTML = EMBRULHO;
  const pintar = (url) => { if (url) no.replaceChildren(el('img', { src: url, alt: '', draggable: false })); }; if (jaTem.has(tipoItem)) { pintar(jaTem.get(tipoItem)); return no; }
  miniaturas ??= import('../render/miniaturas.js').catch(() => null); miniaturas.then((m) => m?.miniatura?.(tipoItem)).then((u) => { if (u) jaTem.set(tipoItem, u); pintar(u); }).catch(() => {}); return no;
}
/** Primeira letra maiúscula. */
export const maiuscula = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
