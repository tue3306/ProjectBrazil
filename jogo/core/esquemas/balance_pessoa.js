// Esquema de data/balance/pessoa.json: aprendizado, medos, traços que a vida dá, andar, tropeço, queda, crônica e herança.
const N = 'numero>0', Z = 'numero>=0', P = 'numero0a1';
export default { forma: 'objeto', campos: {
  aprender: { custo: 'lista:numero>0', base: N, folga: Z, facil: N, minimo: P, repetir_peso: Z, repetir_meia_vida_h: N, jeito_profissao: N, teoria_bonus: Z, sonolento: Z, sonolento_leitura: P, exausto: Z, exausto_leitura: P },
  livro: { minutos: N, pontos: Z, teoria: Z, ate_nivel: 'inteiro' },
  video: { minutos: N, pontos: Z, teoria: Z, ate_nivel: 'inteiro', chance_computador: P, chance_tv: P, som_cada: N },
  aula: { minutos: N, pontos: Z, teoria: Z, por_diferenca: Z, diferenca_max: N, descanso_h: Z, distancia: N, ensinar_pontos: Z },
  esquecer: { dias_sem_usar: N, por_dia: P, piso: P },
  corpo: { idoso: { de: 'inteiro', efeitos: 'mapa:numero' }, jovem: { ate: 'inteiro', efeitos: 'mapa:numero' }, protese_perna: 'mapa:numero', por_massa: 'mapa:numero' },
  medo: { cada_s: N, altura_m: N, altura_raio: N, escuro: P, sangue_raio: N, fogo_raio: N, panico_por_s: Z, estresse_por_min: Z, teto: P, frase_cada_min: N, cidade_por_hora: Z },
  vida_calma_min: N,
  vida: 'lista',
  criacao: { max_tracos: 'inteiro', tracos_sorteados: 'lista:inteiro', chance_apelido: P, chance_oculos: P, chance_protese: P },
  andar: { ritmo: { altura_media: N, por_metro: N, idade_de: N, por_ano: P, minimo: N, maximo: N, protese: N }, taxa_arranque: N, taxa_freio: N, peso_arranque: Z, peso_correr: P, sobe_escada: N, desce_escada: N, costas: N, pisos: 'mapa:numero>0', molha_agua_rasa: Z, molha_agua_funda: Z, folego_agua_funda: Z, suja_lama: Z, contorna: { ritmo: P, de_frente_m: Z, finos: 'lista:texto' } },
  tropeco: { sangue_correndo: P, molhado_correndo: P, sangue_andando: P, chuva_de: P, escuro_de: P, escuro_correndo: P, escuro_panico: P, panico_de: P, sapato: 'mapa:numero>0', dur_escorregao: N, dur_tropeco: N, respiro_s: Z, gravidade: 'lista:numero0a1' },
  corpo_a_corpo: { raio: N, freio: P, empurra: Z, ombro_vel: N, ombro_recuo: Z, ombro_folego: P, ombro_respiro_s: Z, ombro_derruba: P },
  janela: { corta: P, gravidade: 'lista:numero0a1', limpar_s: N, som: N, mureta_s: Z, mureta_queda_max: Z, mureta_folego: P },
  queda: { sem_dano: N, deitado_por_metro: Z, rola_max: N, rola_chance: P, rola_nivel: P, rola_folego: P, rola_carga: P, rola_s: N },
  costas: { por_min: P, por_min_peso: P, alivia_min: P, dormindo_min: P, trava_em: P, sobra: P, pior_com_carga: N, dor: P },
  voltar: { horas: N, sangue: P, corpo: P },
  cronica: { max_fatos: 'inteiro', elos_na_morte: 'inteiro', cercado_raio: N, cercado_n: 'inteiro', nivel_grave: 'inteiro', noite_ruim: P, noite_curta_h: N, corrida_longa_m: N, fuga_min: N, cresce_max: N, repetir_min: N, janela_h: 'mapa:numero>0' },
  heranca: { ler_min: N, parte: P, ate_nivel: 'inteiro', dias_do_corpo: N },
}, extra(d, tudo, erro) {
  if (d.aprender?.custo?.length !== 10) erro('aprender › custo', 'precisa de 10 números, um por nível');
  for (const [i, v] of (d.vida || []).entries()) {
    if (!tudo.tracos?.[v.traco]) erro(`vida › ${i}`, `traço que não existe: ${v.traco}`);
    if (typeof v.conta !== 'string' || !(v.n > 0)) erro(`vida › ${i}`, 'precisa de conta (texto) e n maior que 0');
    for (const x of v.exceto || []) if (!tudo.tracos?.[x]) erro(`vida › ${i} › exceto`, `traço que não existe: ${x}`);
  }
} };
