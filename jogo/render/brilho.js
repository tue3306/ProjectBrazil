// Controle de brilho do jogo. Ajuste guardado: `brilho`, de 0,7 a 1,4, padrão 1. Levanta ou baixa a sombra sem estourar o que já é claro.
export const BRILHO_MIN = 0.7, BRILHO_MAX = 1.4, BRILHO_PADRAO = 1;
let atual = BRILHO_PADRAO;
/** O valor do ajuste vira expoente. Abaixo de 1 a descida é mais mansa: com a conta cheia, a noite sem lua sumia no preto. */
const expoente = (v) => (v < 1 ? 1 - (1 - v) * 0.5 : v);
/** Uniforme lido pelo acabamento da imagem (pos.js). */
export const BRILHO = { value: expoente(atual) };
/** Recebe o valor do ajuste e vale no quadro seguinte. Devolve o valor aceito (fora da faixa, encosta no limite; texto estragado volta ao padrão). */
export function definirBrilho(v) { const n = Number(v); atual = Number.isFinite(n) && n > 0 ? Math.min(BRILHO_MAX, Math.max(BRILHO_MIN, n)) : BRILHO_PADRAO; BRILHO.value = expoente(atual); return atual; }
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), tela = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
/** Cor de tela [r, g, b] de 0 a 255 como ela aparece com aquele brilho: a mesma conta do jogo. */
export const comBrilho = (cor, v = atual) => cor.map((c) => Math.round(255 * Math.min(1, tela(linear(c / 255) ** (1 / expoente(v))))));
/** Desenha no canvas a imagem de referência do ajuste: beco à noite com três portas, da mais visível à quase sumida.
    Certo é enxergar a do meio com folga e a da direita só como sombra. Chame de novo a cada mudança do controle. */
export function pintarReferencia(canvas, v = atual) {
  const g = canvas.getContext('2d'), L = canvas.width, A = canvas.height; if (!g || !L || !A) return; const cor = (c) => `rgb(${comBrilho(c, v).join(',')})`; const chao = A * 0.8;
  g.fillStyle = cor([20, 25, 35]); g.fillRect(0, 0, L, chao); g.fillStyle = cor([15, 19, 27]); g.fillRect(0, chao, L, A - chao); // parede e chão no azul da noite
  g.fillStyle = cor([17, 21, 30]); const h = Math.max(4, A / 17), w = h * 2.3; for (let y = 0, i = 0; y < chao; y += h, i++) for (let x = i % 2 ? -w / 2 : 0; x < L; x += w) { g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, Math.min(h, chao - y)); }
  [[58, 66, 78], [36, 43, 55], [26, 32, 43]].forEach((c, i) => { const pw = L * 0.15, ph = A * 0.56, x = L * (0.2 + i * 0.3) - pw / 2, y = chao - ph; g.fillStyle = cor(c.map((q) => q * 0.72)); g.fillRect(x - pw * 0.08, y - pw * 0.08, pw * 1.16, ph + pw * 0.08); g.fillStyle = cor(c); g.fillRect(x, y, pw, ph); g.fillStyle = cor(c.map((q) => q * 0.84)); for (const k of [0.1, 0.55]) g.fillRect(x + pw * 0.16, y + ph * k, pw * 0.68, ph * 0.34); g.fillStyle = cor(c.map((q) => Math.min(255, q * 1.45))); g.fillRect(x + pw * 0.82, y + ph * 0.5, pw * 0.07, pw * 0.07); });
}
