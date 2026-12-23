import test from 'node:test';
import assert from 'node:assert/strict';
import { noPatio, leve, bancada, rodarMinutos, sozinho, nu, recarregar, comigo, tratar, semFalhas, MEUS } from './apoio_saude.js';
const cena = async (semente) => {
  const s = nu(await noPatio({ semente })), j = s.jogador; sozinho(s); s.saude.ferir(j, { parte: 'perna_e', tipo: 'corte', gravidade: 0.6, sujo: 0.5, origem: 'prego' }); s.saude.ferir(j, { parte: 'mao_d', tipo: 'fratura', gravidade: 0.4, origem: 'queda' }); s.saude.ferir(j, { parte: 'torax', tipo: 'mordida', gravidade: 0.3, origem: { tipo: 'recente', serenado: true, id: 'x', atividade: 1 } });
  tratar(s, j.saude.f[0], 'curativo', comigo(s, 'bandagem')); s.saude.adoecer('gripe', 0.8); s.saude.adoecer('dengue', 0.9); s.mente.abalar({ estresse: 0.4, tristeza: 0.3, culpa: 0.3, trauma: 0.3 }); s.mente.marcar('matei', { nome: 'Zé', x: j.x + 20, z: j.z }); const p = s.npcs.criar({ x: j.x + 12, z: j.z, k: 0 }); assert.ok(s.npcs.lista.includes(p), 'gente de verdade na cena'); s.saude.ferir(p, { parte: 'braco_e', tipo: 'corte', gravidade: 0.4, origem: 'arame' }); s.infeccao.pegar(p, 'mordida'); s.infeccao.pegar(j, 'mordida'); leve(s, 180); return s;
};
const meu = (s) => JSON.stringify({ j: [s.jogador.saude, s.jogador.infeccao, s.jogador.mente, s.jogador.vivo], s: s.saude.salvar(), i: s.infeccao.salvar(), m: s.mente.salvar(), n: s.npcs.lista.map((n) => [n.id, n.saude, n.infeccao, n.mente, n.vivo]) });

test('salvar e abrir devolve o mesmo corpo, a mesma febre e a mesma cabeça', async () => {
  const s = await cena('guarda'); const antes = meu(s); const r = await recarregar(s); assert.equal(meu(r), antes); assert.equal(meu(s), antes, 'salvar não mexe em nada'); assert.deepEqual(r.saude.fatores(), s.saude.fatores()); assert.deepEqual(r.mente.fatores(), s.mente.fatores()); assert.equal(r.saude.quadro().resumo, s.saude.quadro().resumo);
});
test('o futuro também é o mesmo: as mesmas 20 horas nas duas partidas', async () => {
  const s = await cena('futuro'), r = await recarregar(s); for (const x of [s, r]) bancada(x); /* o mesmo tempo firme nas duas: o clima não anda no relógio leve */ leve(s, 1200); leve(r, 1200); assert.equal(meu(r), meu(s));
});
test('quem morreu infectado antes de salvar ainda levanta depois de abrir', async () => {
  const s = await cena('cova'), p = s.npcs.lista[0]; p.infeccao.estagio = 'delirio'; s.saude.matar(p, 'teste'); assert.ok(s.infeccao.vaiLevantar(p.id)); const r = await recarregar(s); assert.ok(r.infeccao.vaiLevantar(p.id)); const n = r.serenados.lista.length; for (let i = 0; i < 2000 && r.serenados.lista.length === n; i++) { r.tempo.minutos++; r.infeccao.minuto(r.tempo.minutos); } assert.ok(r.serenados.lista.length > n);
});
test('jogo inteiro rodando depois de abrir, sem falha nos meus sistemas e dentro do orçamento de tempo', async () => {
  const s = await cena('vivo'), r = await recarregar(s); let gasto = 0; for (const id of MEUS) for (const f of ['passo', 'minuto']) { const o = r[id][f]?.bind(r[id]); if (!o) continue; r[id][f] = (x) => { const t0 = process.hrtime.bigint(); o(x); gasto += Number(process.hrtime.bigint() - t0); }; } const n0 = r.tempo.minutos; rodarMinutos(r, 90); semFalhas(r, ...MEUS); const porMin = gasto / 1e6 / (r.tempo.minutos - n0); assert.ok(porMin < 6, `${porMin.toFixed(2)} ms por minuto de jogo (2,5 s reais)`);
});
