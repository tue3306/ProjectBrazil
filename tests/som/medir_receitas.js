// Medição de todas as receitas, dividida em quatro partes para cada comando terminar rápido mesmo com a máquina cheia.
import test from 'node:test'; import assert from 'node:assert/strict';
import { RECEITAS, INSTRUMENTOS, gravar } from '../../jogo/audio/sintese/indice.js'; import { medir, espectro } from '../../jogo/audio/sintese/base.js';
const NOTA = { baixo_arco: 36, bandolim: 69, violao: 45 }; export const todas = [...Object.entries(RECEITAS), ...Object.entries(INSTRUMENTOS).map(([i, r]) => [`nota:${i}:${NOTA[i] ?? 57}`, r])];
/** Retrato do som em 24 faixas, para comparar variações */
function retrato(b, sr) { const N = 1024, F = 24, q = new Float32Array(F * 6), hz = sr / 2 / (N / 2); for (let j = 0; j < 6; j++) { const e = espectro(b, Math.floor((j / 6) * Math.max(1, b.length - N)), N); for (let i = 1; i < e.length; i++) { const f = Math.min(F - 1, Math.max(0, Math.floor((Math.log2((i * hz) / 60) / 8) * F))); q[j * F + f] += e[i] * e[i]; } } let s = 0; for (const v of q) s += v; for (let i = 0; i < q.length; i++) q[i] = Math.sqrt(q[i] / (s || 1)); return q; }
const semelhanca = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
export function conferir(parte) {
  const lista = todas.filter((_, i) => i % 4 === parte), medidas = new Map(), pontas = [];
  test('toda receita grava limpo: sem NaN, pico abaixo de 1, com som, sem corrente contínua', () => {
  const ruins = []; let n = 0; for (const [id, r] of lista) { const l = []; for (let v = 0; v < r.n; v++) { const g = gravar(id, v); n++; if (!v) pontas.push([id, r, g]); for (const c of g.canais) { const m = medir(c, g.sr); if (m.ruim || !(m.pico < 1) || m.pico < 0.02 || m.rms < 0.003 || Math.abs(m.desvio) > 0.02 || m.seg < 0.03 || m.seg > 30) ruins.push(`${id}#${v} ruim ${m.ruim} pico ${m.pico.toFixed(3)} rms ${m.rms.toFixed(4)} desvio ${m.desvio.toFixed(4)} ${m.seg.toFixed(2)}s`); } const m = medir(g.canais[0], g.sr); l.push({ ...m, q: retrato(g.canais[0], g.sr) }); } medidas.set(id, l); } console.log(`${lista.length} receitas, ${n} gravações`); assert.deepEqual(ruins, []);
});
  test('duas variações do mesmo som nunca são iguais', () => { const ruins = []; for (const [id, l] of medidas) for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) if (semelhanca(l[a].q, l[b].q) > 0.9995 && Math.abs(l[a].seg - l[b].seg) < 0.001) ruins.push(`${id} ${a}/${b}`); assert.deepEqual(ruins, []); });
  test('som solto começa e acaba em silêncio; laço emenda sem estalo', () => {
  const ruins = []; for (const [id, r, g] of pontas) { for (const b of g.canais) { const N = b.length; if (r.laco) { let passo = 0; for (let i = 1; i < N; i += 1) passo = Math.max(passo, Math.abs(b[i] - b[i - 1])); if (Math.abs(b[0] - b[N - 1]) > passo * 1.05 + 1e-3) ruins.push(`${id} emenda ${Math.abs(b[0] - b[N - 1]).toFixed(3)} maior salto ${passo.toFixed(3)}`); } else if (Math.abs(b[N - 1]) > 0.012 || Math.abs(b[0]) > 0.35) ruins.push(`${id} ponta ${b[0].toFixed(3)} ${b[N - 1].toFixed(3)}`); } } assert.deepEqual(ruins, []);
});
}
