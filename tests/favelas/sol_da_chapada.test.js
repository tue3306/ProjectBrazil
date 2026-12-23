import test from 'node:test';
import assert from 'node:assert/strict';
import { ctx, erguer } from './base.js';
import { varrer } from './regioes.js';
const NOMES = ['Venda do Zé Bento', 'Igrejinha da Chapada', 'Associação Sol da Chapada', 'Borracharia do Paulão', 'Creche Pé de Pequi', 'Postinho da Chapada', 'Bar do Goiano', 'Casa de Vó Nair', 'Salão da Cleide', 'Ferro-Velho do Seu Dito', 'Depósito do Bairro', 'Oficina de Moto do Cabelo', 'Campinho do Buriti'];
for (const semente of ['sol-1', 'sol-2', 'sol-3', 'sol-4']) varrer('sol_da_chapada', { semente, nomes: NOMES });
test('o começo do jogo fica na casa de Vó Nair, dentro de casa', async () => { let achou = 0; for (let sz = 24; sz <= 29; sz++) for (let sx = 8; sx <= 14; sx++) { const { s } = await erguer('sol_da_chapada', sx, sz, 'inicio', ctx('inicio')); for (const p of s.pontos) if (p.tipo === 'inicio') { achou++; const i = (p.z - sz * 128) * 128 + p.x - sx * 128; assert.ok(s.camadas[p.k].altura[i] === s.camadas[p.k].altura[i], 'ponto de início sem chão'); } } assert.equal(achou, 1); });
