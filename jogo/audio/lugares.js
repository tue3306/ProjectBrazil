// Onde o som está: quanta parede, porta e laje há entre a fonte e o ouvido, e que tipo de lugar responde de volta.
import { PAREDES, DX, DZ, PISOS, PE_DIREITO } from '../world/tabelas.js'; import { noSaguao } from './estrada.js';
const TAPA = { nada: 0, parede: 1, janela: 0.42, porta: 0.55, vao: 0, mureta: 0.02, muro: 0.5, cobogo: 0.1, grade: 0, cerca: 0, guarda_corpo: 0, tabuas: 0.65, zinco: 0.5, vidro: 0.5, portao: 0.22, quebrada: 0.04 }, POR_TIPO = PAREDES.map((p) => TAPA[p.nome] ?? 1), LAJE = 1.25;
/** Uma parede de célula: porta aberta deixa passar, tábua pregada segura mais, vidro quebrado não segura nada. */
function tapa(m, x, z, k, lado) {
  const t = m.parede(x, z, k, lado); if (!t) return 0; let v = POR_TIPO[t]; const nome = PAREDES[t].nome;
  if (nome === 'porta' || nome === 'janela' || nome === 'portao') { const o = m.abertura(x, z, k, lado); if (!o || o.aberta || o.quebrada) v = nome === 'janela' ? 0.08 : 0.03; if (o?.tabuas) v += 0.12 * Math.min(4, o.tabuas); if (o?.chapa) v += 0.3; if (o?.cortina) v += 0.06; } return v;
}
/** Quanto há no caminho reto. 0 livre, 1 uma parede, 2 duas ou parede e laje. */
export function abafado(m, ax, az, ak, bx, bz, bk) {
  let x = Math.floor(ax), z = Math.floor(az); const x1 = Math.floor(bx), z1 = Math.floor(bz), dx = bx - ax, dz = bz - az, sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1; let v = 0;
  if (ak !== bk) { const cobre = m.coberto(ax, az, Math.min(ak, bk)) || m.coberto(bx, bz, Math.min(ak, bk)); v += cobre || ak < 0 || bk < 0 ? LAJE * Math.abs(ak - bk) : 0.15; }
  const tdx = dx ? Math.abs(1 / dx) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity; let tx = dx ? (dx > 0 ? x + 1 - ax : ax - x) * tdx : Infinity, tz = dz ? (dz > 0 ? z + 1 - az : az - z) * tdz : Infinity;
  for (let n = 0; n < 70 && (x !== x1 || z !== z1) && v < 3; n++) { let lado; if (tx < tz) { tx += tdx; lado = sx > 0 ? 1 : 3; } else { tz += tdz; lado = sz > 0 ? 2 : 0; } const meio = Math.min(tx, tz) > 0.5 ? bk : ak; const u = tapa(m, x, z, meio, lado); x += DX[lado]; z += DZ[lado]; v += Math.max(u, tapa(m, x, z, meio, (lado + 2) & 3)); }
  if (v > 0.8 && ak === bk && !m.comodo(ax, az, ak) && !m.comodo(bx, bz, bk)) v = Math.min(v, 1.05); return v;
}
/** Passagens de verdade em volta do ouvido (porta e janela abertas ou quebradas, vão, rombo): por onde o som dá a volta. Da mais perto para a mais longe: { x, z (do lado de cá), ox, oz (do lado de lá), a (o que tapa até ela) } */
const PASSA = new Set(['porta', 'janela', 'portao', 'vao', 'quebrada']);
export function vaosDe(m, x, z, k, raio = 8) {
  const l = [], xi = Math.floor(x), zi = Math.floor(z); for (let b = zi - raio; b <= zi + raio; b++) for (let a = xi - raio; a <= xi + raio; a++) for (let lado = 1; lado <= 2; lado++) {
    const t = m.parede(a, b, k, lado) || m.parede(a + DX[lado], b + DZ[lado], k, (lado + 2) & 3); if (!t || !PASSA.has(PAREDES[t].nome)) continue; const v = Math.max(tapa(m, a, b, k, lado), tapa(m, a + DX[lado], b + DZ[lado], k, (lado + 2) & 3)); if (v > 0.2) continue;
    const ax = a + 0.5, az = b + 0.5, bx = ax + DX[lado], bz = az + DZ[lado], ca = Math.hypot(ax - x, az - z) <= Math.hypot(bx - x, bz - z); l.push({ x: ca ? ax : bx, z: ca ? az : bz, ox: ca ? bx : ax, oz: ca ? bz : az, v, d: Math.hypot(ax - x, az - z) }); }
  l.sort((p, q) => p.d - q.d); const r = []; for (const p of l.slice(0, 14)) { p.a = abafado(m, x, z, k, p.x, p.z, k) + p.v; if (p.a < 0.6) r.push(p); if (r.length >= 6) break; } return r;
}
/** O melhor desvio até a fonte, se ganhar do caminho reto: { tapa, x, z (a passagem), d (metros andados) } */
export function desvio(m, vaos, ax, az, k, bx, bz, reto) {
  let melhor = null, menor = reto - 0.25; for (const p of vaos) { const d1 = Math.hypot(p.x - ax, p.z - az), d2 = Math.hypot(bx - p.ox, bz - p.oz), custo = p.a + 0.22 + 0.012 * (d1 + d2); if (custo >= menor || d1 + d2 > 34) continue; const v = custo + abafado(m, p.ox, p.oz, k, bx, bz, k); if (v < menor) { menor = v; melhor = { tapa: v, x: (p.x + p.ox) / 2, z: (p.z + p.oz) / 2, d: d1 + d2 + 1 }; } } return melhor;
}
export const ganhoDoAbafo = (v) => 10 ** (-0.36 * v), corteDoAbafo = (v) => Math.max(230, 20000 * 0.085 ** v);
export const corteDoAr = (d) => Math.max(420, 21000 / (1 + (d / 26) ** 1.35));

