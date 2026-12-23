// Fase 4, seção 10.1: "portas, janelas e barricadas têm resistência e acumulam dano de vários agentes". Quatro no beco contra a porta da casa de cima.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rodar, semFalhas } from '../apoio.js';
import { patio, climaFixo, porSerenado, olhando, num, relogio, PASSO, fazer } from './fase4_5_ajuda.js';

/** Jogador dentro da casa de cima, que só tem a porta do beco (22, 34). Os serenados o veem pela porta aberta; ele fecha. */
async function cerco(semente, quantos, { tabuas = 0, vida } = {}) {
  const sim = await patio({ semente, x: 23.5, z: 34.5 }); climaFixo(sim, { umidade: 0.92 }); const m = sim.mundo, janela = m.abertura(26, 37, 0, 2); m.tirar(janela); m.mudarParede(26, 37, 0, 2, 'parede'); const porta = m.abertura(22, 34, 0, 3); assert.equal(porta?.tipo, 'porta_madeira');
  const golpes = []; sim.eventos.em('objeto:golpe', (e) => { if (e.obj === porta || e.obj?.id === porta.id) golpes.push({ quem: e.quem?.id, dano: e.dano, t: sim.segundos }); }); m.mudar(porta, { aberta: true }); const l = []; for (let i = 0; i < quantos; i++) l.push(porSerenado(sim, 20.5 + (i & 1), 32.5 + i, { estado: 'vagando' }));
  let viram = false; for (let t = 0; t < 6 && !viram; t += 0.2) { for (const s of l) s.ang = olhando(s, sim.jogador); sim.jogador.por(24.5, 34.5, 0); rodar(sim, 0.2, PASSO); viram = l.every((s) => ['perseguindo', 'atacando'].includes(s.estado)) || t > 1.5; if (sim.jogador.agarrado) break; }
  for (const s of l) { sim.serenados.soltar?.(s, 'escapou'); s.x = s.xa = 20.5 + (l.indexOf(s) & 1) * 0.9; s.z = s.za = 32.9 + l.indexOf(s) * 0.9; s.k = 0; } sim.jogador.agarrado = null; m.mudar(porta, { aberta: false, ...(vida ? { vida } : {}), ...(tabuas ? { tabuas } : {}) }); sim.jogador.por(27.5, 34.5, 0); return { sim, porta, l, golpes };
}
/** Segundos até a porta cair, com o jogador fazendo barulho lá dentro de vez em quando. */
function ateCair({ sim, porta }, limite) { const t0 = sim.segundos; for (let t = 0; t < limite && !porta.quebrada; t += 0.5) { if (Math.round(t * 2) % 8 === 0) sim.som.emitir({ tipo: 'panela', x: 24.5, z: 34.5, k: 0, fonte: sim.jogador }); sim.jogador.por(27.5, 34.5, 0); rodar(sim, 0.5, PASSO); } return porta.quebrada ? sim.segundos - t0 : Infinity; }

