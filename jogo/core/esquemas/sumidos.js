// Esquema de data/sumidos.json: nomes que formam a lista de desaparecidos lida no rádio. Combinação livre, nenhuma pessoa real.
export default { forma: 'objeto', campos: { f: 'lista:texto', m: 'lista:texto', sobrenomes: 'lista:texto' }, extra(d, tudo, erro) { for (const c of ['f', 'm', 'sobrenomes']) if (new Set(d[c]).size !== d[c].length) erro(c, 'nome repetido'); } };
