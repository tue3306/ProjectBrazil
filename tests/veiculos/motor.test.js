import test from 'node:test'; import assert from 'node:assert/strict';
import { patio, novo, sentar, guiar, rodar, semFalhas, dar, faz, aoLado } from './ajuda.js';
const partida = (sim, v, max = 1) => { for (let i = 0; i < max && v.motor !== 'ligado'; i++) { const r = sim.comandos.executar('LigarMotor'); assert.ok(r.ok, r.motivo); for (let k = 0; k < 200 && v.partida; k++) sim.passo(1 / 30); } return v.motor === 'ligado'; };
test('carro bom pega; bateria morta, tanque seco e motor travado não pegam e dizem por quê', async () => {
  const caso = async (muda, motivo) => { const sim = await patio(); const v = novo(sim, { modelo: 'sedan' }); muda?.(v); v.f.sujo = true; sentar(sim, v, { ligar: false }); const ev = []; sim.eventos.em('veiculo:partida', (e) => ev.push(e)); const pegou = partida(sim, v, motivo ? 1 : 4); assert.equal(pegou, !motivo, `${motivo}: ${ev.map((e) => e.motivo)}`); if (motivo) assert.equal(ev[0].motivo, motivo); assert.ok(sim.falou.length); semFalhas(sim, 'veiculos'); };
  await caso(null, null); await caso((v) => { v.carga = 0.02; }, 'sem_bateria'); await caso((v) => { v.pecas.bateria = null; }, 'sem_bateria'); await caso((v) => { v.tanque.gasolina = 0; }, 'seco'); await caso((v) => { v.pecas.motor = 0; }, 'motor_morto'); await caso((v) => { v.pecas.velas = 0.05; }, 'velas'); await caso((v) => { v.afogado = 3; }, 'molhado');
});
test('sem chave não liga; ligação direta depende de jeito e resolve', async () => {
  const sim = await patio(); const v = novo(sim, { modelo: 'hatch', chaveOnde: 'perdida' }); sentar(sim, v, { ligar: false }); assert.ok(sim.comandos.motivo('LigarMotor')); assert.ok(sim.comandos.motivo('LigacaoDireta'), 'sem ferramenta'); dar(sim, 'chave_fenda'); for (let i = 0; i < 40 && !v.direta; i++) { v.carga = 1; faz(sim, 'LigacaoDireta', {}); } assert.equal(v.direta, true); assert.equal(sim.comandos.motivo('LigarMotor'), null); semFalhas(sim, 'veiculos');
});
test('consome combustível e apaga seco; etanol gasta mais que gasolina', async () => {
  const gasta = async (tanque) => { const sim = await patio(); const v = sentar(sim, novo(sim, { modelo: 'hatch', x: 12, tanque })); const l0 = sim.veiculos.litros(v); for (let i = 0; i < 30 * 40; i++) { v.x = 30; v.vx = 12; sim.comandos.executar('Dirigir', { acel: 0.6 }); sim.passo(1 / 30); } return l0 - sim.veiculos.litros(v); };
  const g = await gasta({ gasolina: 20 }), e = await gasta({ etanol: 20 }); assert.ok(g > 0.05, `${g}`); assert.ok(e > g * 1.25 && e < g * 1.6, `gasolina ${g} etanol ${e}`);
  const sim = await patio(); const v = sentar(sim, novo(sim, { modelo: 'hatch', tanque: { gasolina: 0.02 } })); for (let i = 0; i < 60 * 60 && v.motor === 'ligado'; i++) { v.x = 30; v.vx = 5; sim.comandos.executar('Dirigir', { acel: 1 }); sim.passo(1 / 30); } assert.equal(v.motor, 'desligado');
});
test('combustível envelhece, água e tipo errado estragam a queima', async () => {
  const sim = await patio(); const { combustivel } = await import('../../jogo/actors/veiculos_motor.js'); const V = sim.veiculos, q = (tanque, modelo = 'hatch') => combustivel(V, novo(sim, { modelo, x: 200, z: 20, tanque })).qualidade; const dias = (d) => sim.tempo.minutos - d * 1440;
  assert.ok(q({ gasolina: 10, nasc: dias(5) }) > 0.95); assert.ok(q({ gasolina: 10, nasc: dias(150) }) < 0.65); assert.ok(q({ etanol: 10, nasc: dias(150) }) < q({ gasolina: 10, nasc: dias(150) })); assert.ok(q({ gasolina: 10, agua: 2, nasc: dias(1) }) < 0.4); assert.ok(q({ gasolina: 10, nasc: dias(1) }, 'caminhao') < 0.6); assert.ok(q({ etanol: 5, gasolina: 5, nasc: dias(1) }) > 0.95, 'flex aceita mistura');
});
test('sem água no radiador ferve e funde; com água não', async () => {
  const roda = async (rad) => { const sim = await patio(); const v = sentar(sim, novo(sim, { modelo: 'sedan' })); v.pecas.radiador = rad; v.aguaRad = rad ? 1 : 0; let max = 0; for (let i = 0; i < 15 * 150 && v.motor === 'ligado'; i++) { v.x = 30; v.vx = 14; v.tFalha = 99; sim.comandos.executar('Dirigir', { acel: 1 }); sim.passo(1 / 15); max = Math.max(max, v.temperatura); } return { max, motor: v.pecas.motor, ligado: v.motor }; };
  const bom = await roda(1), seco = await roda(0); assert.ok(bom.max < 0.98, `bom ${bom.max}`); assert.equal(bom.ligado, 'ligado'); assert.ok(seco.max > 1, `seco ${seco.max}`); assert.ok(seco.motor < bom.motor - 0.05, `${bom.motor} ${seco.motor}`);
});
test('farol, rádio e alarme comem a bateria; com motor ligado ela carrega', async () => {
  const sim = await patio(); const v = sentar(sim, novo(sim, { modelo: 'sedan' }), { ligar: false }); assert.ok(sim.comandos.executar('Farol').ok); assert.ok(sim.comandos.executar('RadioCarro').ok); const c = v.carga; rodar(sim, 60, 1 / 15); assert.ok(v.carga < c - 0.1, `${c} ${v.carga}`); assert.equal(sim.veiculos.luzes(v.x, v.z, 30).length, 2); for (let i = 0; i < 15 * 400 && v.farol; i++) sim.passo(1 / 15); assert.equal(v.farol, false, `carga ${v.carga}`);
  v.carga = 0.3; v.motor = 'ligado'; rodar(sim, 60, 1 / 15); assert.ok(v.carga > 0.3); const sons = []; sim.eventos.em('som', (e) => sons.push(e)); assert.ok(sim.comandos.executar('Buzinar').ok); rodar(sim, 0.4); assert.ok(sons.some((s) => s.tipo === 'buzina'));
});
test('quebrar vidro dispara o alarme até a bateria ou o tempo acabar', async () => {
  const sim = await patio(); const v = novo(sim, { modelo: 'sedan', trancado: true, chaveOnde: 'perdida', alarme: { tem: true } }); aoLado(sim, v); rodar(sim, 0.1); assert.ok(sim.comandos.motivo('EntrarVeiculo', { veiculo: v })); const sons = []; sim.eventos.em('som', (e) => sons.push(e.tipo)); const r = faz(sim, 'QuebrarVidro', { veiculo: v }); assert.ok(r.ok, r.motivo); assert.equal(v.pecas.vidro_esq, 0); assert.ok(v.alarme.toca > 20); rodar(sim, 5, 1 / 30); assert.ok(sons.filter((s) => s === 'alarme').length >= 3); assert.equal(sim.comandos.motivo('EntrarVeiculo', { veiculo: v }), null, 'dá para abrir por dentro'); rodar(sim, 90, 1 / 15); assert.equal(v.alarme.toca > 0, false); semFalhas(sim, 'veiculos');
});
test('forçar a porta com ferramenta abre sem vidro no chão', async () => {
  const sim = await patio(); const v = novo(sim, { modelo: 'sedan', trancado: true, chaveOnde: 'perdida' }); aoLado(sim, v); rodar(sim, 0.1); assert.ok(sim.comandos.motivo('ForcarPorta', { veiculo: v })); dar(sim, 'pe_de_cabra'); for (let i = 0; i < 30 && v.trancado; i++) { const r = faz(sim, 'ForcarPorta', { veiculo: v }); assert.ok(r.ok, r.motivo); } assert.equal(v.trancado, false); assert.ok(v.pecas.vidro_esq > 0);
});
test('água funda apaga o motor e a cabine alaga', async () => {
  const sim = await patio(); const { PISO } = await import('../../jogo/world/tabelas.js'); for (let z = 43; z < 50; z++) for (let x = 40; x < 70; x++) sim.mundo.mudarCelula(x, z, 0, { piso: PISO.agua_funda }); const v = sentar(sim, novo(sim, { modelo: 'hatch', x: 30 })); v.vx = 10; guiar(sim, { acel: 1 }, 5, 1 / 30, Object.assign(() => {}, { solto: true })); assert.equal(v.motor, 'desligado'); assert.ok(v.afunda > 0.4, `afunda ${v.afunda}`); assert.ok(v.afogado > 0); assert.ok(sim.falou.length); semFalhas(sim, 'veiculos');
});
test('pegar no tranco: bateria morta, empurrado ladeira abaixo', async () => {
  const sim = await patio(); const v = sentar(sim, novo(sim, { modelo: 'hatch', carga: 0 }), { ligar: false }); assert.ok(sim.comandos.motivo('PegarNoTranco'), 'parado não pega'); for (let i = 0; i < 12 && v.motor !== 'ligado'; i++) { v.vx = v.vel = 5; v.x = 12; v.solto = true; const r = sim.comandos.executar('PegarNoTranco'); assert.ok(r.ok, r.motivo); rodar(sim, 0.7); } assert.equal(v.motor, 'ligado'); semFalhas(sim, 'veiculos');
});
