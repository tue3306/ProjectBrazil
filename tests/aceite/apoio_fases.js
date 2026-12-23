// Ajuda das provas de aceite das fases 0 a 3. Só usa o que o CONTRATO promete: comandos, eventos, querer e as leituras da seção 10.
import assert from 'node:assert/strict';
import { noPatio, rodar, dados } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
import { gerarPatio } from '../../jogo/world/geracao/patio.js';
import { NADA } from '../../jogo/world/mundo.js';
import { DX, DZ } from '../../jogo/world/tabelas.js'; import { recomecarFrases } from '../../jogo/core/texto.js';
export { assert, dados, rodar, NADA, Simulacao };

/** Sem ameaça, sem gente e sem evento raro: o que muda no corpo é só o que a prova provoca. */
export const CALMO = Object.freeze({ populacao: 0, npcs: 0, eventos: 0, doencas: 0, ondas: 'desligadas', ameaca_crescente: false });
export const SEM_FOME = Object.freeze({ ...CALMO, fome: 0, sede: 0 });

// ---- prazo: nenhum arquivo passa de 50 s, nem com o jogo pronto e lento -------------------------------------------
const PRAZO = 44000; let passos = 0;
export function noPrazo() { const ms = performance.now(); if (ms > PRAZO) throw new Error(`a prova passou de ${PRAZO / 1000} s sem terminar: ${passos} passos de simulação, ${(ms / Math.max(1, passos)).toFixed(2)} ms por passo. O jogo está lento demais para um pátio vazio.`); }

// ---- montar e andar no tempo --------------------------------------------------------------------------------------
/** pontos: coisas que o gerador de mapa pediria a mais no setor (veículo parado, pessoa), no formato da seção 3 do contrato. */
export async function patio({ x, z, k = 0, opcoes = CALMO, pessoa = {}, semente = 'aceite', pontos } = {}) {
  const op = { semente, opcoes, pessoa: { nome: 'Prova', tracos: [], ...pessoa }, ...(x === undefined ? {} : { lugar: { x, z, k } }) }; if (!pontos) return semFantasma(await noPatio(op));
  const g = geradorDoPatio(semente); const sim = new Simulacao({ dados, semente, opcoes, gerador: { agora: (sx, sz) => { const s = g.agora(sx, sz); if (!sx && !sz) s.pontos.push(...pontos.map((p) => ({ k: 0, ...p }))); return s; } } }); await sim.comecar({ pessoa: op.pessoa, lugar: op.lugar ?? { x: 20.5, z: 40.5, k: 0 } }); return semFantasma(sim);
}
/** Ação sem duração nunca acaba e prende todas as outras na fila. A prova 'mundo novo começa sem ação' (fase1) cobra esse defeito; aqui ela sai do caminho para não esconder os outros. */
export function semFantasma(sim) { if (sim.acoes.atual && !(sim.acoes.atual.segundos > 0)) sim.acoes.cancelar('prova'); return sim; }
/** Roda minutos de jogo. aCada(sim, n) roda a cada minuto; se devolver true, para. Devolve quantos minutos passaram. */
export function minutos(sim, quantos, { dt = 0.25, aCada } = {}) {
  const seg = sim.tempo.segundosPorMinuto; let n = 0;
  while (n < quantos) { const f = Math.min(1, quantos - n); for (let i = 0, m = Math.max(1, Math.round((seg * f) / dt)); i < m; i++) { sim.passo((seg * f) / m); passos++; } n += f; noPrazo(); if (aCada?.(sim, n)) break; }
  return n;
}
/** Roda até o relógio marcar a hora (0 a 24), sempre para a frente. */
export function ateHora(sim, hora, op) { const alvo = (((hora - sim.tempo.hora) % 24) + 24) % 24; return minutos(sim, alvo * 60, op); }
/** Roda segundos de verdade em passo de tela. aCada devolve true para parar. */
export function segundos(sim, s, { dt = 1 / 60, aCada } = {}) { for (let t = 0; t < s; t += dt) { sim.passo(dt); if ((++passos & 255) === 0) noPrazo(); if (aCada?.(sim, t)) return true; } return false; }

