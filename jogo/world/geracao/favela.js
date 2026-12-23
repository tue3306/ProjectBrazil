// Algoritmo de favela de morro (seção 3.7 do prompt mestre): patamares, rua principal, escadarias, becos, lotes, lajes ligadas.
// O PLANO (relevo, rua, escadarias, becos) é o mesmo em todo mundo e sai uma vez só; a SEMENTE muda casas, gente e tragédia.
import { mistura, Sorteio } from '../../core/sementes.js';
import { TAM, AREA, DX, DZ, OPOSTO, PISO, PE_DIREITO, DEGRAU, K_MIN, K_MAX } from '../tabelas.js'; import { versaoDe } from '../mapas.js';
import { onda, dado } from './terreno.js';
import { Canteiro } from './canteiro.js';
import { alcance, rotasDeLaje } from './validar.js';
import { soltarPresas } from './passagem.js';

/** O que cada célula do plano é. */
export const C = { LOTE: 0, RUA: 1, CALCADA: 2, ESCADA: 3, BECO: 4, LARGO: 5, MATA: 6, FORA: 7, TRILHA: 8 };
export const caminho = (t) => t === C.RUA || t === C.CALCADA || t === C.ESCADA || t === C.BECO || t === C.LARGO || t === C.TRILHA;

/** Passo 1: a rua principal segue a curva de nível subindo de leve. trechos: { lado: 1 leste | -1 oeste | 0 direto para cima, ate(x, z, y) → parou?, rampa } */
export function tracarRua(relevo, x, z, trechos, passo = 4) {
  let y = relevo(x, z); const pontos = [{ x, z, y }];
  for (const t of trechos) for (let n = 0; n < 160; n++) {
    const e = 6, gx = (relevo(x + e, z) - relevo(x - e, z)) / (2 * e), gz = (relevo(x, z + e) - relevo(x, z - e)) / (2 * e), g = Math.hypot(gx, gz) || 1e-6; const ux = gx / g, uz = gz / g;
    let dx, dz;
    if (t.rumo) [dx, dz] = t.rumo; else if (!t.lado) { dx = ux; dz = uz; }
    else { let tx = -uz, tz = ux; if (tx * t.lado < 0) { tx = -tx; tz = -tz; } const falta = Math.max(-0.9, Math.min(0.9, (y + t.rampa * passo * 2 - relevo(x, z)) / (Math.max(g, 0.1) * 9))); dx = tx + ux * falta; dz = tz + uz * falta; }
    const u = pontos.at(-2); if (u) { const a = pontos.at(-1), l = Math.hypot(a.x - u.x, a.z - u.z) || 1; dx = dx * 0.45 + ((a.x - u.x) / l) * 0.55; dz = dz * 0.45 + ((a.z - u.z) / l) * 0.55; }
    const l = Math.hypot(dx, dz) || 1; x += (dx / l) * passo; z += (dz / l) * passo; y += t.rampa * passo; pontos.push({ x, z, y }); if (t.ate(x, z, y)) break;
  }
  return pontos;
}

