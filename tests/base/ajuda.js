// Ajuda das provas da base: pátio vazio, material à mão, tempo que corre, clima parado e serenado posto a dedo.
import assert from 'node:assert/strict';
import { noPatio, rodar, dados, ctx, semFalhas } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
import { gerarPatio } from '../../jogo/world/geracao/patio.js';
import { DX, DZ, PAREDES } from '../../jogo/world/tabelas.js';
export { assert, noPatio, rodar, dados, semFalhas, DX, DZ, PAREDES };

/** Pátio de prova sem ninguém por perto. nivel: habilidades de obra já aprendidas (0 a 10). */
export async function patio({ x = 20.5, z = 40.5, k = 0, semente = 'base', nivel = 0, opcoes = {}, umidade = 0.5, chuva = 0, temp = 24 } = {}) {
  const sim = await noPatio({ semente, lugar: { x, z, k }, opcoes: { populacao: 0, npcs: 0, ondas: 'desligadas', eventos: 0, fome: 0, sede: 0, sono: 0, ...opcoes } }); sim.acoes.cancelar('prova'); limpar(sim); clima(sim, { umidade, chuva, temp }); habil(sim, nivel); return sim;
}
/** Tira do pátio o que atrapalha a prova: lixo, corpo, bilhete. */
export function limpar(sim) { for (const o of [...sim.mundo.objetos.values()]) if (o.lado === undefined && ['bilhete', 'saco_lixo', 'corpo', 'poca_sangue'].includes(o.tipo)) sim.mundo.tirar(o); }
export function clima(sim, { umidade = 0.5, chuva = 0, temp = 24, vento = 0.1, sol = 0.4 } = {}) {
  const c = sim.clima, a = { temp, umidade, vento: { x: 1, z: 0, forca: vento }, nuvens: chuva ? 1 : 0.1, chuva, neblina: 0, raio: false, sol, lua: 0.5, estado: chuva > 0.7 ? 'temporal' : chuva > 0 ? 'chuva' : 'limpo' }; c.agora = () => a; c.umidadeEm = () => umidade; c.temperaturaEm = () => temp; for (const m of ['passo', 'minuto', 'hora', 'dia']) c[m] = () => {}; return a;
}
export function habil(sim, nivel, ids = ['carpintaria', 'alvenaria', 'costura', 'mecanica', 'eletrica', 'hidraulica', 'agricultura', 'cozinha', 'conservacao']) { if (nivel > 0) for (const h of ids) for (let i = 0; i < 400 && sim.habilidades.nivel(h) < nivel; i++) sim.habilidades.usar(h, 20, 1); }
/** Material no chão, ao lado de quem constrói. dar(sim, { tabua: 4, prego: 30, martelo: 1 }) */
export function dar(sim, itens) { const j = sim.jogador; for (const [tipo, qtd] of Object.entries(itens)) { const d = dados.itens[tipo]; assert.ok(d, `não existe o item ${tipo}`); if (tipo === 'balde' && qtd > 0) { for (let i = 0; i < qtd; i++) sim.itens.largar(sim.itens.criar('balde', { liquido: { tipo: 'agua', litros: 10 } }), j.x, j.z, j.k); continue; } sim.itens.largar(sim.itens.criar(tipo, { qtd: d.usos ? Math.ceil(qtd / d.usos) : qtd }), j.x, j.z, j.k); } }
/** Tudo que uma construção pede, com ferramenta e folga. */
export function kit(sim, id, vezes = 1) { const C = dados.construcoes[id], j = sim.jogador; assert.ok(C, `não existe a construção ${id}`); const soma = {}; for (const e of C.etapas) { for (const [c, q] of Object.entries(e.usa || {})) { const um = escolher(c); soma[um] = (soma[um] || 0) + q; } for (const f of e.ferramentas || []) soma[escolher(f)] ??= 1; } for (const [tipo, q] of Object.entries(soma)) { if (tipo === 'agua') { dar(sim, { balde: Math.ceil((q * vezes) / 10) }); continue; } const u = dados.itens[tipo].usos; sim.itens.largar(sim.itens.criar(tipo, { qtd: Math.ceil((q * vezes) / (u || 1)) }), j.x, j.z, j.k); } }
const POR_ETIQUETA = {}; function escolher(c) { const um = c.split('|')[0]; if (um === 'agua' || dados.itens[um]) return um; if (!POR_ETIQUETA[um]) POR_ETIQUETA[um] = Object.keys(dados.itens).find((i) => dados.itens[i].etiquetas.includes(um) && !dados.itens[i].etiquetas.includes('veste')) || um; return POR_ETIQUETA[um]; }
export const semNada = (sim) => { for (const o of [...sim.mundo.objetos.values()]) if (o.tipo === 'item_chao') sim.mundo.tirar(o); };
/** Executa e espera a ação acabar. */
export function fazer(sim, comando, args = {}, limite = 600, dt = 0.1) {
  const de = sim.segundos, r = sim.comandos.executar(comando, args); if (!r.ok) return { ...r, segundos: 0 }; let cancelou = null; const fim = sim.eventos.em('acao:cancelou', (e) => { cancelou = e.motivo || 'cancelada'; }); let resta = limite; while ((sim.acoes.atual || sim.acoes.fila.length) && resta > 0) { sim.passo(dt); resta -= dt; } for (let i = 0; i < 60 && sim.jogador.pulo; i++) sim.passo(0.05); fim(); return { ...r, ok: !cancelou && resta > 0, motivo: cancelou, segundos: sim.segundos - de };
}
export function deuCerto(r, oque) { assert.equal(r.ok, true, `${oque}: ${r.motivo}`); return r; }
/** Ergue de uma vez, com material de sobra e cura já passada. Devolve a célula. */
export function erguer(sim, id, x, z, k, r = 0, lado, extra = {}) { kit(sim, id); const q = fazer(sim, 'Construir', { receita: id, x, z, k, r, lado, ...extra }, 4000, 0.25); if (!q.ok) return q; for (let n = 0; n < 6; n++) { const o = obraEm(sim, x, z, k); if (!o) break; if (o.obra.cura) sim.construcao.obras.curar(o, 1e6); else { kit(sim, id); const c = fazer(sim, 'ContinuarObra', { obj: o }, 4000, 0.25); if (!c.ok) return c; } } semNada(sim); return q; }
export const obraEm = (sim, x, z, k) => sim.mundo.objetosPerto(x + 0.5, z + 0.5, 3.4).find((o) => o.obra && (o.obra.alvo.x === x && o.obra.alvo.z === z || Math.abs(o.x - x) + Math.abs(o.z - z) <= 1));
export function ouvir(sim, ...nomes) { const l = []; for (const n of nomes) sim.eventos.em(n, (e) => l.push({ n, ...e })); return l; }
export function frases(sim) { const l = []; for (const n of ['frase', 'aviso']) sim.eventos.em(n, (e) => l.push(e.texto)); return l; }
export function serenado(sim, x, z, k = 0, extra = {}) { const s = sim.serenados.criar({ x, z, k, y: sim.mundo.altura(x, z, k), estado: 'vagando', ...extra }); assert.ok(s); return s; }
/** Bate n vezes por segundo como um serenado bateria, sem a teimosia dele no caminho. Devolve quantas pancadas até quebrar. */
export function pancadas(sim, o, { dano = 3.4, quem = [null], limite = 20000 } = {}) { let n = 0; const j = sim.jogador, onde = { x: j.x, z: j.z, k: j.k }; j.por(80.5, 90.5, 0); while (n < limite) { if (sim.construcao.danificar(o, dano, quem[n % quem.length], 'batida')) { n++; break; } n++; if (!sim.mundo.objetos.has(o.id)) break; } j.por(onde.x, onde.z, onde.k); return n; }
/** Salva, vira texto e volta em outra partida. */
export async function recarregar(sim) { const d = JSON.parse(JSON.stringify(sim.salvar())); const c = ctx(sim.semente ?? 'base'); return Simulacao.carregar(d, { dados, gerador: { agora: (sx, sz) => gerarPatio(c, sx, sz) } }); }
export const opcao = (sim, alvo, comando, fn = () => true) => sim.interacoes.opcoes(alvo).find((o) => o.comando === comando && !o.motivo && fn(o.args)) || null;
/** Todas as aberturas de um cômodo. */
export function aberturasDe(sim, c) { const l = [], m = sim.mundo; for (let z = c.z0; z < c.z1; z++) for (let x = c.x0; x < c.x1; x++) if (m.comodo(x, z, c.k) === c) for (let q = 0; q < 4; q++) { const o = m.abertura(x, z, c.k, q); if (o && !l.includes(o)) l.push(o); } return l; }
