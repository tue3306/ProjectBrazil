// Ferramentas das provas de aceite das fases 6, 7 e 8 (QA independente). Só usa o que o contrato promete.
// Nada aqui conhece o código das equipes: mede o mundo pelas perguntas públicas (mundo.passo, altura, objetosPerto...),
// muda pelas ordens públicas (comandos) e lê pelos quadros da seção 10 do contrato.
import assert from 'node:assert/strict';
import v8 from 'node:v8'; import vm from 'node:vm';
import { dados, mapas, ctx, noPatio, noMapa, rodar, lerTexto } from '../apoio.js';
import { Simulacao } from '../../jogo/sim/simulacao.js';
import { Mundo, NADA } from '../../jogo/world/mundo.js';
import { gerarSetor } from '../../jogo/world/geracao/indice.js';
import { criarTerreno } from '../../jogo/world/geracao/terreno.js';
import { geradorNaHora } from '../../jogo/world/geradores.js';
import { setorVazio, Planta } from '../../jogo/world/setor.js';
import { TAM, DX, DZ, OPOSTO, PAREDES, PAREDE, PISOS, REGIOES, LARGURA, ALTURA_MAPA, K_MIN, K_MAX } from '../../jogo/world/tabelas.js';
export { assert, dados, mapas, ctx, noPatio, noMapa, rodar, lerTexto, Simulacao, Mundo, NADA, gerarSetor, criarTerreno, geradorNaHora, TAM, DX, DZ, OPOSTO, PAREDES, PAREDE, PISOS, REGIOES, LARGURA, ALTURA_MAPA };

export const MINUTO_POR_PASSO = { minutosPorDia: 6 };   // opção de partida "duração do dia": com 6 minutos reais por dia, um passo de 0,25 s vale 1 minuto de jogo
export const PASSOS_DIA = 1440;                          // passos por dia com a opção acima
export const LESTE = Math.PI / 2;                        // contrato, seção 2: 0 olha para +z e cresce para +x

// ---- contas -----------------------------------------------------------------------------------------------------
export const n1 = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10) / 10 : String(v));
export const pct = (v) => (Number.isFinite(v) ? `${Math.round(v * 1000) / 10}%` : String(v));
export const media = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN);
export const quantil = (l, q) => { const o = [...l].sort((a, b) => a - b); return o.length ? o[Math.min(o.length - 1, Math.max(0, Math.round(q * (o.length - 1))))] : NaN; };
export const lista = (l, n = 8) => l.slice(0, n).join('\n  - ') + (l.length > n ? `\n  - ... e mais ${l.length - n}` : '');
/** Orçamento de tempo de um arquivo: nenhuma prova pode passar de 50 s. */
export function cronometro(limite = 44) { const t0 = performance.now(); return { gasto: () => (performance.now() - t0) / 1000, acabou: () => (performance.now() - t0) / 1000 > limite, limite }; }