/** Quarteirões da favela: vielas a cada 128/3 m ladeira acima e a cada 128/6 m na curva de nível, com cotovelos. Três linhas por setor caem na divisa, onde nenhuma casa pode atravessar. */
const FORTE = TAM / 3, FRACA = TAM / 6, RAMPA = 0.42;
/** Onde passa a viela ladeira acima nº i, no trecho j; e a da curva de nível nº j, no trecho i. */
const forte = (p, e, i, j) => { const h = mistura('viela', e, i, j); return Math.round(i * FORTE) + (((i % 3) + 3) % 3 ? (h % 9) - 4 : h % 7 === 0 ? 9 : h % 7 === 1 ? -11 : -(h % 2) * 2); };
const fraca = (p, e, i, j) => { const h = mistura('fila', e, i, j), n = Math.round(j * FRACA); if (p.escadao && !e && Math.abs((i + 0.5) * FORTE - p.escadao.x) < FORTE) return n; return n + (((j % 6) + 6) % 6 ? (h % 5) - 2 : -(h % 2) * 2); };
/** Marca as vielas no plano. fn(x, z, larga) decide se a célula aceita. */
function tracarVielas(p, risca) {
  const { x0, z0, w, d } = p; for (const e of [0, 1]) { // e = 1: encosta leste e oeste, com os eixos trocados
    const a0 = e ? z0 : x0, b0 = e ? x0 : z0, aw = e ? d : w, bw = e ? w : d; const i0 = Math.floor(a0 / FORTE) - 1, i1 = Math.ceil((a0 + aw) / FORTE) + 1, j0 = Math.floor(b0 / FRACA) - 1, j1 = Math.ceil((b0 + bw) / FRACA) + 1; const cel = (a, b, t) => (e ? risca(b, a, e, t) : risca(a, b, e, t));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const A = forte(p, e, i, j), z = fraca(p, e, i, j); const larg = mistura('larga', e, i) % 3 === 0 ? 3 : 2, fina = mistura('fina', e, i, j) % 4 === 0 ? 1 : 2;
      const de = Math.min(fraca(p, e, i - 1, j), z), ate = Math.max(fraca(p, e, i - 1, j + 1), fraca(p, e, i, j + 1)) + 1; for (let b = de; b <= ate; b++) for (let a = A; a < A + larg; a++) cel(a, b, 1);
      const da = Math.min(forte(p, e, i, j - 1), A), at = Math.max(forte(p, e, i + 1, j - 1), forte(p, e, i + 1, j)) + 1; for (let a = da; a <= at; a++) for (let b = z; b < z + fina; b++) cel(a, b, 0);
    }
  }
}
/** Passos 1 a 3 do algoritmo, para a favela inteira. d: { x0, z0, w, d, relevo, ruas, escadas, largos, dentro, zona, ocupado, escadao }. */
export function planejar(p) {
  const { x0, z0, w, d } = p; const N = w * d; const at = (x, z) => (z - z0) * w + x - x0; const liso = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // relevo em malha de 4 m, alisado: a ladeira é contínua, sem patamar de três em três metros
  const gw = (w >> 2) + 2, gd = (d >> 2) + 2; let G = new Float32Array(gw * gd); for (let b = 0; b < gd; b++) for (let a = 0; a < gw; a++) G[b * gw + a] = p.relevo(x0 + a * 4, z0 + b * 4);
  for (let v = 0; v < 2; v++) { const H = G.slice(); for (let b = 1; b < gd - 1; b++) for (let a = 1; a < gw - 1; a++) { if (p.natural(x0 + a * 4, z0 + b * 4)) continue; const q = b * gw + a; H[q] = (G[q] * 4 + 2 * (G[q - 1] + G[q + 1] + G[q - gw] + G[q + gw]) + G[q - gw - 1] + G[q - gw + 1] + G[q + gw - 1] + G[q + gw + 1]) / 16; } G = H; }
  const rel = (x, z) => { const a = Math.min(gw - 2, Math.max(0, (x - x0) / 4)), b = Math.min(gd - 2, Math.max(0, (z - z0) / 4)), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * gw + i; return (G[q] * (1 - u) + G[q + 1] * u) * (1 - v) + (G[q + gw] * (1 - u) + G[q + gw + 1] * u) * v; };
  const ruas = p.ruas(rel); const tipo = new Uint8Array(N), T = new Float32Array(N), A = new Float32Array(N), fixo = new Uint8Array(N), piso = new Uint8Array(N);
  // distância e altura da rua mais próxima, em quadras de 2 m
  const R = 26, qw = w >> 1, qd = d >> 1, qd2 = new Float32Array(qw * qd).fill(1e9), qh = new Float32Array(qw * qd); const trechos = [];
  for (const r of ruas) for (let i = 0; i + 1 < r.pontos.length; i++) trechos.push({ a: r.pontos[i], b: r.pontos[i + 1], r });
  const estampa = (t, raio, escala, fn) => { const ax = Math.min(t.a.x, t.b.x) - raio, bx = Math.max(t.a.x, t.b.x) + raio, az = Math.min(t.a.z, t.b.z) - raio, bz = Math.max(t.a.z, t.b.z) + raio; const ex = t.b.x - t.a.x, ez = t.b.z - t.a.z, L = ex * ex + ez * ez || 1; const i0 = Math.max(0, Math.floor((ax - x0) / escala)), i1 = Math.min(w / escala - 1, Math.floor((bx - x0) / escala)), j0 = Math.max(0, Math.floor((az - z0) / escala)), j1 = Math.min(d / escala - 1, Math.floor((bz - z0) / escala)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + (i + 0.5) * escala, z = z0 + (j + 0.5) * escala; const f = Math.max(0, Math.min(1, ((x - t.a.x) * ex + (z - t.a.z) * ez) / L)); const dx = x - t.a.x - ex * f, dz = z - t.a.z - ez * f; fn(i, j, dx * dx + dz * dz, t.a.y + (t.b.y - t.a.y) * f); } };
  for (const t of trechos) estampa(t, R, 2, (i, j, dd, y) => { const q = j * qw + i; if (dd < qd2[q]) { qd2[q] = dd; qh[q] = y; } });
  // o morro chega liso à rua: perto dela manda a altura do asfalto, a 24 m já é só o morro
  let Q = new Float32Array(qw * qd); for (let j = 0; j < qd; j++) for (let i = 0; i < qw; i++) { const q = j * qw + i, X = x0 + i * 2 + 1, Z = z0 + j * 2 + 1, h = rel(X, Z); Q[q] = qd2[q] < R * R && p.dentro(X, Z) && !p.natural(X, Z) ? qh[q] + (h - qh[q]) * liso(4, 24, Math.sqrt(qd2[q])) : h; }
  for (let v = 0; v < 3; v++) { const H = Q.slice(); for (let j = 1; j < qd - 1; j++) for (let i = 1; i < qw - 1; i++) { const q = j * qw + i; if (qd2[q] > R * R || qd2[q] < 20) continue; H[q] = (Q[q] * 4 + 2 * (Q[q - 1] + Q[q + 1] + Q[q - qw] + Q[q + qw]) + Q[q - qw - 1] + Q[q - qw + 1] + Q[q + qw - 1] + Q[q + qw + 1]) / 16; } Q = H; }
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) { const a = Math.max(0, Math.min(qw - 1.001, (x - 0.5) / 2)), b = Math.max(0, Math.min(qd - 1.001, (z - 0.5) / 2)), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * qw + i; T[z * w + x] = (Q[q] * (1 - u) + Q[q + 1] * u) * (1 - v) + (Q[q + qw] * (1 - u) + Q[q + qw + 1] * u) * v; }
  for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) { const i = at(x, z); if (!p.dentro(x, z)) tipo[i] = C.FORA; else if (p.ocupado?.(x, z)) tipo[i] = C.FORA; }
  /** Aplaina um retângulo e amacia o terreno em volta dele, em "aba" metros. */
  const aplainar = (ax, az, bx, bz, y, aba) => { for (let z = Math.max(z0, az - aba); z < Math.min(z0 + d, bz + aba); z++) for (let x = Math.max(x0, ax - aba); x < Math.min(x0 + w, bx + aba); x++) { const c = at(x, z); if (tipo[c] === C.FORA) continue; const e = Math.hypot(Math.max(ax - x - 0.5, 0, x + 0.5 - bx), Math.max(az - z - 0.5, 0, z + 0.5 - bz)); T[c] = e <= 0 ? y : y + (T[c] - y) * liso(0, aba, e); } };
  // áreas planas (campo, quadra, largo, pátio da escola)
  const largos = p.largos(rel); for (const l of largos) l.y ??= T[at((l.x0 + l.x1) >> 1, (l.z0 + l.z1) >> 1)];
  // platôs: terreno cortado para as construções grandes, com um pátio na frente encostado no caminho
  const presa = new Uint8Array(N), patios = []; for (const m of p.platos || []) { const [px, pz, pw, pd, lado, patio = 3] = m.plato; const cx = lado === 1 ? px + pw + patio / 2 : lado === 3 ? px - patio / 2 : px + pw / 2, cz = lado === 2 ? pz + pd + patio / 2 : lado === 0 ? pz - patio / 2 : pz + pd / 2; let y = T[at(cx | 0, cz | 0)], dd = 15 * 15; for (const r of ruas) for (const q of r.pontos) { const e = (q.x - cx) ** 2 + (q.z - cz) ** 2; if (e < dd) { dd = e; y = Math.round(q.y * 4) / 4; } } if (m.nivel) y = m.nivel;
    m.y = y; patios.push({ m, y, ax: px - (lado === 3 ? patio : 0), az: pz - (lado === 0 ? patio : 0), bx: px + pw + (lado === 1 ? patio : 0), bz: pz + pd + (lado === 2 ? patio : 0) }); }
  for (const l of largos) aplainar(l.x0, l.z0, l.x1, l.z1, l.y, l.aba ?? 11); for (const q of patios) aplainar(q.ax, q.az, q.bx, q.bz, q.y, 9);
  for (const l of largos) for (let z = l.z0; z < l.z1; z++) for (let x = l.x0; x < l.x1; x++) { const i = at(x, z); T[i] = l.y; tipo[i] = l.so_nivela ? C.LOTE : C.LARGO; fixo[i] = 1; }
  for (const { m, y, ax, az, bx, bz } of patios) { const [px, pz, pw, pd] = m.plato; for (let z = az; z < bz; z++) for (let x = ax; x < bx; x++) { const i = at(x, z); if (tipo[i] === C.FORA) continue; T[i] = y; const casa = x >= px && z >= pz && x < px + pw && z < pz + pd; if (casa) { presa[i] = 1; tipo[i] = C.LOTE; } else if (tipo[i] === C.LOTE) { tipo[i] = C.LARGO; fixo[i] = 1; } } }
  const dist1 = new Float32Array(N).fill(1e9);
  for (const t of trechos) estampa(t, t.r.larg / 2 + 4, 1, (i, j, dd, y) => { const c = j * w + i; if (tipo[c] === C.FORA || presa[c] || dd >= dist1[c]) return; dist1[c] = dd; const m = Math.sqrt(dd); if (m <= t.r.larg / 2 + t.r.calcada) { tipo[c] = m <= t.r.larg / 2 ? C.RUA : C.CALCADA; T[c] = y; fixo[c] = 1; } });
  // o escadão: uma escadaria só, larga e reta, de uma perna da rua à outra
  const escadao = p.escadao ? tracarEscadao(p, { tipo, T, fixo, piso, at, presa, liso }) : null;
  // trilhas e travessas desenhadas à mão
  for (const e of p.escadas(rel)) for (let i = 0; i + 1 < e.pontos.length; i++) { const [ax, az] = e.pontos[i], [bx, bz] = e.pontos[i + 1]; const l = e.larg || 2; for (let z = Math.min(az, bz); z < Math.max(az, bz) + l; z++) for (let x = Math.min(ax, bx); x < Math.max(ax, bx) + l; x++) { if (x < x0 || z < z0 || x >= x0 + w || z >= z0 + d) continue; const c = at(x, z); if (tipo[c] === C.LOTE && !presa[c]) tipo[c] = e.tipo ?? C.BECO; } }
  // passo 2: vielas em rampa, uma malha torta que liga tudo; mata em volta
  const E = escadao; tracarVielas(p, (x, z, e, larga) => { if (x < x0 + 2 || z < z0 + 2 || x >= x0 + w - 2 || z >= z0 + d - 2) return; const c = at(x, z); if (tipo[c] !== C.LOTE || presa[c] || (p.deitada(x, z) ? 1 : 0) !== e || p.zona(x, z) !== 'casas') return; if (E && larga && x > E.x0 - 11 && x < E.x1 + 11 && z > E.z0 - 2 && z < E.z1 + 2) return; tipo[c] = C.BECO; });
  for (let c = 0; c < N; c++) if (tipo[c] === C.LOTE && !presa[c] && p.zona(x0 + (c % w), z0 + ((c / w) | 0)) === 'mata') tipo[c] = C.MATA;
  // tudo que é caminho tem de chegar à rua: a ilha que sobrou ganha uma ligação de dois metros
  const V = [-w, 1, w, -1]; ligarIlhas(tipo, presa, N, w, V);
  // passo 2b: rampa de no máximo 0,42 m por metro. O caminho fica no meio entre o mais baixo e o mais alto que cabem nessa rampa; escada só sobra onde nem assim dá.
  A.set(T); const sobe = T.slice(), desce = T.slice(); for (let v = 0; v < 4; v++) { for (let c = w; c < N; c++) { puxa(c, c - 1); puxa(c, c - w); } for (let c = N - w - 1; c >= 0; c--) { puxa(c, c + 1); puxa(c, c + w); } }
  function puxa(c, a) { if (!caminho(tipo[c]) || !caminho(tipo[a]) || fixo[c]) return; if (desce[a] + RAMPA < desce[c]) desce[c] = desce[a] + RAMPA; if (sobe[a] - RAMPA > sobe[c]) sobe[c] = sobe[a] - RAMPA; }
  for (let c = 0; c < N; c++) if (caminho(tipo[c]) && !fixo[c]) A[c] = (sobe[c] + desce[c]) / 2;
  // só fica como caminho o que se alcança a pé a partir da rua
  const visto = new Uint8Array(N), fila = new Int32Array(N); let ini = 0, fim = 0; for (let c = 0; c < N; c++) if (tipo[c] === C.RUA) { visto[c] = 1; fila[fim++] = c; }
  while (ini < fim) { const c = fila[ini++]; for (const v of V) { const n = c + v; if (n < 0 || n >= N || visto[n] || !caminho(tipo[n]) || Math.abs(A[n] - A[c]) > 0.8) continue; visto[n] = 1; fila[fim++] = n; } }
  let soltos = 0; for (let c = 0; c < N; c++) if (caminho(tipo[c]) && !visto[c]) { tipo[c] = tipo[c] === C.TRILHA ? C.MATA : C.LOTE; A[c] = T[c]; soltos++; }
  return { x0, z0, w, d, tipo, T, A, piso, presa, ruas, escadao, dist: dist1, soltos, at, rel, dentro: (x, z) => x >= x0 && z >= z0 && x < x0 + w && z < z0 + d };
}
/** Une à rua, por cima do terreno livre, cada pedaço de caminho que ficou ilhado. */
function ligarIlhas(tipo, presa, N, w, V) {
  const dono = new Uint8Array(N), fila = new Int32Array(N), de = new Int32Array(N); const encher = (c0, marca) => { let i = 0, f = 0; for (const c of c0) { dono[c] = marca; fila[f++] = c; } while (i < f) { const c = fila[i++]; for (const v of V) { const n = c + v; if (n > 0 && n < N && !dono[n] && caminho(tipo[n])) { dono[n] = marca; fila[f++] = n; } } } return f; };
  const rua = []; for (let c = 0; c < N; c++) if (tipo[c] === C.RUA) rua.push(c); encher(rua, 1);
  for (let c0 = 0; c0 < N; c0++) { if (dono[c0] || !caminho(tipo[c0])) continue; const n0 = encher([c0], 2); if (n0 < 12) continue; const ilha = fila.slice(0, n0); de.fill(-1); let i = 0, f = 0; for (const c of ilha) { fila[f++] = c; de[c] = c; } let fim = -1; while (i < f && fim < 0 && f < 40000) { const c = fila[i++]; for (const v of V) { const n = c + v; if (n < 1 || n >= N || de[n] >= 0 || presa[n] || tipo[n] === C.FORA) continue; de[n] = c; if (dono[n] === 1) { fim = c; break; } fila[f++] = n; } }
    if (fim < 0) continue; for (let c = fim; de[c] !== c; c = de[c]) for (const q of [c, c + 1, c + w]) if ((tipo[q] === C.LOTE || tipo[q] === C.MATA) && !presa[q]) { tipo[q] = C.BECO; dono[q] = 1; } for (const c of ilha) dono[c] = 1; }
}
/** Escadaria-marco: lances iguais com patamar plano no cruzamento de cada viela e um descanso no meio. Toda a largura fica na mesma altura. */
function tracarEscadao(p, { tipo, T, fixo, piso, at, presa, liso }) {
  const { x, larg } = p.escadao, ate = x + larg, cx = x + (larg >> 1); const via = (z) => tipo[at(cx, z)] === C.RUA || tipo[at(cx, z)] === C.CALCADA; let zb = p.escadao.z1, za = p.escadao.z0; while (zb > za && !via(zb)) zb--; while (zb > za && via(zb)) zb--; while (za < zb && !via(za)) za++; while (za < zb && via(za)) za++; if (zb - za < 30) return null;
  const y0 = T[at(cx, zb + 1)], y1 = T[at(cx, za - 1)], plano = (z) => { if (z > zb - 3 || z < za + 3) return true; const n = Math.round((z - 1) / FRACA) * FRACA; if (Math.abs(z - 1 - n) < 2.6) return true; const u = (((z - 1) / FRACA) % 1 + 1) % 1; return Math.abs(u - 0.5) * FRACA < 1.6; };
  let n = 0; for (let z = za; z <= zb; z++) if (!plano(z)) n++; const g = (y1 - y0) / n; const alt = new Map(); let y = y0; for (let z = zb; z >= za; z--) { if (plano(z)) alt.set(z, y); else { alt.set(z, y + g / 2); y += g; } }
  for (let z = za; z <= zb; z++) for (let a = x - 17; a < ate + 17; a++) { const c = at(a, z); if (tipo[c] === C.FORA || presa[c] || fixo[c]) continue; const e = Math.max(x - a - 0.5, 0, a + 0.5 - ate), h = alt.get(z); if (e > 0) { T[c] = h + (T[c] - h) * liso(3, 17, e); continue; } tipo[c] = C.ESCADA; T[c] = h; fixo[c] = 1; piso[c] = PISO[plano(z) ? (Math.abs(a - cx) === larg >> 1 ? 'pedra_portuguesa' : 'cimento') : 'degrau_pintado']; }
  return { x0: x, x1: ate, z0: za, z1: zb + 1, plano, alt, subida: g };
}

