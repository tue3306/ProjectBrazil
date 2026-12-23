// Corpo comum das provas de mapa: varre setores, mede e só depois julga. Cada arquivo mapa_*.test.js chama com a sua parte.
import test from 'node:test';
import { assert, dados, mundoCru, setoresPorRegiao, ilhas, portasPerdidas, prediosFlutuando, buracos, saidas, cronometro, lista, pct, n1, TAM, NADA, DX, DZ, PISOS, ctx, gerarSetor } from './apoio_6_8.js';

export const URBANAS = ['morro_da_alvorada', 'sol_da_chapada', 'superquadras', 'cidade_satelite', 'suburbio', 'centro_porto', 'orla', 'esplanada'];
const SEM_MOBILIA = new Set(['corredor', 'escada', 'hall', 'pilotis', 'varanda', 'tunel', 'quadra', 'bueiro', 'garagem']);

/** Casas do morro ligadas de laje em laje por pulo, tábua ou degrau (vão de até 2 m, desnível de até 1,3 m), com ao menos uma laje a que se chega a pé. */
export function maiorRotaDeLajes(m, il) {
  const { s } = il, dono = new Map(), pai = new Map(); const raiz = (a) => { while (pai.get(a) !== a) a = pai.get(a); return a; }; const alcanca = new Set();
  for (const p of s.predios) { const k = p.pisos; if (!s.camadas[k]) continue; let tem = false; for (let z = p.z0; z < p.z1; z++) for (let x = p.x0; x < p.x1; x++) { const h = m.altura(x, z, k); if (Number.isNaN(h) || m.solido(x, z, k) === 2) continue; dono.set(z * 8192 + x, [p.i, h]); tem = true; const n = il.em(x, z, k); if (n && (il.borda[n] || n === il.maior)) alcanca.add(p.i); } if (tem) pai.set(p.i, p.i); }
  for (const [c, [a, h]] of dono) for (const [dx, dz] of [[1, 0], [0, 1]]) for (let n = 1; n <= 3; n++) { const v = dono.get(c + dz * n * 8192 + dx * n); if (v && v[0] !== a && Math.abs(v[1] - h) <= 1.3) pai.set(raiz(a), raiz(v[0])); }
  const casas = new Map(), chega = new Map(); for (const a of pai.keys()) { const r = raiz(a); casas.set(r, (casas.get(r) || 0) + 1); if (alcanca.has(a)) chega.set(r, true); } let melhor = 0; for (const [r, n] of casas) if (chega.get(r)) melhor = Math.max(melhor, n); return { melhor, casas: pai.size };
}
/** Parte do setor coberta de água: mar aberto e lago não são "lugar vazio". */
const molhado = (m, s) => { let n = 0, t = 0; for (let z = 4; z < TAM; z += 8) for (let x = 4; x < TAM; x += 8) { t++; if (PISOS[m.piso(s.x0 + x, s.z0 + z, 0)]?.startsWith('agua')) n++; } return n / t; };
function medir(r, m, sx, sz, regiao, semente) {
  const onde = `semente "${semente}"`; let il;
  try { m.pedir(sx, sz); il = ilhas(m, sx, sz); } catch (e) { r.erros.push(`${onde}, setor ${sx},${sz} (${regiao}): ${e.message} ${(e.stack || '').split('\n')[1]?.trim()}`); return; }
  const s = il.s; r.setores++; const g = (r.regioes[regiao] ??= { setores: 0, vazios: 0, predios: {}, objetos: {}, pontos: {}, comodos: {}, n: 0 }); g.setores++;
  for (const b of buracos(m, sx, sz)) r.buracos.push(`${onde}: ${b}`); for (const f of prediosFlutuando(m, sx, sz)) r.flutuando.push(`${onde}: ${f}`); const p = portasPerdidas(m, il); r.portas += p.total; for (const q of p.ruins) r.perdidas.push(`${onde}: ${q}`);
  const terra = il.maior ? il.tam[il.maior] : 0; if (terra > 2000) { const n = saidas(m, il); r.comSaida++; if (n < 2) r.presos.push(`${onde}, setor ${sx},${sz} (${regiao}): ${n} saída(s)`); }
  r.predios += s.predios.length; if (s.predios.length < 3) g.vazios++; for (const q of s.predios) { g.predios[q.tipo] = (g.predios[q.tipo] || 0) + 1; if (q.subsolos > 0) g.predios[`${q.tipo}+subsolo`] = (g.predios[`${q.tipo}+subsolo`] || 0) + 1; }
  const comObjeto = new Set(); for (const id of s.ids) { const o = m.objetos.get(id); g.objetos[o.tipo] = (g.objetos[o.tipo] || 0) + 1; g.n++; const c = m.comodo(o.x, o.z, o.k); if (c && o.lado === undefined) comObjeto.add(c.i); }
  for (const c of s.comodos) if (c) { g.comodos[c.tipo] = (g.comodos[c.tipo] || 0) + 1; if (c.area >= 6 && !SEM_MOBILIA.has(c.tipo)) { r.comodos++; if (!comObjeto.has(c.i)) r.comodosVazios.push(`${onde}: ${c.tipo} de ${c.area} m² no ${s.predios[c.predio]?.tipo ?? '?'} em (${c.x0}, ${c.z0}) andar ${c.k}`); } }
  for (const q of s.pontos) g.pontos[q.tipo] = (g.pontos[q.tipo] || 0) + 1; if (terra > 4000 && molhado(m, s) < 0.6 && s.ids.size < 25) r.pelados.push(`setor ${sx},${sz} (${regiao}): ${s.ids.size} objeto(s) em 16 mil m²`);
  if (regiao === 'morro_da_alvorada') { const l = maiorRotaDeLajes(m, il); if (l.casas >= 15) r.lajes.push({ semente, setor: `${sx},${sz}`, ...l }); }
  m.soltar(sx * 1000 + sz, s);
}
const novo = () => ({ setores: 0, predios: 0, portas: 0, comodos: 0, comSaida: 0, erros: [], buracos: [], flutuando: [], perdidas: [], presos: [], comodosVazios: [], pelados: [], lajes: [], regioes: {}, faltou: null });
function julgar(r, nome, cedo) {
  test(`${nome}: o gerador faz todos os setores pedidos, sem erro e a tempo`, () => { assert.equal(r.erros.length, 0, `gerar o setor não podia dar erro:\n  - ${lista(r.erros)}`); assert.equal(r.faltou, null, r.faltou); });
  test(`${nome}: há cidade para conferir (o mapa não é molde)`, () => { const l = Object.entries(r.regioes).filter(([n]) => URBANAS.includes(n) && n !== 'esplanada'); const ruins = l.filter(([, g]) => g.vazios / g.setores > 0.35).map(([n, g]) => `${n}: ${g.vazios} de ${g.setores} setores têm menos de 3 prédios`); assert.equal(ruins.length, 0, `setor de cidade de 128 × 128 m tem de ter prédios:\n  - ${lista(ruins)}`); if (l.length) assert.ok(r.portas >= r.setores * 5, `esperava ao menos ${r.setores * 5} portas em ${r.setores} setores, vieram ${r.portas}`); });
  test(`${nome}: nenhum prédio flutuando`, () => { assert.ok(r.predios > 0, 'não há nenhum prédio nos setores conferidos: nada a provar ainda'); assert.equal(r.flutuando.length, 0, `${r.flutuando.length} de ${r.predios} prédios sem apoio no chão:\n  - ${lista(r.flutuando)}`); });
  test(`${nome}: toda porta é alcançável a pé`, () => { assert.ok(r.portas > 0, 'não há nenhuma porta nos setores conferidos: nada a provar ainda'); assert.equal(r.perdidas.length, 0, `${r.perdidas.length} de ${r.portas} portas em que ninguém chega andando:\n  - ${lista(r.perdidas)}`); });
  test(`${nome}: todo setor em terra tem ao menos 2 saídas a pé`, () => { assert.equal(r.presos.length, 0, `setores sem saída suficiente:\n  - ${lista(r.presos)}`); });
  test(`${nome}: nenhum buraco no chão`, () => { assert.equal(r.buracos.length, 0, `o mapa tem buraco:\n  - ${lista(r.buracos)}`); });
}
/** Uma parte das 100 sementes: 10 sementes, 8 setores de cada, um de cada tipo de lugar. */
export function provarSementes(parte, partes = 10, total = 100) {
  const rel = cronometro(45), r = novo(), regioes = setoresPorRegiao(); const de = (parte - 1) * (total / partes) + 1, ate = parte * (total / partes); const pega = (n, i, ...nomes) => { const nome = nomes[n % nomes.length], l = regioes[nome]; return l.length ? [...l[(n * 13 + i * 5) % l.length], nome] : null; };
  for (let n = de; n <= ate; n++) { if (rel.acabou()) { r.faltou = `em ${n1(rel.gasto())} s só deu para conferir ${n - de} de ${ate - de + 1} sementes (${Math.round((rel.gasto() * 1000) / Math.max(1, r.setores))} ms por setor)`; break; } const semente = `mapa-${n}`, m = mundoCru(semente); for (const q of [pega(n, 0, 'morro_da_alvorada'), pega(n, 1, 'morro_da_alvorada', 'sol_da_chapada'), pega(n, 2, 'superquadras'), pega(n, 3, 'cidade_satelite'), pega(n, 4, 'suburbio'), pega(n, 5, 'centro_porto', 'orla'), pega(n, 6, 'esplanada', 'rural'), pega(n, 7, 'serra_mata', 'cerrado')]) if (q) medir(r, m, ...q, semente); }
  const nome = `sementes ${de} a ${ate}`; julgar(r, nome);
  test(`${nome}: o morro tem rota de laje com 5 casas ou mais`, () => { const porSemente = {}; for (const l of r.lajes) porSemente[l.semente] = Math.max(porSemente[l.semente] || 0, l.melhor); const s = Object.entries(porSemente); assert.ok(s.length >= (ate - de + 1) * 0.6, `esperava favela densa (setor com 15 casas ou mais) no Morro da Alvorada na maioria das ${ate - de + 1} sementes; achei em ${s.length}`); const ruins = s.filter(([, n]) => n < 5).map(([a, n]) => `semente "${a}": a maior rota passa por ${n} casa(s)`); assert.equal(ruins.length, 0, `a seção 3.7 pede ao menos 1 rota de laje com 5 casas:\n  - ${lista(ruins)}`); });
}
const falta = (ids, min, g) => ids.split('|').reduce((t, i) => t + (g[i] || 0), 0) < min;
function assinar(nome, assinatura, medidas) {
  for (const [reg, a] of Object.entries(assinatura)) test(`${nome}: ${reg} tem o que a seção 3 descreve`, () => {
    const g = { predios: {}, objetos: {}, comodos: {}, pontos: {}, ...medidas[reg] }, l = []; for (const que of ['predios', 'objetos', 'comodos', 'pontos']) for (const alvo of a[que] || []) { const [ids, m] = alvo.split('>='), min = Number(m) || 1; if (falta(ids, min, g[que])) l.push(`${que}: esperava ao menos ${min} de ${ids.replaceAll('|', ' ou ')}, veio ${ids.split('|').reduce((t, i) => t + (g[que][i] || 0), 0)}`); }
    assert.equal(l.length, 0, `${reg} (${g.setores ?? 0} setores conferidos):\n  - ${lista(l, 20)}`);
  });
}
/** Só o que existe em cada região, sem medir passagem: para regiões grandes demais para uma prova só. */
export function provarAssinatura(nome, assinatura, semente = 'brasil') {
  const rel = cronometro(45), c = ctx(semente), todos = setoresPorRegiao(semente), medidas = {}, erros = []; let faltou = null, n = 0; const alvos = Object.keys(assinatura).flatMap((r) => todos[r].map((q) => [...q, r]));
  for (const [sx, sz, reg] of alvos) { if (rel.acabou()) { faltou = `em ${n1(rel.gasto())} s só deu para gerar ${n} de ${alvos.length} setores`; break; } n++; const g = (medidas[reg] ??= { setores: 0, predios: {}, objetos: {}, comodos: {}, pontos: {} }); let s; try { s = gerarSetor(c, sx, sz); } catch (e) { erros.push(`setor ${sx},${sz} (${reg}): ${e.message}`); continue; } g.setores++; const soma = (o, t) => { o[t] = (o[t] || 0) + 1; }; for (const p of s.predios) { soma(g.predios, p.tipo); if (p.subsolos > 0) soma(g.predios, `${p.tipo}+subsolo`); } for (const o of s.objetos) soma(g.objetos, o.tipo); for (const q of s.comodos) if (q) soma(g.comodos, q.tipo); for (const q of s.pontos) soma(g.pontos, q.tipo); }
  test(`${nome}: todos os setores saem do gerador sem erro e a tempo`, () => { assert.equal(erros.length, 0, lista(erros)); assert.equal(faltou, null, faltou); }); assinar(nome, assinatura, medidas);
}
/** O mapa inteiro de uma semente, só os setores destas regiões. assinatura: { regiao: { predios: [], objetos: [], comodos: [], pontos: [] } }; 'a|b' aceita um dos dois. */
export function provarRegioes(nome, regioes, assinatura = {}, { parte = 0, partes = 1, semente = 'brasil' } = {}) {
  const rel = cronometro(45), r = novo(), todos = setoresPorRegiao(semente), m = mundoCru(semente); const alvos = regioes.flatMap((n) => todos[n].map((q) => [...q, n])).filter((_, i) => i % partes === parte);
  for (const q of alvos) { if (rel.acabou()) { r.faltou = `em ${n1(rel.gasto())} s só deu para conferir ${r.setores} de ${alvos.length} setores (${Math.round((rel.gasto() * 1000) / Math.max(1, r.setores))} ms por setor)`; break; } medir(r, m, ...q, semente); }
  test(`${nome}: a região existe no mapa`, () => { for (const n of regioes) assert.ok(todos[n].length > 0, `o mapa não tem nenhum setor de ${n}`); }); julgar(r, nome);
  test(`${nome}: nada de lugar vazio`, () => { assert.ok(r.pelados.length <= r.setores * 0.02, `${r.pelados.length} de ${r.setores} setores quase sem nada:\n  - ${lista(r.pelados)}`); assert.ok(r.comodosVazios.length <= r.comodos * 0.03, `${r.comodosVazios.length} de ${r.comodos} cômodos de 6 m² ou mais sem nenhum objeto:\n  - ${lista(r.comodosVazios)}`); });
  assinar(nome, assinatura, r.regioes);
  return r;
}
