// Esquema de data/vivos.json: as peças de cada acontecimento vivo novo (sim/vivos_*.js). Peso, hora e região ficam em data/eventos.json.
export default {
  forma: 'mapa', campos: { familia: 'texto', som: 'texto?', alcance: 'numero>0?', cada_s: 'numero>0?', onde: 'um:rua|porta|predio|dentro?', predios: 'lista:texto?', comodo: 'texto?', comp: 'numero>0?', larg: 'numero>0?', pecas: 'lista?', mexe: 'texto?', cerco: 'lista:numero?', quem: 'mapa:numero?', solto: 'lista?', premio: 'lista?', carro: 'lista:texto?', traje: 'texto?', fala: 'bool?' },
  extra(d, tudo, erro) {
    for (const [id, e] of Object.entries(d)) { if (tudo.eventos && !tudo.eventos[id]) erro(id, 'falta a entrada em data/eventos.json'); if (e.som && tudo.sons && !tudo.sons[e.som]) erro(`${id} › som`, `não existe: ${e.som}`); for (const [i] of e.pecas || []) if (tudo.moveis && !tudo.moveis[i]) erro(`${id} › pecas`, `móvel que não existe: ${i}`); for (const [i] of e.premio || []) if (tudo.itens && !tudo.itens[i]) erro(`${id} › premio`, `item que não existe: ${i}`); for (const p of e.predios || []) if (tudo.predios && !tudo.predios[p]) erro(`${id} › predios`, `prédio que não existe: ${p}`); if (e.mexe && !(e.pecas || []).some(([i]) => i === e.mexe)) erro(`${id} › mexe`, 'tem de ser uma das peças'); }
  },
};
