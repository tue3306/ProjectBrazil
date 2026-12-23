// O tear das roupas: cada padrão de pano é desenhado uma vez, em milímetros, e vira duas camadas de textura que o corpo veste.
//   mapa: inclinação da dobra e da costura (rg), luz e sombra pintadas (b), lugar da cor B (a) · cor: o que é impresso por cima da cor da roupa (rgba).
// Cada camada guarda uma peça aberta: em cima frente e costas (ou a perna inteira), embaixo a manga (ou o quadril da calça).
// Os desenhos ficam em roupas_desenhos.js; quem lê as camadas na placa de vídeo é roupas_pintura.js.
import { Grafica } from './grafica.js';
export const LADO = 512; const ALTO = LADO * 0.75, BAIXO = LADO - ALTO, MEIO = LADO / 2;
/** Topo do tronco (altura no corpo, em metros), comprimento da manga, da perna e do quadril na folha, em milímetros. */
export const MEDE = { topo: 1.51, manga: 560, volta: 400, perna: 870, larg: 500, quadril: [1.045, 190] };
/** Os quatro lugares da folha. x0, y0: milímetro do canto; desce: qual eixo aponta para o chão. */
const lugares = (y0) => { const alto = (MEDE.topo - y0) * 1000; return {
  frente: { px: 0, py: 0, pw: MEIO, ph: ALTO, x0: -250, y0: 0, w: 500, h: alto }, costas: { px: MEIO, py: 0, pw: MEIO, ph: ALTO, x0: -250, y0: 0, w: 500, h: alto },
  manga: { px: 0, py: ALTO, pw: LADO, ph: BAIXO, x0: 0, y0: -200, w: MEDE.manga, h: MEDE.volta, deitado: true, voltaY: 400 },
  perna: { px: 0, py: 0, pw: LADO, ph: ALTO, x0: -250, y0: 0, w: 500, h: MEDE.perna, voltaX: 500 },
  quadrilF: { px: 0, py: ALTO, pw: MEIO, ph: BAIXO, x0: -250, y0: 0, w: 500, h: MEDE.quadril[1] }, quadrilC: { px: MEIO, py: ALTO, pw: MEIO, ph: BAIXO, x0: -250, y0: 0, w: 500, h: MEDE.quadril[1] } }; };
const sorteador = (a) => () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const nuvem = (x, y) => { const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const p = h2(a, b), q = h2(a + 1, b), r = h2(a, b + 1), s = h2(a + 1, b + 1); return p + (q - p) * u + (r + (s - r) * u - p - (q - p) * u) * v; };