// ---- defeitos que nenhum sistema pode ter ------------------------------------------------------------------------
/** Item em qualquer lugar: tem tipo de itens.json e quantidade. */
const ehItem = (o) => o && typeof o === 'object' && typeof o.tipo === 'string' && 'qtd' in o && Object.hasOwn(dados.itens, o.tipo);
function andarPelosValores(raiz, nome, achados, itens) {
  const vistos = new WeakSet(); const pilha = [[raiz, nome]];
  while (pilha.length) {
    const [v, onde] = pilha.pop();
    if (typeof v === 'number') { if (!Number.isFinite(v)) achados.push(`valor inválido (${v}) em ${onde}`); continue; }
    if (!v || typeof v !== 'object' || vistos.has(v)) continue; vistos.add(v); if (ehItem(v)) itens.push([v, onde]);
    if (ArrayBuffer.isView(v)) { if (v instanceof Float32Array || v instanceof Float64Array) for (let i = 0; i < v.length; i++) if (!Number.isFinite(v[i])) { achados.push(`valor inválido (${v[i]}) em ${onde}[${i}]`); break; } continue; }
    if (v instanceof Map) { for (const [c, e] of v) pilha.push([e, `${onde}.${typeof c === 'object' ? '?' : c}`]); continue; } if (v instanceof Set) { for (const e of v) pilha.push([e, `${onde}{}`]); continue; }
    for (const c in v) { const e = v[c]; if (e !== null && (typeof e === 'number' || typeof e === 'object')) pilha.push([e, `${onde}.${c}`]); }
  }
}
export function defeitoDoItem(i) {
  const d = dados.itens[i.tipo]; if (!Number.isFinite(i.qtd) || i.qtd <= 0) return `quantidade ${i.qtd}`; if (i.cond !== undefined && !(i.cond >= 0 && i.cond <= 1.0001)) return `condição ${i.cond}`; if (i.umid !== undefined && !(i.umid >= 0 && i.umid <= 1.0001)) return `umidade ${i.umid}`; if (i.usos !== undefined && i.usos !== null && !(i.usos >= 0)) return `usos ${i.usos}`; if (i.carga !== undefined && typeof i.carga === 'number' && !(i.carga >= 0)) return `carga ${i.carga}`;
  if (i.liquido && !(i.liquido.litros >= 0)) return `litros ${i.liquido.litros}`; if (i.liquido && d.liquido_l && i.liquido.litros > d.liquido_l * 1.001) return `${i.liquido.litros} L num recipiente de ${d.liquido_l} L`; return null;
}
/** Tudo o que está errado agora no estado do jogo: falha de sistema, NaN, item negativo, item repetido, corpo fora do mapa. */
export function defeitos(sim) {
  const l = [], itens = [];
  for (const f of sim.falhas) l.push(`o sistema ${f.sistema} deu erro em ${f.metodo} (${f.vezes}x): ${f.erro.message} ${(f.erro.stack || '').split('\n')[1]?.trim() || ''}`);
  if (sim.eventos.falhas) l.push(`${sim.eventos.falhas} erro(s) em quem ouve os eventos (veja o texto "Falha ao tratar" acima)`);
  const { sim: _s, ...j } = sim.jogador; andarPelosValores({ ...j, aparencia: null }, 'jogador', l, itens);
  sim.sistemas.forEach((s, i) => { let d; try { d = s.salvar(); } catch (e) { l.push(`${sim.nomes[i]}.salvar() deu erro: ${e.message}`); return; } andarPelosValores(d, sim.nomes[i], l, itens); });
  for (const o of sim.mundo.objetos.values()) { if (Array.isArray(o.itens)) for (const it of o.itens) if (ehItem(it)) itens.push([it, `${o.tipo} em ${o.x},${o.z}`]); for (const c of ['x', 'z', 'k', 'vida', 'sangue', 'tabuas']) if (o[c] !== undefined && o[c] !== null && !Number.isFinite(o[c])) l.push(`${o.tipo} em ${o.x},${o.z}: ${c} = ${o[c]}`); }
  for (const s of sim.seres()) { for (const c of ['x', 'y', 'z', 'k', 'ang', 'vel']) if (!Number.isFinite(s[c])) l.push(`${s.tipo ?? 'ser'} ${s.id}: ${c} = ${s[c]}`); if (s.x < 0 || s.z < 0 || s.x > LARGURA || s.z > ALTURA_MAPA) l.push(`${s.tipo ?? 'ser'} ${s.id} saiu do mapa: ${n1(s.x)}, ${n1(s.z)}`); }
  const jaVi = new Set(); for (const [i, onde] of itens) { if (jaVi.has(i)) continue; jaVi.add(i); const r = defeitoDoItem(i); if (r) l.push(`item ${i.tipo} (${i.id}) em ${onde}: ${r}`); }
  return [...new Set(l)];
}
export function semDefeitos(sim, quando) { const l = defeitos(sim); assert.equal(l.length, 0, `${quando}: o estado do jogo tinha de estar são, mas achei ${l.length} problema(s):\n  - ${lista(l)}`); }
/** Pelas vias do navegador: vira texto JSON, volta e continua. */
export async function salvarEContinuar(sim, gerador) { const texto = JSON.stringify(sim.salvar()); const nova = await Simulacao.carregar(JSON.parse(texto), { dados, gerador: gerador ?? sim.mundo.gerador }); return { sim: nova, bytes: texto.length }; }
let coletar = null;
export function memoriaMB() { if (!coletar) { v8.setFlagsFromString('--expose-gc'); coletar = vm.runInNewContext('gc'); } coletar(); coletar(); return process.memoryUsage().heapUsed / 1048576; }

