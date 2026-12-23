// Esquema de data/animais.json: uma linha por espécie. A linguagem dos tipos está explicada em core/dados.js.
const FERIDA = 'um:mordida|arranhao|corte|contusao|perfuracao|picada?';
export const CEREBROS = ['cachorro', 'gato', 'galinha', 'pasto', 'porco', 'capivara', 'lobo_guara', 'seriema', 'mico', 'urubu', 'rato', 'jararaca', 'miudo', 'caranguejo', 'sapo', 'garca', 'tatu'];
const PARTES = ['cabeca', 'pescoco', 'torax', 'abdome', 'braco_e', 'braco_d', 'mao_e', 'mao_d', 'coxa_e', 'coxa_d', 'perna_e', 'perna_d', 'pe_e', 'pe_d'];
export default { forma: 'mapa', campos: {
  nome: 'texto', artigo: 'um:o|a', grupo: 'um:companheiro|criacao|silvestre|praga|peconhento', cerebro: `um:${CEREBROS.join('|')}`,
  massa_kg: 'numero>0', altura_m: 'numero>0', raio: 'numero>0', vida: 'numero>0', bravura: 'numero0a1', fuga_m: 'numero>=0',
  vel: { andar: 'numero>0', trotar: 'numero>0', correr: 'numero>0' }, sentidos: { visao_m: 'numero>0', ouvido: 'numero>0', faro_m: 'numero>=0' }, ativo: { de: 'numero>=0', ate: 'numero>=0' },
  fome_dias: 'numero>0', sede_dias: 'numero>0', kcal_dia: 'numero>0', agua_dia_l: 'numero>0',
  dieta: { etiquetas: 'lista:texto', itens: 'lista:id:itens', pasto: 'bool', cadaver: 'bool', lixo: 'bool' },
  sons: 'mapa:qualquer', ataque: 'qualquer?', produz: 'mapa:numero?', monta: 'mapa:numero?', carcaca: 'qualquer?', cria: 'qualquer?', habitat: 'qualquer?', pula_m: 'numero>=0', nada: 'bool', voa: 'bool?', cores: 'lista:texto',
}, extra(d, tudo, erro) {
  const num = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  for (const [id, a] of Object.entries(d)) {
    for (const [n, s] of Object.entries(a.sons || {})) if (!s?.tipo || !num(s.alcance)) erro(`${id} › sons › ${n}`, 'precisa de tipo e alcance');
    if (a.ataque) { const t = a.ataque; for (const c of ['dano', 'gravidade', 'intervalo_s', 'alcance_m']) if (!num(t[c])) erro(`${id} › ataque › ${c}`, 'falta um número'); if (t.tipo && !FERIDA.includes(t.tipo)) erro(`${id} › ataque › tipo`, `tipo desconhecido: ${t.tipo}`); for (const p in t.partes || {}) if (!PARTES.includes(p)) erro(`${id} › ataque › partes`, `parte desconhecida: ${p}`); if (t.veneno && (typeof t.veneno.doenca !== 'string' || !num(t.veneno.dose))) erro(`${id} › ataque › veneno`, 'precisa de doenca e dose'); }
    if (a.carcaca) { if (!num(a.carcaca.minutos)) erro(`${id} › carcaca › minutos`, 'falta um número'); for (const [i, q] of Object.entries(a.carcaca.itens || {})) { if (tudo.itens && !tudo.itens[i]) erro(`${id} › carcaca › ${i}`, 'item que não existe em itens.json'); if (!Array.isArray(q) || q.length !== 2 || q[0] > q[1]) erro(`${id} › carcaca › ${i}`, 'precisa de [mínimo, máximo]'); } }
    if (a.cria && !(num(a.cria.adulto_dias) && num(a.cria.gestacao_dias) && a.cria.ninhada?.length === 2)) erro(`${id} › cria`, 'precisa de adulto_dias, gestacao_dias e ninhada');
    if (a.habitat) { const h = a.habitat; if (!num(h.por_setor) || h.bando?.length !== 2 || !Array.isArray(h.macros) || !h.pisos) erro(`${id} › habitat`, 'precisa de pisos, por_setor, bando e macros'); for (const m of h.macros || []) if (!['planalto', 'serra', 'litoral'].includes(m)) erro(`${id} › habitat › macros`, `região desconhecida: ${m}`); }
    if (a.cores && !a.cores.every((c) => /^#[0-9a-f]{6}$/i.test(c))) erro(`${id} › cores`, 'cada cor é um #rrggbb');
  }
} };