// ---- passos 3 a 8, setor por setor ------------------------------------------------------------------------------
const LIVRE = 0, PASSO = 1, RUA = 2, CASA = 3, MATO = 4, FORA = 5, VIELA = 6;
/** A canaleta corre na célula do meio da viela, de ponta a ponta: conta a largura para os dois lados do rumo mais comprido. */
function meioDaViela(P, j) {
  const anda = (d) => { let n = 0; while (n < 5 && P.tipo[j + d * (n + 1)] === C.BECO) n++; return n; }; const o = anda(-1), l = anda(1), n = anda(-P.w), s = anda(P.w), emX = o + l >= n + s, larg = emX ? n + s + 1 : o + l + 1; return larg < 5 && (emX ? n : o) === larg >> 1;
}
/** Escreve o chão do plano nas células desta região. */
function chaoDoPlano(q, P, est, K) {
  const c = q.planta.camada(0), S = 7331;
  for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) {
    const i = z * TAM + x, X = q.x0 + x, Z = q.z0 + z; if (!q.meu[i] || !P.dentro(X, Z)) { est[i] = FORA; continue; }
    const j = P.at(X, Z), t = P.tipo[j], a = P.A[j]; if (t === C.FORA) { est[i] = FORA; continue; } c.altura[i] = a; const n = onda(X / 11, Z / 11, S), m = dado(X, Z, S); let piso;
    if (t === C.RUA) { est[i] = RUA; piso = K.pisoDaRua?.(X, Z, n, m) ?? (m < 0.02 || n > 0.8 ? 'entulho' : a > 74 ? 'paralelepipedo' : 'asfalto_velho'); } else if (t === C.CALCADA) { est[i] = RUA; piso = K.pisoDaCalcada?.(X, Z, n) ?? (n > 0.82 ? 'terra' : 'calcada'); }
    else if (P.piso[j]) { est[i] = PASSO; c.piso[i] = P.piso[j]; continue; }
    else if (t === C.ESCADA || t === C.BECO || t === C.TRILHA) { est[i] = PASSO; let deg = false; for (const v of [-1, 1, -P.w, P.w]) if (caminho(P.tipo[j + v]) && Math.abs(P.A[j + v] - a) > 0.5) deg = true; piso = t === C.TRILHA ? (deg ? 'pedra' : 'terra') : deg ? 'degrau_cimento' : K.pisoDoBeco ? K.pisoDoBeco(X, Z, n) : t === C.ESCADA ? (n > 0.76 ? 'terra' : 'cimento') : n > 0.72 ? 'lama' : n > 0.55 ? 'terra' : 'cimento'; if (t === C.BECO && !deg && !K.pisoDoBeco && meioDaViela(P, j)) piso = 'canaleta'; }
    else if (t === C.LARGO) { est[i] = PASSO; piso = K.pisoDoLargo?.(X, Z) || 'cimento'; } else if (t === C.MATA) { est[i] = MATO; const g = Math.max(Math.abs(P.T[j + 1] - a), Math.abs(P.T[j + P.w] - a)); piso = g > 1 ? 'pedra' : n > 0.7 ? 'terra' : n > 0.35 ? 'mato_alto' : 'grama'; }
    else { est[i] = LIVRE; piso = n > 0.78 ? 'entulho' : n > 0.56 ? 'mato_alto' : n > 0.4 ? 'grama_seca' : 'terra'; }
    const ag = K.agua?.(X, Z, a); if (ag && t !== C.RUA && t !== C.CALCADA) { piso = ag; if (est[i] === LIVRE) est[i] = MATO; } c.piso[i] = PISO[piso];
  }
}
/** Quantas células livres há dali para dentro, a partir da frente do lote. Aceita cavar no barranco e apoiar um pouco no ar. */
function fundo(q, P, est, x, z, dl, base, max) {
  for (let n = 0; n < max; n++) { const a = x + DX[dl] * n, b = z + DZ[dl] * n, i = q.i(a, b); if (i < 0 || est[i] !== LIVRE) return n; const c = P.at(a, b); if (P.presa[c]) return n; const t = P.T[c] - base; if (t > 3.7 || t < -3.2) return n; } return max;
}
/** Passo 3: cresce um lote a partir de uma célula de caminho. lado: para onde a casa olha (da casa para o caminho). */
function medirLote(q, P, est, px, pz, lado, op) {
  const dl = OPOSTO[lado], tx = lado % 2 ? 0 : 1, tz = lado % 2 ? 1 : 0, alt = q.setor.camadas[0].altura; let melhor = null;
  for (let rec = 0; rec <= op.recuo; rec++) {
    const fx = px + DX[dl] * (1 + rec), fz = pz + DZ[dl] * (1 + rec); const i0 = q.i(fx, fz); if (i0 < 0 || est[i0] !== LIVRE) break; if (Math.abs(P.T[P.at(fx, fz)] - alt[q.i(px, pz)]) > 0.9 + rec * 0.4) break;
    let prof = op.dmax, w = 0, baixo = 1e9, alto = -1e9; const perfil = [], bases = [];
    for (; w < op.wmax; w++) {
      const a = fx + tx * w, b = fz + tz * w; let ok = true; for (let r = 1; r <= rec; r++) { const j = q.i(a - DX[dl] * r, b - DZ[dl] * r); if (j < 0 || (est[j] !== LIVRE && est[j] !== PASSO && est[j] !== RUA)) { ok = false; break; } } const jf = q.i(a - DX[dl] * (rec + 1), b - DZ[dl] * (rec + 1)); if (!ok || jf < 0 || est[jf] === CASA) break;
      // a casa assenta no meio da testada: a rampa passa um pouco abaixo de uma ponta e um pouco acima da outra
      const h = alt[jf]; if (Math.max(alto, h) - Math.min(baixo, h) > 1.9) break; if (h < baixo) baixo = h; if (h > alto) alto = h; const f = fundo(q, P, est, a, b, dl, h, op.dmax); if (f < op.dmin) break; prof = Math.min(prof, f); perfil.push(prof); bases.push(Math.round((baixo + alto) * 2) / 4);
    }
    for (let n = op.wmin; n <= w; n++) { const d = perfil[n - 1]; const nota = Math.min(n, op.w) * Math.min(d, op.d) - Math.max(0, n - op.w) * 4 - Math.max(0, d - op.d) * 1.5 - rec * 3; if (!melhor || nota > melhor.nota) melhor = { nota, w: n, d, rec, fx, fz, base: bases[n - 1] }; }
    if (melhor && melhor.w >= op.w - 1 && melhor.d >= op.d - 2) break;
  }
  if (!melhor) return null; const { w, d, fx, fz } = melhor; const x0 = Math.min(fx, fx + tx * (w - 1) + DX[dl] * (d - 1)), z0 = Math.min(fz, fz + tz * (w - 1) + DZ[dl] * (d - 1)); const L = lado % 2 ? [d, w] : [w, d];
  return { x0, z0, w: L[0], d: L[1], frente: w, fundos: d, lado, base: melhor.base, rec: melhor.rec, px, pz, fx, fz, tx, tz };
}
/** A porta da rua abre onde a ladeira passa na altura do piso. */
const portaNaAltura = (q, est, l) => (x, z) => { const i = q.i(x + DX[l.lado] * (l.rec + 1), z + DZ[l.lado] * (l.rec + 1)); return i >= 0 && (est[i] === PASSO || est[i] === RUA || est[i] === VIELA) && Math.abs(q.setor.camadas[0].altura[i] - l.base) <= 0.5; };
/** Toma posse do lote: o recuo vira calçada ou terreirinho, e a célula em frente à porta fica livre. */
function tomar(q, P, est, l, piso) {
  for (let b = 0; b < l.d; b++) for (let a = 0; a < l.w; a++) est[q.i(l.x0 + a, l.z0 + b)] = CASA; const c = q.setor.camadas[0];
  for (let n = 0; n < l.frente; n++) for (let r = 1; r <= l.rec; r++) { const x = l.fx + l.tx * n + DX[l.lado] * r, z = l.fz + l.tz * n + DZ[l.lado] * r, i = q.i(x, z); if (i < 0 || est[i] !== LIVRE) continue; est[i] = PASSO; c.piso[i] = PISO[piso]; if (Math.abs(c.altura[i] - l.base) < 1.3) c.altura[i] = l.base; }
  for (let n = 0; n < l.frente; n++) { const i = q.i(l.fx + l.tx * n + DX[l.lado] * (l.rec + 1), l.fz + l.tz * n + DZ[l.lado] * (l.rec + 1)); if (i >= 0 && est[i] === LIVRE) { est[i] = VIELA; c.piso[i] = PISO.cimento; } } // ninguém constrói na frente da porta do outro
}
const cabeNoTipo = (dados, tipo, l) => { const t = dados.predios[tipo]; if (!t?.min) return l.frente >= 4 && l.fundos >= 4; return l.frente >= t.min[0] && l.fundos >= t.min[1]; };
const limite = (dados, tipo, l) => { const t = dados.predios[tipo]?.max; if (!t) return l; const w = Math.min(l.frente, t[0]), d = Math.min(l.fundos, t[1]); if (w === l.frente && d === l.fundos) return l; return aparar(l, w, d); };
/** Diminui o lote pelos fundos e pela direita. */
function aparar(l, w, d) { const dl = OPOSTO[l.lado]; const n = { ...l, frente: w, fundos: d }; n.x0 = Math.min(l.fx, l.fx + l.tx * (w - 1) + DX[dl] * (d - 1)); n.z0 = Math.min(l.fz, l.fz + l.tz * (w - 1) + DZ[dl] * (d - 1)); [n.w, n.d] = l.lado % 2 ? [d, w] : [w, d]; return n; }

