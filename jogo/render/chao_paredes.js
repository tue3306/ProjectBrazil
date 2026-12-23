// Ergue as paredes de um bloco: espessura, acabamento por fora e por dentro, vãos com verga e peitoril, cobogó vazado, muro, grade, cerca...
import { PAREDE_CORTA, mescla, lin } from './caneta.js';
import { PAREDES, PAREDE as T, PE_DIREITO, divisaSerra, divisaLitoral } from '../world/tabelas.js';
import { ACAB_VISUAL, PISO_VISUAL, DESGASTE, COR, dentroDe } from './chao_cores.js';
import { LADO_I, DX, DZ, OPOSTO, acaso, onda, S, IDADE } from './chao_bloco.js';
import { chapaDeHangar } from './aeroporto_tinta.js';
import { retas } from './rodovia_reta.js';
const E = 0.07;                       // meia espessura
export const PEITORIL = 1, VERGA_JANELA = 2.4, VERGA_PORTA = 2.2;
const ALTAS = new Set([T.parede, T.janela, T.porta, T.vao, T.cobogo, T.tabuas, T.zinco, T.vidro, T.quebrada]);
const LISAS = new Set([T.parede, T.janela, T.porta, T.vao, T.quebrada]);

/** Posição de um ponto da parede: u ao longo, y, d para fora (negativo = para dentro da célula). */
function P(l, x, z, u, y, d) { return l === 0 ? [x + u, y, z - d] : l === 2 ? [x + u, y, z + 1 + d] : l === 1 ? [x + 1 + d, y, z + u] : [x - d, y, z + u]; }
/** Caixa encostada na parede, em coordenadas da parede. */
function caixa(pen, l, x, z, u0, u1, y0, y1, d0, d1, faces = 'cnlso', f = 1, pe = 1) { const a = P(l, x, z, u0, y0, d0), b = P(l, x, z, u1, y1, d1); pen.caixa(Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2]), faces, f, pe); }

/** O que há nas pontas do trecho: parede seguindo, parede cruzando por dentro e por fora. */
function pontas(bl, k, x, z, l) {
  const r = []; for (const e of [0, 1]) {
    if (l === 0 || l === 2) { const zl = z + (l === 2 ? 1 : 0), zo = l === 2 ? z + 1 : z - 1, vx = x + e; r.push({ segue: bl.trechoH(k, e ? x + 1 : x - 1, zl), dentro: bl.trechoV(k, vx, z), fora: bl.trechoV(k, vx, zo) }); }
    else { const xl = x + (l === 1 ? 1 : 0), xo = l === 1 ? x + 1 : x - 1, vz = z + e; r.push({ segue: bl.trechoV(k, xl, e ? z + 1 : z - 1), dentro: bl.trechoH(k, x, vz), fora: bl.trechoH(k, xo, vz) }); }
  } return r;
}
const alta = (t) => t && PAREDES[t].alt >= 1.2 && t !== T.grade && t !== T.cerca;

/** Uma face lisa com faixas de altura e furos. sent: 1 por fora, -1 por dentro. */
function face(pen, l, x, z, y0, d, sent, u0, u1, furos, faixas, c0, c1) {
  const n = [DX[l] * sent, 0, DZ[l] * sent];
  const ret = (a, b, p, q, janela = false) => { if (b - a < 0.004 || q - p < 0.004) return; for (const fx of faixas) { const h0 = Math.max(p, fx.y0), h1 = Math.min(q, fx.y1); if (h1 - h0 < 0.004) continue; pen.usar(fx.sup, fx.cor, fx.rug ?? 0.92, fx.metal || 0, 0, fx.fora ?? 0); if (fx.man) pen.mancha(...fx.man); else pen.semMancha(); const s = (y) => fx.f0 + (fx.f1 - fx.f0) * ((y - fx.y0) / (fx.y1 - fx.y0)); const lado = (u) => 1 - (c0 * Math.max(0, 1 - u * 1.6) + c1 * Math.max(0, 1 - (1 - u) * 1.6)); const g0 = s(h0), g1 = s(h1), la = lado(a), lb = lado(b), dd = d + (fx.d || 0) * sent; if (!fx.man) { pen.face(P(l, x, z, a, y0 + h0, dd), P(l, x, z, b, y0 + h0, dd), P(l, x, z, b, y0 + h1, dd), P(l, x, z, a, y0 + h1, dd), n, g0 * la, g0 * lb, g1 * lb, g1 * la); continue; }
    // com mancha, cada ponto leva a própria umidade (quina e pé de janela molham mais) e a altura acima do piso, que o material usa no mofo e no risco de parede
    const p1 = (u, h, f) => { const quina = Math.max(c0 ? 1 - u : 0, c1 ? u : 0, 0); pen.m0 = Math.min(255, fx.man[0] * 255 * (0.72 + 0.55 * quina * quina + (janela && h > 0.5 ? 0.7 : 0))); pen.a2 = Math.max(9, Math.min(255, 10 + h * 78)); return pen.v(...P(l, x, z, u, y0 + h, dd), n[0], n[1], n[2], f); }; const i0 = p1(a, h0, g0 * la); p1(b, h0, g0 * lb); p1(b, h1, g1 * lb); p1(a, h1, g1 * la); pen.ligar(i0, i0 + 1, i0 + 2, i0 + 3, n[0], n[1], n[2]); } };
  const alto = faixas.at(-1).y1; if (!furos.length) return ret(u0, u1, faixas[0].y0, alto); let u = u0; for (const f of furos) { ret(u, f.u0, faixas[0].y0, alto); ret(f.u0, f.u1, faixas[0].y0, f.y0, f.y0 > 0.5); ret(f.u0, f.u1, f.y1, alto); u = f.u1; } ret(u, u1, faixas[0].y0, alto);
}
function faixasDeDentro(bl, sala, X, Z) {
  const p = bl.predio(sala), e = DESGASTE[p?.estado] || DESGASTE.abandonada; const s = acaso(sala.x0 * 3 + sala.k, sala.z0 * 5 + (p?.i || 0), 61), d = dentroDe(sala.tipo, s); const mofoVivo = bl.sim.ambiente?.comodo?.(sala)?.mofo || 0; const g = onda(X / 5, Z / 5, 62); const luxo = p?.renda >= 3 ? 0.5 : 1;
  const mofo = Math.min(1, e[0] * (0.5 + g) * luxo + mofoVivo * 0.6 + (p?.subsolos && sala.k < 0 ? 0.35 : 0)), quei = e[1] * (0.7 + g * 0.5), desc = d.sup === 'reboco' ? e[2] * (0.25 + g * 0.9) * luxo : 0, pich = e[3] > 0.3 ? e[3] * 0.3 : 0; const man = [mofo, quei, desc, pich], az = [mofo * 0.55, quei, 0, pich]; const r = [];
  const tinta = (y0, y1, f0, f1, cor = d.cor, rug = 0.9) => r.push({ y0, y1, sup: d.sup, cor, rug, f0, f1, man });
  if (d.azulejo) { const a = Math.min(d.azulejo, 2.86); r.push({ y0: 0, y1: 0.4, sup: 'azulejo', cor: d.tom, rug: 0.25, f0: 0.62, f1: 0.95, man: az }, { y0: 0.4, y1: a, sup: 'azulejo', cor: d.tom, rug: 0.25, f0: 0.95, f1: 1, man: az }); if (a < 2.8) { r.push({ y0: a, y1: a + 0.035, sup: 'liso', cor: mescla(d.tom, [0.03, 0.05, 0.06], 0.6), rug: 0.4, f0: 1, f1: 1 }); tinta(a + 0.035, 2.5, 1, 1); tinta(2.5, 3, 1, 0.8); } }
  else { if (!d.cru) r.push({ y0: 0, y1: 0.085, sup: 'madeira', cor: COR.rodape, rug: 0.7, f0: 0.6, f1: 0.9, d: 0.012 }); const b = d.cru ? 0 : 0.085; if (d.meia) { tinta(b, 0.5, 0.66, 0.95, d.meia, 0.42); tinta(0.5, 1.3, 0.95, 1, d.meia, 0.42); r.push({ y0: 1.3, y1: 1.33, sup: 'liso', cor: mescla(d.meia, [0.02, 0.02, 0.02], 0.5), rug: 0.6, f0: 1, f1: 1 }); tinta(1.33, 2.5, 1, 1); } else { tinta(b, 0.5, 0.64, 0.96); tinta(0.5, 2.5, 0.96, 1); } tinta(2.5, 3, 1, 0.8); }
  return r;
}
function faixasDeFora(bl, k, i, j, a, p, alt, X, Z, solo) {
  const e = DESGASTE[p?.estado] || [0.24, 0, 0.36, 0.25]; const g = onda(X / 6 + 40, Z / 6, 63), umido = X > divisaLitoral(Z) ? 0.2 : X > divisaSerra(Z) ? 0.12 : 0; const t = 0.9 + (acaso(p?.i || 0, X >> 5, 64) - 0.5) * 0.16; const cor = a.cor.map((v) => v * t); const mofo = Math.min(1, (a.mofo || 0) + e[0] * (0.6 + g * 0.8) + umido), quei = Math.min(1, (a.queima || 0) + e[1] * (0.7 + g * 0.5)), desc = a.pintura ? Math.min(1, e[2] * (0.4 + g * 1.1)) : 0, pich = k === 0 && alt > 1.5 ? e[3] : 0; const man = [mofo, quei, desc, pich];
  const barro = solo ? mescla(cor, solo, 0.62) : mescla(cor, [0.05, 0.045, 0.035], 0.4); const f = (y0, y1, c, f0, f1) => ({ y0, y1, sup: a.sup, cor: c, rug: a.rug, metal: a.metal, f0, f1, man, fora: 1 }); if (k > 0) return [f(0, 0.4, cor, 0.78, 0.98), f(0.4, alt - 0.3, cor, 0.98, 1), f(alt - 0.3, alt, cor, 1, 0.72)];
  return alt < 1.5 ? [f(0, 0.3, barro, 0.6, 0.9), f(0.3, alt, cor, 0.95, 1)] : [f(-0.12, 0.2, barro, 0.55, 0.78), f(0.2, 0.62, mescla(cor, barro, 0.45), 0.85, 0.96), f(0.62, alt - 0.3, cor, 0.98, 1), f(alt - 0.3, alt, cor, 1, alt >= 3 ? 0.76 : 0.95)];
}
/** Chão natural do lado de fora: suja o pé da parede com a cor dele. */
function soloDe(bl, h, j) { const kj = bl.ligada(h, j); if (kj === null) return null; const c = bl.cam[kj]; if (c.sala[j]) return null; const v = PISO_VISUAL[c.p[j]]; return v.natural ? v.cor : null; }

