import test from 'node:test'; import assert from 'node:assert/strict';
import { patio, novo, sentar, guiar, rodar, semFalhas, mudarPiso } from './ajuda.js';
import { PAREDE, PISO } from '../../jogo/world/tabelas.js';
const lancar = (v, ms) => { v.vx = Math.sin(v.ang) * ms; v.vz = Math.cos(v.ang) * ms; };
const muro = (sim, x, tipo = 'muro') => { for (let z = 43; z <= 50; z++) sim.mundo.mudarParede(x, z, 0, 3, tipo); };

test('nenhum veículo atravessa muro, em qualquer passo e velocidade', async () => {
  for (const dt of [1 / 60, 1 / 15]) for (const [modelo, ms] of [['hatch', 6], ['sedan', 20], ['sedan', 40], ['moto', 25], ['bicicleta', 8]]) {
    const sim = await patio(); muro(sim, 60, 'parede'); const v = sentar(sim, novo(sim, { modelo, x: 45 })); lancar(v, ms); let max = 0; for (let i = 0; i < 3 / dt; i++) { sim.passo(dt); max = Math.max(max, v.x + v.f.hl); } assert.ok(max < 61.35, `${modelo} ${ms} m/s dt ${dt.toFixed(3)}: passou ${max}`); semFalhas(sim, 'veiculos');
  }
});
test('batida forte amassa, estraga, machuca; de cinto machuca menos', async () => {
  const bate = async (cinto, ms) => { const sim = await patio({ semente: 'bate' }); muro(sim, 60); const v = sentar(sim, novo(sim, { modelo: 'sedan', x: 50 })); v.bancos[0].cinto = cinto; let forca = 0; sim.eventos.em('veiculo:bateu', (e) => { forca = Math.max(forca, e.forca); }); let ferida = 0; const ferir = sim.saude.ferir.bind(sim.saude); sim.saude.ferir = (a, f) => { ferida += f.gravidade; return ferir(a, f); }; lancar(v, ms); rodar(sim, 1.5); return { v, forca, ferida }; };
  const leve = await bate(false, 2.2), forte = await bate(false, 15), cinto = await bate(true, 15); assert.ok(leve.ferida === 0, `leve ${leve.ferida}`); assert.ok(forte.v.amassado.frente > 0.4); assert.ok(forte.v.pecas.radiador < 0.7, `radiador ${forte.v.pecas.radiador}`); assert.ok(forte.forca > leve.forca); assert.ok(forte.ferida > 0.3, `sem cinto ${forte.ferida}`); assert.ok(cinto.ferida < forte.ferida * 0.6, `cinto ${cinto.ferida} sem ${forte.ferida}`);
});
test('portão, cerca e tábua cedem ao carro; muro não', async () => {
  for (const [tipo, cede] of [['cerca', true], ['zinco', true], ['tabuas', true], ['muro', false]]) { const sim = await patio(); muro(sim, 60, tipo); const v = sentar(sim, novo(sim, { modelo: 'picape', x: 48 })); lancar(v, 13); guiar(sim, { acel: 1 }, 1.5, 1 / 60, Object.assign(() => {}, { solto: true })); assert.equal(v.x > 62, cede, `${tipo}: x ${v.x}`); semFalhas(sim, 'veiculos'); }
});
test('poste para o carro; lixeira voa', async () => {
  const sim = await patio({ limpo: true }); sim.mundo.por({ tipo: 'poste', x: 60, z: 46, k: 0 }); const v = sentar(sim, novo(sim, { modelo: 'hatch', x: 48 })); lancar(v, 12); rodar(sim, 1.5); assert.ok(v.x < 60, `poste ${v.x}`); assert.ok(v.amassado.frente > 0.2);
  const s2 = await patio(); s2.mundo.por({ tipo: 'saco_lixo', x: 60, z: 46, k: 0 }); const u = sentar(s2, novo(s2, { modelo: 'hatch', x: 48 })); lancar(u, 12); guiar(s2, { acel: 0.6 }, 1.5); assert.ok(u.x > 63, `lixo ${u.x}`); assert.equal(s2.mundo.objetosEm(60, 46, 0).some((o) => o.tipo === 'saco_lixo'), false);
});
test('carro empurra carro leve; ônibus nem sente', async () => {
  const choque = async (a, b) => { const sim = await patio(); const alvo = novo(sim, { modelo: b, x: 62 }); const v = sentar(sim, novo(sim, { modelo: a, x: 50 })); lancar(v, 9); rodar(sim, 2); return { foi: alvo.x - 62, alvo, v }; };
  const r1 = await choque('sedan', 'hatch'), r2 = await choque('hatch', 'onibus'); assert.ok(r1.foi > 0.15, `empurrou ${r1.foi}`); assert.ok(r1.alvo.amassado.tras > 0.05 && r1.v.amassado.frente > 0.05); assert.ok(r2.foi < r1.foi * 0.5, `ônibus ${r2.foi}`);
  const sep = Math.abs(r1.alvo.x - r1.v.x); assert.ok(sep > 3.4, `um dentro do outro: ${sep}`);
});
test('carro parado barra gente: ninguém atravessa a lataria', async () => {
  const sim = await patio(); const v = novo(sim, { modelo: 'sedan', x: 20, ang: 0, z: 47 }); sim.jogador.por(16, 47, 0); for (let i = 0; i < 60 * 4; i++) { sim.jogador.querer.x = 1; sim.jogador.querer.z = 0; sim.passo(1 / 60); assert.ok(sim.veiculos.distancia(v) > 0.1 || Math.abs(sim.jogador.x - v.x) > v.f.hw * 0.9, `dentro do carro em ${sim.jogador.x}`); } assert.ok(sim.jogador.x < 20 || Math.abs(sim.jogador.z - 47) > v.f.hl, `${sim.jogador.x} ${sim.jogador.z}`);
});
test('moto: passa em viela de 3 m e em portão de 2 m; beco de 2 m, beco de 1 m e escada barram', async () => {
  const corredor = async (larg, ate = 72) => { const sim = await patio(); mudarPiso(sim, 50, 44, 75, 49, { piso: PISO.cimento }); for (let x = 60; x < ate; x++) { sim.mundo.mudarParede(x, 45, 0, 0, 'muro'); sim.mundo.mudarParede(x, 44 + larg, 0, 2, 'muro'); } const v = sentar(sim, novo(sim, { modelo: 'moto', x: 55, z: 45 + larg / 2 })); guiar(sim, () => ({ acel: v.vel < 3 ? 0.6 : 0 }), 9, 1 / 30, Object.assign(() => !v.tombado, { solto: true })); assert.ok(Number.isFinite(v.x)); semFalhas(sim, 'veiculos'); return { v, sim }; };
  assert.ok(PAREDE.muro > 0); const larga = await corredor(3), portao = await corredor(2, 61), dois = await corredor(2), um = await corredor(1); assert.ok(larga.v.x > 66, `viela 3 m: ${larga.v.x}`); assert.ok(portao.v.x > 66, `portão 2 m: ${portao.v.x}`); assert.ok(dois.v.x < 60.2, `beco 2 m: ${dois.v.x}`); assert.ok(um.v.x < 61.2, `beco 1 m: ${um.v.x}`); assert.ok(dois.sim.falou.some((f) => /beco|guid|moto fica/i.test(f)), dois.sim.falou.join('|'));
  { const { v, sim } = dois; if (v.tombado) v.tombado = false; if (!sim.jogador.veiculo) sentar(sim, v); v.motor = 'ligado'; const x = v.x; guiar(sim, { acel: -1 }, 3, 1 / 30, Object.assign(() => {}, { solto: true })); assert.ok(v.x < x - 1, 'continua utilizável: sai de ré'); }
  const sim = await patio(); mudarPiso(sim, 60, 43, 70, 50, (x) => ({ altura: 10 + (x - 59) * 0.36, piso: PISO.degrau_cimento })); const v = sentar(sim, novo(sim, { modelo: 'moto', x: 54 })); guiar(sim, () => ({ acel: v.vel < 4 ? 1 : 0 }), 6, 1 / 30, Object.assign(() => !v.tombado, { solto: true })); assert.ok(v.x < 63, `escada ${v.x} y ${v.y}`);
});
test('moto tomba na batida, joga quem pilota e só anda de novo levantada', async () => {
  const sim = await patio(); muro(sim, 60); const v = sentar(sim, novo(sim, { modelo: 'moto', x: 50 })); lancar(v, 12); rodar(sim, 2); assert.equal(v.tombado, true); assert.equal(sim.jogador.veiculo, null); assert.equal(v.motor, 'desligado'); assert.ok(Math.abs(v.rolagem) > 1); assert.ok(sim.comandos.motivo('EntrarVeiculo', { veiculo: v })); rodar(sim, 4); sim.jogador.vivo = true; sim.jogador.agarrado = null; sim.veiculos.ladoDe(v, 0, 0); sim.jogador.por(v.x - 0.4, v.z + 0.9, 0); const r = sim.comandos.executar('LevantarMoto', { veiculo: v }); assert.ok(r.ok, r.motivo); rodar(sim, 8, 1 / 30); assert.equal(v.tombado, false); semFalhas(sim, 'veiculos');
});
test('ponta comprida sobe rampa; degrau alto continua barrando', async () => {
  const sobe = async (altura) => { const sim = await patio(); mudarPiso(sim, 60, 43, 90, 49, altura); const v = sentar(sim, novo(sim, { modelo: 'onibus', x: 40 })); guiar(sim, { acel: 1 }, 14, 1 / 30, () => v.x < 78); return v; };
  const r = await sobe((x) => ({ altura: 10 + Math.min(12, x - 59) * 0.24 })); assert.ok(r.x > 72 && r.y > 12, `rampa: x ${r.x} y ${r.y}`); const d = await sobe(() => ({ altura: 11.2 })); assert.ok(d.x + d.f.hl < 60.3, `subiu degrau de 1,2 m: ${d.x + d.f.hl}`);
});
