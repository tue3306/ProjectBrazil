// Esquema de data/balance/saude.json: todo número da saúde, da febre do sereno e da mente. A linguagem dos tipos está explicada em core/dados.js.
const campos = (nomes, tipo) => Object.fromEntries(nomes.trim().split(/\s+/).map((n) => [n, tipo]));
const parte = (nomes) => campos(nomes, 'numero0a1'), positivo = (nomes) => campos(nomes, 'numero>0'), livre = (nomes) => campos(nomes, 'numero'), par = (nomes) => campos(nomes, 'lista:numero>=0');
const MEXE = 'velocidade forca mira percepcao acao folego recuperar aprender'.split(' ');
const opcionais = (nomes, tipo) => campos(nomes, `${tipo}?`);
const SENTE = opcionais('panico estresse tristeza tedio solidao culpa trauma', 'numero');
const LAZER = { segundos: 'numero>0', pose: 'texto', som: 'texto?', luz: 'bool?', social: 'bool?', fora: 'bool?', folego: 'numero0a1?', kcal: 'numero>=0?', ...SENTE };
const MITO = { itens: 'lista:id:itens', tipos: 'lista:id:ferimentos', bicho: 'bool?', sujo: 'numero0a1', inf: 'numero0a1', dor: 'numero0a1', sangra: 'numero', piora_veneno: 'numero0a1?', descobre_h: 'numero>0' };
const BICHO = { doenca: 'id:doencas', roupa: 'numero>=0', dose: 'lista:numero0a1' };
const REMEDIO = { forca: 'numero0a1', horas: 'numero>0', cheio: 'numero>0' };
const por = (ids, esquema) => Object.fromEntries(ids.split(' ').map((id) => [id, esquema]));

