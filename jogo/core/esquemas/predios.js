// Esquema de data/predios.json: os tipos de prédio que levantar() sabe erguer. min e max são [frente, fundos] em metros.
import { ACAB } from '../../world/tabelas.js';
const COMODOS = new Set('sala cozinha quarto quarto_crianca banheiro area_servico corredor escada varanda garagem deposito mercado padaria farmacia bar igreja sala_aula enfermaria consultorio sala_espera cirurgia escritorio recepcao oficina posto_gasolina galpao frigorifico casa_maquinas pilotis portaria hall loja salao_beleza lan_house associacao creche quadra hotel_quarto plenario arquivo tunel bueiro estacao barraco restaurante delegacia biblioteca necroterio teleferico sala_armas alojamento'.split(' '));
export default { forma: 'mapa', campos: {
  nome: 'texto', plano: 'texto', min: 'lista:inteiro', max: 'lista:inteiro', pisos: 'lista:inteiro', subsolos: 'lista:inteiro', coberturas: 'mapa:numero', renda: 'lista:inteiro', acab: 'mapa:numero', porta: 'id:moveis', fundos: 'id:moveis?', nomes: 'inteiro', comodos: 'lista:texto',
}, extra(d, tudo, erro) {
  for (const [id, p] of Object.entries(d)) {
    for (const c of ['min', 'max', 'pisos', 'subsolos', 'renda']) if (p[c]?.length !== 2) erro(`${id} › ${c}`, 'precisa de 2 números');
    if (p.min?.[0] > p.max?.[0] || p.min?.[1] > p.max?.[1]) erro(id, 'min maior que max'); if (p.pisos?.[1] > 8) erro(`${id} › pisos`, 'no máximo 8'); if (p.subsolos?.[1] > 2) erro(`${id} › subsolos`, 'no máximo 2');
    for (const a in p.acab || {}) if (ACAB[a] === undefined) erro(`${id} › acab`, `acabamento desconhecido: ${a}`); for (const c in p.coberturas || {}) if (!['laje', 'telha', 'zinco', 'nenhuma'].includes(c)) erro(`${id} › coberturas`, `cobertura desconhecida: ${c}`); for (const c of p.comodos || []) if (!COMODOS.has(c)) erro(`${id} › comodos`, `cômodo desconhecido: ${c}`);
  }
} };
export { COMODOS };
