// Laboratório das provas do corpo e do sono: a mesma pessoa, no mesmo quarto, com ar, barulho, dor e nervos na mão da prova.
// "so" (padrão) liga só os sistemas do corpo, para uma noite custar milissegundos; { so: false } roda o jogo inteiro.
import assert from 'node:assert/strict';
import { noPatio, dados, rodar, semFalhas } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
import { gerarPatio } from '../../jogo/world/geracao/patio.js';
import { ctx } from '../apoio.js';
export { assert, dados, rodar, semFalhas, Simulacao };
export const B = dados['balance/corpo'];
export const CALMO = Object.freeze({ populacao: 0, npcs: 0, eventos: 0, doencas: 0, ondas: 'desligadas', ameaca_crescente: false });
export const QUARTO = Object.freeze({ x: 12.5, z: 31.5, k: 0 }), RUA = Object.freeze({ x: 40.5, z: 46.5, k: 0 });
const FICAM = new Set(['interacoes', 'acoes', 'portas', 'habilidades', 'corpo', 'sono', 'itens']); const nada = () => {};

/** pessoa: { sexo, altura, massa, idade, tracos }. Devolve { sim, ar, mente, dor, frases, sentiu, sons }: mude ar, mente e dor à vontade durante a prova. */
export async function cena({ lugar = QUARTO, opcoes = {}, semente = 'corpo', tracos = [], sexo = 'f', altura = 1.65, massa = 1, idade = 30, origem, so = true, ar = {}, mente = {} } = {}) {
  const sim = await noPatio({ semente, lugar, opcoes: { ...CALMO, ...opcoes }, pessoa: { nome: 'Prova', tracos, ...(origem ? { origem } : {}), aparencia: { sexo, altura, massa, idade, pele: '#8d5a3a', cabelo: { tipo: 'curto', cor: '#1c1410' }, roupas: {}, sangue: 0, faltando: [] } } });
  const lab = { sim, ar: { temp: 23, umid: 0.5, vento: 0, sol: 0, chuva: 0, ...ar }, mente: { ...mente }, dor: 0, ruido: 0, frases: [], sentiu: [], sons: [] }; const { ar: a } = lab;
  Object.assign(sim.clima, { agora: () => ({ temp: a.temp, umidade: a.umid, vento: { x: 1, z: 0, forca: a.vento }, nuvens: 0.3, chuva: a.chuva, neblina: 0, raio: false, sol: a.sol, lua: 0.3, estado: a.chuva ? 'chuva' : 'limpo' }), umidadeEm: () => a.umid, temperaturaEm: () => a.temp });
  sim.eventos.em('frase', (f) => lab.frases.push(f)); if (sim.acoes.atual) sim.acoes.cancelar('prova'); if (!so) return lab;
  sim.sistemas.forEach((s, i) => { if (!FICAM.has(sim.nomes[i])) for (const m of ['passo', 'minuto', 'hora', 'dia']) s[m] = nada; });
  sim.mente.valor = (id) => lab.mente[id] || 0; sim.mente.fatores = () => ({}); sim.mente.abalar = (o) => { lab.sentiu.push(o); }; sim.mente.aliviar = (o) => { lab.sentiu.push(o); }; sim.saude.dor = () => lab.dor; sim.som.ruidoEm = () => lab.ruido; sim.som.emitir = (s) => { lab.sons.push({ ...s, m: sim.tempo.minutos }); };
  // Fora da prova de fumaça e de mofo, o ar do quarto é bom.
  return lab;
}
/** Roda minutos de jogo. aCada(m) devolve true para parar. */
export function minutos(sim, quantos, aCada, passo = 0.5) { const seg = sim.tempo.segundosPorMinuto, n = Math.max(1, Math.round(seg / passo)); for (let m = 1; m <= quantos; m++) { for (let i = 0; i < n; i++) sim.passo(seg / n); if (aCada?.(m)) return m; } return quantos; }
export const ateHora = (sim, hora, aCada) => minutos(sim, Math.round(((((hora - sim.tempo.hora) % 24) + 24) % 24) * 60), aCada);
export const nivel = (sim, id) => { sim.corpo.mudou(); const n = sim.corpo.niveis().find((x) => x.id === id); assert.ok(n || !['fome', 'sede', 'sono', 'temperatura', 'folego', 'higiene', 'carga'].includes(id), `corpo.niveis() não tem "${id}"`); return n || { id, nivel: 0, frase: '', causa: '', tendencia: 0 }; };
export function ok(sim, nome, args = {}) { const r = sim.comandos.executar(nome, args); assert.ok(r.ok, `${nome} foi recusado: "${r.motivo}"`); return r; }
/** Executa e espera a ação acabar. */
export function fazer(sim, nome, args = {}, max = 900) { const r = ok(sim, nome, args); for (let t = 0; (sim.acoes.atual || sim.acoes.fila.length) && t < max; t += 0.1) sim.passo(0.1); assert.ok(!sim.acoes.atual, `${nome} não acabou`); return r; }
export function dar(sim, tipo, extra) { const i = sim.itens.criar(tipo, extra); const j = sim.jogador; j.vestindo.costas ??= sim.itens.criar('mochila_cargueira', { itens: [] }); (j.vestindo.costas.itens ??= []).push(i); return i; }
/** Alimenta e hidrata sem passar pela boca: quem prova o sono não quer provar a janta. */
export function bemCuidado(lab) { const c = lab.sim.corpo.c; c.sede = 0; c.estomago.solido = 0.3; c.reserva = B.energia.reserva_max; c.falta = 0; c.higiene.banho = lab.sim.tempo.minutos; lab.sim.corpo.mudou(); }
/** Põe um móvel no quarto (sem a cama que já mora lá) e devolve. */
export function movel(lab, tipo, { x = 10, z = 30, k = 0, r = 0 } = {}) { const { mundo } = lab.sim; for (const o of mundo.objetosEm(x, z, k).slice()) if (dados.moveis[o.tipo].marcas?.includes('dormir')) mundo.tirar(o); const o = mundo.por({ tipo, x, z, k, r }); assert.ok(o, `não consegui pôr ${tipo}`); return o; }
export function junto(sim, o) { const c = sim.mundo.centro(o); for (const [dx, dz] of [[0, 1.3], [1.3, 0], [0, -1.3], [-1.3, 0], [0, 0]]) { const x = c.x + dx, z = c.z + dz; if (!sim.mundo.solido(Math.floor(x), Math.floor(z), o.k)) { sim.jogador.por(x, z, o.k); return; } } }
/** Uma noite. Deita às `deita` h com a pressão S0 e dorme até acordar (ou `ate`). antes(lab) roda deitando. */
export async function noite({ local = 'cama_solteiro', deita = 23, S0 = 0.623, ate = null, despertador = false, args = {}, antes, durante, cuidado = true, tela = true, lab: pronto, ...op } = {}) {
  const lab = pronto || (await cena(op)), { sim } = lab, j = sim.jogador; if (!pronto) { sim.tempo.minutos = Math.floor(sim.tempo.minutos / 1440) * 1440 + deita * 60; j.sonoEstado.desde = sim.tempo.minutos - 16 * 60; } j.sonoEstado.S = S0; if (cuidado) bemCuidado(lab);
  const obj = local ? movel(lab, local) : null; if (obj) { if (tela) obj.mosquiteiro = { tipo: 'mosquiteiro' }; junto(sim, obj); } await antes?.(lab, obj); const t0 = sim.tempo.minutos; let dormiu = null, acordou = null; const a = sim.eventos.em('dormiu', () => { dormiu ??= sim.tempo.minutos - t0; }), b = sim.eventos.em('acordou', (e) => { acordou ??= e; });
  ok(sim, 'Dormir', { ...(obj ? { obj } : {}), ...(ate === null ? {} : { ate, despertador }), ...args }); minutos(sim, 16 * 60, (m) => { durante?.(lab, m); if (cuidado) { sim.corpo.c.sede = Math.min(sim.corpo.c.sede, 0.3); sim.corpo.c.estomago.solido = Math.max(0.2, sim.corpo.c.estomago.solido); } return !j.dormindo; }); a(); b();
  return { lab, sim, obj, latencia: dormiu, acordou, u: sim.sono.ultimaNoite, q: sim.sono.ultimaNoite?.qualidade, motivos: (sim.sono.ultimaNoite?.motivos || []).join(' | '), S: sim.sono.S };
}
export const perto = (v, alvo, tol, oque = 'valor') => assert.ok(Math.abs(v - alvo) <= tol, `${oque}: veio ${typeof v === 'number' ? v.toFixed(4) : v}, esperava ${alvo} ± ${tol}`);
/** Salva e abre de novo, como o jogo faz. */
export async function reabrir(sim, semente = 'corpo') { const c = ctx(semente); return Simulacao.carregar(JSON.parse(JSON.stringify(sim.salvar())), { dados, gerador: { agora: (sx, sz) => gerarPatio(c, sx, sz) } }); }
