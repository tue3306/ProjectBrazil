// Esquema de data/balance/ameaca.json. A linguagem dos tipos está explicada em core/dados.js.
const n = 'numero>=0', p = 'numero>0', f = 'numero0a1', faixa = 'lista:numero';
const campos = (texto) => Object.fromEntries(texto.trim().split(/\s+/).map((c) => { const [nome, t = 'n'] = c.split(':'); return [nome, { n, p, f, faixa }[t]]; }));
const TIPO = campos('vel:p lento:p vida:p absorve:p seca:p ar_max:f reserva:f forca:p ossos:p'), GOLPE = campos('cabeca tronco membro arranca:f tomba sangue');
const MISTURA = campos('comum recente encharcado ressecado coro'), PARTES6 = campos('cabeca tronco braco_e braco_d perna_e perna_d');
const REGIOES = campos('agua cerrado superquadras esplanada cidade_satelite sol_da_chapada serra_mata suburbio centro_porto orla morro_da_alvorada rural minas_vila minas_mina minas_favela garoa_centro garoa_fabril garoa_periferia');
export default { forma: 'objeto', campos: {
  atividade: campos('seco:f umido:f neutra:f dorme:f acorda:f variacao:f agito_teto:f agito_meia_s:p agito_toque:f agito_golpe:f'),
  agua_no_corpo: campos('absorve_min:p seca_min:p chuva_minima:f chuva_piso:f chuva_pressa:p molhar_piso:f fogo_seca_por_s:f'),
  tipos: { comum: TIPO, recente: TIPO, encharcado: TIPO, ressecado: TIPO, coro: TIPO },
  casca: campos('minimo:f por_protege:p absorve:f'), evolui: { ...campos('agua_min:p sol_min:p volta_min:p longe_max_min:p'), secura: 'lista:numero0a1' },
  movimento: campos('variacao:f vagar:p investigar:p perseguir:p rastejar:p rastejar_min:p curva:p curva_ativo:p subida:f agua:f travado_abaixo:f travado_passo_s:p travado_pausa_s:p separa:p separa_forca:p fila_de:p fila_ate:p fura_fila passada:p corpo_m:p espreme_m:p afasta_vel:p'),
  despertar: campos('umidade_por_s:p longo_s:p curto_s:p som_s:p toque_s:p espasmo_por_s espasmo_s:p avisa_ate:p'),
  visao: campos('alcance:p cone:p canto:p canto_fator:f minimo:p escuro:f chuva:f neblina:f agachado:f parado:f correndo:p atras_de_algo:f luz_na_mao:p cacando:p por_s:p base_por_s:p esquece_por_s:p desconfia:f furtividade:f disfarce:f a_cada_s:p'),
  audicao: campos('sobra_min forca_min:f dorme_sobra dorme_sobra_ativo dorme_forca:f dorme_forca_ativo:f dorme_perto_m:p dorme_perto_alc:f erro_m colega:f bicho:f cansa_do_mesmo:f coro:f coro_erro_m coro_junta_m:p'),
  olfato: campos('a_cada_s:p minimo:f'), toque: campos('raio:p tornozelo_raio:p tornozelo_ativ:f tornozelo_chance_s:f'),
  memoria: campos('cacando_s:p som_s:p procura_s:p procura_raio:p espera_porta_s:p paciencia_s:p adianta'),
  ataque: campos('alcance:p preparo_s:p preparo_ativo_s:p recupera_s:p erra_base:f erra_correndo:f agarra:f arranhao:faixa mordida:faixa morde_a_cada_s:faixa derruba_com:p derruba:f derruba_costas:f derruba_s:faixa sujo:f costas:p vagas:p vagas_beco:p beco_m:p barra_m:p'),
  comer: campos('por_s:p atento:f som_a_cada_s:p acha_ate:p interesse:f velho:f fresco_min:p banquete:f'),
  partes: { ...campos('cabeca:p tronco:p braco:p perna:p variacao:f ao_meio:f mandibula:f ventre:f'), alvo_em_pe: PARTES6, alvo_no_chao: PARTES6 },
  golpes: { corte: GOLPE, contusao: GOLPE, perfura: GOLPE, fogo: GOLPE, tiro: GOLPE, carro: GOLPE, queda: GOLPE, explosao: GOLPE },
  empurrao: campos('cai:f recuo_m:p atordoa_s:p chao_s:faixa'), porta: campos('dano:p a_cada_s:p encostada_cede:f ouve_por_s:p peso_dos_outros peso_max'),
  travessia: campos('janela_s:p mureta_s:p corte_dano tomba:f vez_s:p'), escalada: campos('atividade:f espera_s:faixa tenta:f muro_s:p apoio_s:p cai:f procura_m:p longe_m:p pega_m:p apoio_min:p braco_m:p'), queda: campos('tropeca:f machuca_acima:p dano_por_m:p quebra_perna_acima:p quebra_perna:f chao_s:faixa'),
  fogo: campos('dano_por_s:p aguenta:p dura_s:p encharcado_custa:p molhado_custa:p espalha:f vel:p chuva_apaga:p raio_explosao:p raio_por_forca:p dano_explosao:p'),
  sons: campos('gemido_a_cada_s:faixa gemido_ate:p por_segundo:p coro_a_cada_s:faixa coro_area_s:p coro_roda_s:p coro_ativ:f grito_chance:f'),
  niveis: campos('completo_m:p folga_m:p cacando_m:p completos_max:p cena_max:p reduzido_s:faixa mortos_max:p decompoe_dias:p'),
  refugio: campos('abaixo:f raio:p ganho_min:f'), disfarce: campos('minutos:p exposicao:f sujeira:f chuva_lava_por_min tempo_s:p'),
  ninho: campos('tempo_s:p seres:faixa pega_por_dia:f max:p separa:p abstratos exposicao:f'),
  populacao: { por_bloco: REGIOES, tipos: { seco: MISTURA, meio: MISTURA, umido: MISTURA, campo: MISTURA }, ...campos('aglomera:p bloco_max:p grupo_chance:f grupo:faixa monta_m:p desmonta_m:p sombra:p sol:p inicio_livre_m:p nasce_longe_m:p escondido_m:p dentro:f laje:f subsolo:p'), lugares: 'mapa:numero' },
  migracao: campos('por_hora:f desce chuva chamado_por_tick:f tick_min:p alcance_min:p chamado_dura_min:p chamados_max:p ninho_puxa'),
  condicao: 'mapa:mapa:numero', cerco: { ...campos('ondas:p primeira:p mais folga_s:p comeco_s:p leva:p leva_s:p de_m:p ate_m:p umidade:f aponta_s:p preso_s:p'), mochila: 'lista', premios: 'lista' },
  crescente: campos('trancados vira_por_dia:f recente_dias:p chegam_por_dia esperto_de esperto_ate:p esperto_memoria esperto_trinco:f'),
  horda: campos('primeiro_dia intervalo_dias:faixa marcada_dias:p marcada_hora seres:faixa por_dia max:p raio_junta:p longe_m:faixa vel:p passa_perto_m:p dura_h:p avisa_m:p marco_m:p marco_s:p perde_m:p'),
  diretor: campos('sobe_viu:f sobe_agarrou:f sobe_feriu:f sobe_perto:f meia_min:p calmo_abaixo:f calmo_min:p folga_min:p longe_m:faixa'),
  reacao: campos('corta_de:f cabeca_de:f cabeca_s:p zonzo_s:p braco_solta:f braco_s:p braco_agarra:f perna_joelho perna_joelho_s:p perna_s:p perna_vel:f tronco_de:f'),
  respiro: campos('cacada_s:faixa refaz:p cansado_vel:f cansado_memoria:f recuo_s:faixa recuo_m:faixa vista:f ouvido:f perto_m:p alivio:f perigo_s:p pico:f tregua_min adia_max manha tarde noitinha noite'),
  bote: campos('atividade:f de_m:p ate_m:p chance_s arma_s:p trava_s:p voa_s:p vel:p folga_s:p derruba:f tombo_s:faixa'),
  jeitos: campos('estatua:p estouro_m:p estouro_expoe:f estouro_suja:f'),
  esconder: { ...campos('entra_s:p longe_m:p passa_m:p passa_s:p acha_s:f cama:p panico sangue respira:f respira_folego:f folego_min:f arfa_m:p abre_s:p bote_s:p susto:f'), moveis: 'mapa:texto' },
  armados: { leva: 'mapa:numero0a1', armas: 'mapa:mapa:numero', escudo: 'mapa:numero0a1', ...campos('carga:faixa cond:faixa colapso:faixa calmo_dias calmo_m:p espera_s:faixa aviso_s:faixa depois_s aviso_som_m:p de_m:p ate_m:p desnivel_m:p tenta:f vira:p erra_m:p torto:p abre:p seco_treme:p seco_demora:p molhado_falha:f dano_gente:f teto_gente:f pega_no_carro:f dano_no_carro:p') },
  frases: campos('entre_s:p mesma_s:p'), pontos: { ...campos('a_cada_s:p ve_m:p ve_pequena_m:p claridade:f preso_ouve_m:p nevoa_encharcado'), gente: 'mapa:texto' },
}, extra(d, tudo, erro) {
  const confere = (obj, onde) => { for (const [k, v] of Object.entries(obj || {})) if (Array.isArray(v) && !['secura', 'mochila', 'premios'].includes(k) && (v.length !== 2 || !(v[0] <= v[1]))) erro(`${onde} › ${k}`, 'faixa precisa de 2 números, o menor primeiro'); else if (v && typeof v === 'object' && !Array.isArray(v)) confere(v, `${onde} › ${k}`); };
  for (const g of Object.keys(d)) confere(d[g], g); if (d.atividade && !(d.atividade.seco < d.atividade.umido)) erro('atividade', 'seco precisa ser menor que umido'); if (d.atividade && !(d.atividade.dorme < d.atividade.acorda)) erro('atividade', 'dorme precisa ser menor que acorda');
  if (d.populacao && !(d.populacao.monta_m < d.populacao.desmonta_m)) erro('populacao', 'monta_m precisa ser menor que desmonta_m');
  for (const l of ['mochila', 'premios']) for (const v of d.cerco?.[l] || []) if (!Array.isArray(v) || !(v[1] > 0) || (tudo.itens && Object.keys(tudo.itens).length && !tudo.itens[v[0]])) erro(`cerco › ${l}`, `"${v}" precisa ser [item que existe, quantidade]`);
  for (const [lugar, m] of Object.entries(d.condicao || {})) for (const t of Object.keys(m)) if (!(t in MISTURA)) erro(`condicao › ${lugar}`, `"${t}" não é tipo de infectado`);
  const A = d.armados, fogo = tudo['balance/combate']?.fogo; if (A) { if (!(A.de_m < A.ate_m)) erro('armados', 'de_m precisa ser menor que ate_m'); for (const id of Object.keys(A.leva || {})) if (!A.armas?.[id]) erro(`armados › leva › ${id}`, 'falta dizer quais armas este traje leva'); for (const [id, m] of Object.entries(A.armas || {})) { if (!(A.leva?.[id] > 0)) erro(`armados › armas › ${id}`, 'falta a chance em leva'); for (const a of Object.keys(m)) if (fogo && fogo[a]?.tipo !== 'fogo') erro(`armados › armas › ${id}`, `"${a}" não é arma de fogo em balance/combate.json`); } }
  for (const [id, m] of Object.entries(d.esconder?.moveis || {})) if ((m !== 'dentro' && m !== 'debaixo') || (tudo.moveis && Object.keys(tudo.moveis).length && !tudo.moveis[id])) erro(`esconder › moveis › ${id}`, 'precisa ser um móvel que existe, com "dentro" ou "debaixo"');
  for (const id of Object.keys(d.populacao?.lugares || {})) if (tudo.predios && Object.keys(tudo.predios).length && !tudo.predios[id]) erro(`populacao › lugares › ${id}`, 'não existe em predios.json');
} };
