// Esquema de data/cultivos.json: uma linha por planta de horta. A linguagem dos tipos está explicada em core/dados.js.
export const DOENCAS_PLANTA = ['ferrugem', 'requeima', 'oidio', 'podridao', 'gota'], PRAGAS = ['lagarta', 'pulgao', 'formiga', 'caracol'];
export default { forma: 'mapa', campos: {
  nome: 'texto', artigo: 'um:o|a|os|as', sementes: 'lista:id:itens', dias: 'numero>0', porte_m: 'numero>0',
  meses: { planalto: 'lista:inteiro', serra: 'lista:inteiro', litoral: 'lista:inteiro' }, temp: { min: 'numero', bom: 'lista:numero', max: 'numero' },
  agua: { gasto_dia: 'numero>0', seca: 'numero0a1', sofre_alagado: 'numero>=0' }, luz: 'numero0a1', solo: { acidez_max: 'numero0a1', fome: 'numero' },
  raiz: 'inteiro', sombra: 'numero0a1', espaco: 'inteiro', cobre_chao: 'bool?', espanta: 'bool?', recipientes: 'lista:um:canteiro|pneu|balde',
  colhe: 'mapa:qualquer', seco: 'mapa:qualquer?', brava: 'qualquer?', perene: 'mapa:numero?', volta: 'qualquer?', maduro_dias: 'numero>0', colher_min: 'numero>0', doencas: 'mapa:numero', pragas: 'mapa:numero', bichos: 'mapa:numero',
}, extra(d, tudo, erro) {
  for (const [id, c] of Object.entries(d)) {
    if (c.temp?.bom?.length !== 2 || !(c.temp.min < c.temp.bom[0] && c.temp.bom[0] < c.temp.bom[1] && c.temp.bom[1] < c.temp.max)) erro(`${id} › temp`, 'min < bom[0] < bom[1] < max');
    for (const m of ['planalto', 'serra', 'litoral']) for (const n of c.meses?.[m] || []) if (n < 1 || n > 12) erro(`${id} › meses › ${m}`, `mês inválido: ${n}`);
    for (const g of ['colhe', 'seco']) for (const [i, q] of Object.entries(c[g] || {})) { if (tudo.itens && !tudo.itens[i]) erro(`${id} › ${g} › ${i}`, 'item que não existe em itens.json'); if (!Array.isArray(q) || q.length !== 2 || q[0] > q[1]) erro(`${id} › ${g} › ${i}`, 'precisa de [mínimo, máximo]'); }
    for (const [campo, alvo] of [['volta', c.volta?.item], ['brava', c.brava?.item]]) if (alvo && tudo.itens && !tudo.itens[alvo]) erro(`${id} › ${campo}`, `item que não existe: ${alvo}`);
    for (const p in c.doencas || {}) if (!DOENCAS_PLANTA.includes(p)) erro(`${id} › doencas`, `doença desconhecida: ${p}`); for (const p in c.pragas || {}) if (!PRAGAS.includes(p)) erro(`${id} › pragas`, `praga desconhecida: ${p}`);
    for (const b in c.bichos || {}) if (tudo.animais && !tudo.animais[b]) erro(`${id} › bichos`, `animal desconhecido: ${b}`);
    if (c.perene && !(c.perene.colheitas > 0 && c.perene.dias > 0)) erro(`${id} › perene`, 'precisa de colheitas e dias');
  }
} };
