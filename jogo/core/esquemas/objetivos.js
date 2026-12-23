// Esquema de data/objetivos.json: descobertas raras (lugares possíveis e pistas) e objetivos longos opcionais.
import { LARGURA, ALTURA_MAPA } from '../../world/tabelas.js';
const MEIOS = ['papel', 'gente', 'radio', 'corpo', 'mapa', 'numeros', 'vigilia', 'telefone'];
export default { forma: 'mapa', campos: { tipo: 'um:descoberta|longo', ordem: 'inteiro', dia_min: 'inteiro', cena: 'texto?', alcance: 'numero>0?', raio_pista: 'lista:numero?', lugares: 'lista?', pistas: 'lista?', estacoes: 'lista:id:radio?', documentos: 'inteiro?', bicas: 'lista?', pecas: 'lista?', ferramentas: 'lista:texto?', dias: 'lista:inteiro?', destinos: 'lista:texto?', nomes: 'lista:inteiro?' }, extra(d, tudo, erro) {
  for (const [id, o] of Object.entries(d)) {
    for (const [i, l] of (o.lugares || []).entries()) if (!(l.x > 0 && l.x < LARGURA && l.z > 0 && l.z < ALTURA_MAPA)) erro(`${id} › lugares › ${i}`, 'ponto fora do mapa');
    if (o.tipo === 'descoberta') { if ((o.lugares || []).length < 8) erro(`${id} › lugares`, 'descoberta precisa de pelo menos 8 lugares possíveis'); if ((o.pistas || []).length < 3) erro(`${id} › pistas`, 'descoberta precisa de pelo menos 3 pistas'); for (const l of o.lugares || []) if (!l.ref || !l.setor) erro(`${id} › lugares`, 'cada lugar precisa de ref e setor'); }
    for (const p of o.pistas || []) for (const m of p.meios || []) if (!MEIOS.includes(m)) erro(`${id} › pistas`, `meio desconhecido: ${m}`); const b = tudo.lugares?.bairros; for (const q of o.destinos || []) if (b && !b[q]) erro(`${id} › destinos`, `bairro desconhecido: ${q}`);
  }
} };