// ---- ordens ------------------------------------------------------------------------------------------------------
/** Dá a ordem e espera a ação acabar (ações levam tempo). Devolve { ok, motivo, segundos, cancelou }. */
export function fazer(sim, nome, args = {}, maximo = 120, dt = 0.1) {
  const de = sim.segundos; let r; try { r = sim.comandos.executar(nome, args); } catch (e) { return { ok: false, motivo: `erro no comando ${nome}: ${e.message}`, erro: e, segundos: 0 }; } if (!r.ok) return { ...r, segundos: 0 };
  let cancelou = null; const larga = sim.eventos.em('acao:cancelou', (e) => { cancelou = e.motivo || 'sem motivo'; }); let resta = maximo;
  while ((sim.acoes.atual || sim.acoes.fila.length) && resta > 0) { sim.passo(dt); resta -= dt; } larga();
  return { ...r, ok: !cancelou && resta > 0, motivo: cancelou ? `a ação foi cancelada: ${cancelou}` : resta > 0 ? null : `a ação não acabou em ${maximo} s`, segundos: sim.segundos - de, cancelou };
}
/** Procura a ordem nas opções que o jogador vê ao apontar para a coisa. Devolve { texto, comando, args, motivo } ou null. */
export function opcao(sim, alvo, comando) { return sim.interacoes.opcoes(alvo).find((o) => o.comando === comando && !o.motivo) ?? sim.interacoes.opcoes(alvo).find((o) => o.comando === comando) ?? null; }
export const temComando = (sim, nome) => sim.comandos.lista.has(nome);
export function exigirComando(sim, ...nomes) { const f = nomes.filter((n) => !temComando(sim, n)); assert.equal(f.length, 0, `o contrato (seção 6) promete ${nomes.length > 1 ? 'as ordens' : 'a ordem'} ${nomes.join(', ')}; ainda não existe: ${f.join(', ')}`); }
/** Alguns argumentos podem ser o objeto vivo ou o id dele: usa o primeiro jeito que o jogo aceita. */
export function comoAceita(sim, nome, jeitos) { let primeiro = null; for (const a of jeitos) { let m; try { m = sim.comandos.motivo(nome, a); } catch (e) { m = `erro: ${e.message}`; } if (!m) return { args: a, motivo: null }; primeiro ??= { args: a, motivo: m }; } return primeiro; }

// ---- itens -------------------------------------------------------------------------------------------------------
export const AGUA = (litros) => ({ tipo: 'agua', litros, tratada: true, turva: false, quimica: false });
/** Caixa do lado do jogador com estes itens: [tipo, extra]. Recipiente a até 2 m conta como "por perto" (contrato, porPerto). */
export function caixaCom(sim, x, z, k, itens, tipo = 'caixa_papelao') { const o = sim.mundo.por({ tipo, x, z, k, revistado: true, itens: [] }); sim.mundo.mudar(o, { itens: itens.map(([t, extra]) => sim.itens.criar(t, extra)) }); return o; }
export function naMao(sim, tipo, extra = {}, mao = 'dir') { const i = sim.itens.criar(tipo, extra); sim.itens.dar(i); if (sim.jogador.maos[mao]?.id === i.id) return sim.jogador.maos[mao]; const r = temComando(sim, 'Equipar') ? sim.comandos.executar('Equipar', { item: i, mao }) : { ok: false, motivo: 'a ordem Equipar não existe' }; assert.ok(r.ok && sim.jogador.maos[mao]?.tipo === tipo, `não consegui pôr ${tipo} na mão do jogador: ${r.motivo || 'jogador.maos.' + mao + ' ficou ' + JSON.stringify(sim.jogador.maos[mao])}`); return sim.jogador.maos[mao]; }
/** Conta por tipo tudo o que está com o jogador e nos recipientes e no chão por perto. */
export function contarItens(sim, raio = 4) {
  const c = {}; const vistos = new Set(); const soma = (i) => { if (!i || vistos.has(i)) return; vistos.add(i); const d = dados.itens[i.tipo]; if (!d) return; const cheio = d.usos ? Math.max(0, (i.usos ?? d.usos) / d.usos) : 1; c[i.tipo] = (c[i.tipo] || 0) + (i.qtd ?? 1) * cheio; if (i.itens) i.itens.forEach(soma); };
  const j = sim.jogador; for (const i of [j.maos.dir, j.maos.esq, ...Object.values(j.vestindo || {}), ...(j.bolsos?.itens || [])]) soma(i); for (const i of sim.itens.todosDoJogador()) soma(i?.item ?? i);
  for (const o of sim.mundo.objetosPerto(j.x, j.z, raio)) { if (Array.isArray(o.itens)) o.itens.forEach(soma); if (o.item) soma(o.item); } return c;
}

