// O cruzamento das ruas da malha, do jeito que se lê de cima: esquina arredondada, faixa de pedestre na linha da calçada com guia rebaixada, linha de parar, semáforo morto ou PARE, boca de lobo e, na rua larga, canteiro no meio com a ponta fazendo ilha.
// Uma conta só por nó, a mesma para os quatro setores que podem dividir a esquina. Entra logo depois do asfalto: carro, lixo e cena desviam do que está marcado aqui.
import { TAM, PISO } from '../tabelas.js';
import { mistura } from '../../core/sementes.js';
import { malhaDe, coletora } from './malha.js';
import { O, dado } from './regioes/obra.js';
const P = 64, CENTRAL = new Set(['garoa_centro', 'centro_porto']), LARGA = 12, FAIXA = [1, 3], PARA = 5; const fixo = (...p) => mistura(...p) / 4294967296;
/** Quem usa: abrirRuas e ruasDeBeira (frente.js). placa(B, x, z, qual, giro) vem de lá para não haver volta na importação. */
export function cruzamentos(B, placa) {
  const M = malhaDe(B.terreno), i0 = B.o.x0 / P, j0 = B.o.z0 / P; for (let j = j0; j <= j0 + TAM / P; j++) for (let i = i0; i <= i0 + TAM / P; i++) { const n = M.no(i, j); if (n) desenhar(B, M, n, i, j, placa); }
}
const chaoDo = (B, b) => b.regiao.chao?.(b, B.terreno) || {};
/** Como o cruzamento funciona: { grande, media, centro, reto (eixo preferencial corre em x?) }. */
export function tipoDoNo(B, bracos, i, j) {
  const h = bracos.filter((b) => b.emX), v = bracos.filter((b) => !b.emX), cx = h.length && coletora(j * P), cz = v.length && coletora(i * P); const reto = h.length !== v.length ? h.length > v.length : cx !== cz ? !!cx : fixo('pref', 1, j) >= fixo('pref', 0, i);
  return { grande: !!(cx && cz) || bracos.some((b) => b.larg >= LARGA), media: !!(cx || cz), centro: CENTRAL.has(B.terreno.regiao(i * P + 3, j * P + 3)), reto };
}
function desenhar(B, M, bracos, i, j, placa) {
  const { o } = B, X = i * P, Z = j * P, meia = (emX) => Math.max(0, ...bracos.filter((b) => b.emX === emX).map((b) => b.larg / 2)), HX = meia(false), HZ = meia(true), meu = (x, z) => o.i(x, z) >= 0 && B.meu(x, z); const pavi = bracos.map((b) => { const c = chaoDo(B, b); return { ...b, piso: c.piso || 'asfalto_velho', terra: !!c.piso?.startsWith('terra') }; }), T = tipoDoNo(B, bracos, i, j); if (pavi.every((b) => b.terra)) return;
  const base = pavi.find((b) => !b.terra).piso, limpa = (x, z, p, oc = O.DETALHE) => { const q = o.i(x, z); if (q < 0 || !B.meu(x, z) || (o.ocup[q] !== O.PISTA && o.ocup[q] !== O.DETALHE)) return false; if (p) o.c0.piso[q] = PISO[p]; o.ocup[q] = oc; return true; };
  // esquina arredondada: o canto da calçada vira pista
  for (const h of pavi) if (h.emX) for (const w of pavi) if (!w.emX) { const R = Math.min(h.calc, w.calc, 4); if (R < 2 || h.terra || w.terra) continue; for (let b = 0; b < R; b++) for (let a = 0; a < R; a++) { if (Math.hypot(R - a - 0.5, R - b - 0.5) <= R + 0.02) continue; const x = h.para > 0 ? Math.ceil(X + w.larg / 2) + a : Math.floor(X - w.larg / 2) - 1 - a, z = w.para > 0 ? Math.ceil(Z + h.larg / 2) + b : Math.floor(Z - h.larg / 2) - 1 - b, q = o.i(x, z); if (q >= 0 && B.meu(x, z) && o.ocup[q] === O.CALCADA) { o.c0.altura[q] -= 0.12; o.c0.piso[q] = PISO[base]; o.ocup[q] = O.PISTA; } } }
  for (let z = Math.floor(Z - HZ); z < Z + HZ; z++) for (let x = Math.floor(X - HX); x < X + HX; x++) limpa(x, z, base === 'paralelepipedo' ? null : 'asfalto');
  for (const b of pavi) {
    if (b.tam < 30) continue; const { emX, c, larg, calc, para: fora } = b, m = larg / 2, eixo = emX ? X : Z, H = emX ? HX : HZ, u = (q) => (fora > 0 ? Math.ceil(eixo + H) + q : Math.floor(eixo - H) - 1 - q), em = (q, v) => (emX ? [u(q), v] : [v, u(q)]), v0 = Math.floor(c - m), v1 = Math.ceil(c + m), vai = -fora, dir = emX ? vai : -vai; const via = M.via(...em(8, c), emX, (l) => l.via.tipo !== 'trilho'); if (via && via.d < via.l.plano + 6) continue;
    const segue = emX === T.reto, larga = larg >= LARGA, asfalto = !b.piso.startsWith('paralelepipedo'), umLado = fixo('lado', i, j) < 0.5 === fora > 0; const faixa = T.grande || T.centro || (T.media ? !segue || umLado : !segue && fixo('faixa', i, j) < 0.16), retem = faixa || !segue, passeio = dir > 0 ? v1 : v0 - 1, [px, pz] = em(PARA, passeio), pare = () => { if (meu(px, pz) && o.o(px, pz) === O.CALCADA) placa(B, px, pz, 'pare', emX ? (vai > 0 ? 3 : 1) : vai > 0 ? 0 : 2); }, meio = (v) => larga && (v === Math.floor(c) || v === Math.floor(c) - 1);
    if (b.terra) { if (!segue) pare(); continue; } // rua de terra que sai no asfalto: só a placa
    if (larga) canteiro(B, M, b, { em, i, j });
    if (!larga) for (let q = 0; q <= PARA; q++) limpa(...em(q, Math.floor(c)), asfalto ? 'asfalto_velho' : null, O.PISTA);
    if (faixa) for (let q = FAIXA[0]; q <= FAIXA[1]; q++) { for (let v = v0; v < v1; v++) limpa(...em(q, v), meio(v) ? 'cimento' : v % 2 === 0 ? 'faixa_branca' : 'asfalto'); for (const v of [v0 - 1, v1]) { const [x, z] = em(q, v), k = o.i(x, z); if (calc >= 2 && k >= 0 && B.meu(x, z) && o.ocup[k] === O.CALCADA) { o.c0.altura[k] -= 0.08; o.c0.piso[k] = PISO.cimento; } } }
    if (retem) for (let v = 0; v < m; v++) { const w = dir > 0 ? Math.floor(c) + v : Math.ceil(c) - 1 - v; if (!meio(w)) limpa(...em(PARA, w), 'faixa_branca'); }
    if (asfalto && !larga && larg >= 8 && (T.grande || T.media || T.centro)) for (let q = PARA; q < PARA + 9; q++) limpa(...em(q, Math.floor(c) - (q === PARA && dir > 0 ? 1 : 0)), 'faixa_amarela', O.PISTA);
    if (T.grande) { if (meu(px, pz) && o.o(px, pz) === O.CALCADA) o.largar('semaforo', px, pz, emX ? (vai > 0 ? 1 : 3) : vai > 0 ? 2 : 0, { ligado: false, quebrada: dado(px, pz, 5) < 0.3 }); } else if (!segue) pare();
    for (const s of T.grande || T.media ? [-1, 1] : [dir]) { const [x, z] = em(PARA + 2, s > 0 ? v1 - 1 : v0); if (meu(x, z) && o.o(x, z) === O.PISTA) o.largar('boca_lobo', x, z, emX ? (s > 0 ? 0 : 2) : s > 0 ? 1 : 3); }
  }
}
/** Canteiro do meio da rua larga: da ilha da esquina até a metade do quarteirão (a outra esquina faz a outra metade). Na faixa ele abre no nível da pista, para quem atravessa a pé. */
function canteiro(B, M, b, { em, i, j }) {
  const { o } = B, c = Math.floor(b.c), outro = b.emX ? M.no(i + b.para, j) : M.no(i, j + b.para), ate = outro ? 32 : b.tam - 14, H = Math.abs((b.emX ? em(0, 0)[0] - i * P : em(0, 0)[1] - j * P)), trilho = (x, z) => { const t = M.via(x, z, b.emX, (l) => l.via.tipo === 'trilho'); return t && t.d < 6; };
  for (let q = 0; q + H < ate; q++) { if (q >= FAIXA[0] && q <= FAIXA[1]) continue; for (const v of [c - 1, c]) { const [x, z] = em(q, v), k = o.i(x, z); if (k < 0 || !B.meu(x, z) || (o.ocup[k] !== O.PISTA && o.ocup[k] !== O.DETALHE) || trilho(x, z)) continue; o.c0.piso[k] = PISO.pedra_portuguesa; o.c0.altura[k] += 0.12; o.ocup[k] = O.PATIO; }
    const [x, z] = em(q, c); if (q > 6 && (b.emX ? x : z) % 9 === 4 && o.i(x, z) >= 0 && B.meu(x, z) && o.o(x, z) === O.PATIO) o.largar(['ipe', 'poste_ornamental', 'arvore_seca', 'arbusto'][Math.floor(dado(x, z, 61) * 4)], x, z); }
}
// ---- rua que chega na avenida ------------------------------------------------------------------------------------------
/** Bocas de rua da malha nesta via: [{ l, s, lado, c, emX, larg, calc, grande, terra }]. Olha uma quadra além do setor, para os dois lados da divisa pintarem igual. */
function bocas(B, l) {
  const M = malhaDe(B.terreno), i0 = B.o.x0 / P, j0 = B.o.z0 / P, r = []; for (let j = j0 - 1; j <= j0 + 2; j++) for (let i = i0 - 1; i <= i0 + 2; i++) for (const emX of [true, false]) { const q = M.vivo(emX, i, j); if (!q || q.inteiro) continue; for (const e of [q.ini, q.fim]) { if (!e?.via) continue; const v = M.via(emX ? e.ate : q.c, emX ? q.c : e.ate, emX, (m) => m === l); if (!v || v.d > l.via.larg / 2 + 3) continue; const b = { ...q, i, j }; r.push({ l, s: v.s, lado: v.lado, c: q.c, emX, larg: q.larg, calc: q.calc, grande: coletora(q.c), terra: !!chaoDo(B, { ...b, de: q.a - 4, ate: q.a + P }).piso?.startsWith('terra') }); } } return r;
}
/** Direção de quem anda: 0 norte, 1 leste, 2 sul, 3 oeste. */
const rumo = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0);
/** Travessias da avenida: na rua principal o canteiro abre para o retorno, com semáforo morto, faixa e linha de parar dos dois lados; em algumas ruas comuns, só a faixa, com a ilha no canteiro. em(obra, l, s, lat) e livre(s, folga) vêm de vias.js. */
export function travessias(obra, l, em, livre) {
  const B = { o: obra, terreno: obra.terreno }, v = l.via, m = v.larg / 2, ilha = v.canteiro || 0, feitas = []; const cel = (u, lat) => { const e = em(obra, l, u, lat); return [Math.floor(e.x), Math.floor(e.z), e.ang]; }, em1 = (x, z) => obra.i(x, z);
  const pinta = (x, z, p, aceita = (q) => q === O.PISTA || q === O.DETALHE) => { const i = em1(x, z); if (i < 0 || !aceita(obra.ocup[i])) return; if (obra.ocup[i] === O.PATIO) obra.c0.altura[i] -= 0.12; obra.c0.piso[i] = PISO[p]; obra.ocup[i] = O.DETALHE; };
  for (const b of bocas(B, l).sort((p, q) => q.grande - p.grande || p.s - q.s)) {
    if (b.terra || !livre(b.s, 26) || feitas.some((s) => Math.abs(s - b.s) < 34) || (v.cenas || []).some((c) => c.tipo === 'rotatoria' && Math.hypot(c.em[0] - em(obra, l, b.s, 0).x, c.em[1] - em(obra, l, b.s, 0).z) < 48)) continue; if (!b.grande && fixo('travessia', b.emX ? 1 : 0, b.c, l.id.length) > 0.34) continue; feitas.push(b.s); const vao = b.larg / 2 + 1.5;
    if (b.grande && ilha) for (let u = -vao; u <= vao; u += 0.4) for (let a = -ilha; a <= ilha; a += 0.4) { const [x, z] = cel(b.s + u, a); const i = em1(x, z); if (i >= 0 && obra.ocup[i] === O.PATIO) { obra.c0.altura[i] -= 0.12; obra.c0.piso[i] = PISO.asfalto; obra.ocup[i] = O.PISTA; } }
    for (const para of b.grande ? [1, -1] : [fixo('lado', b.c, b.emX ? 1 : 0) < 0.5 ? 1 : -1]) {
      const p0 = b.s + para * (vao + 1.5); if (!livre(p0 + para * 8, 6)) continue; for (let u = 0; u < 4; u += 0.4) { for (let a = -ilha + 0.2; a < ilha; a += 0.4) pinta(...cel(p0 + para * u, a).slice(0, 2), 'cimento', (q) => q === O.PATIO); for (const la of [-1, 1]) for (let a = ilha + 0.9; a < m - 0.3; a += 1) pinta(...cel(p0 + para * u, la * a).slice(0, 2), Math.round(a - ilha - 0.9) % 2 ? 'asfalto' : 'faixa_branca'); }
      // quem vem pela direita para antes da faixa: do lado de lá dela, na mão que chega; na travessia simples, dos dois lados
      for (const vem of b.grande ? [para] : [1, -1]) { const p1 = vem === para ? p0 + para * 5.4 : p0 - para * 1.6, la = vem; for (let a = ilha + 0.3; a < m; a += 0.4) { const [x, z] = cel(p1, la * a); pinta(x, z, 'faixa_branca'); }
        const [x, z, ang] = cel(p1, la * (m + 0.7)), i = em1(x, z); if (i < 0 || (obra.ocup[i] !== O.CALCADA && obra.ocup[i] !== O.LIVRE)) continue; if (b.grande) obra.largar('semaforo', x, z, rumo(-vem * Math.sin(ang), -vem * Math.cos(ang)), { ligado: false, quebrada: dado(x, z, 5) < 0.3 }); }
      for (const la of [-1, 1]) for (const u of [1.6, 2.6]) { const [x, z] = cel(p0 + para * u, la * (m + 0.5)), i = em1(x, z); if (i >= 0 && obra.ocup[i] === O.CALCADA && obra.c0.piso[i] !== PISO.cimento) { obra.c0.altura[i] -= 0.08; obra.c0.piso[i] = PISO.cimento; } }
    }
    for (const la of [-1, 1]) { const [x, z, ang] = cel(b.s - vao - 9, la * (m - 0.5)), i = em1(x, z); if (i >= 0 && obra.ocup[i] === O.PISTA) obra.largar('boca_lobo', x, z, [2, 1, 0, 3][rumo(la * Math.cos(ang), -la * Math.sin(ang))]); }
  }
}
