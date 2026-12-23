// O nome do jogo: letra de cartaz cor de osso, limpa de longe e gasta de perto. Desenhado uma vez, na nitidez da tela.
import { el } from '../pecas.js';
/** alto: altura da letra em pixels de tela. gasto: 0 inteiro, 1 lixado pelo tempo. */
export function nomeDoJogo(alto = 230, { cor = '#ece8dc', gasto = 1 } = {}) {
  const c = document.createElement('canvas'), pintar = () => { const k = Math.min(2, Math.max(1, devicePixelRatio || 1)) * 1.5, g = c.getContext('2d'), letra = `400 ${alto}px Lambe, Plex, Impact, sans-serif`; g.font = letra; const larg = g.measureText('BRAZIL').width + 8; c.width = Math.round(larg * k); c.height = Math.round(alto * k * 1.02);
  g.scale(k, k); g.font = letra; g.fillStyle = cor; g.fillText('BRAZIL', 2, alto * 0.92); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.globalCompositeOperation = 'destination-out'; const f = alto / 230;
  for (let i = 0; i < 4200 * gasto; i++) { g.globalAlpha = 0.15 + r() * 0.6; g.beginPath(); g.arc(r() * larg, r() * alto, (0.2 + r() ** 7 * 0.9) * f, 0, 7); g.fill(); } for (let i = 0; i < 34 * gasto; i++) { g.globalAlpha = 0.06 + r() * 0.16; g.save(); g.translate(r() * larg, r() * alto); g.rotate(-1.35 + r() * 0.2); g.fillRect(0, 0, (20 + r() * 130) * f, (0.4 + r() * 0.9) * f); g.restore(); } };
  pintar(); /* a letra nasce na abertura do jogo: se demorar, pinta de novo quando ela chega */ if (![...document.fonts].some((f) => f.family === 'Lambe')) { let vezes = 0; const h = setInterval(() => { if ([...document.fonts].some((f) => f.family === 'Lambe') || ++vezes > 100) { clearInterval(h); pintar(); } }, 60); }
  c.className = 'nome-tela'; c.setAttribute('aria-hidden', 'true'); return el('h1.nome-jogo', { 'aria-label': 'ProjectBrazil' }, el('span.nome-cima', { 'aria-hidden': 'true' }, 'PROJECT'), c);
}
