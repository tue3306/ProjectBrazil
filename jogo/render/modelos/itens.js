// Todos os itens que cabem na mão, no chão ou no corpo. geoDoItem('facao') devolve a geometria pronta; o que ainda não tem desenho próprio sai parecido com o que é (lata, pacote, frasco, pano...), nunca como caixa cinza.
import * as armas from './itens_armas.js';
import * as tropa from './itens_armas_tropa.js';
import * as comida from './itens_comida.js';
import * as roupa from './itens_roupa.js';
import * as objetos from './itens_objetos.js';
import * as material from './itens_material.js';
import * as papel from './itens_papel.js';
import * as farmacia from './itens_farmacia.js';
import * as vitrineItens from './itens_vitrine.js';
import * as mantimentos from './itens_mantimentos.js';
import * as cozinhados from './itens_cozinhados.js';
import * as casa from './itens_casa.js';
import * as oficina from './itens_oficina.js';
import * as arsenal from './itens_arsenal.js';
import * as vestir from './itens_vestir.js';
import * as luz from './itens_luz.js';
import * as aviacao from './itens_aviacao.js';
import { LINHO } from './casa_pecas.js';
import { emFino } from '../fino.js';
import { montarItem, latinha, pacotao, caixeta, pote, frasco, PLA, FERRO, MAD } from './itens_pecas.js';

export const ITENS = { ...armas.ITENS, ...tropa.ITENS, ...comida.ITENS, ...roupa.ITENS, ...objetos.ITENS, ...material.ITENS, ...papel.ITENS, ...farmacia.ITENS, ...vitrineItens.ITENS, ...mantimentos.ITENS, ...cozinhados.ITENS, ...casa.ITENS, ...oficina.ITENS, ...arsenal.ITENS, ...vestir.ITENS, ...luz.ITENS, ...aviacao.ITENS };
let dados = {};
try { dados = (await import('/data/itens.json', { with: { type: 'json' } })).default; } catch { try { dados = await (await fetch('/data/itens.json')).json(); } catch { dados = {}; } }

const CORES = ['#7a3a30', '#3f5a55', '#8a7440', '#4c5667', '#6a5344', '#5d6b45'];
const numero = (id) => { let h = 11; for (const c of id) h = (h * 33 + c.charCodeAt(0)) % 99991; return h; };
/** Forma de reserva pelo que o item é. O tamanho acompanha o volume em litros. */
function reserva(id) {
  const d = dados[id] || {}, e = new Set(d.etiquetas || []), l = Math.min(12, Math.max(0.03, d.volume_l || 0.3)), t = Math.cbrt(l / 1000), cor = CORES[numero(id) % CORES.length];
  if (e.has('enlatado') || e.has('lata')) return (m) => latinha(m, { h: t * 1.25, r: t * 0.5, cor });
  if (e.has('remedio') || d.material === 'vidro') return (m) => frasco(m, { h: t * 1.7, r: t * 0.42 });
  if (e.has('conserva')) return (m) => pote(m, { h: t * 1.4, r: t * 0.5 });
  if (d.material === 'papel' || d.material === 'papelao') return (m) => caixeta(m, { w: t * 1.1, h: t * 1.4, d: t * 0.6, cor });
  if (d.material === 'tecido' || d.material === 'couro') return (m) => m.q(t * 1.7, t * 0.45, t * 1.3, 0, 0, 0, { cor, sup: LINHO, varia: 0.08, k: t * 0.12 });
  if (d.material === 'metal') return (m) => { m.q(t * 1.3, t * 0.7, t, 0, 0, 0, { ...FERRO, varia: 0.06, k: t * 0.06 }); m.q(t * 0.7, t * 0.2, t * 0.6, 0, t * 0.7, 0, { ...FERRO, k: t * 0.04 }); };
  if (d.material === 'madeira') return (m) => m.q(t * 2, t * 0.45, t * 1.1, 0, 0, 0, { ...MAD, varia: 0.08, k: t * 0.05 });
  if (d.material === 'plastico' || d.material === 'eletronico') return (m) => { m.q(t * 1.2, t * 0.8, t * 0.9, 0, 0, 0, { ...PLA, varia: 0.05, k: t * 0.08 }); m.q(t * 0.5, t * 0.1, t * 0.4, 0, t * 0.8, 0, { cor, sup: 'plastico', k: t * 0.03 }); };
  return (m) => pacotao(m, { w: t * 1.05, h: t * 1.45, d: t * 0.6, cor });
}

const prontos = new Map();
/** Geometria do item (guardada: não mexa nela). Origem no cabo, com a ponta para +y; item sem cabo tem a origem na base. */
export function geoDoItem(id) {
  let g = prontos.get(id); if (g) return g;
  try { g = montarItem(ITENS[id] || reserva(id), id); } catch (e) { console.warn(`Item ${id} falhou:`, e.message); g = montarItem((m) => m.q(0.12, 0.1, 0.1, 0, 0, 0, { ...PLA }), id); }
  if (!g.boundingBox) g.computeBoundingBox(); prontos.set(id, g); return g;
}
/** O mesmo item com acabamento fino, para a foto do inventário. Não guarda: quem pede joga fora. */
export const montarFino = (id) => { try { return emFino(() => montarItem(ITENS[id] || reserva(id), id)); } catch (e) { console.warn(`Item ${id} sem acabamento fino:`, e.message); return geoDoItem(id).clone(); } };
export const temModelo = (id) => !!ITENS[id];
/** Itens do catálogo que ainda usam a forma de reserva. */
export const faltando = () => Object.keys(dados).filter((id) => !ITENS[id]);
export function vitrine() { const so = new URLSearchParams(globalThis.location?.search || '').get('so')?.split(',') || faltando(); return so.map((nome) => { const geo = geoDoItem(nome).clone(); geo.computeBoundingBox(); if (geo.boundingBox.min.y < 0) { geo.translate(0, -geo.boundingBox.min.y, 0); geo.computeBoundingBox(); } return { nome, geo }; }); }
/** Para a vitrine: /vitrine.html?m=/render/modelos/itens.js&f=vitrineTropa */
export const vitrineTropa = () => [...Object.keys(tropa.ITENS), 'colete_balistico', 'capacete_balistico', 'capacete_choque'].map((id) => { const geo = geoDoItem(id).clone(); geo.scale(3, 3, 3); geo.computeBoundingBox(); geo.translate(0, -geo.boundingBox.min.y, 0); geo.computeBoundingBox(); return { nome: id, geo }; });
