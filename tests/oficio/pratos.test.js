// Todo prato e todo preparo sai de verdade: ingrediente no chão, fogo aceso, comida no prato e no estômago.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { cena, varrer, da, faz, nega, conta, perto, fogaoAceso, movel, por, ingredientesDe, ferramentasDe, esperar, AGUA, R, dados, rodarMinutos, semErro } from './cena.js';
const ONZE = ['arroz_feijao', 'cuscuz', 'tapioca', 'farofa', 'moqueca', 'galinhada', 'feijoada', 'canjica', 'pao_queijo', 'caldo_mandioca', 'cafe_coado'];
const VASILHA = { panela: ['panela'], grelha: [] };
async function preparar(sim, id, op) {
  const r = R[id]; varrer(sim); sim.jogador.caderno.receitas = [...new Set([...sim.jogador.caderno.receitas, id])]; const f = r.vasilha === 'grelha' && !r.calor.includes('gas') ? brasa(sim) : fogaoAceso(sim); f.panelas = []; da(sim, [...ingredientesDe(id, op), ...ferramentasDe(r), ...(VASILHA[r.vasilha] || []), AGUA]); return f;
}
function brasa(sim) { let c = movel(sim, 'churrasqueira'); if (!c || Math.hypot(c.x - 18, c.z - 35) > 2) c = por(sim, 'churrasqueira', 18, 36); sim.mundo.mudar(c, { queima: 300, aceso: true }); return c; }

