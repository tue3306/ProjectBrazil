// O cordão de gás: onde existe, quanto tempo dá, que nada nem ninguém atravessa, e que nada do jogo nasce lá dentro.
import test from 'node:test'; import assert from 'node:assert/strict';
import { dados, ctx, noPatio, rodar, semFalhas } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js'; import { dadosDoMapa } from '../../jogo/world/mapas.js'; import { linhaDoMapa, beira } from '../../jogo/world/cordao_linha.js';
import { setorVazio, Planta } from '../../jogo/world/setor.js'; import { TAM } from '../../jogo/world/tabelas.js';
const D = dadosDoMapa(dados, 2), B = dados['balance/cordao'], linha = linhaDoMapa(D);
/** Mundo plano com a linha de verdade: o gerador declara que tem cordão. */
const plano = (piso = 'asfalto') => ({ cordao: true, agora: (sx, sz) => { const s = setorVazio(sx, sz), p = new Planta(s, dados); s.semGente = true; for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) p.chao(p.x0 + x, p.z0 + z, 10, piso); return s; } });
async function em(x, z, { piso, mapa, semente = 'cordao' } = {}) { const sim = new Simulacao({ dados, semente, mapa, opcoes: { npcs: 0, populacao: 0, animais: 0, eventos: 0 }, gerador: plano(piso) }); await sim.comecar({ pessoa: { nome: 'P' }, lugar: { x: x + 0.5, z: z + 0.5, k: 0 } }); return sim; }
/** Do lado de dentro, a tantos metros da linha, no lado oeste. */
const oeste = (z, folga) => { for (let x = 700; x > 150; x--) if (linha.folga(x, z) <= folga) return x; };
const anda = (sim, dx, dz, op = {}, max = 200, dt = 1 / 30) => { const j = sim.jogador, C = sim.cordao; let t = 0, tosse = null, cruzou = null; while (j.vivo && t < max) { Object.assign(j.querer, { x: dx, z: dz, correr: !!op.correr }); sim.passo(dt); t += dt; if (tosse === null && C.fase > 0) tosse = t; if (cruzou === null && C.ondeFolga <= 0) cruzou = t; op.cada?.(t); } return { t, tosse, cruzou, avisos: C.fase }; };

