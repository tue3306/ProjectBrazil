// Todo tipo de prédio do mapa serve de base: declarar, trancar, pregar, guardar, dormir, receber gente; cinco dias fora e está tudo lá. Parte 2 de 8.
import test from 'node:test'; import assert from 'node:assert/strict'; import { morarFatia } from './lares_ajuda.js';
test('qualquer tipo de prédio vira base e continua sendo cinco dias depois (2 de 8)', async () => { assert.ok((await morarFatia(1, 8, 5)) >= 6); });
