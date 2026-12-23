// O arranjo das telas segue a largura contada em letras: aumentar o texto numa tela larga precisa trocar o arranjo, como se a janela fosse estreita.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { medir } from '../../jogo/ui/ajustes.js';
function numa(l, h, letra) { globalThis.innerWidth = l; globalThis.innerHeight = h; globalThis.getComputedStyle = () => ({ fontSize: `${letra}px` }); const raiz = { dataset: {} }; medir(raiz); return [raiz.dataset.larg, raiz.dataset.alt]; }
test('tela cheia comum é larga', () => assert.deepEqual(numa(1920, 1080, 16), ['g', 'normal']));
test('texto grande na mesma tela vira arranjo menor', () => { assert.notEqual(numa(1600, 900, 25.6)[0], 'g'); assert.equal(numa(1600, 900, 25.6)[1], 'baixa'); });
test('janela estreita vira pequena', () => assert.equal(numa(700, 900, 16)[0], 'p'));
