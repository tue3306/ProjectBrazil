// Fase 4, seção 8: "um serenado ativo é um problema; três são uma emergência". Mesmo jogador automático, mesma arma, mesmo chão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rodar, semFalhas } from '../apoio.js';
import { patio, climaFixo, porSerenado, armar, lutador, rodarCom, ferimentos, nivelDe, num, dist, caca, olhando, relogio, PASSO } from './fase4_5_ajuda.js';

const LUTAS = 8, DT = 1 / 60;
async function luta(semente, quantos) {
  const sim = await patio({ semente }); climaFixo(sim, { umidade: 0.92 }); armar(sim, 'facao'); const j = sim.jogador; let agarroes = 0, folego = 0; sim.eventos.em('agarrou', (e) => { if (e.alvo === j || e.alvo === undefined) agarroes++; });
  const l = []; for (let i = 0; i < quantos; i++) { const a = (i - (quantos - 1) / 2) * 0.7; l.push(porSerenado(sim, j.x + Math.sin(a) * 8, j.z + Math.cos(a) * 8, { estado: 'vagando', ang: a + Math.PI })); } const lutar = lutador(sim);
  const t = rodarCom(sim, 75, DT, (dt) => { if (!j.vivo || l.every((s) => !s.vivo)) return false; folego = Math.max(folego, nivelDe(sim, 'folego')); lutar(dt); }); semFalhas(sim, 'serenados', 'combate', 'saude'); const f = ferimentos(sim);
  return { vivo: j.vivo, mortos: l.filter((s) => !s.vivo).length, quantos, agarroes, folego, feridas: f.length, tipos: f.map((x) => x.tipo), t };
}
const conta = (l) => l.map((r) => `${r.vivo ? 'vivo' : 'MORTO'}, matou ${r.mortos} de ${r.quantos} em ${num(r.t, 0)} s, ${r.feridas} ferida(s), ${r.agarroes} agarrão(ões), fôlego chegou ao nível ${r.folego}`).join('\n  ');
const estrago = (r) => r.feridas + r.agarroes + (r.vivo ? 0 : 6);
test('com facão, um serenado ativo é um problema que se resolve; três são uma emergência', async () => {
  const crono = relogio(44), um = [], tres = []; for (let i = 0; i < LUTAS; i++) { um.push(await luta(`luta${i}`, 1)); crono.confere(`a luta ${i} contra um`); tres.push(await luta(`luta${i}`, 3)); crono.confere(`a luta ${i} contra três`); }
  const texto = `\nCONTRA UM\n  ${conta(um)}\nCONTRA TRÊS\n  ${conta(tres)}`; const soma = (l) => l.reduce((a, r) => a + estrago(r), 0);
  assert.ok(um.filter((r) => r.vivo && r.mortos === 1).length >= 6, `Contra um, quem tem facão e fôlego devia vencer em pelo menos 6 de 8.${texto}`); assert.ok(um.some((r) => r.feridas || r.agarroes || r.folego >= 1), `Mas um só já é um problema: em 8 lutas ele devia custar ao menos um arranhão, um agarrão ou fôlego.${texto}`);
  assert.ok(tres.filter((r) => !r.vivo || r.feridas || r.agarroes >= 2).length >= 6, `Contra três devia haver ferida, morte ou agarrões repetidos em pelo menos 6 de 8.${texto}`); assert.ok(soma(tres) >= soma(um) * 2 && soma(tres) > soma(um) + 4, `Três deviam custar pelo menos o dobro de um: estrago ${soma(tres)} contra ${soma(um)} (ferida e agarrão contam 1, morte 6).${texto}`);
  const tipos = new Set([...um, ...tres].flatMap((r) => r.tipos)); assert.ok(tipos.has('mordida') || tipos.has('arranhao'), `Serenado morde e arranha; os ferimentos vieram como: ${[...tipos]}.`);
});
test('o combate é evitável: correndo, o jogador abre distância de um serenado desperto', async () => { let abriu = 0; const l = []; for (let i = 0; i < 5; i++) { const sim = await patio({ semente: `foge${i}`, x: 50.5 }); climaFixo(sim, { umidade: 0.92 }); const s = porSerenado(sim, 44.5, 90.5, { estado: 'vagando', ang: Math.PI / 2 }); for (let t = 0; t < 5 && !caca(s); t += 0.2) { s.ang = olhando(s, sim.jogador); rodar(sim, 0.2, PASSO); } assert.ok(caca(s), `A 6 m, de frente, não perseguiu; está ${s.estado}.`); const d0 = dist(s, sim.jogador); Object.assign(sim.jogador.querer, { x: 1, correr: true }); rodar(sim, 8, PASSO); const d = dist(s, sim.jogador); l.push(`${num(d0, 1)} → ${num(d, 1)} m`); if (d > d0 + 5) abriu++; } assert.ok(abriu >= 4, `Correr 8 s devia abrir mais de 5 m: ${l.join('; ')}.`); });
