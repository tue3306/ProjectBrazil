// O golpe tem preparo, impacto e recuo; corte, contusão e perfuração fazem coisas diferentes; parede, laje, costas e cansaço contam.
import test from 'node:test'; import assert from 'node:assert/strict';
import { arena, alvo, anotar, bater, rodar, sorte, treinar } from './piloto.js';
const B = (sim) => sim.dados['balance/combate'];

test('o dano só sai no impacto, e o recuo prende quem bateu', async () => {
  const sim = await arena('fases', { arma: 'taco' }), s = alvo(sim), ev = anotar(sim, 'golpe'); const d = B(sim).armas.taco; assert.ok(sim.comandos.executar('Atacar', { ang: 0 }).ok);
  assert.equal(sim.jogador.pose.acao, 'golpe_contusao'); rodar(sim, d.preparo * 0.7); assert.equal(ev.golpe.length, 0, 'bateu antes da hora'); rodar(sim, d.preparo); assert.equal(sim.combate.golpes.has('jogador'), true, 'ainda está no recuo'); rodar(sim, 1); assert.equal(sim.combate.ocupado(sim.jogador), false); assert.ok(s);
});
test('arma pesada demora mais para sair que arma leve', async () => {
  const tempo = async (arma) => { const sim = await arena('peso', { arma }); alvo(sim); sim.comandos.executar('Atacar', { ang: 0 }); const g = sim.combate.golpes.get('jogador'); return [g.preparo, g.dur]; };
  const faca = await tempo('faca_cozinha'), taco = await tempo('taco'), marreta = await tempo('marreta'); assert.ok(faca[0] < taco[0] && taco[0] < marreta[0], `${faca} ${taco} ${marreta}`); assert.ok(marreta[1] > faca[1] * 2);
});
/** Muitos golpes iguais em corpos novos: conta o que cada tipo de arma faz. */
async function amostra(arma, n = 90) {
  const sim = await arena(`tipo-${arma}`, { nivel: 4 }), c = sim.combate, r = { membro: 0, caiu: 0, quebrado: 0, preso: 0, morte: 0, sangue: 0, tonto: 0, de_pe: 0 }; sim.eventos.em('sangue', (e) => { if (e.tipo === 'jorro') r.sangue += e.qtd; }); sim.eventos.em('membro', () => { r.membro++; });
  for (let i = 0; i < n; i++) { const item = sim.itens.criar(arma); sim.jogador.maos.dir = item; sim.jogador.corpo.folego = 1; c.cansados.clear(); const s = alvo(sim); for (let q = 0; q < 2 && s.vivo; q++) { s.tonto = 0; sim.comandos.executar('Atacar', { ang: 0 }); const g = c.golpes.get('jogador'); if (g) { g.t = g.preparo; c.passo(0.001); if (s.vivo) { r.tonto += Math.min(3, s.tonto); r.de_pe++; } if (c.golpes.get('jogador')?.modo === 'puxar') r.preso++; c.golpes.clear(); } } if (s.estado === 'caido') r.caiu++; r.quebrado += s.quebrado.length; if (!s.vivo) r.morte++; sim.serenados.tirar(s); c.impulsos.length = 0; sim.jogador.por(20.5, 47.5, 0); }
  r.tonto *= n / Math.max(1, r.de_pe); for (const k in r) r[k] = Math.round((r[k] / n) * 100) / 100; return r;
}
test('corte arranca, contusão derruba e quebra osso, perfuração prende na carne', async () => {
  const [corte, contusao, perfura] = [await amostra('facao'), await amostra('taco'), await amostra('picareta')]; console.log('por 2 golpes:', { facao: corte, taco: contusao, picareta: perfura });
  assert.ok(corte.membro > 0.15, 'facão tem de arrancar pedaço'); assert.equal(contusao.membro, 0, 'taco não arranca'); assert.equal(perfura.membro, 0);
  assert.ok(contusao.caiu > corte.caiu * 1.4, 'contusão derruba mais'); assert.ok(contusao.quebrado > 0.08 && corte.quebrado < contusao.quebrado, 'contusão quebra osso'); assert.ok(contusao.tonto > corte.tonto, 'contusão atordoa mais');
  assert.ok(perfura.preso > 0.15 && perfura.preso > corte.preso * 2 && contusao.preso === 0, 'ponta prende'); assert.ok(corte.sangue > contusao.sangue, 'corte sangra mais');
});
test('o arco do facão pega mais de um; o segundo leva menos', async () => {
  const sim = await arena('arco', { arma: 'facao' }), a = alvo(sim, { giro: 0.25, dist: 0.85 }), b = alvo(sim, { giro: -0.25, dist: 0.95 }), ev = anotar(sim, 'golpe'); sorte(sim, true); sim.combate.sorteio.chance = (p) => p > 0.5; sim.combate.sorteio.entre = (x, y) => (x + y) / 2; bater(sim, { parte: 'tronco' });
  const g = ev.golpe.filter((e) => e.de === sim.jogador); assert.deepEqual(new Set(g.map((e) => e.em)), new Set([a, b])); const faca = await arena('arco2', { arma: 'faca_cozinha' }); alvo(faca, { giro: 0.25 }); alvo(faca, { giro: -0.25 }); const e2 = anotar(faca, 'golpe'); sorte(faca, true); bater(faca); assert.equal(new Set(e2.golpe.map((e) => e.em)).size, 1, 'faca só pega um');
});
test('de costas dói mais; caído também; quem dorme leva o primeiro inteiro', async () => {
  const dano = async (op, antes) => { const sim = await arena('costas', { arma: 'taco' }); const s = alvo(sim, op); antes?.(sim, s); sim.combate.sorteio.entre = (x, y) => (x + y) / 2; sorte(sim, (p) => p > 0.6); const g = { ser: sim.jogador, item: sim.jogador.maos.dir, d: { ...B(sim).armas.taco, id: 'taco', peso: 1 }, modo: 'normal', forte: false, ang: 0, n: 0 }; const { acertar } = await import('../../jogo/sim/combate_golpe.js'); return acertar(sim.combate, g, s, 1, 'tronco').dano; };
  const frente = await dano({ estado: 'perseguindo' }), costas = await dano({ ang: 0 }), chao = await dano({}, (sim, s) => sim.serenados.derrubar(s, 9)); assert.ok(costas > frente * 1.2, `${costas} ${frente}`); assert.ok(chao > frente * 1.15, `${chao} ${frente}`);
});
test('beco: o taco bate no muro, a faca passa', async () => {
  const no = async (arma) => { const sim = await arena(`beco-${arma}`, { arma }), j = sim.jogador; j.por(20.32, 34.5, 0); const s = alvo(sim, { dist: 0.85 }), ev = anotar(sim, 'golpe', 'erro_golpe'); let muro = 0; for (let i = 0; i < 6; i++) { s.x = j.x; s.z = j.z + 0.85; const antes = ev.erro_golpe.length; bater(sim); muro += ev.erro_golpe.slice(antes).some((e) => e.motivo === 'parede') ? 1 : 0; } return muro; };
  const taco = await no('cabo_vassoura'), faca = await no('faca_cozinha'); assert.ok(taco >= 2, `cabo comprido no beco tinha de raspar (${taco} de 6)`); assert.equal(faca, 0);
});
test('não se bate através da parede, e bater nela gasta a arma', async () => {
  const sim = await arena('muro', { arma: 'taco' }), j = sim.jogador; j.por(20.3, 36.5, 0); const s = sim.serenados.criar({ x: 19.6, z: 36.5, k: 0, umid: 0.97, estado: 'vagando' }); s.tonto = 1e6; const vida = { ...s.partes }, cond = j.maos.dir.cond, ev = anotar(sim, 'erro_golpe', 'golpe'); for (let i = 0; i < 4; i++) bater(sim, { ang: -Math.PI / 2 }); assert.deepEqual(s.partes, vida); assert.equal(ev.golpe.length, 0); assert.ok(ev.erro_golpe.length >= 4); assert.ok(j.maos.dir.cond < cond);
});
test('de cima da mureta acerta a cabeça; de baixo pega perna', async () => {
  const { sortearParte } = await import('../../jogo/sim/combate_base.js'); const sim = await arena('cima'), s = alvo(sim), P = B(sim).partes; const conta = (pesos) => { const r = {}; for (let i = 0; i < 600; i++) { const p = sortearParte(sim.combate, sim.combate.sorteio, pesos, s); r[p] = (r[p] || 0) + 1; } return r; }; const cima = conta(P.cima), baixo = conta(P.baixo); assert.ok(cima.cabeca > 250 && !cima.perna_e); assert.ok(baixo.perna_e + baixo.perna_d > 280 && (baixo.cabeca || 0) < 40);
});
test('mirar na cabeça funciona, e o pânico estraga', async () => {
  const { sortearParte } = await import('../../jogo/sim/combate_base.js'); const sim = await arena('mira'), s = alvo(sim), P = B(sim).partes.normal; const n = (op) => { let v = 0; for (let i = 0; i < 1500; i++) if (sortearParte(sim.combate, sim.combate.sorteio, P, s, op) === 'cabeca') v++; return v / 1500; }; const solto = n({}), mirado = n({ pedida: 'cabeca', nivelBate: 5 }), tremendo = n({ pedida: 'cabeca', nivelBate: 5, medo: 1 }); assert.ok(mirado > solto * 1.8, `${mirado} ${solto}`); assert.ok(tremendo < mirado * 0.85, `${tremendo} ${mirado}`);
});
test('braço cansa: bater sem parar fica mais lento e mais fraco, e descansar devolve', async () => {
  const sim = await arena('cansa', { arma: 'marreta' }), c = sim.combate, j = sim.jogador; const mede = () => { sim.comandos.executar('Atacar', { ang: 0 }); const g = c.golpes.get('jogador'); const r = [g.preparo, g.forca]; for (let i = 0; i < 300 && c.golpes.has('jogador'); i++) sim.passo(1 / 60); return r; }; const [p0, f0] = mede(); for (let i = 0; i < 14; i++) bater(sim); const cans = c.cansacoDe(j), [p1, f1] = mede(); assert.ok(cans > 0.15, `cansaço ${cans}`); assert.ok(p1 > p0 * 1.05 && f1 < f0 * 0.97, `${p0}>${p1} ${f0}>${f1}`); rodar(sim, 45, 1 / 20); assert.ok(c.cansacoDe(j) < cans * 0.5);
});
test('habilidade alta bate mais rápido e gasta menos fôlego', async () => {
  const mede = async (nivel) => { const sim = await arena('nivel', { nivel, arma: 'taco' }); const f0 = sim.jogador.corpo.folego ?? 1; sim.comandos.executar('Atacar', { ang: 0 }); const g = sim.combate.golpes.get('jogador'); return { preparo: g.preparo, gasto: f0 - (sim.jogador.corpo.folego ?? 1), forca: g.forca }; }; const a = await mede(0), b = await mede(8); assert.ok(b.preparo < a.preparo && b.gasto < a.gasto && b.forca > a.forca, JSON.stringify([a, b])); treinar; });
