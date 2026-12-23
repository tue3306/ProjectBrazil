// Esquema de data/balance/lume.json: luz que se carrega, círculo de ar seco da fogueira, roda de conversa e fogo de rua. Quem lê é sim/lume.js e os lume_*.js.
const U = 'numero0a1', Z = 'numero>=0', P = 'numero>0', L = 'lista:texto', F = 'lista:numero', Q = 'qualquer';
const MODOS = new Set(['feixe', 'fogo', 'vela', 'lampiao', 'lampada', 'quimica']);
export default {
  forma: 'objeto',
  campos: {
    notas: 'texto',
    mao: { y: P, cinto: { forca: U, alcance: U, abertura: P, y: P }, cabeca_y: P, fraca: U, falha: U, falha_s: P, falha_max: U, segura_min: P, troca_s: P, volta_min: U, escuro: U, padrao: Q, tipos: Q, abriga_chuva: L, solar: { enche_min: P, sol_de: U }, visao: { gasta_min: P, alcance: P, abertura: P, forca: P } },
    tocha: { recua_m: P, arco: P, folga_s: P, tonto_s: P, empurra_m: P, agita: U, bicho_m: P, mato_s: U, mato_correndo_s: U, mato_seco: U, finca_s: P },
    fogueira: { tipos: Q, alta_min: P, brasa_raio: U, alta_raio: P, molhada_de: U, molhada_ate: U, chuva_tira: P, chuva_molha: U, encharca: U, miolo: U, cinza_quente_min: P, cinza_morna_min: P, brasa_acende: U, seca_ser_s: U, lento: U, passo: U, bando_de: P, bando_pesa: U, borda_m: P, borda_s: F, borda_folga_s: P, chama_cada_s: P, chama_certeza: U, claro_ate: U, brasa_ve: U, horda_m: P, horda_chance: U, gente_h: U, gente_folga_h: P, seca_roupa_min: U, seca_lenha_min: U, seca_m: P, seca_acao_s: P, seca_acao: U, carvao_min_cada: P, carvao_s: P, carvao_max: P, corpo_s: P, corpo_min: P, sopra_s: P, sopra_chance: U },
    roda: { raio_m: P, comeca_s: P, cada_s: F, pista_chance: U, pista_folga_min: P, pista_de_m: P, pista_ate_m: P, mente_falso: U, mente_interesseiro: U, descobre_m: P, panico_min: U, solidao_min: U, estresse_min: U, tristeza_min: U, lugares: 'lista:id:predios' },
    rua: { de_h: P, ate_h: P, chance_min: U, folga_min: P, de_m: P, ate_m: P, some_m: P, max: P, peso: 'mapa:numero>0', gente: U, queima: F, saiu: F, achados: 'lista:id:itens', achados_n: F, jardim_chance: U, jardim_max: P },
    luz_de_chao: { tipos: Q, cabo_m: P, refletor_w: P },
    ardendo: { luzes: P, longe_m: P, alcance_m: P, forca: P, cor: 'texto' },
  },
  extra(d, tudo, erro) {
    const itens = tudo.itens || {}, moveis = tudo.moveis || {};
    for (const [id, m] of Object.entries(d.mao?.tipos || {})) { if (!itens[id]) erro(`mao.tipos.${id}`, 'item que não existe'); if (!MODOS.has(m.modo)) erro(`mao.tipos.${id}`, `modo desconhecido "${m.modo}"`); if (!/^#[0-9a-f]{6}$/i.test(m.cor || '')) erro(`mao.tipos.${id}`, 'cor em #rrggbb'); if (!(m.forca > 0)) erro(`mao.tipos.${id}`, 'forca maior que 0'); }
    for (const [id, i] of Object.entries(itens)) if (i.etiquetas?.includes('luz') && !d.mao?.tipos?.[id]) erro('mao.tipos', `falta a luz "${id}"`);
    for (const id in d.fogueira?.tipos || {}) if (!moveis[id]) erro(`fogueira.tipos.${id}`, 'móvel que não existe');
    for (const [id, m] of Object.entries(d.luz_de_chao?.tipos || {})) { if (!moveis[id]) erro(`luz_de_chao.tipos.${id}`, 'móvel que não existe'); if (!itens[m.item]) erro(`luz_de_chao.tipos.${id}`, `item que não existe "${m.item}"`); }
    for (const id of d.mao?.abriga_chuva || []) if (!itens[id]) erro('mao.abriga_chuva', `item que não existe "${id}"`);
  },
};