// ---- mapa --------------------------------------------------------------------------------------------------------
const mudo = { emitir() {}, em() { return () => {}; } };
/** Mundo sem sistemas, só para medir o mapa. */
export const mundoCru = (semente = 'teste') => { const c = ctx(semente); return new Mundo({ dados, eventos: mudo, gerador: { agora: (sx, sz) => gerarSetor(c, sx, sz) } }); };
/** Região que ocupa mais espaço em cada setor: { regiao: [[sx, sz], ...] }. As regiões são desenhadas à mão, iguais em toda semente. */
export function setoresPorRegiao(semente = 'teste') {
  const te = criarTerreno(ctx(semente)), r = Object.fromEntries(REGIOES.map((n) => [n, []]));
  for (let sz = 0; sz < ALTURA_MAPA / TAM; sz++) for (let sx = 0; sx < LARGURA / TAM; sx++) { const c = {}; for (let b = 16; b < TAM; b += 32) for (let a = 16; a < TAM; a += 32) { const n = te.regiao(sx * TAM + a, sz * TAM + b); c[n] = (c[n] || 0) + 1; } r[Object.entries(c).sort((p, q) => q[1] - p[1])[0][0]].push([sx, sz]); }
  return r;
}
export const porta = (o) => o.lado !== undefined && !!dados.moveis[o.tipo]?.marcas?.includes('porta');
/** Um passo a pé de quem pode abrir ou forçar qualquer porta: o mapa é justo se só porta separa a rua do cômodo. */
export function passoAbrindo(m, x, z, k, l) {
  const kn = m.passo(x, z, k, l, 'gente'); if (kn !== NADA) return kn; const v = m.vao; if (!v || !porta(v)) return NADA;
  const xn = x + DX[l], zn = z + DZ[l], q = m.camadaPerto(xn, zn, m.altura(x, z, k)); if (q === NADA || m.solido(xn, zn, q)) return NADA; return PAREDES[m.parede(x, z, k, l)].anda && PAREDES[m.parede(xn, zn, q, OPOSTO[l])].anda ? q : NADA;
}
/** Separa o setor em ilhas de chão ligado a pé. Devolve { em(x, z, k) → ilha, tam[], borda[], maior }. */
export function ilhas(m, sx, sz) {
  const s = m.setores.get(sx * 1000 + sz), X = s.x0, Z = s.z0; const mar = {}; for (const k of s.ks) mar[k] = new Int32Array(TAM * TAM); const tam = [0], borda = [false]; const fila = new Int32Array(TAM * TAM * s.ks.length);
  for (const k0 of [0, ...s.ks.filter((k) => k)]) { const c0 = s.camadas[k0]; if (!c0) continue; for (let i0 = 0; i0 < TAM * TAM; i0++) {
    if (mar[k0][i0] || Number.isNaN(c0.altura[i0]) || s.solido[k0][i0]) continue; const n = tam.length; tam.push(0); borda.push(false); let a = 0, b = 0; fila[b++] = i0 * 16 + k0 - K_MIN; mar[k0][i0] = n;
    while (a < b) { const v = fila[a++], k = (v & 15) + K_MIN, i = v >> 4, lx = i % TAM, lz = (i / TAM) | 0; tam[n]++;
      for (let l = 0; l < 4; l++) { const nx = lx + DX[l], nz = lz + DZ[l]; if (nx < 0 || nz < 0 || nx >= TAM || nz >= TAM) { if (PAREDES[(s.camadas[k].parede[i] >> (l * 4)) & 15].anda) borda[n] = true; continue; } const kn = passoAbrindo(m, X + lx, Z + lz, k, l); if (kn === NADA) continue; const j = nz * TAM + nx; if (mar[kn][j]) continue; mar[kn][j] = n; fila[b++] = j * 16 + kn - K_MIN; } }
  } }
  let maior = 0; for (let n = 1; n < tam.length; n++) if (tam[n] > (maior ? tam[maior] : 0)) maior = n;
  return { mar, tam, borda, maior, s, em: (x, z, k) => { const a = x - X, b = z - Z; return a < 0 || b < 0 || a >= TAM || b >= TAM || !mar[k] ? 0 : mar[k][b * TAM + a]; } };
}
const nomeDoPredio = (p) => `${p.tipo} ${p.id} em (${p.x0}, ${p.z0})`;
/** Portas em que não se chega a pé, vindo da rua. */
export function portasPerdidas(m, il) {
  const ruins = []; let total = 0; const { s } = il;
  for (const id of s.ids) { const o = m.objetos.get(id); if (!o || !porta(o)) continue; total++; const kn = m.camadaPerto(o.x + DX[o.lado], o.z + DZ[o.lado], m.altura(o.x, o.z, o.k)); const lados = [il.em(o.x, o.z, o.k), kn === NADA ? 0 : il.em(o.x + DX[o.lado], o.z + DZ[o.lado], kn)];
    // vale chegar por um dos lados, vindo de uma ilha que dá na rua (encosta na borda do setor ou é a maior dele)
    if (!lados.some((n) => n && (il.borda[n] || n === il.maior))) { const p = m.predio(o.x, o.z, o.k); ruins.push(`${o.tipo} em (${o.x}, ${o.z}) andar ${o.k}, ${p ? nomeDoPredio(p) : 'fora de prédio'}, setor ${s.sx},${s.sz}`); } }
  return { ruins, total };
}
/** Prédio sem apoio: térreo longe do chão em volta, ou andar sem nada embaixo. */
export function prediosFlutuando(m, sx, sz) {
  const s = m.setores.get(sx * 1000 + sz), ruins = []; const dono = (x, z, k) => { const c = m.comodo(x, z, k); return c && c.setor === s.predios[0]?.setor ? c.predio : -1; };
  for (const p of s.predios) {
    if (p.x0 < s.x0 || p.z0 < s.z0 || p.x1 > s.x0 + TAM || p.z1 > s.z0 + TAM) { ruins.push(`${nomeDoPredio(p)} passa da borda do setor`); continue; }
    const andares = {}; for (const k of s.ks) { const l = []; for (let z = p.z0; z < p.z1; z++) for (let x = p.x0; x < p.x1; x++) if (dono(x, z, k) === p.i) l.push([x, z]); if (l.length) andares[k] = l; }
    const ks = Object.keys(andares).map(Number).sort((a, b) => a - b), k0 = ks.find((k) => k >= 0); if (k0 === undefined) continue;
    if (k0 === 0) { let volta = 0, apoio = 0, pior = 0; for (const [x, z] of andares[0]) for (let l = 0; l < 4; l++) { const xn = x + DX[l], zn = z + DZ[l]; if (dono(xn, zn, 0) === p.i || !m.pronto(xn, zn)) continue; let fora = m.altura(xn, zn, 0); if (Number.isNaN(fora)) fora = Math.max(...s.ks.filter((k) => k < 0).map((k) => m.altura(xn, zn, k)).filter((v) => !Number.isNaN(v)), -1e3); const vao = m.altura(x, z, 0) - fora; volta++; if (vao <= 0.8 || p.subsolos > 0 && vao <= p.subsolos * 3 + 0.8) apoio++; else pior = Math.max(pior, vao); }
      // casa de morro pode ter parte no ar, sobre pilar (seção 3.7: "aceitando apoio parcial no terreno"); palafita fica sobre a água por natureza
      if (volta && apoio / volta < 0.25 && p.tipo !== 'palafita') ruins.push(`${nomeDoPredio(p)}: só ${pct(apoio / volta)} da volta encosta no chão, e o vão chega a ${n1(pior)} m`); }
    else { let sem = 0; for (const [x, z] of andares[k0]) { const h = m.altura(x, z, k0), q = m.camadaAbaixo(x, z, h - 0.5); if (q === NADA || h - m.altura(x, z, q) > 3.6) sem++; } if (sem / andares[k0].length > 0.25) ruins.push(`${nomeDoPredio(p)}: começa no andar ${k0} e ${pct(sem / andares[k0].length)} dele não tem nada embaixo`); }
    for (const k of ks) { if (k <= k0 || k < 1) continue; let sem = 0; for (const [x, z] of andares[k]) { const h = m.altura(x, z, k); let ok = false; for (let b = -2; b <= 2 && !ok; b++) for (let a = -2; a <= 2 && !ok; a++) { const q = m.pronto(x + a, z + b) ? m.camadaAbaixo(x + a, z + b, h - 0.5) : NADA; if (q !== NADA && h - m.altura(x + a, z + b, q) <= 3.6) ok = true; } if (!ok) sem++; } if (sem > 3) ruins.push(`${nomeDoPredio(p)}: ${sem} m² do andar ${k} sem parede, pilar ou piso a até 2 m embaixo`); }
  }
  return ruins;
}
/** Células sem nenhum piso em nenhuma camada (buraco) e objetos em cima de buraco. */
export function buracos(m, sx, sz) {
  const s = m.setores.get(sx * 1000 + sz), l = []; let n = 0; for (let i = 0; i < TAM * TAM; i++) { let tem = false; for (const k of s.ks) if (Number.isFinite(s.camadas[k].altura[i])) { tem = true; break; } if (!tem) { if (!n++) l.push(`(${s.x0 + (i % TAM)}, ${s.z0 + ((i / TAM) | 0)}) não tem chão em camada nenhuma`); } } if (n > 1) l[0] += ` (e mais ${n - 1} células no setor ${sx},${sz})`;
  let sem = 0; for (const id of s.ids) { const o = m.objetos.get(id); if (o && Number.isNaN(m.altura(o.x, o.z, o.k)) && !sem++) l.push(`${o.tipo} em (${o.x}, ${o.z}) andar ${o.k} está em cima do nada`); } return l;
}
/** Saídas a pé do setor: trechos separados da borda em que a ilha principal chega. */
export function saidas(m, il) {
  const { s } = il; let n = 0; for (let l = 0; l < 4; l++) { let dentro = false; for (let a = 0; a < TAM; a++) { const x = s.x0 + (l === 1 ? TAM - 1 : l === 3 ? 0 : a), z = s.z0 + (l === 0 ? 0 : l === 2 ? TAM - 1 : a); const livre = s.ks.some((k) => il.em(x, z, k) === il.maior && PAREDES[m.parede(x, z, k, l)].anda); if (livre && !dentro) n++; dentro = livre; } } return n;
}
/** Anda e conta coisas do lado de fora: { area m² ao ar livre, verde, abrigo (m² a até 4 m de algo que esconde) }. */
export function medirArLivre(m, sx, sz, passo = 3) {
  const s = m.setores.get(sx * 1000 + sz); let area = 0, verde = 0, abrigo = 0; const VERDE = new Set(['grama', 'grama_seca', 'mato_alto'].map((n) => PISOS.indexOf(n)));
  for (let z = s.z0 + 5; z < s.z0 + TAM - 5; z += passo) for (let x = s.x0 + 5; x < s.x0 + TAM - 5; x += passo) { if (m.comodo(x, z, 0) || Number.isNaN(m.altura(x, z, 0)) || PISOS[m.piso(x, z, 0)].startsWith('agua')) continue; area++; if (VERDE.has(m.piso(x, z, 0))) verde++; if (temAbrigo(m, x, z)) abrigo++; }
  return { area, verde: area ? verde / area : 0, abrigo: area ? abrigo / area : 0 };
}
/** Há parede cega, muro ou coisa alta que tampa a visão a até 4 m? */
export function temAbrigo(m, x, z, raio = 4) { for (let b = -raio; b <= raio; b++) for (let a = -raio; a <= raio; a++) { if (!m.pronto(x + a, z + b)) continue; if (m.solido(x + a, z + b, 0) === 2) return true; for (let l = 0; l < 4; l++) { const t = m.parede(x + a, z + b, 0, l); if (t && !PAREDES[t].ve && PAREDES[t].alt > 1.4) return true; } } return false; }

