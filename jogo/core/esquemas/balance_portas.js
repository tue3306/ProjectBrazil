// Esquema de data/balance/portas.json: quanto cada porta aguenta e o que cada jeito de forçar custa. Quem lê é sim/portas_forcar.js.
const U = 'numero0a1', Z = 'numero>=0', P = 'numero>0';
export default {
  forma: 'objeto',
  campos: { notas: 'texto', alcance_m: P, classes: 'mapa:qualquer', jeitos: 'mapa:qualquer', carga: { por_s: P, pavio_s: P, forca: U, ruido: P, longe_m: P }, ajuda: { raio_m: P, soma: Z, maximo: P }, contra: { raio_m: P, tira: U, minimo: U }, folego_minimo: U, dano_folha: 'mapa:qualquer', alarme: { chance: U, dura_s: P, cada_s: P, ruido: P, mudo: 'lista:texto', predios: 'lista:texto' } },
  extra(d, tudo, erro) {
    for (const [c, q] of Object.entries(d.classes || {})) { if (!(q.fecho > 0)) erro(`classes › ${c}`, 'falta a força do fecho'); for (const p of q.tipos || []) if (!tudo.moveis?.[p]) erro(`classes › ${c}`, `porta que não existe: ${p}`); }
    for (const [j, q] of Object.entries(d.jeitos || {})) { if (!(q.s > 0) || !(q.ruido >= 0)) erro(`jeitos › ${j}`, 'falta tempo ou barulho'); for (const c of Object.keys(q.tira || q.chance || {})) if (!d.classes?.[c]) erro(`jeitos › ${j}`, `classe que não existe: ${c}`); }
    for (const j of d.alarme?.mudo || []) if (!d.jeitos?.[j]) erro('alarme › mudo', `jeito que não existe: ${j}`);
  },
};
