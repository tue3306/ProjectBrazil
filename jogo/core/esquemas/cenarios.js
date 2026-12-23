// Cenas montadas pelo diretor de cenários (sim/cenarios.js). comp e larg em metros: o retângulo que precisa estar livre.
const CLASSES = ['cidade', 'favela', 'praia', 'campo', 'mata', 'estrada'];
export default {
  forma: 'mapa',
  campos: { familia: 'texto', onde: 'um:rua|porta|quintal|laje|mato|beira|praia', peso: 'numero>0', classes: 'lista:texto', comp: 'numero>0', larg: 'numero>0', forca: 'inteiro', terra: 'bool?', predios: 'texto?', estados: 'lista:texto?', regioes: 'lista:texto?', fora: 'lista:texto?', dia_min: 'inteiro?', dia_max: 'inteiro?', horas: 'lista:numero?', vezes: 'inteiro?', faixas: 'mapa:numero?', longe_de_casa: 'numero>=0?', igual: 'texto?', tom: 'texto?' },
  extra(d, tudo, erro) {
    for (const [id, c] of Object.entries(d)) {
      for (const q of c.classes || []) if (!CLASSES.includes(q)) erro(`${id} › classes`, `não existe: ${q}`); for (const q of [...(c.regioes || []), ...(c.fora || [])]) if (tudo.regioes && !Object.hasOwn(tudo.regioes, q)) erro(`${id} › regioes`, `região que não existe: ${q}`);
      if (c.onde === 'porta' && !c.predios) erro(id, 'cena de porta precisa de predios'); if (c.igual && !d[c.igual]) erro(`${id} › igual`, `cena que não existe: ${c.igual}`); if (![0, 1, 2].includes(c.forca)) erro(`${id} › forca`, 'esperava 0 (leve), 1 ou 2 (forte)');
    }
  },
};