// ---- pista de prova: chão plano com faixas, para medir veículo, pesca, plantio e obra sem depender do mapa -----------
// Em todo setor (z dentro do setor): 8..19 asfalto, 24..35 lama, 40..51 terra, 56..67 grama, 74..85 ladeira de 15% para leste,
// 90..91 viela de 2 m entre muros, 95 beco de 1 m entre muros, 99..101 escadaria, 106..125 água funda.
export const FAIXA = { asfalto: 14, lama: 30, terra: 46, grama: 62, ladeira: 80, viela: 91, beco: 95.5, escadaria: 100.5, agua: 116 };
export function gerarPista(pontos = [], extra = () => {}) {
  return (sx, sz) => {
    const s = setorVazio(sx, sz), p = new Planta(s, dados); const X = p.x0, Z = p.z0;
    for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) {
      const wx = X + x; let h = 10, piso = 'terra_vermelha'; if (z >= 8 && z < 20) piso = 'asfalto'; else if (z >= 24 && z < 36) piso = 'lama'; else if (z >= 40 && z < 52) piso = 'terra'; else if (z >= 56 && z < 68) piso = 'grama'; else if (z >= 74 && z < 86) { piso = 'asfalto'; h = 10 + Math.min(45, Math.max(0, (wx % 1024) - 200) * 0.15); } else if (z === 90 || z === 91 || z === 95) piso = 'cimento'; else if (z >= 99 && z < 102) { piso = 'degrau_cimento'; h = 10 + Math.min(20, Math.max(0, (wx % 1024) - 200) * 0.5); } else if (z >= 106 && z < 126) { piso = 'agua_funda'; h = 9; }
      p.chao(wx, Z + z, h, piso); if (z === 89 || z === 91 || z === 94 || z === 95) p.parede(wx, Z + z, 0, 2, 'muro', 'chapisco');
    }
    for (const q of pontos) p.ponto(q.tipo, q.x, q.z, q.k ?? 0, Object.fromEntries(Object.entries(q).filter(([c]) => !['tipo', 'x', 'z', 'k'].includes(c)))); extra(p, sx, sz); return s;
  };
}
export async function naPista({ pontos = [], extra, lugar = { x: 150.5, z: 46.5, k: 0 }, semente = 'pista', opcoes, pessoa = { nome: 'Teste' } } = {}) { const agora = gerarPista(pontos, extra); const sim = new Simulacao({ dados, semente, opcoes, gerador: { agora } }); await sim.comecar({ pessoa, lugar }); return sim; }

