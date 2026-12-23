import test from 'node:test'; import assert from 'node:assert/strict';
import { patio, novo, sentar, guiar, rodar, semFalhas, dar, mudarPiso } from './ajuda.js';
import { PISO } from '../../jogo/world/tabelas.js';
const frear = (sim, v) => { const x = v.x, z = v.z; let n = 0; while (v.vel > 0.3 && n++ < 1500) { sim.comandos.executar('Dirigir', { acel: -1 }); sim.passo(1 / 60); } return Math.hypot(v.x - x, v.z - z); };

test('acelera, passa marcha, freia e engata a ré', async () => {
  const sim = await patio(), v = sentar(sim, novo(sim, { modelo: 'sedan' })); guiar(sim, { acel: 1 }, 4); const kmh = v.vel * 3.6; assert.ok(kmh > 40 && kmh < 65, `4 s: ${kmh}`); assert.ok(v.marcha >= 2); assert.ok(v.rotacao > 0.3); assert.ok(Math.abs(v.z - 46.5) < 0.6, 'segue reto');
  const d = frear(sim, v); assert.ok(d > 7 && d < 26, `freou em ${d}`); guiar(sim, { acel: -1 }, 2); assert.ok(v.vel < -1.5, 'ré'); assert.equal(v.marcha, -1); semFalhas(sim, 'veiculos');
});
test('mesmo caminho em 60, 30 e 15 passos por segundo', async () => {
  const fim = []; for (const dt of [1 / 60, 1 / 30, 1 / 15]) { const sim = await patio(), v = sentar(sim, novo(sim, { modelo: 'hatch', z: 47 })); guiar(sim, (t) => ({ acel: t < 3.2 ? 1 : -1, volante: t > 1.5 && t < 2.1 ? -0.25 : t > 2.1 && t < 2.7 ? 0.25 : 0 }), 4, dt); fim.push([v.x, v.z, v.vel]); }
  for (const f of fim.slice(1)) { assert.ok(Math.abs(f[0] - fim[0][0]) < 1.4, `x ${fim.map((q) => q[0])}`); assert.ok(Math.abs(f[1] - fim[0][1]) < 0.8, `z ${fim.map((q) => q[1])}`); assert.ok(Math.abs(f[2] - fim[0][2]) < 1, `vel ${fim.map((q) => q[2])}`); }
});
test('volante para a direita leva para a direita', async () => {
  const sim = await patio(), v = sentar(sim, novo(sim, { modelo: 'hatch', ang: 0, x: 60, z: 20 })); mudarPiso(sim, 40, 10, 90, 60, { piso: PISO.asfalto_velho }); for (const o of [...sim.mundo.objetos.values()]) if (o.x >= 40) sim.mundo.tirar(o); guiar(sim, { acel: 0.6 }, 1.5); const x = v.x; guiar(sim, { acel: 0.3, volante: 1 }, 1); assert.ok(v.x < x - 0.4, `olhando para +z a direita é -x: ${x} -> ${v.x}`);
});
test('molhado e lama: demora mais a parar; na terra anda menos', async () => {
  const medida = async (molhado, piso) => { const sim = await patio(); if (piso) mudarPiso(sim, 0, 43, 110, 50, { piso: PISO[piso] }); const v = sentar(sim, novo(sim, { modelo: 'sedan', x: 8 })); const passo = () => { sim.veiculos.pistaMolhada = molhado; }; guiar(sim, { acel: 1 }, 4, 1 / 60, passo); const vel = v.vel; v.vx = 14; v.vz = 0; const x = v.x; let n = 0; while (v.vel > 0.3 && n++ < 1500) { passo(); sim.comandos.executar('Dirigir', { acel: -1 }); sim.passo(1 / 60); } return { vel, d: v.x - x }; };
  const seco = await medida(0), molhado = await medida(1), lama = await medida(1, 'lama'); assert.ok(molhado.d > seco.d * 1.2, `seco ${seco.d} molhado ${molhado.d}`); assert.ok(lama.vel < seco.vel * 0.75, `asfalto ${seco.vel} lama ${lama.vel}`);
});
test('ladeira segura a subida e carga pesa', async () => {
  const sobe = async (carga, rampa) => { const sim = await patio(); if (rampa) mudarPiso(sim, 20, 43, 80, 50, (x) => ({ altura: 10 + (x - 20) * rampa })); const v = novo(sim, { modelo: 'picape', x: 12 }); if (carga) { v.itens = []; for (let i = 0; i < 60; i++) v.itens.push(sim.itens.criar('tijolo', { qtd: 10 })); sim.veiculos.mexeuNaCarga(v); } sentar(sim, v); guiar(sim, { acel: 1 }, 5); assert.ok(!rampa || v.y > 10.5, `y ${v.y}`); if (rampa) assert.ok(v.arfagem > 0.05); return v.vel; };
  const plano = await sobe(false, 0), cheio = await sobe(true, 0), ladeira = await sobe(false, 0.16); assert.ok(cheio < plano * 0.93, `vazia ${plano} cheia ${cheio}`); assert.ok(ladeira < plano * 0.85, `plano ${plano} ladeira ${ladeira}`);
});
test('freio de mão solto na ladeira: desce sozinho; puxado: fica', async () => {
  const sim = await patio(); mudarPiso(sim, 5, 43, 80, 50, (x) => ({ altura: 16 - (x - 5) * 0.1 })); const v = sentar(sim, novo(sim, { modelo: 'hatch', x: 12 }), { ligar: false }); guiar(sim, { acel: 0 }, 2); assert.ok(Math.abs(v.x - 12) < 0.1, 'parado'); assert.equal(sim.comandos.executar('SoltarFreio').ok, true); guiar(sim, { acel: 0 }, 5); assert.ok(v.x > 15, `desceu ${v.x}`);
});
test('pneu murcho puxa para o lado dele e rouba velocidade', async () => {
  const corre = async (pneu) => { const sim = await patio({}), v = novo(sim, { modelo: 'sedan', x: 8, z: 46.5 }); if (pneu) { v.pecas[pneu] = 0; v.f.sujo = true; } sentar(sim, v); guiar(sim, { acel: 0.7 }, 2.4); return v; };
  const bom = await corre(), esq = await corre('pneu_de'), dir = await corre('pneu_dd'); assert.ok(esq.vel < bom.vel); assert.ok(bom.z - esq.z > 0.12, `olhando para +x a esquerda é -z: ${esq.z} ${bom.z}`); assert.ok(dir.z - bom.z > 0.12, `${dir.z} ${bom.z}`);
});
test('freio de mão em curva solta a traseira', async () => {
  const curva = async (freio) => { const sim = await patio(); for (const o of [...sim.mundo.objetos.values()]) if (o.x >= 45) sim.mundo.tirar(o); mudarPiso(sim, 45, 5, 125, 90, { piso: PISO.asfalto_velho }); const v = sentar(sim, novo(sim, { modelo: 'hatch', x: 60, z: 70 })); v.vx = 13; v.vz = 0; let d = 0; guiar(sim, { acel: 0.2, volante: 0.8, freio }, 1.1, 1 / 60, () => { d = Math.max(d, v.derrapa); }); return { d, ang: Math.abs(v.ang - Math.PI / 2) }; };
  const sem = await curva(0), com = await curva(1); assert.ok(com.d > 0.3 && com.d > sem.d * 1.5, `derrapa sem ${sem.d} com ${com.d}`); assert.ok(com.ang > sem.ang, `gira ${sem.ang} ${com.ang}`);
});
test('atola na lama funda molhada e o calço tira dali', async () => {
  const sim = await patio(); mudarPiso(sim, 0, 43, 110, 50, { piso: PISO.lama }); const v = sentar(sim, novo(sim, { modelo: 'sedan', x: 12, pecas: undefined })); v.pecas.pneu_de = v.pecas.pneu_dd = 0.05; v.f.sujo = true; let max = 0; guiar(sim, { acel: 1 }, 20, 1 / 30, () => { sim.veiculos.pistaMolhada = 1; max = Math.max(max, v.atolado); }); assert.ok(max > 0.3, `atolado ${max} vel ${v.vel}`); const x = v.x; v.vx = v.vz = 0; v.motor = 'desligado'; rodar(sim, 0.5); sim.veiculos.desembarcar(v, sim.veiculos.saida(v, 0)); const item = dar(sim, 'tabua'); const antes = v.atolado; const r = sim.comandos.executar('CalcarRoda', { veiculo: v, item }); assert.equal(r.ok, true, r.motivo); rodar(sim, 10, 1 / 30); assert.ok(v.atolado < antes && v.calco > 0); assert.ok(x >= 11); semFalhas(sim, 'veiculos');
});
test('quebra-mola e buraco: devagar passa, correndo judia do carro', async () => {
  const passa = async (vel) => { const sim = await patio(); for (let z = 44; z < 50; z++) sim.mundo.por({ tipo: 'quebra_mola', x: 30, z, k: 0 }); const v = sentar(sim, novo(sim, { modelo: 'hatch', x: 22 })); v.vx = vel; let t = 0; guiar(sim, { acel: 0.25 }, 12 / vel, 1 / 60, () => { t = Math.max(t, v.tranco); if (vel < 4) v.vx = Math.min(v.vx, vel); }); return { t, motor: v.pecas.motor }; };
  const lento = await passa(2), rapido = await passa(16); assert.ok(rapido.t > 0.5, `tranco ${rapido.t}`); assert.ok(rapido.t > lento.t * 2, `${lento.t} ${rapido.t}`); assert.ok(rapido.motor < lento.motor);
});
