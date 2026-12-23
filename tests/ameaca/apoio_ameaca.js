// Cenas dos testes de ameaça: ar travado numa umidade, rua com gente infectada, registro do que aconteceu.
import { noPatio, noMapa, rodar } from '../apoio.js';
export * from '../apoio.js';
/** Trava o tempo: mesma umidade em todo lugar. chuva 0..1 cai só onde não há teto. */
export function ar(sim, umidade, chuva = 0) { const antes = (sim._agora ??= sim.clima.agora.bind(sim.clima)); sim.clima.agora = (x, z) => ({ ...antes(x, z), umidade, chuva, neblina: 0 }); sim.clima.umidadeEm = () => umidade; return sim; }
export async function cena({ semente = 'ameaca', umidade = 0.8, x = 40.5, z = 47, k = 0, claro = 1, opcoes } = {}) { const sim = ar(await noPatio({ semente, lugar: { x, z, k }, opcoes }), umidade); if (claro !== null) sim.energia.claridade = () => claro; for (const s of [...sim.serenados.lista]) sim.serenados.tirar(s); /* o pátio tem um dele mesmo, que acordava e entrava na conta */ return sim; }
/** Bairro do litoral com população. */
export const bairro = async ({ semente = 'bairro', umidade = 0.8, opcoes, x = 3680, z = 2060 } = {}) => ar(await noMapa({ semente, lugar: { x, z, k: 0 }, opcoes }), umidade);
export const corpo = (sim, d) => sim.serenados.criar({ umid: 0.8, tipo: 'comum', estado: 'vagando', ...d });
/** Junta os eventos pedidos: lista[nome] = [dados]. */
export function anotar(sim, ...nomes) { const l = {}; for (const n of nomes) { l[n] = []; sim.eventos.em(n, (d) => l[n].push({ ...d, quando: sim.segundos })); } return l; }
export function ate(sim, condicao, segundos, dt = 1 / 30) { const fim = sim.segundos + segundos; while (sim.segundos < fim) { if (condicao()) return true; rodar(sim, dt, dt); } return condicao(); }
/** A pessoa não se machuca: a cena é sobre eles. */
export const intocavel = (sim) => { sim.saude.ferir = () => null; return sim; };
