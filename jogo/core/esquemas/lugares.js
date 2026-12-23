// Esquema de data/lugares.json: grade de regiões (64 m) e bairros com nome, usados pelo mapa conhecido e pelas pistas.
import { REGIOES } from '../../world/tabelas.js';
export default { forma: 'objeto', campos: { grade: { lado: 'numero>0', larg: 'inteiro', alt: 'inteiro', regioes: 'lista:texto', mapa: 'texto' }, grade_1: 'qualquer?', bairros: 'mapa:qualquer' }, extra(d, tudo, erro) {
  for (const c of ['grade', 'grade_1']) { const g = d[c]; if (!g) continue; let n = 0; for (const [, q] of g.mapa.matchAll(/(\d*)([a-z])/g)) n += q ? Number(q) : 1; if (n !== g.larg * g.alt) erro(`${c} › mapa`, `soma ${n} células, esperava ${g.larg * g.alt}`); }
  if (d.grade.regioes.join() !== REGIOES.join()) erro('grade › regioes', 'tem de ser igual a REGIOES de world/tabelas.js');
  for (const [id, b] of Object.entries(d.bairros)) { for (const c of ['x', 'z', 'raio']) if (!(b[c] > 0)) erro(`bairros › ${id} › ${c}`, 'esperava um número maior que 0'); if (!REGIOES.includes(b.regiao)) erro(`bairros › ${id} › regiao`, `região desconhecida: ${b.regiao}`); }
} };
