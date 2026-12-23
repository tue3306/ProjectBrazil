// Esquema de data/vias.json: estradas, avenidas e trilhos desenhados à mão, como linhas de pontos em metros.
import { LARGURA, ALTURA_MAPA } from '../../world/tabelas.js';
export default { forma: 'mapa', campos: {
  nome: 'texto', tipo: 'um:rodovia|avenida|rua|trilho', larg: 'numero>0', canteiro: 'numero>=0?', calcada: 'numero>=0', rampa: 'numero>0', luz: 'numero>0?', prioridade: 'inteiro', ordem: 'inteiro?',
  piso: 'um:asfalto|asfalto_velho|terra|terra_vermelha|paralelepipedo|cimento?', pontos: 'lista:lista:numero', tuneis: 'lista?', fixos: 'lista:lista:numero?', viadutos: 'lista?', cenas: 'lista?', mapa: 'inteiro?', mapa_1: 'qualquer?', mapa_2: 'qualquer?',
  br: 'inteiro?', estreita: 'lista:numero?', retornos: 'lista:lista:numero?', pontes: 'lista?',
}, extra(d, tudo, erro) {
  for (const [id, v] of Object.entries(d)) {
    if (v.pontos.length < 2) erro(id, 'precisa de pelo menos 2 pontos');
    v.pontos.forEach((p, i) => { if (p.length !== 2 || p[0] < 0 || p[0] > LARGURA || p[1] < 0 || p[1] > ALTURA_MAPA) erro(`${id} › pontos`, `o ponto ${i} está fora do mapa`); });
    for (const t of v.tuneis || []) if (!t.nome || t.de?.length !== 2 || t.ate?.length !== 2 || !(t.teto >= 0)) erro(`${id} › tuneis`, 'cada túnel precisa de nome, de, ate e teto (metros de terra por cima)');
    for (const c of v.cenas || []) if (!['engavetamento', 'bloqueio', 'deslizamento', 'rotatoria', 'fim_da_linha', 'lombada'].includes(c.tipo) || !(c.em || (c.de && c.ate))) erro(`${id} › cenas`, 'cada cena precisa de tipo conhecido e de um lugar (em, ou de e ate)');
    for (const t of v.pontes || []) if (t.de?.length !== 2 || t.ate?.length !== 2 || (t.cai && (t.cai.de?.length !== 2 || t.cai.ate?.length !== 2 || Math.abs(t.cai.lado) !== 1))) erro(`${id} › pontes`, 'cada ponte precisa de de e ate; cai (o lado que caiu) precisa de de, ate e lado -1 ou 1');
    if (v.estreita && v.estreita.length !== 2) erro(`${id} › estreita`, 'são dois números: metros para afunilar no começo e no fim');
    for (const t of v.viadutos || []) if (!d[t.sobre] || !(t.vao > 0)) erro(`${id} › viadutos`, 'cada viaduto precisa de sobre (id de via), x, z e vao');
  }
} };
