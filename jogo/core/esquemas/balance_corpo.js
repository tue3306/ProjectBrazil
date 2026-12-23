// Esquema de data/balance/corpo.json: todo número do corpo e do sono. A linguagem dos tipos está explicada em core/dados.js.
const campos = (nomes, tipo) => Object.fromEntries(nomes.trim().split(/\s+/).map((n) => [n, tipo]));
const parte = (nomes) => campos(nomes, 'numero0a1'), positivo = (nomes) => campos(nomes, 'numero>0'), zero = (nomes) => campos(nomes, 'numero>=0'), livre = (nomes) => campos(nomes, 'numero'), lista = (nomes) => campos(nomes, 'lista:numero>=0'), fatia = (nomes) => campos(nomes, 'lista:numero0a1');
const CAPACIDADES = 'velocidade forca mira percepcao acao visao reacao leitura capricho recuperar equilibrio cicatrizar imunidade aprender';
const MEXE = campos(CAPACIDADES, 'numero0a1?');
const CONDICOES = 'fome magreza sede sono_leve sono sono_grave inercia carga torto frio frio_grave calor calor_grave folego pernas bracos costas pescoco colica dente alcool ressaca abstinencia tremedeira fumaca molhado sujeira aperto estufado sem_proteina sem_vitamina sem_fibra';
const LAVAR = { ...positivo('segundos litros'), ...parte('tira') };
const VICIO = { ...positivo('dep_dose dep_dia'), ...lista('falta_h'), ...parte('forca estresse_h') };
const ROUPA = 'cabeca rosto tronco casaco pernas pes maos';

