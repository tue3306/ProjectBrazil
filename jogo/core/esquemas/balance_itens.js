// Esquema de data/balance/itens.json. A linguagem dos tipos está explicada em core/dados.js.
const P = 'numero>0', Z = 'numero>=0', U = 'numero0a1', N = 'numero';
export default {
  forma: 'objeto',
  campos: {
    alcance_m: P, chao_m: P, mao: { kg: P, l: P }, bolsos: { kg: P, item_kg: P, item_l: P }, cintura: { n: 'inteiro', n_cinto: 'inteiro', item_kg: P, item_l: P }, atravessado: { kg: P, min_l: Z, max_l: P },
    bolsa: { kg_por_l: P, aperta: P, vazia: U, max_dentro: 'inteiro' }, movel: { kg_por_l: P, kg_min: P }, carga: { base_kg: P, aguenta: P, folga_l: Z },
    tempo: { base_s: P, por_kg_s: Z, por_l_s: Z, fundo_s: Z, escuro: P, escuro_abaixo: U, min_s: P, max_s: P, por_unidade_s: Z, vidro_quebra: U, som_cada: P },
    abrir: { base_s: P, por_l_s: Z, max_s: P, corpo_s: P, revirar: P, revirar_som: P },
    forcar: { segundos: P, chance: U, por_nivel: Z, gasta: Z, corta: U, grade_som: P, ferramentas: 'lista:texto', fator: 'mapa:numero>0' }, vestir_s: 'mapa:numero>0',
    frescor: { ref_c: N, q10: P, congela_c: N, congelado: Z, geladeira_c: N, freezer_c: N, isopor: U, mofo: P, molhada: P, molhada_de: U, lata: P, lata_quente_c: N, aberta_dias: P, vira_massa: P, niveis: 'lista:numero0a1', sol: Z },
    umidade: { chuva_min: Z, bolsa: U, bolsa_impermeavel: U, seca_min: Z, seca_dentro: Z, chao_chuva_h: Z, papel_estraga_h: Z, papel_de: U, silica: U, silica_dia: Z, silica_de: U }, ferrugem: { de: U, por_h: Z, maresia: P, piso: U },
    luz: { pilha_min: P, aviso: U, por_item: 'mapa:numero>0', chuva_apaga: U, vento_apaga: U, pilha_nova: 'lista:numero0a1', medo_apagou: Z, medo_escuro_abaixo: U },
    comer: { s_por_kg: P, min_s: P, max_s: P, abrir_s: P, abrir_faca_s: P, abrir_chao_s: P, abrir_chao_perde: U, corte_chance: U, corte_faca: U, corte_grav: U, faca_gasta: U, junta_min: U }, beber: { s_por_l: P, min_s: P, gole_l: P, direto_l: P, direto_s: P }, encher: { s_por_l: P, min_s: P, max_s: P, despejar_s: P },
    ler: { papel_s: P, pagina_min: P, luz_min: U, usos_por_pagina: P, dificuldade: U, tedio: Z, relido: U }, som: { vasculhar: P, largar: P, largar_metal: P, lata_no_chao: P },
    cheiro: { podre: Z, sangue: Z, sujo: Z, fechado: U, max: P }, roupa: { rasgo: 'lista:numero0a1', sujo: 'lista:numero0a1', sangue: 'lista:numero0a1' }, cond: 'lista:numero0a1',
    inicial: { roupas: 'lista:mapa:lista:id:itens', bolsos: 'lista:qualquer', casa: 'lista:qualquer' }, nomes: { f: 'lista:texto', m: 'lista:texto', sobrenomes: 'lista:texto' },
    saque: { inicio: { kcal: P, agua_l: P, dano: P, raio_m: P, max: 'inteiro', grupos: 'mapa:numero>0', armas: 'mapa:numero>0' }, dias_antes: Z, taxa_dia: 'mapa:numero>=0', rua_dia: Z, corpo_dia: Z, fator_macro: 'mapa:numero>=0', sobra: 'mapa:numero0a1', por_estado: 'mapa:numero>=0', por_renda: 'lista:numero>=0', ajuste: P, nasce_dias: 'mapa:lista:numero>=0', cond: 'mapa:lista:numero0a1', chave_casa: U, volta: { horas_min: P, taxa_dia: Z }, leva_npc_kg: P, aberto: U, aberto_resta: 'lista:numero0a1', max_rolos: P, comeram: { macro: 'mapa:numero>0', enche_kcal: P, enche_pesa: Z, enche_lim: 'lista:numero>=0', casa: U, loja: U, habitada: U, cena: P, cena_kcal: P, casa_dia: Z, loja_dia: Z, casas: 'lista:texto' }, corpo_vestido: U, grupo_por_renda: 'mapa:lista:numero>=0', grupo_por_macro: 'mapa:mapa:numero>=0', grupo_por_regiao: 'mapa:mapa:numero>=0', bolsa_cheia: U, agua_chance: U, gasolina_chance: U, pilha_morta: U, suja: U },
  },
  extra(d, tudo, erro) {
    for (const [onde, l] of [['bolsos', d.inicial?.bolsos], ['casa', d.inicial?.casa]]) for (const [id] of l || []) if (!tudo.itens?.[id]) erro(`inicial › ${onde}`, `item que não existe: ${id}`);
    for (const id in d.luz?.por_item || {}) if (!tudo.itens?.[id]) erro('luz › por_item', `item que não existe: ${id}`);
    const n = d.frescor?.niveis || []; for (let i = 1; i < n.length; i++) if (n[i] >= n[i - 1]) erro('frescor › niveis', 'tem de descer');
  },
};
