// Tinta, papel e mancha: contas de cor e manchas que os painéis usam para desenhar. Sem dado de jogo.
export const escapar = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COR = /^#([0-9a-f]{6})$/i;
export const corSegura = (c, padrao) => (COR.test(c || '') ? c : /^#[0-9a-f]{3}$/i.test(c || '') ? `#${[...c.slice(1)].map((x) => x + x).join('')}` : padrao);
const partes = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const juntar = (p) => `#${p.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
export const misturarCor = (a, b, t) => { const x = partes(a), y = partes(b); return juntar(x.map((v, i) => v + (y[i] - v) * t)); };
export const escurecer = (c, t) => misturarCor(c, '#000000', t);
export const clarear = (c, t, alvo = '#ffffff') => misturarCor(c, alvo, t);
/** Número fixo 0..1 para um texto. */
export function sorte(texto, n = 0) { let h = 2166136261 ^ Math.imul(n + 1, 40503); for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }
/** Mancha irregular com respingos, em SVG. */
export function sujeiraDe(chave, raio, cor, x = 0, y = 0) {
  const n = 13, p = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, r = raio * (0.72 + sorte(chave, i) * 0.38); p.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85]); }
  let d = ''; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; d += i ? `Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}` : `M${m[0].toFixed(1)} ${m[1].toFixed(1)}`; } d += `Q${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)} ${((p[0][0] + p[1][0]) / 2).toFixed(1)} ${((p[0][1] + p[1][1]) / 2).toFixed(1)}Z`;
  let g = `<path d="${d}" fill="${cor}" opacity=".55" transform="translate(${(x * -0.09).toFixed(1)} ${(y * -0.09).toFixed(1)}) scale(1.09)"/><path d="${d}" fill="${cor}" opacity=".8"/>`; for (let i = 0; i < 7; i++) { const a = sorte(chave, i + 30) * 6.283, r = raio * (0.95 + sorte(chave, i + 50) * 0.75); g += `<circle cx="${(x + Math.cos(a) * r).toFixed(1)}" cy="${(y + Math.sin(a) * r).toFixed(1)}" r="${(raio * (0.03 + sorte(chave, i + 70) * 0.09)).toFixed(1)}" fill="${cor}" opacity=".8"/>`; } return g;
}
