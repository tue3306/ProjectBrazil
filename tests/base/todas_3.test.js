// Toda construção do catálogo sai do papel no lugar certo, leva tempo, é negada de mãos vazias e muda o mundo. Parte 3 de 3.
import test from 'node:test'; import assert from 'node:assert/strict'; import { dados } from './ajuda.js'; import { provarFatia } from './todas_ajuda.js';
test('cada construção do catálogo pode ser feita de verdade (3 de 3)', async () => { const n = await provarFatia(2, 3); assert.ok(n >= 30); });
