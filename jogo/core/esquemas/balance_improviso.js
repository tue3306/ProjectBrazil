// Esquema de data/balance/improviso.json: custo, risco e alcance do que a pessoa inventa na hora. Quem lê é sim/improviso.js e os improviso_*.js.
const U = 'numero0a1', Z = 'numero>=0', P = 'numero>0', L = 'lista:texto', F = 'lista:numero', M = 'mapa:numero>0', Q = 'lista';
export default {
  forma: 'objeto',
  campos: {
    notas: 'texto',
    nado: { cada_s: P, boia_s: Z, nada_s: Z, corre_s: Z, carga_s: Z, bota_s: Z, aviso: U, afunda_s: P, salva_s: P, sobe: 'numero0a1', volta_em: U, agarrado: P, margem_m: P, fundo: U, barulho_m: Z },
    tereza: { de_m: P, ate_m: P, por_pano_m: P, panos: M, no_s: P, desce_s_m: P, sobe_s_m: P, folego_desce: U, folego_sobe: U, queda: U, queda_carga: U, queda_chuva: U, queda_braco: U, queda_nivel: U, gasta: U, carga_max: P, alcance_m: P },
    segura: { dano: U, folego_golpe: U, folego_peso: U, folego_s: U, minimo: U, comeca: U, tombo_s: P, alcance_m: P, panico: U },
    espreita: { moveis: 'mapa:numero0a1', cama: U, camas: L, ouve_m: P, cada_s: P, raspa: U, raspa_som_m: Z, ouvir_s: P, amarra_s: P, amarra: L, tonto_s: P, susto: U, olhar_s: P, guardou: Q, guardou_n: F },
    corpos: { disfarce_min: P, sujeira: U, exposicao: U, estresse: U, tristeza: U, vivo: U, avisa_s: P, agarra_s: P },
    chave: { procura_s: P, raio_m: P, acha: U, descansa_h: P },
    catar: { s: P, retalho: F, peca: U, bolso: U, nome: U, pecas: M, sapatos: M, bolsos: M, cond: F },
    hidrante: { abre_s: P, fecha_s: P, som_m: P, som_s: P, ar_m: P, ar: U, molha_m: P, molha: U, acorda_m: P, fogo_m: P, fogo: U, pressao: U, litros: P },
    orelhao: { anota_s: P, liga_s: P, de_m: P, ate_m: P, toca_s: P, cada_s: P, alcance: P, sobra_d: Z, opcoes: P, respira: U, numeros_max: P },
    sirene: { liga_s: P, toca_s: P, cada_s: P, alcance: P, gasta: U, carga: F, recarrega_d: P },
    extintor: { alcance_m: P, arco: P, seca: U, tonto_s: P, zonzo_s: P, fogo_m: P, fogo: U, som_m: P, fim_s: P, tosse: U, nuvem_s: P },
    sal: { gasta: U, risca_s: P, passadas: P, raio_m: P, seca: U, tonto_s: P, manca_s: P, folga_s: P, umido: U, derrete_h: Z, chuva_min: Z },
    pano: { s: P, serve: L, rasga: U },
    casa: { longe_m: P, perto_m: P, horas: P, max: P, taxa: { aberta: Z, fechada: Z, trancada: Z }, peso: { aberta: M, fechada: M, trancada: M }, moveis: P, bilhete: U, espera_h: P, ferido: U, dois: U, repara_m: P, diz_intacta: U, panico: U },
    costas: { pega_s: P, alcance_m: P, velocidade: U, folego_s: U, folego_pega: U, minimo: U, comeca: U, forca_min: U, fraco: U, ferida: U, altura_m: P, atras_m: P, fala_s: F, perigo_m: P, conta_m: P, casa_m: P, deixa_m: P, deixa_min: P, culpa: U, conf_depois: U, alivio: U, descansa_min: P },
    encontro: { chama_s: P, fala_s: P, gasta: U, folga_h: P, tenta_h: P, responde: U, casos: M, quer: M, de_m: P, ate_m: P, proposta_min: P, horas: F, antes_min: Z, falso_min: Z, tarda_min: P, espera_min: P, lembra_min: P, cena_m: P, nota_m: P, bote_m: P, fala_m: P, tolera_min: Z, atraso_conf: U, conf_depois: U, fica_min: P, bondade: U, alivio: U, culpa: U, morre: U, morre_noite: U, deixa: U, resto_dias: P, da: Q },
    tv: { dias: P, cheios: P, sozinha: P, anuncia: P, horas: F, ve_m: P, ouve_m: P, prende_m: P, para_m: P, max: P, tristeza: U, panico: U, volta_panico: U, de_m: P, ate_m: P, lugares: Q, caiu_dia: P, caiu_h: P, cena_m: P, povo: P, eles: Z, colchonetes: Z, doado: Q },
    estudio: { porta_dia: P, porta_h: P, fim_dia: P, fim_h: P, de_m: P, ate_m: P, fundo_m: P, cena_m: P, lugares: Q, nunca: L, nomes: P, le_nomes: P, colchoes: Z, tanque_l: P, resto_l: P, conf: U, sobras: Q, fala_s: P, folga_h: P, fita_h: P, fama_h: P, fama: U, fama_conf: U, junto_m: P, chama_m: P, chama_n: P, pesos: 'mapa:numero', pesos_com: 'mapa:numero', vem_h: F, espera_h: P, perto_m: P, bate_h: P, nome_vivo: U, nome_vivo_com: U, traz: Q, tristeza: U, panico: U, culpa: U },
    carro: { dia: P, hora: P, janela_min: P, noites: P, de_m: P, ate_m: P, perto_m: P, para_m: P, anda_ms: P, segue_ms: P, gente: P, max: P, puxa_m: P, foge_s: P, pega_m: P, limpo_m: P, som_m: P, ouve_m: P, ve_m: P, longe_m: P, distrai: U, distrai_s: P, cada_s: P, bateria_h: P, gasta_min: U, gasta_ligado: U, minimo: U, panico: U, conf: U, conf_salvo: U },
    virada: { dia: F, teste1_min: P, teste2_min: P, conta_min: P, show_min: P, praia_h: P, volta_h: P, acha_m: F, passo_m: P, agua_m: P, longe_m: P, perto_m: P, multidao: P, lota: P, pega_m: P, volta_s: P, solta_m: P, anda: P, alcance: P, vento_ms: P, tiro_s: F, central_s: P, panico: U, alivio: U },
    rotina: { dia: P, de: P, ate: P, praca_de: P, praca_ate: P, semana: P, acha_m: P, larga_m: P, pontos: P, raio_m: P, max: P, ve_m: P, pega_m: P, quebra_m: P, volta_s: P, anda: P, olha_s: P, encosta_m: P, parado_ms: P, sobe_s: P, desiste_s: P, linha_m: P, desce_s: P, levanta_s: P, recuo_s: P, fala_s: P, panico: U, estresse: U },
    fila: { dia: P, tenta_min: P, de_m: P, ate_m: P, cena_m: P, gente: P, min: P, conf: U, passo_s: P, lugar_m: P, fura_m: P, solta_m: P, graca_s: P, avisos: P, tolera_s: P, corre: P, vez_s: P, fecha_s: P, calou_s: P, volta_h: Z, ouve_m: P, ve_m: P, fala_s: P, encerra_s: P, recuo_s: P, cheira_s: P, sangue: U, quebra_m: P, panico: U, lugares: Q, comida: L, guarda: { remedio: Q, comida: Q } },
    mordida: { prazo_h: P, idade: P, ve_m: P, febre_de: P, sinal: { aberta: U, coberta: U, febre: U }, espera_min: P, sobra: U, culpa_h: U, culpa_mentira: U, franco: U, estresse: U, peso_calou: U, espalha: U, cuida_m: P, roda_m: P, amarra_m: P, solta_s: P, solta_febre_s: P, laco_s: P, despede_s: P, base_depois: U, volta: U, volta_h: F, conf_volta: U,
      mente: { base: U, conf: U, conversa: U, coberta: U, febre: U, repete: U, socorros: U }, reage: { conf: U, lealdade: U, afeto: U, coragem: U, parente: U, febre: U, varia: U, fica: U, amarra: U, como: 'mapa:numero' } },
  },
  extra(d, tudo, erro) {
    const itens = tudo.itens || {}, moveis = tudo.moveis || {}, tem = Object.keys(itens).length > 0, item = (l, onde) => { for (const i of l || []) if (tem && !itens[i]) erro(onde, `item que não existe: ${i}`); };
    item(Object.keys(d.tereza?.panos || {}), 'tereza › panos'); item(d.espreita?.amarra, 'espreita › amarra'); item(d.pano?.serve, 'pano › serve'); for (const k of ['pecas', 'sapatos', 'bolsos']) item(Object.keys(d.catar?.[k] || {}), `catar › ${k}`);
    for (const g of d.espreita?.guardou || []) if (!Array.isArray(g) || !(g[1] > 0) || !(g[2] > 0) || (tem && !itens[g[0]])) erro('espreita › guardou', `"${g}" precisa ser [item que existe, quantidade, peso]`);
    for (const g of d.tv?.doado || []) if (!Array.isArray(g) || !(g[1] > 0) || (tem && !itens[g[0]])) erro('tv › doado', `"${g}" precisa ser [item que existe, quantidade]`); if (d.tv && !(d.tv.cheios < d.tv.sozinha && d.tv.sozinha <= d.tv.anuncia && d.tv.anuncia < d.tv.dias && d.tv.de_m < d.tv.ate_m)) erro('tv', 'a ordem precisa ser cheios, sozinha, anuncia, dias; e de_m menor que ate_m');
    for (const g of [...(d.estudio?.sobras || []), ...(d.estudio?.traz || []).flat()]) if (!Array.isArray(g) || !(g[1] > 0) || (tem && !itens[g[0]])) erro('estudio', `"${g}" precisa ser [item que existe, quantidade]`); if (d.estudio && !(d.estudio.fundo_m >= 5 && d.estudio.porta_dia < d.estudio.fim_dia && d.estudio.de_m < d.estudio.ate_m)) erro('estudio', 'fundo_m pelo menos 5, porta_dia antes de fim_dia e de_m menor que ate_m');
    for (const g of Object.values(d.fila?.guarda || {}).flat()) if (!Array.isArray(g) || !(g[1] > 0) || (tem && !itens[g[0]])) erro('fila › guarda', `"${g}" precisa ser [item que existe, quantidade]`); if (d.fila && !(d.fila.de_m < d.fila.ate_m && d.fila.solta_m > d.fila.fura_m && d.fila.gente > d.fila.min)) erro('fila', 'de_m menor que ate_m, solta_m maior que fura_m e gente maior que min');
    for (const l of d.encontro?.da || []) for (const g of l) if (!Array.isArray(g) || !(g[1] > 0) || (tem && !itens[g[0]])) erro('encontro › da', `"${g}" precisa ser [item que existe, quantidade]`);
    if (Object.keys(moveis).length) for (const m of [...Object.keys(d.espreita?.moveis || {}), ...(d.espreita?.camas || [])]) if (!moveis[m]) erro('espreita', `móvel que não existe: ${m}`);
    if (d.tereza && !(d.tereza.de_m < d.tereza.ate_m)) erro('tereza', 'de_m precisa ser menor que ate_m'); if (d.orelhao && !(d.orelhao.de_m < d.orelhao.ate_m)) erro('orelhao', 'de_m precisa ser menor que ate_m');
  },
};
