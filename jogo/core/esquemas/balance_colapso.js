// Esquema de data/balance/colapso.json. Unidades no nome: _h horas de jogo, _dias e _dia dias de jogo. Pressão vai de 0 a 1.
const FAIXA = 'lista:numero';
export default { forma: 'objeto', campos: {
  hora: 'inteiro', faixas: FAIXA, sorteio: { piso: FAIXA, teto: FAIXA, chegada: FAIXA, ritmo: FAIXA },
  justica: { primeiras_h: 'numero>=0', maximo_inicio: 'numero0a1', piso_inicio: 'numero0a1', piso_vizinha: 'numero0a1', refugio: 'numero0a1', refugio_dias: FAIXA, sobe_dia: 'numero0a1', desce_dia: 'numero0a1' },
  ceu: { seco: 'numero', umido: 'numero', de: 'numero0a1', ate: 'numero0a1' },
  rastro: { teto: 'numero0a1', meia_dias: 'numero>0', som_alcance: 'numero>0', som: 'numero>=0', morte: 'numero>=0' },
  alivio: { teto: 'numero0a1', meia_dias: 'numero>0', ninho: 'numero>=0', ajuda: 'numero>=0', morte: 'numero>=0', chefe: 'numero>=0' },
  surto: { primeiro_dia: 'numero>=0', cada_dias: FAIXA, aviso_h: FAIXA, dias: FAIXA, forca: FAIXA, sinais: 'inteiro', ao_mesmo_tempo: 'inteiro' },
  surtos: 'mapa:qualquer', efeitos: 'mapa:qualquer',
}, extra(d, tudo, erro) {
  for (const [id, s] of Object.entries(d.surtos || {})) {
    for (const c of Object.keys(s)) if (!['peso', 'macros', 'regioes', 'umidade', 'forca', 'muda'].includes(c)) erro(`surtos › ${id}`, `campo desconhecido: ${c}`);
    if (!(s.peso > 0)) erro(`surtos › ${id}`, 'peso precisa ser maior que zero'); for (const r of s.regioes || []) if (tudo.regioes && !Object.hasOwn(tudo.regioes, r)) erro(`surtos › ${id}`, `região que não existe: ${r}`);
  }
  for (const [id, c] of Object.entries(d.efeitos || {})) if (!Array.isArray(c) || !c.length || c.some((p, i) => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite) || (i && p[0] <= c[i - 1][0]))) erro(`efeitos › ${id}`, 'curva precisa ser uma lista de [pressão, valor] em ordem crescente');
} };
