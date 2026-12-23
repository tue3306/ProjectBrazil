// Vinte serenados por escada, mureta e porta: ninguém ocupa o lugar do outro e a fila não para.
import test from 'node:test'; import assert from 'node:assert/strict';
import { dados, ctx, semFalhas } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js'; import { setorVazio, Planta } from '../../jogo/world/setor.js'; import { TAM } from '../../jogo/world/tabelas.js';
const OX = 10 * TAM + 64, OZ = 10 * TAM + 40;
/** Campo de cimento liso, com o que extra(p) puser. */
async function campo(extra) {
  const c = ctx('corpos'); const sim = new Simulacao({ dados, semente: 'corpos', opcoes: { npcs: 0, populacao: 0 }, gerador: { agora: (sx, sz) => { const s = setorVazio(sx, sz), p = new Planta(s, c.dados); s.semGente = true; for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) p.chao(p.x0 + x, p.z0 + z, 10, 'cimento'); if (p.x0 <= OX && p.x0 + TAM > OX && p.z0 <= OZ && p.z0 + TAM > OZ) extra(p); return s; } } });
  await sim.comecar({ pessoa: { nome: 'Teste' }, lugar: { x: OX + 0.5, z: OZ + 30.5, k: 0 } }); return sim;
}
/** Todos atrás da pessoa parada em alvo. Devolve a menor distância entre dois corpos do mesmo piso e quantos chegaram a 6 m dela. */
function perseguir(sim, alvo, nasce, segundos, n = 20) {
  const j = sim.jogador, l = []; j.por(alvo.x, alvo.z, 0); for (let i = 0; i < n; i++) { const p = nasce(i), s = sim.serenados.criar({ x: p.x, z: p.z, k: 0, estado: 'perseguindo' }); if (s) l.push(s); } let menor = 9; const veio = new Set();
  for (let t = 0; t < segundos; t += 1 / 30) {
    j.x = alvo.x; j.z = alvo.z; j.k = 0; j.vivo = true; j.agarrado = null; const e = sim.saude.de(j); e.f.length = 0; e.sangue = 1; for (const s of l) if (s.vivo) { s.umid = 0.9; s.alvo = j; Object.assign(s.mem, { vale: true, x: j.x, z: j.z, k: 0, t: sim.segundos, certeza: 1 }); }
    sim.passo(1 / 30); for (let a = 0; a < l.length; a++) { const p = l[a]; if (Math.hypot(p.x - j.x, p.z - j.z) < 6) veio.add(p.id); for (let b = a + 1; b < l.length; b++) { const q = l[b]; if (p.vivo && q.vivo && Math.abs(p.y - q.y) < 0.6) menor = Math.min(menor, Math.hypot(p.x - q.x, p.z - q.z)); } }
  } return { menor, chegaram: veio.size };
}
const lados = (p, larg, z0, z1) => { for (let z = z0; z < z1; z++) { p.parede(OX, OZ + z, 0, 3, 'parede', 'tijolo'); p.parede(OX + larg - 1, OZ + z, 0, 1, 'parede', 'tijolo'); } };
test('descendo escada de um metro, um corpo não entra no outro nem quando alguém cai', async () => {
  const sim = await campo((p) => { for (let z = -6; z < 45; z++) for (let x = -6; x < 7; x++) p.chao(OX + x, OZ + z, z < 10 ? 10 : z < 26 ? 10 + (z - 9) * 0.4 : 16.4, 'cimento'); lados(p, 1, 8, 27); });
  const r = perseguir(sim, { x: OX + 0.5, z: OZ + 5.5 }, (i) => ({ x: OX - 1.5 + (i % 5) * 0.9, z: OZ + 28 + Math.floor(i / 5) }), 45); assert.ok(r.menor > 0.25, `dois corpos a ${r.menor.toFixed(2)} m um do outro`); assert.ok(r.chegaram >= 8, `só ${r.chegaram} desceram`); semFalhas(sim, 'serenados');
});
test('pulando mureta, ninguém cai em cima de quem já está do outro lado, e a fila anda', async () => {
  const sim = await campo((p) => { lados(p, 2, 4, 22); for (const x of [0, 1]) p.parede(OX + x, OZ + 12, 0, 0, 'mureta', 'tijolo'); for (let x = -40; x < 40; x++) if (x < 0 || x > 1) p.parede(OX + x, OZ + 12, 0, 0, 'parede', 'tijolo'); });
  const r = perseguir(sim, { x: OX + 1, z: OZ + 19.5 }, (i) => ({ x: OX + 0.5 + (i % 2), z: OZ + 5 + Math.floor(i / 2) * 0.6 }), 45, 12); assert.ok(r.menor > 0.25, `dois corpos a ${r.menor.toFixed(2)} m um do outro`); assert.ok(r.chegaram >= 9, `só ${r.chegaram} passaram`); semFalhas(sim, 'serenados');
});
