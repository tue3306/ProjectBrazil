// Esquema de data/radio.json: as estações, seus horários, o alcance e quanto tempo cada uma dura.
const MACROS = ['planalto', 'serra', 'litoral'];
export default { forma: 'mapa', campos: { nome: 'texto', voz: 'texto', freq: 'texto', de: 'inteiro', ate: 'lista:inteiro', horarios: 'lista', sinal: 'mapa:numero0a1', linhas: 'inteiro', especial: 'um:previsao|nomes|estrada|pedidos|numeros?', alivio: 'numero' }, extra(d, tudo, erro) {
  for (const [id, e] of Object.entries(d)) { if (e.ate?.length !== 2 || e.ate[0] > e.ate[1] || e.ate[0] <= e.de) erro(`${id} › ate`, 'esperava [menor, maior], depois de "de"'); for (const h of e.horarios || []) if (!Array.isArray(h) || h.length !== 2 || !(h[0] >= 0 && h[1] <= 24 && h[0] < h[1])) erro(`${id} › horarios`, `faixa inválida ${JSON.stringify(h)}`); for (const m of MACROS) if (e.sinal?.[m] === undefined) erro(`${id} › sinal`, `falta ${m}`); }
} };
