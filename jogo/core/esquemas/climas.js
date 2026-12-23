// Esquema de data/climas.json: estados do céu (duram horas) e regimes (duram dias).
const HORAS = ['madrugada', 'manha', 'tarde', 'noite'];
export default { forma: 'mapa', campos: {
  nome: 'texto', tipo: 'um:ceu|regime',
  horas: 'lista:numero>0?', dias: 'lista:numero>0?', acaba_h: 'numero>=0?',                                  // duração mínima e máxima
  nuvens: 'lista:numero0a1?', chuva: 'lista:numero0a1?', neblina: 'numero0a1?', fumaca: 'numero0a1?', raios_h: 'numero>=0?', molha: 'bool?', extremo: 'bool?',
  vento: 'qualquer?',                                                                  // céu: [mín, máx]; regime: multiplicador
  sopra: 'lista:numero?',                                                              // direção para onde o vento do regime empurra [x, z]
  temp: 'numero', umidade: 'numero', umidade_min: 'numero0a1?',                        // somas em °C e em fração; piso de umidade enquanto dura
  quando: 'mapa:numero>=0?', segue: 'mapa:numero>=0?', ceu: 'mapa:numero>=0?',         // pesos por parte do dia, por próximo estado e (regime) por estado do céu
}, extra(d, tudo, erro) {
  const faixa = (id, campo, v) => { if (!Array.isArray(v) || v.length !== 2 || v[0] > v[1]) erro(`${id} › ${campo}`, 'esperava [mínimo, máximo]'); };
  for (const [id, c] of Object.entries(d)) {
    if (c.tipo === 'ceu') {
      for (const f of ['horas', 'nuvens', 'chuva', 'vento']) faixa(id, f, c[f]);
      for (const h of HORAS) if (typeof c.quando?.[h] !== 'number') erro(`${id} › quando › ${h}`, 'falta o peso desta parte do dia');
      if (!Object.keys(c.segue || {}).length) erro(`${id} › segue`, 'todo estado do céu precisa levar a algum outro');
      for (const n of Object.keys(c.segue || {})) if (d[n]?.tipo !== 'ceu') erro(`${id} › segue › ${n}`, 'esperava um estado do céu que exista em climas.json');
    } else { faixa(id, 'dias', c.dias); if (typeof c.vento !== 'number') erro(`${id} › vento`, 'no regime, o vento é um multiplicador'); for (const n of Object.keys(c.ceu || {})) if (d[n]?.tipo !== 'ceu') erro(`${id} › ceu › ${n}`, 'esperava um estado do céu que exista em climas.json'); }
  }
} };
