// Rodovia e estradas da serra: cada via é contínua de ponta a ponta, sem degrau, sem água e sem prédio na pista.
import test from 'node:test'; import assert from 'node:assert/strict'; import { andarVias } from './ajuda.js';
test('rodovia e estradas da serra inteiras, metro a metro', () => { const f = andarVias((l) => ['rodovia', 'estrada_velha', 'sitios_norte', 'sitios_norte_volta', 'sitios_sul'].includes(l.id)); assert.deepEqual(f.slice(0, 12), [], `${f.length} falhas`); });
