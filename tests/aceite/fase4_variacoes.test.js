// Fase 4, seção 2.1: recente, encharcado, ressecado e do coro diferem pela condição do corpo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rodar } from '../apoio.js';
import { patio, climaFixo, porSerenado, num, dist, olhando, caca } from './fase4_5_ajuda.js';

const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
async function corrida(tipo) {
  const l = []; for (let n = 0; n < 5; n++) { const sim = await patio({ semente: `corrida${n}`, x: 70.5 }); climaFixo(sim, { umidade: 0.92 }); const s = porSerenado(sim, 60.5, 90.5, { tipo, ang: Math.PI / 2, estado: 'vagando' }); for (let t = 0; t < 8 && !caca(s); t += 0.25) { s.ang = olhando(s, sim.jogador); rodar(sim, 0.25, 1 / 30); } if (!caca(s)) { l.push(0); continue; } sim.jogador.por(s.x + 14, s.z, 0); s.ang = Math.PI / 2; let melhor = 0; for (let t = 0; t < 5; t++) { const de = { x: s.x, z: s.z }; rodar(sim, 1, 1 / 30); sim.jogador.por(s.x + 14, s.z, 0); melhor = Math.max(melhor, dist(s, de)); } l.push(melhor); } return media(l);
}
async function golpesAteMorrer(tipo) {
  const l = []; for (let n = 0; n < 12; n++) { const sim = await patio({ semente: `forte${n}`, x: 110.5 }); climaFixo(sim, { umidade: 0.3 }); const s = porSerenado(sim, 80.5, 90.5, { tipo }); let g = 0; while (s.vivo && g < 80) { sim.serenados.ferir(s, { parte: 'tronco', dano: 9, tipo: 'contusao', dx: 1, dz: 0, de: sim.jogador, arma: 'cabo_vassoura' }); g++; } l.push(g); } return media(l);
}
test('recente é mais rápido e aguenta menos que o comum', async () => {
  const vr = await corrida('recente'), vc = await corrida('comum'); assert.ok(vc > 0.3, `O comum nem perseguiu: andou ${num(vc)} m em 1 s a 92% de umidade.`); assert.ok(vr > vc * 1.1, `O recente devia ser mais rápido: recente ${num(vr)} m/s, comum ${num(vc)} m/s.`);
  const gr = await golpesAteMorrer('recente'), gc = await golpesAteMorrer('comum'); assert.ok(gc < 80, 'Serenado comum não morre nem com 80 golpes de 9 no tronco: serenados.ferir() não tira vida.'); assert.ok(gr < gc * 0.95, `O recente devia aguentar menos: caiu com ${num(gr, 1)} golpes em média, e o comum com ${num(gc, 1)}.`);
});
test('encharcado continua ativo por horas em ar seco; o comum não', async () => {
  const sim = await patio({ x: 110.5 }); climaFixo(sim, { umidade: 0.3 }); const e = porSerenado(sim, 60.5, 90.5, { tipo: 'encharcado' }), c = porSerenado(sim, 60.5, 70.5); const linha = []; for (let h = 1; h <= 3; h++) { rodar(sim, 150, 0.25); linha.push(e.atividade); }
  assert.ok(linha[0] >= 0.5 && linha[1] >= 0.4, `O encharcado devia seguir ativo por horas a 30% de umidade; atividade depois de 1, 2 e 3 h: ${linha.map((a) => num(a))}.`); assert.ok(c.atividade < 0.1, `O comum, ao lado e no mesmo ar seco, devia estar dormindo; atividade ${num(c.atividade)}.`); assert.ok(linha[2] <= linha[0] + 0.01, 'E ele vai secando com o tempo, em vez de ganhar atividade no ar seco.');
});
test('ressecado quase não se mexe e volta se molhar', async () => {
  const sim = await patio({ x: 110.5 }); climaFixo(sim, { umidade: 0.55 }); const r = porSerenado(sim, 60.5, 90.5, { tipo: 'ressecado' }), c = porSerenado(sim, 60.5, 60.5); const de = { x: r.x, z: r.z }; rodar(sim, 60, 0.1); const seco = r.atividade; assert.ok(dist(r, de) < 1, `Ressecado é quase imóvel: a 55% de umidade andou ${num(dist(r, de), 1)} m em 60 s.`); assert.ok(seco < c.atividade - 0.1, `A 55% ele devia estar bem menos ativo que o comum: ressecado ${num(seco)}, comum ${num(c.atividade)}.`);
  climaFixo(sim, { umidade: 0.95, chuva: 0.9 }); rodar(sim, 150 * 4, 0.25); assert.ok(r.atividade >= 0.6, `Quatro horas de chuva forte deviam trazê-lo de volta (atividade de pelo menos 0,6); está em ${num(r.atividade)}.`);
});
test('o do coro emite um som baixo que atrai os outros', async () => {
  const sim = await patio({ x: 12.5, z: 35.5 }); climaFixo(sim, { umidade: 0.7 }); const coro = porSerenado(sim, 60.5, 80.5, { tipo: 'coro' }); const l = [[74, 80], [60, 94], [47, 80], [60, 66], [70, 90], [50, 70]].map(([x, z]) => porSerenado(sim, x + 0.5, z + 0.5, { ang: olhando({ x: 60, z: 80 }, { x, z }) })); let cantou = 0; sim.eventos.em('som', (e) => { if (e.tipo === 'coro' && e.fonte === coro) cantou++; });
  const antes = media(l.map((s) => dist(s, coro))); rodar(sim, 150, 1 / 15); const depois = media(l.map((s) => dist(s, coro))); assert.ok(cantou > 0, 'Em 60 minutos de jogo o serenado do coro não emitiu nenhum som "coro".'); assert.ok(depois < antes * 0.7, `O coro devia juntar os outros: distância média até ele foi de ${num(antes, 1)} m para ${num(depois, 1)} m.`);
});
