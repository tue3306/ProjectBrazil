// Teclado, mouse e controle. Traduz tecla em ação com nome; quem decide o que a ação faz é a Tela.
// Tudo pode ser remapeado (ajustes.teclas = { acao: [códigos] }). Códigos: KeyboardEvent.code, 'Mouse0'..'Mouse4', 'RodaCima', 'RodaBaixo', 'Pad0'..'Pad16'.
import { t, temTexto } from '../core/texto.js';

/** [grupo, ação, teclas padrão, teclas do controle]. Ações do mesmo grupo (ou do grupo comum) não podem dividir a mesma tecla. */
export const ACOES = [
  ['andar', 'frente', ['KeyW', 'ArrowUp'], []], ['andar', 'tras', ['KeyS', 'ArrowDown'], []], ['andar', 'esquerda', ['KeyA', 'ArrowLeft'], []], ['andar', 'direita', ['KeyD', 'ArrowRight'], []],
  ['andar', 'correr', ['ShiftLeft', 'ShiftRight'], ['Pad10']], ['andar', 'agachar', ['KeyC', 'ControlLeft'], ['Pad1']], ['andar', 'andar_sozinho', ['Backquote'], []], ['andar', 'girar_esq', ['KeyQ'], ['Pad4']], ['andar', 'girar_dir', ['KeyR'], ['Pad5']], ['andar', 'aproximar', ['PageUp'], []], ['andar', 'afastar', ['PageDown'], []], ['andar', 'nomes', ['AltLeft'], []],
  ['maos', 'usar', ['KeyE', 'Enter'], ['Pad0']], ['maos', 'opcoes', ['KeyX'], ['Pad3']], ['maos', 'golpear', ['Mouse0'], ['Pad7']], ['maos', 'mirar', ['Mouse2'], ['Pad6']], ['maos', 'empurrar', ['Space'], ['Pad11']], ['maos', 'golpe_forte', ['Mouse1', 'KeyY'], []], ['maos', 'chutar', ['KeyL'], []], ['maos', 'recuar', ['KeyN'], []], ['maos', 'recarregar', ['KeyT'], ['Pad2']], ['maos', 'lanterna', ['KeyF'], ['Pad12']], ['maos', 'soltar', ['KeyG'], []], ['maos', 'dormir', ['KeyZ'], []], ['maos', 'veiculo', ['KeyV'], ['Pad13']],
  ['maos', 'arma_antes', ['RodaCima'], []], ['maos', 'arma_depois', ['RodaBaixo'], []],
  ['maos', 'atalho1', ['Digit1', 'Numpad1'], ['Pad14']], ['maos', 'atalho2', ['Digit2', 'Numpad2'], ['Pad15']], ['maos', 'atalho3', ['Digit3', 'Numpad3'], []], ['maos', 'atalho4', ['Digit4', 'Numpad4'], []], ['maos', 'atalho5', ['Digit5', 'Numpad5'], []],
  ['telas', 'itens', ['Tab', 'KeyI'], ['Pad8']], ['telas', 'corpo', ['KeyH'], []], ['telas', 'fabricar', ['KeyK'], []], ['telas', 'obra', ['KeyB'], []], ['telas', 'mapa', ['KeyM'], []], ['telas', 'celular', ['Digit6', 'Numpad6'], []], ['telas', 'caderno', ['KeyJ'], []], ['telas', 'grupo', ['KeyU'], []], ['telas', 'ordens', ['KeyO'], []],
  ['tempo', 'pausa', ['KeyP', 'Escape'], ['Pad9']], ['tempo', 'mais_rapido', ['Equal', 'NumpadAdd'], []], ['tempo', 'mais_devagar', ['Minus', 'NumpadSubtract'], []], ['tempo', 'tela_cheia', ['F11'], []], ['tempo', 'depuracao', ['F3'], []],
  ['volante', 'freio_mao', ['Space'], ['Pad0']], ['volante', 'buzina', ['KeyG'], ['Pad11']], ['volante', 'farol', ['KeyF'], ['Pad12']], ['volante', 'motor', ['KeyE'], ['Pad2']], ['volante', 'dormir_veiculo', ['KeyZ'], []], ['volante', 'sair_veiculo', ['KeyV'], ['Pad13']], ['volante', 'painel_veiculo', ['KeyX'], ['Pad3']],
];
export const GRUPOS = ['andar', 'maos', 'telas', 'tempo', 'volante'];
/** Esc fecha tudo e não pode sair da pausa: sem isso daria para ficar preso numa tela. */
const FIXAS = { pausa: 'Escape' }; const CONTINUAS = new Set(['nomes', 'frente', 'tras', 'esquerda', 'direita', 'correr', 'golpear', 'mirar', 'freio_mao']);
/** Dois grupos disputam tecla? A pé e ao volante nunca acontecem juntos. */
const disputa = (a, b) => !((a === 'volante' && b === 'maos') || (a === 'maos' && b === 'volante'));

