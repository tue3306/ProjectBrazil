// Esquema de data/balance/cenas_gente.json: vizinho de parede, porta-malas com barulho, pergunta no rádio, último ônibus, guarita, cão de farda e a primeira hora.
const C = 'numero0a1', P = 'numero>0', F = 'lista:numero', TRES = { firme: C, interesseiro: C, falso: C };
export default { campos: {
  parede: { gente: C, hora: F, series: 'inteiro', pausa_s: F, bate_s: P, ouve_m: P, fala_m: P, raiva_max: 'inteiro', conf: C, noites: 'inteiro', acorda: C },
  mala: { pesos: { gente: C, cao: C, serenado: C }, ouve_m: P, voz_s: F, nota: C, nota_torto: TRES, aguenta_h: P, conf: C, cao_conf: C, sede: C, ouvido_s: P },
  radio: { gasta: C, segundos: P, desconfia_nivel: 'inteiro' },
  onibus: { placa_m: P, ve_m: P, chega_m: P, verdade: C, por_conversa: C, esperou: C, espera_min: P, parte_h: P, diesel_l: P, peca_min: C, conf: C },
  guarita: { balas: 'inteiro', trocas: 'inteiro', leva: 'inteiro', ouve_m: P, area_max: P, conf: C, solto_conf: C, chama_n: 'inteiro' },
  cao: { chance: C, conf: C, fome: C, treino: C },
  comeco: { agua_l: P, agua_volta_h: F, agua_raio_m: P, janela_m: P, janela_ve_m: P, vista_sobe: P },
}, extra(d, tudo, erro) { for (const [onde, v] of [['parede › hora', d.parede?.hora], ['parede › pausa_s', d.parede?.pausa_s], ['mala › voz_s', d.mala?.voz_s], ['comeco › agua_volta_h', d.comeco?.agua_volta_h]]) if (Array.isArray(v) && (v.length !== 2 || v[0] > v[1])) erro(onde, 'esperava [menor, maior]'); } };
