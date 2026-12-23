// Lê PNG (o que o Chrome devolve nas fotos) sem nenhuma dependência e mede diferenças entre fotos.
import zlib from 'node:zlib';
/** Buffer PNG de 8 bits RGB ou RGBA → { w, h, px: Uint8Array RGBA } */
export function lerPng(b) {
  let p = 8, w = 0, h = 0, canais = 4; const partes = [];
  while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); p += 12 + n; if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || ![2, 6].includes(d[9]) || d[12]) throw new Error(`PNG de formato não esperado: ${d[8]} bits, tipo ${d[9]}`); canais = d[9] === 6 ? 4 : 3; } else if (t === 'IDAT') partes.push(d); else if (t === 'IEND') break; }
  const cru = zlib.inflateSync(Buffer.concat(partes)), passo = w * canais, linha = new Uint8Array(passo), antes = new Uint8Array(passo), px = new Uint8Array(w * h * 4);
  for (let y = 0, i = 0; y < h; y++) {
    const f = cru[i++]; for (let x = 0; x < passo; x++) { const a = x >= canais ? linha[x - canais] : 0, c = antes[x], e = x >= canais ? antes[x - canais] : 0; let v = cru[i++]; if (f === 1) v += a; else if (f === 2) v += c; else if (f === 3) v += (a + c) >> 1; else if (f === 4) { const q = a + c - e, da = Math.abs(q - a), dc = Math.abs(q - c), de = Math.abs(q - e); v += da <= dc && da <= de ? a : dc <= de ? c : e; } linha[x] = v; }
    for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, s = x * canais; px[o] = linha[s]; px[o + 1] = linha[s + 1]; px[o + 2] = linha[s + 2]; px[o + 3] = canais === 4 ? linha[s + 3] : 255; } antes.set(linha);
  }
  return { w, h, px };
}
/** Parte (0..1) dos pontos que mudaram mais que `tol` (0..255) entre duas fotos do mesmo tamanho. */
export function diferenca(a, b, tol = 24) { if (a.w !== b.w || a.h !== b.h) return 1; let n = 0; for (let i = 0; i < a.px.length; i += 4) if (Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2])) > tol) n++; return n / (a.w * a.h); }
/** { tons: quantas cores diferentes (em passos de 16), media 0..255, desvio } para saber se a imagem tem conteúdo ou é uma cor só. */
export function variedade(a) { const cores = new Set(); let s = 0, s2 = 0; const n = a.w * a.h; for (let i = 0; i < a.px.length; i += 4) { const r = a.px[i], g = a.px[i + 1], b = a.px[i + 2]; cores.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)); const l = 0.3 * r + 0.59 * g + 0.11 * b; s += l; s2 += l * l; } return { tons: cores.size, media: s / n, desvio: Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)) }; }
/** Compara em quadradinhos: quais mudaram. Serve para ignorar pedaços que já se mexiam sozinhos. */
export function quadradinhos(a, b, lado = 24, tol = 20) { const cols = Math.ceil(a.w / lado), l = new Float32Array(cols * Math.ceil(a.h / lado)); if (a.w !== b.w || a.h !== b.h) return l.fill(1); for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4; if (Math.max(Math.abs(a.px[i] - b.px[i]), Math.abs(a.px[i + 1] - b.px[i + 1]), Math.abs(a.px[i + 2] - b.px[i + 2])) > tol) l[Math.floor(y / lado) * cols + Math.floor(x / lado)] += 1 / (lado * lado); } return l; }
