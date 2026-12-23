// Fase 4, seção 2.2: mordida é risco alto, arranhão médio, fluido na ferida baixo; mofo soma aos poucos e a máscara reduz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { patio, climaFixo, quadroDoCorpo, avancarSo, fazer, relogio } from './fase4_5_ajuda.js';

const pegou = (sim) => !sim.jogador.vivo || quadroDoCorpo(sim).doencas.length > 0;
test('risco por via: mordida > arranhão > fluido', async () => {
  const crono = relogio(24), N = 60, r = {}; for (const via of ['mordida', 'arranhao', 'fluido']) { r[via] = 0; for (let i = 0; i < N; i++) { const sim = await patio({ semente: `via${i}`, opcoes: { minutosPorDia: 6, letalidade: 'sempre' } }); climaFixo(sim, { umidade: 0.6 }); sim.infeccao.expor(sim.jogador, via, 1); for (let h = 0; h < 24 * 6 && !pegou(sim); h += 6) avancarSo(sim, ['saude', 'infeccao'], 360); if (pegou(sim)) r[via]++; crono.confere(`a via ${via}`); } }
  const texto = `Em ${N} exposições iguais adoeceram: mordida ${r.mordida}, arranhão ${r.arranhao}, fluido ${r.fluido}.`; assert.ok(r.mordida >= N * 0.5, `Mordida é risco alto. ${texto}`); assert.ok(r.mordida > r.arranhao + 3, texto); assert.ok(r.arranhao > r.fluido + 3, texto); assert.ok(r.fluido <= N * 0.3, `Fluido é risco baixo. ${texto}`);
});
test('mofo do sereno: ficar dias num quarto mofado adoece, uma hora não, e a máscara protege', async () => {
  const crono = relogio(22), N = 12; const conta = async (horas, mascara) => { let n = 0; for (let i = 0; i < N; i++) { const sim = await patio({ semente: `mofo${i}`, x: 25.5, z: 33.5, opcoes: { minutosPorDia: 6, letalidade: 'sempre' } }); climaFixo(sim, { umidade: 0.8 }); if (mascara) { const item = sim.itens.criar('mascara_pff2'); sim.itens.dar(item); const v = fazer(sim, 'Vestir', { item }); assert.equal(v.ok, true, `Vestir a máscara foi negado: "${v.motivo}".`); } const quarto = sim.mundo.comodo(25.5, 33.5, 0); for (let h = 0; h < horas; h++) { const a = sim.ambiente.comodo(quarto); a.mofo = 1; a.ventilado = 0; avancarSo(sim, ['ambiente', 'saude', 'infeccao'], 60); } sim.ambiente.comodo(quarto).mofo = 0; sim.jogador.por(80.5, 90.5, 0); for (let h = 0; h < 24 * 6 && !pegou(sim); h += 6) avancarSo(sim, ['ambiente', 'saude', 'infeccao'], 360); if (pegou(sim)) n++; crono.confere('o quarto mofado'); } return n; };
  const dias = await conta(96, false), hora = await conta(1, false), mascara = await conta(96, true); const texto = `De ${N} pessoas adoeceram: 4 dias no mofo ${dias}, uma hora ${hora}, 4 dias de máscara PFF2 ${mascara}.`; assert.ok(dias >= 4, `A exposição é acumulativa. ${texto}`); assert.ok(hora < dias / 2, texto); assert.ok(mascara < dias * 0.7, `A máscara reduz. ${texto}`);
});
