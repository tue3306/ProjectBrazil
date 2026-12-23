// Rua do mapa novo vista de perto: prédio de frente para a avenida torta, calçada que emenda até a porta, retorno no fim da rua sem saída, faixa, PARE, semáforo morto, quebra-molas e bueiro.
import { TAM, PISO } from '../tabelas.js';
import { O, dado } from './regioes/obra.js';
import { malhaDe, coletora, temMalha, BEIRA } from './malha.js';
import { cruzamentos } from './cruzamento.js';
import { mistura } from '../../core/sementes.js';
const LADO = TAM + 12, MARGEM = 6; const fixo = (...p) => mistura(...p) / 4294967296;
/** Desenhos de placa_transito (variante do modelo). */
/** Filtro de espalhar(): coisa de quintal não cai na rua nem na calçada quando o lote encosta em avenida torta. No mapa antigo não filtra, para o sorteio não mudar. */
export const foraDaRua = (B) => (B.novo ? (x, z) => { const v = B.o.o(x, z); return v !== O.PISTA && v !== O.CALCADA; } : undefined);
export const PLACA = { pare: 0, preferencia: 1, quarenta: 2, sessenta: 3, lombada: 4, escola: 5, sem_saida: 6, mao: 7, trem: 8, trinta: 9 };
/** Pinta os trechos de rua do setor e guarda em B.ruas. op: { piso, passeio } da região. Rua de terra ganha valeta no lugar da calçada. */
export function abrirRuas(B, op = {}) {
  const M = malhaDe(B.terreno), l = (B.ruas = M.doSetor(B.sx, B.sz)); 
  for (const r of l) { const u0 = r.emX ? B.x0 : B.z0, geral = op, op2 = chaoDaRua(B, r, geral); B.rua(r.emX, r.c, { de: r.de - u0, ate: r.ate - u0, cruza: r.emX && coletora(r.c), via: { ...op2, larg: r.larg, calc: r.calc, traco: !op2.piso && coletora(r.c) && r.larg >= 9 ? 'faixa_amarela' : null } }); for (const e of [0, 1]) if (r.nos[e] === 'beco') manobra(B, r, e ? r.ate : r.de, e ? 1 : -1, op2); }
  for (const r of l) if (r.terra) valeta(B, r); // depois das ruas: a valeta para no cruzamento
  cruzamentos(B, placa); B.cruzado = true; for (const r of l) lombadaDaRua(B, r); return l;
}
/** O piso é da rua, não do setor: a rua da divisa sai igual dos dois lados. Quem manda é a regra chao(r, terreno) da região; sem ela, o op de quem chamou. Guarda r.terra. */
function chaoDaRua(B, r, op) { const q = { ...op, ...(r.regiao.chao?.(r, B.terreno) || {}) }; r.terra = !!q.piso?.startsWith('terra'); return q; }
/** Quebra-molas de rua de bairro reta e comprida, sorteado pela rua (regra lomba da região). Entra antes de carro e de lixo, e a outra metade da rua, no setor do lado, faz a mesma conta: atravessa a pista toda. */
function lombadaDaRua(B, r) {
  r.lomba = false; const p = typeof r.regiao.lomba === 'function' ? r.regiao.lomba(r) : r.regiao.lomba; if (!p || r.ate - r.de <= 60 || coletora(r.c) || fixo('lomba', r.emX ? 1 : 0, r.i, r.j) >= p) return; const u = (r.emX ? r.i : r.j) * 64 + 32; if (u < r.de + 14 || u > r.ate - 14 || pertoDeVia(B, r, u)) return; r.lomba = true; lombada(B, r, u, null, r.terra);
}
const pertoDeVia = (B, r, u) => { const M = malhaDe(B.terreno); return [-12, 0, 12].some((k) => { const q = r.emX ? M.via(u + k, r.c, true) : M.via(r.c, u + k, false); return q && Math.abs(q.d) < q.l.via.larg / 2 + (q.l.via.calcada || 0) + 4; }); };
/** A metade de fora da rua que fecha o bairro: cai no campo ou na mata, que não sabem de rua. Chamada por setor, antes das regiões. */
export function ruasDeBeira(o) {
  const { terreno: t, sx, sz, x0, z0 } = o; let bairro = false, mato = false; for (let z = -16; z <= TAM + 16; z += 16) for (let x = -16; x <= TAM + 16; x += 16) { const X = x0 + x, Z = z0 + z; if (X < 0 || Z < 0) continue; const n = t.regiao(X, Z); if (temMalha(n)) bairro = true; else if (BEIRA.has(n) && x >= 0 && z >= 0 && x < TAM && z < TAM) mato = true; } if (!bairro || !mato) return;
  const meu = (x, z) => o.i(x, z) >= 0 && BEIRA.has(t.regiao(x, z)); const B = { o, terreno: t, meu, depois: (f) => f() }; for (const r of malhaDe(t).doSetor(sx, sz)) { const op = chaoDaRua(B, r, {}); o.rua({ emX: r.emX, c: r.c, de: r.de, ate: r.ate, larg: r.larg, calc: r.calc, minha: meu, ...op }); for (const e of [0, 1]) if (r.nos[e] === 'beco') manobra(B, r, e ? r.ate : r.de, e ? 1 : -1, op); lombadaDaRua(B, r); }
  cruzamentos(B, placa);
}
/** Valeta aberta dos dois lados da rua de terra: é por ela que a chuva e o esgoto descem. */
function valeta(B, r) { const { o } = B; for (let u = r.de; u < r.ate; u++) for (const v of [Math.floor(r.c - r.larg / 2) - 1, Math.ceil(r.c + r.larg / 2)]) { const x = r.emX ? u : v, z = r.emX ? v : u; if (o.o(x, z) !== O.CALCADA || !B.meu(x, z)) continue; if ((((u % 14) + 14) % 14) < 2) { o.chao(x, z, 'tabua_ponte'); continue; } const i = o.i(x, z); o.c0.altura[i] -= 0.3; o.c0.piso[i] = PISO[dado(x, z, 41) < 0.35 ? 'agua_rasa' : 'lama']; } }
/** Largo redondo no fim da rua sem saída, onde o caminhão do gás manobra. */
function manobra(B, r, fim, para, op) {
  const { o } = B, R = 8, u = fim - para * 3, cx = r.emX ? u : r.c, cz = r.emX ? r.c : u; const h = o.h(Math.floor(cx), Math.floor(cz)); if (h === h) o.nivelar(cx - R, cz - R, R * 2, R * 2, h, 5);
  for (let z = Math.floor(cz - R - 2); z < cz + R + 2; z++) for (let x = Math.floor(cx - R - 2); x < cx + R + 2; x++) { if (!B.meu(x, z)) continue; const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz), q = o.o(x, z); if (d < R && (q === O.LIVRE || q === O.CALCADA)) { if (q === O.CALCADA) o.c0.altura[o.i(x, z)] -= 0.12; o.chao(x, z, op.piso || 'asfalto_velho'); o.marcar(x, z, O.PISTA); } else if (d < R + 1.8 && q === O.LIVRE) { o.chao(x, z, op.passeio || 'calcada'); o.c0.altura[o.i(x, z)] += 0.12; o.marcar(x, z, O.CALCADA); } }
  B.depois(() => { const e = para > 0 ? r.de : r.ate, lado = para > 0 ? 1 : -1, v = Math.floor(r.c + lado * (r.larg / 2 + 0.5)); placa(B, r.emX ? e + para * 9 : v, r.emX ? v : e + para * 9, 'sem_saida', r.emX ? (para > 0 ? 3 : 1) : para > 0 ? 0 : 2); });
}
/** Placa de trânsito na calçada, virada para quem vem. lado: para onde o rosto da placa olha. */
export function placa(B, x, z, qual, lado) { x = Math.floor(x); z = Math.floor(z); if (!B.meu(x, z)) return null; const q = B.o.o(x, z); if (q !== O.CALCADA && q !== O.LIVRE && q !== O.PATIO) return null; return B.o.largar('placa_transito', x, z, [2, 1, 0, 3][lado], { variante: PLACA[qual] }); }

