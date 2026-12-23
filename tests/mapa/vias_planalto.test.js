// Vias do planalto: cada via é contínua de ponta a ponta, sem degrau, sem água e sem prédio na pista.
import test from 'node:test'; import assert from 'node:assert/strict'; import { andarVias } from './ajuda.js';
test('vias do planalto inteiras, metro a metro', () => { const f = andarVias((l) => Math.max(...l.xs) < 2300 && l.id !== 'rodovia'); assert.deepEqual(f.slice(0, 12), [], `${f.length} falhas`); });
