// Ajuda dos testes de bicho, pesca e horta.
import { noPatio, rodar, rodarMinutos, dados } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
/** Enquanto a mochila de verdade não existe, uma de mentira, com as mesmas funções. Com a de verdade, não faz nada. */
export function mochila(sim) {
  const prova = sim.itens.criar('osso'); sim.itens.dar(prova); if (sim.itens.todosDoJogador().some((i) => i.tipo === 'osso')) { const i = sim.itens.todosDoJogador().find((q) => q.tipo === 'osso'); sim.itens.gastar(i, 1); return false; }
  const l = []; sim.itens.dar = (i) => { const igual = l.find((q) => q.tipo === i.tipo && !q.liquido && !i.liquido && (q.qtd || 1) > 0 && q.cond === i.cond); if (igual) igual.qtd = (igual.qtd || 1) + (i.qtd || 1); else l.push(i); return true; }; sim.itens.todosDoJogador = () => l.filter(Boolean);
  sim.itens.gastar = (i, q = 1) => { if (i.liquido) { i.liquido.litros -= q; if (i.liquido.litros <= 0.001) delete i.liquido; return; } i.qtd = (i.qtd || 1) - q; if (i.qtd <= 0) { const n = l.indexOf(i); if (n >= 0) l.splice(n, 1); for (const m of ['dir', 'esq']) if (sim.jogador.maos[m] === i) sim.jogador.maos[m] = null; } };
  sim.itens.porPerto = (f) => l.filter((i) => !f || f(i)).map((item) => ({ item, onde: 'bolsos' })); return true;
}
export const conta = (sim, tipo) => sim.itens.todosDoJogador().filter((i) => i.tipo === tipo).reduce((s, i) => s + (i.qtd || 1), 0);
/** Dá um item e devolve o que ficou com a pessoa. Item grande vai para a mão ou para o chão ao lado. */
export function ganhar(sim, tipo, extra) { sim.itens.dar(sim.itens.criar(tipo, extra)); return sim.itens.porPerto((i) => i.tipo === tipo)[0]?.item || sim.itens.todosDoJogador().find((i) => i.tipo === tipo); }
/** Quintal do pátio, em terra, longe de porta. */
export const QUINTAL = { x: 13.5, z: 40.5, k: 0 };
export async function quintal(extra = {}) { const sim = await noPatio({ lugar: QUINTAL, ...extra }); mochila(sim); sim.ditos = []; sim.eventos.em('frase', (f) => sim.ditos.push(f.texto)); sim.eventos.em('aviso', (f) => sim.ditos.push(f.texto)); return sim; }
/** Executa um comando e deixa a ação terminar. */
export function fazer(sim, nome, args, limite = 400) { const r = sim.comandos.executar(nome, args); if (!r.ok) return r; let n = 0; while (sim.acoes.atual && n++ < limite * 10) { semMorrer(sim); sim.passo(0.25); } return r; }
/** O teste é da horta e do bicho, não da fome: quem testa continua inteiro. */
export function semMorrer(sim) { const j = sim.jogador; if (!j.vivo) j.vivo = true; j.dormindo = false; }
/** Passa horas de jogo só nestes sistemas, sem andar o resto do mundo. O tempo do céu só anda no passo do clima. */
export function horas(sim, n, ...sistemas) { for (let i = 0; i < n; i++) { sim.tempo.minutos += 60; sim.clima.passo(0.25); for (const s of sistemas) s.hora?.(); } }
/** Guarda em texto e abre em outra simulação, como fechar e abrir o jogo. */
export const reabrir = (sim) => Simulacao.carregar(JSON.parse(JSON.stringify(sim.salvar())), { dados, gerador: sim.mundo.gerador });
/** Pinta um pedaço do chão. */
export function pintar(sim, x0, z0, x1, z1, piso, k = 0) { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { for (const o of [...sim.mundo.objetosEm(x, z, k)]) sim.mundo.tirar(o); sim.mundo.mudarCelula(x, z, k, { piso }); } }
export { noPatio, rodar, rodarMinutos };
