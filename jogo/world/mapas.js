// Dados do mapa por versão. Linha com "mapa": 1 ou 2 só vale naquela versão; sem o campo, vale nas duas.
// Mundo novo nasce na versão atual (MAPA); mundo salvo antes dela continua na sua, com os lugares onde sempre estiveram.
import { MAPA } from './tabelas.js';
const crus = new WeakMap(), feitos = new WeakMap(), quais = new WeakMap(); const serve = (l, v) => l?.mapa === undefined || l.mapa === v;
/** "mapa_2": { ... } numa linha troca aqueles campos só naquela versão. */
const linha = (l, v) => { if (!l?.mapa_1 && !l?.mapa_2) return l; const { mapa_1, mapa_2, ...resto } = l; return { ...resto, ...((v === 1 ? mapa_1 : mapa_2) || {}) }; };
const linhas = (o, v) => Object.fromEntries(Object.entries(o).filter(([, l]) => serve(l, v)).map(([id, l]) => [id, linha(l, v)]));
/** Os mesmos dados, só com o que existe na versão v do mapa. Aceita dados crus ou já filtrados; a mesma entrada devolve sempre o mesmo objeto.
 * Cópia solta perde os dados crus: para trocar um campo e ainda pedir o mapa 1, copie { ...dadosCrus(dados) }, nunca { ...dados }. A prova é tests/mapa/mapa1.js. */
export function dadosDoMapa(dados, v = MAPA) {
  const cru = crus.get(dados) ?? dados; let g = feitos.get(cru); if (!g) feitos.set(cru, (g = {})); if (g[v]) return g[v]; const d = { ...cru };
  if (cru.vias) d.vias = linhas(cru.vias, v); if (cru.regioes) d.regioes = Object.fromEntries(Object.entries(cru.regioes).map(([id, r]) => [id, { ...r, inicios: (r.inicios || []).filter((l) => serve(l, v)).map((l) => linha(l, v)), lugares: (r.lugares || []).filter((l) => serve(l, v)).map((l) => linha(l, v)) }]));
  if (cru.lugares) { const { grade_1: antiga, ...resto } = cru.lugares; d.lugares = { ...resto, grade: v === 1 && antiga ? antiga : cru.lugares.grade, bairros: linhas(cru.lugares.bairros || {}, v) }; }
  const frota = cru['balance/veiculos']?.nascer?.frota; if (frota?.especiais) d['balance/veiculos'] = { ...cru['balance/veiculos'], nascer: { ...cru['balance/veiculos'].nascer, frota: { ...frota, especiais: frota.especiais.filter((l) => serve(l, v)).map((l) => linha(l, v)) } } };
  if (cru.grupos?.grupos) d.grupos = { ...cru.grupos, grupos: linhas(cru.grupos.grupos, v), pontos: linhas(cru.grupos.pontos || {}, v) }; if (cru.objetivos) d.objetivos = Object.fromEntries(Object.entries(cru.objetivos).map(([id, o]) => [id, o?.lugares ? { ...o, lugares: o.lugares.filter((l) => serve(l, v)).map((l) => linha(l, v)) } : o]));
  if (cru.npcs?.elenco) d.npcs = { ...cru.npcs, elenco: linhas(cru.npcs.elenco, v) };
  if (cru.blocos) { const { regiao_1: r, relevo_1: h, ...resto } = cru.blocos; d.blocos = v === 1 && r ? { regiao: [...r, ...resto.regiao.slice(r.length)], relevo: [...h, ...resto.relevo.slice(h.length)] } : resto; } /* regiao_1 e relevo_1 vêm inteiros: a enseada também mudou o sul */
  crus.set(d, cru); quais.set(d, v); return (g[v] = d);
}
/** De que versão do mapa são estes dados: o que nasce diferente no mapa novo pergunta aqui, para o mundo antigo continuar igual. */
export const versaoDe = (dados) => quais.get(dados) ?? MAPA;
/** Tudo o que está nos arquivos, com as linhas das duas versões. */
export const dadosCrus = (dados) => crus.get(dados) ?? dados;
