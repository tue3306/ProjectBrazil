// Hospital do Turno da Noite: ali não entra arma. Aviso, segundo aviso, consequência; quem guarda no armário é bem recebido.
import test from 'node:test';
import { assert, naCasa, ir, dar, fazer, escutar, rodar, semFalhas, avisos } from './cena.js';
const dentro = (casa) => casa.porta.dentro;
test('armado dentro do hospital: avisam, avisam de novo e botam para fora; entregar as armas resolve e elas voltam na saída', async () => {
  const { sim, g, casa } = await naCasa('turno_da_noite'); const f = escutar(sim), av = avisos(sim); const guarda = sim.npcs.lista.find((s) => s.grupo === g.id && s.oficio === 'guarda') || sim.npcs.lista[0];
  const faca = dar(sim, 'facao'); ir(sim, dentro(casa)); const p = sim.npcs.lugares.livrePerto(sim.jogador.x, sim.jogador.z, sim.jogador.k, 30, null, guarda); Object.assign(guarda, { x: p.x, z: p.z, k: p.k, dormindo: false }); guarda.papel = { tipo: 'espera', x: p.x, z: p.z, k: p.k, chamou: true }; const rep0 = g.rep;
  assert.ok(sim.grupos.leis.dentro(g.id, sim.jogador), 'o jogador está dentro do prédio'); assert.ok(sim.grupos.leis.armasDoJogador().length === 1, 'facão conta como arma'); rodar(sim, 4, 0.1); assert.ok(f.length, 'ninguém disse nada para quem entrou armado'); assert.equal(g.rep, rep0, 'o primeiro aviso não custa nada');
  const motivo = sim.escambo.motivo(guarda) || sim.grupos.leis.recusa(guarda); assert.ok(motivo, 'negociam com arma na cinta dentro do hospital'); const falas = f.length;
  fazer(sim, 'EntregarArmas', { grupo: g.id }); assert.ok(!sim.itens.todosDoJogador().includes(faca) && g.armas.length === 1, 'a arma foi para o armário'); assert.equal(sim.grupos.leis.recusa(guarda), null, 'sem arma, voltam a negociar'); rodar(sim, 40, 0.1); assert.ok(g.rep >= rep0, `respeitar a regra não pode piorar a reputação (${rep0} → ${g.rep})`); assert.ok(!(g.barrado > sim.tempo.minutos));
  fazer(sim, 'PegarArmas', { grupo: g.id }); assert.ok(sim.itens.todosDoJogador().some((i) => i.id === faca.id), 'a arma volta inteira'); const antes = g.rep; rodar(sim, 26 + 45, 0.1); assert.ok(f.length > falas, 'continuou armado lá dentro e ninguém cobrou'); assert.ok(g.rep < antes, 'ignorar dois avisos tem de custar'); assert.ok(g.barrado > sim.tempo.minutos, 'fica barrado por um dia'); assert.ok(av.length, 'a tela avisa que fechou a porta'); semFalhas(sim, 'npcs', 'grupos', 'escambo');
});
test('panela, vassoura e faca de cozinha não são arma para o porteiro; quem não tem nada ouve que não tem o que guardar', async () => {
  const { sim, g } = await naCasa('turno_da_noite', { semente: 'casa2' }); dar(sim, 'faca_cozinha'); assert.equal(sim.grupos.leis.armasDoJogador().length, 0); const m = sim.comandos.motivo('EntregarArmas', { grupo: g.id }); assert.ok(m && !/^sociedade\./.test(m), m); assert.ok(sim.comandos.motivo('EntregarArmas', { grupo: 'alvorada' }), 'a Associação não tem armário de armas');
});