test('vários batendo na mesma porta somam o dano: quatro derrubam bem antes de um', async () => {
  const crono = relogio(44), um = [], quatro = [], linhas = [];
  for (const s of ['p1', 'p2', 'p3']) for (const n of [1, 4]) {
    const c = await cerco(s, n); const vida0 = c.porta.vida ?? c.sim.dados.moveis.porta_madeira.vida; const t = ateCair(c, n === 1 ? 420 : 240); const quem = new Set(c.golpes.map((g) => g.quem)), soma = c.golpes.reduce((a, g) => a + (g.dano || 0), 0); (n === 1 ? um : quatro).push(t); linhas.push(`${s}, ${n} batendo: ${Number.isFinite(t) ? `caiu em ${num(t, 0)} s` : 'não caiu'}, ${c.golpes.length} golpes de ${quem.size} serenado(s), dano somado ${num(soma, 0)} de ${vida0}`);
    if (n === 4) assert.ok(quem.size >= 2, `O dano da porta devia vir de mais de um serenado.\n  ${linhas.join('\n  ')}`); if (Number.isFinite(t)) assert.ok(soma >= vida0 * 0.95, `A porta caiu com menos dano do que ela aguenta.\n  ${linhas.join('\n  ')}`); crono.confere(`o cerco ${s} com ${n}`); semFalhas(c.sim, 'serenados', 'construcao');
  }
  const texto = `\n  ${linhas.join('\n  ')}`; assert.ok(quatro.every(Number.isFinite), `Quatro serenados despertos deviam derrubar uma porta de madeira em até 4 minutos.${texto}`); const m = (l) => l.reduce((a, b) => a + Math.min(b, 420), 0) / l.length; assert.ok(m(quatro) < m(um) * 0.6, `Quatro deviam ser bem mais rápidos do que um: média ${num(m(quatro), 0)} s contra ${num(m(um), 0)} s.${texto}`);
});
test('o estrago fica: quem chega depois continua de onde o outro parou', async () => {
  const c = await cerco('fica', 2); const cheia = c.porta.vida ?? c.sim.dados.moveis.porta_madeira.vida; for (let t = 0; t < 200 && (c.porta.vida ?? cheia) > cheia * 0.6 && !c.porta.quebrada; t++) { c.sim.jogador.por(27.5, 34.5, 0); if (t % 4 === 0) c.sim.som.emitir({ tipo: 'panela', x: 24.5, z: 34.5, k: 0, fonte: c.sim.jogador }); rodar(c.sim, 1, PASSO); }
  const meio = c.porta.vida; assert.ok(meio < cheia, `Em 200 s de cerco a vida da porta não saiu de ${cheia}.`); climaFixo(c.sim, { umidade: 0.1 }); for (const s of c.l) { s.x = s.xa = 60.5; s.z = s.za = 100.5; } rodar(c.sim, 600, 0.25); assert.equal(c.porta.vida, meio, `Quatro horas depois, sem ninguém batendo, a porta devia continuar com ${num(meio, 0)} de vida; tem ${num(c.porta.vida, 0)}.`);
  climaFixo(c.sim, { umidade: 0.92 }); const novo = porSerenado(c.sim, 20.5, 34.5, { estado: 'vagando', ang: Math.PI / 2 }); const antes = c.golpes.length; const caiu = ateCair(c, 420); const dele = c.golpes.slice(antes); assert.ok(dele.some((g) => g.quem === novo.id), 'O que chegou depois ouviu gente lá dentro por 7 minutos e não bateu na porta.'); assert.ok(Number.isFinite(caiu), 'Ele devia terminar o serviço do primeiro em até 7 minutos.'); const dano = dele.reduce((a, g) => a + g.dano, 0); assert.ok(dano < cheia * 0.95, `A porta tinha só ${num(meio, 0)} de ${cheia} e ainda precisou de ${num(dano, 0)} de dano para cair.`);
});
test('barricada segura mais: porta com 3 tábuas demora pelo menos 40% a mais que a porta nua', async () => {
  const nua = [], pregada = []; for (const s of ['t1', 't2']) { nua.push(ateCair(await cerco(s, 4), 240)); pregada.push(ateCair(await cerco(s, 4, { tabuas: 3 }), 600)); } const m = (l) => l.reduce((a, b) => a + Math.min(b, 600), 0) / l.length; assert.ok(nua.every(Number.isFinite), `A porta nua devia cair em até 4 minutos com quatro batendo; veio ${nua.map((t) => num(t, 0))}.`); assert.ok(m(pregada) > m(nua) * 1.4, `Nua: ${num(m(nua), 0)} s. Com 3 tábuas: ${num(m(pregada), 0)} s.`);
});
test('o jogador prega tábua com o comando PregarTabua, e sem material ouve o motivo', async () => {
  const { sim, porta } = await cerco('prega', 0); sim.jogador.por(23.5, 34.5, 0); const sem = sim.comandos.executar('PregarTabua', { obj: porta }); assert.equal(sem.ok, false, 'Sem tábua, prego nem martelo não devia dar para pregar.'); assert.ok(!/desconhecido/i.test(sem.motivo), `O comando PregarTabua ainda não existe: "${sem.motivo}".`);
  for (const [tipo, qtd] of [['tabua', 2], ['prego', 20], ['martelo', 1]]) sim.itens.dar(sim.itens.criar(tipo, { qtd })); const r = fazer(sim, 'PregarTabua', { obj: porta }); assert.equal(r.ok, true, `Com tábua, 20 pregos e martelo foi negado: "${r.motivo}".`); assert.ok((porta.tabuas || 0) >= 1, `Depois de pregar, a porta devia ter uma tábua; tem ${porta.tabuas || 0}.`); assert.ok(sim.comandos.motivo('AbrirPorta', { obj: porta }), 'Porta pregada não devia abrir.');
});
test('batida na porta faz barulho que se ouve de dentro', async () => { const c = await cerco('barulho', 3); let ouviu = 0; c.sim.eventos.em('ouviu', (e) => { if (e.tipo === 'batida_porta' || e.tipo === 'arrombar') ouviu++; }); ateCair(c, 60); assert.ok(c.golpes.length > 0, 'Em 60 s ninguém bateu na porta.'); assert.ok(ouviu > 0, `${c.golpes.length} golpes na porta e o jogador, a 5 m, não ouviu nenhuma batida (evento "ouviu").`); });
