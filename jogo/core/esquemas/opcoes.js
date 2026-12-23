// Esquema de data/opcoes.json: as opções de mundo e as predefinições. Em sim.opcoes chega só { id: valor }.
const TIPO = 'um:multiplicador|escolha|liga';
export default { forma: 'objeto', campos: { grupos: 'lista', padrao: 'texto', tabela: 'mapa:qualquer', predefinicoes: 'mapa:qualquer' }, extra(d, tudo, erro) {
  const grupos = new Set((d.grupos || []).map((g) => g.id)); const T = d.tabela || {}; if (!d.predefinicoes?.[d.padrao]) erro('padrao', `predefinição que não existe: ${d.padrao}`);
  for (const [id, o] of Object.entries(T)) {
    for (const c of ['nome', 'texto', 'grupo', 'tipo']) if (typeof o[c] !== 'string') erro(`tabela › ${id} › ${c}`, 'precisa ser um texto'); if (!grupos.has(o.grupo)) erro(`tabela › ${id} › grupo`, `grupo que não existe: ${o.grupo}`); if (!TIPO.slice(3).split('|').includes(o.tipo)) erro(`tabela › ${id} › tipo`, `esperava ${TIPO.slice(3)}`);
    if (!Array.isArray(o.valores) || o.valores.length < 2) { erro(`tabela › ${id} › valores`, 'precisa de 2 valores ou mais'); continue; } for (const x of o.valores) { if (typeof x.nome !== 'string') erro(`tabela › ${id} › valores`, 'cada valor precisa de nome'); if (o.tipo === 'multiplicador' && !(Number.isFinite(x.v) && x.v >= 0)) erro(`tabela › ${id} › valores`, `multiplicador inválido: ${x.v}`); if (o.tipo === 'liga' && typeof x.v !== 'boolean') erro(`tabela › ${id} › valores`, 'liga só aceita verdadeiro ou falso'); } if (!o.valores.some((x) => x.v === o.padrao)) erro(`tabela › ${id} › padrao`, 'não está entre os valores');
  }
  for (const [id, p] of Object.entries(d.predefinicoes || {})) { if (typeof p.nome !== 'string' || typeof p.texto !== 'string') erro(`predefinicoes › ${id}`, 'falta nome ou texto'); for (const k in T) if (!T[k].valores?.some((x) => x.v === p.opcoes?.[k])) erro(`predefinicoes › ${id} › ${k}`, `valor fora da tabela: ${p.opcoes?.[k]}`); for (const k in p.opcoes) if (!T[k]) erro(`predefinicoes › ${id} › ${k}`, 'opção que não existe'); }
} };
