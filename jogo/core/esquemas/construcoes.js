// Esquema de data/construcoes.json: tudo o que dá para erguer, reforçar, pintar ou cavar. A linguagem dos tipos está em core/dados.js.
import { PAREDE, PISO, ACAB } from '../../world/tabelas.js';
export const GRUPOS = ['reforco', 'paredes', 'cercas', 'aberturas', 'pisos', 'cobertura', 'defesa', 'casa', 'fogo_agua', 'terra', 'acabamento'];
export const ONDE = ['abertura', 'parede', 'lado', 'celula', 'acima', 'ponte', 'escada', 'torre', 'arvore'];
export const ETAPAS = ['marcacao', 'cavar', 'fundacao', 'estrutura', 'fechamento', 'cobertura', 'acabamento', 'montagem'];
export const REFORCOS = ['tabua', 'chapa', 'grade', 'ferrolho', 'corrente', 'escora', 'fechadura', 'olho', 'veda', 'lona', 'cortina', 'plastico', 'vidro', 'sino', 'latas'];
const QUER = ['terreo', 'andar', 'aberto', 'chegada', 'parede'], FAZ = { parede: 'lado', abertura: 'lado', reforco: 'abertura', troca: 'abertura', travar: 'parede', topo: 'parede', acab: 'parede', vao: 'parede', objeto: 'celula', piso: 'celula', manta: 'celula', furo: 'celula', laje: 'acima', ponte: 'ponte', escada: 'escada', torre: 'torre', arvore: 'arvore' };
const OBRA = { '1x1': 1, '2x1': 1, '1x2': 1, '2x2': 1, '3x1': 1, '1x3': 1 };
/** Um material ou ferramenta: ids de item ou etiquetas, separados por | quando qualquer um serve. */
export const partes = (chave) => chave.split('|');
export default { forma: 'mapa', campos: {
  nome: 'texto', desc: 'texto', grupo: `um:${GRUPOS.join('|')}`, onde: `um:${ONDE.join('|')}`, habilidade: 'id:habilidades', nivel: 'inteiro', etapas: 'lista', faz: 'qualquer',
  vida: 'numero>0?', material: 'texto?', kg: 'numero>=0?', cura_h: 'numero>0?', quer: `lista:um:${QUER.join('|')}?`, solo: 'bool?', dentro: 'bool?', sobre: 'lista:texto?', humor: 'numero?', movel: 'id:moveis?', no_lado: 'bool?', segredo: 'bool?',
}, extra(d, tudo, erro) {
  const etiquetas = new Set(), sons = new Set(Object.keys(tudo.sons || {})); for (const i of Object.values(tudo.itens || {})) for (const e of i.etiquetas || []) etiquetas.add(e);
  const existe = (c) => c === 'agua' || (tudo.itens && Object.hasOwn(tudo.itens, c)) || etiquetas.has(c);
  for (const [id, c] of Object.entries(d)) {
    if (!(c.nivel >= 0 && c.nivel <= 10)) erro(id, 'nivel vai de 0 a 10');
    if (!Array.isArray(c.etapas) || !c.etapas.length) { erro(id, 'precisa de pelo menos uma etapa'); continue; }
    c.etapas.forEach((e, n) => {
      const o = `${id} › etapa ${n + 1}`; if (!ETAPAS.includes(e.id)) erro(o, `etapa desconhecida "${e.id}"`); if (!(e.minutos > 0)) erro(o, 'minutos precisa ser maior que 0');
      for (const [k, q] of Object.entries(e.usa || {})) { if (!(q > 0)) erro(o, `quantidade inválida de ${k}`); if (!partes(k).some(existe)) erro(o, `material sem item nem etiqueta: ${k}`); }
      for (const f of e.ferramentas || []) if (!partes(f).some(existe)) erro(o, `ferramenta sem item nem etiqueta: ${f}`);
      if (e.som && sons.size && !sons.has(e.som)) erro(o, `som que não existe: ${e.som}`); if (e.parede && !(e.parede in PAREDE)) erro(o, `parede que não existe: ${e.parede}`);
    });
    const f = c.faz || {}; if (!(f.tipo in FAZ)) { erro(id, `faz.tipo desconhecido: ${f.tipo}`); continue; } if (FAZ[f.tipo] !== c.onde) erro(id, `faz.tipo ${f.tipo} pede onde = ${FAZ[f.tipo]}`);
    if (f.parede && !(f.parede in PAREDE)) erro(id, `parede que não existe: ${f.parede}`); if (f.acab && !(f.acab in ACAB)) erro(id, `acabamento que não existe: ${f.acab}`); if (f.piso && !(f.piso in PISO)) erro(id, `piso que não existe: ${f.piso}`); for (const p of c.sobre || []) if (!(p in PISO)) erro(id, `piso que não existe: ${p}`);
    if (f.tipo === 'parede' && !(c.vida > 0 && c.material)) erro(id, 'parede precisa de vida e material');
    if (f.tipo === 'reforco' && !REFORCOS.includes(f.qual)) erro(id, `reforço desconhecido: ${f.qual}`); if (f.estrutura && !tudo['balance/base']?.estrutura?.tipos?.[f.estrutura]) erro(id, `estrutura sem número em balance/base: ${f.estrutura}`);
    if (f.objeto) { const m = tudo.moveis?.[f.objeto]; if (tudo.moveis && !m) erro(id, `móvel que não existe: ${f.objeto}`); else if (m && f.tipo === 'objeto' && !OBRA[m.tam.join('x')]) erro(id, `não há canteiro de obra do tamanho ${m.tam.join(' × ')}`); }
    for (const t of [...(f.de || []), ...(f.para ? [f.para] : [])]) if (tudo.moveis && !tudo.moveis[t]) erro(id, `móvel que não existe: ${t}`);
    for (const k of Object.keys(f.devolve || {})) if (tudo.itens && !tudo.itens[k]) erro(id, `devolve item que não existe: ${k}`);
  }
} };
