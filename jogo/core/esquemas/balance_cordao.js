// Esquema de data/balance/cordao.json: o gás verde que fecha o mapa. Unidades no nome: _m metros, _s segundos da simulação, _min minutos de jogo, _g gravidade.
const N = 'numero>0', U = 'numero0a1', FAIXA = 'lista:numero';
export default { forma: 'objeto', campos: {
  notas: 'texto?', linha: { recuo_m: N, canto_m: N, ondas: 'lista', vale_m: 'numero>=0', via_m: 'numero>=0', via_larga_m: N, fim_da_casa_m: N },
  faixa: { gas_m: N, aviso_m: N, vista_m: N, nasce_m: N },
  dose: { expoente: N, encher_s: N, corre: N, carro: U, limpa_s: N, mascara: U, pano_molhado: U, molhado_de: U, gasta_s: N, cai_s: N }, fases: FAIXA,
  corpo: { velocidade: U, visao: U, equilibrio: U, percepcao: U, reacao: U, corre_ate: U, balanco_m_s: 'numero>=0', joelho_s: N, joelho_cada_s: N },
  fim: { linha_s: N, mascara_s: 'numero>=0', volta_s: N, pesa: U, tropeca_em: U, minimo: U, sobe_m: N },
  tosse: { cada_s: FAIXA, alcance_m: FAIXA, sequela_cada_s: FAIXA, sequela_alcance_m: N }, sequela: { de: U, horas: N, folego: U },
  carro: { engasga_em: U, engasga_cada_s: FAIXA, trava_g: FAIXA, trava_s: N, barco_freia: N },
  outros: { gente_para_m: N, gente_fala_min: N, bicho_foge_m: N, sereno_muda_s: N, sai_cada_s: FAIXA, sai_longe_m: FAIXA, sai_max: 'inteiro', sai_quantos: 'lista:inteiro' },
  radio: { descanso_min: N, chance_min: N }, mapa: { bloco_m: 'inteiro', ve_m: N }, antigo: { casa_m: N, pessoa_m: N }, recuos: 'lista',
}, extra(d, tudo, erro) {
  for (const [i, o] of (d.linha?.ondas || []).entries()) if (!Array.isArray(o) || o.length !== 2 || !o.every((v) => v > 0)) erro(`linha › ondas › ${i}`, 'esperava [comprimento em m, altura em m]');
  const f = d.fases || []; if (f.length !== 6 || f.some((v, i) => !(v > 0 && v < 1) || (i && v <= f[i - 1]))) erro('fases', 'precisa de 6 números crescentes entre 0 e 1'); if (d.faixa && !(d.faixa.gas_m < d.faixa.aviso_m && d.faixa.aviso_m < d.faixa.vista_m)) erro('faixa', 'esperava gas_m < aviso_m < vista_m');
  if (d.fim?.linha_s > 5) erro('fim › linha_s', 'depois da linha é fulminante: no máximo 5 segundos'); for (const c of ['recuos']) for (const [i, r] of (d[c] || []).entries()) if (typeof r?.id !== 'string' || !Number.isFinite(r.r) || !(r.pontos ? r.pontos.length && r.pontos.every((p) => p.length === 2 && p.every(Number.isFinite)) : Number.isFinite(r.x) && Number.isFinite(r.z))) erro(`${c} › ${i}`, 'esperava { id, x, z, r } ou { id, pontos: [[x, z]], r }');
} };
