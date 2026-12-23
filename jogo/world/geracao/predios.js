// Ergue um prédio inteiro dentro de um retângulo: cômodos, escadas, portas, janelas, móveis, sujeira e história.
import { Obra } from './predios_obra.js';
import { casa } from './predios_lares.js';
import { superquadra, torre } from './predios_blocos.js';
import { publico } from './predios_publicos.js';
import { comercio, galeria, banca, feira, quiosque, posto, galpao, motel, pedagio } from './predios_comercio.js';
import { acabar } from './predios_estado.js';
import { palafita, colonial, igreja, estacao, curral, clube, samba, teleferico, esconderijo, bunker, casaFarinha } from './predios_especiais.js';
/** Um desenhista para cada família de prédio (campo "plano" de data/predios.json). */
const PLANOS = { casa, superquadra, torre, publico, comercio, galeria, banca, feira, quiosque, posto, galpao, motel, pedagio, palafita, colonial, igreja, estacao, curral, clube, samba, teleferico, esconderijo, bunker, casa_farinha: casaFarinha };
/** Casa de todo mundo: a porta da frente quase nunca está trancada. */
const PUBLICOS = new Set(['publico', 'igreja', 'estacao', 'feira', 'posto', 'pedagio', 'clube', 'samba', 'teleferico', 'curral', 'quiosque', 'banca']);
const LITORAL = new Set(['suburbio', 'centro_porto', 'orla', 'morro_da_alvorada', 'serra_mata', 'minas_vila', 'minas_favela', 'garoa_centro', 'garoa_fabril', 'garoa_periferia']);
/**
 * pedido: { tipo, x0, z0, w, d, frente (lado da rua 0..3), base, pisos?, subsolos?, acab?, estado?, renda?, regiao, nome?, cobertura?, cegas? (lados do mundo sem ar livre) } → predio
 * Só mexe dentro do retângulo. Devolve o prédio registrado no setor.
 */
export function levantar(planta, pedido, s) {
  const linha = planta.dados.predios[pedido.tipo]; if (!linha) throw new Error(`Não existe tipo de prédio: "${pedido.tipo}"`);
  const estado = pedido.estado || 'abandonada', renda = Math.max(0, Math.min(3, Math.round(pedido.renda ?? s.inteiro(...linha.renda))));
  const o = new Obra(planta, pedido, linha, s); const c = { s, tipo: pedido.tipo, renda, estado, regiao: pedido.regiao || 'rural', litoral: LITORAL.has(pedido.regiao), comercial: false, publica: PUBLICOS.has(linha.plano), cobertura: pedido.cobertura || s.porPeso(linha.coberturas) };
  o.acab = pedido.acab || s.porPeso(linha.acab); if (estado === 'queimada') o.acab = 'queimado'; else if (estado === 'mofada' && s.chance(0.45)) o.acab = 'mofado';
  o.registrar = (campos) => { const [u, v, w, d] = o.construido || [0, 0, o.W, o.D]; const xa = o.x(u, v), xb = o.x(u + w - 1, v + d - 1), za = o.z(u, v), zb = o.z(u + w - 1, v + d - 1); const p = planta.predio({ tipo: pedido.tipo, nome: pedido.nome || nomear(linha, pedido.tipo, s), x0: Math.min(xa, xb), z0: Math.min(za, zb), x1: Math.max(xa, xb) + 1, z1: Math.max(za, zb) + 1, base: pedido.base, pisos: 1, subsolos: 0, cobertura: c.cobertura, acab: o.acab, estado, renda, regiao: pedido.regiao, frente: o.frente, lote: { x0: pedido.x0, z0: pedido.z0, x1: pedido.x0 + pedido.w, z1: pedido.z0 + pedido.d }, ...campos }); o.erguer(p); return p; };
  const inicio = planta.s.objetos.length; (PLANOS[linha.plano] || casa)(o, c); acabar(o, c); o.varrer(inicio); (planta.erguidos ??= []).push({ o, c }); // encontros.js volta aqui quando o setor fecha
  return o.p;
}
/** Nome do prédio: chave de texto (t(predio.nome)). */
function nomear(linha, tipo, s) { return linha.nomes ? `predio.nome.${tipo}.${s.inteiro(1, linha.nomes)}` : linha.nome; }
