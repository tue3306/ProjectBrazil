// Esquema de data/moveis.json: tudo o que ocupa lugar no mapa.
export default { forma: 'mapa', campos: {
  nome: 'texto', tam: 'lista:inteiro', alto: 'numero>=0', vida: 'numero>0', material: 'texto', solido: 'bool?', quebra: 'bool?', vaza: 'bool?', pula: 'bool?', visto: 'numero>0?',
  recipiente: 'qualquer?', marcas: 'lista:texto?', conforto: 'numero>=0?', watts: 'numero>=0?', calor: 'texto?', coleta_l: 'numero>=0?', reserva_l: 'numero>=0?', seca: 'numero>=0?', peso_kg: 'numero>=0?', devolve: 'mapa:numero?',
}, extra(d, tudo, erro) { for (const [id, m] of Object.entries(d)) { if (m.tam?.length !== 2) erro(id, 'tam precisa de 2 números'); if (m.recipiente && !(m.recipiente.vol > 0)) erro(`${id} › recipiente`, 'falta vol maior que 0'); } } };
