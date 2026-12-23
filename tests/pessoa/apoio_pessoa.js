// Ajuda dos testes da pessoa: jogo pronto com gente definida e coisas em volta.
import { noPatio, rodar, rodarMinutos, dados } from '../apoio.js'; import { gerarPatio } from '../../jogo/world/geracao/patio.js'; import { Simulacao } from '../../jogo/sim/simulacao.js';
export { noPatio, rodar, rodarMinutos, dados };
export const gente = (extra = {}) => ({ nome: 'Marlene Prova', origem: 'minas', profissao: 'desempregado', tracos: [], memoria: null, aparencia: { sexo: 'f', altura: 1.66, massa: 1, idade: 35, pele: '#8d5a3a', cabelo: { tipo: 'curto', cor: '#1c1410' }, roupas: { tronco: { tipo: 'camiseta', cor: '#777777' }, pernas: { tipo: 'calca_jeans', cor: '#3b4a63' }, pes: { tipo: 'tenis', cor: '#444444' } }, sangue: 0, faltando: [], feridas: [] }, ...extra });
/** acoes.comecar tem o mesmo nome do ciclo de vida dos sistemas: enquanto a fundação não separar os dois, todo mundo novo nasce com uma ação vazia que nunca acaba. Aqui ela é tirada para o teste medir o resto. */
export const soltar = (sim) => { if (sim.acoes.atual && !sim.acoes.atual.nome) sim.acoes.cancelar('vazia'); return sim; };
export const jogo = async (pessoa = {}, op = {}) => soltar(await noPatio({ pessoa: gente(pessoa), ...op }));
export const recarregar = (sim) => Simulacao.carregar(JSON.parse(JSON.stringify(sim.salvar())), { dados, gerador: { agora: (x, z) => gerarPatio({ dados }, x, z) } });
/** Anota os eventos daquele nome. */
export const ouvir = (sim, ...nomes) => { const l = []; for (const n of nomes) sim.eventos.em(n, (d) => l.push({ evento: n, ...d })); return l; };
/** Anda por tantos segundos num rumo e devolve quantos metros fez. */
export const andar = (sim, x, z, seg, correr = false, dt = 1 / 60) => { const j = sim.jogador, a = j.metros; j.querer.x = x; j.querer.z = z; j.querer.correr = correr; rodar(sim, seg, dt); j.querer.x = j.querer.z = 0; j.querer.correr = false; return j.metros - a; };
/** Reprova se um sistema da pessoa deu erro. */
export const semErro = (sim) => { const f = sim.falhas.filter((x) => x.sistema === 'habilidades' || x.sistema === 'cronica'); if (f.length) throw new Error(f.map((x) => `${x.sistema}.${x.metodo}: ${x.erro.stack}`).join('\n')); };