// ---- dobras: o relevo do pano, em metros --------------------------------------------------------------------------------
/** Uma prega: crista ao longo de uma curva de três pontos, íngreme de um lado e mansa do outro, com um vale largo e raso ao pé (estreito e fundo virava risco de caneta na roupa clara). */
function prega(F, L, [a, b, c], larg, alt, vira = 1) {
  const mx = L.w / L.pw, my = L.h / L.ph, N = 9, P = []; for (let i = 0; i <= N; i++) { const t = i / N, m = 1 - t; P.push([m * m * a[0] + 2 * m * t * b[0] + t * t * c[0], m * m * a[1] + 2 * m * t * b[1] + t * t * c[1]]); }
  const voltas = L.voltaX ? [-L.voltaX, 0, L.voltaX] : L.voltaY ? [-L.voltaY, 0, L.voltaY] : [0]; larg *= 1.25; const R = larg * 3.9;
  for (const vo of voltas) {
    const ox = L.voltaX ? vo : 0, oy = L.voltaY ? vo : 0; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0] + ox); x1 = Math.max(x1, p[0] + ox); y0 = Math.min(y0, p[1] + oy); y1 = Math.max(y1, p[1] + oy); }
    const i0 = Math.max(0, Math.floor((x0 - R - L.x0) / mx)), i1 = Math.min(L.pw - 1, Math.ceil((x1 + R - L.x0) / mx)), j0 = Math.max(0, Math.floor((y0 - R - L.y0) / my)), j1 = Math.min(L.ph - 1, Math.ceil((y1 + R - L.y0) / my)); if (i1 < i0 || j1 < j0) continue;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      let x = L.x0 + (i + 0.5) * mx - ox, y = L.y0 + (j + 0.5) * my - oy; const wx = x, wy = y; x += (nuvem(wx / 34 + 7, wy / 34) - 0.5) * 11; y += (nuvem(wx / 34, wy / 34 + 19) - 0.5) * 11;
      let d2 = 1e9, s = 0, lado = 1; for (let k = 0; k < N; k++) { const p = P[k], q = P[k + 1], ux = q[0] - p[0], uy = q[1] - p[1], l2 = ux * ux + uy * uy || 1e-6; const t = Math.min(1, Math.max(0, ((x - p[0]) * ux + (y - p[1]) * uy) / l2)); const ex = x - p[0] - ux * t, ey = y - p[1] - uy * t, e2 = ex * ex + ey * ey; if (e2 < d2) { d2 = e2; s = (k + t) / N; lado = ux * ey - uy * ex >= 0 ? 1 : -1; } }
      const fim = Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** 0.8; if (fim < 0.002) continue; /* a prega morre em zero nas pontas: com sobra ali, o relevo trocava de lado de uma vez e riscava o pano */ const u = (Math.sqrt(d2) * lado * vira) / (larg * (0.55 + 0.45 * fim)); if (u > 3.4 || u < -3.9) continue;
      const crista = u > 0 ? Math.exp(-u * u * 0.42) : Math.exp(-u * u * 0.95), vinco = 0.36 * Math.exp(-(((u + 1.8) / 0.95) ** 2)); F[(L.py + j) * LADO + L.px + i] += alt * fim * (crista - vinco);
    }
  }
}
/** Conjuntos de pregas por parte. m: largura média (mm) e altura (m) da prega; s: acaso. Lados espelhados com folga, para nada sair carimbado. */
const PREGAS = {
  frente(f, s, { q, w, cai, n }) {
    for (const l of [1, -1]) { const e = () => (s() - 0.5) * 22; const X = (x) => l * (x + e() * 0.6);
      f([[X(184), 172 + e()], [X(130), 205 + e()], [X(52), 268 + e()]], w, q, l); f([[X(190), 196 + e()], [X(150), 262 + e()], [X(98), 345 + e()]], w * 1.1, q * 0.95, l); if (n > 1) f([[X(196), 228 + e()], [X(172), 318 + e()], [X(150), 420 + e()]], w * 1.15, q * 0.75, l); if (n > 2) f([[X(170), 150 + e()], [X(120), 168 + e()], [X(72), 196 + e()]], w * 0.75, q * 0.6, l);
      f([[X(112), 74], [X(108), 118 + e()], [X(86), 176 + e()]], w * 0.9, q * 0.5, -l);
      f([[X(70), 300 + e()], [X(100), 440 + e()], [X(82), 618]], w * 1.7, q * 0.62 * cai, l);
      f([[X(236), 392 + e()], [X(180), 418 + e()], [X(112), 402 + e()]], w, q * 0.85, l); f([[X(240), 446 + e()], [X(180), 474 + e()], [X(96), 462 + e()]], w * 1.1, q, l); if (n > 1) f([[X(236), 505 + e()], [X(168), 520 + e()], [X(120), 555 + e()]], w, q * 0.8, l); }
    f([[20 + s() * 20, 420], [-20, 500 + s() * 20], [5, 616]], w * 1.6, q * 0.5 * cai);
  },
  costas(f, s, { q, w, cai, n }) {
    for (const l of [1, -1]) { const e = () => (s() - 0.5) * 24; const X = (x) => l * (x + e() * 0.6);
      f([[X(186), 176 + e()], [X(140), 214 + e()], [X(90), 238 + e()]], w, q * 0.9, l); f([[X(118), 130], [X(92), 250 + e()], [X(108), 388 + e()]], w * 1.8, q * 0.7 * cai, -l); f([[X(192), 214 + e()], [X(160), 300 + e()], [X(128), 392 + e()]], w * 1.2, q * 0.8, l);
      f([[X(236), 408 + e()], [X(170), 432 + e()], [X(76), 420 + e()]], w * 1.05, q, l); if (n > 1) f([[X(238), 462 + e()], [X(160), 492 + e()], [X(60), 476 + e()]], w * 1.15, q, l); f([[X(228), 520 + e()], [X(150), 536 + e()], [X(100), 590 + e()]], w * 1.2, q * 0.7, l); f([[X(46), 470], [X(62), 545], [X(50), 618]], w * 1.8, q * 0.6 * cai, l); }
  },
  manga(f, s, { q, w, n, longa }) {
    const e = () => (s() - 0.5) * 16; for (const l of [1, -1]) { f([[14, l * 176], [62 + e(), l * 128], [126 + e(), l * 96]], w, q, -l); f([[30, l * 196], [96 + e(), l * 160], [168 + e(), l * 142]], w * 0.95, q * 0.85, -l); f([[16, l * 60], [70 + e(), l * 40], [140 + e(), l * 58]], w * 1.4, q * 0.45, l); }
    if (!longa) return; const k = n > 1 ? 5 : 3; for (let i = 0; i < k; i++) { const t = 236 + i * (100 / k) + e(), g = i % 2 ? 1 : -1; f([[t - g * 20, 10 + e()], [t, 96 + e()], [t + g * 24, 190]], w * 0.85, q * 1.15, g); } // dentro do cotovelo
    f([[196, -30], [262 + e(), -78], [300, -150]], w * 1.2, q * 0.6); f([[380, -20], [330 + e(), -88], [292, -150]], w * 1.2, q * 0.6, -1); // atrás
    for (let i = 0; i < (n > 1 ? 4 : 2); i++) { const t = 396 + i * 32 + e(); f([[t - 14, -170 + e() * 3], [t + 8, -20 + e() * 3], [t - 10, 150 + e() * 3]], w * 0.8, q * (0.5 + i * 0.14), i % 2 ? 1 : -1); } // junta em cima do punho
  },
  perna(f, s, { q, w, n, longa }) {
    const e = () => (s() - 0.5) * 20; f([[-118, 6], [-52, 34 + e()], [44, 62 + e()]], w, q * 0.9); f([[-124, 34], [-66, 78 + e()], [8, 120 + e()]], w * 1.1, q * 0.75); f([[-150, 14], [-196, 44 + e()], [-250, 58]], w, q * 0.7, -1); f([[-140, 90], [-120, 170 + e()], [-128, 280]], w * 1.5, q * 0.4);
    if (!longa) { f([[70, 120], [92, 240], [80, 420]], w * 2, q * 0.5); f([[-40, 180], [-30, 300], [-46, 430]], w * 1.8, q * 0.45, -1); f([[210, 130], [190, 260], [214, 420]], w * 2, q * 0.5); return; }
    f([[-96, 356 + e()], [-30, 384 + e()], [54, 372 + e()]], w * 0.9, q * 0.7); f([[96, 432], [30, 470 + e()], [-60, 462]], w, q * 0.75, -1); // frente do joelho
    const k = n > 1 ? 5 : 3; for (let i = 0; i < k; i++) { const y = 368 + i * (120 / k) + e() * 0.6, g = i % 2 ? 1 : -1; f([[142, y - g * 20], [250, y + e()], [358, y + g * 22]], w * 0.85, q * 1.1, g); } // atrás do joelho
    f([[-112, 486 + e()], [-30, 520 + e()], [34, 566 + e()]], w * 1.35, q * 0.42); f([[186, 612 + e()], [132, 668 + e()], [70, 704 + e()]], w * 1.2, q * 0.45, -1); f([[46, 60], [66 + e(), 190], [30, 330]], w * 2.2, q * 0.45); f([[-196, 520], [-168, 610], [-206, 690]], w * 1.7, q * 0.4, -1); // canela e coxa: puxadas em diagonal
    const m = n > 1 ? 4 : 3; for (let i = 0; i < m; i++) for (const [cx, g0] of [[-70, 1], [66, -1], [190, 1]]) { if (s() < 0.18) continue; const y = 690 + i * (140 / m) + e() * 1.2, x = cx + e() * 2, hl = 58 + s() * 46, g = (i % 2 ? 1 : -1) * g0, sl = 12 + s() * 26; f([[x - hl, y - g * sl], [x + e(), y + 12], [x + hl, y + g * sl]], w * (0.85 + s() * 0.45), q * (0.5 + i * 0.16), g); } // pano que quebra em cima do sapato
  },
  quadrilF(f, s, { q, w }) { for (const l of [1, -1]) { const e = () => (s() - 0.5) * 12; f([[l * 12, 150], [l * 62, 128 + e()], [l * 128, 118 + e()]], w * 0.8, q * 0.8, l); f([[l * 16, 170], [l * 80, 158 + e()], [l * 150, 160 + e()]], w * 0.8, q * 0.8, l); f([[l * 30, 60], [l * 40, 96], [l * 26, 140]], w, q * 0.35, l); } },
  quadrilC(f, s, { q, w }) { for (const l of [1, -1]) { f([[l * 14, 160], [l * 80, 176], [l * 160, 158]], w, q * 0.8, l); f([[l * 40, 44], [l * 96, 64], [l * 176, 52]], w, q * 0.5, l); } },
  /** Saia, vestido, jaleco e capa: gomos que nascem na cintura e abrem até a barra. */
  gomos(f, s, { q, w, alto, y0 = 420, gomos = 7 }) { for (let i = 0; i < gomos; i++) { const x = -225 + (450 * (i + 0.5)) / gomos + (s() - 0.5) * 26, y = y0 + s() * 70; f([[x * 0.86, y], [x, (y + alto) / 2], [x + (s() - 0.5) * 24, alto + 12]], w * 1.9, q * (1.6 + s() * 0.7), s() < 0.5 ? 1 : -1); } },
};
/** Tipos de pano: q altura da prega (m), w largura (mm), n quantidade, cai: quanto o pano pende. */
const PANOS = {
  malha: { q: 0.0052, w: 11, n: 2, cai: 1 }, solta: { q: 0.0068, w: 14, n: 3, cai: 1.3 }, camisa: { q: 0.0056, w: 9, n: 3, cai: 1 }, grosso: { q: 0.0082, w: 17, n: 1, cai: 0.8 }, couro: { q: 0.0066, w: 12, n: 2, cai: 0.4 }, nylon: { q: 0.0058, w: 8, n: 3, cai: 0.5 }, duro: { q: 0.0022, w: 18, n: 1, cai: 0.3 }, plastico: { q: 0.0066, w: 10, n: 3, cai: 1.4 }, justo: { q: 0.0026, w: 9, n: 2, cai: 0.2 },
  jeans: { q: 0.0056, w: 10, n: 2, cai: 1 }, brim: { q: 0.0064, w: 13, n: 2, cai: 1 }, social: { q: 0.004, w: 12, n: 1, cai: 1 }, moletom: { q: 0.0074, w: 16, n: 2, cai: 1 }, bermuda: { q: 0.0056, w: 14, n: 1, cai: 1 },
};
const feitas = new Map();
function dobras(d, partes) {
  const L = lugares(d.y0), longa = d.manga !== 'curta', chave = `${d.pano}|${d.y0}|${longa}|${d.curta || ''}|${d.gomos || ''}|${partes}`; let F = feitas.get(chave); if (F) return F; F = new Float32Array(LADO * LADO); const K = PANOS[d.pano]; const s = sorteador(chave.length * 7919 + chave.charCodeAt(0) * 131 + chave.charCodeAt(2) * 17);
  for (const p of partes.split(',')) { const f = (P, w, q, v) => prega(F, L[p], P, w, q, v); PREGAS[p]?.(f, s, { ...K, longa: p === 'perna' ? !d.curta : longa }); if (d.gomos && (p === 'frente' || p === 'costas')) PREGAS.gomos(f, s, { ...K, alto: L[p].h, gomos: d.gomos, y0: d.gomosDe }); }
  feitas.set(chave, F); return F;
}

