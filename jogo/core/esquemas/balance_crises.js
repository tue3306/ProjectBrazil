// Esquema de data/balance/crises.json. tipos: um por surto de balance/colapso.json. antes e marcas: [cena de sim/crises_cenas.js, quantas por quadra de 128 m, onde].
const ONDE = ['rua', 'beira', 'verde', 'casa', 'trilho', 'mar'], CAMPOS = ['radio', 'turva', 'pressao', 'umidade', 'preco', 'medo', 'mosquito', 'apaga', 'clima', 'antes', 'marcas'];
export default { forma: 'objeto', campos: {
  por_vez: 'inteiro', sobra: 'numero0a1', sobra_dias: 'numero>0', agua: { turva_max: 'numero0a1', suja_de: 'numero0a1' }, sal: { seca: 'numero0a1' }, ressaca: { ate_m: 'numero' },
  sirene: { cada_s: 'numero>0', alcance_m: 'numero>0', corta_s: 'numero>0' }, sino: { puxa_s: 'numero>0', toques: 'inteiro', cada_s: 'numero>0', espera_min: 'numero>0', perto_m: 'numero>0' }, trem: { gente: 'inteiro' }, decadencia: { degraus: 'inteiro', divide: 'numero>0', faixas: 'lista:qualquer' }, tipos: 'mapa:qualquer',
}, extra(d, tudo, erro) {
  const peca = (onde, l) => { for (const q of l || []) if (!Array.isArray(q) || typeof q[0] !== 'string' || !(q[1] > 0) || (q[2] && !ONDE.includes(q[2]))) erro(onde, `peça precisa ser [cena, quantas, onde]: ${JSON.stringify(q)}`); };
  for (const [id, q] of Object.entries(d.tipos || {})) { if (tudo['balance/colapso'] && !Object.hasOwn(tudo['balance/colapso'].surtos, id)) erro(`tipos › ${id}`, 'não existe em balance/colapso › surtos'); for (const c of Object.keys(q)) if (!CAMPOS.includes(c)) erro(`tipos › ${id}`, `campo desconhecido: ${c}`); if (q.radio && tudo.radio && !Object.hasOwn(tudo.radio, q.radio)) erro(`tipos › ${id}`, `estação que não existe: ${q.radio}`); peca(`tipos › ${id} › antes`, q.antes); peca(`tipos › ${id} › marcas`, q.marcas); }
  for (const id of Object.keys(tudo['balance/colapso']?.surtos || {})) if (!d.tipos?.[id]) erro('tipos', `falta o surto ${id}`); (d.decadencia?.faixas || []).forEach((l, i) => peca(`decadencia › faixa ${i + 1}`, l));
} };
