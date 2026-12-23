// Esquema de data/balance/clima.json: clima, umidade local, previsão, som, sons distantes e cheiro.
const N = 'numero', P = 'numero>0', Z = 'numero>=0', F = 'numero0a1', FAIXA = 'lista:numero>=0';
const regiao = { ate_x: P, latitude: N, seca_umidade_min: P, meses: 'lista' };
export default { forma: 'objeto', campos: {
  atividade: { seco: F, umido: F, sem_umidade: F },
  regioes: { planalto: regiao, serra: regiao, litoral: regiao },
  clima: {
    borda_m: P, transicao_mes_dias: P, hora_fria: Z, hora_quente: Z, umidade_minima: F, umidade_maxima: F, passo_min: P, fila_horas: P, normal_dias: 'lista:numero>0',
    ritmo_min: { nuvens: P, chuva_entra: P, chuva_passo: P, chuva_sai: P, neblina: P, vento: P, temp: P, umidade_entra: P, fumaca: P, regime: P },
    chuvas: { mes: 'inteiro', dia_min: 'inteiro', dia_max: 'inteiro', calor_antes_dias: Z, fechando_h: P, temporal_h: FAIXA, chuva_h: FAIXA },
    chao: { molha_min: Z, seca_min: Z, seca_sol: Z, seca_vento: Z, umidade: F, enxurrada_chuva: F, enxurrada_molhado: F, enxurrada_sobe: Z, enxurrada_desce: Z, mm_h: P, mm_guarda_h: P, encosta_mm: P },
    dentro: { ritmo_min: P, abertura_min: F }, vento: { gira: Z, rajada: F, rajada_min: P }, chuva_rajada_min: P, frio_ceu_noite: F, frente_no_verao: F,
    raio: { perto_m: P, longe_m: P, som_m_s: P, clarao_s: P, acorda_m: Z, alcance_perto: Z, fogo_umidade: F, fogo_m: Z }, mata: { chuva: P, umidade: F, temp: N, molhado: F, neblina: F }, garoa: { chuva: 'lista:numero', umidade: 'lista:numero', dentro: F, forte: F, nuvens: F, neblina: F, temp: N, sol: F, molhado: F }, lua: { ciclo_dias: P },
  },
  local: { guarda_s: P, guarda_lugar_s: P, agua_m: P, agua_fora: F, baixada_m: P, baixada_raio_m: P, baixada: F, mato: F, coberto: N, costa_x: P, costa: F, nevoa: F, nevoa_raio_m: P, nevoa_ve: F, nevoa_manha: F, nevoa_horas: 'lista:lista:numero', subsolo: F, subsolo_piso: F, galeria_piso: F, subsolo_seca_vento: F, comodo_molhado: F, poca_dentro: F, temp_sol: N, temp_mato: N, temp_agua: N, temp_zinco_dia: N, temp_zinco_noite: N, temp_telha_dia: N, temp_laje_dia: N, temp_laje_noite: N, temp_ritmo: F, subsolo_temp: F, fogo_m: P, fogo_c: Z, fogo_dentro: P },
  previsao: { horas: 'lista:numero>0', janela_h: P, emissao_h: P, certeza_ja: F, certeza_cai_h: P, certeza_min: F, erro_temp_dia: Z },
  sinais: { dura_min: P, frase_cada_min: P, frase_certa_min: Z, repete_dias: Z, repete_regime_dias: Z, falso: F, perde: F, olhar_s: P, olhar_pratica: Z, trovao_min: P, fechando_min: P, terra_min: P, urubu_min: P, vento_sul_min: P, cicatriz_min: P, formiga_min: P, cupim_min: P, cigarra_min: P, sapo_min: P, halo_min: P },
  estragos: { vento_porta: F, porta_por_min: F, porta_raio_m: P, porta_cada_min: P, granizo_vento: F, granizo_chance: F, janela_por_min: F, janela_raio_m: P, janelas_por_temporal: 'inteiro' },
  lama: { de: F, ate: F, anda: F, suja_m: Z, cai_vel: Z, cai_m: F, cai_s: P, cai_suja: F, firme_s: Z, frase_cada_min: P, pisos: 'mapa:numero0a1' },
  som: {
    malha_ate_m: P, junta_s: Z, junta_m: P, celulas_por_passo: P, fila_max: 'inteiro', campos: 'inteiro', memoria: 'inteiro',
    parede: { parede: Z, janela: Z, janela_aberta: Z, porta: Z, porta_aberta: Z, tabua: Z, cortina: Z, muro: Z, cobogo: Z, tabuas: Z, zinco: Z, vidro: Z, portao: Z, quebrada: Z, mureta: Z, grade: Z, cerca: Z, guarda_corpo: Z, vao: Z },
    laje: Z, degrau_m: Z, sobe_m: Z, movel_alto: Z, beco: P, beco_largura: 'inteiro', laje_aberta: P, pisos: 'mapa:numero>0',
    chuva: F, chuva_de: F, chuva_ate: F, chuva_dentro: F, vento: F, trovao_abafa: F, trovao_dura_s: Z, fundo_cobre: F, fundo_de: F, fundo_guarda_s: P,
    grosso_abrigo: Z, grosso_ventilado: Z, grosso_subsolo: Z, grosso_morro_m: Z, grosso_morro_max: Z, importante: F, rumo_erro: Z, minimo: F, escuta: { segundos: P, porta_m: P, livre_m: P, dormindo: F, ruido: F, abafa_de: F, perde: F, perto_m: P, muitos: 'inteiro', setas: 'inteiro' },
  },
  distante: { cada_min: FAIXA, rareia_dias: P, tenta_min: P, minimo_m: P, fracao_longe: F, alcance: { tiro: P, grito: P, latido: P, sirene: P }, peso: { tiro: Z, grito: Z, latido: Z, sirene: Z }, tiro_ate_dias: Z, grito_ate_dias: Z, sirene_ate_dias: Z, sirene_min: FAIXA, sirene_cada_s: P, sirene_acaba: F, latido_horda: 'inteiro', corpo: F, tiros: 'lista:inteiro', tiro_cada_s: FAIXA },
  cheiro: { alcance: { sangue: P, ferida: P, comida: P, cadaver: P, fumaca: P, corpo: P, lixo: P }, atrai: 'lista:texto', vento: F, chuva: F, umido: F, sutil: F, porta_fechada: F, porta_aberta: F, laje: F, janela_aberta: F, contra_vento: Z, cadaver_encobre: F, sentir: F, frase_igual_min: P, meia_vida_min: 'mapa:numero>0', lava_por_min: F, junta_m: P, max_fontes: 'inteiro', minimo: F, guarda_s: P, cadaver_dias: { comeca: Z, cheio: P, some: P }, cadaver_calor: Z, ossada: F, ensacado: F, corpo_sujeira: F, corpo_sangue: F, frase_cada_min: P, rastro: { cada_m: P, max: 'inteiro', alcance: P, meia_min: P, limpo: F, chuva: F, perto_m: P, forca: F, piso: F, pisos: 'mapa:numero0a1' } },
}, extra(d, tudo, erro) {
  if (d.atividade.seco !== 0.25 || d.atividade.umido !== 0.85) erro('atividade', 'o prompt mestre fixa smoothstep(0,25; 0,85)');
  const custo = { parede: 8, porta: 4, janela: 3 }; for (const [n, v] of Object.entries(custo)) if (d.som.parede[n] !== v) erro(`som › parede › ${n}`, `o prompt mestre pede ${v} m`); if (d.som.laje !== 10) erro('som › laje', 'o prompt mestre pede 10 m');
  const climas = tudo.climas || {}; let antes = 0;
  for (const [r, reg] of Object.entries(d.regioes)) {
    if (reg.ate_x <= antes) erro(`regioes › ${r} › ate_x`, 'as regiões vão de oeste para leste'); antes = reg.ate_x;
    if (reg.meses?.length !== 12) { erro(`regioes › ${r} › meses`, 'precisa de 12 meses'); continue; }
    reg.meses.forEach((m, i) => {
      for (const c of ['t', 'ur']) if (!Array.isArray(m[c]) || m[c].length !== 2 || !(m[c][0] < m[c][1])) erro(`regioes › ${r} › mês ${i + 1} › ${c}`, 'esperava [mínimo, máximo]');
      for (const e of Object.keys(m.ceu || {})) if (climas[e]?.tipo !== 'ceu') erro(`regioes › ${r} › mês ${i + 1} › ceu › ${e}`, 'estado do céu desconhecido');
      for (const e of Object.keys(m.dias || {})) if (e !== 'normal' && climas[e]?.tipo !== 'regime') erro(`regioes › ${r} › mês ${i + 1} › dias › ${e}`, 'regime desconhecido');
      if (!Object.values(m.ceu || {}).some((p) => p > 0) || !Object.values(m.dias || {}).some((p) => p > 0)) erro(`regioes › ${r} › mês ${i + 1}`, 'algum peso precisa ser maior que 0');
    });
  }
} };
