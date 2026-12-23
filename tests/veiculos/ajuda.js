// Ajuda dos testes de veículos: pátio limpo, carro pronto e alguém ao volante.
import { noPatio, rodar, semFalhas } from '../apoio.js';
export { rodar, semFalhas };
/** Pátio sem infectado e com o asfalto livre. limpo: tira os objetos soltos da pista. */
export async function patio({ limpo = true, ...op } = {}) {
  const sim = await noPatio(op); sim.serenados.lista.length = 0; sim.populacao.passo = () => {}; sim.falou = []; sim.eventos.em('frase', (f) => sim.falou.push(f.texto)); sim.eventos.em('aviso', (f) => sim.falou.push(f.texto));
  if (limpo) for (const o of [...sim.mundo.objetos.values()]) if (o.z >= 43 && o.z < 50 && o.k === 0) sim.mundo.tirar(o); return sim;
}
const DIESEL = /^(caminhao|onibus|trator|barco_pesca)/;
export const novo = (sim, d) => sim.veiculos.criar({ novo: true, carga: 1, chaveOnde: 'ignicao', ang: Math.PI / 2, x: 10, z: 46.5, ...d, tanque: d.tanque || (DIESEL.test(d.modelo) ? { diesel: 30 } : { gasolina: 12 }) });
export function sentar(sim, v, { ligar = true, lugar = 0 } = {}) { sim.jogador.veiculo = null; sim.veiculos.sentarNo(v, lugar); if (ligar && sim.veiculos.modelo(v).combustiveis.length) { v.motor = 'ligado'; sim.veiculos.acordar(v); } return v; }
export const guiar = (sim, a, seg, dt = 1 / 60, cada) => { const n = Math.round(seg / dt); for (let i = 0; i < n; i++) { const r = sim.comandos.executar('Dirigir', typeof a === 'function' ? a(i * dt) : a); if (!r.ok && !cada?.solto) throw new Error(`Dirigir: ${r.motivo}`); sim.passo(dt); if (cada && cada(i * dt) === false) return; } };
/** Ficha de item na mão do jogador (ou no chão do lado). */
export function dar(sim, tipo, extra = {}) { const i = sim.itens.criar(tipo, extra); if (!sim.itens.dar(i)) sim.itens.largar(i, sim.jogador.x, sim.jogador.z, sim.jogador.k); return i; }
export const faz = (sim, nome, args, seg = 60) => { const r = sim.comandos.executar(nome, args); if (!r.ok) return r; for (let i = 0; i < seg * 30 && (sim.acoes.atual || sim.acoes.fila.length); i++) sim.passo(1 / 30); return r; };
export const aoLado = (sim, v, lado = 'esq') => { const f = sim.veiculos.medir(v), s = Math.sin(v.ang), c = Math.cos(v.ang), [u, w] = { esq: [0, -f.hw - 0.5], dir: [0, f.hw + 0.5], frente: [f.hl + 0.5, 0], tras: [-f.hl - 0.5, 0] }[lado]; sim.jogador.por(v.x + s * u - c * w, v.z + c * u + s * w, v.k); };
export const mudarPiso = (sim, x0, z0, x1, z1, campos) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) sim.mundo.mudarCelula(x, z, 0, typeof campos === 'function' ? campos(x, z) : campos); };