/**
 * Ergue a favela num setor. plano: de planejar(). conteudo (K): { marcos, comercio, casa(q, lote, est) → pedido parcial, pisoDoLargo, agua, vestir(obra) }.
 * Devolve { q, casas, est, tetos } para quem quiser continuar vestindo.
 */
export function erguerFavela(a) {
  // passo 8: confere; se alguma casa ficou presa ou a rede de lajes não se formou, tenta de novo com a próxima sub-semente
  const volta = marcarPonto(a.planta), erguer = (n) => { const obra = erguerUmaVez(n ? { ...a, insistir: Math.min(n, 4), sorteio: new Sorteio(mistura(String(a.ctx.semente), 'favela', a.sx, a.sz, n)) } : a); obra.tentativa = n; obra.defeitos = conferir(obra); return obra; };
  let menos = Infinity, qual = 0; for (let n = 0; n < 4; n++) { if (n) volta(); const obra = erguer(n); if (!obra.defeitos.length) return obra; if (obra.defeitos.length < menos) { menos = obra.defeitos.length; qual = n; } }
  volta(); return erguer(qual); // quatro sementes sem sorte: fica a que teve menos defeito
}
/** Guarda o estado do setor e devolve a função que volta a ele. */
export function marcarPonto(planta) {
  const s = planta.s, copia = {}; for (const k in s.camadas) { const c = s.camadas[k]; copia[k] = { altura: c.altura.slice(), piso: c.piso.slice(), parede: c.parede.slice(), acab: c.acab.slice(), comodo: c.comodo.slice() }; }
  const n = { objetos: s.objetos.length, predios: s.predios.length, comodos: s.comodos.length, pontos: s.pontos.length }, id = s.proximoId;
  return () => { planta.andares = null; for (const k of Object.keys(s.camadas)) { if (!copia[k]) { delete s.camadas[k]; continue; } for (const v in copia[k]) s.camadas[k][v].set(copia[k][v]); } for (const v in n) s[v].length = n[v]; s.proximoId = id; };
}
/** O que impede este setor de valer: casa sem entrada (depois de tentar consertar) e bairro denso sem rota de laje. */
function conferir(o) {
  const presas = () => { const al = alcance(o.q.setor, o.ctx.dados, sementesDoPlano(o)); return o.casas.filter((c) => !entrou(o, c, al)); }; let l = presas();
  if (l.length) { for (const c of l) desobstruir(o, c); l = presas(); } if (l.length || soltarPresas(o.q.planta, o.ctx.dados, o.casas.map((c) => c.p)).length) { soltarPresas(o.q.planta, o.ctx.dados, l.map((c) => c.p)); l = presas(); } const d = l.map((c) => `${c.p.nome} presa em ${c.x0},${c.z0}`);
  if (o.casas.filter((c) => c.teto >= 12).length >= 45) { o.rota = rotasDeLaje(o.q.setor, o.ctx.dados)[0]?.casas.size || 0; if (o.rota < 5) d.push(`rota de laje com ${o.rota}`); } return d;
}
function entrou(o, c, al) { const { q } = o; for (let k = 0; k <= c.pisos; k++) for (let z = c.z0; z < c.z0 + c.d; z++) for (let x = c.x0; x < c.x0 + c.w; x++) if (q.dentroDeCasa(x, z, k) && al.em(x, z, k)) return true; return false; }
/** Tira cerca, mureta e tralha que a miudeza deixou no caminho da porta. */
function desobstruir(o, c) {
  const { q } = o, r = 5, dentro = (x, z) => x >= c.x0 - r && z >= c.z0 - r && x < c.x0 + c.w + r && z < c.z0 + c.d + r; for (const v of o.cercas || []) if (dentro(v.x, v.z)) q.planta.parede(v.x, v.z, 0, v.l, 'nada');
  const l = q.setor.objetos; for (let n = l.length - 1; n >= 0; n--) { const v = l[n]; if (v.k === 0 && v.lado === undefined && v.sobre === undefined && dentro(v.x, v.z) && q.moveis[v.tipo].solido && !q.dentroDeCasa(v.x, v.z)) l.splice(n, 1); }
}
function erguerUmaVez({ ctx, planta, terreno, sorteio: s, sx, sz, minha, plano: P, conteudo: K, insistir = 0 }) {
  const q = new Canteiro({ ctx, planta, terreno, sorteio: s, minha, sx, sz }), est = new Uint8Array(AREA), casas = []; const dados = ctx.dados;
  chaoDoPlano(q, P, est, K); const obra = { q, P, K, est, casas, s, ctx, minha, sx, sz, insistir };
  const levantar = (l, pedido) => { tomar(q, P, est, l, pedido.recuo || 'cimento'); const { recuo, marco, ...resto } = pedido; const p = marco?.erguer ? K.erguer[marco.erguer](q, l, obra) : q.levantar({ x0: l.x0, z0: l.z0, w: l.w, d: l.d, frente: l.lado, base: l.base, regiao: K.regiao, portaOk: marco?.plato ? null : portaNaAltura(q, est, l), ...resto }); const h = { ...l, p, marco, pisos: p.pisos ?? 1 }; casas.push(h); return h; };
  obra.levantar = levantar;
  const pedidoDe = (m, recuo) => ({ tipo: m.tipo, nome: m.nome, pisos: m.pisos, acab: m.acab, estado: m.estado, cobertura: m.cobertura, renda: m.renda ?? 1, recuo, marco: m }), batizar = (m, h) => q.ponto('descoberta', h.px, h.pz, 0, { nome: m.nome, textoId: m.historia });
  // passo 6, primeira parte: as construções com nome ficam onde o desenho manda
  for (const m of K.marcos) {
    if (Math.floor((m.plato?.[0] ?? m.x) / TAM) !== sx || Math.floor((m.plato?.[1] ?? m.z) / TAM) !== sz) continue; if (m.plato) { const [x0, z0, w, d, lado] = m.plato, r = lado % 2, tx = r ? 0 : 1, tz = r ? 1 : 0, fx = lado === 1 ? x0 + w - 1 : x0, fz = lado === 2 ? z0 + d - 1 : z0, meio = (r ? d : w) >> 1; const l = { x0, z0, w, d, frente: r ? d : w, fundos: r ? w : d, lado, base: m.y, rec: 0, fx, fz, tx, tz, px: fx + tx * meio + DX[lado], pz: fz + tz * meio + DZ[lado] }; let ok = true; for (let b = 0; b < d && ok; b++) for (let a = 0; a < w; a++) { const i = q.i(x0 + a, z0 + b); if (i < 0 || est[i] !== LIVRE) { ok = false; break; } } if (ok) { batizar(m, levantar(l, pedidoDe(m, 'cimento'))); } else (obra.semLugar ??= []).push(m.nome); continue; }
    const op = { wmin: m.w - 1, wmax: m.w, dmin: m.d - 2, dmax: m.d, w: m.w, d: m.d, recuo: m.recuo ?? 3 }; let achado = null;
    for (let volta = 0; volta < 2 && !achado; volta++) { if (volta) { op.wmin = Math.max(4, m.w - 3); op.dmin = Math.max(4, m.d - 4); } for (let r = 0; r <= 26 && !achado; r++) for (let b = -r; b <= r && !achado; b++) for (let a = -r; a <= r; a += Math.abs(b) === r ? 1 : 2 * r || 1) { const x = m.x + a, z = m.z + b, i = q.i(x, z); if (i < 0 || (est[i] !== RUA && est[i] !== PASSO)) continue; if (m.naRua && est[i] !== RUA) continue; for (const lado of m.lados || [2, 0, 1, 3]) { const l = medirLote(q, P, est, x, z, lado, op); if (l) { achado = l; break; } } if (achado) break; } }
    if (achado) batizar(m, levantar(achado, pedidoDe(m, est[q.i(achado.px, achado.pz)] === RUA ? 'calcada' : 'cimento'))); else (obra.semLugar ??= []).push(m.nome);
  }
  // passo 6, segunda parte: comércio e sobrados na rua principal; passos 3 e 4: casas em toda beira de beco e escadaria
  const face = K.face(q.x0 + 64, q.z0 + 64), ordem = [face, (face + 1) % 4, (face + 3) % 4, OPOSTO[face]];
  for (const etapa of ['rua', 'beco', 'miolo']) { if (etapa === 'miolo' && !abrirMiolo(obra)) break; for (const lado of ordem) {
    const dl = OPOSTO[lado];
    for (let b = 0; b < TAM; b++) for (let a = 0; a < TAM; a++) {
      const x = q.x0 + (lado % 2 ? b : a), z = q.z0 + (lado % 2 ? a : b), i = q.i(x, z); if (est[i] !== (etapa === 'rua' ? RUA : PASSO)) continue; if (etapa === 'miolo' && !obra.miolo[i]) continue; const j = q.i(x + DX[dl], z + DZ[dl]); if (j < 0 || est[j] !== LIVRE) continue; if (etapa === 'rua' && P.tipo[P.at(x, z)] !== C.CALCADA) continue;
      const jeito = K.lote(etapa === 'miolo' ? 'beco' : etapa, x, z, s); const l = medirLote(q, P, est, x, z, lado, jeito); if (!l) continue; const pedido = K.casa(etapa === 'miolo' ? 'beco' : etapa, l, obra); if (!pedido) continue;
      const limitado = limite(dados, pedido.tipo, l); if (!cabeNoTipo(dados, pedido.tipo, limitado)) { pedido.tipo = K.menor(limitado, dados); if (!pedido.tipo) continue; } if (pedido.tipo === 'casa_morro') nivelarComVizinha(obra, limitado, pedido); levantar(limitado, pedido);
      // viela de 1 m entre algumas casas, para chegar aos fundos
      if (etapa === 'beco' && s.chance(0.2)) for (let n = 0; n < limitado.fundos; n++) { const vx = limitado.fx + limitado.tx * limitado.frente + DX[dl] * n, vz = limitado.fz + limitado.tz * limitado.frente + DZ[dl] * n, v = q.i(vx, vz); if (v < 0 || est[v] !== LIVRE || Math.abs(P.T[P.at(vx, vz)] - limitado.base) > 0.7) break; est[v] = VIELA; q.setor.camadas[0].piso[v] = PISO.cimento; }
    }
  } }
  garantirPortas(obra); obra.tetos = lerTetos(obra); ligarLajes(obra); escadasDeFora(obra); K.vestir(obra); return obra;
}
/** O miolo que sobrou entre as fileiras: o bairro abre vielas de 1 m para dentro do vazio, a partir de um caminho que já existe, para as casas de trás. */
function abrirMiolo(o) {
  const { q, P, est, s, K } = o; if (K.semMiolo) return false; const m = (o.miolo = new Uint8Array(AREA)), c0 = q.setor.camadas[0]; let abertas = 0;
  const T = (x, z) => P.T[P.at(x, z)], vazio = (x, z) => { const i = q.i(x, z); return i >= 0 && est[i] === LIVRE && !P.presa[P.at(x, z)]; };
  const inicios = []; for (let i = 0; i < AREA; i++) if ((est[i] === PASSO || est[i] === RUA) && P_ok(o, i) && ((i * 7) & 3) === 0) inicios.push(i);
  for (const i0 of s.embaralhar(inicios)) for (let l = 0; l < 4; l++) {
    const x0 = q.x0 + (i0 % TAM), z0 = q.z0 + ((i0 / TAM) | 0); if (!vazio(x0 + DX[l], z0 + DZ[l]) || Math.abs(c0.altura[i0] - T(x0 + DX[l], z0 + DZ[l])) > 0.5) continue;
    let n = 0, h = c0.altura[i0]; while (n < 22 && vazio(x0 + DX[l] * (n + 1), z0 + DZ[l] * (n + 1)) && Math.abs(T(x0 + DX[l] * (n + 1), z0 + DZ[l] * (n + 1)) - h) <= 0.46) { n++; h = T(x0 + DX[l] * n, z0 + DZ[l] * n); } if (n < 6) continue;
    // só vale a pena se de um dos lados cabe casa em boa parte do comprimento
    const t = (l + 1) % 4, folga = (d) => { let f = 0; for (let a = 1; a <= n; a++) if (vazio(x0 + DX[l] * a + DX[t] * d * 3, z0 + DZ[l] * a + DZ[t] * d * 3) && vazio(x0 + DX[l] * a + DX[t] * d * 5, z0 + DZ[l] * a + DZ[t] * d * 5)) f++; return f; }; const fa = folga(1), fb = folga(-1); if (Math.max(fa, fb) < 5) continue;
    for (let a = 1; a <= n; a++) { const x = x0 + DX[l] * a, z = z0 + DZ[l] * a, j = q.i(x, z); est[j] = PASSO; m[j] = 1; c0.altura[j] = T(x, z); c0.piso[j] = PISO[a % 5 ? 'cimento' : 'terra']; } if (++abertas > 14) return true;
  } return abertas > 0;
}
/** Sementes para andar: todo caminho do plano neste setor. */
export function sementesDoPlano(obra) { const l = [], { q, est } = obra; for (let i = 0; i < AREA; i++) if (est[i] === RUA || (est[i] === PASSO && P_ok(obra, i))) l.push([q.x0 + (i % TAM), q.z0 + ((i / TAM) | 0), 0]); return l; }
const P_ok = (o, i) => { const x = o.q.x0 + (i % TAM), z = o.q.z0 + ((i / TAM) | 0); return caminho(o.P.tipo[o.P.at(x, z)]); };
/** A laje nova procura a altura da laje do vizinho ou do beco de cima: é assim que a rede de lajes nasce no morro de verdade. */
function nivelarComVizinha(o, l, pedido) {
  const { casas, s, P, q } = o; if (!s.chance(0.86 + o.insistir * 0.05)) return; /* bairro de telha não vira rede de laje */ if (o.K?.semRedeDeLaje && pedido.cobertura !== 'laje') return; const alturas = []; for (let n = casas.length - 1; n >= 0; n--) { const c = casas[n]; if (c.x0 > l.x0 + l.w + 2 || c.z0 > l.z0 + l.d + 2 || c.x0 + c.w < l.x0 - 2 || c.z0 + c.d < l.z0 - 2 || c.p.cobertura !== 'laje') continue; alturas.push(c.base + c.pisos * PE_DIREITO); }
  const dl = OPOSTO[l.lado], x = l.fx + DX[dl] * (l.fundos + 1), z = l.fz + DZ[dl] * (l.fundos + 1); if (q.i(x, z) >= 0 && P.dentro(x, z)) alturas.push(P.A[P.at(x, z)]);
  const bons = alturas.map((h) => (h - l.base) / PE_DIREITO).filter((n) => n > 0.6 && n < 4.4 && Math.abs(n - Math.round(n)) < 0.25).map(Math.round); if (bons.length) { pedido.pisos = s.um(bons); pedido.cobertura = 'laje'; }
}
/** Passo 5: toda casa tem porta que dá num caminho; as de dois pisos ganham porta de cima quando o beco de trás está na altura. */
function garantirPortas(o) {
  const { q, casas, s, est } = o; const perto = (x, z, h) => { for (let l = 0; l < 4; l++) { const i = q.i(x + DX[l], z + DZ[l]); if (i >= 0 && (est[i] === PASSO || est[i] === RUA) && Math.abs(q.alt(x + DX[l], z + DZ[l]) - h) <= DEGRAU) return true; } return false; }; void perto;
  let al = alcance(q.setor, o.ctx.dados, sementesDoPlano(o)); let mexeu = false; const novo = versaoDe(o.ctx.dados) >= 2;
  for (const c of casas) {
    let ok = false; for (let z = c.z0; z < c.z0 + c.d && !ok; z++) for (let x = c.x0; x < c.x0 + c.w && !ok; x++) if (q.dentroDeCasa(x, z, 0) && al.em(x, z, 0)) ok = true;
    if (!ok) { mexeu = true; const cand = bordaDaCasa(c).filter(([x, z, l]) => { const i = q.i(x + DX[l], z + DZ[l]); return i >= 0 && al.em(x + DX[l], z + DZ[l], 0) && Math.abs(q.alt(x + DX[l], z + DZ[l]) - c.base) <= 0.6 && q.alt(x, z) === c.base; }); const b = cand.find(([, , l]) => l === c.lado) || cand[0]; if (b) q.abrirPorta(b[0], b[1], 0, b[2], c.p.tipo === 'barraco' ? 'porta_madeira' : 'porta_metal'); else c.isolada = true; }
    if (c.pisos >= 2 && s.chance(0.6)) { const cand = bordaDaCasa(c).filter(([x, z, l]) => l !== c.lado && al.em(x + DX[l], z + DZ[l], 0) && Math.abs(q.alt(x + DX[l], z + DZ[l]) - c.base - PE_DIREITO) <= 0.5 && q.alt(x, z, 1) === c.base + PE_DIREITO && q.dentroDeCasa(x, z, 1)); const lista = novo ? deEntrar(q, cand) : cand; if (lista.length) { const [x, z, l] = s.um(lista); q.abrirPorta(x, z, 1, l); c.portaDeCima = true; } }
  }
  if (mexeu) al = alcance(q.setor, o.ctx.dados, sementesDoPlano(o)); o.al = al;
}
/** Porta de cima entra por corredor, escada, sala ou cozinha; na falta, por quarto. Nunca por cima do vaso. */
function deEntrar(q, cand) { const cam = q.setor.camadas[1], tipo = ([x, z]) => q.setor.comodos[cam.comodo[q.i(x, z)]]?.tipo; const bons = cand.filter((c) => /^(corredor|sala|escada|cozinha|barraco|varanda|laje|hall)$/.test(tipo(c))); return bons.length ? bons : cand.filter((c) => tipo(c) !== 'banheiro'); }
function bordaDaCasa(c) { const l = []; for (let a = 0; a < c.w; a++) l.push([c.x0 + a, c.z0, 0], [c.x0 + a, c.z0 + c.d - 1, 2]); for (let b = 0; b < c.d; b++) l.push([c.x0, c.z0 + b, 3], [c.x0 + c.w - 1, c.z0 + b, 1]); return l; }

