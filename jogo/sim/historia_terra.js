// Terra que desce: monta a barreira na estrada ou no beco, abre a trilha a pé em volta dela e deixa a pá devolver a passagem.
// Barreira: { id, via, bairro, x, z, dx, dz (rumo da via), meia (metade da largura), ca, lb (meios-eixos do monte), h0, h1, etapa 0..n, montada, aberta, dia, motivo }.
import { PISO, DEGRAU } from '../world/tabelas.js';
import { limitar } from '../core/contas.js';
import { fixo } from './historia_cena.js';

/** Trecho de via mais perto: { id, nome, x, z (ponto no eixo), dx, dz (rumo), meia } ou null. */
export function eixoDaVia(sim, x, z, max = 60, aceita = null) {
  let m = null, d = max; for (const [id, v] of Object.entries(sim.dados.vias)) { if (!v.pontos || (aceita && !aceita(id, v))) continue; for (let i = 1; i < v.pontos.length; i++) { const [ax, az] = v.pontos[i - 1], [bx, bz] = v.pontos[i], ex = bx - ax, ez = bz - az, n = Math.hypot(ex, ez); if (!n) continue; const u = limitar(((x - ax) * ex + (z - az) * ez) / (n * n), 0, 1), px = ax + ex * u, pz = az + ez * u, q = Math.hypot(px - x, pz - z); if (q < d) { d = q; m = { id, nome: v.nome, x: px, z: pz, dx: ex / n, dz: ez / n, meia: (v.larg || 8) / 2 + (v.calcada || 0) }; } } } return m;
}
/** Está dentro de túnel ou em cima de ponte? Lá não desce terra. */
export function emObra(sim, id, x, z) { for (const q of [...(sim.dados.vias[id]?.tuneis || []), ...(sim.dados.vias[id]?.pontes || [])]) { if (!q.de || !q.ate) continue; const ex = q.ate[0] - q.de[0], ez = q.ate[1] - q.de[1], n = ex * ex + ez * ez || 1, u = limitar(((x - q.de[0]) * ex + (z - q.de[1]) * ez) / n, 0, 1); if (Math.hypot(q.de[0] + ex * u - x, q.de[1] + ez * u - z) < 34) return true; } return false; }

const ruido = (b, x, z) => { const n = Math.imul(x * 374761393 + z * 668265263 + b.semente, 1274126177) >>> 0; return n / 4294967296; };
/** Células de um retângulo girado em volta da barreira, com u (ao longo) e v (atravessado). */
function* celulas(b, mu, mv) { const r = Math.ceil(Math.hypot(mu, mv)) + 1; for (let z = Math.floor(b.z - r); z <= b.z + r; z++) for (let x = Math.floor(b.x - r); x <= b.x + r; x++) { const ox = x + 0.5 - b.x, oz = z + 0.5 - b.z, u = ox * b.dx + oz * b.dz, v = ox * -b.dz + oz * b.dx; if (Math.abs(u) <= mu && Math.abs(v) <= mv) yield { x, z, u, v }; } }
const ponto = (b, u, v) => ({ x: b.x + b.dx * u - b.dz * v, z: b.z + b.dz * u + b.dx * v });
/** Rumo e tamanho de uma barreira nova. forca 0..1. */
export function novaBarreira(sim, id, e, forca = 0.6, extra = {}) { const s = fixo(sim, 'barreira', id); return { id, via: e.nome, viaId: e.id, x: Math.round(e.x * 10) / 10, z: Math.round(e.z * 10) / 10, dx: e.dx, dz: e.dz, meia: e.meia, ca: 4 + forca * 3.5, lb: e.meia + 3 + forca * 3, semente: Math.floor(s.n() * 1e9), etapa: 0, montada: false, aberta: false, dia: sim.tempo.dia, ...extra }; }

