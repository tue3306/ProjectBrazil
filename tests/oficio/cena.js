// Cenas da cozinha e da oficina: jogo no pátio, sem serenados soltos, com o que cada teste pede no chão.
import assert from 'node:assert/strict';
import { noPatio, rodar, rodarMinutos, dados, lerTexto } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
import { mexer } from '../../jogo/sim/cozinha_panela.js';
import { gerarPatio } from '../../jogo/world/geracao/patio.js';
export { rodar, rodarMinutos, dados, lerTexto };
export const R = dados.receitas, B = dados['balance/oficio'];
export async function cena(op = {}) { const sim = await noPatio({ semente: 'oficio', ...op, opcoes: { ...(op.opcoes || {}) } }); limpar(sim); sim.falas = []; for (const e of ['frase', 'aviso']) sim.eventos.em(e, (x) => sim.falas.push(x.texto)); vai(sim, 18.5, 35.6); return sim; }
export function limpar(sim) { for (const s of [...sim.serenados.lista]) s.vivo = false; sim.serenados.lista.length = 0; }
export const vai = (sim, x, z, ang = 0) => { Object.assign(sim.jogador, { x, z, ang }); sim.fabricacao.est.velho = true; };
/** Larga itens no pé da pessoa: [['alho', 2, { cond: 0.5 }], 'panela'] → itens. */
export function da(sim, lista) { const l = []; for (const q of lista) { const [tipo, qtd = 1, extra] = Array.isArray(q) ? q : [q]; const i = sim.itens.criar(tipo, { qtd, ...extra }); const o = sim.itens.largar(i, sim.jogador.x, sim.jogador.z, sim.jogador.k); l.push(o.item); } sim.fabricacao.est.velho = true; return l; }
export const AGUA = ['garrafao_20l', 1, { liquido: { tipo: 'agua', litros: 18, tratada: true } }];
/** Tira do alcance tudo que não é do corpo da pessoa. */
export function varrer(sim) { for (const o of [...sim.mundo.objetos.values()]) if (o.tipo === 'item_chao') sim.mundo.tirar(o); const j = sim.jogador; j.maos.dir = j.maos.esq = null; j.bolsos.itens.length = 0; for (const s in j.vestindo) if (j.vestindo[s]?.itens) j.vestindo[s].itens.length = 0; j.presos = { cintura: [], costas: [] }; for (const o of sim.mundo.objetosPerto(j.x, j.z, 4, j.k)) if (o.itens?.length) o.itens = []; sim.fabricacao.est.velho = true; }
/** Executa e espera a ação acabar. Reprova se o comando negar. */
export function faz(sim, nome, args, max = 200000) { const r = sim.comandos.executar(nome, args); assert.ok(r?.ok !== false, `${nome}: ${r?.motivo}`); let n = 0; while (sim.acoes.atual && n++ < max) sim.passo(0.25); assert.ok(!sim.acoes.atual, `${nome} não terminou`); return r; }
export const nega = (sim, nome, args) => { const r = sim.comandos.executar(nome, args); assert.equal(r?.ok, false, `${nome} devia negar`); assert.ok(r.motivo && !/^[a-z_]+\./.test(r.motivo), `motivo sem texto: ${r.motivo}`); return r.motivo; };
export const perto = (sim, tipo) => sim.itens.porPerto((i) => i.tipo === tipo).map((c) => c.item);
export const conta = (sim, tipo) => Math.round(perto(sim, tipo).reduce((n, i) => n + (i.qtd ?? 1), 0) * 1000) / 1000;
export const movel = (sim, tipo) => [...sim.mundo.objetos.values()].find((o) => o.tipo === tipo);
export const por = (sim, tipo, x, z, mais = {}) => sim.mundo.por({ tipo, x, z, k: sim.jogador.k, r: 0, ...mais });
/** Fogão a gás da casa do pátio, com botijão ligado e boca acesa. */
export function fogaoAceso(sim) { const f = movel(sim, 'fogao'); if (!movel(sim, 'botijao')) por(sim, 'botijao', 17, 36, { kg: 13, mang: 1, aberto: true }); sim.fogo.chamas.acender(f); assert.ok(sim.cozinha.calorDe(f).aceso, 'o fogão não acendeu'); return f; }
/** Primeira opção de cada papel, com folga, como lista para da(). */
export function ingredientesDe(id, { opcionais = true, vezes = 1 } = {}) {
  const l = []; for (const p of R[id].papeis || []) if (opcionais || !p.opcional) l.push(...opcaoEmItens(p.aceita[0], vezes)); return l;
}
const MED = /^([#~]?)([a-z0-9_]+)(?:\*(\d+(?:\.\d+)?)(kg|l|u)?)?$/;
export function opcaoEmItens(s, vezes = 1) {
  const m = MED.exec(s), n = (m[3] ? +m[3] : 1) * vezes, f = m[1] === '#' && B.funcoes[m[2]]; if (f) { const q = MED.exec(f.medidas[0]); return opcaoEmItens(`${q[1]}${q[2]}*${(q[3] ? +q[3] : 1) * n}${q[4] || ''}`); }
  if (m[1] === '~') return [['balde', 1, { liquido: { tipo: m[2], litros: n } }]]; const tipo = m[1] === '#' ? Object.keys(dados.itens).find((k) => dados.itens[k].etiquetas.includes(m[2])) : m[2]; const d = dados.itens[tipo]; const q = m[4] === 'kg' ? n / d.peso_kg : m[4] === 'u' ? n / (d.usos || 1) : n; return [[tipo, Math.max(1, Math.ceil(q - 1e-9))]];
}
export function ferramentasDe(rec) { return (rec.ferramentas || []).map((linha) => { const s = linha.split('|')[0], m = MED.exec(s); return m[1] === '#' ? opcaoEmItens(B.funcoes[m[2]] ? B.funcoes[m[2]].medidas[0] : s)[0] : [m[2]]; }); }
/** Roda até a panela chegar no estado (ou desiste). Mexe se a receita pedir. */
export function esperar(sim, obj, estado = 'pronto', max = 400, mexe = true) { for (let i = 0; i < max; i++) { const p = obj.panelas?.[0]; if (!p) return null; if (p.estado === estado) return p; if (mexe && R[p.r]?.mexer && p.sem >= R[p.r].mexer && !p.fora && !p.pressao) mexer(sim.cozinha.B, p); rodarMinutos(sim, 1); } return obj.panelas?.[0] ?? null; }
export function recarregar(sim) { return Simulacao.carregar(JSON.parse(JSON.stringify(sim.salvar())), { dados, gerador: { agora: (x, z) => gerarPatio({ dados }, x, z) } }); }
export const semErro = (sim) => { const f = sim.falhas.filter((x) => ['cozinha', 'fabricacao', 'itens', 'acoes'].includes(x.sistema)); assert.equal(f.length, 0, f.map((x) => x.erro.stack).join('\n')); };