test('os onze pratos pedidos saem, têm nome, sustentam e podem ser comidos', async () => {
  const sim = await cena(); for (const id of ONZE) {
    const f = await preparar(sim, id); faz(sim, 'Cozinhar', { receita: id, obj: f }); const p = esperar(sim, f); assert.equal(p?.estado, 'pronto', `${id} não chegou ao ponto: ${p?.estado}`); faz(sim, 'ServirPrato', { obj: f, boca: p.id, porcoes: 'tudo' }); const [prato] = perto(sim, R[id].resultado); assert.ok(prato, `${id} não saiu`); assert.equal(f.panelas.length, 0, 'a panela saiu do fogão'); assert.ok(sim.itens.nome(prato) && !sim.itens.nome(prato).includes('.'), 'nome em português');
    if (id === 'cafe_coado') assert.ok((prato.cafeina ?? dados.itens.cafe_coado.cafeina) > 0, 'café sem cafeína'); else { assert.ok(prato.kcal > 60, `${id} tem ${prato.kcal} kcal`); assert.ok(prato.nutricao.p + prato.nutricao.c + prato.nutricao.g > 5, `${id} sem nutrição`); }
    const antes = conta(sim, prato.tipo); const c = sim.comandos.motivo('ComerItem', { item: prato }) ? 'BeberItem' : 'ComerItem'; const fome = sim.jogador; void fome; faz(sim, c, { item: prato }); assert.ok(conta(sim, prato.tipo) < antes || !perto(sim, prato.tipo).includes(prato) || (prato.qtd ?? 1) < antes, `${id} não foi comido`);
  } semErro(sim);
});
test('todas as receitas de fogo e de mesa chegam ao fim com a primeira opção de cada papel', async () => {
  let sim = await cena(), n = 0; const ruins = []; for (const [id, r] of Object.entries(R)) {
    if (r.tipo !== 'cozinha' && r.tipo !== 'preparo') continue; if (++n % 5 === 0) { semErro(sim); sim = await cena(); } const f = await preparar(sim, id); const m = sim.comandos.motivo('Cozinhar', r.tipo === 'cozinha' ? { receita: id, obj: f } : { receita: id }); if (m) { ruins.push(`${id}: ${m}`); continue; } faz(sim, 'Cozinhar', r.tipo === 'cozinha' ? { receita: id, obj: f } : { receita: id });
    if (r.tipo === 'cozinha') { const p = esperar(sim, f); if (p?.estado !== 'pronto') { ruins.push(`${id}: ficou ${p?.estado} (feito ${p?.feito?.toFixed(2)}, queimou ${p?.queimou?.toFixed(2)}, água ${p?.agua?.toFixed(2)})`); continue; } if (p.pressao) { faz(sim, 'TirarDoFogo', { obj: f, boca: p.id }); rodarMinutos(sim, 14); } faz(sim, 'ServirPrato', { obj: f, boca: p.id, porcoes: 'tudo' }); } if (!perto(sim, r.resultado).length) ruins.push(`${id}: não entregou ${r.resultado}`);
  } assert.deepEqual(ruins, []); semErro(sim);
});
test('função de ingrediente: duas proteínas, duas gorduras e dois temperos servem, e o prato muda', async () => {
  const sim = await cena(); const fazer = async (prot, gord, temp) => { varrer(sim); const f = fogaoAceso(sim); f.panelas = []; da(sim, [['arroz_1kg'], prot, gord, temp, 'panela', AGUA]); sim.jogador.caderno.receitas.push('arroz_carreteiro'); const id = prot[0] === 'charque' ? 'arroz_carreteiro' : 'galinhada'; faz(sim, 'Cozinhar', { receita: id, obj: f }); const p = esperar(sim, f); faz(sim, 'ServirPrato', { obj: f, boca: p.id, porcoes: 'tudo' }); return perto(sim, R[id].resultado)[0]; };
  const a = await fazer(['frango_cru', 2], 'oleo', ['alho', 2]), b = await fazer(['carne_caca', 2], 'banha', ['cebola', 2]); assert.equal(a.tipo, b.tipo); assert.ok(a.leva.includes('frango_cru') && a.leva.includes('oleo') && a.leva.includes('alho')); assert.ok(b.leva.includes('carne_caca') && b.leva.includes('banha') && b.leva.includes('cebola')); assert.notDeepEqual(a.nutricao, b.nutricao); assert.notEqual(a.kcal, b.kcal);
});
test('tempero, gordura e mistura melhoram o prato; sem eles sai, só que sem graça', async () => {
  const sim = await cena(); const um = async (op) => { const f = await preparar(sim, 'farofa', op); faz(sim, 'Cozinhar', { receita: 'farofa', obj: f }); const p = esperar(sim, f); faz(sim, 'ServirPrato', { obj: f, boca: p.id, porcoes: 'tudo' }); return perto(sim, 'farofa')[0]; }; const cheia = await um({ opcionais: true }), pobre = await um({ opcionais: false }); assert.ok(cheia.prazer > pobre.prazer + 0.8, `${cheia.prazer} contra ${pobre.prazer}`); assert.ok(cheia.kcal > pobre.kcal);
});
test('falta de ingrediente, de fogo e de panela negam com motivo, e nada é gasto', async () => {
  const sim = await cena(); varrer(sim); const f = fogaoAceso(sim); da(sim, [['arroz_1kg']]); assert.match(nega(sim, 'Cozinhar', { receita: 'arroz_feijao', obj: f }), /feijão/i); da(sim, [['feijao_cru_1kg'], AGUA]); assert.match(nega(sim, 'Cozinhar', { receita: 'arroz_feijao', obj: f }), /panela/i); da(sim, ['panela']); sim.fogo.chamas.apagar(f); assert.match(nega(sim, 'Cozinhar', { receita: 'arroz_feijao', obj: f }), /fogo/i); assert.equal(conta(sim, 'arroz_1kg'), 1); assert.equal(conta(sim, 'feijao_cru_1kg'), 1);
});
test('meia receita gasta metade e rende metade', async () => {
  const sim = await cena(); const f = await preparar(sim, 'arroz_feijao'); const a0 = conta(sim, 'arroz_1kg'); faz(sim, 'Cozinhar', { receita: 'arroz_feijao', obj: f, porcoes: 2 }); assert.ok(Math.abs(a0 - conta(sim, 'arroz_1kg') - 0.2) < 0.011, `gastou ${a0 - conta(sim, 'arroz_1kg')}`); assert.equal(f.panelas[0].total, 2);
});
test('os ingredientes escolhidos pela pessoa são os usados', async () => {
  const sim = await cena(); varrer(sim); const f = fogaoAceso(sim); f.panelas = []; const [, frango, caca] = da(sim, [['arroz_1kg'], ['frango_cru', 2], ['carne_caca', 2], 'panela', AGUA]); sim.jogador.caderno.receitas.push('galinhada'); void frango; faz(sim, 'Cozinhar', { receita: 'galinhada', obj: f, ingredientes: [caca] }); assert.ok(f.panelas[0].de.some((d) => d.tipo === 'carne_caca')); assert.ok(!f.panelas[0].de.some((d) => d.tipo === 'frango_cru')); assert.equal(conta(sim, 'frango_cru'), 2);
});
test('ninguém ganha comida do nada: o prato nunca tem mais energia do que o que entrou', async () => {
  let sim, n = 0; const ruins = []; for (const [id, r] of Object.entries(R)) { if (r.tipo !== 'cozinha' || r.comida === false || r.kcal) continue; if (n++ % 6 === 0) { sim = await cena(); const nivel = sim.habilidades.nivel.bind(sim.habilidades); sim.habilidades.nivel = (h) => (h === 'cozinha' ? 10 : nivel(h)); } const f = await preparar(sim, id); const soma = () => sim.itens.porPerto((i) => dados.itens[i.tipo].kcal).reduce((s, c) => s + (c.item.kcal ?? dados.itens[c.item.tipo].kcal) * (c.item.qtd ?? 1), 0); const antes = soma(); if (sim.comandos.motivo('Cozinhar', { receita: id, obj: f })) continue; faz(sim, 'Cozinhar', { receita: id, obj: f }); const gasto = antes - soma(); const p = f.panelas[0]; if (p.kcal > gasto * 1.02 + 1) ruins.push(`${id}: ${p.kcal} kcal de ${Math.round(gasto)}`); } assert.deepEqual(ruins, []);
});