/** Prédios de frente para as vias tortas do setor. escolhe(resta, n, ponta, { inclina, l, lado }) → o mesmo que em Bairro.fileira. quais(l, lado): serve esta via? O bico entre a fachada e a calçada vira calçada larga. */
export function frentes(B, { prof = 24, quais = () => true, escolhe, bico = 'calcada', vista, tambem = [], aceito } = {}) {
  const { o, f, x0, z0, terreno: t } = B, feitas = [];
  for (const l of t.linhas) {
    if (l.via.tipo !== 'avenida' && !tambem.includes(l.id)) continue; const plano = l.via.larg / 2 + (l.via.calcada || 0); let tem = false; for (let i = 0; i < l.xs.length && !tem; i++) tem = l.xs[i] > x0 - 40 && l.xs[i] < x0 + TAM + 40 && l.zs[i] > z0 - 40 && l.zs[i] < z0 + TAM + 40; if (!tem) continue;
    for (const lado of [-1, 1]) {
      if (!quais(l, lado)) continue; let antes = null, n = 0;
      for (let s = 1; s < l.comprimento - 1; s++) {
        const p = t.naVia(l.id, s); if (p.x < x0 - 30 || p.z < z0 - 30 || p.x > x0 + TAM + 30 || p.z > z0 + TAM + 30) { antes = null; continue; } if (l.tuneis.some((q) => s > q.s0 - 12 && s < q.s1 + 12) || l.viadutos.some((q) => Math.abs(q.s - s) < 60)) continue;
        const nx = Math.cos(p.ang) * lado, nz = -Math.sin(p.ang) * lado, deita = Math.abs(nx) < Math.abs(nz); /* deita: a avenida corre mais em x */ const frente = deita ? (nz > 0 ? 0 : 2) : nx > 0 ? 3 : 1, fora = deita ? Math.sign(nz) : Math.sign(nx), ao = deita ? Math.sign(Math.sin(p.ang)) : Math.sign(Math.cos(p.ang)); const inclina = deita ? Math.abs(nx / nz) : Math.abs(nz / nx);
        const u = Math.floor(deita ? p.x : p.z); if (antes && antes.frente === frente && (u - antes.u) * ao < 0) continue; if (aceito && !aceito(p.x + nx * (plano + 8), p.z + nz * (plano + 8))) continue; let c = null, feito = 0; for (let tent = 0; tent < 3 && !c; tent++) { const ped = escolhe(60, n++, false, { inclina, l, lado, tent }); if (!ped) break;
        const { w, d = prof, vao = 0, recuo = 0, vazio, ...resto } = ped; const ua = ao > 0 ? u : u - w + 1; if (ua < (deita ? x0 : z0) || ua + w > (deita ? x0 : z0) + TAM) continue;
        // até onde vai a calçada desta via na frente do lote inteiro
        const beira = (a) => { let m = null; const c = Math.floor(deita ? p.z : p.x); for (let k = -20; k < 34; k++) { const v = c + fora * k, x = deita ? a : v, z = deita ? v : a; const i = x - x0 + MARGEM, j = z - z0 + MARGEM; if (i < 0 || j < 0 || i >= LADO || j >= LADO) continue; if (f.via[j * LADO + i] === l.n && !f.tunel[j * LADO + i]) m = v; } return m; }; let v0 = null, ok = true; const bs = []; for (let a = ua; a < ua + w && ok; a++) { const b = beira(a); if (b === null) { ok = false; break; } bs.push(b); if (v0 === null || (b - v0) * fora > 0) v0 = b; } if (!ok) continue; v0 += fora * (1 + recuo);
        const va = fora > 0 ? v0 : v0 - d + 1; const ret = deita ? { x0: ua, z0: va, w, d } : { x0: va, z0: ua, w: d, d: w }; c = vazio ? null : resto.lote ? resto.lote(ret, frente) : B.erguer({ ...resto, ...ret, frente }); if (!c) continue;
        feito = w + vao; feitas.push(c); bs.forEach((b, q) => { for (let k = 1; k < 26; k++) { const v = b + fora * k; if ((v - v0) * fora >= 0) break; const x = deita ? ua + q : v, z = deita ? v : ua + q; if (o.o(x, z) !== O.LIVRE || !B.meu(x, z)) continue; o.chao(x, z, typeof bico === 'function' ? bico(x, z, k) : bico); o.c0.altura[o.i(x, z)] += 0.1; o.marcar(x, z, O.CALCADA); } }); vista?.(c, { l, lado, frente, inclina }); } antes = { frente, u: u + ao * (feito || 2) };
      }
    }
  } return feitas;
}