// ---- lajes ------------------------------------------------------------------------------------------------------
/** De quem é cada célula de laje: Map k → Int16Array (índice em casas + 1). */
function lerTetos(o) {
  const { q, casas } = o, t = {}; casas.forEach((c, n) => { c.teto = 0; for (let k = 1; k <= K_MAX; k++) { const cam = q.setor.camadas[k]; if (!cam) continue; for (let z = c.z0; z < c.z0 + c.d; z++) for (let x = c.x0; x < c.x0 + c.w; x++) { const i = q.i(x, z); if (!Number.isNaN(cam.altura[i]) && !cam.comodo[i] && cam.piso[i] === PISO.laje) { (t[k] ??= new Int16Array(AREA))[i] = n + 1; c.teto++; c.kTeto = k; } } } }); return t;
}
/** As camadas que têm laje, em lista: [k, donos, alturas]. Estes laços passam por toda célula do setor. */
const listaDeTetos = (o) => Object.keys(o.tetos).map((k) => [+k, o.tetos[k], o.q.setor.camadas[k].altura]);
const donoEm = (lt, i, h) => { for (let a = 0; a < lt.length; a++) { const n = lt[a][1][i]; if (n && Math.abs(lt[a][2][i] - h) <= DEGRAU) return [n - 1, lt[a][0]]; } return null; };
/** Passo 4, fim: encosta laje em laje, laje em beco de cima, e joga tábua por cima dos vãos de até 3 m. Une o máximo de casas com o mínimo de obra. */
function ligarLajes(o) {
  const { q, casas, s, est } = o; let cand = new Map(); const cam = q.setor.camadas, lt = listaDeTetos(o);
  const guarda = (a, b, v, custo) => { const c = a < b ? `${a}|${b}` : `${b}|${a}`; let g = cand.get(c); if (!g) cand.set(c, (g = { a, b, l: [] })); g.l.push({ ...v, custo }); };
  const colher = (vao) => { const alts = Object.values(cam).map((c) => c.altura); for (const [k, donos, alto] of lt) for (let i = 0; i < AREA; i++) {
    const n = donos[i]; if (!n) continue; const x = q.x0 + (i % TAM), z = q.z0 + ((i / TAM) | 0), h = alto[i]; if (q.ocupado(x, z, k) === 2) continue;
    for (let l = 0; l < 4; l++) for (let g = 0; g <= vao; g++) {
      const X = x + DX[l] * (g + 1), Z = z + DZ[l] * (g + 1), j = q.i(X, Z); if (j < 0) break; const d = donoEm(lt, j, h);
      if (d) { if (d[0] !== n - 1 && q.ocupado(X, Z, d[1]) < 2) guarda(n - 1, d[0], { x, z, k: +k, l, g, k2: d[1] }, g); break; }
      if ((est[j] === PASSO || est[j] === RUA || est[j] === LIVRE || est[j] === VIELA) && Math.abs(cam[0].altura[j] - h) <= 0.8) { if (o.al.em(X, Z, 0) && q.ocupado(X, Z, 0) < 2) guarda(n - 1, 'c', { x, z, k: +k, l, g, k2: 0 }, g); break; }
      let livre = true; for (let w = 0; w < alts.length; w++) { const a = alts[w][j]; if (a > h - 1.9 && a < h + 2.4) { livre = false; break; } } if (!livre || !Number.isNaN(alto[j]) || casas[n - 1].semTabua) break;
    }
  } }; colher(3);
  const n0 = casas.length, novo = () => { const l = casas.map((_, n) => n); l.push(n0); return l; }, raizEm = (p, n) => { while (p[n] !== n) n = p[n] = p[p[n]]; return n; }; const teto = novo(), pai = novo(), raiz = (n) => raizEm(pai, n); o.ligacoes = 0; o.tabuas = 0;
  const minimo = (g) => (g.m ??= Math.min(...g.l.map((v) => v.custo))); const todos = s.embaralhar([...cand.values()]).sort((x, y) => minimo(x) - minimo(y)); const deLaje = todos.filter((g) => g.b !== 'c'), deBeco = todos.filter((g) => g.b === 'c');
  const obrar = (g) => {
    const menor = minimo(g), v = s.um(g.l.filter((e) => e.custo === menor)); const X = v.x + DX[v.l] * (v.g + 1), Z = v.z + DZ[v.l] * (v.g + 1), h = cam[v.k].altura[q.i(v.x, v.z)]; abrirBeira(q, v.x, v.z, v.k, v.l); abrirBeira(q, X, Z, v.k2, OPOSTO[v.l]);
    for (let n = 1; n <= v.g; n++) { const a = v.x + DX[v.l] * n, b = v.z + DZ[v.l] * n; q.planta.piso(a, b, v.k, h, 'tabua_ponte'); q.reservar(a, b, v.k); } if (v.g) o.tabuas++; q.reservar(v.x, v.z, v.k); q.reservar(X, Z, v.k2); o.ligacoes++; if (g.b === 'c') casas[g.a].tetoAberto = true;
  };
  // primeiro a rede de cima: laje com laje, sem passar pelo chão; depois as descidas, uma ou duas por quarteirão de lajes
  for (const g of deLaje) { const a = raizEm(teto, g.a), b = raizEm(teto, g.b); if (a === b && !s.chance(minimo(g) ? 0.06 : 0.3)) continue; teto[a] = b; pai[raiz(g.a)] = raiz(g.b); obrar(g); }
  // bairro que ainda ficou picado: pinguela mais comprida, de até 5 m, só entre grupos separados, até haver uma rota de verdade
  const maior = () => { const n = {}; let m = 0; casas.forEach((c, i) => { if (c.teto) m = Math.max(m, (n[raizEm(teto, i)] = (n[raizEm(teto, i)] || 0) + 1)); }); return m; };
  const juntar = (vao, alvo) => { cand = new Map(); colher(vao); for (const g of [...cand.values()].filter((v) => v.b !== 'c').sort((x, y) => minimo(x) - minimo(y))) { const a = raizEm(teto, g.a), b = raizEm(teto, g.b); if (a === b) continue; teto[a] = b; pai[raiz(g.a)] = raiz(g.b); obrar(g); if (maior() >= alvo) break; } }; if (casas.length > 12 && maior() < 9) juntar(5, 9);
  subirDeLajeEmLaje(o, { teto, pai, raizEm, maior }); if (casas.length > 40 && maior() < 7) juntar(7, 8);
  // a conta acima é de papel: aqui vale só o que se anda de verdade (escada, mureta ou caixa d'água pode cortar a laje no meio)
  if (casas.length > 40) for (let volta = 0; volta < 4; volta++) {
    const l = rotasDeLaje(q.setor, o.ctx.dados); if ((l[0]?.casas.size || 0) >= 6) break; const de = new Map(casas.map((c, n) => [c.p.i, n])); teto.forEach((_, n) => { teto[n] = n; });
    for (const g of l) { let a = -1; for (const p of g.casas) { const n = de.get(p); if (n === undefined) continue; if (a >= 0) teto[raizEm(teto, n)] = raizEm(teto, a); a = n; } } juntar(3 + volta * 2, 8 + volta * 2);
  }

  const descidas = {}; for (const g of deBeco) { const r = raizEm(teto, g.a), d = descidas[r] || 0; if (d >= 3 || !s.chance(d ? 0.35 : 0.9)) continue; descidas[r] = d + 1; pai[raiz(g.a)] = raiz(n0); obrar(g); }
  o.grupoDoTeto = (n) => raiz(n); o.grupoDoChao = () => raiz(n0);
}
/** Laje de baixo encostada no sobrado do lado: três degraus de concreto rente à parede ligam uma laje à outra, um andar acima. */
function subirDeLajeEmLaje(o, { teto, pai, raizEm, maior }) {
  const { q, casas, s } = o, lt = listaDeTetos(o); for (const p of q.setor.pontos) if (p.tipo === 'escada' && p.k >= 0) q.reservar(p.x + 3 * DX[p.lado], p.z + 3 * DZ[p.lado], p.k + 1);
  const pares = new Map(); for (const [k, donos, alto] of lt) for (let i = 0; i < AREA; i++) {
    const n = donos[i]; if (!n) continue; const x = q.x0 + (i % TAM), z = q.z0 + ((i / TAM) | 0), h = alto[i];
    for (let l = 0; l < 4; l++) { const j = q.i(x + DX[l], z + DZ[l]); if (j < 0) continue; for (let e = 0; e < lt.length; e++) { const w = lt[e][0], m = lt[e][1][j], sobe = m && m !== n ? lt[e][2][j] - h : 0; if (sobe > DEGRAU && sobe <= PE_DIREITO + 0.05) { const c = n < m ? n * 4096 + m : m * 4096 + n; let g = pares.get(c); if (!g) pares.set(c, (g = { a: n - 1, b: m - 1, l: [] })); g.l.push([x, z, k, l, w, sobe]); } } }
  }
  o.escadasDeLaje = 0; for (const g of s.embaralhar([...pares.values()])) {
    if (raizEm(teto, g.a) === raizEm(teto, g.b) || (maior() > 24 && s.chance(0.5))) continue;
    busca: for (const [x, z, k, l, w, sobe] of s.embaralhar(g.l)) for (const [tx, tz] of l % 2 ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]) {
      if (sobe < 1.9) { // desnível pequeno: o lance entra de frente na laje de cima, sem curva
        const n = Math.ceil(sobe / 0.76) - 1, h = q.alt(x, z, k), cel = [], f = OPOSTO[l]; for (let e = 0; e <= n; e++) cel.push([x + DX[f] * e, z + DZ[f] * e]); if (q.ocupado(x + DX[l], z + DZ[l], w) === 2 || !cel.every(([a, b], e) => q.alt(a, b, k) === h && !q.dentroDeCasa(a, b, k) && !q.ocupado(a, b, k) && (e === n || !q.reservado(a, b, k)) && (!e || !q.planta.qualParede(a, b, k, l))) || degrauPerto(q, cel.slice(0, n), k)) continue;
        for (let e = 0; e < n; e++) { q.planta.piso(cel[e][0], cel[e][1], k, h + (sobe * (n - e)) / (n + 1), 'degrau_cimento'); for (const v of l % 2 ? [0, 2] : [1, 3]) q.planta.parede(cel[e][0], cel[e][1], k, v, 'guarda_corpo'); } for (const [a, b] of cel) q.reservar(a, b, k); abrirBeira(q, x, z, k, l); abrirBeira(q, x + DX[l], z + DZ[l], w, f); q.reservar(x + DX[l], z + DZ[l], w); teto[raizEm(teto, g.a)] = raizEm(teto, g.b); pai[raizEm(pai, g.a)] = raizEm(pai, g.b); o.ligacoes++; o.escadasDeLaje++; break busca;
      }
      const degraus = Math.ceil(sobe / 0.76) - 1, h = q.alt(x, z, k), cel = [], fora = OPOSTO[l]; for (let e = 0; e <= degraus + 1; e++) cel.push([x + tx * e, z + tz * e]); if (q.ocupado(x + DX[l], z + DZ[l], w) === 2) continue; // 0 é o patamar, no nível da laje de cima; o último é o pé
      if (!cel.every(([a, b], e) => q.alt(a, b, k) === h && !q.dentroDeCasa(a, b, k) && !q.ocupado(a, b, k) && (e > degraus || !q.reservado(a, b, k)) && (!e || !q.planta.qualParede(a, b, k, l % 2 ? (tz > 0 ? 0 : 2) : tx > 0 ? 3 : 1)))) continue;
      if (!vagaNoAr(q, x, z, w, h + sobe) || degrauPerto(q, cel.slice(0, degraus + 1), k)) continue;
      for (let e = 1; e <= degraus; e++) { q.planta.piso(cel[e][0], cel[e][1], k, h + (sobe * (degraus + 1 - e)) / (degraus + 1), 'degrau_cimento'); q.planta.parede(cel[e][0], cel[e][1], k, fora, 'guarda_corpo'); } for (const [a, b] of cel) q.reservar(a, b, k); patamarNoAr(q, x, z, w, h + sobe, fora, [-tx, -tz]); abrirBeira(q, x + DX[l], z + DZ[l], w, OPOSTO[l]); q.reservar(x + DX[l], z + DZ[l], w);
      teto[raizEm(teto, g.a)] = raizEm(teto, g.b); pai[raizEm(pai, g.a)] = raizEm(pai, g.b); o.ligacoes++; o.escadasDeLaje++; break busca;
    }
  } void casas;
}
/** Tira a mureta de um lado (dos dois lados da parede). */
function abrirBeira(q, x, z, k, l) { if (q.planta.qualParede(x, z, k, l)) q.planta.parede(x, z, k, l, 'nada'); const X = x + DX[l], Z = z + DZ[l], i = q.i(X, Z), c = q.setor.camadas[k]; if (i >= 0 && c && (c.parede[i] >> (OPOSTO[l] * 4)) & 15) q.planta.parede(X, Z, k, OPOSTO[l], 'nada'); }
/** Há degrau encostado (até na quina) nesta célula que não seja do próprio lance? Dois lances nunca nascem grudados. */
function degrauPerto(q, cel, k) { const c = q.setor.camadas[k]; for (const [x, z] of cel) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const i = q.i(x + a, z + b); if (i >= 0 && c.altura[i] === c.altura[i] && (c.piso[i] === PISO.degrau_cimento || c.piso[i] === PISO.degrau_pintado) && !c.comodo[i]) return true; } return false; }
/** A coluna está livre para um patamar de laje na altura h (nada na camada w, nem laje na altura da cabeça)? */
function vagaNoAr(q, x, z, w, h) { const i = q.i(x, z); if (i < 0) return false; for (const k in q.setor.camadas) { const a = q.setor.camadas[k].altura[i]; if (+k === w ? a === a : a > h - 0.7 && a < h + 2.3) return false; } return true; }
/** Escada por fora, encostada na parede, para laje de um piso que ninguém alcança. Três degraus ao longo da parede, patamar em balanço no nível da laje e corrimão de cano até em cima. */
function escadasDeFora(o) {
  const { q, casas, s, est } = o; o.escadasFora = 0; const c0 = q.setor.camadas[0];
  casas.forEach((c, n) => {
    if (!c.teto || c.kTeto !== 1 || o.grupoDoTeto(n) === o.grupoDoChao() || !s.chance(0.85)) return; const alto = c.base + PE_DIREITO;
    for (const [x, z, l] of s.embaralhar(bordaDaCasa(c))) for (const t of l % 2 ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]) {
      let n = 3, cel, px, pz; const montar = () => { cel = []; for (let e = 0; e <= n; e++) cel.push([x + DX[l] + t[0] * (e - n), z + DZ[l] + t[1] * (e - n)]); px = cel[0][0] - t[0]; pz = cel[0][1] - t[1]; return q.i(px, pz) >= 0 ? q.alt(px, pz) : NaN; }; // 0..n-1 degraus; o último é o patamar, no nível da laje (x, z)
      let pe = montar(); if (alto - pe > 3.14) { n = 4; pe = montar(); } const sobe = (alto - pe) / (n + 1); if (!(sobe > 0.45 && sobe <= 0.785) || !o.al.em(px, pz, 0) || q.ocupado(px, pz) || est[q.i(px, pz)] === CASA || q.planta.qualParede(px, pz, 0, t[0] ? (t[0] > 0 ? 1 : 3) : t[1] > 0 ? 2 : 0)) continue;
      const ok = cel.every(([a, b], e) => { const i = q.i(a, b), d = i >= 0 ? pe + sobe * (e + 1) - c0.altura[i] : -1; return i >= 0 && (est[i] === LIVRE || est[i] === VIELA) && d > 0.2 && d < 4.6 && !q.ocupado(a, b) && !q.reservado(a, b); }); if (!ok) continue; const topo = cel[n], quase = cel[n - 1];
      if (Math.abs(q.alt(x, z, 1) - alto) > 0.01 || q.ocupado(x, z, 1) === 2 || !vagaNoAr(q, topo[0], topo[1], 1, alto) || !vagaNoAr(q, quase[0], quase[1], 1, alto) || degrauPerto(q, cel, 0)) continue;
      for (let e = 0; e < n; e++) { const [a, b] = cel[e]; q.planta.piso(a, b, 0, pe + sobe * (e + 1), 'degrau_cimento'); est[q.i(a, b)] = PASSO; q.reservar(a, b); q.planta.parede(a, b, 0, l, 'guarda_corpo'); if (est[q.i(a - DX[l], b - DZ[l])] !== CASA) q.planta.parede(a, b, 0, OPOSTO[l], 'guarda_corpo'); }
      patamarNoAr(q, topo[0], topo[1], 1, alto, l, t); q.reservar(topo[0], topo[1]); q.reservar(px, pz); abrirBeira(q, x, z, 1, l); q.reservar(x, z, 1); c.tetoAberto = true; o.escadasFora++; return;
    }
  });
}
/** Patamar em balanço: uma célula de laje com corrimão do lado de fora (l) e na ponta (t). */
function patamarNoAr(q, x, z, w, h, l, t) { q.planta.piso(x, z, w, h, 'laje'); q.reservar(x, z, w); q.planta.parede(x, z, w, l, 'guarda_corpo'); q.planta.parede(x, z, w, t[0] ? (t[0] > 0 ? 1 : 3) : t[1] > 0 ? 2 : 0, 'guarda_corpo'); }
export { LIVRE, PASSO, RUA, CASA, MATO, FORA, VIELA };
