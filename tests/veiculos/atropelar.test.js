import test from 'node:test'; import assert from 'node:assert/strict';
import { patio, novo, sentar, guiar, rodar, semFalhas } from './ajuda.js';
const infectado = (sim, x, z = 46.5) => sim.serenados.criar({ x, z, k: 0, estado: 'vagando', atividade: 0.6, tipo: 'comum' });
test('atropelar machuca, suja o capô, tira velocidade e faz barulho', async () => {
  const sim = await patio(); const s = infectado(sim, 34); const v = sentar(sim, novo(sim, { modelo: 'sedan', x: 14 })); const sons = [], sangue = [], golpes = []; sim.eventos.em('som', (e) => sons.push(e.tipo)); sim.eventos.em('sangue', (e) => sangue.push(e)); sim.eventos.em('golpe', (e) => golpes.push(e)); let antes = 0, depois = null; guiar(sim, { acel: 1 }, 5, 1 / 60, () => { if (!golpes.length) { s.x = s.xa = 34; s.z = s.za = 46.5; antes = v.vel; } else depois ??= v.vel; });
  assert.ok(golpes.length >= 1, `sem golpe; s.x ${s.x} v.x ${v.x}`); assert.equal(golpes[0].tipo, 'carro'); assert.ok(golpes[0].dano > 60, `dano ${golpes[0].dano}`); assert.ok(sangue.length); assert.ok(v.sangue > 0.05); assert.ok(depois < antes, `${antes} ${depois}`); assert.ok(sons.includes('corpo_cai') && sons.includes('motor')); assert.ok(!s.vivo || s.estado === 'caido' || s.partes.perna_e < 46 || s.partes.perna_d < 46 || s.partes.tronco < 110); assert.ok(sim.falou.length); semFalhas(sim, 'veiculos', 'combate', 'serenados');
});
test('muitos corpos seguram o carro', async () => {
  const corre = async (n) => { const sim = await patio(); for (let i = 0; i < n; i++) infectado(sim, 30 + (i % 9) * 0.75, 45.2 + Math.floor(i / 9) * 0.55); const v = sentar(sim, novo(sim, { modelo: 'hatch', x: 24 })); guiar(sim, { acel: 1 }, 4, 1 / 30, Object.assign(() => {}, { solto: true })); semFalhas(sim, 'veiculos'); return v.x - 24; };
  const livre = await corre(0), horda = await corre(45); assert.ok(horda < livre * 0.62, `livre ${livre} horda ${horda}`);
});
test('caminhão passa por onde o hatch para', async () => {
  const corre = async (modelo) => { const sim = await patio(); for (let i = 0; i < 45; i++) infectado(sim, 34 + (i % 9) * 0.75, 45.2 + Math.floor(i / 9) * 0.55); const v = sentar(sim, novo(sim, { modelo, x: 24 })); v.vx = 6; guiar(sim, { acel: 1 }, 3, 1 / 30, Object.assign(() => {}, { solto: true })); return v.vel; };
  const h = await corre('hatch'), c = await corre('caminhao'); assert.ok(c > h, `hatch ${h} caminhão ${c}`);
});
test('passar por cima de quem está no chão dá tranco e deixa rastro', async () => {
  const sim = await patio(); const s = infectado(sim, 34); s.estado = 'caido'; s.rasteja = true; const v = sentar(sim, novo(sim, { modelo: 'picape', x: 28 })); v.vx = 5; const rastro = []; sim.eventos.em('sangue', (e) => { if (e.tipo === 'arrasto') rastro.push(e); }); let t = 0; guiar(sim, { acel: 0.4 }, 2.5, 1 / 60, () => { t = Math.max(t, v.tranco); }); assert.ok(rastro.length, 'rastro'); assert.ok(t > 0.02, `tranco ${t}`); assert.ok(v.rodaSangue > 0); assert.ok(v.x > 36, `${v.x}`);
});
test('infectado do lado de fora bate no vidro até quebrar e então alcança quem está dentro', async () => {
  const sim = await patio(); const v = sentar(sim, novo(sim, { modelo: 'hatch', x: 30 }), { ligar: false }); const p = sim.veiculos.lugar(v, 0, {}); const f = v.f; const x = p.x, z = v.z + (p.z > v.z ? 1 : -1) * (f.hw + 0.35); assert.equal(sim.veiculos.alcanca(v, x, z), false); let n = 0, r = 'nada'; while (r === 'nada' && n++ < 60) r = sim.veiculos.golpear(v, x, z, 7, null); assert.equal(r, 'vidro'); assert.ok(n > 2 && n < 30, `${n} pancadas`); assert.equal(sim.veiculos.alcanca(v, x, z), true);
});
test('som do motor cresce com a rotação e bicicleta quase não faz barulho', async () => {
  const alcance = async (modelo, acel) => { const sim = await patio(); const v = sentar(sim, novo(sim, { modelo, x: 12 })); let max = 0; sim.eventos.em('som', (e) => { if (e.fonte === v) max = Math.max(max, e.alcance); }); guiar(sim, { acel }, 4); return max; };
  const lenta = await alcance('sedan', 0), forte = await alcance('sedan', 1), bike = await alcance('bicicleta', 1), moto = await alcance('moto', 1); assert.ok(forte > lenta * 1.3, `${lenta} ${forte}`); assert.ok(bike < 10 && bike < lenta * 0.6, `bike ${bike} lenta ${lenta}`); assert.ok(moto > 40, `moto ${moto}`);
});
