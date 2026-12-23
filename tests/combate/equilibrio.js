// Regras de equilíbrio (contrato da seção 8): um serenado ativo já é risco de verdade; três são emergência. Vale para quem sabe e para quem não sabe bater.
import test from 'node:test'; import assert from 'node:assert/strict';
import { serie } from './piloto.js';
const ARMAS = [null, 'cabo_vassoura', 'facao', 'taco'], LUTAS = 20; const pct = (v) => `${Math.round(v * 100)}%`.padStart(5);
/** Limites em fração das lutas, somando as quatro armas: { venceu, morreu, mordido } → [mínimo, máximo]. maos: só de mão vazia. */
const LIMITES = {
  novato1: { venceu: [0.8, 0.99], morreu: [0.01, 0.2], mordido: [0.1, 0.45], porque: 'um só já morde quem não sabe lutar' },
  experiente1: { venceu: [0.96, 1], morreu: [0, 0.03], mordido: [0, 0.12], porque: 'quem sabe lutar resolve um, sem luxo' },
  novato3: { venceu: [0, 0.2], morreu: [0.75, 1], mordido: [0.8, 1], porque: 'três contra um novato parado é morte' },
  experiente3: { venceu: [0.45, 0.88], morreu: [0.1, 0.55], mordido: [0.3, 0.75], porque: 'três ainda são emergência para quem sabe' },
};
export function tabela({ quem, quantos }) {
  test(`${quantos} contra ${quem}: ${LIMITES[quem + quantos].porque}`, async () => {
    const soma = { vitorias: 0, mortes: 0, mordido: 0 }; let falhas = 0; const linhas = []; const por = {};
    for (const arma of ARMAS) { const r = await serie(LUTAS, { quem, arma, quantos, semente: 'equilibrio' }); por[arma ?? 'maos'] = r; falhas += r.falhas; for (const k in soma) soma[k] += r[k] / ARMAS.length; linhas.push(`${(arma ?? 'mão limpa').padEnd(14)} venceu ${pct(r.vitorias)}  morreu ${pct(r.mortes)}  mordido ${pct(r.mordido)}  agarrado ${pct(r.agarrado)}  arranhões ${r.arranhoes.toFixed(1)}  ${r.tempo.toFixed(1).padStart(5)} s  ${r.golpes.toFixed(1)} golpes`); }
    console.log(`\n${quem} contra ${quantos} (${LUTAS} lutas por linha)\n${linhas.join('\n')}\n${'média'.padEnd(14)} venceu ${pct(soma.vitorias)}  morreu ${pct(soma.mortes)}  mordido ${pct(soma.mordido)}`);
    const L = LIMITES[quem + quantos]; for (const [k, v] of [['venceu', soma.vitorias], ['morreu', soma.mortes], ['mordido', soma.mordido]]) assert.ok(v >= L[k][0] - 1e-9 && v <= L[k][1] + 1e-9, `${k} ${pct(v)} fora de ${pct(L[k][0])} a ${pct(L[k][1])}`); assert.equal(falhas, 0);
    if (quantos === 3 && quem === 'experiente') assert.ok(por.taco.vitorias > por.maos.vitorias, 'arma tem de fazer diferença contra três');
  });
  if (quem === 'novato') test(`correr de ${quantos} funciona melhor que ficar`, async () => { const r = await serie(10, { quem, arma: null, quantos, foge: true, semente: 'fuga' }); console.log(`fugindo de ${quantos}: escapou ${pct(r.escapou)}  mordido ${pct(r.mordido)}`); assert.ok(r.escapou >= 0.8 && r.mortes <= 0.1); });
}