const DURO = new Set(['banheiro', 'area_servico', 'necroterio', 'frigorifico', 'cirurgia']), COMPRIDO = new Set(['corredor', 'escada', 'hall', 'portaria', 'casa_maquinas']), GRANDE = new Set(['galpao', 'mercado', 'quadra', 'estacao', 'oficina', 'deposito', 'plenario', 'biblioteca', 'sala_espera', 'posto_gasolina', 'arquivo']), VERDE = new Set(['cerrado', 'rural', 'serra_mata', 'agua']), VEGETAL = new Set(['arvore_cerrado', 'arvore_copa', 'ipe', 'mangueira', 'coqueiro', 'bananeira', 'buriti', 'pequizeiro', 'arvore_mangue', 'arvore_seca', 'pinheiro', 'bambu']);
const MATO = new Set(['mato_alto']);
/** Lugar onde o ouvido está: { sala (resposta em salas.js), molhado 0..1, dentro, comodo, predio, teto: 'zinco'|'telha'|'laje'|'nenhuma'|null, ultimo (nada de laje em cima), folhas 0..1, vizinhos 0..1, regiao } */
export function lugarDe(sim, x, z, k) {
  const m = sim.mundo, c = m.comodo(x, z, k), p = c ? m.predio(x, z, k) : null, regiao = sim.mapa?.regiaoEm?.(x, z) ?? sim.populacao?.regiaoEm?.(x, z) ?? 'suburbio', r = { sala: 'rua', molhado: 0.2, dentro: !!c, comodo: c?.tipo || null, predio: p, teto: null, ultimo: true, folhas: 0, vizinhos: 0, regiao };
  if (c) {
    const area = c.area ?? c.celulas ?? ((c.x1 - c.x0 || 3) + 1) * ((c.z1 - c.z0 || 3) + 1), piso = PISOS[m.piso(x, z, k)] || ''; r.ultimo = k >= (p?.pisos || 1) - 1; r.teto = k < 0 ? 'terra' : r.ultimo ? p?.cobertura || 'laje' : 'laje'; const t = c.tipo;
    if (k >= 0 && noSaguao(t, x, z)) { r.sala = 'saguao'; r.molhado = 0.58; r.saguao = true; } else if (t === 'tunel') { r.sala = 'tunel'; r.molhado = 0.6; } else if (t === 'igreja' || (t === 'plenario' && area > 60)) { r.sala = 'igreja'; r.molhado = 0.55; } else if (k < 0) { r.sala = 'subsolo'; r.molhado = 0.5; } else if (t === 'pilotis' || t === 'varanda') { r.sala = 'beco'; r.molhado = 0.28; r.dentro = t !== 'pilotis' && r.dentro; } else if (COMPRIDO.has(t)) { r.sala = 'corredor'; r.molhado = 0.46; } else if (DURO.has(t) || (piso.startsWith('azulejo') && area < 24)) { r.sala = 'banheiro'; r.molhado = 0.42; } else if (GRANDE.has(t) || area > 64) { r.sala = 'salao'; r.molhado = 0.4; } else { r.sala = 'comodo'; r.molhado = 0.26; } return r;
  }
  let perto = 0, longe = 0; const xi = Math.floor(x), zi = Math.floor(z); for (let a = 0; a < 4; a++) { let cx = xi, cz = zi; for (let n = 1; n <= 16; n++) { const t = m.parede(cx, cz, k, a); if (t && PAREDES[t].alt > 1.5 && !PAREDES[t].anda) { if (n <= 5) perto++; else longe++; break; } cx += DX[a]; cz += DZ[a]; } }
  let verdes = 0; for (const o of m.objetosPerto(x, z, 9, k)) if (VEGETAL.has(o.tipo)) verdes++; const mato = MATO.has(PISOS[m.piso(x, z, k)]); r.folhas = Math.min(1, verdes / 7 + (mato ? 0.35 : 0)); r.vizinhos = Math.min(1, (perto * 2 + longe) / 6);
  if (perto >= 2) { r.sala = 'beco'; r.molhado = 0.32; } else if (r.folhas > 0.55 && VERDE.has(regiao)) { r.sala = 'mato'; r.molhado = 0.16; } else if (!perto && !longe && VERDE.has(regiao)) { r.sala = 'campo'; r.molhado = 0.14; } return r;
}
export const alturaDe = (k, y) => (Number.isFinite(y) ? y : k * PE_DIREITO);
