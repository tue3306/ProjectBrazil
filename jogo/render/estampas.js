// Tudo o que é impresso nos objetos: frente de caixa, rótulo de frasco, capa, cartaz. Cada estampa é desenhada em milímetros (grafica.js) e vira uma camada de textura.
// No mundo todas moram numa folha de camadas pequenas; na foto do inventário (miniaturas.js) as poucas de cada item são redesenhadas grandes.
import * as T from '/assets/three/three.module.js';
import { Grafica } from './grafica.js';

const LADO = 128, CAMADAS = 1536, PASSO = 256; // a folha cresce de 256 em 256; 1536 cabe em qualquer placa de vídeo de mesa
const desenhos = new Map(), camadas = new Map(); let tinta = null, pronto = null;
export const folhaDoMundo = new T.DataArrayTexture(new Uint8Array(4).fill(255), 1, 1, 1); folhaDoMundo.needsUpdate = true;
/** Registra um impresso: nome, largura e altura em milímetros e quem o desenha (g é uma Grafica já na escala). */
export function estampa(nome, w, h, faz) { desenhos.set(nome, { w, h, faz }); return nome; }
export const temEstampa = (nome) => desenhos.has(nome);
export const medida = (nome) => { const d = desenhos.get(nome); return d ? [d.w / 1000, d.h / 1000] : [0.1, 0.1]; };
/** As letras precisam ter chegado antes do primeiro desenho. */
export const letrasProntas = () => (pronto ??= Promise.all([400, 500, 600, 700].map((p) => document.fonts.load(`${p} 20px "Plex"`).catch(() => 0))).then(() => document.fonts.ready));
/** Desenha uma estampa em lado × lado pontos e escreve em destino, com a linha de baixo primeiro (v = 0 é o pé do desenho). */
export function imprimir(nome, lado, destino, desloca = 0) {
  if (!tinta || tinta.canvas.width !== lado) { const c = document.createElement('canvas'); c.width = c.height = lado; tinta = c.getContext('2d', { willReadFrequently: true }); }
  const d = desenhos.get(nome); tinta.setTransform(1, 0, 0, 1, 0, 0); tinta.globalAlpha = 1; tinta.globalCompositeOperation = 'source-over'; tinta.fillStyle = '#c9c0a6'; tinta.fillRect(0, 0, lado, lado);
  if (d) { tinta.setTransform(lado / d.w, 0, 0, lado / d.h, 0, 0); try { d.faz(new Grafica(tinta, d.w, d.h, nome)); } catch (e) { console.warn(`Estampa ${nome} falhou:`, e.message); } } else console.warn(`Estampa sem desenho: ${nome}`);
  const L = tinta.getImageData(0, 0, lado, lado).data, linha = lado * 4; for (let y = 0; y < lado; y++) destino.set(L.subarray(y * linha, (y + 1) * linha), desloca + (lado - 1 - y) * linha);
}
/** Abre mais espaço na folha sem perder o que já foi impresso. */
function crescer() {
  const f = folhaDoMundo, velha = f.image.width > 1 ? f.image.data : null, n = Math.min(CAMADAS, (velha ? f.image.depth : 0) + PASSO), data = new Uint8Array(LADO * LADO * 4 * n); data.fill(150, velha ? velha.length : 0); if (velha) data.set(velha); f.image = { data, width: LADO, height: LADO, depth: n };
  f.minFilter = T.LinearMipmapLinearFilter; f.magFilter = T.LinearFilter; f.generateMipmaps = true; f.wrapS = f.wrapT = T.RepeatWrapping; f.anisotropy = 4; f.dispose(); f.needsUpdate = true;
}
/** Camada da estampa na folha do mundo. A folha só nasce quando o primeiro item impresso aparece. */
export function camadaDe(nome) {
  let i = camadas.get(nome); if (i !== undefined) return i; i = camadas.size; if (i >= CAMADAS) { console.warn('Folha de estampas cheia:', nome); return 0; } camadas.set(nome, i); if (typeof document === 'undefined') return i;
  if (i >= folhaDoMundo.image.depth || folhaDoMundo.image.width === 1) crescer();
  letrasProntas().then(() => { imprimir(nome, LADO, folhaDoMundo.image.data, i * LADO * LADO * 4); folhaDoMundo.needsUpdate = true; }); return i;
}
/** Folha à parte, com camadas grandes, para a foto de um item. */
export function folhaDeFoto(lado = 512, n = 8) {
  const t = new T.DataArrayTexture(new Uint8Array(lado * lado * 4 * n), lado, lado, n); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; let subiu = false;
  return { textura: t, por(nomes) { nomes.slice(0, n).forEach((nome, i) => { imprimir(nome, lado, t.image.data, i * lado * lado * 4); if (subiu) t.addLayerUpdate(i); }); if (nomes.length) { t.needsUpdate = true; subiu = true; } } };
}
