// Esquema de data/profissoes.json. pontos: sobra para gastar em traços. efeitos: ids listados no topo de sim/habilidades.js.
import { EFEITOS } from '../../sim/efeitos.js';
export default { forma: 'mapa', campos: { nome: 'texto', nome_m: 'texto', nome_f: 'texto', texto: 'texto', vantagem: 'texto', desvantagem: 'texto', pontos: 'inteiro', habilidades: 'mapa:numero>0', efeitos: 'mapa:numero', itens: 'lista:id:itens' },
  extra(d, tudo, erro) { for (const [id, p] of Object.entries(d)) { for (const h in p.habilidades) if (!tudo.habilidades?.[h]) erro(`${id} › habilidades`, `habilidade que não existe: ${h}`); for (const e in p.efeitos) if (!EFEITOS[e]) erro(`${id} › efeitos`, `efeito que não existe em sim/efeitos.js: ${e}`); } } };
