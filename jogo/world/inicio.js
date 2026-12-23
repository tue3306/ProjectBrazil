// Escolhe a casa onde a pessoa acorda: perto do ponto pedido, inteira por dentro, com um canto livre, saída para a rua e ninguém morto no travesseiro.
import { DX, DZ, PAREDES, PISO } from './tabelas.js';
import { linhaDoMapa } from './cordao_linha.js';
const CASAS = { casa_media: 1, casa_simples: 1, casa_sitio: 1, sobrado: 0.95, casa_morro: 0.95, bloco_superquadra: 0.9, barraco: 0.75, predio_orla: 0.8, sobrado_colonial: 0.7, palafita: 0.6, mansao: 0.5 };
const COMODOS = { quarto: 1, sala: 0.8, quarto_casal: 1, quarto_crianca: 0.9, cozinha: 0.4, corredor: 0.15, varanda: 0.1 };
const ESTADOS = { habitada: 1, abandonada: 0.85, saqueada: 0.3, mofada: 0.3, queimada: 0.03 };
const RUIM = new Set(['corpo', 'corpo_ensacado', 'ninho_sereno', 'ossada', 'pilha_corpos', 'item_chao']);
const MOLHADO = new Set([PISO.agua_rasa, PISO.agua_funda, PISO.lama]);

/** mundo já carregado em volta de (x, z). Devolve { x, z, k } no meio de uma célula livre dentro de casa. Sem casa por perto, um chão livre ao ar livre. */
export function acharCasa(mundo, x, z, sorteio) {
  const b = mundo.dados['balance/mundo'].inicio, lista = [], linha = linhaDoMapa(mundo.dados), ar = mundo.dados['balance/cordao'].faixa.nasce_m; /* ninguém acorda no meio do gás do cordão */
  for (const s of mundo.setores.values()) for (const p of s.predios) { const valor = CASAS[p.tipo]; if (!valor) continue; const d = Math.hypot((p.x0 + p.x1) / 2 - x, (p.z0 + p.z1) / 2 - z); if (d > b.raio_m || linha.folga((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2) < ar) continue; lista.push({ s, p, nota: valor * (ESTADOS[p.estado] ?? 0.5) * (1 - 0.75 * (d / b.raio_m)) * (1 + sorteio.n() * b.acaso) }); }
  lista.sort((a, c) => c.nota - a.nota);
  for (const { s, p } of lista.slice(0, b.tentativas)) { const v = vaga(mundo, s, p, sorteio); if (v) return v; }
  return aoArLivre(mundo, x, z);
}
/** Prédio de apartamento: o térreo é pilotis, portaria e quarto de zelador; quem mora ali acorda num andar de cima. */
const EM_ANDAR = new Set(['bloco_superquadra', 'predio_orla']);
function vaga(mundo, s, p, sorteio) {
  const alto = EM_ANDAR.has(p.tipo), doAndar = (k) => (alto ? (k <= 3 ? 1 : 0.7) : k === 0 ? 1 : 0.7);
  const salas = s.comodos.filter((c) => c && c.predio === p.i && COMODOS[c.tipo] && c.k >= (alto ? 1 : 0) && !(alto && c.tipo === 'corredor')).map((c) => ({ c, nota: COMODOS[c.tipo] * doAndar(c.k) * (0.8 + sorteio.n() * 0.4) })).sort((a, b) => b.nota - a.nota);
  for (const { c } of salas) {
    const livres = []; let sujo = false; for (let z = c.z0; z < c.z1; z++) for (let x = c.x0; x < c.x1; x++) { if (mundo.objetosEm(x, z, c.k).some((o) => RUIM.has(o.tipo) && o.tipo !== 'item_chao')) sujo = true; if (celula(mundo, x, z, c.k) && mundo.comodo(x, z, c.k) === c) livres.push([x, z]); }
    if (sujo || !livres.length) continue; livres.sort((a, b) => vizinhos(mundo, b, c.k) - vizinhos(mundo, a, c.k)); for (const [x, z] of livres.slice(0, 3)) if (sai(mundo, x, z, c.k, p)) return { x: x + 0.5, z: z + 0.5, k: c.k };
  } return null;
}
/** Chão firme, seco e sem móvel em cima. */
const celula = (m, x, z, k) => { const h = m.altura(x, z, k); return h === h && !m.solido(x, z, k) && !MOLHADO.has(m.piso(x, z, k)); };
const vizinhos = (m, [x, z], k) => { let n = 0; for (let l = 0; l < 4; l++) if (celula(m, x + DX[l], z + DZ[l], k) && PAREDES[m.parede(x, z, k, l)].anda) n++; return n; };
/** Anda por dentro (portas contam como abertas, escada conta) até pisar fora do prédio. */
function sai(m, x, z, k, p) {
  const fila = [[x, z, k]], visto = new Set([`${x},${z},${k}`]); for (let i = 0; i < fila.length && i < 12000; i++) {
    const [a, b, c] = fila[i]; if (a < p.x0 || b < p.z0 || a >= p.x1 || b >= p.z1) return true; const h = m.altura(a, b, c);
    for (let l = 0; l < 4; l++) { const t = PAREDES[m.parede(a, b, c, l)]; if (!t.anda) continue; const x1 = a + DX[l], z1 = b + DZ[l]; for (const k1 of [c, c - 1, c + 1]) { const h1 = m.altura(x1, z1, k1); if (h1 !== h1 || Math.abs(h1 - h) > 0.8) continue; const ch = `${x1},${z1},${k1}`; if (visto.has(ch) || m.solido(x1, z1, k1)) continue; visto.add(ch); fila.push([x1, z1, k1]); break; } }
  } return false;
}
function aoArLivre(m, x, z) { for (let r = 0; r < 60; r++) for (let n = 0; n < Math.max(1, r * 6); n++) { const a = (n / Math.max(1, r * 6)) * Math.PI * 2, px = Math.floor(x + Math.sin(a) * r), pz = Math.floor(z + Math.cos(a) * r); if (m.pronto(px, pz) && celula(m, px, pz, 0)) return { x: px + 0.5, z: pz + 0.5, k: 0 }; } return { x, z, k: 0 }; }