/** Pintura e placa das ruas locais. Chamar com a B.ruas pronta, antes do canteiro. op: { terra, lomba: chance por trecho } */
export function sinalizar(B, { terra = false, lomba = 0.1, escolas = [] } = {}) {
  const { o, f, x0, z0, terreno: t } = B; const viaEm = (x, z) => { const i = x - x0 + MARGEM, j = z - z0 + MARGEM; if (i < 0 || j < 0 || i >= LADO || j >= LADO) return null; const n = f.via[j * LADO + i]; return n < 0 || f.tunel[j * LADO + i] ? null : { l: t.linhas[n], d: f.vd[j * LADO + i] }; }; const pinta = (x, z, p = 'faixa_branca') => { if (B.meu(x, z) && o.o(x, z) === O.PISTA) o.chao(x, z, p); };
  const terraGeral = terra; for (const r of B.ruas) {
    const terra = r.terra ?? terraGeral, m = r.larg / 2, em = (u, v) => (r.emX ? [u, v] : [v, u]); const a0 = r.emX ? x0 : z0;
    for (const e of [0, 1]) { // boca na avenida: faixa de pedestre na linha da calçada, linha de retenção e PARE do lado direito de quem chega
      if (r.nos[e] !== 'via' || terra) continue; const fim = e ? r.ate : r.de, para = e ? 1 : -1; let reta = null; for (let k = 0; k < 26; k++) { const u = Math.floor(fim - para * k - (para > 0 ? 1 : 0)); for (let v = Math.floor(r.c - m); v < r.c + m; v++) { const [x, z] = em(u, v), q = viaEm(x, z); if (q && q.d > q.l.via.larg / 2 + 0.3 && q.d < q.l.plano - 0.6 && (((v % 2) + 2) % 2) === 0) pinta(x, z); if (q && q.d <= q.l.plano + 0.2) reta = u; } }
      if (reta === null) continue; const [dx, dz] = r.emX ? [para, 0] : [0, para], dir = [-dz, dx]; const u = reta - para * 2; for (let v = 0; v < m; v++) { const w = (dir[r.emX ? 1 : 0] > 0 ? Math.floor(r.c) + v : Math.ceil(r.c) - 1 - v); pinta(...em(u, w)); } const w = dir[r.emX ? 1 : 0] > 0 ? Math.ceil(r.c + m) : Math.floor(r.c - m) - 1; const [px, pz] = em(u, w); placa(B, px, pz, 'pare', r.emX ? (para > 0 ? 3 : 1) : para > 0 ? 0 : 2);
    }
    // nó com rua principal: semáforo morto e faixas nos quatro braços; nó comum: PARE em quem desemboca nela
    if (!terra && !B.cruzado) for (const e of [0, 1]) { if (r.nos[e] !== 'no') continue; const no = (e ? 1 : 0) + (r.emX ? r.i : r.j), out = no * 64; if (coletora(r.c) || !coletora(out)) { if (coletora(r.c) && coletora(out)) { const para = e ? 1 : -1; for (let k = 0; k < 3; k++) for (let v = Math.floor(r.c - m); v < r.c + m; v += 1) if ((((v % 2) + 2) % 2) === 0) pinta(...em(Math.floor(out - para * (10 + k)), v)); const dir = r.emX ? para : -para, w = dir > 0 ? Math.ceil(r.c + m) : Math.floor(r.c - m) - 1; const [x, z] = em(out - para * 9, w); if (B.meu(x, z) && o.o(x, z) === O.CALCADA) o.largar('semaforo', x, z, r.emX ? (para > 0 ? 1 : 3) : para > 0 ? 2 : 0, { ligado: false, quebrada: dado(x, z, 5) < 0.3 }); } continue; } const para = e ? 1 : -1, dir = r.emX ? para : -para, w = dir > 0 ? Math.ceil(r.c + m) : Math.floor(r.c - m) - 1, u = out - para * 9; for (let v = 0; v < m; v++) pinta(...em(Math.floor(u), dir > 0 ? Math.floor(r.c) + v : Math.ceil(r.c) - 1 - v)); placa(B, ...em(u, w), 'pare', r.emX ? (para > 0 ? 3 : 1) : para > 0 ? 0 : 2); }
    // quebra-molas: rua de bairro reta e comprida, porta de escola, posto ou praça. Nunca na principal, a não ser na escola
    const meio = (r.emX ? r.i : r.j) * 64 + 32, longa = r.ate - r.de > 60; const escola = escolas.find((q) => (r.emX ? Math.abs((q.x0 + q.x1) / 2 - meio) < 40 && Math.min(Math.abs(q.z0 - r.c), Math.abs(q.z1 - r.c)) < 34 : Math.abs((q.z0 + q.z1) / 2 - meio) < 40 && Math.min(Math.abs(q.x0 - r.c), Math.abs(q.x1 - r.c)) < 34)); const divisa = (((r.c % TAM) + TAM) % TAM) === 0, sorteada = r.regiao.lomba === undefined && !coletora(r.c) && fixo('lomba', r.emX ? 1 : 0, r.i, r.j) < lomba; if (longa && !r.lomba && ((escola && r.larg <= 10 && !divisa) || sorteada)) { const u = [0, 3, -3, 6, -6, 9, -9, 12, -12, 15, -15].map((k) => meio + k).find((k) => cabeLombada(B, r, k)); if (u !== undefined) lombada(B, r, u, escola, terra); }
    if (!terra) for (let u = Math.ceil(r.de / 48) * 48 + 9; u < r.ate - 6; u += 48) for (const s of [-1, 1]) { const [x, z] = em(u, s > 0 ? Math.ceil(r.c + m) - 1 : Math.floor(r.c - m)); if (o.o(x, z) === O.PISTA && B.meu(x, z) && u >= a0) o.largar('tampa_bueiro', x, z); }
    if (r.larg <= 6 && r.nos[0] === 'no' && longa) { const [x, z] = em(r.i * 0 + meio - 22, Math.ceil(r.c + m)); placa(B, x, z, 'mao', r.emX ? 3 : 0); }
  }
}
/** A largura inteira está livre, no asfalto e longe de avenida? O que é do setor vizinho não conta. */
function cabeLombada(B, r, u) { const { o } = B, m = r.larg / 2; if (u < r.de + 12 || u > r.ate - 12 || pertoDeVia(B, r, u)) return false; for (let v = Math.floor(r.c - m); v < r.c + m; v++) for (const k of [0, 1]) { const x = r.emX ? u + k : v, z = r.emX ? v : u + k; if (o.i(x, z) >= 0 && B.meu(x, z) && o.o(x, z) !== O.PISTA) return false; } return true; }
/** Lombada de meio-fio a meio-fio, zebrada de amarelo e preto, com placa antes dos dois lados. */
export function lombada(B, r, u, escola, terra = false) {
  const { o } = B, m = r.larg / 2; let postas = 0; for (let v = Math.floor(r.c - m); v < r.c + m; v++) { const x = r.emX ? u : v, z = r.emX ? v : u; if (!B.meu(x, z)) continue; if (o.largar('lombada', x, z, r.emX ? 0 : 1, { variante: (((v % 2) + 2) % 2) + (terra ? 2 : 0) })) postas++; }
  if (escola) for (const k of [-9, 8]) for (let q = 0; q < 3; q++) for (let v = Math.floor(r.c - m); v < r.c + m; v++) if ((((v % 2) + 2) % 2) === 0) { const x = r.emX ? u + k + q : v, z = r.emX ? v : u + k + q; if (B.meu(x, z) && o.o(x, z) === O.PISTA && k < 0) o.chao(x, z, 'faixa_branca'); }
  for (const para of [1, -1]) { const dir = r.emX ? para : -para, w = dir > 0 ? Math.ceil(r.c + m) : Math.floor(r.c - m) - 1, e = u - para * 13; placa(B, r.emX ? e : w, r.emX ? w : e, escola ? 'escola' : 'lombada', r.emX ? (para > 0 ? 3 : 1) : para > 0 ? 0 : 2); if (escola) placa(B, r.emX ? e - para * 6 : w, r.emX ? w : e - para * 6, 'trinta', r.emX ? (para > 0 ? 3 : 1) : para > 0 ? 0 : 2); } return postas;
}
/** Fileiras só nos lados do quarteirão que têm rua. O que sobra no meio vai para miolo(b), ou vira fundo de lote. */
export function fileirasPelasRuas(B, b, f, { prof = 25, miolo, viela } = {}) {
  const r = { ...b }, W = () => r.x1 - r.x0, D = () => r.z1 - r.z0; if (W() < 9 || D() < 9) return; let lados = [0, 1, 2, 3].filter((l) => (B.exigeFrente ? ladoVivo(B, b, l) > 0.3 : b.ruas[l])); if (!lados.length) { miolo?.(r); return; }
  const comp = (l) => (l % 2 ? D() : W()), fundo = (l) => (l % 2 ? W() : D()); const par = (l) => lados.includes((l + 2) % 4); lados.sort((p, q) => comp(q) + (par(q) ? 40 : 0) - comp(p) - (par(p) ? 40 : 0) || p - q);
  const beco = B.exigeFrente && viela ? abrirViela(B, b, lados, prof, viela) : null; const feitos = []; for (const l of lados) { if (comp(l) < 9 || fundo(l) < 9) continue; const outro = par(l) && !feitos.includes((l + 2) % 4), p = Math.min(prof, outro ? fundo(l) >> 1 : fundo(l) - prof < 9 ? fundo(l) : prof); if (p < 9) continue; const q = { ...r }; if (l === 0) q.z1 = r.z0 + p; else if (l === 2) q.z0 = r.z1 - p; else if (l === 3) q.x1 = r.x0 + p; else q.x0 = r.x1 - p; B.fileira(q, l, p, f); if (l === 0) r.z0 += p; else if (l === 2) r.z1 -= p; else if (l === 3) r.x0 += p; else r.x1 -= p; feitos.push(l); }
  if (W() > 5 && D() > 5) miolo?.(r, beco);
}
/** Que parte deste lado do quarteirão tem rua na frente de verdade (0 a 1). */
export function ladoVivo(B, b, l) { const emX = l % 2 === 0, a = emX ? b.x0 : b.z0, e = emX ? b.x1 : b.z1; let n = 0, t = 0; for (let u = a + 1; u + 4 <= e; u += 4) { t++; if (B.temFrente(emX ? { x0: u, z0: l === 0 ? b.z0 : b.z1 - 1, w: 4, d: 1 } : { x0: l === 3 ? b.x0 : b.x1 - 1, z0: u, w: 1, d: 4 }, l)) n++; } return t ? n / t : 0; }
/** Viela de quatro metros da rua até o meio do quarteirão, reservada antes das fileiras para ninguém construir em cima. quer(miolo) diz se o miolo vai ter casa. quer pode devolver 'servidao': aí a viela para na beira do miolo e dá a volta nele, com 2 m. Devolve { emX, c } (o eixo dentro do miolo) ou null quando não há por onde abrir: aí o miolo fica sem casa. */
function abrirViela(B, b, lados, prof, quer) {
  const r = { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }, feitos = []; for (const l of lados) { const comp = l % 2 ? r.z1 - r.z0 : r.x1 - r.x0, fundo = l % 2 ? r.x1 - r.x0 : r.z1 - r.z0; if (comp < 9 || fundo < 9) continue; const p = Math.min(prof, lados.includes((l + 2) % 4) && !feitos.includes((l + 2) % 4) ? fundo >> 1 : fundo - prof < 9 ? fundo : prof); if (p < 9) continue; if (l === 0) r.z0 += p; else if (l === 2) r.z1 -= p; else if (l === 3) r.x0 += p; else r.x1 -= p; feitos.push(l); }
  const W = r.x1 - r.x0, D = r.z1 - r.z0, modo = W < 6 || D < 6 ? null : quer(r), volta = modo === 'servidao'; if (!modo) return null; const { o } = B, emX = W >= D, c = emX ? (r.z0 + r.z1) >> 1 : (r.x0 + r.x1) >> 1, u = emX ? (r.x0 + r.x1) >> 1 : (r.z0 + r.z1) >> 1;
  // pelas pontas do eixo, ou de lado, pelo meio da fileira: [lado, retângulo]
  const ramo = (l) => (l === 3 ? { x0: b.x0, z0: (emX ? c : u) - 2, w: (emX || volta ? r.x0 : c + 2) - b.x0, d: 4 } : l === 1 ? { x0: emX || volta ? r.x1 : c - 2, z0: (emX ? c : u) - 2, w: b.x1 - (emX || volta ? r.x1 : c - 2), d: 4 } : l === 0 ? { x0: (emX ? u : c) - 2, z0: b.z0, w: 4, d: (emX && !volta ? c + 2 : r.z0) - b.z0 } : { x0: (emX ? u : c) - 2, z0: emX && !volta ? c - 2 : r.z1, w: 4, d: b.z1 - (emX && !volta ? c - 2 : r.z1) });
  const passa = (q, l) => { if (q.w < 1 || q.d < 1) return B.temFrente(emX ? { x0: l === 3 ? r.x0 : r.x1 - 1, z0: c - 2, w: 1, d: 4 } : { x0: c - 2, z0: l === 0 ? r.z0 : r.z1 - 1, w: 4, d: 1 }, l); if (!B.temFrente(q, l)) return false; let alto = null; for (let v = 0; v < (l % 2 ? q.w : q.d); v++) { let soma = 0; for (let k = 0; k < 4; k++) { const x = l % 2 ? q.x0 + v : q.x0 + k, z = l % 2 ? q.z0 + k : q.z0 + v; if (o.o(x, z) !== O.LIVRE || !B.meu(x, z)) return false; soma += o.h(x, z); } if (alto !== null && Math.abs(soma / 4 - alto) > 0.6) return false; alto = soma / 4; } return true; };
  const pontas = emX ? [3, 1] : [0, 2], lado = emX ? [0, 2] : [3, 1]; let abre = pontas.filter((l) => passa(ramo(l), l)); if (!abre.length) abre = lado.filter((l) => passa(ramo(l), l)).slice(0, 1); if (!abre.length) return null;
  const calca = (q) => { for (let z = q.z0; z < q.z0 + q.d; z++) for (let x = q.x0; x < q.x0 + q.w; x++) if (o.o(x, z) === O.LIVRE && B.meu(x, z)) { o.chao(x, z, dado(x >> 1, z >> 1, 57) < 0.24 ? 'terra' : 'paralelepipedo'); o.marcar(x, z, O.CALCADA); } };
  for (const l of abre) calca(ramo(l)); if (volta) { for (const q of [{ x0: r.x0, z0: r.z0, w: W, d: 2 }, { x0: r.x0, z0: r.z1 - 2, w: W, d: 2 }, { x0: r.x0, z0: r.z0, w: 2, d: D }, { x0: r.x1 - 2, z0: r.z0, w: 2, d: D }]) calca(q); return { emX, c }; } calca(emX ? { x0: r.x0, z0: c - 2, w: W, d: 4 } : { x0: c - 2, z0: r.z0, w: 4, d: D }); (B.vielas ??= []).push(emX ? { x0: r.x0, z0: c - 2, w: W, d: 4 } : { x0: c - 2, z0: r.z0, w: 4, d: D }); return { emX, c };
}
