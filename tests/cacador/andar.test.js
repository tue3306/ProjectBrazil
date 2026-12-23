// Andar perto de coisa fina: o que se vê livre passa, sem parar no ar; o que está fechado continua fechado.
import test from 'node:test'; import assert from 'node:assert/strict';
import { dados, ctx } from '../apoio.js'; import { Simulacao } from '../../jogo/sim/simulacao.js'; import { setorVazio, Planta } from '../../jogo/world/setor.js'; import { TAM } from '../../jogo/world/tabelas.js';
const OX = 10 * TAM + 64, OZ = 10 * TAM + 40; const c = ctx('andar');
const sim = new Simulacao({ dados, semente: 'andar', opcoes: { npcs: 0, populacao: 0, eventos: 0 }, gerador: { agora: (sx, sz) => { const s = setorVazio(sx, sz), p = new Planta(s, c.dados); s.semGente = true; for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) p.chao(p.x0 + x, p.z0 + z, 10, 'cimento'); if (p.x0 <= OX && p.x0 + TAM > OX && p.z0 <= OZ && p.z0 + TAM > OZ) for (const x of [20, 21]) p.parede(OX + x, OZ + 6, 0, x === 20 ? 3 : 1, 'parede', 'tijolo'); return s; } } });
await sim.comecar({ pessoa: { nome: 'Teste' }, lugar: { x: OX + 0.5, z: OZ + 0.5, k: 0 } }); const j = sim.jogador;
/** Anda para +z a partir de x por até 5 s. Devolve { passou, x }. */
function andar(x, correr = false) { j.por(x, OZ + 2.5, 0); for (let t = 0; t < 5 && j.z < OZ + 9; t += 1 / 60) { j.querer.x = 0; j.querer.z = 1; j.querer.correr = correr; sim.passo(1 / 60); } j.querer.z = 0; j.querer.correr = false; return { passou: j.z >= OZ + 9, x: j.x }; }
test('quem passa ao lado de um poste não para no ar, andando ou correndo', () => {
  for (const tipo of ['poste', 'semaforo', 'hidrante', 'cadeira', 'mangueira']) { const o = sim.mundo.por({ tipo, x: OX, z: OZ + 6, k: 0 }); for (const d of [-0.4, -0.25, 0.25, 0.4]) for (const correr of [false, true]) { const r = andar(OX + 0.5 + d, correr); assert.ok(r.passou, `${tipo}: parou no ar a ${d} m do centro${correr ? ', correndo' : ''}`); assert.ok(Math.sign(r.x - OX - 0.5) === Math.sign(d), `${tipo}: desviou para o lado errado`); } sim.mundo.tirar(o); }
});
test('de cara no poste a pessoa para, e móvel largo continua barrando', () => {
  let o = sim.mundo.por({ tipo: 'poste', x: OX, z: OZ + 6, k: 0 }); assert.equal(andar(OX + 0.5).passou, false); sim.mundo.tirar(o); o = sim.mundo.por({ tipo: 'geladeira', x: OX, z: OZ + 6, k: 0 }); assert.equal(andar(OX + 0.8).passou, false); sim.mundo.tirar(o);
});
test('poste entre duas paredes fecha a passagem: ninguém escorrega para dentro da parede', () => {
  const a = sim.mundo.por({ tipo: 'poste', x: OX + 20, z: OZ + 6, k: 0 }), b = sim.mundo.por({ tipo: 'geladeira', x: OX + 21, z: OZ + 6, k: 0 }); for (const d of [0.1, 0.9]) { const r = andar(OX + 20 + d); if (d === 0.9) assert.equal(r.passou, false); assert.ok(!sim.mundo.solido(Math.floor(j.x), Math.floor(j.z), j.k)); } sim.mundo.tirar(a); sim.mundo.tirar(b); assert.deepEqual(sim.falhas.filter((f) => f.sistema === 'jogador'), []);
});
