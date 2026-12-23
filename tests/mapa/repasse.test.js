// O terreno que um operário faz e manda aos outros (world/operario.js) dá o mesmo mapa que cada um faria sozinho.
import test from 'node:test'; import assert from 'node:assert/strict'; import { dados, mapas } from '../apoio.js'; import { gerarSetor } from '../../jogo/world/geracao/indice.js'; import { preparoDoMapa, guardarPreparo } from '../../jogo/world/geracao/terreno.js'; import { quantos } from '../../jogo/world/geradores.js'; import { MAPA } from '../../jogo/world/tabelas.js';
test('setor feito com o terreno repassado é igual ao feito do zero', () => {
  const outro = { altura: mapas.altura.slice(), regioes: mapas.regioes.slice() }; guardarPreparo(outro, MAPA, structuredClone(preparoDoMapa(mapas, MAPA)));
  for (const [sx, sz] of [[3, 26], [4, 27]]) assert.deepStrictEqual(gerarSetor({ semente: 'repasse', dados, mapas: outro }, sx, sz), gerarSetor({ semente: 'repasse', dados, mapas }, sx, sz), `setor ${sx},${sz}`);
});
test('operários: um em máquina pequena, de dois a quatro nas outras', () => { assert.deepEqual([1, 2, 4, 8, 12, 16, 32].map(quantos), [1, 1, 2, 2, 3, 4, 4]); });