test('só existe no mapa 2 de verdade: pátio de prova e mapa antigo têm ar bom', async () => {
  const p = await noPatio(); assert.equal(p.cordao.vale, false); p.jogador.por(3.5, 3.5, 0); rodar(p, 8, 0.1); assert.ok(p.jogador.vivo && p.cordao.exposto === 0); assert.ok(p.cordao.folga(3, 3) > 500 && p.cordao.serve(3, 3)); semFalhas(p);
  const velho = await em(60, 3000, { mapa: 1 }); assert.equal(velho.cordao.vale, false); rodar(velho, 8, 0.1); assert.ok(velho.jogador.vivo); assert.ok(linhaDoMapa(dadosDoMapa(dados, 1)).folga(5, 5) > 500);
});
test('a linha fica longe do fim do mapa em todo o contorno e não é reta', () => {
  let menor = 1e9; const xs = []; for (let z = 700; z < 7500; z += 20) { for (const [de, passo] of [[0, 1], [6143, -1]]) for (let x = de, i = 0; i < 700; i++, x += passo) if (linha.folga(x, z) >= 0) { menor = Math.min(menor, beira(x, z)); if (passo > 0) xs.push(x); break; } } for (let x = 700; x < 5450; x += 20) for (const [de, passo] of [[0, 1], [8191, -1]]) for (let z = de, i = 0; i < 700; i++, z += passo) if (linha.folga(x, z) >= 0) { menor = Math.min(menor, beira(x, z)); break; }
  assert.ok(menor >= B.linha.recuo_m - 3, `chegou a ${menor} m do fim`); assert.ok(Math.max(...xs) - Math.min(...xs) > 45, 'ondula'); for (const [x, z] of [[4, 4], [6140, 4], [4, 8188], [6140, 8188]]) assert.ok(linha.folga(x, z) < -200);
});
test('nenhum começo, lugar, objetivo ou bairro com gente fica no ar ruim', () => {
  const ruim = [], ve = (que, x, z, min) => { if (Number.isFinite(x) && linha.folga(x, z) < min) ruim.push(`${que} ${x},${z}: ${linha.folga(x, z).toFixed(0)}`); }; for (const [r, v] of Object.entries(D.regioes)) { for (const i of v.inicios || []) ve(`inicio ${r}`, i.x, i.z, B.faixa.nasce_m); for (const l of v.lugares || []) ve(`lugar ${l.id}`, l.x, l.z, B.faixa.gas_m); } for (const [id, o] of Object.entries(D.objetivos || {})) for (const l of o?.lugares || []) ve(`objetivo ${id}`, l.x ?? l[0], l.z ?? l[1], B.faixa.gas_m); assert.deepEqual(ruim, []);
});
test('a pé: avisa cedo, dá de 40 a 75 s de ar ruim e cai na linha', async () => {
  const z = 2900, sim = await em(oeste(z, 160), z), r = anda(sim, -1, 0), j = sim.jogador; assert.equal(j.vivo, false); assert.ok(r.t - r.tosse > 40 && r.t - r.tosse < 75, `${(r.t - r.tosse).toFixed(0)} s entre a garganta e o fim`); assert.ok(linha.folga(j.x, j.z) > -8, 'não passa'); assert.ok(sim.cordao.morte); semFalhas(sim);
});
test('três segundos depois da linha, andando, correndo ou parado', async () => {
  const z = 2900, x = oeste(z, -6); for (const correr of [false, true, null]) { const sim = await em(2200, z); sim.jogador.por(x + 0.5, z + 0.5, 0); const r = anda(sim, correr === null ? 0 : -1, 0, { correr }); assert.ok(!sim.jogador.vivo && r.t > 2.8 && r.t < 3.3, `${r.t}`); }
  const sim = await em(2200, z), m = sim.itens.criar('mascara_gas', { cond: 1 }); sim.jogador.vestindo.rosto = m; sim.jogador.por(x + 0.5, z + 0.5, 0); const r = anda(sim, -1, 0); assert.ok(r.t > 4 && r.t < 6.6, `máscara: ${r.t}`);
});
test('entrar e sair da linha aos pulos não zera o relógio', async () => { const z = 2900, x = oeste(z, 0), sim = await em(2200, z), j = sim.jogador; let t = 0; while (j.vivo && t < 30) { j.por(x + (Math.floor(t) % 2 ? 3.5 : -3.5), z + 0.5, 0); sim.passo(0.05); t += 0.05; } assert.ok(!j.vivo && t < 12, `${t}`); });
test('carro na maior velocidade: o motor morre na linha e ele para longe do fim do mapa', async () => {
  const z = 2900, sim = await em(oeste(z, 150), z), j = sim.jogador, v = sim.veiculos.criar({ modelo: 'viatura', x: j.x, z: j.z, ang: -Math.PI / 2, novo: true, motor: 'ligado', tanque: { gasolina: 40 } }); v.bancos[0] = { quem: 'jogador', cinto: true }; j.veiculo = v.id; sim.veiculos.acordar(v); let t = 0, linhaT = null; while (t < 40) { v.entrada.acel = 1; if (t < 0.04) { v.vx = -44; v.vz = 0; v.vel = 44; v.ang = -Math.PI / 2; } sim.passo(1 / 60); t += 1 / 60; if (linhaT === null && linha.folga(v.x, v.z) <= 0) linhaT = t; if (!j.vivo && Math.abs(v.vel) < 0.2) break; }
  assert.ok(!j.vivo, 'vidro não segura'); assert.notEqual(v.motor, 'ligado'); assert.ok(linhaT !== null); assert.ok(beira(v.x, v.z) > 85, `parou a ${beira(v.x, v.z).toFixed(0)} m do fim`); semFalhas(sim);
});
test('de barco também', async () => {
  const z = 2900, sim = await em(oeste(z, 40), z, { piso: 'agua_funda' }), j = sim.jogador, v = sim.veiculos.criar({ modelo: 'barco_pesca', x: j.x, z: j.z, ang: -Math.PI / 2, novo: true, motor: 'ligado', tanque: { diesel: 40, gasolina: 40 } }); v.bancos[0] = { quem: 'jogador' }; j.veiculo = v.id; sim.veiculos.acordar(v); let t = 0; while (t < 60 && j.vivo) { v.entrada.acel = 1; sim.passo(1 / 30); t += 1 / 30; } assert.ok(!j.vivo, `vivo depois de ${t.toFixed(0)} s, folga ${linha.folga(v.x, v.z).toFixed(0)}, vel ${v.vel.toFixed(1)}, motor ${v.motor}, no banco ${j.veiculo}`); assert.equal(sim.cordao.morte.modo, 'barco'); const morreu = linha.folga(v.x, v.z); rodar(sim, 25, 1 / 30); assert.ok(beira(v.x, v.z) > 85 && Math.abs(v.vel) < 0.6, `caiu a ${morreu.toFixed(0)} da linha e parou a ${beira(v.x, v.z).toFixed(0)} m do fim, ${v.vel.toFixed(1)} m/s`);
});
test('quem volta cedo sobrevive, tosse por horas e o peito limpa', async () => {
  const z = 2900, sim = await em(oeste(z, 60), z), j = sim.jogador, C = sim.cordao; C.recuar({ x: 0, z: 0, r: 1 }); C.linha = linha; let t = 0; while (C.fase < 5 && t < 90) { sim.passo(0.05); t += 0.05; } assert.ok(j.vivo && C.fase === 5); const ouviu = []; sim.som.emitir = ((e) => (q) => { if (q.tipo === 'tosse') ouviu.push(q); return e.call(sim.som, q); })(sim.som.emitir); j.por(2200.5, z + 0.5, 0); rodar(sim, 100, 0.05); assert.ok(j.vivo && C.exposto === 0 && C.sequela > 0, `sequela ${C.sequela}`); assert.ok(ouviu.length > 0, 'a tosse chama'); assert.ok(C.fatores().recuperar < 1); for (let i = 0; i < 60 * B.sequela.horas; i++) C.minuto(); assert.equal(C.sequela, 0); semFalhas(sim);
});
test('quem dorme no ar ruim acorda', async () => { const z = 2900, sim = await em(2200, z), j = sim.jogador; j.por(oeste(z, 70) + 0.5, z + 0.5, 0); j.dormindo = { desde: sim.tempo.minutos }; let acordou = null; sim.sono.acordar = (m) => { acordou = m; j.dormindo = null; }; rodar(sim, 1, 0.25); assert.ok(acordou); });
test('mundo salvo antes do cordão: a linha dá a volta na casa e em quem estava ali; salvar e abrir guarda o recuo', async () => {
  const z = 2900, x = oeste(z, 30), sim = await em(2200, z); sim.jogador.por(x + 0.5, z + 0.5, 0); const d = JSON.parse(JSON.stringify(sim.salvar())); delete d.estado.cordao; const n = await Simulacao.carregar(d, { dados, gerador: plano() }); assert.ok(n.cordao.folga(x, z) >= B.faixa.gas_m, `folga ${n.cordao.folga(x, z)}`); rodar(n, 30, 0.1); assert.ok(n.jogador.vivo && n.cordao.exposto === 0); const o = await Simulacao.carregar(JSON.parse(JSON.stringify(n.salvar())), { dados, gerador: plano() }); assert.ok(o.cordao.folga(x, z) >= B.faixa.gas_m); assert.ok(linha.folga(x, z) < 60, 'a linha de fábrica não mudou'); semFalhas(n); semFalhas(o);
});