export default {
  forma: 'objeto',
  campos: {
    sono: {
      ...positivo('tau_acordado_h tau_dormindo_h peso_circadiano avaliar_cada_min ciclo_min minimo_natural_min maximo_h sem_sono longe_m seguranca_celulas'), ...parte('s_inicial acordar_s acordar_luz acordar_c limite_cochilo bebado_dorme'), pico_h: 'numero>=0', niveis: 'lista:numero>0', qualidade: 'lista:numero>0', ...fatia('peso_profundo sonho_de nota_conforto nota_seguranca'), nota_tempo: 'lista:numero>0',
      base: 'mapa:numero0a1', estado_do_movel: parte('novo gasto podre'), deitado: 'mapa:numero0a1', assento: 'mapa:numero0a1',
      fator: { ...fatia('temperatura ruido dor estresse'), ...parte('pernilongo fome_sede molhado cafeina alcool cadaver claro pesadelo cochilo goteira ar'), ...positivo('trancado vigia') },
      de_quanto: { ...parte('temperatura molhado alcool pernilongo claro goteira_molha molhado_ja_e_frio'), ...fatia('ruido dor estresse'), nivel_fome_sede: 'inteiro', ...positivo('cafeina_h cadaver_m') },
      adormecer: { ...positivo('min amplitude centro escala teto cha alcool cochilo_longo susto_min'), ...zero('estresse panico dor cafeina ruido desconforto abstinencia'), ...parte('apaga'), ...lista('apaga_de cansaco_vence') },
      despertar: {
        ...parte('limiar_leve limiar_base limiar_profundo faixa traco alcool desmaio exaustao leveza ruido_soma alarme_forca costume'), ...positivo('leveza_some_min ruido_some_min alarme_toques alarme_cada_min atrasa_min'), sem_alarme_min: 'lista:numero', cabeca_min: 'lista:numero', cabeca_exausto_min: 'lista:numero', aparelhos: 'mapa:numero>0',
        corpo: { ...positivo('depois_min temperatura_min'), ...parte('temperatura sede bexiga_de bexiga dor_de dor') },
      },
      inercia: { ...lista('min'), ...fatia('forca'), ...parte('profundo pressao natural susto') }, cochilo: positivo('ate_min de_min alivio alivio_min longo_min depois_das_h noite_h curto_min pega'), relogio: positivo('adapta_h_por_noite minimo_h meio_do_sono_h'),
      pesadelo: { ...parte('base trauma max acorda grita panico estresse gasta mente'), ...positivo('grito_alcance meia_vida_dias max_traumas por_noite') }, trauma_peso: 'mapa:numero0a1',
      sonambulo: { ...positivo('raio ciclos passos_min'), ...parte('porta') }, ronco: { ...parte('base por_massa alcool de'), ...positivo('cada_min') }, costas: { ...parte('abaixo_de por_hora'), ...positivo('dorme_h') }, pescoco: { ...parte('capacete mochila sentado'), ...positivo('dorme_h') },
      exaustao: { ...parte('micro_por_min alucina_por_min desmaia_por_min'), ...lista('micro_s desmaio_min vulto_s vulto_m'), ...positivo('desmaia_de aviso_min') }, vigia: positivo('acorda_m'),
      galo: { ...lista('horas dist'), ...parte('tem'), ...positivo('cada_min some_dia') }, susto: { ...parte('forca'), ...lista('min') },
      insonia: { ...parte('estresse_de estresse traco_de traco exausto_de sem_traco'), ...positivo('madrugada_min'), ...lista('estica_min reclama_min') },
      seguranca: { ...livre('fechado aberto ceu rua trancado barricado janela vigia ameaca visto cadaver fogo alto veiculo'), ...positivo('visto_m ameaca_min') },
    },
    descanso: { ...positivo('folego musculo alivio_apos_min fogo_m minutos'), ...parte('estresse_min fogo_tristeza_min') },
    calor: {
      ...positivo('pele met_w ar_clo vento_ar clo_base clo_roupa clo_coberta clo_chao clo_colchao suor_w_por_kpa suor_ref suor_alivia treme_w aperta_w sol_w evapora_w incendio_w fogo_m ventilador_m seca_vento seca_fogo pele_seca morre_frio morre_calor febre_soma desloca'), ...parte('capuz_calor capuz_baixo capuz_tapa aproveita molhada_perde sombra aquece_por_min esfria_por_min volta_min ventilador dentro_vento seca_min chuva_min suor_na_pele kcal_por_w'), abafado: 'numero>=0', ...lista('abafado_de niveis_frio niveis_calor'), ...fatia('sente'),
      parte: parte(ROUPA), sente_w: positivo('frio calor deitado'), fogo_w: 'mapa:numero>0', copa_m: 'numero>0', copa: 'mapa:numero>0', agua: parte('rasa funda'),
    },
    energia: { ...positivo('imc kcal_por_kg kcal_por_kg_magro escada_kcal reserva_max reserva_inicial morre_peso engorda_max'), carga_met: 'numero0a1', met: positivo('dormindo deitado sentado parado agachado agachar andar correr dirigindo mexer trabalho'), pose_trabalho: 'lista:texto', fome: { ...parte('vazio reserva falta agua_engana'), ...positivo('falta_kcal falta_curva'), niveis: 'lista:numero0a1' }, magro: 'lista:numero0a1' },
    estomago: { ...positivo('cheio_l max_l vomita_l nada_fome_l refeicao_min refeicoes_guardadas'), ...parte('solido_min liquido_min gordura_atrasa cru_aproveita') },
    nutricao: {
      por_dia: positivo('p_kg g c fibra micro'), tau_dias: positivo('p g c fibra micro'), fracao_kcal: 'mapa:lista:numero>=0', por_item: 'mapa:lista:numero>=0', falta: parte('p micro fibra'), monotonia: { ...positivo('horas enjoa'), peso: 'numero0a1', piso: 'numero' },
      prazer: { ...parte('tristeza estresse tedio'), ...zero('quente frio_soma afeto sentado mesa fome'), ...positivo('quente_de max') }, afeto_por_origem: 'mapa:lista:id:itens',
    },
    risco_comida: { ...parte('podre_de podre_chance toxico contaminada'), cru: 'mapa:numero0a1', agua: { ...parte('turva crua quimica'), por_litro: 'numero>0' } },
    sede: { ...positivo('litros_dia morre_l desmaia_l salgada sal_da_comida'), ...parte('ar_seco_soma febre_por_grau suor_l_por_w agua_da_comida'), ar_seco: 'lista:numero0a1', niveis: 'lista:numero>0', sobra_l: 'numero' },
    folego: { taxa: livre('correr agachar andar parado agachado'), ...parte('sobe_m desce_m avisa_de volta_em corrida_nivel condicao carga carga_andar calor sono fome minimo_ganho'), ...positivo('sobe_espera_s ofega_s'), niveis: 'lista:numero0a1' },
    condicao: { ...parte('inicial sobe_min desce_dia'), max: 'numero>0' },
    musculo: { ...positivo('desce_dor_pescoco_h desce_dor_dente_h desce_colica_h dorme_ajuda corre_por_min vira_dor_h some_h quanto_doi braco_por_folego'), ...parte('anda_por_min folga_condicao por_unidade carga_de carga_por_min escada_por_m max'), livre_dia: positivo('pernas bracos costas'), niveis: 'lista:numero0a1' },
    carga: { niveis: 'lista:numero>0', de: 'numero0a1', torto_kg: 'numero>0', torto_soma: 'numero0a1' },
    efeitos: Object.fromEntries(CONDICOES.split(' ').map((id) => [id, MEXE])), ...parte('minimo_fator piso_total cafeina_acao'), recalcula_s: 'numero>0',
    intensidade: { ...lista('fome sede sono_leve sono sono_grave carga frio_sente frio frio_grave calor_sente calor calor_grave folego molhado sujeira estufado aperto fumaca'), ...positivo('correr_carga correr_frio corre_bebado') },
    vicio: {
      cafeina: { ...VICIO, ...positivo('meia_vida_h tira_sono treme_de'), tolerancia: 'numero0a1' }, tabaco: { ...VICIO, ...positivo('meia_vida_h dose segundos'), ...parte('alivio alivio_novo pulmao_dose pulmao_dia pulmao_folego') },
      alcool: { ...VICIO, ...positivo('some_h ressaca_de ressaca_h vomita_de desmaia_de seca_l'), sente: 'lista:numero>=0', alivio: 'numero0a1' }, ...parte('sente_falta comeca_dependente cafe_comum'), cafe_comum_dep: 'lista:numero0a1',
    },
    higiene: {
      ...parte('suja_min suor_por_l suor_some_min roupa_suja_min roupa_suor_l nojo_h'), niveis: 'lista:numero0a1', banho: { ...LAVAR, litros_min: 'numero>0', ...parte('sem_sabao esfria_w estresse tristeza molha') }, caneca: { ...LAVAR, litros_min: 'numero>0', ...parte('estresse tristeza molha') }, rosto: { ...LAVAR, acorda_min: 'numero>0' },
      dentes: { ...positivo('segundos dor_dias'), ...parte('por_dia dor_chance_dia') }, roupa: { ...positivo('segundos litros som_cada'), ...parte('sabao sem_sabao umida mancha') }, varal: { ...positivo('cabe segundos cada_min mofa_h'), ...parte('seca_min coberto molha_min seco') }, odor: parte('suor sujeira sangue roupa molhado fumo vazou'),
    },
    mosquito: { ...lista('temp horas'), umidade: 'lista:numero0a1', ...parte('dia vento fechado agua_parada fumaca'), agua_m: 'numero>0' },
    banheiro: { ...positivo('bexiga_l acidente descarga_l rim_demora_min'), ...parte('agua_vira agua_vira_seco sobra_de rim_l_min rim_dormindo intestino_por_l fibra_ajuda sem_papel balde mato estresse'), ...lista('segundos') },
    ciclo: { ...positivo('dias sangra_dias absorvente_h coletor_h colica_dias segundos'), ...parte('colica suja_h calor_alivia'), idade: 'lista:inteiro' },
    ar: { avisa: 'lista:numero0a1', ...parte('acorda_por_min nao_acorda vigia_acorda') },
    frases: { ...positivo('espera_min repete_min fila vale_min volta_min lembra_min'), lembra: 'lista:texto', vezes: 'mapa:numero>0' }, porque: positivo('meia_vida_h minimo maximo'), bocejo: { por_min: 'numero0a1', ...positivo('alcance segundos espera_min') }, tendencia: { meia_vida_min: 'numero>0', folga: 'numero0a1' },
    ...lista('molhado_niveis dor_niveis vicio_niveis aperto_niveis nutricao_niveis magreza_niveis'), dejeto: { ...positivo('raio_m dura_h guarda balde_cheio'), ...parte('chance fossa balde balde_risco_h') },
  },
  extra(d, tudo, erro) {
    const sobe = (onde, l, n) => { if (!Array.isArray(l) || (n && l.length !== n)) erro(onde, `precisa de ${n} valores`); else for (let i = 1; i < l.length; i++) if (!(l[i] > l[i - 1])) erro(onde, `os cortes têm de subir, e ${l[i]} vem depois de ${l[i - 1]}`); };
    sobe('sono › niveis', d.sono?.niveis, 4); sobe('sono › qualidade', d.sono?.qualidade, 2); for (const k of ['energia.fome', 'folego', 'sede', 'higiene', 'carga', 'musculo']) { const o = k.split('.').reduce((v, p) => v?.[p], d); sobe(`${k.replace('.', ' › ')} › niveis`, o?.niveis, 4); }
    for (const k of ['molhado_niveis', 'dor_niveis', 'vicio_niveis', 'aperto_niveis', 'nutricao_niveis', 'magreza_niveis']) sobe(k, d[k], 4);
    const moveis = tudo.moveis, itens = tudo.itens; if (moveis) { for (const g of ['deitado', 'assento']) for (const id in d.sono?.[g]) if (!moveis[id]) erro(`sono › ${g} › ${id}`, 'não existe em moveis.json'); for (const id in moveis) { const m = moveis[id].marcas || []; if (m.includes('dormir') && d.sono?.deitado?.[id] === undefined) erro(`sono › deitado › ${id}`, 'falta a altura de quem deita neste móvel'); } for (const id in d.calor?.fogo_w) if (!moveis[id]) erro(`calor › fogo_w › ${id}`, 'não existe em moveis.json'); }
    if (itens) { for (const id in d.nutricao?.por_item) if (!itens[id]) erro(`nutricao › por_item › ${id}`, 'não existe em itens.json'); for (const id in d.sono?.despertar?.aparelhos) if (!itens[id]) erro(`sono › despertar › aparelhos › ${id}`, 'não existe em itens.json'); }
    for (const g of ['fracao_kcal', 'por_item']) for (const id in d.nutricao?.[g]) if (d.nutricao[g][id]?.length !== 5) erro(`nutricao › ${g} › ${id}`, 'precisa de 5 valores: proteína, carboidrato e gordura (parte das kcal), fibra (g) e vitamina (dias) por 1000 kcal');
  },
};
