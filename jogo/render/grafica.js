// A gráfica: ferramentas para desenhar embalagem, rótulo, capa e cartaz como saem da impressora, e depois gastar o papel. Tudo em milímetros, y para baixo.
// Jeito da casa: mercadinho brasileiro, cor chapada, nome grande que se lê de longe, uma figura que diz o que é, e o miúdo de sempre (peso, código de barras, letrinha). Só nomes inventados.
export const LETRA = '"Plex", "Segoe UI", Arial, sans-serif';
const MIUDO = ['INDÚSTRIA BRASILEIRA', 'CONSERVE EM LUGAR SECO E FRESCO', 'LOTE E VALIDADE: VIDE EMBALAGEM', 'MANTENHA FORA DO ALCANCE DE CRIANÇAS', 'FABRICADO NO INTERIOR DE GOIÁS', 'ATENDIMENTO AO CONSUMIDOR: ESCREVA', 'NÃO ABRA COM O AR ÚMIDO', 'EMBALAGEM RECICLÁVEL', 'PRODUTO SEM VALOR COMERCIAL SEPARADO', 'CONFIRA O LACRE ANTES DE USAR'];
export const mix = (a, b, t) => { const q = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); const x = q(a), y = q(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
export const escura = (c, t = 0.4) => mix(c, '#0c0806', t), clara = (c, t = 0.4) => mix(c, '#fff6e0', t);

export class Grafica {
  constructor(ctx, w, h, nome = '') { this.c = ctx; this.w = w; this.h = h; let a = 7; for (const q of nome) a = (Math.imul(a, 31) + q.charCodeAt(0)) >>> 0; this.a = a || 1; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
  /** Acaso com semente do nome: a mesma embalagem sai sempre igual. */
  s() { this.a = (this.a + 0x6d2b79f5) >>> 0; let t = Math.imul(this.a ^ (this.a >>> 15), this.a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  entre(x, y) { return x + (y - x) * this.s(); }
  /** Cor, ou lista de cores para um degradê em pé. */
  tinta(cor, x = 0, y = 0, w = this.w, h = this.h, deitado) { if (!Array.isArray(cor)) return cor; const g = deitado ? this.c.createLinearGradient(x, y, x + w, y) : this.c.createLinearGradient(x, y, x, y + h); cor.forEach((k, i) => g.addColorStop(i / (cor.length - 1), k)); return g; }
  fundo(cor, deitado) { this.c.fillStyle = this.tinta(cor, 0, 0, this.w, this.h, deitado); this.c.fillRect(0, 0, this.w, this.h); return this; }
  bloco(x, y, w, h, cor, r = 0) { const { c } = this; c.fillStyle = this.tinta(cor, x, y, w, h); c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); return this; }
  moldura(x, y, w, h, cor, linha = 0.5, r = 0) { const { c } = this; c.strokeStyle = cor; c.lineWidth = linha; c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke(); return this; }
  roda(x, y, r, cor, r2 = r, giro = 0) { const { c } = this; c.fillStyle = this.tinta(cor, x - r, y - r2, r * 2, r2 * 2); c.beginPath(); c.ellipse(x, y, r, r2, giro, 0, 7); c.fill(); return this; }
  aro(x, y, r, cor, linha = 0.6, r2 = r) { const { c } = this; c.strokeStyle = cor; c.lineWidth = linha; c.beginPath(); c.ellipse(x, y, r, r2, 0, 0, 7); c.stroke(); return this; }
  /** Desenho livre por caminho de SVG, na escala e lugar dados. */
  forma(d, cor, { x = 0, y = 0, e = 1, ey = e, giro = 0, linha, alfa = 1 } = {}) { const { c } = this; c.save(); c.translate(x, y); c.rotate(giro); c.scale(e, ey); c.globalAlpha *= alfa; const p = new Path2D(d); if (linha) { c.strokeStyle = cor; c.lineWidth = linha / Math.abs(e); c.stroke(p); } else { c.fillStyle = Array.isArray(cor) ? this.tinta(cor, -1, -1, 2, 2) : cor; c.fill(p); } c.restore(); return this; }
  /** Texto com o meio (ou a ponta) em x e a linha de base em y. t: altura da letra. larg: aperta para caber. */
  texto(s, x, y, t, { cor = '#1b1815', peso = 700, alinha = 'center', larg = 0, estica = 1, contorno, linha = t * 0.14, giro = 0, inclina = 0, espaco = 0, sombra } = {}) {
    const { c } = this; c.save(); c.translate(x, y); if (giro) c.rotate(giro); if (inclina) c.transform(1, 0, -inclina, 1, 0, 0); c.font = `${peso} ${t * 10}px ${LETRA}`; c.letterSpacing = `${espaco * 10}px`; c.textAlign = alinha; let q = estica * 0.1; const m = c.measureText(s).width; if (larg && m * q > larg) q = larg / m; c.scale(q, 0.1);
    if (sombra) { c.fillStyle = sombra; c.fillText(s, t * 0.7, t * 0.7); } if (contorno) { c.strokeStyle = contorno; c.lineWidth = linha * 20; c.strokeText(s, 0, 0); } c.fillStyle = Array.isArray(cor) ? (() => { const g = c.createLinearGradient(0, -t * 7.5, 0, 0); cor.forEach((k, i) => g.addColorStop(i / (cor.length - 1), k)); return g; })() : cor; c.fillText(s, 0, 0); c.restore(); return this;
  }
  /** Linhas miúdas de verdade, das que ninguém lê. */
  letrinhas(x, y, larg, n, { t = 1.5, cor = '#4a443a', passo = t * 1.35, alinha = 'left' } = {}) { const k = (this.s() * MIUDO.length) | 0; for (let i = 0; i < n; i++) this.texto(MIUDO[(k + i) % MIUDO.length], alinha === 'center' ? x + larg / 2 : x, y + i * passo, t, { cor, peso: 500, alinha, larg }); return this; }
  barras(x, y, w, h, papel = '#efe9da') { this.bloco(x - w * 0.06, y - h * 0.08, w * 1.12, h * 1.16, papel); const { c } = this; c.fillStyle = '#15120f'; let p = x; while (p < x + w - 0.2) { const l = [0.35, 0.35, 0.7, 1.05][(this.s() * 4) | 0] * (w / 28); c.fillRect(p, y, Math.min(l, x + w - p), h * 0.82); p += l + [0.35, 0.7][(this.s() * 2) | 0] * (w / 28); } this.texto('7 890' + String((this.a % 90000000) + 10000000), x + w / 2, y + h * 1.0, h * 0.17, { peso: 500, larg: w }); return this; }
  raios(x, y, r, n, cor, dentro = 0) { const { c } = this; c.fillStyle = cor; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = a + Math.PI / n; c.beginPath(); c.moveTo(x + Math.cos(a) * dentro, y + Math.sin(a) * dentro); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); c.lineTo(x + Math.cos(b) * dentro, y + Math.sin(b) * dentro); c.fill(); } return this; }
  /** Estouro de promoção: estrela de muitas pontas. */
  estouro(x, y, r, cor, n = 14, fundo = 0.8) { const { c } = this; c.fillStyle = cor; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, q = i % 2 ? r * fundo : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); return this; }
  /** Onda de cor que atravessa a embalagem: y é a altura média, ate é o lado que ela cobre (h = até embaixo). */
  onda(y, alto, cor, { ate = this.h, voltas = 1, fase = 0 } = {}) { const { c, w } = this; c.fillStyle = this.tinta(cor, 0, Math.min(y, ate), w, Math.abs(ate - y)); c.beginPath(); c.moveTo(0, ate); for (let i = 0; i <= 40; i++) c.lineTo((i / 40) * w, y + Math.sin((i / 40) * Math.PI * 2 * voltas + fase) * alto); c.lineTo(w, ate); c.closePath(); c.fill(); return this; }
  /** Recorta o que fn desenhar num retângulo. */
  dentro(x, y, w, h, fn, r = 0) { const { c } = this; c.save(); c.beginPath(); c.roundRect(x, y, w, h, r); c.clip(); fn(this); c.restore(); return this; }
  /** Volume: clareia de um lado e escurece do outro o que está dentro da elipse. */
  volume(x, y, r, r2 = r, f = 0.5) { const { c } = this; const g = c.createRadialGradient(x - r * 0.35, y - r2 * 0.4, r * 0.05, x, y, r * 1.05); g.addColorStop(0, `rgba(255,250,230,${f * 0.75})`); g.addColorStop(0.45, 'rgba(255,250,230,0)'); g.addColorStop(1, `rgba(10,4,0,${f})`); c.save(); c.beginPath(); c.ellipse(x, y, r, r2, 0, 0, 7); c.clip(); c.fillStyle = g; c.fillRect(x - r, y - r2, r * 2, r2 * 2); c.restore(); return this; }
  /** O tempo por cima do impresso: sol, dedo, dobra, risco, mofo. q de 0 a 1. */
  usado(q = 0.5, { vincos = 3, sangue = 0, umido = 0.4 } = {}) {
    const { c, w, h } = this, m = Math.min(w, h); c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = `rgba(226,208,170,${0.2 * q})`; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) { const x = this.s() * w, y = this.s() * h, r = m * this.entre(0.15, 0.6), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(96,66,34,${0.13 * q})`); g.addColorStop(1, 'rgba(96,66,34,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
    if (this.s() < umido) { const x = this.s() * w, y = h * this.entre(0.6, 1), r = m * this.entre(0.25, 0.45); for (const [k, a] of [[1, 0.35], [0.96, 0.16]]) { c.strokeStyle = `rgba(92,62,30,${a * q})`; c.lineWidth = m * 0.012 * (2 - k); c.beginPath(); for (let i = 0; i <= 40; i++) { const t = (i / 40) * 6.283, R = r * k * (1 + Math.sin(t * 3 + x) * 0.07 + Math.sin(t * 7 + y) * 0.04); c.lineTo(x + Math.cos(t) * R, y + Math.sin(t) * R); } c.stroke(); } }
    c.globalCompositeOperation = 'source-over'; c.lineWidth = m * 0.006;
    for (let i = 0; i < vincos; i++) { const x = this.s() * w, y = this.s() * h, a = this.s() * 6.28, l = m * this.entre(0.2, 0.8); const dx = Math.cos(a) * l, dy = Math.sin(a) * l; c.strokeStyle = `rgba(255,248,226,${0.42 * q})`; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx * 0.5 + this.entre(-3, 3), y + dy * 0.5, x + dx, y + dy); c.stroke(); c.strokeStyle = `rgba(30,18,8,${0.3 * q})`; c.beginPath(); c.moveTo(x + 0.3, y + 0.3); c.quadraticCurveTo(x + dx * 0.5 + 0.3, y + dy * 0.5 + 0.3, x + dx + 0.3, y + dy + 0.3); c.stroke(); }
    c.fillStyle = `rgba(236,226,200,${0.75 * q})`; for (let i = 0; i < 46 * q; i++) { const lado = (this.s() * 4) | 0, p = this.s(), e = this.s() ** 3 * m * 0.07, x = lado === 0 ? e : lado === 1 ? w - e : p * w, y = lado === 2 ? e : lado === 3 ? h - e : p * h; c.beginPath(); c.ellipse(x, y, m * this.entre(0.003, 0.02), m * this.entre(0.003, 0.01), this.s() * 3, 0, 7); c.fill(); }
    if (sangue) for (let i = 0; i < 26 * sangue; i++) { const r = m * this.s() ** 4 * 0.14 + 0.2, x = w * this.entre(0.5, 1.05), y = h * this.entre(0.4, 1.05); c.fillStyle = `rgba(${70 + this.s() * 30},4,4,.88)`; c.beginPath(); c.ellipse(x, y, r, r * this.entre(0.6, 1), this.s() * 3, 0, 7); c.fill(); }
    c.restore(); return this;
  }
}
