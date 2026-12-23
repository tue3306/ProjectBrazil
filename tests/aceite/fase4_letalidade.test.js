// Fase 4, seção 2.2: as três opções do mundo. Sempre fatal, tratável em casos raros, ou desligada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { patio, climaFixo, quadroDoCorpo, avancarSo, fazer, relogio, num } from './fase4_5_ajuda.js';

const CORPO = ['saude', 'infeccao', 'mente'], DIAS = 20;
/** Um dia de cuidado com tudo o que há de remédio no jogo, um de cada. */
function cuidar(sim) { for (const tipo of ['antibiotico', 'antitermico', 'analgesico', 'soro_oral', 'vitamina']) { const item = sim.itens.criar(tipo); if (!sim.itens.dar(item)) continue; fazer(sim, 'TomarRemedio', { item }, { ate: 20 }); if (sim.itens.todosDoJogador().includes(item)) sim.itens.gastar(item, 99); } }
async function caso(letalidade, i, crono) {
  const sim = await patio({ semente: `letal${i}`, opcoes: { minutosPorDia: 6, letalidade } }); climaFixo(sim, { umidade: 0.6 }); sim.infeccao.expor(sim.jogador, 'mordida', 5); let adoeceu = false, h = 0; for (; h < 24 * DIAS && sim.jogador.vivo; h++) { avancarSo(sim, CORPO, 60, () => !sim.jogador.vivo); if (sim.jogador.vivo && h % 6 === 0 && quadroDoCorpo(sim).doencas.length) adoeceu = true; if (adoeceu && h % 24 === 0 && sim.jogador.vivo) cuidar(sim); }
  crono.confere(`a letalidade "${letalidade}"`); return { adoeceu: adoeceu || !sim.jogador.vivo, vivo: sim.jogador.vivo, h, doente: sim.jogador.vivo && quadroDoCorpo(sim).doencas.length > 0 };
}
async function grupo(letalidade, n) { const crono = relogio(16), l = []; for (let i = 0; i < n; i++) l.push(await caso(letalidade, i, crono)); const doentes = l.filter((c) => c.adoeceu); return { n, doentes, vivos: doentes.filter((c) => c.vivo) }; }

test('"sempre": quem adoece morre, mesmo com todo o remédio do jogo', async () => { const g = await grupo('sempre', 16); assert.ok(g.doentes.length >= 12, `Risco alto: de 16 mordidas pesadas só ${g.doentes.length} adoeceram.`); assert.equal(g.vivos.length, 0, `Com a infecção sempre fatal, ${g.vivos.length} de ${g.doentes.length} doentes estavam vivos ${DIAS} dias depois.`); });
test('"raros_casos": alguns poucos escapam com tratamento, a maioria não', async () => { const g = await grupo('raros_casos', 40); assert.ok(g.doentes.length >= 24, `Só ${g.doentes.length} de 40 adoeceram.`); const parte = g.vivos.length / g.doentes.length; assert.ok(g.vivos.length >= 1, `Tratável em casos raros: dos ${g.doentes.length} doentes tratados todo dia, nenhum escapou.`); assert.ok(parte <= 0.4, `Caso raro não é ${num(parte * 100, 0)}% (${g.vivos.length} de ${g.doentes.length}).`); assert.ok(g.vivos.some((c) => !c.doente), 'Quem escapou devia estar sem sintoma no fim, e não só demorar mais para morrer.'); });
test('"desligada": nenhuma via infecta ninguém', async () => {
  const ruins = []; for (const via of ['mordida', 'arranhao', 'fluido', 'mofo']) for (let i = 0; i < 6; i++) { const sim = await patio({ semente: `off${i}`, opcoes: { minutosPorDia: 6, letalidade: 'desligada' } }); climaFixo(sim, { umidade: 0.6 }); for (let n = 0; n < 10; n++) sim.infeccao.expor(sim.jogador, via, 5); let sintoma = ''; for (let h = 0; h < 24 * 10 && sim.jogador.vivo && !sintoma; h += 6) { avancarSo(sim, CORPO, 360); sintoma = quadroDoCorpo(sim).doencas.map((d) => d.frase).join(', '); } if (!sim.jogador.vivo || sintoma) ruins.push(`${via}, caso ${i}: ${sim.jogador.vivo ? sintoma : 'morreu'}`); } assert.deepEqual(ruins, [], ruins.join('; '));
});
