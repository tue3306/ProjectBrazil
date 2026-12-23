// Regras contáveis dos prédios: circulação entre cômodos, riqueza de objetos e resumo do que há em cada casa.
import { TAM, dados, erguer, conferir } from './ajuda.js';
import { PAREDES, DX, DZ } from '../../jogo/world/tabelas.js';
export const ESTADOS = ['habitada', 'abandonada', 'saqueada', 'mofada', 'queimada']; export const TIPOS = Object.keys(dados.predios);
const FORA = 'fora'; export const INTIMO = (t) => t.startsWith('quarto') || t === 'banheiro' || t === 'hotel_quarto';
/** Tamanho entre o mínimo e o máximo do tipo (0 a 1 em cada eixo). */
export const medida = (tipo, f, g = f) => { const l = dados.predios[tipo]; return [Math.round(l.min[0] + f * (l.max[0] - l.min[0])), Math.round(l.min[1] + g * (l.max[1] - l.min[1]))]; };
/** Quem encosta em quem por porta, vão ou escada. */
export function vizinhanca({ setor, pedido: p }) {
  const viz = new Map(); const por = (a, b) => (viz.get(a) || viz.set(a, new Set()).get(a)).add(b); const liga = (a, b) => { if (a !== b) { por(a, b); por(b, a); } }; const nome = (k, c) => c || (+k === 0 ? FORA : `laje${k}`);
  for (const k in setor.camadas) { const c = setor.camadas[k]; for (let z = p.z0; z < p.z0 + p.d; z++) for (let x = p.x0; x < p.x0 + p.w; x++) { const i = z * TAM + x; if (Number.isNaN(c.altura[i])) continue; const a = nome(k, c.comodo[i]);
    for (let l = 0; l < 4; l++) { const nx = x + DX[l], nz = z + DZ[l], j = nz * TAM + nx; const dentro = nx >= p.x0 && nz >= p.z0 && nx < p.x0 + p.w && nz < p.z0 + p.d; if (dentro ? Number.isNaN(c.altura[j]) || Math.abs(c.altura[j] - c.altura[i]) > 0.8 : +k !== 0) continue; const passa = (n) => { const w = PAREDES[n & 15]; return w.anda || w.nome === 'porta' || w.nome === 'portao'; }; if (passa(c.parede[i] >> (l * 4)) && (!dentro || passa(c.parede[j] >> (((l + 2) % 4) * 4)))) liga(a, dentro ? nome(k, c.comodo[j]) : FORA); } } }
  for (const e of setor.pontos) if (e.tipo === 'escada') { const pe = setor.camadas[e.k].comodo[(e.z - DZ[e.lado]) * TAM + e.x - DX[e.lado]], alto = setor.camadas[e.k + 1].comodo[(e.z + 3 * DZ[e.lado]) * TAM + e.x + 3 * DX[e.lado]]; liga(nome(e.k, pe), nome(e.k + 1, alto)); } return viz;
}
/** Quarto e banheiro a que só se chega atravessando outro quarto ou banheiro (suíte, closet e varanda podem). */
export function circulacao(r) {
  const co = r.setor.comodos, viz = vizinhanca(r); const bons = new Set([FORA]), fila = [FORA]; while (fila.length) { const a = fila.pop(); if (typeof a === 'number' && INTIMO(co[a].tipo)) continue; for (const b of viz.get(a) || []) if (!bons.has(b)) { bons.add(b); fila.push(b); } }
  const ruins = []; for (const c of co) { if (!c) continue; if (!viz.has(c.i)) ruins.push(`${c.tipo} k${c.k} sem porta`); else if (!bons.has(c.i) && !(['banheiro', 'deposito', 'varanda'].includes(c.tipo) && viz.get(c.i).size === 1)) ruins.push(`${c.tipo} k${c.k} só por dentro de ${[...viz.get(c.i)].map((x) => co[x]?.tipo || x)}`); } return { ruins, viz };
}
const LUZ = new Set(['lampada', 'luz_fria']); export const PASSAGEM = new Set(['corredor', 'escada', 'hall', 'tunel', 'pilotis', 'estacao', 'galpao', 'quadra', 'garagem', 'posto_gasolina', 'casa_maquinas', 'varanda']);
/** Objetos de cada cômodo, sem porta, janela nem lâmpada. */
export function porComodo({ setor }) { const m = new Map(setor.comodos.filter(Boolean).map((c) => [c.i, []])); for (const o of setor.objetos) if (o.lado === undefined && !LUZ.has(o.tipo)) m.get(setor.camadas[o.k]?.comodo[o.z * TAM + o.x])?.push(o); return m; }
/** Cômodo pobre: devolve o motivo ou null. */
export function pobre(c, os) {
  const tipos = new Set(os.map((o) => (o.tipo === 'item_chao' ? `i:${o.item.tipo}` : o.tipo))); if (c.area >= 4 && os.length < 2) return `${os.length} objetos em ${c.area} m²`; if (PASSAGEM.has(c.tipo)) return os.length < c.area / 10 ? `${os.length} objetos em ${c.area} m² de passagem` : null;
  if (c.area >= 9) { if (os.length < 5) return `${os.length} objetos em ${c.area} m²`; if (tipos.size < 4) return `só ${tipos.size} tipos de objeto`; if (!os.some((o) => o.tipo === 'item_chao' || o.sobre || !dados.moveis[o.tipo].solido)) return 'sem miudeza'; } return null;
}
/** Tipos de objeto da casa; item solto vira "i:tipo". */
export const tiposDe = (setor) => { const t = new Set(); for (const o of setor.objetos) t.add(o.tipo === 'item_chao' ? `i:${o.item.tipo}` : o.tipo); return t; };
export const cenasDe = (setor) => setor.pontos.filter((p) => p.tipo === 'historia').map((p) => p.cena);
/** Ergue e confere um tipo em sementes × 4 frentes × tamanhos mínimo e máximo. Devolve { casos, erros }. */
export function varrer(tipo, { de = 1, ate = 2, frentes = [0, 1, 2, 3] } = {}) {
  const erros = []; let casos = 0; for (let s = de; s <= ate; s++) for (const frente of frentes) for (const f of [0, 1]) { const op = { semente: s, frente, medida: medida(tipo, f), estado: ESTADOS[(s + frente + f) % 5] }; casos++; let e; try { const r = erguer(tipo, op); e = [...conferir(r), ...circulacao(r).ruins.filter((x) => x.endsWith('sem porta'))]; } catch (x) { e = [`exceção: ${x.stack.split('\n').slice(0, 3).join(' ')}`]; } if (e.length) erros.push(`${tipo} ${JSON.stringify(op)}: ${e.slice(0, 3).join('; ')}`); } return { casos, erros };
}