// ---- a tela: três desenhos ao mesmo tempo -----------------------------------------------------------------------------------
const cinza = (mm) => { const v = Math.max(0, Math.min(255, Math.round(128 + mm * 50))); return `rgb(${v},${v},${v})`; };
/** O que os desenhos usam. c: cor impressa (transparente onde nada foi pintado) · h: relevo · b: onde entra a cor B. Tudo em mm: x = 0 é o meio da peça, y desce a partir do ombro. */
export class Tela {
  constructor(c, h, b, L, nome) { Object.assign(this, { c: new Grafica(c, L.w, L.h, nome), h: new Grafica(h, L.w, L.h, nome), b: new Grafica(b, L.w, L.h, nome), L }); }
  s() { return this.c.s(); }
  /** Emenda de dois panos: sulco fino, sombra e pesponto. d: caminho de SVG em mm. */
  costura(d, { ponto = 0, larg = 2.6, fundo = 0.9, escuro = 0.42 } = {}) { this.h.forma(d, cinza(-fundo), { linha: larg }); this.c.forma(d, `rgba(8,6,5,${escuro})`, { linha: larg * 0.62 }); if (ponto) this.pesponto(d, ponto); return this; }
  /** Linha de costura aparente. */
  pesponto(d, cor = 'rgba(240,232,212,.5)', { linha = 1.5, passo = 5 } = {}) { const { c } = this.c; this.h.forma(d, cinza(-0.35), { linha: 3 }); c.save(); c.setLineDash([passo, passo * 0.42]); c.lineCap = 'butt'; this.c.forma(d, typeof cor === 'string' ? cor : 'rgba(240,232,212,.5)', { linha }); c.restore(); return this; }
  /** Barra dobrada: o degrau e a costura dupla logo acima. */
  barra(y, { alto = 18, x = 250, cor = 'rgba(8,6,5,.3)', ponto } = {}) { this.h.bloco(-x, y - alto, x * 2, alto, cinza(0.75)); this.c.bloco(-x, y - 2, x * 2, 3, 'rgba(8,6,5,.35)'); for (const k of [0, 3.6]) this.c.forma(`M${-x},${y - alto + k}H${x}`, ponto || cor, { linha: 1.2 }); this.h.forma(`M${-x},${y - alto + 1.8}H${x}`, cinza(-0.5), { linha: 2.4 }); return this; }
  /** Pano sobreposto (bolso, pala, aba): sobe, ganha sombra embaixo e pesponto por dentro. */
  chapa(d, { alto = 1, ponto = 'rgba(8,6,5,.32)', claro = 0, x = 0, y = 0, sombra = 0.5 } = {}) { const { c } = this.c; if (sombra) { c.save(); c.globalAlpha = 1; c.shadowColor = `rgba(6,4,3,${sombra})`; const k = c.getTransform(); c.shadowBlur = 5 * k.a; c.shadowOffsetY = 3 * k.d; c.shadowOffsetX = 0; this.c.forma(d, 'rgba(8,6,5,.02)', { x, y }); c.restore(); } if (claro) this.c.forma(d, claro > 0 ? `rgba(255,250,235,${claro})` : `rgba(8,6,5,${-claro})`, { x, y }); this.h.forma(d, cinza(alto), { x, y }); this.c.forma(d, 'rgba(8,6,5,.5)', { x, y, linha: 1.3 }); if (ponto) this.c.forma(d, ponto, { x, y: y + 1.5, e: 1, linha: 1.1, alfa: 0.8 }); return this; }
  bolso(x, y, w, h, { aba = 0, bico = 8, ponto, claro = 0, botao } = {}) { const q = w / 2; this.chapa(`M${x - q},${y}H${x + q}V${y + h - bico}L${x},${y + h}L${x - q},${y + h - bico}Z`, { ponto, claro }); const { c } = this.c; this.c.forma(`M${x - q + 4},${y + 9}H${x + q - 4}`, ponto || 'rgba(8,6,5,.3)', { linha: 1.1 }); if (ponto) this.c.forma(`M${x - q + 4},${y + 3}V${y + h - bico - 1}L${x},${y + h - 5}L${x + q - 4},${y + h - bico - 1}V${y + 3}`, ponto, { linha: 1.2 }); if (aba) { this.chapa(`M${x - q - 2},${y - 4}H${x + q + 2}V${y + aba - 8}L${x},${y + aba}L${x - q - 2},${y + aba - 8}Z`, { alto: 1.8, claro, ponto }); if (botao) this.botao(x, y + aba - 11, 4.4, botao); } void c; return this; }
  botao(x, y, r = 4.8, cor = '#e6dfcd') { this.c.roda(x, y + 1.4, r + 1, 'rgba(6,4,3,.5)').roda(x, y, r, cor).aro(x, y, r - 0.7, 'rgba(10,8,6,.35)', 0.8); this.c.roda(x - r * 0.3, y, r * 0.17, '#1c1712').roda(x + r * 0.3, y, r * 0.17, '#1c1712'); this.h.roda(x, y, r, cinza(2)); return this; }
  /** Botão de metal, ilhós, rebite. */
  rebite(x, y, r = 4, cor = '#b08a4a') { this.c.roda(x, y + 1.2, r + 0.9, 'rgba(6,4,3,.55)').roda(x, y, r, cor).roda(x - r * 0.25, y - r * 0.3, r * 0.45, 'rgba(255,246,220,.7)').aro(x, y, r - 0.5, 'rgba(20,12,4,.5)', 0.8); this.h.roda(x, y, r, cinza(2)); return this; }
  ziper(x, y0, y1, { cor = '#8d8c86', fita = '#1c1a19', puxa = true, larg = 11 } = {}) { this.c.bloco(x - larg / 2 - 3, y0, larg + 6, y1 - y0, 'rgba(6,4,3,.42)').bloco(x - larg / 2, y0, larg, y1 - y0, fita); for (let y = y0; y < y1; y += 5) this.c.bloco(x - 2.6, y, 5.2, 3, cor); this.h.bloco(x - larg / 2, y0, larg, y1 - y0, cinza(-1)).bloco(x - 2.6, y0, 5.2, y1 - y0, cinza(0.7)); if (puxa) { const y = typeof puxa === 'number' ? puxa : y0 + 8; this.c.bloco(x - 4.5, y, 9, 11, '#c2bfb4', 2).bloco(x - 2.6, y + 9, 5.2, 19, '#a8a59b', 2).bloco(x - 1, y + 14, 2, 9, '#4a4842', 1); this.h.bloco(x - 4.5, y, 9, 28, cinza(2.2), 2); } return this; }
  /** Área que recebe a cor B da peça. */
  corB(d, alfa = 1) { this.b.forma(d, `rgba(255,255,255,${alfa})`); return this; }
  /** Impresso em silk ou bordado: pinta e deixa um nada de relevo. */
  imprime(fn, relevo = 0) { fn(this.c); if (relevo) this.relevoDe = relevo; return this; }
  /** Escurece um canto: por baixo da gola, debaixo do bolso. */
  sombra(d, alfa = 0.3, borra = 9) { const { c } = this.c; c.save(); const k = c.getTransform(); c.filter = `blur(${(borra * k.a).toFixed(1)}px)`; this.c.forma(d, `rgba(8,6,5,${alfa})`); c.restore(); return this; }
  etiqueta(x, y, w = 14, h = 9, cor = '#e9e2cf', txt = 'M') { this.c.bloco(x - w / 2, y, w, h, cor, 0.6).texto(txt, x, y + h * 0.72, h * 0.55, { cor: '#6a2a22' }); this.h.bloco(x - w / 2, y, w, h, cinza(0.8)); return this; }
}
const cria = () => { const c = typeof document === 'undefined' ? new OffscreenCanvas(LADO, LADO) : document.createElement('canvas'); c.width = c.height = LADO; return c.getContext('2d', { willReadFrequently: true }); };
let telas = null;
function borrar(F, L, rx, ry) { // média deslizante, duas passadas
  const { pw, ph } = L; const a = new Float32Array(pw * ph), b = new Float32Array(pw * ph); for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) a[j * pw + i] = F[(L.py + j) * LADO + L.px + i];
  const passa = (de, para, n, m, sn, sm, r) => { const k = 1 / (r * 2 + 1); for (let j = 0; j < m; j++) { let q = 0; for (let i = -r; i <= r; i++) q += de[j * sm + Math.min(n - 1, Math.max(0, i)) * sn]; for (let i = 0; i < n; i++) { para[j * sm + i * sn] = q * k; q += de[j * sm + Math.min(n - 1, i + r + 1) * sn] - de[j * sm + Math.max(0, i - r) * sn]; } } };
  passa(a, b, pw, ph, 1, pw, rx); passa(b, a, ph, pw, pw, 1, ry); passa(a, b, pw, ph, 1, pw, rx); passa(b, a, ph, pw, pw, 1, ry); return a;
}
/** Quantos m/m de inclinação cabem no byte cheio. */
export const INCLINA = 1.1;
/** Tece um desenho. Devolve { mapa, cor } em bytes, com a linha de baixo primeiro. */
export function tecer(nome, d) {
  telas ??= [cria(), cria(), cria()]; const [tc, th, tb] = telas; const L = lugares(d.y0); for (const t of telas) { t.setTransform(1, 0, 0, 1, 0, 0); t.globalAlpha = 1; t.filter = 'none'; } tc.clearRect(0, 0, LADO, LADO); th.fillStyle = cinza(0); th.fillRect(0, 0, LADO, LADO); tb.fillStyle = '#000'; tb.fillRect(0, 0, LADO, LADO);
  const partes = d.perna ? 'perna,quadrilF,quadrilC' : 'frente,costas,manga';
  for (const p of partes.split(',')) { const l = L[p], faz = p === 'manga' ? d.fazManga : p === 'perna' ? d.perna : d[p]; if (!faz) continue; for (const t of telas) { t.save(); t.beginPath(); t.rect(l.px, l.py, l.pw, l.ph); t.clip(); t.transform(l.pw / l.w, 0, 0, l.ph / l.h, l.px - (l.x0 * l.pw) / l.w, l.py - (l.y0 * l.ph) / l.h); } try { faz.call(d, new Tela(tc, th, tb, l, nome + p)); } catch (e) { console.warn(`Pano ${nome} (${p}) falhou:`, e.message); } for (const t of telas) t.restore(); }
  const C = tc.getImageData(0, 0, LADO, LADO).data; let soSombra = true; for (let k = 0; k < C.length && soSombra; k += 4) if (C[k + 3] > 6 && C[k] + C[k + 1] + C[k + 2] > 130) soSombra = false; // só linha escura: vira sombra e não gasta camada de cor
  const H = th.getImageData(0, 0, LADO, LADO).data, B = tb.getImageData(0, 0, LADO, LADO).data, F = dobras(d, partes); const mapa = new Uint8Array(LADO * LADO * 4), cor = new Uint8Array(LADO * LADO * 4); let temCor = false;
  const G = new Float32Array(LADO * LADO); for (let k = 0; k < G.length; k++) G[k] = F[k] + (H[k * 4] - 128) / 50000; const S = 127.5 / INCLINA, byte = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (const p of partes.split(',')) { const l = L[p], mx = l.w / l.pw / 1000, my = l.h / l.ph / 1000, mb = borrar(F, l, Math.round(0.016 / mx), Math.round(0.016 / my)), ax = 1 / (2 * mx), ay = 1 / (2 * my);
    for (let j = 0; j < l.ph; j++) { const cj = j ? LADO : 0, bj = j < l.ph - 1 ? LADO : 0; let k = (l.py + j) * LADO + l.px, o = ((LADO - 1 - l.py - j) * LADO + l.px) * 4, m = j * l.pw; for (let i = 0; i < l.pw; i++, k++, o += 4, m++) {
      const e = i ? 1 : 0, d2 = i < l.pw - 1 ? 1 : 0, q = k * 4, sx = (G[k + d2] - G[k - e]) * ax, sy = (G[k + bj] - G[k - cj]) * ay;
      // luz pintada: o que olha para cima clareia, o fundo da prega escurece
      const cima = l.deitado ? (F[k + d2] - F[k - e]) * ax : (F[k + bj] - F[k - cj]) * ay, fundo = mb[m] - F[k]; let luz = cima * 0.46; luz = 1 + (luz < 0 ? -0.2 * (1 - Math.exp(luz / 0.2)) : 0.24 * (1 - Math.exp(-luz / 0.24))); luz += fundo > 0 ? -0.24 * (1 - Math.exp(-fundo * 290)) : -fundo * 22; /* a sombra chega macia e nunca vira preto */ if (H[q] < 128) luz -= (128 - H[q]) * 0.0024;
      mapa[o] = byte(127.5 + sx * S); mapa[o + 1] = byte(127.5 + sy * S); luz *= 127.5; mapa[o + 2] = luz < 40 ? 40 : luz > 255 ? 255 : luz; mapa[o + 3] = B[q];
      const a = C[q + 3]; if (a && soSombra) mapa[o + 2] *= 1 - (a / 255) * 0.92; else if (a) { const f = a / 255; cor[o] = C[q] * f; cor[o + 1] = C[q + 1] * f; cor[o + 2] = C[q + 2] * f; cor[o + 3] = a; temCor = true; } } } }
  return { mapa, cor, temCor };
}
export { suave };
