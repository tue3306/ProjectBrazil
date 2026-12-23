// Onde costuma haver uma coisa: conta feita sobre as mesmas tabelas que enchem os móveis (loot.json e itens.json › loot).
// Só diz o tipo de lugar ("caixote na garagem"), nunca um ponto do mapa: a pessoa sabe onde se guarda prego, não onde há prego hoje.
import { t, temTexto } from '../core/texto.js';
import { opcao, opcoesDo } from './oficio_comum.js';

const memorias = new WeakMap();
/** Móvel que representa cada tabela; quem não ajuda a achar nada (tambor vazio, corpo) fica fora. */
const FORA = new Set(['vazio', 'corpo', 'mala', 'mochila', 'entulho', 'barco', 'panela', 'ninho', 'altar', 'cocho']);
function memoria(dados) {
  let m = memorias.get(dados); if (m) return m; const grupos = {}, tabelas = new Map(), etiquetas = new Map(); for (const [id, d] of Object.entries(dados.itens)) { for (const [g, p] of Object.entries(d.loot || {})) { const G = (grupos[g] ??= { soma: 0, itens: {} }); G.itens[id] = p; G.soma += p; } for (const e of d.etiquetas || []) { let l = etiquetas.get(e); if (!l) etiquetas.set(e, (l = [])); l.push(id); } }
  for (const [id, d] of Object.entries(dados.moveis)) { const c = dados.loot[id] ? id : d.recipiente?.loot; if (c && dados.loot[c] && !FORA.has(c) && !tabelas.has(c)) tabelas.set(c, d.nome); }
  m = { grupos, tabelas, etiquetas, feitos: new Map(), receitas: null }; memorias.set(dados, m); return m;
}
const chance = (G, fontes, tipos) => { let soma = 0, v = 0; for (const [g, p] of Object.entries(fontes)) { soma += p; const q = G[g]; if (q) for (const id of tipos) if (q.itens[id]) v += (p * q.itens[id]) / q.soma; } return soma ? v / soma : 0; };
/** Tipos de item que servem para um pedido: 'prego', '#faca', 'tabua|sarrafo' ou o próprio tipo. Só os primeiros de cada etiqueta contam. */
function tiposDe(dados, m, id, etiqueta) { if (!etiqueta && dados.itens[id]) return [id]; return m.etiquetas.get(id) || []; }
/** O que toda casa tem: quem está começando procura primeiro na cozinha e no quarto. */
const EM_CASA = new Set(['cozinha', 'cozinha_seco', 'geladeira', 'pia', 'guarda_roupa', 'comoda', 'criado_mudo', 'estante', 'escritorio', 'banheiro', 'sala', 'caixa', 'roupa_suja', 'forno']), COMODO_DE_CASA = new Set(['quarto', 'cozinha', 'garagem', 'area_servico', 'quarto_crianca', 'escritorio']);
/** Lugares (até n) para uma lista de tipos: um de casa, se houver, e depois os mais prováveis. */
function lugares(dados, m, tipos, n) {
  const l = []; for (const [c, nomeC] of m.tabelas) {
    const T = dados.loot[c], r = ((T.rolos?.[0] ?? 1) + (T.rolos?.[1] ?? 2)) / 2 * (1 - (T.vazio ?? 0)), nome = minusculo(t(nomeC)), por = (v, onde, casa) => { if (v > 0.012) l.push({ v: Math.min(v, 0.5), casa, movel: c, texto: onde ? `${nome} ${t(`paineis.onde.em.${onde}`)}` : nome }); };
    const base = chance(m.grupos, T.fontes || {}, tipos) * r; por(base, '', EM_CASA.has(c)); if (/ de /.test(nome)) continue; for (const [q, f] of Object.entries(T.comodos || {})) { const v = chance(m.grupos, f, tipos) * r; if (v > base * 1.6 && temTexto(`paineis.onde.em.${q}`)) por(v, q, EM_CASA.has(c) && COMODO_DE_CASA.has(q)); }
  }
  l.sort((a, b) => b.v - a.v); const casa = l.find((x) => x.casa), fica = casa ? [casa] : []; for (const x of l) if (fica.length < n && x.v > l[0].v * 0.22 && !fica.some((y) => y.movel === x.movel)) fica.push(x); return fica.map((x) => x.texto);
}
const minusculo = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const junta = (l) => (l.length < 2 ? l[0] : `${l.slice(0, -1).join(', ')} ${t('oficio.ou')} ${l[l.length - 1]}`);
/** Frase pronta para a tela, ou '' quando não há o que dizer. pedidos: ['prego', '#faca', '~gasolina'...] */
export function ondeCostuma(dados, pedidos) {
  const m = memoria(dados), chave = pedidos.join('|'); let f = m.feitos.get(chave); if (f !== undefined) return f; f = '';
  if (pedidos.includes('agua') || pedidos.includes('~agua')) f = t('paineis.onde.agua'); else if (pedidos.some((p) => /^~(gasolina|diesel|alcool|etanol)$/.test(p))) f = t('paineis.onde.combustivel');
  else {
    const tipos = [...new Set(pedidos.flatMap((p) => tiposDe(dados, m, p.replace(/^[#~]/, ''), p[0] === '#')))]; const partes = []; if (tipos.length) { const l = lugares(dados, m, tipos, 3); if (l.length) partes.push(t('paineis.onde.costuma', { onde: junta(l) })); }
    const D = dados['balance/oficio'].desmontar, de = ['madeira', 'metal', 'tecido', 'eletrico'].find((x) => tipos.some((id) => D[x]?.volta?.[id])); if (de) partes.push(t(`paineis.onde.desmontar_${de}`)); if (tipos.includes('lenha')) partes.push(t('paineis.onde.mato'));
    if (!partes.length) { const r = Object.values(dados.receitas).find((x) => tipos.includes(x.resultado)); if (r) partes.push(t('paineis.onde.fazer', { nome: minusculo(t(r.nome)) })); } f = partes.join(' ');
  }
  m.feitos.set(chave, f); return f;
}
/** Nomes curtos de lugar (chaves de texto em ensino.lugar) para o cartão da tela: { lugares: ['oficina', 'garagem'], raro }. As tabelas são as mesmas; `mapa` diz que tabela é de qual lugar, e o porta-malas entra pelas malas dos carros. */
export function ondeFica(dados, mapa, pedidos, n = 3) {
  const m = memoria(dados), chave = `curto:${n}:${pedidos.join('|')}`; let f = m.feitos.get(chave); if (f) return f; const tipos = [...new Set(pedidos.flatMap((p) => tiposDe(dados, m, p.replace(/^[#~]/, ''), p[0] === '#')))], l = [];
  for (const [lugar, tabelas] of Object.entries(mapa)) { let v = 0; for (const c of tabelas) { const T = dados.loot[c]; if (T) v = Math.max(v, chance(m.grupos, T.fontes || {}, tipos) * (((T.rolos?.[0] ?? 1) + (T.rolos?.[1] ?? 2)) / 2 || 1) * (1 - (T.vazio ?? 0))); } if (v > 0) l.push({ lugar, v }); }
  const malas = Object.values(dados['balance/veiculos'].malas || {}).filter((q) => q?.tabela); let mala = 0; for (const q of malas) { const soma = Object.values(q.tabela).reduce((a, b) => a + b, 0) || 1; mala += (tipos.reduce((a, id) => a + (q.tabela[id] || 0), 0) / soma) * ((q.sorteios[0] + q.sorteios[1]) / 2); } if (mala > 0) l.push({ lugar: 'porta_malas', v: mala / malas.length });
  l.sort((a, b) => b.v - a.v); f = { lugares: l.filter((x) => x.v > l[0].v * 0.25).slice(0, n).map((x) => x.lugar), raro: !l.length || l[0].v < 0.015, v: l[0]?.v || 0 }; m.feitos.set(chave, f); return f;
}
/** Uma linha de "o que precisa" de fabricar ou cozinhar. */
export const ondeDoPapel = (dados, receita, papel) => { if (papel === 'agua') return ondeCostuma(dados, ['agua']); const p = dados.receitas[receita]?.papeis?.find((x) => x.papel === papel); return p ? ondeCostuma(dados, opcoesDo(dados, p).slice(0, 4).map((o) => (o.modo === 'id' ? o.id : o.modo === 'etiqueta' ? `#${o.id}` : `~${o.id}`))) : ''; };
/** Uma linha de ferramenta: '#faca|#facao'. */
export const ondeDaFerramenta = (dados, linha) => ondeCostuma(dados, linha.split('|').slice(0, 3).map((s) => { const o = opcao(s); return o.modo === 'id' ? o.id : `#${o.id}`; }));
/** Material ou ferramenta de obra: 'tabua|sarrafo', em que cada nome é um item ou uma etiqueta. */
export const ondeDaObra = (dados, chave) => ondeCostuma(dados, chave.split('|').slice(0, 3).map((x) => (dados.itens[x] || x === 'agua' ? x : `#${x}`)));
