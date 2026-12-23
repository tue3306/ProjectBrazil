// O boneco 3D da tela do corpo: a pessoa como ela está no mundo, com etiquetas que apontam a parte ferida e partes que se clicam.
// Usa render/retrato.js. Se ele não abrir (sem placa de vídeo, por exemplo), quem chama continua com o desenho a nanquim.
import { t, el, casar, escrever } from './comum.js';

/** parte → [osso de saída, osso de chegada, quanto do caminho, raio do clique em metros] */
const ONDE = {
  cabeca: ['cabeca', 'cabelo', 0.7, 0.12], pescoco: ['pescoco', 'cabeca', 0.4, 0.05], torax: ['peito', 'pescoco', 0.45, 0.13], abdome: ['quadril', 'peito', 0.45, 0.12], braco_e: ['braco_e', 'mao_e', 0.42, 0.075], braco_d: ['braco_d', 'mao_d', 0.42, 0.075], mao_e: ['mao_e', 'dedos_e', 0.8, 0.065], mao_d: ['mao_d', 'dedos_d', 0.8, 0.065],
  coxa_e: ['coxa_e', 'canela_e', 0.5, 0.09], coxa_d: ['coxa_d', 'canela_d', 0.5, 0.09], perna_e: ['canela_e', 'pe_e', 0.5, 0.075], perna_d: ['canela_d', 'pe_d', 0.5, 0.075], pe_e: ['pe_e', 'pe_e', 0, 0.075], pe_d: ['pe_d', 'pe_d', 0, 0.075],
};
const SVG = 'http://www.w3.org/2000/svg'; const DE_LADO = 0.3;
/** Só o que muda o boneco entra na conta: sangue e sujeira em passos, para não remontar o corpo a cada respingo. */
const cara = (ap = {}) => JSON.stringify([ap.sexo, ap.altura, ap.massa, ap.pele, ap.cabelo, ap.barba, ap.roupas, ap.faltando, ap.feridas, Math.round((ap.sangue || 0) * 8), Math.round((ap.sujeira || 0) * 6), Math.round((ap.molhado || 0) * 4)]);