// ---- comandos -----------------------------------------------------------------------------------------------------
/** Pede, espera a ação acabar e reprova dizendo o motivo se o jogo recusar. */
export function fazer(sim, nome, args = {}, { max = 240, para = '' } = {}) {
  assert.ok(sim.comandos.lista.has(nome), `O comando ${nome} não existe ainda: ninguém o registrou em sim.comandos${para && ` (preciso dele para ${para})`}.`);
  const r = sim.comandos.executar(nome, args); assert.ok(r.ok, `${nome} foi recusado${para && ` (${para})`}: "${r.motivo}".`);
  acabar(sim, max, nome); return r;
}
/** Como fazer, mas devolve { ok, motivo } sem reprovar. */
export function tentar(sim, nome, args = {}, max = 240) { if (!sim.comandos.lista.has(nome)) return { ok: false, motivo: `o comando ${nome} não existe` }; const r = sim.comandos.executar(nome, args); if (r.ok) acabar(sim, max, nome); return r; }
export function acabar(sim, max = 240, nome = 'a ação') { for (let t = 0; (sim.acoes.atual || sim.acoes.fila.length) && t < max; t += 1 / 15) { sim.passo(1 / 15); if ((++passos & 255) === 0) noPrazo(); } assert.ok(!sim.acoes.atual, `${nome} não acabou em ${max} s de jogo.`); }
export function registrados(sim, nomes, area) { const faltam = nomes.filter((n) => !sim.comandos.lista.has(n)); assert.deepEqual(faltam, [], `Comandos da área "${area}" que o contrato promete e ninguém registrou: ${faltam.join(', ')}. Sem eles, os botões da tela não fazem nada.`); }

// ---- itens --------------------------------------------------------------------------------------------------------
export const carregados = (sim, tipo) => sim.itens.todosDoJogador().filter((i) => !tipo || i.tipo === tipo);
export const quantos = (sim, tipo) => carregados(sim, tipo).reduce((s, i) => s + (i.qtd ?? 1), 0);
/** Cria um item e põe com o jogador. Reprova se ele não aparecer entre as coisas do jogador. */
export function dar(sim, tipo, extra = {}) {
  assert.ok(dados.itens[tipo], `Não existe o item "${tipo}" em itens.json.`); const j = sim.jogador, item = sim.itens.criar(tipo, extra), antes = quantos(sim, tipo); sim.itens.dar(item); const achar = () => carregados(sim).find((i) => i.id === item.id); let dele = achar(); if (!dele && quantos(sim, tipo) > antes) dele = carregados(sim, tipo).at(-1);   // juntou numa pilha
  if (!dele) {   // não coube nos bolsos nem nas mãos: a prova veste uma mochila grande e põe lá dentro
    for (const o of sim.mundo.objetosPerto(j.x, j.z, 3)) if (o.item?.id === item.id) sim.mundo.tirar(o); const def = dados.itens[tipo]; if (def.veste && def.recipiente_l && !j.vestindo[def.veste]) j.vestindo[def.veste] = item; else { const m = (j.vestindo.costas ??= sim.itens.criar('mochila_cargueira', { itens: [] })); (m.itens ??= []).push(item); } dele = achar();
  }
  assert.ok(dele, `itens.dar(${tipo}) não colocou o item com o jogador, nem ele aparece dentro da mochila que está nas costas: itens.todosDoJogador() veio com ${carregados(sim).length} coisa(s), nenhuma ${tipo}.`); return dele;
}
/** Come ou bebe um item pelo comando certo. */
export function consumir(sim, item, args = {}) {
  const bebida = item.liquido || dados.itens[item.tipo].etiquetas.includes('bebida'); const ordem = bebida ? ['BeberItem', 'ComerItem'] : ['ComerItem', 'BeberItem']; const motivos = [];
  for (const nome of ordem) { const r = tentar(sim, nome, { item, ...args }); if (r.ok) return nome; motivos.push(`${nome}: ${r.motivo}`); } assert.fail(`Não consegui consumir ${item.tipo}. ${motivos.join(' | ')}`);
}
/** Todos os itens vivos de um salvamento, com o caminho de cada um: serve para achar item sumido ou repetido. */
export function itensDoSalvo(d) { const m = new Map(); const ver = (v, onde) => { if (!v || typeof v !== 'object') return; if (typeof v.tipo === 'string' && typeof v.id === 'string' && Object.hasOwn(dados.itens, v.tipo) && 'cond' in v) { if (!m.has(v.id)) m.set(v.id, []); m.get(v.id).push(onde); } for (const k in v) ver(v[k], onde ? `${onde}.${k}` : k); }; ver(d, ''); return m; }

