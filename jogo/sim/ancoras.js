// Onde fica: transforma uma âncora de dados em pontos do mapa, sem coordenada escrita. Se o mapa muda de tamanho, a âncora anda junto com ele.
// { veiculo: id de balance/veiculos } | { lugar: id em regioes › lugares } | { bairro: id ou lista } | { via: id ou lista, regioes?, perto? (lugar), fora? (metros longe de túnel) } | { regioes: [...] } ; todas aceitam lado_m (distância para o lado, sorteada).
// { predio: [tipos], regioes?, chance? } não vira ponto: quem usa pergunta por prédio já carregado (predioDaAncora).
import { Sorteio, mistura } from '../core/sementes.js';
import { abrirGrade } from './mapa.js';
import { emObra } from './historia_terra.js';

const lista = (v) => (Array.isArray(v) ? v : v ? [v] : []);
/** Lugar com nome do mapa, bairro ou veículo único, onde quer que ele esteja hoje. */
export function lugarDe(sim, id) {
  const D = sim.dados; for (const r of Object.values(D.regioes)) for (const l of r?.lugares || []) if (l.id === id) return { x: l.x + (l.w || 0) / 2, z: l.z + (l.d || 0) / 2 };
  const e = D['balance/veiculos']?.nascer?.frota?.especiais?.find?.((q) => q.id === id); if (!e) { const b = D.lugares.bairros[id]; return b ? { x: b.x, z: b.z } : null; } if (e.predio) return null;
  if (e.cena) { const l = (D.vias[e.via]?.cenas || []).filter((q) => q.tipo === e.cena), c = l[e.n || 0] || l.at(-1), p = c?.em || c?.de; /* como em veiculos_frota.js */ return p ? { x: p[0] + (e.dx || 0), z: p[1] + (e.dz || 0) } : null; }
  const o = lugarDe(sim, e.perto || e.lugar) || (Number.isFinite(e.x) ? e : null); return o ? { x: o.x + (e.dx || 0), z: o.z + (e.dz || 0) } : null;
}
/** Pontos possíveis, do primeiro a tentar ao último. A ordem sai da semente do mundo. */
export function pontosDe(sim, A, nome) {
  const s = new Sorteio(mistura(sim.semente, 'ancora', nome)), D = sim.dados; let l = []; const nas = (x, z) => !A.regioes || A.regioes.includes(sim.mapa.regiaoEm(x, z));
  if (A.veiculo || A.lugar) l = s.embaralhar(lista(A.veiculo || A.lugar)).map((id) => lugarDe(sim, id)).filter(Boolean);
  else if (A.bairro) for (const id of s.embaralhar(lista(A.bairro))) { const b = D.lugares.bairros[id]; if (b) for (let i = 0; i < 4; i++) { const a = s.n() * 6.283, d = s.n() * b.raio * 0.6; l.push({ x: b.x + Math.sin(a) * d, z: b.z + Math.cos(a) * d }); } }
  else if (A.via) { for (const id of lista(A.via)) { const P = D.vias[id]?.pontos || []; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 32)); for (let q = 0; q < n; q++) { const x = ax + ((bx - ax) * q) / n, z = az + ((bz - az) * q) / n; if (nas(x, z) && !emObra(sim, id, x, z)) l.push({ x, z }); } } } const p = A.perto && lugarDe(sim, A.perto); if (p) l.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); else l = s.embaralhar(l); l = l.slice(0, 12); }
  else if (A.regioes) { const g = D.lugares.grade, v = abrirGrade(g), casa = (a, b) => (a < 0 || b < 0 || a >= g.larg || b >= g.alt ? null : g.regioes[v[b * g.larg + a]]); for (let b = 1; b < g.alt - 1; b++) for (let a = 1; a < g.larg - 1; a++) if (A.regioes.includes(casa(a, b)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([u, w]) => A.regioes.includes(casa(a + u, b + w)))) l.push({ x: (a + 0.5) * g.lado, z: (b + 0.5) * g.lado }); l = s.embaralhar(l).slice(0, 12); }
  return l.map((q) => { const lado = A.lado_m ? s.entre(...A.lado_m) : 0, a = s.n() * 6.283; return { x: Math.round(q.x + Math.sin(a) * lado), z: Math.round(q.z + Math.cos(a) * lado) }; });
}
/** Prédio carregado que serve para a âncora. A semente decide quais podem ser (chance), então o mesmo mundo escolhe sempre os mesmos. */
export function predioDaAncora(palco, A, nome, dmin, dmax, serve = null) {
  const { sim } = palco, j = sim.jogador, l = palco.predios(dmin, dmax, (p) => A.predio.includes(p.tipo) && (!A.regioes || A.regioes.includes(sim.mapa.regiaoEm((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2))) && ((A.chance ?? 1) >= 1 || new Sorteio(mistura(sim.semente, 'ancora', nome, p.id)).n() < A.chance));
  const d = (p) => Math.hypot((p.x0 + p.x1) / 2 - j.x, (p.z0 + p.z1) / 2 - j.z); for (const p of l.sort((a, b) => d(a) - d(b))) if (!serve || serve(p)) return p; return null;
}