// ---- jogador automático simples (seção 19) -------------------------------------------------------------------------
/** Come, bebe e dorme pelas mesmas ordens da tela. A comida vem de uma cesta que a prova entrega a cada 2 dias. */
export class Automato {
  constructor(sim) { this.sim = sim; this.mortes = 0; this.comeu = 0; this.bebeu = 0; this.dormiu = 0; this.negadas = {}; this.cesta = -1; this.contar(); }
  contar() { this.sim.eventos.em('dormiu', () => { this.dormiu++; }); }
  ordem(nome, args) { let r; try { r = this.sim.comandos.executar(nome, args); } catch (e) { r = { ok: false, motivo: `erro: ${e.message}` }; } if (!r.ok) this.negadas[`${nome}: ${r.motivo}`] = (this.negadas[`${nome}: ${r.motivo}`] || 0) + 1; return r.ok; }
  meus() { return this.sim.itens.todosDoJogador().map((i) => i?.item ?? i).filter(Boolean); }
  nivel(id) { return this.sim.corpo.niveis().find((n) => n.id === id)?.nivel ?? 0; }
  /** Chame a cada meia hora de jogo. */
  agir() {
    const { sim } = this, j = sim.jogador; if (!j.vivo || j.dormindo || sim.acoes.atual) return; const dia = sim.tempo.dia;
    if (dia >= this.cesta) { this.cesta = dia + 2; const tem = (t) => this.meus().filter((i) => i.tipo === t).length; for (const t of ['bolacha', 'rapadura', 'goiabada', 'banana', 'tomate']) if (tem(t) < 2) sim.itens.dar(sim.itens.criar(t)); while (tem('garrafa_pet') < 2) if (!sim.itens.dar(sim.itens.criar('garrafa_pet', { liquido: AGUA(2) }))) break; for (const g of this.meus()) if (g.tipo === 'garrafa_pet') g.liquido = AGUA(2); }
    if (this.nivel('sede') >= 1) { const g = this.meus().find((i) => i.liquido?.tipo === 'agua' && i.liquido.litros > 0.1); if (g && this.ordem('BeberItem', { item: g })) this.bebeu++; return; }
    if (this.nivel('fome') >= 1) { const c = this.meus().find((i) => dados.itens[i.tipo].etiquetas.includes('pronto') && sim.itens.frescor(i) > 0.2); if (c && this.ordem('ComerItem', { item: c })) this.comeu++; return; }
    const h = sim.tempo.hora; if (h >= 22 || h < 4) this.ordem('Dormir', { ate: 6 });
  }
}
/** Vive n dias (um passo = quanto a opção de duração do dia mandar) e confere o estado a cada dia. Devolve o diário. */
export async function viver(sim, dias, { bot = new Automato(sim), relogio = cronometro(), aoDia, dt = 0.25, lugar } = {}) {
  const passosPorDia = Math.round((1440 * sim.tempo.segundosPorMinuto) / dt), meiaHora = Math.max(1, Math.round(passosPorDia / 48)); const diario = { dias: 0, mortes: 0, pedido: dias };
  for (let d = 0; d < dias; d++) {
    for (let i = 0; i < passosPorDia; i++) { sim.passo(dt); if (i % meiaHora === 0) bot.agir(); if ((i & 255) === 0 && relogio.acabou()) { diario.faltou = `em ${n1(relogio.gasto())} s só deu para viver ${d} de ${dias} dias (${Math.round((relogio.gasto() * 1000) / Math.max(1, d))} ms por dia)`; return diario; } }
    diario.dias = d + 1; if (!sim.jogador.vivo) { bot.mortes++; diario.mortes++; await sim.outraPessoa({ pessoa: { nome: `Teste ${bot.mortes + 1}` }, lugar: lugar ?? { x: sim.jogador.x, z: sim.jogador.z, k: sim.jogador.k } }); bot.cesta = -1; } await aoDia?.(d + 1);
  }
  return diario;
}

