// Operário do tear: tece os panos fora da linha principal, para o jogo não engasgar enquanto a roupa fica pronta.
import { DESENHOS } from './roupas_desenhos.js';
import { tecer } from './roupas_tecido.js';
const letras = Promise.all([400, 500, 600, 700].map(async (p) => { try { const f = new FontFace('Plex', `url(/assets/fontes/plex-${p}.woff2)`, { weight: String(p) }); await f.load(); self.fonts.add(f); } catch { /* sem a letra da casa, usa a do sistema */ } }));
self.onmessage = async ({ data }) => { await letras; for (const nome of data) { const r = tecer(nome, DESENHOS[nome]); self.postMessage({ nome, mapa: r.mapa, cor: r.temCor ? r.cor : null }, r.temCor ? [r.mapa.buffer, r.cor.buffer] : [r.mapa.buffer]); } self.postMessage(null); };
