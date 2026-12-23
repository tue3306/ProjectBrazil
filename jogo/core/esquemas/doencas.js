// Esquema de data/doencas.json: o que se pega, de onde vem e como passa. A linguagem dos tipos está explicada em core/dados.js.
const PAR = (v) => Array.isArray(v) && v.length === 2 && v[0] <= v[1];
export default {
  forma: 'mapa',
  campos: { nome: 'texto', incubacao_h: 'lista:numero>=0', duracao_h: 'lista:numero>0', sintomas: 'mapa:numero0a1', seca: 'numero>=0', letal: 'numero>=0', cuida: 'mapa:numero0a1', imune_h: 'numero>=0', remedios: 'lista:texto', origem: 'um:mosquito|enxurrada|agua|quimica|ferida|frio|calor|bicho', sangra: 'numero0a1?', piora: 'qualquer?' },
  extra(dados, tudo, erro) {
    for (const [id, d] of Object.entries(dados)) {
      if (!PAR(d.incubacao_h)) erro(`${id} › incubacao_h`, 'esperava [mínimo, máximo]'); if (!PAR(d.duracao_h)) erro(`${id} › duracao_h`, 'esperava [mínimo, máximo]');
      if (d.piora && (!dados[d.piora.para] || !(d.piora.chance >= 0 && d.piora.chance <= 1))) erro(`${id} › piora`, 'esperava { para: id de doença, chance: 0 a 1 }');
      if (d.letal > 0 && !Object.keys(d.cuida || {}).length) erro(`${id} › cuida`, 'pode matar, mas não há nada que ajude');
    }
  },
};
