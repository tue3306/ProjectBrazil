// Esquema de data/balance/raras.json: as doze roupas que existem uma vez só. Quem lê é sim/roupas_raras.js.
const U = 'numero0a1';
export default {
  forma: 'objeto',
  campos: { moveis: 'lista:texto', chance: U, sobe: U, teto: U, folga_dias: 'numero>=0', pecas: 'mapa:qualquer' },
  extra(d, tudo, erro) {
    for (const m of d.moveis || []) if (!tudo.loot?.[m]) erro('moveis', `tabela de saque que não existe: ${m}`);
    for (const [id, p] of Object.entries(d.pecas || {})) {
      if (!tudo.itens?.[id]?.veste) erro(`pecas › ${id}`, 'item que não existe ou não se veste'); if (!(p.peso > 0)) erro(`pecas › ${id}`, 'falta peso'); if (!p.predios?.length) erro(`pecas › ${id}`, 'falta o lugar'); for (const q of p.predios || []) if (!tudo.predios?.[q]) erro(`pecas › ${id}`, `prédio que não existe: ${q}`); if (!Array.isArray(p.regioes)) erro(`pecas › ${id}`, 'regioes tem de ser lista'); for (const [k, v] of Object.entries(p.efeitos || {})) if (!Number.isFinite(v)) erro(`pecas › ${id} › ${k}`, 'efeito tem de ser número');
    }
  },
};
