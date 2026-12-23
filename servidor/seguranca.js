// Quem pode falar com o servidor e com que cabeçalhos ele responde.
// O jogo é só deste computador: nome de outro site apontado para cá (DNS rebinding) e página de fora não entram.

/** O navegador só roda o que veio daqui. blob: e data: são das miniaturas desenhadas na hora e dos operários. */
export const CSP = [
  "default-src 'self'", "script-src 'self'", "worker-src 'self' blob:", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "media-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self' data: blob:",
  "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ');

export const CABECALHOS = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=()',
};

export const nomesDaCasa = (porta) => [`127.0.0.1:${porta}`, `localhost:${porta}`];

/** O pedido é para este servidor, pelo nome certo? */
export const hostCerto = (req, porta) => nomesDaCasa(porta).includes(req.headers.host);

/** O pedido vem do próprio jogo? Navegador sempre manda Origin ou Sec-Fetch-Site ao gravar; programa local não manda nenhum dos dois. */
export function origemCerta(req, porta) {
  const { origin } = req.headers; const lugar = req.headers['sec-fetch-site'];
  if (lugar !== undefined && lugar !== 'same-origin' && lugar !== 'none') return false;
  return origin === undefined || nomesDaCasa(porta).some((n) => origin === `http://${n}`);
}

/** Erro com código de resposta e frase que pode aparecer para o jogador. */
export class ErroDePedido extends Error { constructor(codigo, texto) { super(texto); this.codigo = codigo; } }