export const AGUA = Object.freeze({ tipo: 'agua', tratada: true, turva: false, quimica: false });
/** Bebe tantos litros de água boa de uma garrafa que a prova mantém cheia. */
export function beberAgua(sim, litros) { let g = carregados(sim, 'garrafa_pet')[0]; if (!g) g = dar(sim, 'garrafa_pet', { liquido: { ...AGUA, litros: 2 } }); g.liquido = { ...AGUA, litros: 2 }; fazer(sim, 'BeberItem', { item: g, litros }, { para: 'beber água' }); }
/** Põe lenha ou carvão e acende, com fósforo, como um jogador faria. */
export function acender(sim, obj, combustivel = ['lenha', 'lenha', 'jornal']) { encostar(sim, obj); for (const c of combustivel) tentar(sim, 'Abastecer', { obj, item: dar(sim, c) }); if (!carregados(sim, 'fosforo').length) dar(sim, 'fosforo'); fazer(sim, 'AcenderFogo', { obj }, { para: `acender ${obj.tipo}` }); }

// ---- leituras -----------------------------------------------------------------------------------------------------
export function nivelDe(sim, id, sistema = 'corpo') {
  const l = sim[sistema].niveis?.() ?? []; const n = l.find((x) => x.id === id); assert.ok(n, `sim.${sistema}.niveis() não traz "${id}" (veio: ${l.map((x) => x.id).join(', ') || 'lista vazia'}). O jogador não tem como saber disso.`); return n;
}
export function quadroDe(sim, campo) { const q = sim.corpo.quadro?.(); assert.ok(q, 'sim.corpo.quadro() ainda não existe; é dele que a tela do corpo tira peso, kcal, estômago, temperatura e sujeira.'); assert.ok(q[campo] !== undefined, `sim.corpo.quadro() não traz "${campo}" (veio: ${Object.keys(q).join(', ')}).`); return q[campo]; }
/** Número de um campo que pode vir como número ou como { valor | volume | litros | cheio | parte }. */
export function numero(v, nome = 'valor') { if (typeof v === 'number') { assert.ok(Number.isFinite(v), `${nome} não é um número válido: ${v}`); return v; } if (v && typeof v === 'object') for (const c of ['valor', 'volume', 'vol', 'litros', 'cheio', 'parte', 'nivel', 'kcal']) if (typeof v[c] === 'number') return v[c]; assert.fail(`${nome} devia ser um número, veio ${JSON.stringify(v)}`); }
export const kcal = (sim) => numero(quadroDe(sim, 'kcal'), 'corpo.quadro().kcal');
/** 0..1 de panico, estresse, tristeza, tedio ou solidao. */
export const mente = (sim, id) => (typeof sim.mente.valor === 'function' ? sim.mente.valor(id) : nivelDe(sim, id, 'mente').nivel / 4);

