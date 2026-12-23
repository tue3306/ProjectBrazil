// Fase 5, critério "dentro das metas de desempenho" (seção 18.6): 150 + 150 serenados a 60 quadros, troca de setor sem travada de 33 ms, dormir a 120x.
// Mede tempo de processador, e não de relógio, para outra janela aberta no computador não reprovar o jogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { noMapa, ctx, dados } from '../apoio.js';
import { ALVORADA, climaFixo, intocavel, dist, num, sorteioDaProva } from './fase4_5_ajuda.js';
import { gerarSetor } from '../../jogo/world/geracao/indice.js';
import { Mundo } from '../../jogo/world/mundo.js';
import { Eventos } from '../../jogo/core/eventos.js';

const cpu = (fn) => { const a = process.cpuUsage(); fn(); const b = process.cpuUsage(a); return (b.user + b.system) / 1000; };
/** Espalha n serenados despertos no chão livre entre dois raios. */
function espalhar(sim, n, de, ate) { const s = sorteioDaProva('espalhar', de), m = sim.mundo, j = sim.jogador; let i = 0; for (let t = 0; t < 40000 && i < n; t++) { const a = s.entre(0, Math.PI * 2), r = s.entre(de, ate), x = j.x + Math.cos(a) * r, z = j.z + Math.sin(a) * r; if (!m.pronto(x, z) || m.solido(Math.floor(x), Math.floor(z), 0) || !(m.passo(Math.floor(x), Math.floor(z), 0, 0) !== -128)) continue; if (sim.serenados.criar({ x, z, k: 0, y: m.altura(x, z, 0) })) i++; } return i; }

test('150 serenados completos + 150 reduzidos: a simulação cabe em 8 ms por quadro de 60 FPS', async () => {
  const sim = await noMapa({ semente: 'peso', lugar: { ...ALVORADA, procurar: false, k: 0 }, opcoes: { populacao: 0, npcs: 0 } }); intocavel(sim); climaFixo(sim, { umidade: 0.95, chuva: 0.5 }); const a = espalhar(sim, 150, 6, 36), b = espalhar(sim, 150, 55, 110); assert.equal(a + b, 300, `Só couberam ${a} + ${b} serenados pela interface serenados.criar().`); for (let i = 0; i < 225; i++) sim.passo(1 / 15); /* 15 s para acordarem */ const vivos = sim.serenados.lista.filter((s) => s.vivo), perto = vivos.filter((s) => dist(s, sim.jogador) < 45).length; assert.ok(vivos.length >= 295, `De 300 colocados, ${vivos.length} continuam em cena.`); assert.ok(vivos.filter((s) => s.estado !== 'dormente').length > 200, `Com 95% de umidade quase todos deviam estar despertos: estados ${JSON.stringify(vivos.reduce((o, s) => ((o[s.estado] = (o[s.estado] || 0) + 1), o), {}))}.`);
  const n = 600, cada = cpu(() => { for (let i = 0; i < n; i++) sim.passo(1 / 60); }) / n; assert.ok(cada <= 8, `Cada passo de 1/60 s custou ${num(cada, 1)} ms de processador com ${vivos.length} serenados (${perto} a menos de 45 m). A 60 FPS o quadro inteiro tem 16,7 ms, e o desenho precisa da outra metade.`);
});
test('dormir a 120x: cada passo de 0,25 s custa menos de 2,1 ms no morro povoado', async () => { const sim = await noMapa({ semente: 'sono', lugar: ALVORADA }); intocavel(sim); for (let i = 0; i < 200; i++) sim.passo(0.25); const n = 1200, cada = cpu(() => { for (let i = 0; i < n; i++) sim.passo(0.25); }) / n; assert.ok(cada <= 2.1, `Dormindo o jogo dá 480 passos por segundo; cada um custou ${num(cada, 1)} ms de processador, o que toma ${num(cada * 48, 0)}% do tempo.`); });
test('instalar um setor vizinho não trava mais de 33 ms', () => {
  const c = ctx('troca'), prontos = new Map(); for (let sz = 6; sz < 10; sz++) for (let sx = 32; sx < 37; sx++) prontos.set(`${sx}_${sz}`, gerarSetor(c, sx, sz)); const tempos = []; const medir = () => { const m = new Mundo({ dados, eventos: new Eventos(), gerador: { agora: (sx, sz) => structuredClone(prontos.get(`${sx}_${sz}`)) }, agora: () => 0 }); const l = []; for (const n of prontos.keys()) { const cru = structuredClone(prontos.get(n)); const t = performance.now(); m.instalar(cru); l.push([performance.now() - t, n]); } return l; }; medir(); const x = medir(), y = medir(); x.forEach(([t, n], i) => tempos.push([Math.min(t, y[i][0]), n])); const pior = tempos.sort((p, q) => q[0] - p[0])[0]; assert.ok(pior[0] <= 33, `O setor ${pior[1]} levou ${num(pior[0], 1)} ms para entrar; os outros: ${tempos.slice(1, 6).map(([t]) => num(t, 1)).join(', ')} ms.`);
});
test('salvar não congela o jogo: menos de 100 ms', async () => { const sim = await noMapa({ semente: 'salva', lugar: ALVORADA }); for (let i = 0; i < 200; i++) sim.passo(0.25); sim.salvar(); let pior = Infinity; for (let i = 0; i < 5; i++) { const t = performance.now(); sim.salvar(); pior = Math.min(pior, performance.now() - t); } assert.ok(pior <= 100, `O salvamento mais rápido de 5 levou ${num(pior, 0)} ms parado no meio do jogo.`); });