export function paredes(bl, pen, vidro, k, x, z) {
  const i = bl.i(x, z), c = bl.cam[k], w = c.w[i]; if (!w) return; const chao = c.h[i], vazio = Number.isNaN(chao); if (vazio && !k) return; const deg = !vazio && c.sala[i] && PISO_VISUAL[c.p[i]].degrau; const X = bl.x0 + x, Z = bl.z0 + z;
  for (let l = 0; l < 4; l++) {
    const t = (w >> (l * 4)) & 15; if (!t || (k && (t === T.mureta || t === T.parede) && retas(bl)?.tem(k, x, z, l)) || (t === T.mureta && k === 1 && bl.tombo?.(i))) continue; let h = chao; if (vazio || (deg && ALTAS.has(t))) { const p = bl.predio(c.sala[i]) || predioPerto(bl, i); if (p?.base === undefined || (vazio && !ALTAS.has(t))) { if (vazio) continue; } else h = p.base + k * PE_DIREITO; } const j = i + LADO_I[l], kn = bl.ligada(h, j); const t2 = kn === null ? 0 : bl.parede(kn, j, OPOSTO[l]); const sala = c.sala[i], vizinha = kn === null ? null : bl.cam[kn].sala[j]; const p = bl.predio(sala) || bl.predio(vizinha) || predioPerto(bl, i); const a = ACAB_VISUAL[acabDe(c, i, l)]; const m = ctx(bl, k, i, j, x, z, X, Z, l, h, t, t2, sala, vizinha, p, a, kn);
    pen.tipo = 1 | PAREDE_CORTA; vidro.tipo = 1 | PAREDE_CORTA; const mx = l === 1 ? x + 1 : l === 3 ? x : x + 0.5, mz = l === 0 ? z : l === 2 ? z + 1 : z + 0.5; pen.seg(mx, mz); vidro.seg(mx, mz);
    const caido = t === T.quebrada && k === 0 && !sala && !vizinha; const ini = pen.n; if (caido) muroCaido(pen, m); else if (LISAS.has(t)) lisa(pen, m); else (OUTRAS[t] || lisa)(pen, m, vidro); pen.semMancha();
    if ((SEGUE_O_CHAO.has(t) || caido || (t === T.tabuas && !vizinha)) && !sala) deitar(bl, pen, k, i, l, x, z, h, ini, t);
  }
}
/** Muro, mureta, cerca, grade e corrimão acompanham a ladeira ou o lance de escada: as duas pontas do trecho sobem com o chão, e o vizinho começa onde este acaba. */
const SEGUE_O_CHAO = new Set([T.mureta, T.muro, T.cerca, T.grade, T.guarda_corpo]);
/** Acabamento deste lado da célula: o muro pode seguir o material do trecho em que está, e não o do resto da célula. */
const acabDe = (c, i, l) => c.muro?.get(i * 4 + l) ?? c.a[i];
/** Muro que continua este na ponta e: { t, a }, venha guardado na célula de cá ou na de lá; null quando ali o trecho acaba ou muda de material. */
function continua(m, e) {
  const { bl, k, i, l } = m, c = bl.cam[k], n = i + (l % 2 ? LADO_I[e ? 2 : 0] : LADO_I[e ? 1 : 3]), o = n + LADO_I[l], t = (c.w[n] >> (l * 4)) & 15; if (t) return { t, a: acabDe(c, n, l), i: n }; const q = m.kn === null ? c : bl.cam[m.kn], r = (q.w[o] >> (OPOSTO[l] * 4)) & 15; return r ? { t: r, a: acabDe(q, o, OPOSTO[l]), i: o } : null;
}
function deitar(bl, pen, k, i, l, x, z, h, ini, t) {
  const [a, b] = bl.pontasDoLado(k, i, l), d0 = a - h, d1 = b - h; if (Math.abs(d0) < 0.004 && Math.abs(d1) < 0.004) return; const p = pen.pos, e = l % 2 ? 2 : 0, o = l % 2 ? z : x;
  // muro alto ao lado de escada curta: em cima ele segue reto na altura do lote e só sobe o bastante para dar um metro acima do degrau
  if ((t === T.muro || t === T.grade) && PISO_VISUAL[bl.cam[k].p[i]].degrau) { const pe = bl.lance(k, i)?.pe ?? h, H = t === T.muro ? 2.3 : 2.1; for (let n = ini * 3, f = pen.n * 3; n < f; n += 3) { const y = p[n + 1] - h, g = a + (b - a) * Math.max(0, Math.min(1, p[n + e] - o)); const cima = Math.max(g + 1, Math.min(g, pe) + H); p[n + 1] = y <= 0 ? g + y : y >= H ? cima + y - H : g + ((cima - g) * y) / H; } return; }
  for (let n = ini * 3, f = pen.n * 3; n < f; n += 3) p[n + 1] += d0 + (d1 - d0) * Math.max(-0.1, Math.min(1.1, p[n + e] - o));
}
function predioPerto(bl, i) { for (const k of bl.ks) { const s = bl.cam[k].sala[i]; if (s) return bl.predio(s); } return null; }
const ctx = (bl, k, i, j, x, z, X, Z, l, h, t, t2, sala, vizinha, p, a, kn) => ({ bl, k, i, j, x, z, X, Z, l, h, t, t2, sala, vizinha, p, a, kn, furo: k === 0 ? bl.cam[0].furo?.get(i * 4 + l) || 0 : 0, pts: pontas(bl, k, x, z, l), lig: (u, y, d) => P(l, x, z, u, h + y, d) });
const objeto = (m) => { for (const o of m.bl.m.objetosEm(m.X, m.Z, m.k)) if (o.lado === m.l) return o; if (m.kn !== null) for (const o of m.bl.m.objetosEm(m.X + DX[m.l], m.Z + DZ[m.l], m.kn)) if (o.lado === OPOSTO[m.l]) return o; return null; };
/** Vão para a janela, conforme o modelo: [peitoril, verga]. */
export const vaoDaJanela = (tipo) => (tipo === 'basculante' ? [1.72, 2.34] : [PEITORIL, VERGA_JANELA]);