const NOMES = { Space: 'Espaço', ShiftLeft: 'Shift', ShiftRight: 'Shift dir.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl dir.', AltLeft: 'Alt', AltRight: 'Alt Gr', Tab: 'Tab', Escape: 'Esc', Enter: 'Enter', NumpadEnter: 'Enter num.', Backspace: 'Apagar', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'Pg ↑', PageDown: 'Pg ↓', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', CapsLock: 'Caps', Equal: '+', Minus: '−', NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num ,', Backquote: '\'', Mouse0: 'Botão esq.', Mouse1: 'Botão do meio', Mouse2: 'Botão dir.', Mouse3: 'Botão 4', Mouse4: 'Botão 5', RodaCima: 'Roda ↑', RodaBaixo: 'Roda ↓' };
const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Voltar', 'Início', 'L3', 'R3', 'Direcional ↑', 'Direcional ↓', 'Direcional ←', 'Direcional →', 'Guia'];
let teclado = null; if (typeof navigator !== 'undefined') navigator.keyboard?.getLayoutMap?.().then((m) => { teclado = m; }).catch(() => {});
export function nomeDaTecla(codigo) { if (!codigo) return ''; if (NOMES[codigo]) return NOMES[codigo]; if (codigo.startsWith('Pad')) return PAD[+codigo.slice(3)] ?? codigo; if (codigo.startsWith('Digit')) return codigo.slice(5); if (codigo.startsWith('Numpad')) return `Num ${codigo.slice(6)}`; const l = teclado?.get(codigo); if (l) return l.toUpperCase(); return codigo.startsWith('Key') ? codigo.slice(3) : codigo; }
/** O nome novo de uma ação (tela.tecla.*) vale mais que o antigo. */
export const nomeDaAcao = (id) => (temTexto(`tela.tecla.${id}`) ? t(`tela.tecla.${id}`) : temTexto(`tela.acao.${id}`) ? t(`tela.acao.${id}`) : id);
/** Junta o padrão com o que o jogador mudou, jogando fora o que não for tecla. */
export function montarTeclas(minhas = {}, controle = false) { const m = {}; for (const [, id, tk, pad] of ACOES) { const k = controle ? `pad_${id}` : id; const l = Array.isArray(minhas?.[k]) ? minhas[k].filter((c) => typeof c === 'string' && /^[A-Za-z0-9]{2,20}$/.test(c)).slice(0, 2) : null; m[id] = l ?? (controle ? pad : tk); if (!controle && FIXAS[id] && !m[id].includes(FIXAS[id])) m[id] = [...m[id].slice(0, 1), FIXAS[id]]; } return m; }
/** Quem já usa esta tecla de um jeito que atrapalharia a ação? Devolve os ids. */
export function conflitos(mapa, acao, codigo) { const g = ACOES.find((a) => a[1] === acao)?.[0]; return ACOES.filter(([gr, id]) => id !== acao && disputa(g, gr) && mapa[id]?.includes(codigo)).map((a) => a[1]); }

