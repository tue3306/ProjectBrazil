// Painéis: o que dá para provar sem navegador. As provas com clique, arraste e foto ficam em tests/paineis/navegador.test.js.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { dados, noPatio } from '../apoio.js'; import { temTexto } from '../../jogo/core/texto.js';
const PASTA = fileURLToPath(new URL('../../jogo/ui/paineis/', import.meta.url)); const importar = (f) => import(new URL(`../../jogo/ui/paineis/${f}`, import.meta.url));
globalThis.document ??= { getElementById: () => null, querySelector: () => ({}), createElement: () => ({ dataset: {} }), head: { append() {} } }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };

test('PAINEIS tem os treze painéis do contrato, com título escrito, tecla, pausa e abrir', async () => {
  const { PAINEIS } = await importar('indice.js'); assert.deepEqual(Object.keys(PAINEIS).sort(), ['inventario', 'corpo', 'fabricar', 'construir', 'mapa', 'caderno', 'conversa', 'troca', 'grupo', 'veiculo', 'dormir', 'recipiente', 'cozinhar'].sort());
  for (const [id, p] of Object.entries(PAINEIS)) { assert.ok(temTexto(p.titulo), `${id} sem título`); assert.equal(typeof p.pausa, 'boolean'); assert.equal(typeof p.abrir, 'function'); assert.ok(p.tecla === null || typeof p.tecla === 'string'); }
  const ts = Object.values(PAINEIS).map((p) => p.tecla).filter(Boolean); assert.equal(new Set(ts).size, ts.length, 'duas telas com a mesma tecla');
});
test('as teclas de fábrica dos painéis são as mesmas de ui/entrada.js', async () => {
  const { PAINEIS } = await importar('indice.js'); const { ACOES } = await import('../../jogo/ui/entrada.js'); const de = Object.fromEntries(ACOES.map(([, id, l]) => [id, l])); for (const [painel, acao] of [['inventario', 'itens'], ['corpo', 'corpo'], ['fabricar', 'fabricar'], ['construir', 'obra'], ['mapa', 'mapa'], ['caderno', 'caderno'], ['grupo', 'grupo'], ['veiculo', 'painel_veiculo']]) assert.ok(de[acao]?.includes(PAINEIS[painel].tecla), `${painel}: ${PAINEIS[painel].tecla} não abre ${acao} (${de[acao]})`);
});
test('todo texto fixo usado pelos painéis existe em português', () => {
  const falta = []; for (const f of fs.readdirSync(PASTA).filter((x) => x.endsWith('.js'))) for (const m of fs.readFileSync(path.join(PASTA, f), 'utf8').matchAll(/['`](paineis\.[a-z0-9_.]+)['`]/g)) if (!m[1].endsWith('.') && !temTexto(m[1])) falta.push(`${f}: ${m[1]}`); assert.deepEqual(falta, []);
});
test('família de texto montada na hora está completa', async () => {
  const { SLOTS, grupoDe } = await importar('inventario.js'); const quer = [...SLOTS.map((s) => `slot.${s}`), ...Object.keys(dados.partes).map((p) => `parte.${p}`), ...Object.keys(dados.ferimentos).map((p) => `ferida.${p}`)]; const grupos = new Set(Object.values(dados.itens).map((i) => grupoDe(i.etiquetas))); for (const g of [...grupos, 'outros']) quer.push(`grupo.${g}`, `inv.serve_${g}`);
  for (const [c, n] of [['conforto', 5], ['dormir.conforto', 0], ['nivel_palavra', 5], ['dor', 5], ['dor_geral', 5], ['sangue', 5], ['protecao', 4], ['noite', 4], ['noite_curta', 4]]) for (let i = 0; i < n; i++) quer.push(`${c}.${i}`); for (let i = 0; i < 5; i++) quer.push(`dormir.conforto_${i}`, `dormir.seguranca_${i}`, `inv.peso_${i}`); assert.deepEqual(quer.filter((k) => !temTexto(`paineis.${k}`)), []);
});
test('nenhum painel monta HTML com texto cru do jogo', async () => {
  const { desenharCorpo } = await importar('corpo_figura.js'); const mau = '<img src=x onerror=alert(1)>'; const s = desenharCorpo({ titulo: mau, sexo: 'f', nomes: { cabeca: mau }, pele: mau, cabelo: { tipo: 'curto', cor: mau }, partes: [{ id: 'torax', nome: mau, dor: 1, ferimentos: [{ id: mau, tipo: 'corte', estado: 'aberto', gravidade: 1, sangra: 1 }] }], rotulos: [{ parte: 'torax', texto: mau, tom: 'ruim' }] }); assert.ok(!s.includes('<img')); assert.ok(s.includes('&lt;img'));
  const { desenharVeiculo } = await importar('veiculo_figura.js'); const v = desenharVeiculo({ titulo: mau, cor: mau, comp: 4, larg: 1.7, pecas: [{ id: 'motor', nome: mau, frase: mau, estado: 0.2 }] }); assert.ok(!v.includes('<img')); assert.ok(v.includes('data-peca="motor"'));
});
test('figura do corpo tem as quatorze partes clicáveis de frente e de costas, com e sem ferida', async () => {
  const { desenharCorpo, PARTES } = await importar('corpo_figura.js'); assert.deepEqual([...PARTES].sort(), Object.keys(dados.partes).sort()); for (const frente of [true, false]) { const s = desenharCorpo({ frente, partes: Object.keys(dados.partes).map((id) => ({ id, nome: id, dor: 0.5, ferimentos: Object.keys(dados.ferimentos).map((tipo, i) => ({ id: `${id}${tipo}`, tipo, estado: ['aberto', 'infectado', 'coberto', 'cicatrizando', 'cicatriz'][i % 5], gravidade: 0.7, sangra: i % 2 })) })) }); for (const p of PARTES) assert.ok(s.includes(`data-parte="${p}"`), `${p} ${frente}`); assert.ok(!/NaN|undefined/.test(s), s.match(/.{40}(NaN|undefined).{40}/)?.[0]); }
});
test('veículo desenhado para todos os modelos, sem número quebrado, com peça que falta', async () => {
  const { desenharVeiculo } = await importar('veiculo_figura.js'); for (const [id, m] of Object.entries(dados.veiculos)) { const s = desenharVeiculo({ classe: m.classe, carga: m.carga?.onde, comp: m.comp, larg: m.larg, cor: m.cores?.[0], sangue: 0.8, ferrugem: 0.7, sujeira: 0.5, amassado: { frente: 1, dir: 0.4 }, farol: true, pecas: ['motor', 'pneu_de', 'vidro_frente', 'bateria'].map((p, i) => ({ id: p, nome: p, estado: i ? i / 4 : null })) }); assert.ok(!/NaN|undefined/.test(s), `${id}: ${s.match(/.{40}(NaN|undefined).{40}/)?.[0]}`); }
});
test('hora de acordar: conta para a frente e nunca dá zero', async () => { const { horasAte, sugestao } = await importar('dormir.js'); assert.equal(horasAte(22, 6), 8); assert.equal(horasAte(6, 6), 24); assert.equal(horasAte(1, 6), 5); for (let h = 0; h < 24; h += 0.25) { const s = sugestao(h); assert.ok(s >= 0 && s < 24 && horasAte(h, s) > 0.9, `${h} → ${s}`); } });
test('mapa não dá a posição exata sem referência', async () => {
  const { ondeAcho } = await importar('mapa.js'); const sim = await noPatio(); const r = ondeAcho(sim); assert.ok(r && Number.isFinite(r.x) && Number.isFinite(r.z)); assert.ok(r.frase.length > 5); if (r.certeza) { assert.equal(r.raio, 0); return; } assert.ok(r.raio >= 100, 'círculo de dúvida pequeno demais'); const d = Math.hypot(r.x - sim.jogador.x, r.z - sim.jogador.z); assert.ok(d > 20, `o desenho entrega o ponto certo (erro de ${d.toFixed(0)} m)`); assert.ok(d < r.raio, 'a pessoa ficou fora do próprio círculo de dúvida');
});
test('painéis só mudam a simulação por comando', () => { const ruins = []; for (const f of fs.readdirSync(PASTA).filter((x) => x.endsWith('.js'))) { const s = fs.readFileSync(path.join(PASTA, f), 'utf8'); for (const m of s.matchAll(/sim\.(?:jogador|mundo|corpo|saude|mente|itens|tempo)[\w.]*\s*(?:=(?!=|>)|\+=|-=)/g)) ruins.push(`${f}: ${m[0]}`); } assert.deepEqual(ruins, []); });