function lisa(pen, m) {
  const { bl, l, x, z, h, t, t2, sala, vizinha, k, i, j, X, Z, a, p, pts } = m; const furos = []; let o = null; const q = Math.min(l === 0 || l === 2 ? 0 : 1, 1);
  if (t === T.porta) { o = objeto(m); const alto = o?.tipo === 'porta_enrolar' ? 2.6 : VERGA_PORTA; furos.push({ u0: o?.tipo === 'porta_enrolar' ? 0 : 0.05, u1: o?.tipo === 'porta_enrolar' ? 1 : 0.95, y0: -0.2, y1: alto }); }
  else if (t === T.janela) { o = objeto(m); const [b, c] = vaoDaJanela(o?.tipo); furos.push({ u0: 0.05, u1: 0.95, y0: b, y1: c }); }
  else if (t === T.vao) furos.push({ u0: pts[0].segue === T.vao ? 0 : 0.06, u1: pts[1].segue === T.vao ? 1 : 0.94, y0: -0.2, y1: 2.35 });
  const cheio = PE_DIREITO; const e0 = pts[0].segue ? 0 : (pts[0].dentro || pts[0].fora) ? E : 0, e1 = pts[1].segue ? 0 : (pts[1].dentro || pts[1].fora) ? E : 0;
  // por dentro
  const fd = sala ? faixasDeDentro(bl, sala, X, Z) : faixasDeFora(bl, k, i, j, a, p, cheio, X, Z, soloDe(bl, h, i)); const cd0 = alta(pts[0].dentro) ? 0.22 : 0, cd1 = alta(pts[1].dentro) ? 0.22 : 0;
  const ff = t2 ? null : vizinha ? faixasDeDentro(bl, vizinha, X + DX[l], Z + DZ[l]) : faixasDeFora(bl, k, i, j, a, p, cheio, X, Z, soloDe(bl, h, j)); const cf0 = alta(pts[0].fora) ? 0.22 : 0, cf1 = alta(pts[1].fora) ? 0.22 : 0;
  if (t === T.quebrada) return quebrada(pen, m, fd, ff);
  const d0 = t2 ? -E : -E, d1 = t2 ? 0 : E; face(pen, l, x, z, h, d0, -1, pts[0].dentro ? 0 : -e0, pts[1].dentro ? 1 : 1 + e1, furos, fd, cd0, cd1); if (ff) face(pen, l, x, z, h, d1, 1, pts[0].fora ? 0 : -e0, pts[1].fora ? 1 : 1 + e1, furos, ff, cf0, cf1);
  // miolo do vão
  const nu = a.nu ? a : { sup: 'reboco', cor: a.cor, rug: 0.95 }; for (const f of furos) {
    pen.semMancha(); pen.usar(nu.sup, nu.cor.map((v) => v * 0.8), 0.95); const n0 = P(l, 0, 0, 1, 0, 0), b0 = Math.max(0, f.y0); const ao = l === 0 || l === 2; if (f.u0 > 0) pen.face(P(l, x, z, f.u0, h + b0, d0), P(l, x, z, f.u0, h + b0, d1), P(l, x, z, f.u0, h + f.y1, d1), P(l, x, z, f.u0, h + f.y1, d0), ao ? [1, 0, 0] : [0, 0, 1], 0.75, 0.75, 0.95, 0.95); if (f.u1 < 1) pen.face(P(l, x, z, f.u1, h + b0, d0), P(l, x, z, f.u1, h + b0, d1), P(l, x, z, f.u1, h + f.y1, d1), P(l, x, z, f.u1, h + f.y1, d0), ao ? [-1, 0, 0] : [0, 0, -1], 0.75, 0.75, 0.95, 0.95); void n0;
    if (t === T.janela && ff && !vizinha && p?.tipo === 'bloco_superquadra' && f.y0 < 1.5) { pen.mancha(0.2, p.estado === 'queimada' ? 0.6 : 0, 0.12, 0); pen.usar('reboco', corDoBloco(p), 0.85, 0, 0, 1); caixa(pen, l, x, z, 0, 1, h + 0.12, h + f.y0 - 0.05, d1, d1 + 0.03, 'cnlso', 1, 0.86); pen.semMancha(); }
    if (t === T.janela) { pen.usar('concreto', COR.granito, 0.6, 0, 0, 1); caixa(pen, l, x, z, 0.02, 0.98, h + f.y0 - 0.045, h + f.y0 + 0.012, d0 - 0.012, d1 + (ff ? 0.055 : 0), 'cnlso', 1, 0.7); if (ff && !vizinha && f.y0 < 1.5) { pen.usar('reboco', lin('#b9b3a2'), 0.9, 0, 0, 1); for (const [u0, u1, y0, y1] of [[0, 0.06, f.y0, f.y1], [0.94, 1, f.y0, f.y1], [0, 1, f.y1, f.y1 + 0.08]]) caixa(pen, l, x, z, u0, u1, h + y0, h + y1, d1 - 0.01, d1 + 0.02, 'cnlso', 0.95, 0.85); } }
    else if (!t2) { pen.usar('concreto', COR.granito, 0.5); caixa(pen, l, x, z, f.u0, f.u1, h - 0.02, h + 0.016, d0, d1 + 0.02, 'cnlso'); if (a.nu && ff && !vizinha && t === T.porta) { pen.usar('concreto', COR.concreto, 0.95); caixa(pen, l, x, z, 0, 1, h + f.y1, h + f.y1 + 0.17, d1 - 0.01, d1 + 0.012, 'cnlso', 0.95, 0.85); } }
  }
  // pilar de concreto na quina, como na autoconstrução
  if (ff && !vizinha && a.nu) for (const e of [0, 1]) { const q2 = pts[e]; if (q2.segue || !q2.dentro || q2.fora) continue; const mu = 0.012; pen.usar('concreto', COR.concreto, 0.95, 0, 0, 1); pen.mancha(0.15, p?.estado === 'queimada' ? 0.7 : 0, 0, 0); const u0 = e ? 0.86 : -E - mu, u1 = e ? 1 + E + mu : 0.14; const n = [DX[l], 0, DZ[l]]; pen.face(P(l, x, z, u0, h - 0.1, E + mu), P(l, x, z, u1, h - 0.1, E + mu), P(l, x, z, u1, h + 3, E + mu), P(l, x, z, u0, h + 3, E + mu), n, 0.62, 0.62, 0.95, 0.95); pen.semMancha(); }
  topo(pen, m, cheio, d0, d1, e0, e1); for (const e of [0, 1]) if (!pts[e].segue && !pts[e].dentro && !pts[e].fora) ponta(pen, m, e, 0, cheio, d0, d1, nu); void q;
}
/** Tampa de cima, quando não há piso no andar de cima. */
function topo(pen, m, alt, d0, d1, e0 = 0, e1 = 0, sup = 'concreto', cor = COR.concreto) {
  const { bl, k, i, j, l, x, z, h } = m; if (alt >= 2.9) { const y = h + alt; const tem = (q) => { for (const r of bl.ks) if (r !== k && Math.abs(bl.cam[r].h[q] - y) < 0.3) return true; return false; }; if (tem(i) && tem(j)) return; } const y = h + alt; pen.semMancha(); pen.usar(sup, cor, 0.95, 0, 0, 1); pen.face(P(l, x, z, -e0, y, d0), P(l, x, z, 1 + e1, y, d0), P(l, x, z, 1 + e1, y, d1), P(l, x, z, -e0, y, d1), [0, 1, 0]);
}
function ponta(pen, m, e, y0, y1, d0, d1, a) { const { l, x, z, h } = m; const u = e, s = e ? 1 : -1; pen.usar(a.sup, a.cor, 0.95, 0, 0, 1); pen.face(P(l, x, z, u, h + y0, d0), P(l, x, z, u, h + y0, d1), P(l, x, z, u, h + y1, d1), P(l, x, z, u, h + y1, d0), l === 0 || l === 2 ? [s, 0, 0] : [0, 0, s], 0.65, 0.65, 0.95, 0.95); }
/** Rombo na parede: sobra irregular nos lados e em cima, tijolo à mostra e entulho no pé. */
function quebrada(pen, m, fd, ff) {
  const { l, x, z, h, X, Z } = m; const N = 9, r = (n, s) => acaso(X * 7 + n, Z * 3 + l, s); const baixo = [], cima = []; for (let n = 0; n <= N; n++) { const u = n / N, meio = 1 - Math.abs(u - 0.5) * 2; baixo.push(Math.max(0.02, (0.42 - meio * 0.5) + r(n, 71) * 0.26)); cima.push(m.furo === 6 ? 1.3 + meio * 0.32 + r(n, 72) * 0.14 : Math.min(2.98, 1.95 + meio * 0.45 + r(n, 72) * 0.28)); }
  for (const [fx, d, s] of [[fd, -E, -1], [ff, E, 1]]) { if (!fx) continue; const cor = fx.at(-2); const n = [DX[l] * s, 0, DZ[l] * s]; for (let q = 0; q < N; q++) { const a = q / N, b = (q + 1) / N; pen.usar(cor.sup, cor.cor, 0.95); if (cor.man) pen.mancha(cor.man[0], cor.man[1], 1, 0); pen.face(P(l, x, z, a, h, d), P(l, x, z, b, h, d), P(l, x, z, b, h + baixo[q + 1], d), P(l, x, z, a, h + baixo[q], d), n, 0.6, 0.6, 0.85, 0.85); pen.face(P(l, x, z, a, h + cima[q], d), P(l, x, z, b, h + cima[q + 1], d), P(l, x, z, b, h + 3, d), P(l, x, z, a, h + 3, d), n, 0.95); } }
  pen.semMancha(); pen.usar('tijolo', lin('#8f4c34'), 0.96); for (let q = 0; q < N; q++) { const a = q / N, b = (q + 1) / N; pen.face(P(l, x, z, a, h + baixo[q], -E), P(l, x, z, b, h + baixo[q + 1], -E), P(l, x, z, b, h + baixo[q + 1], E), P(l, x, z, a, h + baixo[q], E), [0, 1, 0], 0.85); }
  for (let q = 0; q < 9; q++) { const s = 0.05 + r(q, 73) * 0.1, u = r(q, 74), d = (r(q, 75) - 0.5) * 1.1; pen.usar(q % 3 ? 'tijolo' : 'concreto', q % 3 ? lin('#8f4c34') : COR.concreto, 0.96); caixa(pen, l, x, z, u - s, u + s, h, h + s * 0.9, d - s * 0.6, d + s * 0.6, 'cnlso', 0.7 + r(q, 76) * 0.4, 0.6); }
}
/** Superquadra: cada bloco tem a sua cor de peitoril e de cobogó. */
const COR_BLOCO = ['#2f6fae', '#a8432f', '#c9742c', '#3f8f8a', '#4f7d4a'].map((c) => lin(c)), corDoBloco = (p) => COR_BLOCO[Math.floor(acaso(p.x0, p.z0, 88) * COR_BLOCO.length)];
/** Ministério: lâminas verticais verde-escuras na frente do vidro das fachadas longas. */
function brises(pen, m) { const { l, x, z, h, X, Z } = m; pen.mancha(0.22, 0, 0, 0); pen.usar('ferrugem_pintura', lin('#2c4a3a'), 0.7, 0.1, 0, 1); for (let n = 0; n < 3; n++) { const u = (n + 0.5) / 3; if (acaso(X * 3 + n, Z * 3 + l, 89) > 0.955) continue; caixa(pen, l, x, z, u - 0.022, u + 0.022, h, h + 3, 0.07, 0.42, 'cnlso', 0.88 + acaso(X * 3 + n, Z, 87) * 0.2, 0.9); } pen.semMancha(); }
const COR_GRADE = ['#3c4240', '#4d3a30', '#2f3d49', '#55524c', '#3f4f45'];
const ferro = (m, s = 0) => { const v = acaso(m.p ? m.p.x0 : m.X >> 3, m.p ? m.p.z0 : m.Z >> 3, 81 + s); return mescla(lin(COR_GRADE[Math.floor(v * COR_GRADE.length)]), COR.ferrugem, IDADE.velho ** 0.7 * (0.45 + v * 0.4)); };
const OUTRAS = {
  [T.mureta](pen, m) { baixa(pen, m, 1); }, [T.muro](pen, m) { baixa(pen, m, 2.3); },
  [T.cobogo](pen, m) {
    const { l, x, z, h, X, Z, p, a, bl, k, i, j, t2 } = m; const claro = p?.tipo === 'bloco_superquadra' && k > 0 ? mescla(corDoBloco(p), lin('#b8b3a4'), 0.3) : a.pintura ? mescla(a.cor, lin('#b8b3a4'), 0.55) : lin('#a8a294'); const est = DESGASTE[p?.estado] || DESGASTE.abandonada; pen.mancha(est[0] * 0.8, est[1], 0, 0); const d = 0.055; pen.usar('concreto', COR.concreto, 0.95, 0, 0, 1); caixa(pen, l, x, z, 0, 1, h, h + 0.16, -d - 0.01, t2 ? 0 : d + 0.01, 'cnlso', 0.85, 0.7); caixa(pen, l, x, z, 0, 1, h + 2.8, h + 3, -d - 0.01, d + 0.01, 'cnlso', 0.95);
    pen.usar('cobogo', claro, 0.9, 0, 0, 1); const n = 4, H = 2.64, q = 10, b = 0.017; const falta = (u, v) => (m.furo === 5 && v < 5 - (u === 0 || u === 3 ? (v === 4 ? 1 : 0) : 0)) || acaso(X * 4 + u, Z * 4 + Math.round(h) * 13 + v, 82) > (p?.estado === 'habitada' ? 0.995 : 0.965);
    for (let u = 0; u <= n; u++) { const c = u / n; if (u === n && m.pts[1].segue === T.cobogo) break; const s = acaso(X * 5 + u, Z, 83) * 0.12 + 0.88; caixa(pen, l, x, z, Math.max(0, c - b), Math.min(1, c + b), h + (m.furo === 5 && u && u < n ? 1.2 + acaso(X, u, 82) * 0.12 : 0.16), h + 2.8, -d, d, 'nlso', s, 0.8); }
    for (let v = 1; v < q; v++) { const y = h + 0.16 + (v * H) / q; for (let u = 0; u < n; u++) { if (falta(u, v)) continue; caixa(pen, l, x, z, u / n + b, (u + 1) / n - b, y - b, y + b, -d, d, l % 2 ? 'clo' : 'cns', 0.96); } }
    pen.usar('cobogo', claro.map((v) => v * 0.86), 0.9, 0, 0, 1); for (let v = 0; v < q; v++) for (let u = 0; u < n; u++) { if (falta(u, v) || falta(u, v + 1)) continue; const y = h + 0.16 + ((v + 0.5) * H) / q, cu = (u + 0.5) / n; caixa(pen, l, x, z, cu - 0.05, cu + 0.05, y - 0.012, y + 0.012, -d * 0.6, d * 0.6, l % 2 ? 'clo' : 'cns'); caixa(pen, l, x, z, cu - 0.012, cu + 0.012, y - 0.06, y + 0.06, -d * 0.6, d * 0.6, 'nlso'); } pen.semMancha(); topo(pen, m, 3, -E, E); void bl; void k; void i; void j;
  },
  [T.grade](pen, m) {
    const { l, x, z, h, X, Z, pts } = m; const cor = ferro(m), velha = acaso(X, Z, 84); pen.usar(velha > 0.45 ? 'ferrugem_pintura' : 'metal_enferrujado', cor, 0.7, 0.2, 0, 1); const alt = 2.1; for (const y of [0.14, 1.05, 1.92]) caixa(pen, l, x, z, 0, 1, h + y, h + y + 0.035, -0.014, 0.014, 'cnlso');
    for (let n = 0; n < 8; n++) { const u = 0.0625 + n / 8, r = 0.009; if (m.furo === 4 && n > 1 && n < 6) { caixa(pen, l, x, z, u - r, u + r, h + 1.05, h + alt, -r, r, 'nlso', 1, 0.8); if (n % 2) caixa(pen, l, x, z, u - r, u + r, h + 0.04, h + 0.2 + n * 0.012, -r, r, 'cnlso', 1, 0.8); else pen.vara(P(l, x, z, u, h + 0.1, 0), P(l, x, z, u + (n - 3.5) * 0.12, h + 0.55, 0.42), r); continue; } if (acaso(X * 8 + n, Z, 85) > 0.985) continue; const torta = acaso(X * 8 + n, Z, 86) > 0.96 ? (acaso(X, n, 87) - 0.5) * 0.3 : 0; if (torta) pen.vara(P(l, x, z, u, h + 0.1, 0), P(l, x, z, u + torta, h + alt * 0.86, torta * 0.5), r); else caixa(pen, l, x, z, u - r, u + r, h + 0.04, h + alt, -r, r, 'nlso', 1, 0.8); if (!torta) { pen.vara(P(l, x, z, u, h + alt, 0), P(l, x, z, u, h + alt + 0.09, 0), 0.006); caixa(pen, l, x, z, u - 0.016, u + 0.016, h + alt, h + alt + 0.03, -0.006, 0.006, 'cnlso'); } }
    if (((l % 2 ? Z : X) & 1) === 0 || !pts[0].segue) caixa(pen, l, x, z, -0.03, 0.03, h, h + 2.22, -0.03, 0.03, 'cnlso', 0.9); if (!pts[1].segue) caixa(pen, l, x, z, 0.97, 1.03, h, h + 2.22, -0.03, 0.03, 'cnlso', 0.9); pen.usar('concreto', COR.concreto, 0.95, 0, 0, 1); caixa(pen, l, x, z, 0, 1, h - 0.05, h + 0.1, -0.075, 0.075, 'cnlso', 0.9, 0.6);
  },
  [T.cerca](pen, m) {
    const { l, x, z, h, X, Z, pts } = m; const r = (n) => acaso(X * 5 + n, Z * 7 + l, 88); pen.usar('casca', lin('#5d4a38'), 0.96, 0, 0, 1); const alt = 1.25; const poste = (u, s) => { const t = (acaso(X + (l % 2 ? 0 : u), Z + (l % 2 ? u : 0), 89) - 0.5) * 0.14; pen.vara(P(l, x, z, u, h - 0.05, 0), P(l, x, z, u + t, h + alt + 0.1 + r(s) * 0.12, t), 0.05); }; poste(0, 1); if (!pts[1].segue) poste(1, 2);
    if (acaso(X >> 4, Z >> 4, 90) > 0.45) { pen.usar('metal_enferrujado', COR.arame, 0.8, 0.2, 0, 1); for (const y of [0.35, 0.7, 1.08]) { const c = 0.03 + r(y * 10) * 0.05; const meio = P(l, x, z, 0.5, h + y - c, 0); pen.vara(P(l, x, z, 0, h + y, 0), meio, 0.006); pen.vara(meio, P(l, x, z, 1, h + y, 0), 0.006); for (const u of [0.2, 0.45, 0.72, 0.93]) pen.vara(P(l, x, z, u, h + y - 0.03 - c * 0.5, -0.02), P(l, x, z, u + 0.02, h + y + 0.03 - c * 0.5, 0.02), 0.004); } }
    else { pen.usar('tabua_velha', lin('#6b563f'), 0.95, 0, 0, 1); for (const y of [0.45, 0.95]) { const a = r(y * 7) * 0.05; if (r(y * 31) > 0.94) { pen.vara(P(l, x, z, 0, h + y, 0.03), P(l, x, z, 0.8, h + 0.06, 0.12), 0.035); continue; } pen.vara(P(l, x, z, 0, h + y + a, 0.03), P(l, x, z, 1, h + y - a, 0.03), 0.038); } }
  },
  [T.guarda_corpo](pen, m, vidro) { const { l, x, z, h, X, Z, pts } = m; if (vidro && m.k > 0 && m.p?.tipo === 'predio_orla') { pen.usar('metal', lin('#8b8f90'), 0.4, 0.5, 0, 1); caixa(pen, l, x, z, 0, 1, h + 1, h + 1.05, -0.025, 0.025, 'cnlso'); caixa(pen, l, x, z, 0, 1, h, h + 0.08, -0.03, 0.03, 'cnlso'); caixa(pen, l, x, z, -0.018, 0.018, h, h + 1, -0.018, 0.018, 'nlso'); if (!pts[1].segue) caixa(pen, l, x, z, 0.982, 1.018, h, h + 1, -0.018, 0.018, 'nlso'); vidro.usar('vidro', lin('#7fa39c'), 0.08, 0.1, 0, 1); if (acaso(X * 5 + l, Z, 86) < 0.86) vidro.face(P(l, x, z, 0.03, h + 0.09, 0), P(l, x, z, 0.97, h + 0.09, 0), P(l, x, z, 0.97, h + 0.99, 0), P(l, x, z, 0.03, h + 0.99, 0), [DX[l], 0, DZ[l]]); else cacos(pen, vidro, m, 0.09, 0.99); return; }
    const cor = ferro(m, 1); pen.usar('ferrugem_pintura', cor, 0.65, 0.2, 0, 1); caixa(pen, l, x, z, 0, 1, h + 0.96, h + 1.01, -0.025, 0.025, 'cnlso'); caixa(pen, l, x, z, 0, 1, h + 0.1, h + 0.13, -0.012, 0.012, 'cnlso'); for (let n = 0; n < 8; n++) if (acaso(X * 8 + n, Z, 91) < 0.97) caixa(pen, l, x, z, n / 8 + 0.055, n / 8 + 0.071, h + 0.1, h + 0.97, -0.008, 0.008, 'nlso', 1, 0.8); caixa(pen, l, x, z, -0.02, 0.02, h, h + 1.0, -0.02, 0.02, 'nlso'); if (!pts[1].segue) caixa(pen, l, x, z, 0.98, 1.02, h, h + 1, -0.02, 0.02, 'nlso'); },
  [T.tabuas](pen, m) {
    const { l, x, z, h, X, Z, a, p, t2, bl, sala } = m, cerca = !sala && !m.vizinha, solta = m.furo === 3, H = cerca ? 1.95 : 2.9; const est = p?.estado; pen.mancha(0.2 + (est === 'mofada' ? 0.5 : 0), est === 'queimada' ? 0.85 : 0, 0, 0); const base = a.nome === 'madeira' ? a.cor : mescla(a.cor, lin('#6b5541'), 0.6); const d1 = t2 ? 0 : 0.02;
    for (let n = 0; n < 6; n++) { const r = acaso(X * 6 + n, Z * 5 + l, 92), g = 0.68 + r * 0.6; const pintada = r > 0.86 ? lin(['#4d6b78', '#8a7a45', '#6b7d5c', '#8a5a50'][Math.floor(r * 97) % 4]) : base; pen.usar('tabua_velha', pintada.map((v) => v * g), 0.95, 0, 0, 1); const u = n / 6, y1 = H + (acaso(X * 6 + n, Z, 93) - 0.5) * 0.16; if (solta && n > 0 && n < 5) continue; /* as quatro do meio são o modelo tabua_solta */ caixa(pen, l, x, z, u + 0.006, u + 0.16, h - (n % 2) * 0.03, h + y1, -0.022 - (n % 2) * 0.012, d1 + (n % 3) * 0.006, 'cnlso', 1, 0.62); }
    pen.usar('tabua_velha', base.map((v) => v * 0.72), 0.95); for (const y of cerca ? [0.4, 1.55] : [0.4, 1.5, 2.6]) for (const [u0, u1] of solta && y < 1 ? [[0, 0.33], [0.67, 1]] : [[0, 1]]) caixa(pen, l, x, z, u0, u1, h + y, h + y + 0.09, -0.075, -0.03, 'cnlso'); if (((l % 2 ? Z : X) % 2) === 0) caixa(pen, l, x, z, -0.05, 0.05, h, h + H + 0.05, -0.09, 0.03, 'cnlso', 0.8); void bl; void sala;
  },
  [T.zinco](pen, m) {
    const { l, x, z, h, X, Z, p, t2 } = m; if (p?.tipo === 'hangar' || p?.tipo === 'hangar_militar') return chapaDeHangar(pen, m, caixa, IDADE.velho); pen.mancha(0.12, p?.estado === 'queimada' ? 0.6 : 0, 0, 0); for (let n = 0; n < 2; n++) { const r = acaso(X * 2 + n, Z * 3 + l, 94); const cor = mescla(mescla(COR.zinco, r > 0.5 ? COR.ferrugem : lin('#6b7470'), (r % 0.5) * 1.5), COR.ferrugem, IDADE.velho ** 0.7 * (0.5 + r * 0.3)); pen.usar(r > 0.8 ? 'ferrugem_pintura' : 'zinco', r > 0.8 ? lin(['#3f6470', '#7b4038', '#5d6b48'][Math.floor(r * 61) % 3]) : cor, 0.62, 0.3, 0, 1); const y1 = 2.82 + acaso(X * 2 + n, Z, 95) * 0.18, o = n * 0.012; const u0 = n * 0.5 - 0.01, u1 = u0 + 0.53; caixa(pen, l, x, z, u0, u1, h - 0.04, h + y1, -0.02 - o, t2 ? 0 : 0.012 + o, 'cnlso', 1, 0.6); }
    pen.semMancha(); pen.usar('tabua_velha', lin('#5c4936'), 0.95); caixa(pen, l, x, z, -0.045, 0.045, h, h + 2.95, -0.11, -0.03, 'cnlso', 0.85); for (const y of [0.5, 2.4]) caixa(pen, l, x, z, 0, 1, h + y, h + y + 0.07, -0.075, -0.03, 'cnlso', 0.85);
  },
  [T.vidro](pen, m, vidro) {
    const { l, x, z, h, X, Z, p, pts } = m; if (p?.tipo === 'ministerio' && m.k > 0 && !m.vizinha) brises(pen, m); const alu = lin('#55585a'), n = [DX[l], 0, DZ[l]]; pen.usar('metal', alu, 0.45, 0.4, 0, 1); for (const [a, b, c, d] of [[0, 1, 0, 0.09], [0, 1, 2.9, 3], [0, 1, 2.2, 2.26], [-0.025, 0.025, 0.09, 2.9]]) caixa(pen, l, x, z, a, b, h + c, h + d, -0.03, 0.03, 'cnlso'); if (!pts[1].segue) caixa(pen, l, x, z, 0.975, 1.025, h, h + 3, -0.03, 0.03, 'nlso'); const quebra = acaso(X, Z * 3 + l, 96) > (p?.estado === 'habitada' ? 0.95 : p?.estado === 'saqueada' ? 0.35 : 0.66); vidro.usar('vidro', lin('#6d8580'), 0.08, 0.1, 0, 1);
    const placa = (y0, y1) => { vidro.face(P(l, x, z, 0.025, h + y0, 0), P(l, x, z, 0.975, h + y0, 0), P(l, x, z, 0.975, h + y1, 0), P(l, x, z, 0.025, h + y1, 0), n); }; placa(2.26, 2.9); if (!quebra) placa(0.09, 2.2); else cacos(pen, vidro, m, 0.09, 2.2);
  },
  [T.portao](pen, m) { const { l, x, z, pts, h } = m; for (const e of [0, 1]) if (pts[e].segue !== T.portao && !pts[e].dentro) { pen.usar(m.a.sup, m.a.cor, 0.95, 0, 0, 1); pen.mancha(0.25, 0, m.a.pintura ? 0.3 : 0, 0); const u = e; caixa(pen, l, x, z, u - 0.12, u + 0.12, h - 0.05, h + 2.42, -0.12, 0.12, 'nlso', 0.98, 0.6); pen.semMancha(); pen.usar('concreto', COR.concreto, 0.95, 0, 0, 1); caixa(pen, l, x, z, u - 0.16, u + 0.16, h + 2.42, h + 2.49, -0.16, 0.16, 'cnlso'); } },
};
/** Sobras de vidro presas no caixilho. */
export function cacos(pen, vidro, m, y0, y1) { const { l, x, z, h, X, Z } = m; const n = [DX[l], 0, DZ[l]]; for (let q = 0; q < 7; q++) { const r = acaso(X * 7 + q, Z * 3 + l, 97), u = 0.05 + r * 0.86, cima = q % 3 === 0; const t = 0.08 + acaso(X + q, Z, 98) * 0.42; const b = cima ? y1 : y0, s = cima ? -1 : 1; const a = vidro.v(...P(l, x, z, Math.max(0.03, u - 0.12), h + b, 0), ...n); vidro.v(...P(l, x, z, Math.min(0.97, u + 0.12), h + b, 0), ...n); vidro.v(...P(l, x, z, u + (r - 0.5) * 0.12, h + b + s * t, 0), ...n); vidro.triN(a, a + 1, a + 2, ...n); } }
/** Mureta e muro: duas faces, pilar de tempos em tempos, pingadeira e cacos de vidro. */
const CAPA = COR.concreto, TIJOLO = lin('#8f4c34');
function baixa(pen, m, alt) {
  const { bl, k, i, j, l, x, z, h, X, Z, a, p, pts, t, t2, sala, vizinha } = m; const e0 = pts[0].segue ? 0 : pts[0].dentro || pts[0].fora ? E : 0, e1 = pts[1].segue ? 0 : pts[1].dentro || pts[1].fora ? E : 0; const f1 = faixasDeFora(bl, k, i, j, a, p, alt, X, Z, soloDe(bl, h, i)), f2 = t2 ? null : faixasDeFora(bl, k, i, j, a, p, alt, X, Z, soloDe(bl, h, j)); const d1 = t2 ? 0 : E, vao = m.furo === 1 ? [{ u0: 0.13, u1: 0.87, y0: -0.2, y1: 0.86 }] : [];
  if (vao.length) bocaBaixa(pen, m, vao[0], -E, d1); face(pen, l, x, z, h, -E, -1, pts[0].dentro ? 0 : -e0, pts[1].dentro ? 1 : 1 + e1, vao, sala ? faixasDeDentro(bl, sala, X, Z).map((f) => ({ ...f, y0: Math.min(f.y0, alt), y1: Math.min(f.y1, alt) })) : f1, 0, 0); if (f2) face(pen, l, x, z, h, d1, 1, pts[0].fora ? 0 : -e0, pts[1].fora ? 1 : 1 + e1, vao, vizinha ? faixasDeDentro(bl, vizinha, X, Z).map((f) => ({ ...f, y0: Math.min(f.y0, alt), y1: Math.min(f.y1, alt) })) : f2, 0, 0);
  for (const e of [0, 1]) if (!pts[e].segue && !pts[e].dentro && !pts[e].fora) ponta(pen, m, e, -0.05, alt, -E, d1, a); pen.semMancha(); const muro = alt > 1.5, lote = k === 0 && !sala && !vizinha, cru = muro && lote && a.nu, c = l % 2 ? Z : X, ac = acabDe(bl.cam[k], i, l);
  // topo contínuo de quina a quina: muro de tijolo ou bloco à vista só leva massa; o resto leva pingadeira, com uma lasca faltando aqui e ali
  const tom = CAPA.map((v) => v * (0.86 + acaso(l % 2 ? X : Z, c >> 4, 99) * 0.2)), lasca = lote && !cru && acaso(X, Z + l, 99) > 0.955; pen.usar('concreto', tom, 0.95, 0, 0, 1); pen.mancha(0.3, 0, 0, 0); const capa = (u0, u1) => caixa(pen, l, x, z, u0, u1, h + alt, h + alt + (muro ? 0.055 : 0.04), -E - 0.035, d1 + (t2 ? 0 : 0.035), 'cnlso', 1, 0.8);
  if (cru) topo(pen, m, alt + 0.004, -E, d1, e0, e1, 'concreto', tom.map((v) => v * 0.8)); else if (lasca) { const u = 0.18 + acaso(X, Z + l, 98) * 0.3, w = 0.2 + acaso(X + l, Z, 98) * 0.22; capa(-e0, u); capa(u + w, 1 + e1); topo(pen, m, alt, -E, d1, 0, 0, 'tijolo', TIJOLO); } else capa(-e0, 1 + e1); pen.semMancha();
  if (!lote) return;
  // pilar na quina, na emenda de um muro com outro e, no muro sem reboco, a cada três metros
  const ligado = (e) => { const q = continua(m, e); return q && q.t === t && q.a === ac; }, pilar = (e, g, sobe) => { pen.usar(cru ? 'concreto' : a.sup, cru ? CAPA : a.cor.map((v) => v * 0.93), 0.95, 0, 0, 1); caixa(pen, l, x, z, e - g, e + g, h - 0.12, h + alt + sobe, -g - (d1 ? 0 : 0.01), g, 'cnlso', 0.95, 0.6); if (!cru) { pen.usar('concreto', tom, 0.95, 0, 0, 1); caixa(pen, l, x, z, e - g - 0.02, e + g + 0.02, h + alt + sobe, h + alt + sobe + 0.045, -g - 0.02, g + 0.02, 'cnlso', 1, 0.8); } };
  for (const e of [0, 1]) { const q = pts[e], cruza = [q.dentro, q.fora].filter((v) => v), casa = cruza.some((v) => ALTAS.has(v)) || ALTAS.has(q.segue); if (casa || q.segue === T.portao || cruza.includes(T.portao)) continue; const emenda = !ligado(e); if (!emenda && !(cru && (c + e) % 3 === 0)) continue; if (l % 2 && cruza.length) continue; /* na quina, quem desenha é o muro deitado */ if (e && q.segue) continue; /* na emenda, quem começa ali */ pilar(e, cru ? 0.1 : 0.115, cru ? 0.02 : 0.07); }
  if (muro) { const q = bl.cam[k].topo; const cume = q ? q.get(i * 4 + l) || 0 : acaso(X >> 3, Z >> 3, 100) > 0.52 ? 1 : 0; if (cume === 1 && !lasca) garrafas(pen, m, alt + (cru ? -0.045 : 0)); else if (cume > 1) fios(pen, m, alt, cume, c); }
}
/** Buraco no pé do muro: a borda em dente de tijolo, o fundo do vão e a terra batida de tanto passar. */
function bocaBaixa(pen, m, f, d0, d1) {
  const { l, x, z, h, X, Z, a } = m, r = (n) => acaso(X * 7 + n, Z * 3 + l, 106), bloco = a.nome === 'bloco', cor = bloco ? lin('#8b887f') : TIJOLO, sup = bloco ? 'bloco' : 'tijolo'; pen.semMancha(); const tij = (u0, u1, y0, y1, n) => { pen.usar(sup, cor.map((v) => v * (0.7 + r(n) * 0.45)), 0.96, 0, 0, 1); caixa(pen, l, x, z, u0, u1, h + y0, h + y1, d0 - 0.012, d1 + 0.012, 'cnlsob', 1, 0.7); };
  for (let q = 0; q < 5; q++) { const y0 = q * 0.17 - 0.03, y1 = y0 + 0.165; tij(f.u0 - 0.03, f.u0 + 0.02 + (q % 2) * 0.07 + r(q) * 0.06, y0, y1, q); tij(f.u1 - 0.02 - ((q + 1) % 2) * 0.07 - r(q + 9) * 0.06, f.u1 + 0.03, y0, y1, q + 9); } for (let q = 0; q < 4; q++) { const u0 = f.u0 + (q * (f.u1 - f.u0)) / 4; tij(u0 + 0.004, u0 + (f.u1 - f.u0) / 4 - 0.004, f.y1 - 0.03 - r(q + 20) * 0.12, f.y1 + 0.03, q + 20); }
  lascas(pen, m, 5, (n, s) => acaso(X * 7 + n, Z * 3 + l, s));
}
/** Trecho de muro derrubado: o que ficou em pé desce em dente, fiada por fiada, e o resto está no chão dos dois lados. */
function muroCaido(pen, m) {
  const { bl, k, i, j, l, x, z, h, X, Z, a, p, pts } = m, r = (n, s) => acaso(X * 7 + n, Z * 3 + l, s); const lado = [0, 1].map((e) => { const q = continua(m, e); return q ? (q.t === T.muro ? 2.3 : q.t === T.mureta ? 1 : q.t === T.quebrada ? -1 : 0) : 0; }), alto = Math.max(...lado, 0); if (!alto) { if (![0, 1].some((e) => [T.cerca, T.grade, T.guarda_corpo].includes(continua(m, e)?.t))) lascas(pen, m, 7, r); return; }
  const N = 10, y = []; for (let n = 0; n <= N; n++) { const u = n / N; let v = 0; for (const e of [0, 1]) { const H = lado[e]; if (H <= 0) continue; const d = e ? 1 - u : u, larg = lado[1 - e] === -1 ? 0.8 : 0.42; v = Math.max(v, H * Math.max(0, 1 - d / larg) ** 0.8 + (d < larg ? (r(n, 71) - 0.5) * 0.35 : 0)); } y.push(Math.max(0.06 + r(n, 72) * 0.16, Math.round(Math.min(v, H2(lado)) / 0.19) * 0.19)); }
  const fd = faixasDeFora(bl, k, i, j, a, p, 2.3, X, Z, soloDe(bl, h, i)), ff = faixasDeFora(bl, k, i, j, a, p, 2.3, X, Z, soloDe(bl, h, j));
  for (const [fx, d, s] of [[fd, -E, -1], [ff, E, 1]]) { const n = [DX[l] * s, 0, DZ[l] * s]; for (let q = 0; q < N; q++) { const u0 = q / N, u1 = (q + 1) / N, t = y[q]; for (const f of fx) { const a0 = Math.max(f.y0, 0), a1 = Math.min(f.y1, t); if (a1 - a0 < 0.01) continue; pen.usar(f.sup, f.cor, f.rug ?? 0.95, f.metal || 0, 0, 1); if (f.man) pen.mancha(...f.man); pen.face(P(l, x, z, u0, h + a0, d), P(l, x, z, u1, h + a0, d), P(l, x, z, u1, h + a1, d), P(l, x, z, u0, h + a1, d), n, 0.7, 0.7, 0.95, 0.95); } } }
  // miolo à mostra: topo e dente de cada fiada
  pen.semMancha(); pen.usar(a.nome === 'bloco' ? 'bloco' : 'tijolo', a.nome === 'bloco' ? lin('#8b887f') : TIJOLO, 0.96, 0, 0, 1); const eixo = l % 2 ? [0, 0, 1] : [1, 0, 0]; for (let q = 0; q < N; q++) { const u0 = q / N, u1 = (q + 1) / N; pen.face(P(l, x, z, u0, h + y[q], -E), P(l, x, z, u1, h + y[q], -E), P(l, x, z, u1, h + y[q], E), P(l, x, z, u0, h + y[q], E), [0, 1, 0], 0.9); if (q < N - 1 && Math.abs(y[q] - y[q + 1]) > 0.02) { const s = y[q] > y[q + 1] ? 1 : -1, b = Math.min(y[q], y[q + 1]), t = Math.max(y[q], y[q + 1]); pen.face(P(l, x, z, u1, h + b, -E), P(l, x, z, u1, h + b, E), P(l, x, z, u1, h + t, E), P(l, x, z, u1, h + t, -E), eixo.map((v) => v * s), 0.75); } }
  lascas(pen, m, 16, r);
}
const H2 = (l) => Math.max(...l, 0.4);
/** Tijolo solto e naco de reboco no pé do buraco. */
function lascas(pen, m, n, r) { const { l, x, z, h, a } = m; for (let q = 0; q < n; q++) { const s = 0.05 + r(q, 73) * 0.11, u = 0.05 + r(q, 74) * 0.9, d = (r(q, 75) - 0.5) * 1.5, naco = q % 4 === 0; pen.usar(naco ? a.sup : a.nome === 'bloco' ? 'bloco' : 'tijolo', naco ? a.cor : a.nome === 'bloco' ? lin('#8b887f') : TIJOLO, 0.96, 0, 0, 1); const y = h + (Math.abs(d) < 0.35 ? r(q, 77) * 0.16 : 0); caixa(pen, l, x, z, u - s, u + s, y - 0.02, y + s * (naco ? 0.5 : 0.95), d - s * 0.6, d + s * 0.6, 'cnlso', 0.75 + r(q, 76) * 0.35, 0.6); } }
/** Caco de garrafa chumbado na massa. */
function garrafas(pen, m, alt) { const { l, x, z, h, X, Z } = m; for (let q = 0; q < 9; q++) { const r = acaso(X * 9 + q, Z * 5 + l, 101), r2 = acaso(X + q, Z * 9 + l, 102); pen.usar('vidro', r2 > 0.6 ? lin('#5f8a62') : r2 > 0.3 ? lin('#6e5230') : lin('#8fa3a0'), 0.1, 0, 0, 1); const u = (q + r) / 9, d = (r2 - 0.5) * 0.09, y = h + alt + 0.05, t = 0.04 + r * 0.09, g = 0.018 + r2 * 0.02; const A = P(l, x, z, u - g, y, d), B2 = P(l, x, z, u + g, y, d + 0.01), C = P(l, x, z, u + (r2 - 0.5) * 0.04, y + t, d); for (const s of [1, -1]) { const v = pen.v(...A, DX[l] * s * 0.7, 0.7, DZ[l] * s * 0.7, 0.8); pen.v(...B2, DX[l] * s * 0.7, 0.7, DZ[l] * s * 0.7, 0.8); pen.v(...C, DX[l] * s * 0.7, 0.7, DZ[l] * s * 0.7, 1.4); pen.triN(v, v + 1, v + 2, DX[l] * s, 0, DZ[l] * s); } } }
/** 2: cerca elétrica de casa rica (haste branca, quatro fios, placa amarela). 3: arame farpado em cantoneira enferrujada. */
function fios(pen, m, alt, cume, c) {
  const { l, x, z, h, X, Z } = m, rica = cume === 2, y = h + alt + 0.05, H = rica ? 0.62 : 0.4, n = rica ? 4 : 3; if (c % 2 === 0) { pen.usar('metal', rica ? lin('#a9aaa2') : lin('#5a3a28'), 0.6, rica ? 0.2 : 0.4, 0, 1); caixa(pen, l, x, z, -0.014, 0.014, y - 0.05, y + H, -0.014, 0.014, 'cnlso', 1, 0.8); if (rica) for (let q = 0; q < n; q++) { pen.usar('metal', lin('#2c2c2c'), 0.7, 0, 0, 1); caixa(pen, l, x, z, -0.022, 0.022, y + 0.1 + q * 0.15, y + 0.13 + q * 0.15, -0.024, 0.024, 'nlso', 1, 1); } }
  const solto = acaso(X, Z + l, 104) > 0.9; pen.usar('metal', rica ? lin('#8d918f') : lin('#6a4a35'), 0.5, 0.5, 0, 1); for (let q = 0; q < n; q++) { if (solto && q === 1) continue; const yy = y + 0.11 + q * (rica ? 0.15 : 0.13); caixa(pen, l, x, z, 0, 1, yy, yy + 0.008, -0.004, 0.004, 'cns', 1, 1); if (!rica) for (let g = 0; g < 4; g++) caixa(pen, l, x, z, 0.1 + g * 0.25, 0.115 + g * 0.25, yy - 0.018, yy + 0.026, -0.012, 0.012, 'cnlso', 1, 1); }
  if (rica && c % 14 === 7) { pen.usar('metal', lin('#c9a21e'), 0.6, 0, 0, 1); for (const s of [-1, 1]) caixa(pen, l, x, z, 0.36, 0.64, y + 0.16, y + 0.36, s * 0.012 - 0.004, s * 0.012 + 0.004, 'cnlso', 1, 1); }
}
export { S };
