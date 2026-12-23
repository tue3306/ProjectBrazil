// Esquema de data/balance/aeroporto.json: força em partes, esteira, som, cofres, o sinaleiro, a cabine, a escola e a pista.
const CIRCUITOS = ['saguao', 'embarque', 'esteira', 'som', 'pista'];
export default {
  forma: 'objeto',
  campos: { notas: 'texto?', hangares: 'mapa:numero>0', sirene: 'mapa:numero>0', decolagem: 'mapa:qualquer', voo_longo: 'mapa:qualquer', forca: 'mapa:qualquer', esteira: 'mapa:numero>0', som: 'mapa:numero>0', detector: 'mapa:numero>0', raiox: 'mapa:numero>0', radar: 'mapa:numero>0', caminhao: 'mapa:numero>0', voo1187: 'mapa:numero>0', entrada: 'mapa:qualquer', cofre: 'mapa:numero>0', guardados: 'mapa:qualquer', escolhas: 'mapa:qualquer', senhas: 'mapa:texto', pistas: 'mapa:texto', cabine: 'mapa:qualquer', sinaleiro: 'mapa:qualquer', escola: 'mapa:numero>0', pista: 'mapa:numero>0', gente: 'mapa:qualquer' },
  extra(d, tudo, erro) {
    for (const c of CIRCUITOS) if (!(d.forca?.peso?.[c] > 0)) erro(`forca › peso › ${c}`, 'falta o peso deste circuito');
    for (const [id, l] of Object.entries(d.guardados || {})) for (const g of Array.isArray(l) ? l : []) { if (!Array.isArray(g) || !tudo.itens?.[g[0]]) erro(`guardados › ${id}`, `item que não existe: ${g?.[0]}`); else if (!(g[1] > 0 && g[1] <= 1) || !(g[2] >= 1)) erro(`guardados › ${id} › ${g[0]}`, 'esperava [item, chance de 0 a 1, quantidade]'); }
    for (const id of Object.keys(d.escolhas || {})) if (!d.pistas?.[id]) erro(`pistas › ${id}`, 'falta o texto que dá a pista deste cofre');
    for (const [id, D] of Object.entries(d.voo_longo?.destinos || {})) { if (!(D.litros > 0) || !(D.dura_min > 0)) erro(`voo_longo › destinos › ${id}`, 'esperava litros e dura_min maiores que zero'); for (const g of D.traz || []) if (!tudo.itens?.[g[0]]) erro(`voo_longo › destinos › ${id} › traz`, `item que não existe: ${g[0]}`); }
    if ((d.sinaleiro?.zona || []).length !== 4) erro('sinaleiro › zona', 'esperava [x0, z0, x1, z1]');
  },
};
