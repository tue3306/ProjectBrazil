// Esquema de data/balance/infra.json: energia, luz, água, gás, fogo, fumaça e o ar de cada cômodo.
const N = 'numero', P = 'numero>0', Z = 'numero>=0', F = 'numero0a1', FAIXA = 'lista:numero>=0', M = 'mapa:numero>=0', M1 = 'mapa:numero0a1', IDS = 'lista:id:moveis';
const luz = { cor: 'texto', alcance: P, forca: F, y: Z, tipo: 'texto', ruim: F }, feixe = { cor: 'texto', forca: F, y: Z, abertura: P };
const queima = { pega: F, min: P, forca: F }, pisoQueima = { ...queima, vira: 'texto' };
const porEstado = { habitada: Z, abandonada: Z, saqueada: Z, mofada: Z, queimada: Z }, porMacro = { planalto: { seca: Z, chuvosa: Z }, serra: { seca: Z, chuvosa: Z }, litoral: { seca: Z, chuvosa: Z } };
const COR = /^#[0-9a-f]{6}$/i, LUZES = new Set(['lampada', 'poste', 'vela', 'fogo', 'lanterna', 'farol', 'tela']);
const iguais = (nomes, tipo) => Object.fromEntries(nomes.map((n) => [n, tipo]));
export default { forma: 'objeto', campos: {
  energia: {
    tensao: { planalto: P, serra: P, litoral: P }, tensao_trocada: F,
    queda: { planalto: FAIXA, serra: FAIXA, litoral: FAIXA, piscadas_d: FAIXA, meia_fase_d: FAIXA, bairros_d: FAIXA, bairro_m: P, volta_d: FAIXA, volta_min: FAIXA, voltas: 'inteiro' },
    piscada: { janela_min: P, chance_ini: F, chance_fim: F, dura_min: FAIXA }, meia_fase: { janela_min: P, tensao: FAIXA, chance_apagao: F },
    raio_corta_d: FAIXA, raio_alcance_m: P, raio_queima: F, casa: { cap_w: 'lista:numero>0', cap_por_piso_w: Z, fiacao: M1, desarmado: F, ponte_pobre: F, fiacao_varia: F },
    sobrecarga: { tolera_min: P, na_hora: P, curto_por_min: F, ponte_mult: P }, curto: { por_hora: F, goteira: F, aparelho_ruim: F, incendio: F, incendio_com_ponte: F },
    aparelho: { queima_acima: P, fraco_abaixo: F, motor_fraco_queima_h: F, incendio_ao_queimar: F }, bivolt: IDS, motor: IDS, ligado_de_fabrica: M1, queimado_de_fabrica: F, transformador_w: P,
    gerador: { max_w: P, tanque_l: P, litros_h_base: P, litros_h_por_kw: Z, etanol_mult: P, som_cada_s: P, desgaste_h: F, pega: F, fumaca: Z, co: Z, puxada_s: P },
    solar: { w: P, sujeira_dia: { seca: F, chuvosa: F }, chuva_lava: F, perde_sujo: F }, bateria: { wh: P, wh_carro: P, max_w: P, vaza_dia: F, carga_max_w: P },
    cabo: { alcance_m: P, serve_m: P, m_por_fio: P, segundos: P }, frio: { esfria_h: P, esquenta_h: 'mapa:numero>0' }, cerca: { fios: 'inteiro', w: P, dano: P, gravidade: F },
    choque: { agua_cm: P, gravidade: F, dano_serenado: P, cada_s: P }, conserto: { segundos: P, chance_base: F, chance_nivel: F }, emergencia_h: P, emergencia_predios: 'lista:texto', emergencia_parte: F,
  },
  luz: {
    tipos: 'qualquer', incendio: { cor: 'texto', alcance: P, forca: F, junta_m: P }, emergencia: { cor: 'texto', alcance: P, forca: F }, mao: { ...feixe, alcance_padrao: P }, farol: { ...feixe, alcance: P },
    acende_postes_abaixo: N, postes_sol_ate: N, refaz_s: P, velha_s: P, cache_s: P, noite_min: F, lua: F, coberto: F, janela: { vidro: F, madeira_fechada: F, aberta: F, cortina: F, tabua: F, cobogo: F, grade: F, alcance_m: P, vizinho: F, subsolo: F, subsolo_m: P },
  },
  maquinas: { som_cada_s: P, ouve_m: P, tipos: 'qualquer' },
  agua: {
    morro: { raio_m: P, pressao: F, turva: F },
    rede: { morro_ate: F, baixa_d: Z, suja_d: FAIXA, seca_d: FAIXA, sobe_m: { normal: P, baixa: P, suja: P }, enche_lh: P, horas_baixa: FAIXA },
    caixa: { nivel_ini: FAIXA, nivel_saqueada: FAIXA, queda_m: Z, turva_dia: F, bicho: F, bicho_tipos: 'mapa:numero>0', trata_max_turva: F, trata_l_por_uso: P, sem_trato_d: P, trato_d: P }, cano_l: P, vaso_l: P,
    filtro: { cabe_l: P, litros_h: P, vela_l: P, vela_turva: Z, nivel_ini: FAIXA }, poco: { max_l: P, volta_lh: P, seca_min: F, quimica: F, turva: F }, bica: { litros: P, seca_corta: F },
    bomba: { lh: P, alcance_m: P, sobe_m: P, manual_l: P, manual_s: P, roda_lh: P }, mangueira: { alcance_m: P, lh: P, m_por_rolo: P, m_por_cano: P }, chuva: { mm_h: P, area_m2: M, evapora_l_dia: Z }, chuva_media_mm_dia: porMacro,
    furo: { abre: F, raio_m: 'lista:numero>0', luz: F, luz_m: P, telha: F, laje: F, zinco: F, nenhuma: F, estado: porEstado, seca_min: { laje: P, telha: P, zinco: P, nenhuma: P }, piora_dia: F, abre_no_temporal: F, lh: P }, cano: { estoura_dia: F, perde_lh: P },
    alaga: { entra_cm_h: P, litoral_mult: P, sai_cm_h: P, max_cm: P, bomba_cm_h: P, molha_cm: P, balde_l_acao: P, balde_s: P },
    enxurrada: { rampa: FAIXA, beco_mult: P, piso: M, encharca: F, empurra_ms: Z, derruba: F, derruba_s: F, molha_s: F, suja_s: F, leva_por_min: 'inteiro', leva_raio_m: P, fundo_plano_m: Z, fundo_rampa_m: Z }, leva: IDS, mar_ate_m: P, criadouro_cheio: P,
  },
  gas: { cheio_kg: P, ini_kg: FAIXA, usa_kg_h: P, alcance_m: P, mangueira_ruim: F, mangueira_dia: F, vaza_kg_min: P, boca_aberta_kg_min: P, kg_m3: P, cheiro: P, explode: P, sai_min: Z, interruptor: F, tiro: F, motor: F, apaga_vento: F, forca: FAIXA, aquece_ate_explodir_s: P, vaza_de_fabrica: F },
  fogo: {
    max_focos: 'inteiro', passo_s: P, cresce_min: P, espalha_min: P, vento_mult: Z, contra_vento: F, fagulha_min: F, fagulha_vento: F, fagulha_m: FAIXA, umidade_corta: FAIXA, chuva_apaga_min: P, porta_fechada: F, parede_tabuas: F, sobe_andar: F, janela: F, radia_acima: F, radia_min: P, radia_m: FAIXA, rajada: { fumaca: F, raio_m: P, gravidade: F, pega: F, mao_quente_fumaca: F },
    piso: iguais(['grama_seca', 'mato_alto', 'grama', 'taco', 'tabua', 'carpete', 'tapete', 'degrau_madeira', 'tabua_ponte'], pisoQueima),
    material: iguais(['madeira', 'tecido', 'papel', 'palha', 'plastico', 'isopor', 'borracha', 'planta', 'corda', 'cera', 'carne', 'fungo', 'folha', 'oleo'], queima), arvore: queima, arvore_seca_pega: F, capim_pega: F, ruina_entulho: F, rebrota_dias: { chuvosa: P, seca: P }, estoura_vidro: F, dano_porta_min: P, som_cada_s: P,
    gente: { gravidade: F, pega_fogo: F, dura_s: P, molhado_corta: F, rolar_s: P, rolar_tira_s: P, fere_s: P, espalha_s: F },
    apagar: { agua_por_litro: P, agua_raio: P, molha_min: P, terra: P, areia: P, abafar: P, pisar_ate: F, abafar_ate: F, queima_ao_abafar: F, segundos: { agua: P, terra: P, areia: P, abafar: P, pisar: P } },
    acender: { segundos: P, umido: F, chance: F, brasa_min: P, cabe_min: P, chuva_apaga: F }, escapa_min: M1, vela: { min: P, lampiao_min: P, tomba_vento_min: F, tomba_passo: F, acesa_no_mundo: F },
    queimada: { chance_dia: F, umidade_max: F, dist_m: FAIXA, avanca_m_h: P, dura_h: FAIXA, faixa_m: P, acende_por_min: P, perto_m: P, fumaca: F, max: 'inteiro', pisos: 'lista:texto' },
    explosao: { raio_m: FAIXA, dano_obj: P, dano_serenado: P, parede: F, focos: P, gravidade: F }, cansa_celulas: P, abafado: F, cinzas: F, fora_max: 'inteiro', nao_queima: IDS, gasolina: { min: P, evapora_min: P },
  },
  fumaca: { foco_m3_min: P, foco_co: P, fora_m: P, fora_peso: Z, sala_m3: P, passo_s: P, vao_m3_min: P, porta_m3_min: P, escada_m3_min: P, sobe_mult: P, cruzada: P, vento: Z, fresta_min: Z, assenta_min: Z, co_sai_min: Z, chama: 'mapa:lista:numero>=0', veneno: { min: F, acima: F, melhora_min: F, avisa: FAIXA, acorda: F, acorda_chance: F, desmaia: F, mata: F, frase_cada_min: P } },
  ambiente: {
    perto_m: P, roda_min: P, conta_min: P, molhado_min: P, secar: { parado: P, vento: P, rua_umida: F, rua_peso: Z }, ninho: F, goteira: F, vazamento: F, alagado: F, mofada: F, chuva_entra: F, vedar_com: 'lista:id:itens', parede: Z, parede_h: 'lista:numero>0', chama_seca: Z, seca_ponto: Z, seca_max: F, silica_enche_dia: P, desumidificador_balde_l: P, desumidificador_lh: P, limite: 'lista:numero',
    vento: { cruzado: P, vao: Z, porta: Z, ventilador: Z, fresta: Z, volume: P, casa: Z }, calor: { aparelho_kw: Z, fogo: Z, ventilador: N, min: N, max: P, min_para_mudar: P },
    mofo: { acima: F, sobe_dia: Z, desce_dia: Z, ventila_corta: F, ini: 'mapa:lista:numero0a1', sereno_ninho: F, sereno_dia: Z, vira_ninho_em: F, vira_ninho_dia: F, litoral: P, subsolo: F },
    sujeira: { ini: { ...porEstado }, dia: Z, cadaver_dia: Z, lixo_dia: Z, podre_dia: Z, sangue_dia: Z, limpa: F, limpa_seco: F }, ratos: { sobe_dia: Z, desce_dia: Z, ini: F, roe_noite: F, gato_dia: Z, som_h: F, lepto_noite: F, ve_em: F, chega_acima: F, chega_dia: F }, baratas: { sobe_dia: Z, desce_dia: Z, ini: F, ve_em: F, chega_acima: F, chega_dia: F },
    segundos: { limpar: P, vedar: P, goteira: P, cano: P }, frase_cada_min: P,
  },
}, extra(d, tudo, erro) {
  const pisos = tudo.pisos, moveis = tudo.moveis;
  // Toda lista de dois números é faixa: menor antes do maior. Exceções: horas que viram a noite e o tempo de secar parede.
  const livres = new Set(['horas_baixa', 'parede_h', 'chama']); (function anda(o, onde) { for (const [k, v] of Object.entries(o)) { if (livres.has(k)) continue; if (Array.isArray(v)) { if (v.length === 2 && v.every((n) => typeof n === 'number') && v[0] > v[1]) erro(`${onde}${k}`, `faixa invertida: ${v[0]} é maior que ${v[1]}`); } else if (v && typeof v === 'object') anda(v, `${onde}${k} › `); } })(d, '');
  for (const [id, l] of Object.entries(d.luz?.tipos || {})) { if (moveis && !moveis[id]) erro(`luz › tipos › ${id}`, 'não existe em moveis.json'); for (const c in luz) if (l[c] === undefined) erro(`luz › tipos › ${id}`, `falta ${c}`); if (!COR.test(l.cor)) erro(`luz › tipos › ${id}`, `cor ${l.cor} não é #rrggbb`); if (!LUZES.has(l.tipo)) erro(`luz › tipos › ${id}`, `tipo de luz desconhecido: ${l.tipo}`); if (!(l.alcance > 0)) erro(`luz › tipos › ${id}`, 'alcance precisa ser maior que 0'); }
  for (const [onde, l] of [['energia › ligado_de_fabrica', d.energia?.ligado_de_fabrica], ['energia › frio › esquenta_h', d.energia?.frio?.esquenta_h], ['agua › chuva › area_m2', d.agua?.chuva?.area_m2], ['fogo › escapa_min', d.fogo?.escapa_min], ['fumaca › chama', d.fumaca?.chama]]) for (const id in l || {}) if (moveis && !moveis[id]) erro(`${onde} › ${id}`, 'não existe em moveis.json');
  if (pisos && !Array.isArray(pisos)) for (const [id, p] of Object.entries(d.fogo?.piso || {})) { if (!pisos[id]) erro(`fogo › piso › ${id}`, 'não existe em pisos.json'); if (!pisos[p.vira]) erro(`fogo › piso › ${id} › vira`, `${p.vira} não existe em pisos.json`); }
  for (const m of ['planalto', 'serra', 'litoral']) if (![127, 220].includes(d.energia?.tensao?.[m])) erro(`energia › tensao › ${m}`, 'no Brasil é 127 ou 220'); if (!(d.fumaca?.veneno?.desmaia < d.fumaca?.veneno?.mata)) erro('fumaca › veneno', 'desmaia precisa vir antes de mata');
} };
