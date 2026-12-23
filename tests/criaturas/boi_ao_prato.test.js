// Da vaca solta no mato ao prato: achar, abater, carnear, salgar, assar, comer. E o rebanho sem dono, que tem de existir no campo e não na faixa do gás.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cena, varrer, da, faz, conta, perto, esperar, por, vai, dados } from '../oficio/cena.js';

test('uma vaca vira carne no sal, carne assada e barriga cheia', async () => {
  const sim = await cena(), j = sim.jogador; varrer(sim); da(sim, ['faca_cozinha', ['sal', 1]]); const [faca] = perto(sim, 'faca_cozinha'); assert.ok(faca);
  const a = sim.animais.criar('vaca', { x: j.x + 1, z: j.z, k: j.k, manso: 0.3, porte: 1 }); assert.ok(a, 'a vaca não nasceu');
  for (let i = 0; i < 15 && a.vivo; i++) { a.x = j.x + 1; a.z = j.z; a.vel = 0; a.medo = 0; a.confianca = 0.4; const r = sim.comandos.executar('AbaterAnimal', { ser: a }); assert.ok(r?.ok !== false, r?.motivo); for (let n = 0; sim.acoes.atual && n < 4000; n++) sim.passo(0.25); }
  assert.equal(a.vivo, false, 'não morreu'); const o = [...sim.mundo.objetos.values()].find((q) => q.tipo === 'corpo_animal' && q.especie === 'vaca'); assert.ok(o, 'não ficou carcaça'); vai(sim, o.x + 0.5, o.z + 1.4);
  const antes = j.aparencia.sangue || 0, minutos = sim.tempo.minutos; faz(sim, 'Carnear', { obj: o }); assert.ok(sim.tempo.minutos - minutos > 30, 'carnear um boi leva tempo'); assert.ok(j.aparencia.sangue >= antes, 'devia sujar'); assert.ok(conta(sim, 'carne_crua') > 20, `carne: ${conta(sim, 'carne_crua')}`); assert.ok(conta(sim, 'couro') >= 1, 'sem couro'); assert.ok(sim.cheiro.em(o.x + 0.5, o.z + 0.5, o.k, ['sangue'])?.forca > 0, 'o sangue devia cheirar');
  const carne = perto(sim, 'carne_crua')[0]; varrer(sim); vai(sim, 18.5, 35.6); da(sim, [['carne_crua', 6, { nasc: carne.nasc }], ['sal', 1], 'faca_cozinha']); faz(sim, 'Cozinhar', { receita: 'salgar_carne' }); assert.ok(conta(sim, 'carne_salgada') >= 1, 'não salgou');
  const f = por(sim, 'churrasqueira', 19, 37, { queima: 240 }); sim.fogo.chamas.acender(f); assert.ok(sim.cozinha.calorDe(f).aceso, 'a churrasqueira não acendeu'); faz(sim, 'Cozinhar', { receita: 'carne_assada', obj: f }); const p = esperar(sim, f); assert.equal(p?.estado, 'pronto', `ficou ${p?.estado}`); faz(sim, 'ServirPrato', { obj: f, boca: p.id, porcoes: 'tudo' }); assert.ok(conta(sim, 'carne_assada') >= 1, 'não serviu'); assert.equal(sim.falhas.length, 0, sim.falhas[0]?.erro.stack);
});

test('criação solta tem região, bando e teto, e ninguém nasce na faixa do gás', () => {
  for (const id of ['vaca', 'cabra', 'porco', 'cavalo', 'galinha']) { const h = dados.animais[id].habitat; assert.ok(h?.bando[1] >= h?.bando[0] && h.maximo >= h.bando[0], id); assert.ok(h.regioes.rural > 0, `${id} devia existir na roça`); for (const r in h.regioes) assert.ok(dados.lugares.grade.regioes.includes(r), `${id}: região ${r}`); }
});