// ---- chegar perto e andar só com querer ---------------------------------------------------------------------------
/** Célula livre encostada no objeto, no mesmo cômodo dele. */
export function aoLado(sim, obj) {
  const m = sim.mundo, [w, d] = m.tamanho(obj), casa = m.comodo(obj.x, obj.z, obj.k); const l = [];
  for (let b = -1; b <= d; b++) for (let a = -1; a <= w; a++) { if ((a < 0 || a >= w) === (b < 0 || b >= d)) continue; const x = obj.x + a, z = obj.z + b; if (Number.isNaN(m.altura(x, z, obj.k)) || m.solido(x, z, obj.k) || m.comodo(x, z, obj.k) !== casa) continue; l.push({ x: x + 0.5, z: z + 0.5, k: obj.k }); }
  assert.ok(l.length, `Não há onde ficar em pé ao lado de ${obj.tipo} em ${obj.x},${obj.z}.`); return l[0];
}
/** Põe o jogador ao lado, sem andar (só para provas de laboratório). */
export function encostar(sim, obj) { const p = aoLado(sim, obj); sim.jogador.por(p.x, p.z, p.k); const c = sim.mundo.centro(obj); sim.jogador.olharPara(c.x, c.z); return p; }
/** Segue pontos apontando querer para cada um. Para na frente de porta fechada e chama aoBater(obj). Devolve onde parou se não chegou. */
export function seguirPontos(sim, pontos, { max = 20, aoBater, correr = false, aCada } = {}) {
  const j = sim.jogador, q = j.querer; q.correr = correr;
  for (const p of pontos) {
    let chegou = false; segundos(sim, max, { aCada: () => { const dx = p.x - j.x, dz = p.z - j.z, d = Math.hypot(dx, dz); if (d < 0.22) { chegou = true; return true; } q.x = dx / d; q.z = dz / d; if (j.bateu?.obj && aoBater) aoBater(j.bateu.obj); aCada?.(sim); return false; } });
    if (!chegou) { q.x = q.z = 0; q.correr = false; return { x: +j.x.toFixed(2), z: +j.z.toFixed(2), k: j.k, queria: p, bateu: j.bateu?.obj?.tipo ?? null }; }
  }
  q.x = q.z = 0; q.correr = false; segundos(sim, 0.4); return null;
}
/** Abre pelo comando a porta em que o corpo encostou, como a tecla de interagir faria. */
export const abrindoPortas = (sim) => (obj) => { if (dados.moveis[obj.tipo].marcas?.includes('porta') && !obj.aberta) { const r = sim.comandos.executar('AbrirPorta', { obj }); assert.ok(r.ok, `Bati numa porta (${obj.tipo} em ${obj.x},${obj.z}) e AbrirPorta foi recusado: "${r.motivo}".`); } };
/** Vai andando até o ponto, abrindo portas. */
export function irAte(sim, alvo, op = {}) {
  const j = sim.jogador; const c = sim.nav.caminho(j, alvo, { quem: 'gente', maximo: 60000 }); assert.ok(c, `Não há caminho a pé de ${j.x.toFixed(1)},${j.z.toFixed(1)} (andar ${j.k}) até ${alvo.x},${alvo.z} (andar ${alvo.k}).`);
  const parou = seguirPontos(sim, c, { aoBater: abrindoPortas(sim), ...op }); assert.ok(!parou, `Andando até ${alvo.x},${alvo.z} o corpo travou em ${JSON.stringify(parou)}.`);
}
export const irAoLado = (sim, obj, op) => { irAte(sim, aoLado(sim, obj), op); const c = sim.mundo.centro(obj); sim.jogador.olharPara(c.x, c.z); };
export function acharObjeto(sim, tipo, k) { const o = [...sim.mundo.objetos.values()].find((v) => v.tipo === tipo && (k === undefined || v.k === k)); assert.ok(o, `Não achei "${tipo}" no pátio.`); return o; }

