// Ajuda dos testes de saúde: pessoa de teste, item na mão, dias que passam sem fome nem sede atrapalhando a conta.
import { noPatio, rodarMinutos, rodar, semFalhas, dados } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
import { gerarPatio } from '../../jogo/world/geracao/patio.js';
export { noPatio, rodarMinutos, rodar, semFalhas, dados };
export const MEUS = ['saude', 'infeccao', 'mente'];
/** Deixa o corpo sem fome, sede, frio e sujeira, para o teste medir só o que é da saúde. */
export function confortavel(sim) { const j = sim.jogador, c = j.corpo; if (!c) return; if (Number.isFinite(c.sede)) c.sede = 0; if (Number.isFinite(c.agua)) c.agua = Math.max(c.agua, 0.9); if (Number.isFinite(c.temp)) c.temp = 37; if (Number.isFinite(c.molhado)) c.molhado = 0; if (c.estomago && Number.isFinite(c.estomago.solido)) c.estomago.solido = 0.5; j.aparencia.molhado = 0; }
/** Horas com o jogo inteiro rodando. cada(h) roda antes de cada hora. */
export function horas(sim, n, cada) { for (let h = 0; h < n && sim.jogador.vivo; h++) { confortavel(sim); cada?.(h); rodarMinutos(sim, 60); } }
/** Dias inteiros só com o relógio, a saúde, a febre e a mente andando: o resto do mundo fica parado. As três contas são as do jogo. */
export function leve(sim, minutos, cada) {
  for (let i = 0; i < minutos; i++) { cada?.(i); sim.tempo.minutos = Math.floor(sim.tempo.minutos) + 1; sim.segundos += sim.tempo.segundosPorMinuto; const m = sim.tempo.minutos; sim.saude.minuto(m); sim.infeccao.minuto(m); sim.mente.minuto(m); }
}
/** Tira o clima e os outros sistemas da conta: tempo firme de 24 graus, umidade 0,5, corpo alimentado. op: { umidade, temp, chuva, sol } */
export function bancada(sim, op = {}) {
  const q = { umidade: 0.5, temp: 24, chuva: 0, sol: 0, ...op }, a0 = sim.clima.agora.bind(sim.clima); sim.clima.agora = (x, z) => ({ ...a0(x, z), chuva: q.chuva, temp: q.temp, sol: q.sol, umidade: q.umidade }); sim.clima.umidadeEm = () => q.umidade; sim.clima.temperaturaEm = () => q.temp; sim.clima.previsao = () => q.previsao || []; sim.corpo.niveis = () => []; sim.corpo.quadro = () => ({ molhado: q.molhado || 0, temperatura: 36.8, sujeira: 0 }); sim.sono.fadiga = () => q.fadiga || 0; return q;
}
/** Põe um item com o jogador e devolve o item que ficou com ele. */
export function comigo(sim, tipo, extra) { const i = sim.itens.criar(tipo, extra), j = sim.jogador; if (!j.maos.dir) j.maos.dir = i; else if (!j.maos.esq) j.maos.esq = i; else sim.itens.dar(i); return sim.itens.todosDoJogador().find((x) => x.id === i.id) || i; }
export const guardar = (sim) => { sim.jogador.maos.dir = sim.jogador.maos.esq = null; };
/** Executa o comando e espera a ação terminar, com o jogo andando. */
export function fazer(sim, comando, args, limite = 400) { const r = sim.comandos.executar(comando, args); if (!r.ok) return r; for (let i = 0; i < limite * 10 && sim.acoes.atual; i++) sim.passo(0.1); return r; }
export const tratar = (sim, f, metodo, item, extra) => fazer(sim, 'TratarFerida', { ferimento: f.id, metodo, ...(item ? { item } : {}), ...extra });
/** Sem roupa nenhuma, para o golpe do teste entrar inteiro. */
export const nu = (sim) => { sim.jogador.vestindo = {}; sim.jogador.aparencia.roupas = {}; return sim; };
let n = 0;
/** Pessoa simples, no formato do contrato, perto do jogador. */
export function pessoa(sim, d = {}) {
  const j = sim.jogador, x = d.x ?? j.x + 1, z = d.z ?? j.z; const s = { tipo: 'npc', id: `teste${++n}`, nome: 'Aparecida Souza', apelido: 'Cida', sexo: 'f', idade: 40, vivo: true, k: j.k, ang: 0, r: 0.28, vel: 0, pose: { acao: 'parado', t: 0, dur: 0 }, aparencia: { sexo: 'f', altura: 1.6, massa: 1, pele: '#8d5a3a', cabelo: { tipo: 'curto', cor: '#1c1512' }, roupas: {}, sangue: 0, molhado: 0, sujeira: 0.2, faltando: [], feridas: [] }, maos: { dir: null, esq: null }, bolsos: { vol: 14, itens: [] }, vestindo: {}, habilidades: {}, dormindo: false, segue: false, tracos: { coragem: 0.5, honestidade: 0.5 }, op: { conf: 0.6, afeto: 0.6, medo: 0 }, saude: {}, mente: {}, infeccao: {}, corpo: {}, ...d };
  s.x = s.xa = x; s.z = s.za = z; s.y = s.ya = sim.mundo.alturaSuave(x, z, s.k) || 0; sim.npcs.lista.push(s); return s;
}
/** Tira quem não é meu da cena, para o teste ter só quem ele pôs. */
export function sozinho(sim) { sim.npcs.lista.length = 0; sim.serenados.lista.length = 0; }
export const frasesDe = (sim) => { const l = []; sim.eventos.em('frase', (e) => l.push(e.texto)); return l; };
export const ouvir = (sim, nome) => { const l = []; sim.eventos.em(nome, (e) => l.push(e)); return l; };
export async function recarregar(sim) { const d = JSON.parse(JSON.stringify(sim.salvar())); return Simulacao.carregar(d, { dados, gerador: { agora: (x, z) => gerarPatio({ dados }, x, z) } }); }
