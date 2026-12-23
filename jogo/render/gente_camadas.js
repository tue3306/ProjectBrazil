// Ordem de vestir: quem fica por cima de quem, e quanto cada peça precisa abrir para não ser furada pela que está embaixo.
// Cada peça ganha um mapa do seu volume em volta do tronco, do braço e da perna. Vestindo de dentro para fora, a de cima é empurrada
// pela diferença entre os mapas. O resultado vai em p.s = [tronco, membro, saia, coxa], em metros, e o material
// (gente_material.js) empurra o vértice. coxa é a grossura da calça que o pano solto (barra, saia, avental, capa) precisa respeitar quando a perna dobra.
import { AFASTA_PERNA, REPOUSO, O } from './gente_ossos.js';
const TAU = Math.PI * 2, suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Pano largo que cobre braço e cintura: cinto, bolsa e proteção de braço ficam por baixo dele. */
export const LARGAS = new Set(['poncho', 'poncho_cobertor', 'capa_lona', 'capa_boiadeiro']);
const CANO_ALTO = new Set(['luva_borracha', 'luva_alta_tensao']);
const NADA = {}, LONGOS = /^(casaco_general|jaleco|capa_chuva(_sem)?)$/;
/** O que muda a ordem: capa larga, proteção de braço, macacão, saia, bota de cano alto. */
export function contextoDe(pecas) { const de = (r) => pecas.find((p) => p.r === r)?.n || ''; const casaco = de('casaco'); return { larga: LARGAS.has(casaco), braco: !!de('bracos'), casaco, saia: de('pernas') === 'saia' ? 1.7 : de('tronco') === 'vestido' ? 2.5 : 0, cano: /^(coturno_antigo|galocha)$/.test(de('pes')) }; }
/** Lugar de cada peça na ordem de vestir, da pele para fora. */
export function ordemDe(p, c = NADA) {
  const n = p.n, r = p.r, larga = c.larga; if (r === 'item') return 9; if (n.startsWith('barba_cheia')) return 6.3; if (/^(cabelo_|barba_)/.test(n)) return 1; if (/^capuz_/.test(n)) return 6.2;
  switch (r) {
    case 'pernas': return 2; case 'pes': return n === 'coturno_antigo' || n === 'galocha' ? (c.saia ? c.saia - 0.1 : larga || LONGOS.test(c.casaco) ? 4.1 : 5.1) : 1.5; case 'tronco': return 3; case 'pulso': return 2.6; case 'canelas': return c.saia || (/^macacao/.test(c.casaco) || (c.cano && !larga && !LONGOS.test(c.casaco)) ? 5.15 : 4.2);
    case 'casaco': return LARGAS.has(n) ? 6 : 5; case 'bracos': return 5.2; case 'maos': return CANO_ALTO.has(n) ? (c.braco ? 5.15 : 5.3) : 3.5; case 'cintura_roupa': return 5.5;
    case 'pescoco': return 6.5; case 'cintura': return larga ? 5.7 : 7; case 'ombro': return 7.5; case 'costas': return 8;
    case 'cabeca': return /^(cabeca(_\w+)?|olhos|dentes)$/.test(n) ? 0 : 6.6; case 'rosto': return n === 'lenco' ? 6.4 : n === 'mascara_solda' ? 6.8 : 3; case 'olhos': return 3.6; default: return 0;
  }
}
// ---- mapas ----
const NA = 30, NY = 26, Y0 = 0.44, DY = 0.043, NM = 14, NT = 22, DT = 0.042, ZT = NA * NY, ZB = NM * NT, TOTAL = ZT + ZB * 2;
const PANO_SOLTO = /^(tronco|casaco|cintura_roupa|cintura|pescoco)$/;
const cx = REPOUSO[O.coxa_e][0], bx = REPOUSO[O.braco_e][0], bz = REPOUSO[O.braco_e][2], by = REPOUSO[O.braco_e][1], py = REPOUSO[O.coxa_e][1];
const mapas = new Map();
function celula(x, y, z, mem, f) {
  if (mem === 0 || mem >= 4) { const X = mem >= 4 ? x - Math.sign(x) * AFASTA_PERNA : x, j = Math.floor((y - Y0) / DY); if (j >= 0 && j < NY && (mem === 0 || y < 0.95)) { const a = Math.atan2(X, z), r = Math.hypot(X, z), ref = 1 / Math.hypot(Math.sin(a) / 0.165, Math.cos(a) / 0.102); f(((Math.floor((a / TAU + 1) * NA) % NA) + NA) % NA + j * NA, r - ref); } }
  if (mem >= 2 && mem <= 5) { const s = Math.sign(x), perna = mem >= 4, X = (x - s * (perna ? cx : bx)) * s, Z = z - (perna ? 0 : bz), t = (perna ? py : by) - y, j = Math.floor((t + 0.06) / DT); if (j < 0 || j >= NT || (!perna && t < 0.02)) return; const a = Math.atan2(X, Z); f(ZT + (perna ? ZB : 0) + (((Math.floor((a / TAU + 1) * NM) % NM) + NM) % NM) + j * NM, Math.hypot(X, Z)); }
}
/** Por célula, o mais fundo e o mais saliente da peça. */
export function mapaDe(nome, geo) {
  let m = mapas.get(nome); if (m) return m; const dentro = new Float32Array(TOTAL).fill(9), fora = new Float32Array(TOTAL).fill(-9); m = { dentro, fora }; mapas.set(nome, m); if (!geo) return m;
  const P = geo.attributes.position.array, S = geo.attributes.osso.array, C = geo.attributes.pinta.array, I = geo.index.array; let deFora = true; const poe = (i, v) => { if (deFora && v < dentro[i]) dentro[i] = v; if (v > fora[i]) fora[i] = v; };
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2], mem = Math.round(S[a * 4 + 3]), cam = Math.round(C[a * 4 + 2]); if ((mem === 1 || mem >= 6) || (cam !== 1 && cam !== 5 && cam !== 2)) continue;
    // só a face que olha para fora diz se a peça aparece: o avesso da alça e o fundo da mochila podem encostar no corpo
    { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2], ex = mem >= 2 ? Math.sign(P[a * 3]) * (mem >= 4 ? cx : bx) : 0, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, rx = P[a * 3] - ex, rz = P[a * 3 + 2]; deFora = nx * rx + nz * rz + Math.max(0, P[a * 3 + 1] - 1.42) * ny * 2 > 0.35 * Math.hypot(nx, ny, nz) * Math.hypot(rx, rz); }
    const L = Math.max(Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]), Math.hypot(P[a * 3] - P[c * 3], P[a * 3 + 1] - P[c * 3 + 1], P[a * 3 + 2] - P[c * 3 + 2])), q = Math.min(8, Math.max(1, Math.ceil(L / 0.03)));
    for (let u = 0; u <= q; u++) for (let v = 0; v <= q - u; v++) { const wa = u / q, wb = v / q, wc = 1 - wa - wb; celula(P[a * 3] * wa + P[b * 3] * wb + P[c * 3] * wc, P[a * 3 + 1] * wa + P[b * 3 + 1] * wb + P[c * 3 + 1] * wc, P[a * 3 + 2] * wa + P[b * 3 + 2] * wb + P[c * 3 + 2] * wc, mem, poe); }
  } return m;
}
/** Capa com mochila ou bolsa por cima: até onde a alça aperta o pano, e em que altura. */
const APERTO = [0.222, 0.155], aperto = (y) => 0.8 * suave(0.78, 1.0, y) * (1 - suave(1.4, 1.47, y));
const lista = [[], [], []];
const fatia = (l, k) => { if (!l.length) return 0; l.sort((a, b) => a - b); return l[Math.min(l.length - 1, Math.floor(l.length * k))]; };
const TETO = [0.055, 0.036, 0.07], NADA_A_ABRIR = [0, 0, 0], TETO_CORRENTE = [0.012, 0, 0.012], TETO_PESCOCO = [0.03, 0, 0], TETO_FORA = [0.085, 0.032, 0.085], VAO = 0.0035;
/** Quanto a peça de baixo cede quando há casaco por cima: tronco, manga ou perna da calça, saia. */
const CEDE = { tronco: [-0.012, -0.006, -0.008], pernas: [-0.006, 0, 0] };
/** Quanto a roupa engrossa a coxa além da pele. */
function coxa(C, B) { const l = lista[1]; if (B) return Math.max(coxa(B), Math.min(0.03, coxa(C))); l.length = 0; for (let j = 2; j < 10; j++) for (let i = 0; i < NM; i++) { const v = C[ZT + ZB + i + j * NM]; if (v > -8) l.push(v - (0.089 - 0.033 * Math.min(1, (j * DT - 0.04) / 0.42))); } const f = fatia(l, 0.94); /* (ROUPA) a boca larga da bermuda no joelho também conta: sem isto ela furava o avental */ l.length = 0; for (let j = 7; j < 11; j++) for (let i = 0; i < NM; i++) { const v = C[ZT + ZB + i + j * NM]; if (v > -8) l.push(v - (0.089 - 0.033 * Math.min(1, (j * DT - 0.04) / 0.42))); } return Math.max(0, Math.min(0.06, Math.max(f, l.length ? fatia(l, 0.9) : 0))); }
/** Resolve as camadas de um corpo. geo(nome) devolve a geometria do nível de jogo. */
export function assentar(pecas, geo) {
  const cx_ = contextoDe(pecas), larga = cx_.larga, casaco = pecas.find((p) => p.r === 'casaco'), colete = casaco && /^colete/.test(casaco.n), preso = larga && pecas.some((p) => p.r === 'costas' || p.r === 'ombro'); pecas.fundo = 0.105; pecas.lado = 0.14; const L = pecas.filter((p) => { p.s = null; return !/^(corpo|cabeca|rosto|olhos|pulso|dedo|item)$/.test(p.r) && (p.r !== 'pes' || cx_.cano); }); if (L.length < 2) return pecas;
  for (const p of L) p.o = ordemDe(p, cx_); L.sort((a, b) => a.o - b.o); const C = new Float32Array(TOTAL).fill(-9), D = new Float32Array(TOTAL).fill(-9); // D: sem joelheira nem bota, que só engrossam um pedaço da perna
  for (const p of L) {
    const m = mapaDe(p.n, geo(p.n)), s = [0, 0, 0, 0]; for (const l of lista) l.length = 0;
    for (let i = 0; i < TOTAL; i++) if (C[i] > -8 && m.dentro[i] < 8) lista[i >= ZT ? 1 : Math.floor(i / NA) * DY + Y0 < 0.91 ? 2 : 0].push(C[i] - m.dentro[i] + VAO);
    const teto = p.r === 'pes' ? NADA_A_ABRIR : p.n === 'corrente' ? TETO_CORRENTE : p.r === 'pescoco' ? TETO_PESCOCO : /^(costas|ombro|cintura|cintura_roupa)$/.test(p.r) ? TETO_FORA : TETO; for (let k = 0; k < 3; k++) s[k] = Math.min(teto[k], Math.max(0, fatia(lista[k], p.r === 'canelas' ? 0.97 : k === 2 ? 0.94 : 0.86))); const c = casaco && p.o < casaco.o ? CEDE[p.r] : null; if (c) { const saia = p.n === 'saia' || p.n === 'vestido'; for (let k = 0; k < 3; k++) if (s[k] < 0.002 && !(k === 1 && colete)) s[k] = k === 2 && saia && !colete ? (larga ? -0.045 : -0.03) : c[k]; } if (p.r === 'costas' || p.r === 'ombro' || p.r === 'cintura') s[2] = s[0]; if (PANO_SOLTO.test(p.r) || /^saia/.test(p.n)) s[3] = coxa(C, D) + 0.003 + p.o * 0.0012 + (LARGAS.has(p.n) ? 0.008 : 0); if (p.baixa) s[1] = p.baixa; if (p.n === 'por_baixo') s[0] = Math.min(s[0], larga ? 0 : 0.005); /* (ROUPA) o cinto não pode levantar a gola e o ombro da camisa de baixo: ela furava a capa e o poncho */ if (Math.abs(s[0]) + Math.abs(s[1]) + Math.abs(s[2]) + s[3] > 0.001) p.s = s;
    for (let i = 0; i < TOTAL; i++) if (m.fora[i] > -8) { let v = m.fora[i] + s[i >= ZT ? 1 : Math.floor(i / NA) * DY + Y0 < 0.91 ? 2 : 0]; if (preso && i < ZT && p === casaco) { const j = Math.floor(i / NA), a = ((i % NA) + 0.5) / NA * TAU, e = 1 / Math.hypot(Math.sin(a) / APERTO[0], Math.cos(a) / APERTO[1]) - 1 / Math.hypot(Math.sin(a) / 0.165, Math.cos(a) / 0.102); if (v > e) v += (e - v) * aperto(Y0 + (j + 0.5) * DY); } const perna = p.r === 'canelas' || p.r === 'pes'; if (perna && i < ZT) continue; if (v > C[i]) C[i] = v; if (!perna && v > D[i]) D[i] = v; }
  }
  // até onde vai o que se veste nas costas e no lado direito do quadril: é ali que a arma pendurada encosta
  for (let j = 0; j * NA < ZT; j++) { const y = Y0 + (j + 0.5) * DY; for (let i = 0; i < NA; i++) { const v = C[i + j * NA]; if (v < -8) continue; const a = ((i + 0.5) / NA) * TAU, sa = Math.sin(a), co = Math.cos(a), r = v + 1 / Math.hypot(sa / 0.165, co / 0.102); if (co < -0.75 && y > 1.0 && y < 1.4) pecas.fundo = Math.max(pecas.fundo, -r * co); else if (sa < -0.85 && y > 0.86 && y < 1.0) pecas.lado = Math.max(pecas.lado, Math.min(0.3, -r * sa)); } }
  // roupa grossa afasta o braço: quanto a lateral da cintura passa do corpo
  { const l = lista[0]; l.length = 0; if (!larga) for (let j = 11; j < 19; j++) for (let i = 0; i < NA; i++) if (Math.abs(Math.sin((i + 0.5) / NA * TAU)) > 0.8 && C[i + j * NA] > -8) l.push(C[i + j * NA]); pecas.volume = Math.max(0, Math.min(0.09, fatia(l, 0.8) - 0.02)); }
  return pecas;
}
/** A mesma conta de foraDe() do material: ponto P, ponta a e b do membro, raios, e o lado o por onde o pano sai. */
export function foraDoMembro(P, a, b, ra, rb, o, k = 1) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q2 = u[0] ** 2 + u[1] ** 2 + u[2] ** 2 || 1e-6, h = Math.min(1, Math.max(0, ((P[0] - a[0]) * u[0] + (P[1] - a[1]) * u[1] + (P[2] - a[2]) * u[2]) / q2)); const d = [P[0] - a[0] - u[0] * h, P[1] - a[1] - u[1] * h, P[2] - a[2] - u[2] * h], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, r = ra + (rb - ra) * h; if (L2 >= r * r) return;
  const L = Math.sqrt(q2); let v = o; if (h > 0.001 && h < 0.999) { const e = (o[0] * u[0] + o[1] * u[1] + o[2] * u[2]) / q2; v = [o[0] - u[0] * e, o[1] - u[1] * e, o[2] - u[2] * e]; } let m = Math.hypot(...v); if (m > 0.2 && L) v = [v[0] / m, v[1] / m, v[2] / m]; else { m = Math.sqrt(L2) || 1e-4; v = [d[0] / m, d[1] / m, d[2] / m]; } const q = d[0] * v[0] + d[1] * v[1] + d[2] * v[2], s = Math.min(-q + Math.sqrt(Math.max(0, q * q + r * r - L2)), 0.16) * k; P[0] += v[0] * s; P[1] += v[1] * s; P[2] += v[2] * s;
}
/** A mesma conta do material, para quem mede fora da placa de vídeo. */
export function empurra(p, s, x, y, z, mem, t) {
  if (p.p?.[3] > 4.5 && p.p[3] < 5.5 && mem === 0 && p.r === 'casaco') { const q = Math.hypot(x / APERTO[0], z / APERTO[1]); if (q > 1) { const a = 1 + (1 / q - 1) * aperto(y); x *= a; z *= a; } }
  if (!s) return [x, y, z]; if (p.p?.[3] > 7.5 && mem === 0) y -= s[1] * suave(-0.085, -0.125, z); let dx, dy = 0, dz, k;
  if (mem === 0) { const a = suave(1.4, 1.47, y) * (1 - suave(0.16, 0.24, Math.abs(z))), c = 1 - 0.75 * a; dx = x * c; dy = a * 0.16; dz = (z + 0.01) * c; k = s[2] + (s[0] - s[2]) * suave(0.86, 0.97, y); if (k < 0) k *= 1 - suave(1.36, 1.44, y); }
  else if (mem === 2 || mem === 3) { dx = x - Math.sign(x) * bx; dy = Math.max(0, y - by); dz = z - bz; k = s[1] * (1 - suave(0.5, 0.56, t)); }
  else if (mem === 4 || mem === 5) { dx = x - Math.sign(x) * cx; dz = z; k = s[1]; } else return [x, y, z];
  const h = Math.hypot(dx, dy, dz) || 1; return [x + (dx / h) * k, y + (dy / h) * k, z + (dz / h) * k];
}
