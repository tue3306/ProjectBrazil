// Esquema de data/partes.json: as 14 partes do corpo. A linguagem dos tipos está explicada em core/dados.js.
const LUGARES = ['cabeca', 'rosto', 'olhos', 'casaco', 'tronco', 'costas', 'cintura', 'maos', 'pernas', 'canelas', 'pes'];
const USOS = ['velocidade', 'forca', 'mira', 'percepcao', 'acao', 'folego'];
export default {
  forma: 'mapa',
  campos: { nome: 'texto', regiao: 'um:cabeca|tronco|braco|mao|coxa|perna|pe', lado: 'um:e|d?', roupa: 'mapa:numero0a1', alvo: 'numero>=0', mordida: 'numero>=0', queda: 'numero>=0', sangra: 'numero>0', dor: 'numero>0', vital: 'numero0a1', usa: 'mapa:numero0a1', membro: 'texto', imobiliza: 'bool', cicatriza: 'numero>0' },
  extra(dados, tudo, erro) {
    for (const id of ['cabeca', 'pescoco', 'torax', 'abdome', 'braco_e', 'braco_d', 'mao_e', 'mao_d', 'coxa_e', 'coxa_d', 'perna_e', 'perna_d', 'pe_e', 'pe_d']) if (!dados[id]) erro(id, 'falta esta parte do corpo');
    for (const [id, p] of Object.entries(dados)) {
      for (const s in p.roupa || {}) if (!LUGARES.includes(s)) erro(`${id} › roupa`, `"${s}" não é lugar de vestir`);
      for (const u in p.usa || {}) if (!USOS.includes(u)) erro(`${id} › usa`, `"${u}" não é uma capacidade`);
      if (/_[ed]$/.test(id) && p.lado !== id.slice(-1)) erro(`${id} › lado`, 'não bate com o id');
    }
  },
};