// ---- comparar estados ---------------------------------------------------------------------------------------------
/** Lista "campo: era A, voltou B" de tudo que difere entre dois dados simples. tol: diferença numérica aceita. */
export function diferencas(a, b, { tol = 1e-9, pular = () => false, max = 40 } = {}) {
  const l = []; const curto = (v) => (v === undefined ? 'nada' : JSON.stringify(v)?.slice(0, 90)); const ver = (x, y, onde) => {
    if (l.length >= max || pular(onde)) return; if (Object.is(x, y)) return; if (typeof x === 'number' && typeof y === 'number' && Math.abs(x - y) <= tol * Math.max(1, Math.abs(x))) return;
    if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) ver(x[k], y[k], onde ? `${onde}.${k}` : k); return; }
    l.push(`${onde}: era ${curto(x)}, voltou ${curto(y)}`); }; ver(a, b, ''); return l;
}
/** Tudo que o jogador consegue ver do próprio estado e do lugar, pelas leituras da seção 10. O que não existe aparece como "FALTA". */
export function retrato(sim) {
  const j = sim.jogador; const ler = (fn) => { try { const v = fn(); return v === undefined ? 'FALTA' : JSON.parse(JSON.stringify(v)); } catch (e) { return `FALTA (${e.message.slice(0, 80)})`; } }; const sorte = Math.random; Math.random = () => 0; recomecarFrases(); sim.energia.luz.cver.fill(-1);   // t() roda as frases uma a uma: aqui sempre do começo; e a claridade guardada por uns segundos é medida de novo
  try {
    const perto = sim.mundo.objetosPerto(j.x, j.z, 14).map((o) => JSON.parse(JSON.stringify(o))).sort((a, b) => (a.id < b.id ? -1 : 1)); const c = sim.mundo.comodo(j.x, j.z, j.k);
    return { relogio: sim.tempo.relogio, dia: sim.tempo.dia, data: sim.tempo.data, lugar: { x: j.x, z: j.z, k: j.k, y: j.y }, pessoa: { nome: j.nome, profissao: j.profissao, tracos: j.tracos, vivo: j.vivo, dormindo: j.dormindo, aparencia: ler(() => j.aparencia) }, maos: ler(() => j.maos), vestindo: ler(() => j.vestindo), corpo: ler(() => sim.corpo.niveis()), quadro: ler(() => sim.corpo.quadro()), fatores: ler(() => sim.corpo.fatores()), fadiga: ler(() => sim.sono.fadiga()), noite: ler(() => sim.sono.ultimaNoite), saude: ler(() => sim.saude.quadro()), dor: ler(() => sim.saude.dor()), sangue: ler(() => sim.saude.sangue()), mente: ler(() => sim.mente.niveis()), habilidades: ler(() => sim.habilidades.quadro()), lugares: ler(() => sim.itens.lugares()), peso: ler(() => sim.itens.peso()), cronica: ler(() => sim.cronica.linha()), caderno: ler(() => sim.cronica.caderno()), objetivos: ler(() => sim.objetivos.quadro()), mapa: ler(() => sim.mapa.lugares()), clima: ler(() => sim.clima.agora(j.x, j.z)), umidade: ler(() => sim.clima.umidadeEm(j.x, j.z, j.k)), energia: ler(() => sim.energia.temEnergia(j.x, j.z, j.k)), claridade: ler(() => sim.energia.claridade(j.x, j.z, j.k)), luzes: ler(() => sim.energia.luzes(j.x, j.z, 20)), agua: ler(() => sim.agua.quadro(j.x, j.z)), comodo: c ? { id: c.id, tipo: c.tipo, ambiente: ler(() => sim.ambiente.comodo(c)) } : null, serenados: sim.serenados.lista.length, gente: sim.npcs.lista.length, bichos: sim.animais.lista.length, veiculos: sim.veiculos.lista.length, perto };
  } finally { Math.random = sorte; }
}
export const geradorDoPatio = (semente = 'aceite') => ({ agora: (sx, sz) => gerarPatio({ semente, dados }, sx, sz) });
/** Passa pelo texto, como o arquivo no disco, e carrega de novo. */
export const reabrir = (d, gerador = geradorDoPatio(d.cabecalho?.semente)) => Simulacao.carregar(JSON.parse(JSON.stringify(d)), { dados, gerador });
export { DX, DZ };
