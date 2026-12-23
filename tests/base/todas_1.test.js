// Toda construção do catálogo sai do papel no lugar certo, leva tempo, é negada de mãos vazias e muda o mundo. Parte 1 de 3.
import test from 'node:test'; import assert from 'node:assert/strict'; import { dados } from './ajuda.js'; import { provarFatia } from './todas_ajuda.js';
test('cada construção do catálogo pode ser feita de verdade (1 de 3)', async () => { const n = await provarFatia(0, 3); assert.ok(n >= 30); });
test('o catálogo tem pelo menos 90 construções, em 11 grupos', () => { const l = Object.values(dados.construcoes); assert.ok(l.length >= 90, String(l.length)); assert.equal(new Set(l.map((c) => c.grupo)).size, 11); });
