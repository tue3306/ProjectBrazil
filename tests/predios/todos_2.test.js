// Um terço dos tipos: 4 frentes, tamanho mínimo e máximo. A varredura longa (50 sementes) é tests/predios/varredura.js.
import test from 'node:test'; import assert from 'node:assert/strict'; import { TIPOS, varrer } from './ajuda_regras.js';
const N = Number(process.env.PREDIOS_SEMENTES) || 1;
for (const tipo of TIPOS.filter((_, i) => i % 3 === 1)) test(`${tipo}: tudo alcançável, com luz, dentro do lote e sem móvel sobre móvel`, () => { const { casos, erros } = varrer(tipo, { ate: N }); assert.equal(casos, N * 8); assert.deepEqual(erros, []); });