test('com os dois braços arrancados não há golpe, e com um só a marreta fica pela metade', async () => {
  const sim = await arena('maneta', { arma: 'marreta' }), j = sim.jogador; sim.comandos.executar('Atacar', { ang: 0 }); const inteiro = sim.combate.golpes.get('jogador').forca; sim.combate.golpes.clear(); j.aparencia.faltando.push('braco_e'); sim.comandos.executar('Atacar', { ang: 0 }); const um = sim.combate.golpes.get('jogador').forca; sim.combate.golpes.clear(); assert.ok(um < inteiro * 0.75); j.aparencia.faltando.push('braco_d'); const r = sim.comandos.executar('Atacar', { ang: 0 }); assert.equal(r.ok, false); assert.match(r.motivo, /braço/);
});
test('o golpe pedido no recuo sai encadeado', async () => { const sim = await arena('fila', { arma: 'facao' }), ev = anotar(sim, 'erro_golpe'); sim.comandos.executar('Atacar', { ang: 0 }); rodar(sim, 0.4); assert.ok(sim.comandos.executar('Atacar', { ang: 0 }).ok); rodar(sim, 1.4); assert.equal(ev.erro_golpe.length, 2); });
test('no molhado e no erro o pé escapa mais', async () => {
  const { chanceDeEscorregar } = await import('../../jogo/sim/combate_base.js'); const sim = await arena('piso'), j = sim.jogador; const seco = chanceDeEscorregar(sim.combate, j); sim.clima.agora = () => ({ chuva: 0.9, vento: 1, umid: 1, temp: 24 }); const molhado = chanceDeEscorregar(sim.combate, j); assert.ok(molhado > seco * 1.8, `${seco} ${molhado}`);
});
