// Fase 4, seções 2 e 10.1: a umidade do ar decide se o serenado dorme ou caça.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rodar, semFalhas } from '../apoio.js';
import { patio, climaFixo, porSerenado, curvaDoPrompt, num, dist, olhando, caca, CACANDO, avancarSo, irParaHora } from './fase4_5_ajuda.js';

const NIVEIS = [[0.3, 0.02], [0.55, 0.5], [0.8, 0.98]];
test('atividade a 30, 55 e 80% de umidade é 0,02, 0,50 e 0,98', async () => {
  const veio = [];
  for (const [umidade, esperada] of NIVEIS) { const sim = await patio({ x: 100.5 }); climaFixo(sim, { umidade }); const s = porSerenado(sim, 70.5, 90.5); rodar(sim, 60, 0.25); veio.push({ umidade, esperada, a: s.atividade }); }
  const conta = veio.map((v) => `${num(v.umidade * 100, 0)}% → ${num(v.a)} (esperado ${num(v.esperada)})`).join('; ');
  for (const v of veio) { assert.ok(Math.abs(curvaDoPrompt(v.umidade) - v.esperada) < 0.006); assert.ok(Math.abs(v.a - v.esperada) <= 0.02, `A atividade não segue a curva do prompt: ${conta}.`); }
});
test('a 30% fica caído ou encostado, não se mexe e não liga para quem está a 8 m', async () => {
  const sim = await patio({ x: 78.5 }); climaFixo(sim, { umidade: 0.3 }); const l = []; for (let i = 0; i < 6; i++) l.push(porSerenado(sim, 70.5, 84.5 + i * 2.5, { ang: Math.PI / 2 })); const de = l.map((s) => ({ x: s.x, z: s.z })); rodar(sim, 25, 1 / 30);
  const fora = l.filter((s) => s.estado !== 'dormente'); assert.equal(fora.length, 0, `A 30% todos os 6 deviam seguir dormentes com o jogador parado a 8 m; ${fora.length} estão ${fora.map((s) => s.estado)}.`);
  const andou = Math.max(...l.map((s, i) => dist(s, de[i]))); assert.ok(andou < 0.3, `Dormente não anda: um deles andou ${num(andou)} m.`);
  const poses = l.map((s) => s.pose.acao); const baixas = ['caido', 'sentado', 'deitado', 'dormindo', 'encostado']; assert.ok(poses.every((p) => baixas.includes(p)), `A postura comunica o perigo antes da cor: dormente devia estar caído ou encostado (${baixas.join(', ')}); poses: ${poses}.`); semFalhas(sim, 'serenados');
});
test('a 30% barulho de 14 m a 8 m não acorda; barulho forte a 1,5 m e toque acordam', async () => {
  const sim = await patio({ x: 110.5 }); climaFixo(sim, { umidade: 0.3 }); const longe = porSerenado(sim, 70.5, 90.5), perto = porSerenado(sim, 70.5, 70.5), toque = porSerenado(sim, 90.5, 110.5); rodar(sim, 3, 1 / 30);
  sim.som.emitir({ tipo: 'correr', x: 78.5, z: 90.5, k: 0 }); rodar(sim, 5, 1 / 30); assert.equal(longe.estado, 'dormente', `Passo de corrida a 8 m não devia acordar um dormente (só barulho muito próximo); ficou ${longe.estado}.`);
  let acordou = null; sim.eventos.em('estado', (e) => { if (e.ser === perto && e.antes === 'dormente') acordou = e.depois; }); sim.som.emitir({ tipo: 'vidro', x: 72, z: 70.5, k: 0 }); rodar(sim, 5, 1 / 30); assert.ok(acordou || perto.estado !== 'dormente', 'Vidro quebrando a 1,5 m devia fazer o dormente reagir, e ele continuou dormente.');
  let sentiu = false; sim.eventos.em('estado', (e) => { if (e.ser === toque) sentiu = true; }); sim.jogador.por(toque.x + 0.5, toque.z, 0); rodar(sim, 5, 1 / 30); assert.ok(sentiu || toque.estado !== 'dormente', 'Encostar no dormente (0,5 m) devia fazer ele reagir, e ele continuou dormente.');
});
test('a 55% vaga, é mais lento que o andar do jogador e vai investigar um som', async () => {
  const sim = await patio({ x: 12.5, z: 35.5 }); climaFixo(sim, { umidade: 0.55 }); const l = []; for (let i = 0; i < 8; i++) l.push(porSerenado(sim, 34.5 + (i % 4) * 3, 62.5 + (i >> 2) * 3, { ang: i })); const total = l.map(() => 0), pico = l.map(() => 0);
  let de = l.map((s) => ({ x: s.x, z: s.z })); for (let t = 0; t < 90; t++) { rodar(sim, 1, 1 / 30); l.forEach((s, i) => { const d = dist(s, de[i]); total[i] += d; pico[i] = Math.max(pico[i], d); }); de = l.map((s) => ({ x: s.x, z: s.z })); }
  const vagaram = total.filter((d) => d > 2).length; assert.ok(vagaram >= 4, `A 55% eles vagam: em 90 s só ${vagaram} de 8 andaram mais de 2 m (${total.map((d) => num(d, 1))}).`); assert.ok(Math.max(...pico) < 1.9, `A 55% são lentos: o mais rápido fez ${num(Math.max(...pico))} m em 1 s, e o jogador andando faz 1,9.`);
  const alvo = { x: 50.5, z: 70.5 }; const viram = new Set(); sim.eventos.em('estado', (e) => { if (e.depois === 'investigando') viram.add(e.ser); }); sim.som.emitir({ tipo: 'vidro', ...alvo, k: 0 }); let chegou = Infinity;
  for (let t = 0; t < 40; t++) { rodar(sim, 1, 1 / 30); for (const s of l) chegou = Math.min(chegou, dist(s, alvo)); if (t === 4) assert.ok(viram.size > 0, 'Vidro quebrando (25 m) perto do grupo: ninguém passou a "investigando" em 5 s.'); }
  assert.ok(chegou <= 3, `Quem investiga vai até o som: o mais perto que alguém chegou em 40 s foi ${num(chegou, 1)} m.`); semFalhas(sim, 'serenados', 'som');
});
test('a 80% vê o jogador a 10 m, persegue e insiste enquanto ele se afasta andando', async () => {
  let ok = 0; const contas = []; for (let n = 0; n < 5; n++) {
    const sim = await patio({ semente: `insiste${n}`, x: 60.5 }); climaFixo(sim, { umidade: 0.8 }); const s = porSerenado(sim, 50.5, 90.5, { ang: Math.PI / 2, estado: 'vagando' }); let viu = -1; for (let t = 0; t < 8 && viu < 0; t += 0.5) { s.estado !== 'vagando' || (s.ang = olhando(s, sim.jogador)); rodar(sim, 0.5, 1 / 30); if (caca(s)) viu = t; }
    if (viu < 0) { contas.push(`não perseguiu (${s.estado})`); continue; } sim.jogador.querer.x = 1; rodar(sim, 15, 1 / 30); const d = dist(s, sim.jogador); if (caca(s) || sim.jogador.agarrado) ok++; contas.push(`${s.estado} a ${num(d, 1)} m`);
  }
  assert.ok(ok >= 4, `A 80% ele persegue e insiste: depois de 15 s só ${ok} de 5 ainda perseguiam. ${contas.join('; ')}.`);
});
test('quando a chuva chega, passa por "despertando": ninguém pula de dormente para a caçada, e o evento "estado" conta tudo', async () => {
  const sim = await patio({ x: 74.5 }); climaFixo(sim, { umidade: 0.22 }); const l = []; for (let i = 0; i < 8; i++) l.push(porSerenado(sim, 66.5 + (i % 4) * 5, 80.5 + (i >> 2) * 20)); const passos = []; sim.eventos.em('estado', (e) => passos.push(e)); rodar(sim, 5, 1 / 30); climaFixo(sim, { umidade: 0.92, chuva: 0.8 }); rodar(sim, 90, 1 / 30);
  assert.ok(passos.length, 'Nenhum evento "estado" { ser, antes, depois } saiu em 90 s de chuva.'); const salto = passos.find((e) => e.antes === 'dormente' && e.depois !== 'despertando' && !['caido', 'morto'].includes(e.depois)); assert.ok(!salto, `Do dormente só se passa a despertando; houve ${salto?.antes} → ${salto?.depois}.`);
  const acordaram = new Set(passos.filter((e) => e.antes === 'dormente' && e.depois === 'despertando').map((e) => e.ser.id)).size; assert.ok(acordaram >= 7, `Chuva acorda a rua inteira: em 90 s despertaram ${acordaram} de 8.`); const vistos = new Set(passos.map((e) => e.depois)); assert.ok(CACANDO.some((c) => vistos.has(c)), `Com o jogador no meio deles, alguém devia chegar a perseguir; estados vistos: ${[...vistos]}.`);
});
test('a mesma pessoa muda de cara: ocre e fosca na seca, com gotas quando molha', async () => {
  const sim = await patio({ x: 110.5 }); climaFixo(sim, { umidade: 0.25 }); const s = porSerenado(sim, 80.5, 90.5); rodar(sim, 120, 0.25); const antes = { ...s.aparencia }; climaFixo(sim, { umidade: 0.92, chuva: 0.8 }); rodar(sim, 180, 0.25); const depois = s.aparencia;
  for (const c of ['seco', 'gotas']) assert.equal(typeof depois[c], 'number', `aparencia.${c} (0 a 1) devia existir em todo serenado; veio ${depois[c]}.`);
  assert.ok(depois.gotas > antes.gotas + 0.2, `As gotas de sereno deviam crescer com a umidade: ${num(antes.gotas)} a 25% e ${num(depois.gotas)} a 92%.`); assert.ok(depois.seco < antes.seco - 0.1, `O corpo devia deixar de ser seco: ${num(antes.seco)} a 25% e ${num(depois.seco)} a 92%.`);
});
test('com o clima de verdade: tarde de agosto no Planalto dorme na rua e mantém ninho no subsolo', async () => {
  const sim = await patio({ x: 60.5, z: 47.5, opcoes: { mes: 8 } }); const rua = [], sub = []; for (let d = 0; d < 4; d++) { irParaHora(sim, 15); rua.push(sim.clima.umidadeEm(80.5, 47.5, 0)); sub.push(sim.clima.umidadeEm(44.5, 55.5, -1)); avancarSo(sim, ['clima', 'ambiente'], 60); } const m = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  assert.ok(m(rua) >= 0.15 && m(rua) <= 0.35, `Umidade às 15h na rua, em agosto, devia ficar entre 15 e 35%; quatro tardes: ${rua.map((u) => num(u * 100, 0) + '%')}.`); assert.ok(curvaDoPrompt(m(rua)) < 0.1, 'Na rua seca a atividade devia ficar perto de zero.');
  assert.ok(m(sub) >= 0.55, `Subsolo e garagem são ninhos em qualquer estação: no mesmo horário a garagem tinha ${sub.map((u) => num(u * 100, 0) + '%')} de umidade, e a atividade só chega a 0,50 com 55%.`);
});
test('dá para mudar o ambiente: abrir tudo num dia seco seca a casa mais depressa do que deixá-la fechada', async () => {
  const medir = async (abrir) => { const sim = await patio({ x: 80.5 }); const ar = { temp: 25, umidade: 0.95, vento: { x: 1, z: 0, forca: 0.4 }, nuvens: 0.5, chuva: 0, neblina: 0, raio: false, sol: 0.8, lua: 0.5, estado: 'nublado' }; sim.clima.agora = () => ar; const m = sim.mundo; const aberturas = [m.abertura(22, 34, 0, 3), m.abertura(26, 37, 0, 2)]; for (const o of aberturas) m.mudar(o, { aberta: true }); avancarSo(sim, ['clima', 'ambiente'], 24 * 60); const molhada = sim.clima.umidadeEm(25.5, 33.5, 0); for (const o of aberturas) m.mudar(o, { aberta: abrir }); ar.umidade = 0.2; avancarSo(sim, ['clima', 'ambiente'], 180); return { molhada, fim: sim.clima.umidadeEm(25.5, 33.5, 0) }; };
  const fechada = await medir(false), aberta = await medir(true); assert.ok(fechada.molhada > 0.7, `Depois de um dia a 95% com a casa aberta, dentro devia estar úmido; estava ${num(fechada.molhada * 100, 0)}%.`);
  assert.ok(aberta.fim < fechada.fim - 0.05, `Três horas depois de o ar secar para 20%: casa aberta ${num(aberta.fim * 100, 0)}%, casa fechada ${num(fechada.fim * 100, 0)}%. Ventilar devia fazer diferença.`);
});
