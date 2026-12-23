// Compara o que está escolhido com o que eu uso no lugar dele: arma com a da mão, roupa com a do corpo, bolsa com a das costas.
// Em palavras ("protege mais, pesa mais"), com sinal na frente: nunca só pela cor.
import { t, el, nomeItem } from './comum.js';
const def = (sim, i) => sim.dados.itens[i?.tipo];
const temE = (d, e) => (d?.etiquetas || []).includes(e);
/** [chave, valor de cada um, quanto precisa mudar para valer a pena dizer, menos é melhor?] */
function medidas(sim, item) {
  const d = def(sim, item), c = item.cond ?? 1; const l = [];
  if (temE(d, 'arma') && !temE(d, 'fogo')) { const a = sim.dados['balance/combate']?.armas?.[item.tipo]; if (a) l.push(['dano', a.dano * (0.6 + c * 0.4), 0.12], ['alcance', a.alcance, 0.1], ['cansa', a.folego, 0.15, true], ['ruido', a.ruido, 0.3, true]); l.push(['estado', c, 0.15]); }
  if (d?.veste) l.push(['protege', (d.protege || 0) * c, 0.12], ['calor', d.calor || 0, 0.15], ['leva', (d.recipiente_l || 0) + (d.bolso_l || 0), 0.12], ['estado', c, 0.15]);
  if (d?.luz_m) l.push(['luz', d.luz_m, 0.1], ['carga', item.carga ?? 1, 0.15]); l.push(['peso', d?.peso_kg || 0, 0.2, true]); return l;
}
/** O que eu uso agora no mesmo papel, ou null. meus: tudo que carrego. */
export function rivalDe(sim, item, meus) {
  const d = def(sim, item), j = sim.jogador; if (!d) return null; let r = null; if (d.veste) r = j.vestindo?.[d.veste]?.tipo ? j.vestindo[d.veste] : null; else if (temE(d, 'arma') && !temE(d, 'fogo')) { const armas = [j.maos.dir, j.maos.esq, ...meus].filter((i) => i && temE(def(sim, i), 'arma') && !temE(def(sim, i), 'fogo') && !temE(def(sim, i), 'arma_leve')); r = armas[0] || null; } else if (d.luz_m) r = meus.find((i) => i !== item && def(sim, i)?.luz_m) || null; return r && r.id !== item.id ? r : null;
}
/** Bloco pronto para a ficha do item, ou null quando não há com o que comparar. */
export function comparacao(sim, item, meus) {
  const outro = rivalDe(sim, item, meus); if (!outro) return null; if (outro.tipo === item.tipo && Math.abs((outro.cond ?? 1) - (item.cond ?? 1)) < 0.1) return el('div.compara', el('h4', t('paineis.compara.com', { nome: nomeItem(sim, outro) })), el('p.fraco', t('paineis.compara.igual')));
  const B = new Map(medidas(sim, outro).map((m) => [m[0], m[1]])), l = []; for (const [k, v, minimo, menos] of medidas(sim, item)) { const w = B.get(k) ?? 0, maior = Math.max(Math.abs(v), Math.abs(w)); if (!maior || Math.abs(v - w) / maior < minimo) continue; const mais = v > w, bom = mais !== !!menos; l.push(el('li', { class: bom ? 'melhor' : 'pior' }, el('i', { 'aria-hidden': 'true' }, bom ? '▲' : '▼'), t(`paineis.compara.${k}.${mais ? 'mais' : 'menos'}`))); }
  return el('div.compara', el('h4', t('paineis.compara.com', { nome: nomeItem(sim, outro) })), l.length ? el('ul', l) : el('p.fraco', t('paineis.compara.igual')));
}
