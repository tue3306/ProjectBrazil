// Esquema de data/ferimentos.json: os 10 tipos de ferimento. A linguagem dos tipos está explicada em core/dados.js.
export default {
  forma: 'mapa',
  campos: { nome: 'texto', sangra: 'numero>=0', estanca: 'numero>0', dor: 'numero>=0', horas: 'numero>0', sujeira: 'numero0a1', infecta: 'numero>=0', roupa: 'numero>=0', choque: 'numero>=0', abre: 'bool', fecha: 'bool', fura: 'bool', cicatriz: 'numero>=0', metodos: 'lista:um:estancar|limpar|pomada|curativo|costurar|imobilizar|tirar_corpo', costura: 'numero0a1?', poca: 'numero0a1', tetano: 'numero>=0?', perdeAgua: 'numero>=0?', exige: 'texto?', pesaAoUsar: 'numero>=0?' },
  extra(dados, tudo, erro) { for (const [id, f] of Object.entries(dados)) { if (f.metodos?.includes('costurar') && f.costura === undefined) erro(id, 'pode costurar, mas falta "costura" (a partir de que gravidade)'); if (f.exige && !f.metodos.includes(f.exige)) erro(id, `exige "${f.exige}", que não está em metodos`); } },
};
