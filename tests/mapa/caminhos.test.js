// Dá para percorrer: a passagem sob o eixo, e acordar em casa nos sete começos.
import test from 'node:test'; import assert from 'node:assert/strict';
import { TAM, PAREDES, DX, DZ } from '../../jogo/world/tabelas.js'; import { acharCasa } from '../../jogo/world/inicio.js'; import { Sorteio } from '../../jogo/core/sementes.js'; import { mundoEm, inicios } from './ajuda.js';

/** Anda de célula em célula, portas abertas, até chegar em alguém que satisfaça fim(x, z, k). */
function anda(m, x, z, k, fim, max = 20000, cabe = () => true) { const fila = [[x, z, k]], visto = new Set([`${x},${z},${k}`]); for (let i = 0; i < fila.length && i < max; i++) { const [a, b, c] = fila[i]; if (fim(a, b, c)) return visto; const h = m.altura(a, b, c); for (let l = 0; l < 4; l++) { if (!PAREDES[m.parede(a, b, c, l)].anda) continue; const x1 = a + DX[l], z1 = b + DZ[l]; for (const n of [c, c - 1, c + 1]) { const g = m.altura(x1, z1, n), q = `${x1},${z1},${n}`; if (g !== g || Math.abs(g - h) > 0.8 || !cabe(x1, z1) || visto.has(q) || m.solido(x1, z1, n)) continue; visto.add(q); fila.push([x1, z1, n]); break; } } } return null; }

test('a passagem subterrânea atravessa o eixo por baixo, em todas as quadras', async () => {
  for (const sz of [8, 10, 20]) { const zc = sz * TAM + 60, m = await mundoEm(768, zc + 2); let desceu = false; const visto = anda(m, 768 - 22, zc + 1, 0, (x, z, k) => { if (k === -1) desceu = true; return k === 0 && x > 768 + 18 && z >= zc && z < zc + 4 && desceu; }, 3000, (x, z) => z >= zc && z < zc + 4 && x > 740 && x < 800); assert.ok(visto, `quadra ${sz}: não atravessa`); assert.ok([...visto].some((c) => c.endsWith(',-1')), 'não passou por baixo'); }
});

test('os sete começos acham uma casa com saída para a rua', { timeout: 58000 }, async () => {
  assert.equal(inicios.length, 7); for (const i of inicios) { const m = await mundoEm(i.x, i.z), c = acharCasa(m, i.x, i.z, new Sorteio(7)), q = `${i.id}: ${JSON.stringify(c)}`; const p = m.predio(c.x, c.z, c.k); assert.ok(p, `${q} não é dentro de casa`); assert.ok(!m.solido(Math.floor(c.x), Math.floor(c.z), c.k), `${q} dentro de um móvel`); assert.ok(Math.hypot(c.x - i.x, c.z - i.z) < 130, `${q} longe demais`); assert.ok(anda(m, Math.floor(c.x), Math.floor(c.z), c.k, (x, z) => x < p.x0 - 1 || z < p.z0 - 1 || x > p.x1 || z > p.z1), `${q} sem saída`); }
});
