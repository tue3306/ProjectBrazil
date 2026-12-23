// Miudezas do chão: capim, mato, pedra, folha seca, papel, lata e caco. O bloco só guarda onde cada uma está; quem desenha é o canteiro de chao.js.
import * as T from '/assets/three/three.module.js';
import { Molde } from './pecas.js';
import { PAREDES, divisaSerra } from '../world/tabelas.js';
import { PISO_VISUAL } from './chao_cores.js';
import { B, S, acaso, onda, LADO_I, DX, DZ } from './chao_bloco.js';
import { lin } from './caneta.js';
import { geoPano } from './modelos/casa_pecas.js';
import { Folhagem, tapete } from './modelos/_folhagem.js';
import { sorteio } from './modelos/_rua_formas.js';
import { retas } from './rodovia_reta.js';
/** Folha amassada: dobra no meio, canto levantado, borda comida. */
const folha = (w, d, s, alto) => geoPano(5, 5, (u, t) => { const a = u - 0.5, b = t - 0.5, q = Math.sin(a * 9 + s) * Math.cos(b * 7 + s * 2.3), dobra = Math.abs(a * 0.8 + b * 0.5 + Math.sin(s) * 0.12); return [a * w * (1 - 0.16 * Math.abs(Math.sin(t * 9 + s))), 0.004 + Math.max(0, q) * alto + (0.3 - Math.min(0.3, dobra)) * alto * 2.4 + Math.max(0, Math.abs(a) + Math.abs(b) - 0.72) * alto * 3, b * d * (1 - 0.13 * Math.abs(Math.cos(u * 8 + s)))]; });
/** Tufo: lâminas curvas de três triângulos, com a normal para cima (luz macia). */
function tufo(n, alto, larga, aberto, semente) {
  const pos = [], nor = [], cor = [], sup = [], aux = [], ind = []; const r = (i, k) => acaso(i + semente * 31, k, 201); const v = (x, y, z, f) => { pos.push(x, y, z); const m = Math.hypot(x * 1.4, 1, z * 1.4); nor.push((x * 1.4) / m, 1 / m, (z * 1.4) / m); cor.push(f, f, f); sup.push(38); aux.push(0.9, 0, 0, 1); return pos.length / 3 - 1; };
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + r(i, 1) * 1.2, h = alto * (0.55 + r(i, 2) * 0.6), t = aberto * (0.4 + r(i, 3)), b = r(i, 4) * larga * 5; const cx = Math.cos(a), cz = Math.sin(a), px = -cz * larga, pz = cx * larga; const x0 = cx * b, z0 = cz * b, xm = x0 + cx * t * 0.35, zm = z0 + cz * t * 0.35, x2 = x0 + cx * t, z2 = z0 + cz * t; const g = 0.8 + r(i, 5) * 0.4; const A = v(x0 - px, -0.02, z0 - pz, 0.42 * g), C = v(x0 + px, -0.02, z0 + pz, 0.42 * g), D = v(xm - px * 0.8, h * 0.6, zm - pz * 0.8, 0.85 * g), E = v(xm + px * 0.8, h * 0.6, zm + pz * 0.8, 0.85 * g), F = v(x2, h, z2, 1.04 * g); ind.push(A, C, E, A, E, D, D, E, F); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cor, 3)); g.setAttribute('sup', new T.Float32BufferAttribute(sup, 1)); g.setAttribute('aux', new T.Float32BufferAttribute(aux, 4)); g.setIndex(ind); return g;
}
const branco = { cor: '#ffffff', varia: 0.12 };
let formas = null;
function prontas() {
  if (formas) return formas; const m = (fn) => { const a = new Molde(); fn(a); return a.geometria(); };
  formas = {
    baixo: { geo: tufo(15, 0.16, 0.012, 0.15, 1), vento: true }, seco: { geo: tufo(15, 0.19, 0.011, 0.18, 2), vento: true }, alto: { geo: tufo(19, 0.5, 0.015, 0.34, 3), vento: true },
    pedra: { geo: m((a) => { a.pedra(0.06, 0, 0.015, 0, { ...branco, sup: 'pedra', detalhe: 0, irregular: 0.5, s: [1.2, 0.6, 1] }).pedra(0.03, 0.11, 0.008, 0.05, { ...branco, sup: 'pedra', detalhe: 0, semente: 4 }).pedra(0.024, -0.07, 0.006, 0.1, { ...branco, sup: 'pedra', detalhe: 0, semente: 7 }); }) },
    folha: { geo: m((a) => { const F = new Folhagem(); tapete(F, 0.16, 3, sorteio('folha_caida', 1), ['#ffffff', '#e6dccb', '#c9b9a2'], { tam: 0.5, y: 0.008, luz: 0.7 }); F.por(a, { rug: 0.92 }); }) }, // um punhado de folha moída, em cartão recortado
    papel: { geo: m((a) => { a.peca(folha(0.15, 0.2, 1.3, 0.016), 0, 0, 0, { ...branco, sup: 'papel' }); }) },
    jornal: { geo: m((a) => { a.peca(folha(0.3, 0.38, 4.1, 0.03), 0, 0, 0, { ...branco, sup: 'papel' }).peca(folha(0.24, 0.17, 2.2, 0.03), 0.19, 0.004, -0.13, { cor: '#c9c9c9', sup: 'papel', ry: 0.8 }); for (let i = 0; i < 9; i++) a.caixa(0.09, 0.0015, 0.008, i % 2 ? 0.06 : -0.06, 0.024, -0.12 + Math.floor(i / 2) * 0.05, { cor: '#6a6a6a', sup: 'papel', rz: i % 2 ? 0.12 : -0.12 }); }) },
    lata: { geo: m((a) => { a.tubo(0.031, 0.029, 0.105, 0, 0.024, 0, { ...branco, sup: 'metal', metal: 0.3, rz: 1.57, ry: 0.5, lados: 9, torcer: (v) => { const k = 1 - 0.42 * Math.exp(-((v.y - 0.012) ** 2) / 0.0006); v.x *= k; v.z *= 0.86; } }).tubo(0.024, 0.024, 0.003, 0.046, 0.024, -0.025, { cor: '#6d6a64', sup: 'metal', metal: 0.4, rz: 1.57, ry: 0.5, lados: 8 }); }) },
    garrafa: { geo: m((a) => { a.grupo({ y: 0.026, rx: 1.57, rz: 0.7 }, () => { a.torno([[0.012, 0.115], [0.014, 0.1], [0.033, 0.06], [0.026, 0.02], [0.034, -0.02], [0.028, -0.06], [0.032, -0.1], [0.02, -0.108]], 0, 0, 0, { ...branco, sup: 'plastico', lados: 9, torcer: (v) => { v.z *= 0.62 + Math.sin(v.y * 40) * 0.14; v.x *= 1.12; } }); }); a.tubo(0.014, 0.014, 0.012, -0.12, 0.007, 0.09, { cor: '#8a4a3a', sup: 'plastico', lados: 8 }); }) },
    sacola: { geo: m((a) => { a.peca(folha(0.24, 0.27, 0.4, 0.05), 0, 0, 0, { ...branco, sup: 'lona' }).peca(folha(0.07, 0.15, 3, 0.03), 0.07, 0.002, 0.18, { ...branco, sup: 'lona', ry: 0.3 }).peca(folha(0.06, 0.14, 5, 0.03), -0.07, 0.002, 0.17, { ...branco, sup: 'lona', ry: -0.4 }); }) },
    picote: { geo: m((a) => { for (let i = 0; i < 11; i++) { const g = i * 2.4, d = 0.05 + Math.sqrt(i / 11) * 0.24, x = Math.cos(g) * d, z = Math.sin(g) * d; if (i % 4 === 0) a.tubo(0.004, 0.004, 0.026, x, 0.005, z, { cor: '#b08a58', sup: 'papel', rz: 1.57, ry: g, lados: 5 }); else if (i % 4 === 1) a.tubo(0.013, 0.013, 0.004, x, 0.004, z, { cor: i % 3 ? '#8a7a4a' : '#7a3a30', sup: 'metal', lados: 7 }); else a.peca(folha(0.035 + (i % 3) * 0.012, 0.028, i, 0.012), x, 0, z, { ...branco, sup: i % 2 ? 'papel' : 'plastico', ry: g }); } }) },
    caco: { geo: m((a) => { for (let i = 0; i < 6; i++) a.chapa([[0, 0], [0.035 + (i % 3) * 0.012, 0.01], [0.012, 0.045 + (i % 2) * 0.02]], 0.004, Math.cos(i * 2.1) * 0.12, 0.006, Math.sin(i * 1.7) * 0.12, { cor: '#9fc0b4', sup: 'vidro', rx: -1.57, rz: i }); }) },
  }; return formas;
}
const TINTA = { baixo: ['#4f5a34', '#434f2f', '#5a5a38'], seco: ['#675f47', '#5a523c', '#514a36'], alto: ['#46502b', '#55552f', '#3b4527'], altoSeco: ['#625a42', '#564e38', '#6b634a'], pedra: ['#7d766c', '#6b625a', '#8a7a68'], folha: ['#7a5a30', '#5d4425', '#8d7038', '#4a3a24'], papel: ['#7d7562', '#6a6251', '#8b826c'], jornal: ['#716c60', '#615c51', '#7c7462'], lata: ['#75302a', '#35554b', '#84795f', '#4b545e'], garrafa: ['#66756c', '#465c50', '#77735f'], sacola: ['#7f7c72', '#56626a', '#353537', '#75644f'], picote: ['#837a66', '#6d6a5e', '#7a5a3c'], caco: ['#ffffff'] };
/** Sorteia as miudezas do bloco. Devolve [{ forma, n, matrizes, cores }]. */
export function* semear(bl, menos = 1) {
  const c = bl.cam[0]; if (!c) return []; const listas = {}; const por = (f, x, y, z, e, g, cor) => { const d = retas(bl)?.desvio(0, x, z); if (d) { x += d.x; z += d.z; } (listas[f] ??= { m: [], c: [] }).m.push(x, y, z, e, g); listas[f].c.push(cor); }; const mundo = bl.m;
  for (let z = 0; z < B; z++) {
    for (let x = 0; x < B; x++) {
      const i = bl.i(x, z), h = c.h[i]; if (Number.isNaN(h) || c.sala[i]) continue; const v = PISO_VISUAL[c.p[i]]; if (v.agua || v.degrau) continue; const X = bl.x0 + x, Z = bl.z0 + z; if (mundo.solido(X, Z, 0) === 2) continue;
      let muro = 0; for (let l = 0; l < 4; l++) { const t = bl.parede(0, i, l) || bl.parede(0, i + LADO_I[l], (l + 2) % 4); if (t && PAREDES[t].alt >= 1) muro++; } const seco = X < divisaSerra(Z) + 652; const g = onda(X / 11, Z / 11, 205), umb = onda(X / 4, Z / 4, 206); const r = (n) => acaso(X * 13 + n, Z * 7 + n * 3, 207); let q = 0; const lugar = (margem = 0) => { const u = r(++q), w = r(++q + 50); return [x + margem + u * (1 - 2 * margem), z + margem + w * (1 - 2 * margem)]; }; const alt = (a, b) => (v.natural ? mundo.alturaSuave(bl.x0 + a, bl.z0 + b, 0) : h);
      // capim: mais em moita do que espalhado, e sempre no pé do muro
      let n = (v.mato || 0) * (v.natural ? 0.35 + g * 1.5 : umb > 0.55 ? 2.2 : 0.3) * menos + muro * (v.rua ? 0.2 : 0.75); n = Math.floor(n) + (r(1) < n % 1 ? 1 : 0);
      for (let k = 0; k < n; k++) { let [a, b] = lugar(0.03); if (muro && !v.natural) for (let l = 0; l < 4; l++) { const t = bl.parede(0, i, l) || bl.parede(0, i + LADO_I[l], (l + 2) % 4); if (t && r(90 + k) > 0.3) { if (DX[l]) a = x + 0.5 + DX[l] * (0.36 + r(70 + k) * 0.05); if (DZ[l]) b = z + 0.5 + DZ[l] * (0.36 + r(71 + k) * 0.05); break; } } const f = v.tufo === 'alto' ? (r(20 + k) > 0.35 ? 'alto' : 'baixo') : v.tufo === 'verde' ? (umb > 0.72 && r(20 + k) > 0.8 ? 'alto' : 'baixo') : v.natural && umb > 0.74 && r(20 + k) > 0.7 ? 'alto' : 'seco'; const tin = f === 'alto' && (seco || v.tufo === 'seco') ? TINTA.altoSeco : f === 'baixo' && seco && r(21 + k) > 0.4 ? TINTA.seco : TINTA[f]; por(f, a, alt(a, b), b, (0.7 + r(30 + k) * 0.7) * (v.natural ? 1 : 0.75), r(40 + k) * 6.28, tin[Math.floor(r(60 + k) * tin.length)]); }
      // beira do capim: a moita passa por cima da linha, senão o gramado parece tapete recortado
      if (v.sup === 'grama') for (let l = 0; l < 4; l++) { const j = i + LADO_I[l], w = PISO_VISUAL[c.p[j]]; if (w.sup === 'grama' || w.agua || c.sala[j] || Math.abs(c.h[j] - h) > 0.4 || bl.parede(0, i, l) || bl.parede(0, j, (l + 2) % 4)) continue; for (let k = 0; k < 2; k++) { if (r(160 + l * 2 + k) > 0.8 * menos) continue; const u = 0.05 + r(170 + l * 2 + k) * 0.9, d = 0.34 + r(180 + l * 2 + k) ** 1.4 * 0.5, a = DX[l] ? x + 0.5 + DX[l] * d : x + u, b = DZ[l] ? z + 0.5 + DZ[l] * d : z + u, f = seco || v.tufo === 'seco' ? 'seco' : 'baixo'; por(f, a, w.natural ? mundo.alturaSuave(bl.x0 + a, bl.z0 + b, 0) : d > 0.5 ? c.h[j] : h, b, 0.65 + r(190 + l * 2 + k) * 0.75, r(200 + l * 2 + k) * 6.28, TINTA[f][Math.floor(r(210 + l * 2 + k) * TINTA[f].length)]); } }
      if (v.pedra && r(2) < v.pedra * 0.3 * menos) { const [a, b] = lugar(0.1); por('pedra', a, alt(a, b), b, 0.6 + r(3) ** 3 * 2.4, r(4) * 6.28, TINTA.pedra[Math.floor(r(5) * 3)]); }
      // lixo: o vento e a chuva juntam na sarjeta, no pé do muro e no canto; no meio da rua quase nada fica
      if (v.lixo) {
        let pe = -1, cantos = 0; for (let l = 0; l < 4; l++) { const t = bl.parede(0, i, l) || bl.parede(0, i + LADO_I[l], (l + 2) % 4), viz = PISO_VISUAL[c.p[i + LADO_I[l]]], d = c.h[i + LADO_I[l]] - h; if ((t && PAREDES[t].alt >= 0.5) || (v.rua && viz?.passeio) || (!v.natural && d > 0.06 && d < 0.4)) { cantos++; if (pe < 0 || r(80 + l) < 0.5) pe = l; } }
        const monte = Math.max(0, onda(X / 5, Z / 5, 209) - 0.46) * 3.2, solto = v.natural ? 0.16 : 0.07; const quer = menos * (pe >= 0 ? (0.05 + Math.min(0.3, v.lixo)) * (0.3 + monte * (3.4 + cantos * 2.4)) : v.lixo * (solto + Math.max(0, monte - 0.75) * 0.9)); let nl = Math.min(6, Math.floor(quer) + (r(6) < quer % 1 ? 1 : 0));
        for (let k = 0; k < nl; k++) { let [a, b] = lugar(0.08); if (pe >= 0 && r(100 + k) < 0.86) { const enc = 0.3 + r(110 + k) * 0.13; if (DX[pe]) a = x + 0.5 + DX[pe] * enc; else b = z + 0.5 + DZ[pe] * enc; } const f = r(120 + k), forma = f < 0.44 ? 'folha' : f < 0.6 ? 'picote' : f < 0.72 ? 'papel' : f < 0.8 ? 'jornal' : f < 0.87 ? 'lata' : f < 0.92 ? 'garrafa' : f < 0.97 ? 'sacola' : 'caco'; por(forma, a, alt(a, b) + k * 0.004, b, 0.8 + r(130 + k) * 0.5, r(140 + k) * 6.28, TINTA[forma][Math.floor(r(150 + k) * TINTA[forma].length)]); }
      }
    } if (z % 4 === 3) yield;
  }
  return Object.entries(listas).map(([f, l]) => ({ forma: f, ...prontas()[f], ...montar(l, bl.x0, bl.z0) }));
}
const M = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), PO = new T.Vector3(), ES = new T.Vector3();
function montar(l, x0, z0) { const n = l.c.length, mat = new Float32Array(n * 16), cor = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const [x, y, z, e, g] = l.m.slice(i * 5, i * 5 + 5); M.compose(PO.set(x + x0, y, z + z0), Q.setFromEuler(EU.set(0, g, 0)), ES.set(e, e, e)); M.toArray(mat, i * 16); const c = lin(l.c[i]); cor[i * 3] = c[0]; cor[i * 3 + 1] = c[1]; cor[i * 3 + 2] = c[2]; } return { n, mat, cor }; }
export { S };
