// A folha de panos que a placa de vídeo lê: junta o que o tear entregou (roupas_tecido.js) em duas pilhas de textura, comuns a todos os bonecos.
import * as T from '/assets/three/three.module.js';
import { DESENHOS } from './roupas_desenhos.js';
import { LADO, tecer } from './roupas_tecido.js';
import { letrasProntas } from './estampas.js';
export const NOMES = Object.keys(DESENHOS), CAMADAS = NOMES.length;
const pilha = (dados, lado, n) => { const t = new T.DataArrayTexture(dados, lado, lado, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
const vazia = (px) => { const d = new Uint8Array(4 * 4 * 4); for (let i = 0; i < d.length; i += 4) d.set(px, i); return pilha(d, 4, 1); };
/** Enquanto o tear trabalha: pano liso, sem dobra. uPanoC diz em que camada de cor está cada pano (-1: nada impresso). */
export const uniTecido = { uPanoMapa: { value: vazia([128, 128, 128, 0]) }, uPanoCor: { value: vazia([0, 0, 0, 0]) }, uPanoC: { value: new Float32Array(CAMADAS).fill(-1) } };
let andamento = null;
/** Tece tudo uma vez, em segundo plano. Devolve a promessa de quando a roupa está pronta. */
export function tecerTudo() {
  if (typeof document === 'undefined') return Promise.resolve(); return (andamento ??= (async () => {
    const peso = LADO * LADO * 4, M = new Uint8Array(peso * CAMADAS), cores = new Map(); const guarda = (nome, mapa, cor) => { const i = NOMES.indexOf(nome); M.set(mapa, i * peso); if (cor) cores.set(i, cor); };
    const classe = (x) => { const d = DESENHOS[x]; return `${d.perna ? 'p' : 't'}${d.pano}${d.y0}${d.manga || ''}${d.curta || ''}`; }, porPano = [...NOMES].sort((a, b) => (classe(a) < classe(b) ? -1 : 1)); /* panos iguais no mesmo operário: a dobra só é feita uma vez */
    const falta = new Set(NOMES), n = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));
    try { await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, nao) => { const w = new Worker(new URL('./roupas_operario.js', import.meta.url), { type: 'module' }); w.onerror = (e) => { w.terminate(); nao(new Error(e.message || 'operário parou')); }; w.onmessage = ({ data }) => { if (!data) { w.terminate(); return ok(); } guarda(data.nome, data.mapa, data.cor); falta.delete(data.nome); }; w.postMessage(porPano.slice(Math.floor((k * porPano.length) / n), Math.floor(((k + 1) * porPano.length) / n))); }))); } catch (e) { console.warn('Tear sem operário, segue na linha principal:', e.message); }
    if (falta.size) { await letrasProntas(); for (const nome of falta) { const r = tecer(nome, DESENHOS[nome]); guarda(nome, r.mapa, r.temCor ? r.cor : null); await new Promise((ok) => setTimeout(ok, 0)); } }
    const C = new Uint8Array(peso * Math.max(1, cores.size)); let q = 0; for (const [i, c] of [...cores].sort((a, b) => a[0] - b[0])) { C.set(c, q * peso); uniTecido.uPanoC.value[i] = q++; }
    for (const [u, d, k] of [['uPanoMapa', M, CAMADAS], ['uPanoCor', C, Math.max(1, cores.size)]]) { const v = uniTecido[u].value; uniTecido[u].value = pilha(d, LADO, k); v.dispose(); }
  })());
}
const soltos = new Map();
/** Os fios de um pano, para quem desenha roupa fora do corpo (a foto do inventário). Se o tear ainda não chegou nele, tece só este. */
export function fiosDe(nome) {
  const i = NOMES.indexOf(nome), M = uniTecido.uPanoMapa.value.image, peso = LADO * LADO * 4; if (M.width === LADO) { const q = uniTecido.uPanoC.value[i]; return { mapa: M.data.subarray(i * peso, (i + 1) * peso), cor: q < 0 ? null : uniTecido.uPanoCor.value.image.data.subarray(q * peso, (q + 1) * peso) }; }
  let r = soltos.get(nome); if (!r) { const t = tecer(nome, DESENHOS[nome]); r = { mapa: t.mapa, cor: t.temCor ? t.cor : null }; soltos.set(nome, r); if (soltos.size > 4) soltos.delete(soltos.keys().next().value); } return r;
}
