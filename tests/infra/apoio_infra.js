// Cenas de prova da equipe de energia, água, fogo e ambiente.
import assert from 'node:assert/strict';
import { dados, noPatio, noMapa, rodar, rodarMinutos, semFalhas } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
export { assert, dados, noPatio, noMapa, rodar, rodarMinutos };
export const B = dados['balance/infra'];
export const MEUS = ['energia', 'agua', 'ambiente', 'fogo'];
/** Pátio vazio de serenados, com as frases e avisos guardados para conferir o que a pessoa ficou sabendo. */
export async function cena({ opcoes = {}, ...resto } = {}) { const sim = await noPatio({ opcoes: { populacao: 0, eventos: 0, ondas: 'desligadas', ...opcoes }, ...resto }); return ouvir(sim); }
export function ouvir(sim) { sim.ditas = []; sim.sons = []; sim.eventos.em('frase', (f) => sim.ditas.push(f.texto)); sim.eventos.em('aviso', (f) => sim.ditas.push(f.texto)); sim.eventos.em('som', (s) => sim.sons.push(s)); return sim; }
/** Uma das variações daquele texto foi dita? */
export const disse = (sim, chave) => { const v = TEXTO[chave]; assert.ok(v, `texto ${chave} não existe`); const l = (Array.isArray(v) ? v : [v]).map((s) => new RegExp(`^${s.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '.*')}$`)); return sim.ditas.some((d) => l.some((r) => r.test(d))); };
import { readFileSync } from 'node:fs'; export const TEXTO = JSON.parse(readFileSync(new URL('../../jogo/locale/pt_BR/infra.json', import.meta.url), 'utf8'));
/** Dá a ordem e espera a ação acabar. */
export function fazer(sim, nome, args = {}, maximo = 90, dt = 0.1) { const r = sim.comandos.executar(nome, args); if (!r.ok) return r; let resta = maximo; while (sim.acoes.atual && resta > 0) { sim.passo(dt); resta -= dt; } return { ...r, ok: resta > 0 }; }
export function feito(sim, nome, args, maximo) { const r = fazer(sim, nome, args, maximo); assert.ok(r.ok, `${nome}: ${r.motivo}`); return r; }
export function dar(sim, tipo, extra = {}) { const i = sim.itens.criar(tipo, extra); sim.itens.dar(i); return i; }
/** Leva o jogador para o lado do objeto (ou célula), numa célula em que dê para ficar. */
export function encostar(sim, o) { const m = sim.mundo, [w, d] = o.tipo && sim.dados.moveis[o.tipo] ? m.tamanho(o) : [1, 1]; let melhor = null, d0 = 1e9; for (let z = o.z - 2; z < o.z + d + 2; z++) for (let x = o.x - 2; x < o.x + w + 2; x++) { if (Number.isNaN(m.altura(x, z, o.k)) || m.solido(x, z, o.k)) continue; if (m.comodo(x, z, o.k) !== m.comodo(o.x, o.z, o.k)) continue; const q = Math.hypot(x + 0.5 - o.x - w / 2, z + 0.5 - o.z - d / 2); if (q < d0) { d0 = q; melhor = { x, z }; } } assert.ok(melhor, `sem lugar perto de ${o.tipo}`); sim.jogador.por(melhor.x + 0.5, melhor.z + 0.5, o.k); return sim; }
export const achar = (sim, tipo, f = () => true) => [...sim.mundo.objetos.values()].find((o) => o.tipo === tipo && f(o));
export const opcoesDe = (sim, obj) => sim.interacoes.opcoes({ tipo: 'objeto', obj });
export const opcoesDaCelula = (sim, x, z, k = 0) => sim.interacoes.opcoes({ tipo: 'celula', x, z, k });
/** Salva, vira texto, volta e continua. */
export async function idaEVolta(sim) { const texto = JSON.stringify(sim.salvar()); return ouvir(await Simulacao.carregar(JSON.parse(texto), { dados, gerador: sim.mundo.gerador })); }
export const estadoMeu = (sim) => JSON.parse(JSON.stringify(Object.fromEntries(MEUS.map((n) => [n, sim[n].salvar()]))));
export const saos = (sim) => semFalhas(sim, ...MEUS);
/** Fixa o clima: sem chuva, sem vento, umidade dada. Só para provas que precisam isolar uma causa. */
export function tempoFixo(sim, campos) { const c = sim.clima, agora = c.agora.bind(c); c.agora = (x, z) => ({ ...agora(x, z), ...campos }); return sim; }
/** Portas e janelas da casa do pátio. */
export const aberturas = (sim, aberta, f = (o) => o.x >= 9 && o.x < 20 && o.z >= 29 && o.z < 38) => { for (const o of [...sim.mundo.objetos.values()]) if (o.lado !== undefined && o.k === 0 && f(o)) sim.mundo.mudar(o, { aberta }); };
