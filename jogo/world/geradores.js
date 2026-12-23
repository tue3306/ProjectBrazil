// Dois jeitos de pedir setores: na hora (testes) ou pelo operário (navegador). cordao: true diz que este é o mapa de verdade, com o gás em volta (sim/cordao.js); pátio de prova não diz.
import { gerarSetor } from './geracao/indice.js'; import { dadosDoMapa } from './mapas.js'; import { MAPA } from './tabelas.js';
export const geradorNaHora = (ctx) => { const c = { ...ctx, dados: dadosDoMapa(ctx.dados, ctx.mapa) }; return { cordao: true, agora: (sx, sz) => gerarSetor(c, sx, sz) }; };
/** Quantos operários: quem cruza uma divisa pede dois ou três setores de uma vez, e quem entra pede seis; eles saem lado a lado. Sobra processador para o jogo e a placa. */
export const quantos = (nucleos = globalThis.navigator?.hardwareConcurrency ?? 4) => (nucleos > 2 ? Math.max(2, Math.min(4, nucleos >> 2)) : 1);
let reserva = null;
const contratar = () => { const turma = { mapa: 0 }; turma.pronta = new Promise((ok) => { turma.avisar = ok; }); turma.l = Array.from({ length: quantos() }, () => {
  const w = new Worker(new URL('./operario.js', import.meta.url), { type: 'module' }), espera = new Map();
  w.onmessage = ({ data }) => { if (data.pronto) return void turma.avisar(); const p = espera.get(data.n); espera.delete(data.n); if (data.erro) p.nao(new Error(data.erro)); else p.sim(data.setor); }; w.onerror = (e) => { for (const p of espera.values()) p.nao(new Error(e.message)); espera.clear(); }; return { w, espera };
}); return turma; };
/** O primeiro faz as contas do terreno desta versão do mapa e passa o resultado pronto aos outros. */
function preparar(turma, mapa) { if (turma.mapa === mapa) return; turma.mapa = mapa; const [um, ...outros] = turma.l, portas = outros.map((o) => { const c = new MessageChannel(); o.w.postMessage({ preparar: mapa, espera: c.port2 }, [c.port2]); return c.port1; }); um.w.postMessage({ preparar: mapa, irmaos: portas }, portas); }
/** No menu, antes de haver mundo: deixa a turma pronta, com os dados lidos e o terreno feito. Resolve quando o terreno acabou. */
export function aquecerOperarios(mapa = MAPA) { if (!reserva) preparar((reserva = contratar()), mapa); return reserva.pronta; }
/** mapa: versão do mapa em que o mundo nasceu (sem ela, a atual). */
export function geradorPeloOperario(semente, mapa) {
  const turma = reserva ?? contratar(); reserva = null; preparar(turma, mapa ?? MAPA); for (const o of turma.l) o.w.postMessage({ semente, mapa }); let n = 0, feitos = 0;
  // cada pedido vai para o que tem menos na fila
  return { cordao: true, /** de 0 a 1 */ andamento: () => (n ? feitos / n : 0), pedir: (sx, sz) => new Promise((sim, nao) => { const o = turma.l.reduce((a, b) => (b.espera.size < a.espera.size ? b : a)); o.espera.set(++n, { sim: (s) => { feitos++; sim(s); }, nao }); o.w.postMessage({ n, sx, sz }); }), encerrar: () => { for (const o of turma.l) o.w.terminate(); } };
}
