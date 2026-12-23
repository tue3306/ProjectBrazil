// Esquema de data/itens.json: tudo o que se carrega, come, veste, queima, lê ou conserta. A linguagem dos tipos está em core/dados.js.
const N = 'numero>=0?', B = 'bool?', T = 'texto?';
export const MATERIAIS = ['comida', 'carne', 'vegetal', 'plastico', 'metal', 'tecido', 'quimico', 'madeira', 'vidro', 'borracha', 'papel', 'eletronico', 'ceramica', 'pedra', 'corda', 'couro', 'misto', 'palha', 'cera', 'isopor', 'osso'];
export const SLOTS = ['cabeca', 'olhos', 'rosto', 'pescoco', 'casaco', 'tronco', 'bracos', 'maos', 'dedo', 'pulso', 'ombro', 'costas', 'cintura', 'cintura_roupa', 'pernas', 'canelas', 'pes'];
export default {
  forma: 'mapa',
  campos: {
    nome: 'texto', peso_kg: 'numero>0', volume_l: 'numero>0', etiquetas: 'lista:texto', material: `um:${MATERIAIS.join('|')}?`,
    // comida, bebida e remédio
    kcal: N, validade_dias: 'numero>0?', umidade_critica: 'numero0a1?', calor_critico: 'numero?', agua_l: N, prazer: 'numero?', cafeina: N, calma: N, alcool: N, deixa: 'id:itens?', vazio: 'id:itens?', vem: 'qualquer?',
    // guardar
    recipiente_l: 'numero>0?', recipiente_kg: 'numero>0?', rigido: B, aceita: 'lista:texto?', termica: 'numero0a1?', liquido_l: 'numero>0?', combustivel_l: N,
    // usar
    golpe: 'um:corte|contusao|perfura|fogo|estilingue|flecha?', usos: 'numero>0?', curativo: 'numero0a1?', luz_m: 'numero>0?', pilhas: 'inteiro?', combustivel_luz: T, queima_min: 'numero>0?', calibre: T, municao: T, poe: 'id:moveis?', semente: 'id:cultivos?', lazer: N, conforto: N,
    // vestir
    veste: `um:${SLOTS.join('|')}?`, cores: 'lista:texto?', calor: 'numero0a1?', protege: 'numero0a1?', balistico: 'numero0a1?', filtra: 'numero0a1?', impermeavel: B, seca_chuva: 'numero0a1?', capuz: B, cobre_pernas: B, bolso_l: N, coberta: N, rasga: 'mapa:numero>0?',
    // ler
    texto: T, ensina: 'id:habilidades?', paginas: 'inteiro?',
    // achar
    loot: 'mapa:numero>0?', loot_qtd: 'lista:inteiro?', loot_unico: B, loot_fora: B,
    '*': 'qualquer?',
  },
  extra(d, tudo, erro) {
    const dadas = new Set(); for (const l of Object.values(tudo.loot || {})) for (const f of [l.fontes, l.fundo?.fontes, ...Object.values(l.comodos || {})]) for (const k in f || {}) dadas.add(k);
    for (const [id, i] of Object.entries(d)) {
      if (i.loot && dadas.size) for (const k in i.loot) if (!dadas.has(k)) erro(`${id} › loot`, `nenhum móvel usa o grupo "${k}" (veja loot.json › fontes)`);
      if (i.loot_qtd && !(i.loot_qtd.length === 2 && i.loot_qtd[0] >= 1 && i.loot_qtd[1] >= i.loot_qtd[0])) erro(`${id} › loot_qtd`, 'esperava [de, até]');
      if (i.kcal && !i.validade_dias && !i.etiquetas.includes('podre')) erro(id, 'comida precisa de validade_dias');
      if (i.ensina && !i.paginas) erro(id, 'livro que ensina precisa de paginas');
      if (i.pilhas && !i.etiquetas.some((e) => ['luz', 'radio', 'ferramenta', 'tem_pilha', 'eletronica', 'despertador'].includes(e))) erro(id, 'usa pilha mas não diz para quê (etiqueta luz, radio, ferramenta ou tem_pilha)');
      for (const k in i.rasga || {}) if (!d[k]) erro(`${id} › rasga`, `item que não existe: ${k}`);
      if (i.vem && !(i.liquido_l > 0)) erro(`${id} › vem`, 'só recipiente de líquido vem com alguma coisa dentro');
    }
  },
};