/** Levanta o monte. Devolve false se o terreno ainda não serve (setor longe, casa no meio, carro ou gente ali). */
export function montarBarreira(h, b) {
  const { sim, palco } = h, m = sim.mundo, s = fixo(sim, 'monte', b.id); const area = [];
  const ponta = (u) => { const p = ponto(b, u, 0); return m.altura(p.x, p.z, 0); }; b.h0 = ponta(-(b.ca + 7)); b.h1 = ponta(b.ca + 7); if (!(Math.abs(b.h0) < 1e6) || !(Math.abs(b.h1) < 1e6)) return false;
  for (const c of celulas(b, b.ca, b.lb)) { const e = (c.u / b.ca) ** 2 + (c.v / b.lb) ** 2; if (e > 1) continue; if (!m.pronto(c.x, c.z)) return false; const y = m.altura(c.x, c.z, 0); if (Number.isNaN(y) || m.comodo(c.x, c.z, 0)) continue; area.push({ ...c, e, y }); } if (area.length < 12) return false;
  for (const v of sim.veiculos.lista) if (Math.hypot(v.x - b.x, v.z - b.z) < Math.max(b.ca, b.lb) + 3) return false; if (palco.dist(b.x, b.z) < b.lb + 12) return false;
  for (const r of sim.serenados.lista) if (r.vivo && r.k === 0 && Math.hypot(r.x - b.x, r.z - b.z) < b.lb) sim.serenados.matar(r, 'soterrado');
  const lama = PISO.lama, terra = PISO.terra; for (const c of area) { for (const o of [...m.objetosEm(c.x, c.z, 0)]) if (o.lado === undefined) m.tirar(o); m.mudarCelula(c.x, c.z, 0, { altura: Math.round((c.y + 1.25 + 1.5 * (1 - c.e) + ruido(b, c.x, c.z) * 0.35) * 100) / 100, piso: ruido(b, c.z, c.x) < 0.6 ? lama : terra, parede: 0 }); }
  // o que veio junto: pedra, tronco e entulho nas duas bocas, onde a pá começa
  for (const lado of [-1, 1]) for (let i = 0; i < 7; i++) { const p = ponto(b, lado * (b.ca + s.entre(0.4, 2.6)), s.entre(-b.meia, b.meia)); const tipo = s.porPeso({ pedra_grande: 2, tronco: 2, entulho: 3, pedra_pequena: 2, tronco_queimado: 0.4 }); palco.por(tipo, p.x, p.z, 0, s.inteiro(0, 3), { barreira: b.id }); }
  abrirTrilha(h, b); b.montada = true; return true;
}
/** Trilha a pé em volta do monte, do lado que já é mais plano. A cerca desse lado veio abaixo. */
function abrirTrilha(h, b) {
  const { sim } = h, m = sim.mundo; const L = b.ca + 7, V = b.lb + 2; const caminho = (lado) => [ponto(b, -L, 0), ponto(b, -b.ca, V * lado), ponto(b, b.ca, V * lado), ponto(b, L, 0)];
  let melhor = null, nota = Infinity; for (const lado of [-1, 1]) { let n = 0, bom = true; const p = caminho(lado); for (let i = 1; i < p.length; i++) for (let u = 0; u <= 1; u += 0.1) { const x = p[i - 1].x + (p[i].x - p[i - 1].x) * u, z = p[i - 1].z + (p[i].z - p[i - 1].z) * u, y = m.pronto(x, z) ? m.altura(x, z, 0) : NaN; if (Number.isNaN(y)) { bom = bom && Math.abs(i - 2) > 1; n += 20; continue; } if (m.comodo(Math.floor(x), Math.floor(z), 0)) bom = false; const pi = m.piso(x, z, 0); if (pi === PISO.agua_funda) bom = false; n += Math.abs(y - (b.h0 + b.h1) / 2); } if (bom && n < nota) { nota = n; melhor = p; } }
  if (!melhor) return; const total = [0]; for (let i = 1; i < 4; i++) total.push(total[i - 1] + Math.hypot(melhor[i].x - melhor[i - 1].x, melhor[i].z - melhor[i - 1].z)); const feitas = new Set();
  for (let i = 1; i < 4; i++) { const a = melhor[i - 1], c = melhor[i], d = total[i] - total[i - 1], n = Math.ceil(d * 2); for (let q = 0; q <= n; q++) { const u = q / n, cx = a.x + (c.x - a.x) * u, cz = a.z + (c.z - a.z) * u, y = b.h0 + (b.h1 - b.h0) * ((total[i - 1] + d * u) / total[3]); for (const [ox, oz] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) { const x = Math.floor(cx + ox), z = Math.floor(cz + oz), ch = `${x},${z}`; if (feitas.has(ch) || !m.pronto(x, z)) continue; feitas.add(ch); for (const o of [...m.objetosEm(x, z, 0)]) m.tirar(o); m.mudarCelula(x, z, 0, { altura: Math.round(y * 100) / 100, piso: PISO.terra, parede: 0 }); for (const [l, vx, vz] of [[2, 0, -1], [3, 1, 0], [0, 0, 1], [1, -1, 0]]) if (m.pronto(x + vx, z + vz) && m.parede(x + vx, z + vz, 0, l)) m.mudarParede(x + vx, z + vz, 0, l, 'nada'); } } }
  b.trilha = melhor.map((p) => ({ x: Math.round(p.x), z: Math.round(p.z) }));
}
/** Uma etapa de pá: rebaixa um quarto da faixa livre, começando do lado de quem cava. Devolve true quando a faixa inteira abriu. */
export function cavarBarreira(h, b, etapas) {
  const { sim } = h, m = sim.mundo, j = sim.jogador; if (!b.lado) b.lado = (j.x - b.x) * b.dx + (j.z - b.z) * b.dz >= 0 ? 1 : -1; b.etapa++; const ate = -1 + (2 * b.etapa) / etapas, larg = 2.6, L = b.ca + 3;
  for (const c of celulas(b, L, larg)) { const p = (c.u * -b.lado) / L; if (p > ate || !m.pronto(c.x, c.z)) continue; const y = b.h0 + (b.h1 - b.h0) * ((c.u + b.ca + 7) / (2 * (b.ca + 7))); const era = m.altura(c.x, c.z, 0); if (Number.isNaN(era)) continue; for (const o of [...m.objetosEm(c.x, c.z, 0)]) if (o.barreira) m.tirar(o); if (Math.abs(era - y) > 0.05) m.mudarCelula(c.x, c.z, 0, { altura: Math.round(y * 100) / 100, piso: PISO.terra }); }
  if (b.etapa < etapas) return false; b.aberta = true; return true;
}
export { DEGRAU, ponto as pontoDaBarreira };
