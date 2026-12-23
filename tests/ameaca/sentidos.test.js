import test from 'node:test'; import assert from 'node:assert/strict';
import { cena, corpo, rodar, anotar, ate, intocavel, semFalhas } from './apoio_ameaca.js';
/** Segundos até ser visto (Infinity = não viu em 12 s). O corpo não anda nem gira. */
async function quando({ dist = 8, ang = -Math.PI / 2, agachado = false, claro = 1, muda } = {}) {
  let soma = 0; for (const m of ['a', 'b', 'c']) { const s = intocavel(await cena({ semente: m, claro, x: 40.5, z: 47 })), z = corpo(s, { x: 40.5 + dist, z: 47, ang }); s.jogador.querer.agachar = agachado; muda?.(s, z); z.espera = 99; let t = Infinity; for (let i = 0; i < 360; i++) { z.ang = ang; z.x = 40.5 + dist; z.z = 47; z.espera = 99; rodar(s, 1 / 30, 1 / 30); if (z.estado === 'perseguindo') { t = i / 30; break; } } soma += t; } return soma / 3;
}
test('visão: cone, distância, escuro e agachar mudam o tempo até ser notado', async () => {
  const frente = await quando(), costas = await quando({ ang: Math.PI / 2 }), longe = await quando({ dist: 17 }), agachado = await quando({ agachado: true }), escuro = await quando({ claro: 0 }); console.log(`8 m de frente ${frente.toFixed(1)} s | costas ${costas} | 17 m ${longe.toFixed(1)} | agachado ${agachado.toFixed(1)} | escuro ${escuro.toFixed(1)}`);
  assert.ok(frente < 2.5); assert.equal(costas, Infinity, 'de costas não vê'); assert.ok(longe > frente); assert.ok(agachado > frente * 1.3); assert.ok(escuro > frente * 2);
});
test('parede tampa a vista', async () => { const s = intocavel(await cena({ x: 13.5, z: 35.5 })), z = corpo(s, { x: 13.5, z: 40.5, ang: Math.PI }); for (let i = 0; i < 150; i++) { z.x = 12.5 - 0.0; z.z = 40.5; z.ang = Math.PI; z.espera = 99; rodar(s, 1 / 30, 1 / 30); } assert.notEqual(z.estado, 'perseguindo'); });
test('lanterna acesa no escuro entrega a pessoa', async () => { const apagada = await quando({ claro: 0, dist: 9 }), acesa = await quando({ claro: 0, dist: 9, muda: (s) => { s.jogador.maos.dir = { id: 'x1', tipo: 'lanterna', qtd: 1, cond: 1, ligado: true }; } }); assert.ok(acesa < apagada, `acesa ${acesa} × apagada ${apagada}`); });
test('ouvido: barulho atrai o acordado para o lugar do som, não para a pessoa', async () => {
  const s = intocavel(await cena({ x: 5, z: 100 })), z = corpo(s, { x: 60, z: 47 }); s.som.emitir({ tipo: 'vidro', x: 72, z: 47, k: 0, alcance: 30 }); assert.equal(z.estado, 'investigando'); assert.ok(Math.hypot(z.mem.x - 72, z.mem.z - 47) < 8); assert.ok(ate(s, () => Math.abs(z.x - 72) < 7, 40)); assert.ok(ate(s, () => z.estado === 'procurando', 30), 'chegou e vasculha');
});
test('persegue a ÚLTIMA posição percebida e não adivinha para onde a pessoa foi', async () => {
  const s = intocavel(await cena({ x: 40.5, z: 40.5 })), j = s.jogador, z = corpo(s, { x: 46.5, z: 40.5, ang: -Math.PI / 2 }); assert.ok(ate(s, () => z.estado === 'perseguindo', 5)); const visto = [j.x, j.z]; j.por(5, 100, 0); assert.ok(ate(s, () => z.estado === 'procurando', 20)); assert.ok(Math.hypot(z.x - visto[0], z.z - visto[1]) < 5, `procura onde viu: ${z.x.toFixed(1)}, ${z.z.toFixed(1)}`); rodar(s, 20, 1 / 30); assert.ok(Math.hypot(z.x - 5, z.z - 100) > 50, 'não teleguiado');
});
test('porta fechada: bate, e quando cansa fica esperando do lado de fora', async () => {
  const s = intocavel(await cena({ x: 12.5, z: 36.5 })), j = s.jogador, p = s.mundo.abertura(12, 37, 0, 2), z = corpo(s, { x: 12.5, z: 39.5, ang: Math.PI }); s.mundo.mudar(p, { trancada: true, aberta: false }); s.construcao.danificar = () => false; /* porta que não cede */ Object.assign(z.mem, { vale: true, x: 12.5, z: 36.5, k: 0, t: s.segundos, certeza: 1, origem: 'viu' }); z.alvo = j; z.vendo = s.segundos; z.estado = 'perseguindo'; const l = anotar(s, 'som');
  assert.ok(ate(s, () => l.som.some((e) => e.tipo === 'batida_porta'), 15), 'bateu'); assert.ok(ate(s, () => z.estado === 'procurando' && z.porta === p.id, 120, 0.05), 'parou e ficou na porta'); const onde = [z.x, z.z]; rodar(s, 20, 0.05); assert.ok(Math.hypot(z.x - onde[0], z.z - onde[1]) < 0.6, 'esperando ali'); semFalhas(s, 'serenados');
});
test('mão no tornozelo: quem dorme no chão pega quem passa colado', async () => {
  let pegou = 0; for (const m of 'abcdefgh') { const s = intocavel(await cena({ semente: m, umidade: 0.4, x: 40.5, z: 47 })), z = s.serenados.criar({ x: 40.9, z: 47.4, estado: 'dormente', postura: 'debaixo', tipo: 'comum', umid: 0.4 }); const l = anotar(s, 'agarrou'); rodar(s, 12, 1 / 30); if (l.agarrou.some((a) => a.pe)) { pegou++; assert.ok(s.jogador.agarrado === null || s.jogador.agarrado.pe); } } assert.ok(pegou >= 4, `pegou ${pegou} de 8`);
});
test('gemido de quem persegue puxa os colegas; o coro junta gente em volta', async () => {
  const s = intocavel(await cena({ x: 5, z: 100 })); const coro = corpo(s, { tipo: 'coro', x: 60, z: 47 }); const outros = [0, 1, 2, 3, 4].map((i) => corpo(s, { x: 44 + i * 8, z: 30 + (i % 2) * 34 })); const longe = () => outros.reduce((t, o) => t + Math.hypot(o.x - coro.x, o.z - coro.z), 0) / 5; const antes = longe(); const l = anotar(s, 'som'); rodar(s, 70, 1 / 20); assert.ok(l.som.some((e) => e.tipo === 'coro' && e.fonte === coro), 'cantou'); assert.ok(longe() < antes * 0.8, `de ${antes.toFixed(1)} para ${longe().toFixed(1)} m`);
});
test('disfarçado com o sangue deles, demora mais a ser notado; a chuva lava', async () => {
  const livre = await quando({ dist: 9 }), disf = await quando({ dist: 9, muda: (s) => { s.serenados.disfarce = s.tempo.minutos + 90; } }); assert.ok(disf > livre * 1.5, `${disf} × ${livre}`);
  const s = await cena(); s.serenados.disfarce = s.tempo.minutos + 90; assert.ok(s.serenados.disfarcado()); const { ar, rodarMinutos } = await import('./apoio_ameaca.js'); ar(s, 0.9, 0.9); rodarMinutos(s, 25); assert.ok(!s.serenados.disfarcado(), 'lavou');
});