/** aoTocar(parte), aoFalhar(). O nó tem pintar({ ser, partes, rotulos, escolhida, frente, nomes }), quadro(dt) e fechar(). */
export function boneco({ aoTocar, aoFalhar, aoAbrir }) {
  const tela = el('canvas', { 'aria-hidden': 'true' }), fios = document.createElementNS(SVG, 'svg'), toques = el('div.boneco-toques'), etiquetas = el('div.boneco-etiquetas'); fios.setAttribute('class', 'boneco-fios'); fios.setAttribute('aria-hidden', 'true'); const no = el('div.boneco', { role: 'group', 'aria-label': t('paineis.corpo.figura') }, tela, fios, toques, etiquetas);
  let r = null, morto = false, ossos = null, dado = null, assinatura = '', frente = true, l = 0, a = 0, ultimo = '', arrasto = null; const P = {};
  const falhou = (e) => { if (e) console.error('Boneco:', e); try { r?.fechar?.(); } catch { /* já fechado */ } r = null; aoFalhar?.(); };
  const medir = () => { l = no.clientWidth; a = no.clientHeight; const k = Math.min(1.5, window.devicePixelRatio || 1); const L = Math.round(l * k), A = Math.round(a * k); if (L > 0 && A > 0 && (tela.width !== L || tela.height !== A)) { tela.width = L; tela.height = A; } fios.setAttribute('viewBox', `0 0 ${Math.max(1, l)} ${Math.max(1, a)}`); ultimo = ''; };
  const vigia = new ResizeObserver(medir); vigia.observe(no);
  Promise.all([import('../../render/retrato.js'), import('../../render/gente_ossos.js')]).then(([m, o]) => { if (morto) return; ossos = o.O; medir(); r = new m.Retrato(tela); vestir(); r.ang = r.alvoAng = frente ? DE_LADO : DE_LADO + Math.PI; aoAbrir?.(); }).catch((e) => { if (!morto) falhou(e); });
  function vestir() { if (!r || !dado) return; const c = cara(dado.ser.aparencia); if (c === assinatura) return; assinatura = c; r.mostrar(dado.ser.aparencia, 'parado', { quadro: 'corpo' }); }
  /** Ponto do mundo do estúdio → ponto da folha, em pixels. */
  function projetar(x, y, z) { const v = r.cam.matrixWorldInverse.elements, p = r.cam.projectionMatrix.elements; const X = v[0] * x + v[4] * y + v[8] * z + v[12], Y = v[1] * x + v[5] * y + v[9] * z + v[13], Z = v[2] * x + v[6] * y + v[10] * z + v[14]; const w = -Z; return [((p[0] * X) / w * 0.5 + 0.5) * l, (0.5 - (p[5] * Y) / w * 0.5) * a, ((p[5] / w) * a) / 2]; }
  function situar() {
    const j = r.c?.esq?.P; if (!j) return false; let c = ''; for (const id in ONDE) { const [de, ate, k, raio] = ONDE[id], m = ossos[de] * 3, n = ossos[ate] * 3; const [x, y, esc] = projetar(j[m] + (j[n] - j[m]) * k, j[m + 1] + (j[n + 1] - j[m + 1]) * k, j[m + 2] + (j[n + 2] - j[m + 2]) * k); if (!Number.isFinite(x + y + esc)) return false; /* a figura ainda não tem tamanho */ const q = (P[id] ??= {}); q.x = x; q.y = y; q.r = Math.max(13, raio * esc); c += `${Math.round(x)},${Math.round(y)};`; } if (c === ultimo) return false; ultimo = c; return true;
  }
  function pintarToques() {
    const nomes = dado?.nomes || {}; casar(toques, Object.keys(ONDE).filter((id) => P[id]), (id) => id, (id) => el('button.toque', { type: 'button', onclick: () => aoTocar?.(id), dataset: { parte: id } }), (n, id) => { const q = P[id]; n.style.transform = `translate(${(q.x - q.r).toFixed(1)}px, ${(q.y - q.r).toFixed(1)}px)`; n.style.width = n.style.height = `${(q.r * 2).toFixed(1)}px`; n.classList.toggle('escolhido', dado?.escolhida === id); n.setAttribute('aria-pressed', dado?.escolhida === id); const nome = nomes[id] || id; if (n.__n !== nome) { n.__n = nome; n.setAttribute('aria-label', nome); n.title = nome; } });
    // Etiquetas em duas colunas, cada uma do lado da parte que aponta, sem uma cobrir a outra.
    const rs = (dado?.rotulos || []).map((q, i) => ({ ...q, chave: `${q.parte}${i}` })).filter((q) => P[q.parte]); const alto = Math.max(26, (etiquetas.firstElementChild?.offsetHeight || 26) + 6);
    for (const lado of [-1, 1]) { const col = rs.filter((q) => (P[q.parte].x < l / 2 ? -1 : 1) === lado).sort((x, y) => P[x.parte].y - P[y.parte].y); let y = 4; for (const q of col) { q.lado = lado; q.y = Math.max(y, P[q.parte].y - alto / 2); y = q.y + alto; } const passa = y - a; if (passa > 0) for (const q of col) q.y -= Math.min(passa, q.y); }
    casar(etiquetas, rs, (q) => q.chave, () => el('button.rotulo-ferida', { type: 'button', onclick: (e) => aoTocar?.(e.currentTarget.__d.parte) }), (n, q) => { escrever(n, q.texto); n.className = `rotulo-ferida ${q.tom || ''} ${q.lado < 0 ? 'esq' : 'dir'}`; n.style.top = `${q.y.toFixed(1)}px`; n.setAttribute('aria-label', `${nomes[q.parte] || q.parte}: ${q.texto}`); });
    const xs = Object.values(P), esq = Math.min(...xs.map((q) => q.x - q.r)), dir = Math.max(...xs.map((q) => q.x + q.r)); fios.innerHTML = rs.map((q, i) => { const p = P[q.parte], n = etiquetas.children[i], w = n?.offsetWidth || 60; const fora = Math.max(26, l * 0.05); const x0 = q.lado < 0 ? Math.max(4, esq - fora - w) : Math.min(l - w - 4, dir + fora); if (n) n.style.left = `${x0.toFixed(0)}px`; const x = q.lado < 0 ? x0 + w - 2 : x0 + 2; return `<path class="${q.tom || ''}" d="M${x.toFixed(0)} ${(q.y + alto / 2 - 3).toFixed(0)}L${(p.x + q.lado * p.r * 0.55).toFixed(1)} ${p.y.toFixed(1)}"/><circle class="${q.tom || ''}" cx="${(p.x + q.lado * p.r * 0.55).toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.4"/>`; }).join('');
  }
  no.pintar = (d) => { dado = d; if (d.frente !== frente) { frente = d.frente; r?.girar(frente ? -Math.PI : Math.PI); } try { vestir(); } catch (e) { return falhou(e); } ultimo = ''; };
  no.quadro = (dt) => { if (!r || !l || !a) return; try { r.quadro(dt); if (situar()) pintarToques(); } catch (e) { falhou(e); } };
  no.fechar = () => { morto = true; vigia.disconnect(); try { r?.fechar?.(); } catch { /* já fechado */ } r = null; };
  no.focar = (id) => toques.querySelector(`[data-parte="${id}"]`)?.focus({ preventScroll: true });
  // Arrastar gira; um toque curto continua sendo um clique na parte.
  no.addEventListener('pointerdown', (e) => { if (e.button === 0) arrasto = { x: e.clientX, andou: 0 }; }); no.addEventListener('pointermove', (e) => { if (!arrasto || !(e.buttons & 1)) { arrasto = null; return; } const d = e.clientX - arrasto.x; arrasto.x = e.clientX; arrasto.andou += Math.abs(d); if (arrasto.andou > 5) r?.girar(d * 0.012); });
  no.addEventListener('click', (e) => { if (arrasto?.andou > 5) { e.stopPropagation(); e.preventDefault(); } arrasto = null; }, true); no.addEventListener('pointerleave', () => { arrasto = null; });
  Object.defineProperty(no, 'vivo', { get: () => !!r }); return no;
}