export class Entrada {
  /** dono: { acao(id, evento) no apertar, soltou(id, segundos), bruto(evento) → true se já tratou, noMundo(alvo) → o ponteiro está no jogo?, usarControleNaTela(dx, dy, botão), modoDoControle() → 'mundo' | 'tela' | 'obra' (a alavanca anda, os botões são do painel), jogando() } */
  constructor(dono, ajustes) { this.dono = dono; this.ajustes = ajustes; this.apertadas = new Map(); this.mouse = { x: innerWidth / 2, y: innerHeight / 2, mexeu: 0, dentro: false }; this.eixo = { x: 0, y: 0 }; this.miraPad = null; this.padAntes = []; this.usandoPad = false; this.gravando = null; this.remapear(); this.#ouvir(); }
  remapear() { this.teclas = montarTeclas(this.ajustes.teclas); this.pad = montarTeclas(this.ajustes.teclas, true); this.porCodigo = new Map(); for (const mapa of [this.teclas, this.pad]) for (const [id, l] of Object.entries(mapa)) for (const c of l) { let v = this.porCodigo.get(c); if (!v) this.porCodigo.set(c, (v = [])); if (!v.includes(id)) v.push(id); } this.soltarTudo(); }
  /** Primeira tecla da ação, para escrever na tela. */
  nome(id) { const l = this.usandoPad && this.pad[id]?.length ? this.pad[id] : this.teclas[id]; return nomeDaTecla(l?.[0]); }
  segurando(id) { return this.apertadas.has(id); }
  /** Há quantos segundos está apertada (0 se não está). */
  ha(id) { const q = this.apertadas.get(id); return q === undefined ? 0 : (performance.now() - q) / 1000; }
  soltarTudo() { for (const id of [...this.apertadas.keys()]) this.#soltar(id); }
  /** Próxima tecla apertada vai para fn(codigo) em vez de agir. fn(null) se Esc. */
  gravar(fn) { this.gravando = fn; }
  /** A ação vale agora? A pé e ao volante a mesma tecla faz coisas diferentes. */
  #serve(id) { const g = ACOES.find((a) => a[1] === id)[0]; const volante = this.dono.aoVolante?.(); return volante ? !(g === 'maos' && !id.startsWith('atalho')) : g !== 'volante'; }
  #apertar(codigo, e) { let usou = false; for (const id of this.porCodigo.get(codigo) || []) { if (!this.#serve(id)) continue; if (!this.apertadas.has(id)) { this.apertadas.set(id, performance.now()); this.dono.acao(id, e); } usou = true; } return usou; }
  #soltar(id) { const q = this.apertadas.get(id); if (q === undefined) return; this.apertadas.delete(id); this.dono.soltou(id, (performance.now() - q) / 1000); }
  #soltarCodigo(codigo) { for (const id of this.porCodigo.get(codigo) || []) if (this.apertadas.has(id)) this.#soltar(id); }
  #ouvir() {
    const escrevendo = (e) => e.target?.matches?.('input:not([type=range]),textarea,[contenteditable]'); this.solta = []; const em = (alvo, nome, fn, o) => { alvo.addEventListener(nome, fn, o); this.solta.push(() => alvo.removeEventListener(nome, fn, o)); };
    em(window, 'keydown', (e) => {
      if (this.gravando) { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; const fn = this.gravando; this.gravando = null; fn(e.code === 'Escape' ? null : e.code); return; } this.ctrl = e.ctrlKey; this.usandoPad = false; if (escrevendo(e)) { if (e.key === 'Escape') { e.target.blur(); e.preventDefault(); } return; }
      /* Alt segurado mostra os nomes em volta: ele e o que se aperta junto continuam valendo, sem abrir o menu do navegador */ const alt = this.porCodigo.get('AltLeft')?.includes('nomes') || this.segurando('nomes'); if (e.metaKey || (e.altKey && !alt) || (e.altKey && ['F4', 'Tab', 'Space'].includes(e.code))) return; if (['AltLeft', 'AltRight'].includes(e.code)) { e.preventDefault(); if (!e.repeat && this.dono.jogando()) this.#apertar(e.code, e); return; } if (this.dono.bruto(e)) { e.preventDefault(); return; } if (e.repeat) { if (this.porCodigo.has(e.code)) e.preventDefault(); return; } if (this.dono.jogando() || ['F3', 'F11'].includes(e.code)) { if (this.#apertar(e.code, e) || e.ctrlKey || e.code === 'Tab') e.preventDefault(); }
    }, true);
    em(window, 'keyup', (e) => { this.ctrl = e.ctrlKey; if (e.code === 'AltLeft') e.preventDefault(); this.#soltarCodigo(e.code); }, true); em(window, 'blur', () => { this.ctrl = false; this.soltarTudo(); });
    // Ctrl+W fecha a aba e nenhum jogo consegue impedir: se o Ctrl está apertado no meio do jogo, o navegador pergunta antes.
    em(window, 'beforeunload', (e) => { if (this.ctrl && this.dono.jogando()) e.preventDefault(); });
    em(window, 'pointermove', (e) => { const m = this.mouse; if (Math.abs(e.clientX - m.x) + Math.abs(e.clientY - m.y) > 1) { m.mexeu = performance.now(); if (this.usandoPad && Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.usandoPad = false; } m.x = e.clientX; m.y = e.clientY; m.dentro = this.dono.noMundo(e.target); });
    em(window, 'pointerdown', (e) => { if (this.gravando) { const fn = this.gravando; this.gravando = null; e.preventDefault(); e.stopPropagation(); fn(`Mouse${e.button}`); return; } this.usandoPad = false; this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (!this.dono.noMundo(e.target)) return; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); this.mouse.dentro = true; if (this.dono.bruto(e)) return; if (this.dono.jogando() && this.#apertar(`Mouse${e.button}`, e)) e.preventDefault(); }, true);
    em(window, 'pointerup', (e) => this.#soltarCodigo(`Mouse${e.button}`), true); em(window, 'contextmenu', (e) => { if (!escrevendo(e)) e.preventDefault(); }); em(window, 'auxclick', (e) => e.preventDefault());
    em(window, 'wheel', (e) => { const c = e.deltaY < 0 ? 'RodaCima' : 'RodaBaixo'; if (this.gravando) { const fn = this.gravando; this.gravando = null; e.preventDefault(); fn(c); return; } if (e.ctrlKey) e.preventDefault(); if (!this.dono.noMundo(e.target) || !this.dono.jogando() || !e.deltaY) return; e.preventDefault(); /* Ctrl e roda: chega perto e afasta */ if (e.ctrlKey) { this.dono.acao(e.deltaY < 0 ? 'aproximar' : 'afastar', e); return; } if (this.dono.aoVolante?.()) { this.dono.acao(e.deltaY < 0 ? 'aproximar' : 'afastar', e); return; } for (const id of this.porCodigo.get(c) || []) if (this.#serve(id)) this.dono.acao(id, e); }, { passive: false, capture: true });
  }
  /** Direção pedida, no jeito da tela: x para a direita, y para cima. Tamanho até 1. */
  direcao() { let x = (this.segurando('direita') ? 1 : 0) - (this.segurando('esquerda') ? 1 : 0), y = (this.segurando('frente') ? 1 : 0) - (this.segurando('tras') ? 1 : 0); const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } if (!x && !y && (this.eixo.x || this.eixo.y)) return { ...this.eixo }; return { x, y }; }
  /** Lê o controle. Chame uma vez por quadro. */
  quadro(dt) {
    let p = null; for (const g of navigator.getGamepads?.() || []) if (g?.connected && g.buttons.length > 9) { p = g; break; } if (!p) { this.eixo.x = this.eixo.y = 0; this.miraPad = null; return; }
    const zona = (x, y, m = 0.22) => { const n = Math.hypot(x, y); if (n < m) return [0, 0]; const k = Math.min(1, (n - m) / (1 - m)) / n; return [x * k, y * k]; }; const [ex, ey] = zona(p.axes[0] || 0, p.axes[1] || 0), [mx, my] = zona(p.axes[2] || 0, p.axes[3] || 0, 0.3); this.eixo.x = ex; this.eixo.y = -ey; this.miraPad = mx || my ? { x: mx, y: -my } : null; if (ex || ey || mx || my) this.usandoPad = true;
    const modo = this.dono.modoDoControle?.() ?? (this.dono.jogando() ? 'mundo' : 'tela'), naTela = modo !== 'mundo'; if (modo === 'tela') { this.eixo.x = this.eixo.y = 0; this.miraPad = null; const agora = performance.now(); const dx = Math.abs(ex) > 0.6 ? Math.sign(ex) : 0, dy = Math.abs(ey) > 0.6 ? Math.sign(ey) : 0; if ((dx || dy) && agora > (this.proximoPad || 0)) { this.proximoPad = agora + 190; this.dono.usarControleNaTela(dx, dx ? 0 : dy); } else if (!dx && !dy) this.proximoPad = 0; }
    p.buttons.forEach((b, i) => { const antes = this.padAntes[i], agora = b.pressed || b.value > 0.5; if (antes === agora) return; this.padAntes[i] = agora; if (agora) this.usandoPad = true; const c = `Pad${i}`; if (!agora) return this.#soltarCodigo(c); if (this.gravando) { const fn = this.gravando; this.gravando = null; fn(c); return; } if (naTela) this.dono.usarControleNaTela(i === 15 ? 1 : i === 14 ? -1 : 0, i === 13 ? 1 : i === 12 ? -1 : 0, i); else this.#apertar(c, null); });
  }
  desligar() { for (const f of this.solta) f(); this.solta = []; }
}
export { CONTINUAS };
