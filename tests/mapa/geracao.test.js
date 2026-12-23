// O mapa inteiro: mesma semente dá o mesmo setor, nada fica sem chão, nenhuma rua tem degrau e toda placa tem o que dizer.
import { validar } from '../../jogo/core/dados.js'; import { DESENHO } from '../../jogo/world/geracao/regioes/lugares.js';
import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto';
import { gerarSetor } from '../../jogo/world/geracao/indice.js'; import { TAM, PISOS, PISO, REGIOES, PAREDES } from '../../jogo/world/tabelas.js'; import { criarTerreno } from '../../jogo/world/geracao/terreno.js'; import { Sorteio } from '../../jogo/core/sementes.js'; import { temTexto } from '../../jogo/core/texto.js'; import { ctx, dados } from './ajuda.js';
const resumo = (s) => { const h = createHash('sha1'); for (const k of Object.keys(s.camadas).sort()) { const c = s.camadas[k]; h.update(k); for (const a of [c.altura, c.piso, c.parede, c.comodo]) if (a) h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); } h.update(JSON.stringify([s.objetos, s.pontos, s.predios, s.comodos])); return h.digest('hex'); };
const MEUS = new Set(['agua', 'cerrado', 'superquadras', 'esplanada', 'cidade_satelite', 'serra_mata', 'rural']);
const RUA = new Set(['asfalto', 'asfalto_velho', 'faixa_branca', 'faixa_amarela'].map((n) => PISO[n]));
const regiao = (sx, sz) => criarTerreno(ctx()).regiao(sx * TAM + 64, sz * TAM + 64);

test('mesma semente, mesmo setor; outra semente, outro setor', () => {
  for (const [sx, sz] of [[4, 9], [2, 26], [5, 14], [18, 19], [21, 15], [18, 24], [1, 7], [11, 10]]) { const a = resumo(gerarSetor(ctx('um'), sx, sz)); gerarSetor(ctx('um'), 20, 20); assert.equal(resumo(gerarSetor({ ...ctx('um') }, sx, sz)), a, `setor ${sx},${sz} mudou`); assert.notEqual(resumo(gerarSetor(ctx('dois'), sx, sz)), a, `setor ${sx},${sz} não depende da semente`); }
});

test('100 setores sorteados: sem erro, sem buraco, tudo dentro do lugar e com texto', () => {
  const s = new Sorteio(2026), vistas = new Set(); const lista = [[7, 1], [15, 22], [0, 8], [7, 26], [7, 28], [3, 6], [8, 8], [14, 13], [13, 8], [10, 22], [1, 20], [15, 8], [15, 9], [18, 19], [17, 21], [27, 18], [21, 15], [23, 16], [19, 14], [25, 14], [25, 9], [19, 10], [2, 26], [3, 27], [12, 3], [5, 9], [6, 14], [4, 12], [21, 21], [27, 23], [11, 10]]; while (lista.length < 100) { const sx = s.inteiro(0, 47), sz = s.inteiro(0, 31); if (regiao(sx, sz) === 'agua' && s.chance(0.8)) continue; lista.push([sx, sz]); }
  for (const [sx, sz] of lista) {
    const meu = MEUS.has(regiao(sx, sz)), g = gerarSetor(ctx(), sx, sz), q = `setor ${sx},${sz}`; vistas.add(regiao(sx, sz)); const c = g.camadas[0], x0 = sx * TAM, z0 = sz * TAM; let nan = 0, nada = 0; const porao = (i) => g.predios.some((p) => p.subsolos && (i % TAM) + x0 >= p.x0 && (i % TAM) + x0 < p.x1 && ((i / TAM) | 0) + z0 >= p.z0 && ((i / TAM) | 0) + z0 < p.z1); for (let i = 0; i < TAM * TAM; i++) { if (!Number.isFinite(c.altura[i]) && !porao(i)) nan++; if (!c.piso[i]) nada++; } assert.equal(nan, 0, `${q}: célula sem altura fora de vão de escada`); assert.equal(nada, 0, `${q}: célula sem piso`);
    const ids = new Set(); for (const o of g.objetos) { assert.ok(dados.moveis[o.tipo], `${q}: móvel ${o.tipo}`); assert.ok(o.x >= x0 && o.z >= z0 && o.x < x0 + TAM && o.z < z0 + TAM, `${q}: ${o.tipo} fora do setor`); assert.ok(!ids.has(o.id), `${q}: id repetido`); ids.add(o.id); if (meu && o.textoId?.startsWith('mundo.')) assert.ok(temTexto(o.textoId), `${q}: sem texto ${o.textoId}`); }
    for (const p of g.pontos) if (p.tipo === 'veiculo') assert.ok(dados.veiculos[p.modelo], `${q}: veículo ${p.modelo}`); else if (p.tipo === 'bicho') assert.ok(dados.animais[p.especie], `${q}: bicho ${p.especie}`);
    for (const p of g.predios) { assert.ok(p.x0 >= x0 && p.z0 >= z0 && p.x1 <= x0 + TAM && p.z1 <= z0 + TAM, `${q}: ${p.tipo} cruza a borda`); if (meu && p.nome?.startsWith('mundo.')) assert.ok(temTexto(p.nome), `${q}: sem texto ${p.nome}`); }
    const casas = g.predios.filter((p) => p.tipo !== 'tunel' && p.tipo !== 'passagem'); if (meu) for (let a = 0; a < casas.length; a++) for (let b = a + 1; b < casas.length; b++) { const p = casas[a], r = casas[b]; assert.ok(p.x1 <= r.x0 || r.x1 <= p.x0 || p.z1 <= r.z0 || r.z1 <= p.z0, `${q}: ${p.tipo} em cima de ${r.tipo}`); }
  }
  for (const r of MEUS) assert.ok(vistas.has(r), `nenhum setor de ${r} no sorteio`);
});

