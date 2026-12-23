// Confere a saúde do mundo durante a partida automática: número inválido, quantidade negativa, item repetido, coisa crescendo sem parar.
const FAIXAS = { cond: [0, 1], umid: [0, 1], litros: [0, 1e5], qtd: [0, 1e6], sangue: [0, 1], molhado: [0, 1], sujeira: [0, 1], folego: [0, 1], atividade: [0, 1], podre: [0, 1], seco: [0, 1] };
const eItem = (v) => typeof v.tipo === 'string' && typeof v.nasc === 'number' && 'cond' in v;
/** Anda pelos dados vivos. Devolve [{ onde, problema }] (no máximo 40) e a conta de itens e objetos. */
export function conferirDados(raizes) {
  const achados = [], ids = new Map(); let itens = 0, nos = 0; const vistos = new Set(); const por = (onde, problema) => { if (achados.length < 40) achados.push({ onde, problema }); };
  const pilha = Object.entries(raizes).map(([n, v]) => [v, n, 0]);
  while (pilha.length) {
    const [v, onde, f] = pilha.pop(); if (typeof v === 'number') { if (!Number.isFinite(v)) por(onde, `número inválido (${v})`); continue; } if (!v || typeof v !== 'object' || vistos.has(v)) continue; if (ArrayBuffer.isView(v)) { for (let i = 0; i < v.length; i += 97) if (typeof v[i] === 'number' && v[i] === Infinity) { por(`${onde}[${i}]`, 'infinito'); break; } continue; }
    vistos.add(v); nos++; if (f > 30) { por(onde, 'fundo demais'); continue; } if (v instanceof Map) { for (const [k, x] of v) pilha.push([x, `${onde}<${k}>`, f + 1]); continue; } if (v instanceof Set) continue;
    const item = !Array.isArray(v) && eItem(v); if (item) { itens++; if (!(v.qtd > 0)) por(onde, `item ${v.tipo} com quantidade ${v.qtd}`); if (v.id) { if (ids.has(v.id)) por(onde, `item ${v.id} (${v.tipo}) também está em ${ids.get(v.id)}`); else ids.set(v.id, onde); } }
    for (const k of Object.keys(v)) { const x = v[k]; if (typeof x === 'number') { if (!Number.isFinite(x)) por(`${onde}.${k}`, `número inválido (${x})`); else { const r = FAIXAS[k]; if (r && item && (x < r[0] - 1e-6 || x > r[1] + 1e-6)) por(`${onde}.${k}`, `fora da faixa ${r[0]} a ${r[1]}: ${x}`); } } else if (x && typeof x === 'object') pilha.push([x, `${onde}.${k}`, f + 1]); }
  }
  return { achados, itens, nos };
}
/** Tudo que a partida guarda, sem passar por JSON (que transformaria NaN em null e esconderia o defeito). */
export function conferirPartida(sim) {
  const { sim: _, querer, ...jogador } = sim.jogador; const raizes = { jogador, mapa: sim.mundo.diferencas }; const quebrou = []; sim.sistemas.forEach((s, i) => { try { const d = s.salvar(); if (d !== undefined) raizes[sim.nomes[i]] = d; } catch (e) { quebrou.push({ onde: sim.nomes[i], problema: `salvar() quebrou: ${e.message}` }); } });
  const r = conferirDados(raizes); r.achados.unshift(...quebrou); const j = sim.jogador; if (!Number.isFinite(j.x + j.y + j.z)) r.achados.push({ onde: 'jogador', problema: `posição ${j.x}, ${j.y}, ${j.z}` }); else if (!j.veiculo && sim.mundo.pronto(j.x, j.z) && Number.isNaN(sim.mundo.altura(j.x, j.z, j.k))) r.achados.push({ onde: 'jogador', problema: `sem chão em ${j.x.toFixed(1)}, ${j.z.toFixed(1)}, camada ${j.k}` }); return r;
}
/** Tamanho de tudo que pode crescer sem fim. */
export function medirTamanhos(sim) { const t = { setores: sim.mundo.setores.size, objetos: sim.mundo.objetos.size, blocos_mudados: Object.keys(sim.mundo.diferencas).length, objetos_mudados: 0, serenados: sim.serenados.lista.length, npcs: sim.npcs.lista.length, animais: sim.animais.lista.length, veiculos: sim.veiculos.lista.length, falhas: sim.falhas.length }; for (const b of Object.values(sim.mundo.diferencas)) t.objetos_mudados += Object.keys(b.objetos).length; return t; }
