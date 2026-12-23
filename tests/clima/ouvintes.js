// Ouvintes de mentira: ficam parados e anotam o que o som entrega a cada um.
import { noPatio, rodarMinutos } from '../apoio.js';
/** Põe ouvintes nos pontos [x, z, k?] no lugar dos serenados. ouvir(som) → [forca por ponto] */
export function ouvintes(sim, pontos) {
  const lista = pontos.map(([x, z, k = 0], i) => ({ id: `ouvinte${i}`, x, z, k, vivo: true, forca: 0 })); sim.serenados.lista = lista; sim.serenados.ouviu = (s, som, forca) => { s.forca = Math.max(s.forca, forca); s.som = som; }; sim.npcs.lista = []; sim.animais.lista = [];
  let n = 0; return { lista, ouvir(som) { for (const o of lista) { o.forca = 0; o.som = null; } sim.segundos += 1; sim.som.passo(1 / 60); sim.som.emitir({ k: 0, fonte: { id: `fonte${n++}` }, ...som }); return lista.map((o) => o.forca); } };
}
/** Pátio com o céu parado: vento zero e a chuva pedida, sem esperar o tempo virar. */
export async function patioCalmo({ chuva = 0, vento = 0, rumo = 0, umidade, ...op } = {}) { const sim = await noPatio(op); parar(sim, { chuva, vento, rumo, umidade }); return sim; }
/** Trava o que o clima mostra (o resto do sistema continua o mesmo). rumo em radianos, 0 = para +z. */
export function parar(sim, { chuva = 0, vento = 0, rumo = 0, umidade, ...resto } = {}) {
  const real = Object.getPrototypeOf(sim.clima).agora; sim.clima.agora = function (x, z) { const f = real.call(this, x, z); return { ...f, chuva, vento: { x: Math.sin(rumo), z: Math.cos(rumo), forca: vento }, ...(umidade === undefined ? {} : { umidade }), ...resto }; }; sim.clima.local.esquecer(true); return sim;
}
/** Maior distância, de metro em metro, em que o ponto dado por lugar(d) ainda ouve. */
export function alcanceEm(sim, som, lugar, ate) { const p = []; for (let d = 1; d <= ate; d++) p.push(lugar(d)); const f = ouvintes(sim, p).ouvir(som); let m = 0; for (let i = 0; i < f.length; i++) if (f[i] > 0) m = i + 1; return m; }
export { rodarMinutos };
