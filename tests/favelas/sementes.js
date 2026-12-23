// Cem sementes no Morro da Alvorada, repartidas em quatro arquivos para rodarem lado a lado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dados, ctx, erguer } from './base.js';
import { problemasDoSetor, rotasDeLaje, alcance, saidas } from '../../jogo/world/geracao/validar.js';
import { TAM } from '../../jogo/world/tabelas.js';
export const SETORES = [[33, 9], [34, 9], [33, 10], [34, 10], [31, 8], [32, 8], [35, 9], [33, 8], [34, 8], [32, 9]];
export const bordas = (s) => { const l = [], x0 = s.sx * TAM, z0 = s.sz * TAM; for (let a = 0; a < TAM; a++) l.push([x0 + a, z0, 0], [x0 + a, z0 + TAM - 1, 0], [x0, z0 + a, 0], [x0 + TAM - 1, z0 + a, 0]); return l.filter(([x, z]) => !s.camadas[0].comodo[(z - z0) * TAM + x - x0]); };
/** Roda as sementes de `de` até `ate` (exclusivo): cada uma num setor do morro, com todas as exigências do plano. */
export function rodar(de, ate) {
  for (let n = de; n < ate; n++) {
    const semente = `favela-${n}`, [sx, sz] = SETORES[n % SETORES.length];
    test(`morro ${sx},${sz} com a semente ${semente}`, async () => {
      const { s, minha, obra } = await erguer('morro_da_alvorada', sx, sz, semente, ctx(semente));
      assert.deepEqual(problemasDoSetor(s, dados, { minha }), [], 'o validador não acha problema');
      assert.ok(s.predios.length >= 25, `casas demais de menos: ${s.predios.length}`);
      const al = alcance(s, dados, bordas(s)), sai = saidas(s, al); assert.ok(sai.trechos >= 2, 'duas saídas do setor');
      const lajes = rotasDeLaje(s, dados)[0]; assert.ok((lajes?.casas.size || 0) >= 5, `rota de laje com ${lajes?.casas.size || 0} casas`);
      assert.deepEqual(obra.defeitos || [], [], 'nenhum defeito sobrou depois das tentativas');
    });
  }
}