export default {
  forma: 'objeto',
  campos: {
    sangue: { ...parte('perda_min recupera_h morre desmaia chance_desmaio fraco muito_fraco nao_acorda'), ...par('desmaio_min') },
    ferida: {
      ...parte('minima desmaio_cabeca grave escorre curativo_segura ponto_segura corpo_tampa corpo_jorra poeira_h suja_h suja_pus suja_sangue suja_molhado_h suja_chao_passo curativo_velho curativo_contamina_h curativo_teto infecta_h infecta_rasa imune_h imune_repouso imune_coberta antibiotico_h infectada febre_acima espalha_acima espalha_chance_h cura_base cura_coberta cura_limpa cura_ponto cura_repouso cura_fraco sem_tala sangrando_cura fechando reabre_corrida uso_piora torta_a_partir torta_peso tetano_chance tetano_sujo tetano_limpo'),
      ...positivo('tetano_h maximo maximo_cicatrizes trauma_fatal estanca_curativo curativo_estanca coagula_pressao_min coagula_curativo_min coagula_ponto_min coagula_repouso_min estanca_pressao estanca_repouso pressao_min limpo_dura_h febre_graus piora_infectada'), ...par('golpe_fatal'),
    },
    roupa: parte('segura amortece gasta rasga mancha grossa'),
    dor: { ...parte('infectada adrenalina desmaia chance_desmaio geme_acima mancar correr_ate'), ...livre('coberta imobilizada pomada'), ...positivo('peso_parte ardor_min') },
    mao: parte('solta_acima solta_golpe solta_min coberta'),
    tratar: {
      ...parte('chao habilidade luz_minima maos_sujas mao_ruim dor panico uma_mao variacao bom medio turva_suja limpa_pus pontos_abrem pano_comum maos_estancam pano_estanca fixa_ajuda pomada'), ...positivo('alcance agua_l aprende pomada_min'),
      segundos: positivo('estancar limpar pomada curativo trocar costurar imobilizar tirar_corpo mito remedio examinar febre espelho agua_parada sapato'), limpeza: 'mapa:numero0a1', arde: 'mapa:numero0a1', costura: 'mapa:numero0a1', tala: parte('tala madeira papel faixa'), pinca: 'mapa:numero0a1',
      kit: { item: 'id:itens', usos: 'numero>0', base: parte('estancar limpar curativo trocar') }, acudir: { ...positivo('raio alcance perigo'), confia: 'numero0a1' },
    },
    mitos: por('cafe oleo fumo amarrar', MITO),
    remedio: { ...por('dor febre infeccao alergia hidrata veneno vitamina calma enjoo tosse intestino', REMEDIO), abuso: 'numero0a1', cha_forca: 'numero0a1', soro_l: 'numero>0' },
    doenca: { ...parte('sobe desce febre_remedio crise_alivia_h crise_grave crise_sangue fraco_dose fraco_dura cuidado_encurta cuidado_ameniza agua_l_h sangue_h tosse_folego contagia_h remissao_repouso'), ...positivo('febre_graus crise_curso crise_avisa_min sintoma_cada_min avisa_h tosse_baixa contagia_raio repouso_min npc_fala_min'), ...par('tosse_s nivel'), pesa: 'mapa:mapa:numero0a1' },
    mosquito: { ...parte('por_foco maximo transmite fora_de_hora com_agua repelente mosquiteiro fechado vento'), ...positivo('raio temp_minima repelente_h larva_h agua_seca_h'), horas_fortes: 'lista:inteiro', focos: 'lista:id:moveis', volta_a_encher: 'lista:id:moveis' },
    enxurrada: { ...parte('chuva por_min poca_por_min sem_ferida bota contrai limpa_min lavar'), ...positivo('demora_min escoa_min rato') },
    frio: { ...parte('molhado chance_h vitamina'), ...positivo('temp cansado cansaco umido') },
    calor: { ...positivo('corpo_c por_grau npc_temp de faixa sol_graus lida_met acao_met alivia_h protetor_h'), ...parte('npc_chance_h chapeu protetor parado agua sede'), avisa: ['numero>0', 'numero>0'], dose_sol: ['numero>0', 'numero>0'] },
    peconha: { ...parte('mato_passo entulho_passo sapato gravidade seca_sem_choque alergico'), ...positivo('sapato_molhado horas_fora noite'), bichos: por('cobra escorpiao aranha', BICHO) },
    queda: { ...parte('por_metro fratura entorse agachado rolando rola_ileso'), ...positivo('comeca mortal') },
    chao: { ...parte('caco_passo caco_fica vidro_janela fogo_grav fumaca_min fumaca_acima'), ...positivo('caco_correndo descalco molhado carga bolha_passos mao_segundos fogo_s'), atrito: 'mapa:numero>=0' },
    cicatriz: { ...parte('acerta engana dor umida salto memoria'), ...positivo('chuva_h descanso_h frio') },
    vacina: parte('em_dia velha protege_em_dia protege_velha ameniza'),
    umidade: { ...positivo('seca_min sol bota_ate mole_min mole_avisa'), altura: positivo('pe perna coxa mao abdome torax'), piso: 'mapa:numero>0' },
    sereno: {
      chance: parte('mordida arranhao fluido mofo'), lavar_ajuda: parte('mordida arranhao fluido'), incubacao_h: par('mordida arranhao fluido mofo'),
      ...positivo('espera_min lavar_ate_min dedupe_s mofo_perto'), ...parte('seco_atrasa cuidado_atrasa reacao_chance raro raro_exige folha_chance fluido_coberta mofo_min mofo_ninho mofo_mancha mofo_limpa_h mofo_pega mofo_chance_h mofo_tosse filtro_gasta levanta_seco engano_febre npc_esconde'), ...par('febre_h delirio_h conversao_min febre_graus levanta_min engano_s npc_fala_min'),
    },
    mente: {
      panico: { ...positivo('alcance sobe_s cerco_raio ataque_s ataque_dura_s ataque_descanso_min susto_dist'), ...parte('desce_s ouvido cerco agarrado escuro escuro_abaixo companhia calo acostuma ataque grito visto_susto'), pesos: 'mapa:numero>=0' },
      estresse: { ...parte('panico_min dor_min falta_min sujo_min escuro_min calma_min sono_min piso_trauma'), ...positivo('abrigo') },
      tristeza: parte('cai_h solidao_h chuva_h piso_luto'), tedio: { ...parte('sobe_h novo agir perigo_min sono_h'), ...positivo('parado') }, solidao: { ...parte('sobe_h gente_h bicho_h fala radio'), ...positivo('folga_h raio') },
      culpa: parte('cai_h tristeza_h'), trauma: parte('cai_h marca_cai_h'), eventos: 'mapa:mapa:numero>=0', alivio: por('conversa musica_min cozinhar bicho rezar velar enterrar enterrar_sereno lembrar cuidar respirar', SENTE), lazer: por('romance revista domino baralho bola violao brinquedo mesa_sinuca brinquedo_praca outro', LAZER),
      ...parte('repete sozinho_social enterro_folego susto_corpo marca_some marca_alivia marca_conversa marca_fica silencio_acima'), ...positivo('repete_volta_dias junto_social raio_junto rezar_cheio_h enterro_kcal frase_h'), segundos: positivo('rezar velar enterrar lembrar respirar'), niveis: 'lista:numero0a1',
      marcas: { quase_morri: positivo('forca sangrar'), matei: positivo('forca conversa'), sozinho: positivo('forca dias solidao'), perda: positivo('forca tristeza'), abandonei: positivo('forca') },
      abandono: { ...positivo('perto_m longe_m horas'), ...parte('gravidade culpa_ir') }, gatilho: { ...positivo('depois_min descanso_h lugar_m'), ...parte('minimo panico') }, pesa: 'mapa:mapa:numero',
    },
  },
  extra(d, tudo, erro) {
    const ordem = (onde, l, n = 2) => { if (!Array.isArray(l) || l.length !== n || l.some((v, i) => i && v < l[i - 1])) erro(onde, `esperava ${n} números em ordem crescente`); };
    ordem('sangue › desmaio_min', d.sangue?.desmaio_min); ordem('ferida › golpe_fatal', d.ferida?.golpe_fatal); ordem('doenca › nivel', d.doenca?.nivel); ordem('doenca › tosse_s', d.doenca?.tosse_s); ordem('mente › niveis', d.mente?.niveis, 4);
    for (const k of ['febre_h', 'delirio_h', 'conversao_min', 'febre_graus', 'levanta_min', 'engano_s', 'npc_fala_min']) ordem(`sereno › ${k}`, d.sereno?.[k]); for (const k in d.sereno?.incubacao_h || {}) ordem(`sereno › incubacao_h › ${k}`, d.sereno.incubacao_h[k]);
    if (!(d.sangue?.morre < d.sangue?.nao_acorda && d.sangue?.nao_acorda < d.sangue?.desmaia)) erro('sangue', 'a ordem tem de ser morre < nao_acorda < desmaia');
    for (const q in d.mente?.pesa || {}) for (const k in d.mente.pesa[q]) if (!MEXE.includes(k)) erro(`mente › pesa › ${q}`, `"${k}" não é uma capacidade`);
    for (const [onde, m] of [['limpeza', d.tratar?.limpeza], ['costura', d.tratar?.costura], ['pinca', d.tratar?.pinca]]) for (const id in m || {}) if (!['sabao', 'agua_tratada', 'agua_comum', 'agua_turva', 'maos'].includes(id) && tudo.itens && !tudo.itens[id]) erro(`tratar › ${onde}`, `"${id}" não existe em itens.json`);
  },
};