test('rua não tem degrau maior que 0,8 m, nem dentro do setor nem na divisa', () => {
  const guarda = new Map(), pegar = (sx, sz) => { const k = sx * 100 + sz; if (!guarda.has(k)) { const c = gerarSetor(ctx(), sx, sz).camadas[0]; guarda.set(k, { a: c.altura, p: c.piso }); } return guarda.get(k); }; const ruins = [];
  for (const [ax, az, nx, nz] of [[5, 8, 2, 2], [5, 12, 2, 2], [6, 14, 2, 2], [2, 26, 2, 2], [11, 3, 2, 1], [14, 22, 3, 1], [18, 18, 2, 2], [27, 17, 2, 1]]) for (let sz = az; sz < az + nz; sz++) for (let sx = ax; sx < ax + nx; sx++) {
    const g = pegar(sx, sz); for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) { const i = z * TAM + x; if (!RUA.has(g.p[i])) continue; for (const [dx, dz] of [[1, 0], [0, 1]]) { let h, p; const a = x + dx, b = z + dz; if (a < TAM && b < TAM) { h = g.a[b * TAM + a]; p = g.p[b * TAM + a]; } else { const vx = sx + (a === TAM), vz = sz + (b === TAM); if (vx >= ax + nx || vz >= az + nz) continue; const v = pegar(vx, vz), j = (b % TAM) * TAM + (a % TAM); h = v.a[j]; p = v.p[j]; } if (RUA.has(p) && Math.abs(h - g.a[i]) > 0.8) ruins.push(`${sx * TAM + x},${sz * TAM + z}: ${(h - g.a[i]).toFixed(2)}`); } }
  } assert.deepEqual(ruins.slice(0, 8), [], `${ruins.length} degraus`);
});

test('a rua urbana tem miudeza: pelo menos uma a cada 12 m², e a mata é densa com clareiras', () => {
  const solta = (sx, sz) => { const g = gerarSetor(ctx(), sx, sz), dentro = new Uint8Array(TAM * TAM), c = g.camadas[0]; let area = 0, n = 0; for (const p of g.predios) for (let z = p.z0; z < p.z1; z++) for (let x = p.x0; x < p.x1; x++) dentro[(z - sz * TAM) * TAM + x - sx * TAM] = 1; const chao = new Set(['asfalto', 'asfalto_velho', 'calcada', 'faixa_branca', 'faixa_amarela'].map((q) => PISO[q])); for (let i = 0; i < TAM * TAM; i++) if (!dentro[i] && chao.has(c.piso[i])) area++; const faixa = new Uint8Array(TAM * TAM); for (const o of g.objetos) { const i = (o.z - sz * TAM) * TAM + o.x - sx * TAM; if (o.k === 0 && o.lado === undefined && !dentro[i] && (chao.has(c.piso[i]) || PISOS[c.piso[i]] === 'terra')) { n++; faixa[i] = 1; } } return { area, n, g }; };
  for (const [sx, sz] of [[4, 9], [5, 8], [2, 26], [3, 27], [12, 3], [4, 12], [6, 13], [6, 16]]) { const { area, n } = solta(sx, sz); assert.ok(n >= area / 12, `setor ${sx},${sz}: ${n} coisas em ${area} m² de rua`); }
  const { g } = solta(17, 18); assert.ok(g.objetos.filter((o) => /^(arvore|pinheiro|bambu|bananeira)/.test(o.tipo)).length > 250, 'mata rala');
});

test('regiões e vias: dados inteiros', () => {
  const { regioes, vias } = dados; assert.deepEqual(validar({ regioes, vias, 'balance/mundo': dados['balance/mundo'] }), []); for (const r of Object.values(regioes)) for (const l of r.lugares) assert.equal(typeof DESENHO[l.tipo], 'function', `${l.id}: ninguém desenha o tipo ${l.tipo}`);
  assert.equal(Object.keys(dados.regioes).length, REGIOES.length); const nomes = Object.values(dados.regioes).flatMap((r) => r.inicios.map((i) => i.id)).sort(); assert.deepEqual(nomes, ['asa_do_cerrado', 'morro_da_alvorada', 'praia_do_farol', 'sitio_da_serra', 'sol_da_chapada', 'suburbio', 'vila_candanga']);
  for (const [r, d] of Object.entries(dados.regioes)) { assert.ok([220, 127].includes(d.tensao), `tensão de ${r}`); for (const l of d.lugares) { if (l.tipo === 'pista') continue; assert.equal(Math.floor(l.x / TAM), Math.floor((l.x + l.w - 1) / TAM), `${l.id} cruza setor`); assert.equal(Math.floor(l.z / TAM), Math.floor((l.z + l.d - 1) / TAM), `${l.id} cruza setor`); } } assert.ok(PAREDES.length);
});
