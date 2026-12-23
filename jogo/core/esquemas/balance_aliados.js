// Esquema de data/balance/aliados.json: índole de quem anda com o jogador, como chamar, quanto custa, sinais antes da traição e o amigo que salva.
const P = 'numero>0', F = 'lista:numero', C = 'numero0a1', I = ['firme', 'interesseiro', 'falso'], tres = (v) => Object.fromEntries(I.map((i) => [i, v]));
export default { forma: 'objeto', campos: {
  indole: { pesos: tres(P), colapso: tres('numero'), fama: tres('numero'), minimo: P, deduz: { falso: C, interesseiro: C }, tracos: tres('mapa:qualquer') },
  fama: { divide: P, mau: P }, assobio: { alcance_m: P, ouve_m: P, espera_h: P, vem: C, folga_s: P },
  chamar: { conf: C, anda_m_min: P, demora_min: F, max_min: P, fica_h: P, folga_h: P, custo_h: P, custo_dias: P, gasta_carga: C, escuta: C, escuta_colapso: C, recado_h: F, desiste_dias: P, aparece_m: F },
  trato: { comida_dias: P, parte_dias: P, parte_dia_h: P, interesseiro_cobra: P, fome: C, falha_conf: C, fica_conf: C },
  trama: { ...tres({ chance: C, sinais: F, primeiro_h: F, dias: F }), entre_h: F, minimo: 'inteiro', perto_m: P, costas: P, vigia_dias: P, vigia_basta: C, denuncia: C, leva: { interesseiro: 'inteiro', falso: 'inteiro' }, comparsas: F, longe_m: P, longe_vive_m: P, exige: C, volta_dias: F },
  teste: { horas: F, falha: tres(C), passou_conf: C, respiro_dias: P }, confronto: { base: C, por_sinal: C, por_conversa: C, prova: C, medo: C, ofende: C, apressa_h: P }, perdao: { vira: tres(C), ajuda: C, por_conversa: C, repete: C, conf: C },
  amigo: { salva_m: P, salva_conf: C, salva_chance: C, salva_dias: P, salva_mordido: C, divide_dias: P, divide_fome: C, divide_conf: C, volta_conf: C, volta_dias: P, volta_chance: C, volta_m: F, volta_fica_h: P },
  tarefas: { cobre_m: P, cobre_ve_m: P, cobre_avisa_s: P, cobre_ataque_s: P, porta_m: P, porta_dano: C, porta_cansa: C, carga_kg: P },
}, extra(d, tudo, erro) {
  const faixa = (onde, l) => { if (!Array.isArray(l) || l.length !== 2 || !(l[0] <= l[1])) erro(onde, 'precisa ser [de, até], em ordem'); };
  for (const i of I) { for (const [q, l] of Object.entries(d.indole?.tracos?.[i] || {})) { faixa(`indole › tracos › ${i} › ${q}`, l); if (l[1] > 1 || l[0] < 0) erro(`indole › tracos › ${i} › ${q}`, 'fica entre 0 e 1'); } const T = d.trama?.[i]; if (T) for (const c of ['sinais', 'primeiro_h', 'dias']) faixa(`trama › ${i} › ${c}`, T[c]); }
  /* traição sem aviso é injusta: quem trai dá sempre pelo menos os sinais do mínimo */ for (const i of ['interesseiro', 'falso']) if (d.trama?.[i]?.sinais?.[0] < d.trama?.minimo) erro(`trama › ${i} › sinais`, 'não pode ficar abaixo de trama › minimo');
  for (const [k, l] of [['chamar › demora_min', d.chamar?.demora_min], ['chamar › recado_h', d.chamar?.recado_h], ['chamar › aparece_m', d.chamar?.aparece_m], ['trama › entre_h', d.trama?.entre_h], ['trama › volta_dias', d.trama?.volta_dias], ['teste › horas', d.teste?.horas], ['amigo › volta_m', d.amigo?.volta_m]]) faixa(k, l);
} };
