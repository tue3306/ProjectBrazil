// Esquema de data/balance/inicio.json: a casa onde a pessoa acorda, a mochila de saída, o celular e os três jeitos de jogar.
const P = 'numero>0', Z = 'numero>=0', U = 'numero0a1';
export default {
  forma: 'objeto',
  campos: {
    celular: {
      tela_min: P, parado_min: P, poupa_gasto: U, flash_min: P, nasce_carga: 'lista:numero0a1', aviso: 'lista:numero0a1', molha: U, seca: U,
      margem: { rua: Z, teto: Z, temporal: Z, por_dia: Z, max: P }, chegou_m: P, refaz_m: P, detalhe_m: P, refaz_s: P,
      rota: { passo_m: P, liga_m: P, entra_m: P, reto_m: P, fora_da_via: P, volta_m: P, ponta_m: P, ligas: 'lista?' }, luz: { cor: 'texto', alcance: P, forca: P, flash_cor: 'texto', flash_m: P, flash_forca: P, flash_abre: P },
      carga: { tomada_min: P, carro_min: P, bolso_enche: P, bolso_vem: 'lista:numero0a1', bolso_tomada_min: P, manivela_s: P, manivela_da: U, sol_min: P, sol_de: U },
      rede: { casas: 'mapa:numero0a1', antena: U, bairro_m: P, dura_d: 'lista:inteiro', senha_s: P, cada_h: P, acerta_d: P, olha_m: P, lugares: P, alivia: U, uteis: 'lista:texto' },
      toque: { minima: U, arma_s: P, espera_min: P, toca_min: P, cada_s: P, alcance: P, gasta: U, pisa_m: P, pisa: U, estraga: U, por_hora: U, descansa_h: P, longe_m: 'lista:numero>0', bolso_min: P }, mensagens: { perto_m: P, longe_m: P },
    },
    album: { familias: P, retratos: P, chance: U, puxa: Z, casa_m: 'lista:numero>0', guardou: 'qualquer' },
    casa: { acalma: Z },
    mochila: { arma_de_fogo: U, kits: 'mapa:qualquer', fogo: 'lista:qualquer' },
    tarefas: { hora: Z, primeira_min: Z, alivio: U, quanto: 'mapa:lista:inteiro', premio: { bolsa: 'texto', de_m: P, ate_m: P, temas: 'mapa:qualquer' } },
    jeitos: 'mapa:texto', jeito_fica: 'lista:texto',
  },
  extra(d, tudo, erro) {
    const existe = (onde, id) => { if (!tudo.itens?.[id]) erro(onde, `item que não existe: ${id}`); };
    for (const [id, k] of Object.entries(d.mochila?.kits || {})) { if (!(k.peso > 0)) erro(`mochila › kits › ${id}`, 'falta peso'); for (const parte of ['leva', 'surpresa']) { if (!Array.isArray(k[parte]) || !k[parte].length) erro(`mochila › kits › ${id}`, `falta ${parte}`); for (const [item, n] of k[parte] || []) { existe(`mochila › kits › ${id}`, item); if (!(n >= 1)) erro(`mochila › kits › ${id}`, `${item} sem quantidade`); } } }
    for (const [tema, l] of Object.entries(d.tarefas?.premio?.temas || {})) for (const [item] of l) existe(`tarefas › premio › ${tema}`, item);
    for (const l of d.album?.guardou || []) for (const [item] of l) existe('album › guardou', item);
    for (const [arma, bala] of d.mochila?.fogo || []) { existe('mochila › fogo', arma); existe('mochila › fogo', bala); }
    for (const [j, p] of Object.entries(d.jeitos || {})) if (!tudo.opcoes?.predefinicoes?.[p]) erro(`jeitos › ${j}`, `predefinição que não existe: ${p}`);
  },
};
