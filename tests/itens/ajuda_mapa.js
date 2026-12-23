// Casas de verdade do mapa: acha uma região, anda pelos setores e revista móvel por móvel.
import { noMapa, dados } from '../apoio.js'; import { CALMO } from './ajuda.js';
const DIA_KCAL = 2200;
/** Células de 64 m de uma região, da mais cercada dela mesma para a mais de borda. */
export function celulas(nome) { const g = dados.lugares.grade, n = g.regioes.indexOf(nome), l = []; let i = 0; for (const [, q, c] of g.mapa.matchAll(/(\d*)([a-z])/g)) for (let k = 0; k < +(q || 1); k++, i++) if (c.charCodeAt(0) - 97 === n) l.push([i % g.larg, Math.floor(i / g.larg)]); return l.map(([a, b]) => ({ x: (a + 0.5) * g.lado, z: (b + 0.5) * g.lado, v: l.filter(([c, d]) => Math.abs(a - c) < 3 && Math.abs(b - d) < 3).length })).sort((p, q) => q.v - p.v); }
export async function mapa(regiao, semente = 'casas', opcoes = {}) { const c = celulas(regiao)[0]; const sim = await noMapa({ semente, lugar: { x: c.x, z: c.z, k: 0 }, opcoes: { ...CALMO, ...opcoes } }); return { sim, x: c.x, z: c.z }; }
/** Móveis de guardar por prédio, do centro para fora, até ter n prédios dos tipos pedidos. */
export async function predios({ sim, x, z }, tipos, n, max = 12) {
  const l = [], vistos = new Set(), T = new Set(tipos); for (let r = 0; r <= max && l.length < n; r++) for (let a = -r; a <= r && l.length < n; a++) for (let b = -r; b <= r && l.length < n; b++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const X = x + a * 128, Z = z + b * 128; if (X < 0 || Z < 0) continue; try { await sim.mundo.esperar(X, Z); } catch { continue; } const por = new Map(); for (const o of sim.mundo.objetos.values()) { if (!dados.moveis[o.tipo].recipiente || vistos.has(o.id)) continue; vistos.add(o.id); const p = sim.mundo.predio(o.x, o.z, o.k); if (!p || !T.has(p.tipo)) continue; if (!por.has(p.id)) por.set(p.id, { p, l: [] }); por.get(p.id).l.push(o); } l.push(...por.values()); }
  return l.slice(0, n);
}
/** Revista a casa inteira, até o fundo. */
export function revistar(sim, casa, { fundo = true } = {}) {
  const r = { dias: 0, itens: 0, litros: 0, armas: 0, municao: 0, vazios: 0, moveis: casa.l.length, passou: false, tipos: {}, lista: [] }; const ver = (i) => { const d = dados.itens[i.tipo]; r.itens++; r.lista.push(i); r.tipos[i.tipo] = (r.tipos[i.tipo] || 0) + i.qtd; if (d.kcal && !d.etiquetas.includes('podre') && !d.etiquetas.includes('alcool') && !d.etiquetas.includes('bebida') && sim.itens.frescor(i) > 0.15) r.dias += (d.kcal * i.qtd) / DIA_KCAL; if (i.liquido?.tipo === 'agua') r.litros += i.liquido.litros; if (/^municao|^cartucho$/.test(i.tipo)) r.municao += i.qtd; else if (d.calibre) r.armas++; for (const q of i.itens || []) ver(q); };
  for (const o of casa.l) { const nota = sim.saque.preparar(o); if (nota.passou !== null && nota.passou !== undefined) r.passou = true; if (!o.itens.length) r.vazios++; if (fundo && sim.saque.temFundo(o)) sim.saque.revirar(o); for (const i of o.itens) ver(i); } return r;
}
export const soma = (l, f) => l.reduce((n, x) => n + f(x), 0), media = (l, f) => soma(l, f) / Math.max(1, l.length);
export const CASAS = ['casa_media', 'casa_simples', 'sobrado'];