// ---- clima -------------------------------------------------------------------------------------------------------
export const LUGARES_DO_CLIMA = { planalto: [900, 1900], serra: [2816, 2170], litoral: [4372, 1050] };
/** Deixa os dias passarem num campo vazio e anota, a cada hora, o tempo das três macrorregiões. */
export async function anotarClima({ mes, dias, semente = 'clima', limite = 44, aoDia }) {
  const sim = await naPista({ semente, opcoes: { ...MINUTO_POR_PASSO, mes, populacao: 0 } }), rel = cronometro(limite); const r = { dias: 0, sim, planalto: [], serra: [], litoral: [], saltos: [], faltou: null }; const antes = {};
  for (let d = 0; d < dias; d++) {
    for (let min = 0; min < 1440; min++) {
      sim.passo(0.25); if (rel.acabou()) { r.faltou = `em ${n1(rel.gasto())} s só deu para passar ${d} de ${dias} dias`; return r; }
      for (const [m, [x, z]] of Object.entries(LUGARES_DO_CLIMA)) { const a = sim.clima.agora(x, z), v = antes[m]; if (v && r.saltos.length < 20 && (Math.abs(a.umidade - v.umidade) > 0.05 || Math.abs(a.temp - v.temp) > 1 || Math.abs(a.chuva - v.chuva) > 0.25)) r.saltos.push(`${m}, dia ${sim.tempo.dia} às ${sim.tempo.relogio}: de um minuto para outro, umidade ${pct(v.umidade)} → ${pct(a.umidade)}, ${n1(v.temp)} → ${n1(a.temp)} °C, chuva ${n1(v.chuva * 10)} → ${n1(a.chuva * 10)}`); antes[m] = { ...a }; if (min % 60 === 0) r[m].push({ dia: d, hora: Math.floor(sim.tempo.hora), temp: a.temp, umidade: a.umidade, chuva: a.chuva, neblina: a.neblina, raio: !!a.raio, nuvens: a.nuvens, sol: a.sol, lua: a.lua, forca: a.vento?.forca, estado: a.estado }); else if (a.raio) r[m].at(-1) && (r[m].at(-1).raio = true); }
    } r.dias = d + 1; await aoDia?.(d + 1, sim);
  } return r;
}
export const mediasDoDia = (l, campo, de = 0, ate = 23) => { const d = {}; for (const a of l) if (a.hora >= de && a.hora <= ate) (d[a.dia] ??= []).push(a[campo]); return Object.values(d).map(media); };
/** Prova de faixa: 9 em cada 10 dias dentro dela, e a média do período também. O décimo dia é a frente fria ou o veranico que o próprio prompt pede ("estados com transição"). */
export function naFaixa(dias, a, b, nome) { const fora = dias.filter((v) => !(v >= a && v <= b)), m = media(dias); assert.ok(m >= a && m <= b && fora.length <= dias.length * 0.1, `${nome}: a tabela da seção 4 pede de ${pct(a)} a ${pct(b)}; a média de ${dias.length} dias deu ${pct(m)}, com ${fora.length} dia(s) fora da faixa (de ${pct(Math.min(...dias))} a ${pct(Math.max(...dias))})`); }
