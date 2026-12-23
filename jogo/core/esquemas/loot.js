// Esquema de data/loot.json: o que cada móvel guarda. Primeiro vale a linha com o id do móvel; sem ela, a do campo recipiente.loot de moveis.json.
// farto: sala que ninguém conseguiu abrir sente menos a escassez da dificuldade (expoente sobre ela; 1 ou sem o campo = igual a tudo). quanto: { item: [de, até] } troca o loot_qtd dos itens de `certo`.
// fontes: { grupo: peso }. Quais itens formam cada grupo está em itens.json › loot. comodos: troca as fontes naquele cômodo. fundo: o que só aparece revirando.
export default {
  forma: 'mapa',
  campos: { rolos: 'lista:inteiro', vazio: 'numero0a1', fontes: 'mapa:numero>0', comodos: 'mapa:mapa:numero>0?', fundo: 'qualquer?', certo: 'mapa:numero0a1?', sujo: 'bool?', tranca: 'numero0a1?', regenera_dias: 'numero>0?', meses: 'lista:inteiro?', historias: 'qualquer?', farto: 'numero0a1?', quanto: 'mapa:lista:inteiro?' },
  extra(d, tudo, erro) {
    const tem = new Set(); for (const i of Object.values(tudo.itens || {})) for (const k in i.loot || {}) tem.add(k); const ver = (onde, f) => { for (const k in f || {}) if (!tem.has(k)) erro(onde, `nenhum item está no grupo "${k}" (veja itens.json › loot)`); };
    for (const [id, l] of Object.entries(d)) { if (l.rolos?.length !== 2 || l.rolos[1] < l.rolos[0]) erro(`${id} › rolos`, 'esperava [de, até]'); ver(`${id} › fontes`, l.fontes); for (const c in l.comodos || {}) ver(`${id} › comodos › ${c}`, l.comodos[c]); for (const h of l.historias?.l || []) { if (!h.id || !(h.peso > 0) || !h.itens?.length) erro(`${id} › historias`, 'cada cena precisa de id, peso e itens'); for (const q of h.itens || []) if (!tudo.itens?.[q.t]) erro(`${id} › historias › ${h.id}`, `item que não existe: ${q.t}`); }
      for (const i in l.certo || {}) if (!tudo.itens?.[i]) erro(`${id} › certo › ${i}`, 'não existe em itens.json'); if (l.fundo) { ver(`${id} › fundo`, l.fundo.fontes); if (l.fundo.rolos?.length !== 2) erro(`${id} › fundo`, 'falta rolos: [de, até]'); } }
    for (const [id, m] of Object.entries(tudo.moveis || {})) if (m.recipiente && !d[id] && !d[m.recipiente.loot]) erro(m.recipiente.loot || id, `moveis.json › ${id} usa esta tabela e ela não existe`);
  },
};
