// Esquema de data/regioes.json: as doze regiões do mapa, onde dá para começar e os lugares feitos à mão.
import { LARGURA, ALTURA_MAPA } from '../../world/tabelas.js';
const LUGARES = ['pedagio', 'vila_rural', 'cemiterio', 'lixao', 'subestacao', 'clube', 'mansao', 'pesqueiro', 'canteiro_obra', 'parada', 'fazenda_queimada', 'pista', 'posto', 'borracharia', 'motel', 'mirante', 'capela', 'repetidora', 'bunker', 'acampamento', 'rancho', 'madeireira', 'ilha', 'parque', 'parque_aquatico', 'quartel', 'base_tropa', 'posto_rodoviario', 'caca_pesca', 'forte', 'sitio_mineiro', 'cafezal', 'aeroporto', 'posto_br', 'motel_br', 'mirante_br', 'vila_pescador', 'vila_br'];
export default { forma: 'mapa', campos: {
  nome: 'texto', descricao: 'texto', macro: 'um:planalto|serra|litoral', renda: 'inteiro', tensao: 'numero>0', densidade: 'numero0a1', inicios: 'lista', lugares: 'lista',
}, extra(d, tudo, erro) {
  const dentro = (x, z) => x >= 0 && z >= 0 && x < LARGURA && z < ALTURA_MAPA; const vistos = new Set(); let inicios = 0;
  for (const [id, r] of Object.entries(d)) {
    for (const i of r.inicios) { inicios++; if (!/^[a-z0-9_]+$/.test(i.id || '') || !i.nome || !i.descricao || !i.dificuldade || !dentro(i.x, i.z)) erro(`${id} › inicios › ${i.id}`, 'precisa de id, nome, descricao, dificuldade e x, z dentro do mapa'); if (vistos.has(i.id)) erro(id, `id repetido: ${i.id}`); vistos.add(i.id); }
    for (const l of r.lugares) { if (!l.id || !l.nome || !LUGARES.includes(l.tipo) || !dentro(l.x, l.z) || !(l.w > 0) || !(l.d > 0)) erro(`${id} › lugares › ${l.id}`, 'precisa de id, nome, tipo conhecido, x, z, w e d'); if (vistos.has(l.id)) erro(id, `id repetido: ${l.id}`); vistos.add(l.id); }
  }
  if (!inicios) erro('inicios', 'nenhum lugar para começar');
} };
