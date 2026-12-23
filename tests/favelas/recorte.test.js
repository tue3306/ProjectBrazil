// O recorte principal do Morro da Alvorada: 256 × 256 m em volta do Largo, com construção de nome, função e história.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dados, ctx, erguer } from './base.js';
import { problemasDoSetor, rotasDeLaje } from '../../jogo/world/geracao/validar.js';
import { MARCOS } from '../../jogo/world/geracao/regioes/morro_da_alvorada.js';
const RECORTE = [[33, 9], [34, 9], [33, 10], [34, 10]]; const textos = JSON.parse(fs.readFileSync(new URL('../../jogo/locale/pt_BR/mundo.json', import.meta.url), 'utf8')); const c = ctx('recorte');
const setores = []; for (const [sx, sz] of RECORTE) setores.push(await erguer('morro_da_alvorada', sx, sz, 'recorte', c));
test('o recorte tem de 25 a 40 ou mais construções com nome, e todas ficaram de pé', () => {
  const nomes = new Set(); for (const { s } of setores) for (const p of s.pontos) if (p.tipo === 'descoberta') nomes.add(p.nome); const daqui = MARCOS.filter((m) => RECORTE.some(([sx, sz]) => Math.floor((m.plato?.[0] ?? m.x) / 128) === sx && Math.floor((m.plato?.[1] ?? m.z) / 128) === sz));
  assert.ok(daqui.length >= 25, `só ${daqui.length} construções no desenho`); const faltam = daqui.filter((m) => !nomes.has(m.nome)).map((m) => m.nome); assert.deepEqual(faltam, [], 'construção que não coube');
});
test('cada construção com nome tem tipo próprio, história e placa escritas', () => {
  assert.equal(new Set(MARCOS.map((m) => m.nome)).size, MARCOS.length, 'nome repetido'); assert.equal(new Set(MARCOS.map((m) => m.historia)).size, MARCOS.length, 'história repetida');
  for (const m of MARCOS) { assert.ok(textos[m.historia]?.length > 30, `sem história: ${m.nome}`); assert.ok(textos[m.historia + '_placa'], `sem placa: ${m.nome}`); }
});
test('os quatro setores passam no validador e a rede de lajes liga pelo menos cinco casas', () => { for (const { s, minha } of setores) { assert.deepEqual(problemasDoSetor(s, dados, { minha }), []); assert.ok(rotasDeLaje(s, dados)[0].casas.size >= 5); } });
test('é morro de verdade: mais de 40 m de desnível, em patamares, com casa de um a quatro andares', () => {
  let min = 1e9, max = -1e9; const andares = new Set(); for (const { s } of setores) { for (const h of s.camadas[0].altura) { if (h < min) min = h; if (h > max) max = h; } for (const p of s.predios) andares.add(p.pisos); } assert.ok(max - min > 40, `desnível de ${(max - min).toFixed(0)} m`); for (const n of [1, 2, 3]) assert.ok(andares.has(n), `nenhuma casa de ${n} andares`);
});
test('o morro tem caixa d’água, varal, antena, vergalhão, gato de luz, grafite, horta e bilhete', () => { const conta = {}; for (const { s } of setores) { for (const o of s.objetos) conta[o.tipo] = (conta[o.tipo] || 0) + 1; for (const p of s.pontos) if (p.tipo === 'fio' && p.gato) conta.gato = (conta.gato || 0) + 1; for (const o of s.objetos) if (/grafite/.test(o.textoId || '')) conta.grafite = (conta.grafite || 0) + 1; } for (const [t, n] of [['caixa_dagua', 60], ['varal', 30], ['antena', 40], ['vergalhoes', 40], ['gato', 20], ['grafite', 12], ['bilhete', 20], ['cartaz', 60], ['horta_canteiro', 10], ['corpo', 40], ['poca_sangue', 100]]) assert.ok((conta[t] || 0) >= n, `${t}: ${conta[t] || 0}, esperado ${n}`); });
test('mesma semente, mesmo morro; outra semente, outra gente', async () => { const a = await erguer('morro_da_alvorada', 33, 9, 'recorte', c), b = await erguer('morro_da_alvorada', 33, 9, 'outra', ctx('outra')); const s0 = setores[0].s; assert.deepEqual(a.s.objetos, s0.objetos); assert.deepEqual([...a.s.camadas[0].altura], [...s0.camadas[0].altura]); assert.notDeepEqual(b.s.objetos.length, s0.objetos.length); });
