// Vias do litoral: cada via é contínua de ponta a ponta, sem degrau, sem água e sem prédio na pista.
import test from 'node:test'; import assert from 'node:assert/strict'; import { andarVias } from './ajuda.js';
test('vias do litoral inteiras, metro a metro', () => { const f = andarVias((l) => ['trilho', 'baixada', 'suburbana', 'orla'].includes(l.id)); assert.deepEqual(f.slice(0, 12), [], `${f.length} falhas`); });
