// Fase 5, seções 3.6 e 18.2: a mesma semente faz o mesmo morro, e as regras da favela valem em qualquer semente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ctx } from '../apoio.js';
import { montarMorro, lajes, saidas, ehPorta } from './fase5_morro_ajuda.js';
import { gerarSetor } from '../../jogo/world/geracao/indice.js';
import { DX, DZ, TAM } from '../../jogo/world/tabelas.js';
import { relogio } from './fase4_5_ajuda.js';

const marca = (s) => { const h = createHash('sha1'); const ver = (v) => { if (ArrayBuffer.isView(v)) h.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength)); else if (v instanceof Map) for (const [k, x] of v) { h.update(String(k)); ver(x); } else if (v && typeof v === 'object') for (const k of Object.keys(v)) { h.update(k); ver(v[k]); } else h.update(String(v)); }; ver(s); return h.digest('hex'); };
const SETORES = [[33, 7], [34, 7], [34, 8], [35, 8]], crono = relogio(46);
test('a mesma semente gera o mesmo setor, em qualquer ordem', () => { const um = SETORES.map(([x, z]) => marca(gerarSetor(ctx('igual'), x, z))); const c = ctx('igual'), dois = [...SETORES].reverse().map(([x, z]) => marca(gerarSetor(c, x, z))).reverse(); assert.deepEqual(dois, um, 'O setor mudou só por ter sido pedido em outra ordem.'); });
test('semente diferente gera morro diferente', () => { const n = SETORES.filter(([x, z]) => marca(gerarSetor(ctx('uma'), x, z)) !== marca(gerarSetor(ctx('outra'), x, z))).length; assert.equal(n, SETORES.length, `${SETORES.length - n} de ${SETORES.length} setores saíram idênticos com sementes diferentes.`); });
for (const semente of ['aceite-a', 'aceite-b']) test(`semente "${semente}": portas alcançáveis, 2 saídas por setor e laje com 5 casas`, async () => {
  const g = await montarMorro(semente); crono.confere(`o morro da semente ${semente}`); assert.ok(g.predios.length >= 25, `O morro tem ${g.predios.length} construções.`); const erros = []; const portas = [...g.m.objetos.values()].filter((o) => ehPorta(o) && g.predios.some((p) => o.x >= p.x0 && o.x < p.x1 && o.z >= p.z0 && o.z < p.z1)); const presas = portas.filter((o) => !g.alcanca(o.x, o.z, o.k) && !g.alcanca(o.x + DX[o.lado], o.z + DZ[o.lado], g.m.camadaPerto(o.x + DX[o.lado], o.z + DZ[o.lado], g.m.altura(o.x, o.z, o.k)))); if (!portas.length) erros.push('nenhuma porta'); if (presas.length) erros.push(`${presas.length} de ${portas.length} portas não se alcançam a pé (${presas.slice(0, 5).map((o) => `${o.tipo} em ${o.x}, ${o.z}, andar ${o.k}`).join('; ')})`);
  for (const [sx, sz] of g.setores) { const n = g.predios.filter((p) => p.cx >= sx * TAM && p.cx < (sx + 1) * TAM && p.cz >= sz * TAM && p.cz < (sz + 1) * TAM).length; if (n >= 4 && saidas(g, sx, sz).length < 2) erros.push(`setor ${sx}, ${sz} com ${n} construções e menos de 2 saídas`); } const maior = lajes(g).grupos[0]?.length ?? 0; if (maior < 5) erros.push(`a maior sequência de lajes ligadas tem ${maior} casas`); assert.deepEqual(erros, [], erros.join('\n')); crono.confere(`as lajes da semente ${semente}`);
});
