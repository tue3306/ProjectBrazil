// Esquema de data/veiculos.json: medidas em metros, massa em kg, força em newtons, potência em kW, velocidade em m/s.
const PORTAS = ['esq', 'dir', 'tras', 'aberto'];
export const LINHA = {
  nome: 'texto', classe: 'um:carro|pesado|moto|bicicleta|carroca|barco|trator', conjunto: 'texto', comp: 'numero>0', larg: 'numero>0', alto: 'numero>0', eixo_d: 'numero', eixo_t: 'numero', bitola: 'numero>=0', roda_r: 'numero>=0', guidao: 'numero>0?', varal: 'numero>0?',
  massa: 'numero>0', forca: 'numero>0', potencia: 'numero>0', vmax: 'numero>0', re: 'numero>0', marchas: 'inteiro', esterco: 'numero>0', freio: 'numero>0', tracao: 'numero0a1', aderencia: 'numero>0', sobe: 'numero>=0', rampa: 'numero>=0', vau: 'numero>=0',
  combustiveis: 'lista:um:gasolina|etanol|diesel', tanque_l: 'numero>=0', consumo_l_min: 'numero>=0', som: 'numero>0', lataria: 'numero>0', /* quanto a pancada de fora não passa (1 = zumbi não quebra nem alcança) */ blindado: 'numero0a1?', /* quanto a frente protege quem atropela */ frente: 'numero0a1?', /* pneu largo: quanto não afunda em areia e lama */ flutua: 'numero0a1?', /* porta de cofre atrás */ cofre: 'bool?', /* farol de busca no teto */ busca: 'bool?', fechado: 'numero0a1', escondido: 'numero0a1', bancos: 'lista', assento: 'numero>=0',
  carga: { vol: 'numero>0', kg: 'numero>0', onde: 'um:tras|cacamba|bau|dentro|caixa|cesto', aberta: 'bool?' }, loot: 'texto', conforto: 'numero0a1', moradia: 'bool?', faroleste: 'numero>=0?', curva: 'numero>0?', mao: 'numero>0?', gira: 'numero>0?', tomba: 'numero>0?', sirene: 'bool?', pedal: 'bool?', remo: 'bool?', animal: 'texto?', empurra: 'bool', cores: 'lista:texto', peso_sorte: 'numero>0',
};
export default { forma: 'mapa', campos: LINHA, extra(d, tudo, erro) {
  const b = tudo['balance/veiculos'];
  for (const [id, m] of Object.entries(d)) {
    if (!m.bancos?.length) erro(id, 'precisa de pelo menos um banco'); for (const [i, l] of (m.bancos || []).entries()) { if (!Number.isFinite(l.dx) || !Number.isFinite(l.dz)) erro(`${id} › bancos ${i}`, 'falta dx ou dz'); if (!PORTAS.includes(l.porta)) erro(`${id} › bancos ${i}`, `porta deve ser ${PORTAS.join(', ')}`); if (Math.abs(l.dx) > m.larg / 2 || Math.abs(l.dz) > m.comp / 2) erro(`${id} › bancos ${i}`, 'banco fora da lataria'); }
    if (!(m.comp > m.larg)) erro(id, 'comprimento menor que a largura'); if (m.combustiveis?.length && !(m.tanque_l > 0)) erro(id, 'usa combustível e não tem tanque'); if (!m.cores?.every((c) => /^#[0-9a-f]{6}$/i.test(c))) erro(`${id} › cores`, 'cada cor é #rrggbb');
    if (b?.conjuntos && !b.conjuntos[m.conjunto]) erro(`${id} › conjunto`, `não existe em balance/veiculos.json: ${m.conjunto}`); if (b?.malas && !b.malas[m.loot]) erro(`${id} › loot`, `não existe em balance/veiculos.json › malas: ${m.loot}`);
  }
} };
