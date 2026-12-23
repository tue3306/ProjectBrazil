// As duas asas da capital nova. Cada fileira de 128 m tem quatro superquadras, duas de cada lado do Eixo do Cerrado, que descem em degrau acompanhando a curva dele.
// Entre fileiras corre a rua do comércio local. Nos trevos, a rua cruza o eixo com quatro alças (tesourinhas); nas outras fileiras quem cruza é o pedestre, por baixo, numa passagem alagada.
// A quadra é maior que o encaixe do setor: a planta sai em coordenadas do mundo e o bloco que cairia na divisa é partido em dois ou empurrado.
import { O, TAU, LIVRE_OU_PATIO, onda, dado, chaveNome } from './obra.js';
import { espalhar, historias, CENAS } from '../miudezas.js';
import { plantar } from '../vegetacao.js';
import { quadra, parquinho } from './lugares.js'; import { lombada, placa } from '../frente.js';
import { PLANTAS, CORES, COM_MIUDEZA, ARVORES, RUA_T, MARCAS, marca, calcadaEmVolta, caminho } from './superquadras.js';
import { fileira, arco, avenidaOeste, avenidaLeste, naAsa, LADO_Q, EIXO_Z } from '../capital_traco.js';
import { TAM } from '../../tabelas.js'; import { versaoDe } from '../../mapas.js';
const REG = 'superquadras';
/** Trevo de tesourinhas na rua z = divisa n; nas outras há passagem de pedestre. */
const trevo = (n) => n % 2 === 0;
/** Planta de uma fileira, no mundo: [{ x0, z0, i, blocos: [[x, z, w, d, frente]] }]. Função só de (semente, sz). */
const prontas = new WeakMap();
export function planta(terreno, sz) {
  let m = prontas.get(terreno); if (!m) prontas.set(terreno, (m = new Map())); let l = m.get(sz); if (l) return l; const z0 = sz * TAM; l = fileira(sz).map((x0, i) => {
    const q = PLANTAS[(dado(i + 40, sz, 991) * PLANTAS.length) | 0], vira = dado(i + 40, sz, 992) < 0.5, ex = (x, w) => x0 - 8 + (vira ? TAM - x - w : x), blocos = [];
    for (const [bx, bz, w, d, f] of q.blocos) {
      const x = ex(bx, w), z = z0 + bz, fr = vira && f % 2 ? 4 - f : f, corte = (Math.floor((x + w) / TAM)) * TAM; if (corte <= x + 1 || corte >= x + w - 1) { blocos.push([x, z, w, d, fr]); continue; }
      if (w < 20) { const v = corte - x > w / 2 ? corte - w - 2 : corte + 2; blocos.push([v, z, w, d, fr]); continue; } // bloco em pé: passa para o lado em que cabe mais
      const a = corte - 3 - x, b = x + w - corte - 3; if (a >= 20) blocos.push([x, z, a, d, fr]); if (b >= 20) blocos.push([corte + 3, z, b, d, fr]);
    }
    return { i, sz, x0, z0, q, vira, ex, blocos, cor: CORES[(dado(i + 40, sz, 993) * CORES.length) | 0], arvore: ARVORES[(dado(i + 40, sz, 998) * ARVORES.length) | 0] };
  }); m.set(sz, l); return l;
}
export function gerar({ obra, minha, sorteio: s, sx, sz, terreno }) {
  const X = obra.x0, Z = obra.z0, p = obra.planta; if (!naAsa(sz)) { plantar(obra, 'quadra', { minha }); return; } const quadras = planta(terreno, sz);
  for (const n of [sz, sz + 1]) { comercioRua(obra, minha, n, sz); if (trevo(n)) tesourinhas(obra, minha, n * TAM); } passagens(obra, sz);
  for (const c of [quadras[1].x0 - 6, quadras[2].x0 + LADO_Q + 6]) { obra.rua({ emX: false, c, de: Z, ate: Z + TAM, larg: 9, calc: 2, minha }); obra.postes({ emX: false, c, de: Z, ate: Z + TAM, larg: 11, passo: 32 }); }
  cinturao(obra, minha, s, quadras); for (const q of quadras) if (q.x0 + LADO_Q > X && q.x0 < X + TAM) superquadra(obra, minha, s, q); leste(obra, minha, s, sz);
  historias(obra, { minha, onde: 'patio', quantas: 4 }); historias(obra, { minha, onde: 'rua', quantas: 5 }); plantar(obra, 'quadra', { minha }); espalhar(obra, { minha, ruim: 0.5, trocar: { folhas_secas: 22 } }); void p; void sx; void EIXO_Z;
}
/** Rua do comércio local, na divisa das fileiras: vai de avenida a avenida. */
function comercioRua(obra, minha, n, sz) {
  const z = n * TAM, de = Math.floor(avenidaOeste(z)), ate = Math.ceil(avenidaLeste(z)), e = arco(z), meio = trevo(n) ? 0 : 42; for (const [a, b] of [[de, e - meio], [e + meio, ate]]) { obra.rua({ emX: true, c: z, de: Math.round(a), ate: Math.round(b), larg: 9, calc: 2, faixa: 'faixa_amarela', minha }); obra.postes({ emX: true, c: z, de: Math.max(obra.x0, Math.round(a)), ate: Math.min(obra.x0 + TAM, Math.round(b)), larg: 11, passo: 32, lado: n === sz ? 1 : -1 }); }
  obra.estacionar({ emX: true, c: z, de: Math.max(obra.x0, de), ate: Math.min(obra.x0 + TAM, ate), larg: 9, chance: 0.24 }); for (const u of [e - 66, e + 62, de + 14, ate - 16]) obra.zebra({ emX: true, c: z, u: Math.round(u), larg: 9 });
}
/** Uma superquadra: rua interna, blocos sobre pilotis, comércio na ponta norte, quadra de esporte, parquinho, árvore em fila na faixa verde e a marca do que houve ali. */
function superquadra(obra, minha, s, Q) {
  const { x0, z0, q, ex, vira } = Q, p = obra.planta, X = obra.x0; comercio(obra, s, minha, Q);
  for (const [emX, c, de, ate] of q.ruas || RUA_T) { const o = x0 - 8, v = emX ? { emX: true, c: z0 + c, de: vira ? o + TAM - ate : o + de, ate: vira ? o + TAM - de : o + ate } : { emX: false, c: vira ? o + TAM - c : o + c, de: z0 + de, ate: z0 + ate }; obra.rua({ ...v, larg: 7, calc: 1, minha });
    /* quebra-molas só na boca da quadra, onde a rua de dentro encontra a de fora */ const boca = de <= 6 ? de + 11 : ate >= 120 ? ate - 11 : null; if (boca !== null && versaoDe(obra.ctx.dados) >= 2) lombada({ o: obra, meu: minha }, { emX: v.emX, c: v.c, larg: 7 }, emX ? (vira ? o + TAM - boca : o + boca) : z0 + boca, false);
    obra.estacionar({ ...v, larg: 7, chance: 0.42, ruim: 0.45 }); }
  for (const [emX, c] of [[true, z0 + 30], [true, z0 + TAM - 9], [false, x0 + 1], [false, x0 + LADO_Q - 2]]) obra.aleia({ emX, c, de: emX ? x0 + 4 : z0 + 28, ate: emX ? x0 + LADO_Q - 4 : z0 + TAM - 8, passo: 8, falha: 0.08, tipos: { [Q.arvore]: 8, arvore_seca: 1 } });
  let n = 0; for (const [bx, bz, w, d, f] of Q.blocos) {
    if (!p.dentro(bx, bz) || !p.dentro(bx + w - 1, bz + d - 1)) continue; const lugar = obra.vaga(bx, bz, w, d, { minha, desnivel: 5, aceita: COM_MIUDEZA }); if (!lugar) continue; const [x, z] = lugar, est = s.porPeso({ abandonada: 40, saqueada: 34, mofada: 14, queimada: 7, habitada: 5 });
    const pr = obra.erguer({ tipo: 'bloco_superquadra', x0: x, z0: z, w, d, frente: f, pisos: 6, acab: Q.cor, estado: est, renda: 2, regiao: REG }, { minha, margem: 4 }); if (!pr) continue; n++; calcadaEmVolta(obra, pr, s); if (s.chance(0.7)) CENAS[s.um(['fuga', 'cadeira', 'compras', 'sacos'])].fazer(obra, x + (w >> 1), z + d + 3, s); if (est === 'queimada') for (let c = 0; c < 14; c++) obra.largar('cinzas', x + s.inteiro(-3, w + 2), z + d + s.inteiro(0, 3));
  }
  const [qx, qz, qg] = q.quadra, qw = qg ? 15 : 26, qd = qg ? 26 : 15, op = { minha, aceita: COM_MIUDEZA, desnivel: 3 }; const lq = obra.vaga(ex(qx, qw), z0 + qz, qw, qd, op); if (lq) quadra(obra, lq[0], lq[1], qw, qd, qg ? 'terra_vermelha' : 'asfalto_velho'); const lp = obra.vaga(ex(q.parque[0], 15), z0 + q.parque[1], 14, 12, op); if (lp) parquinho(obra, lp[0], lp[1]);
  const mx = ex(q.mesa[0], 6), mz = z0 + q.mesa[1]; for (const u of [0, 3]) obra.largar('mesa_concreto', mx + u, mz); obra.largar('banco_praca', mx, mz + 3, 2); obra.largar('lixeira', mx + 6, mz + 1); obra.largar('orelhao', mx + 6, mz + 3); caminho(obra, x0 + 2, z0 + 52, x0 + LADO_Q - 2, z0 + 52, minha); caminho(obra, x0 + 56, z0 + 30, x0 + 56, z0 + 88, minha); caminho(obra, x0 + 20, z0 + 52, x0 + 20, z0 + 118, minha);
  const mm = Math.max(x0, X + 2); if (Math.min(x0 + LADO_Q, X + TAM) - mm > 62) { marca(obra, s, minha, MARCAS[(dado(Q.i, Q.sz, 996) * MARCAS.length) | 0], mm + 4, z0 + 48); if (n) { p.ponto('nascer', mm + 40, z0 + 70, 0); if (s.chance(0.4)) p.ponto('npc', mm + s.inteiro(10, 60), z0 + s.inteiro(54, 86), 0, { errante: true }); } }
}
/** Lojas de frente para a rua do comércio, com fundos para a quadra. Uma quadra em três troca um lado por escola, posto de saúde, igreja ou posto de gasolina. */
function comercio(obra, s, minha, Q) {
  const { x0, z0, i, sz } = Q, junto = i === 1 || i === 2; obra.patio(x0 + 2, z0 + 7, 108, 3, 'pedra_portuguesa', { falha: 0.2 }); const lados = [x0 + 4, x0 + 58].filter((x) => !(trevo(sz) && junto && (i === 1 ? x > x0 + 50 : x < x0 + 50)));
  for (const xa of lados) { const corte = Math.floor((xa + 46) / TAM) * TAM, partes = corte <= xa + 1 || corte >= xa + 45 ? [[xa, 46]] : [[xa, corte - xa - 1], [corte + 1, xa + 45 - corte]]; for (const [xb, wb] of partes) { if (wb < 20 || !obra.planta.dentro(xb, z0) || !obra.planta.dentro(xb + wb - 1, z0)) continue; const ap = obra.aparar(xb, z0 + 10, wb, 14), x = ap.x, w = ap.w, t = dado(xa, sz, 995); if (w < 18) continue; const um = (tipo, dx, ww, d) => obra.erguer({ tipo, x0: x + dx, z0: z0 + 10, w: ww, d, frente: 0, renda: 2, regiao: REG }, { minha, aceita: LIVRE_OU_PATIO });
    if (t < 0.68 || w < 34) { if (obra.erguer({ tipo: 'comercio_quadra', x0: x, z0: z0 + 10, w, d: 14, frente: 0, renda: 2, estado: s.porPeso({ saqueada: 60, abandonada: 28, queimada: 6, mofada: 6 }), regiao: REG }, { minha, aceita: LIVRE_OU_PATIO })) { obra.patio(x, z0 + 24, w, 3, 'cimento', { falha: 0.3 }); for (let q = 0; q < 7; q++) obra.largar(s.um(['saco_lixo', 'saco_lixo', 'caixote', 'cacamba_lixo', 'caixa_papelao', 'botijao', 'carrinho_mercado', 'corpo_animal']), x + s.inteiro(1, w - 3), z0 + 24 + s.inteiro(0, 1)); } }
    else if (t < 0.84) um(s.um(['posto_saude', 'creche', 'escola', 'biblioteca', 'delegacia']), 4, Math.min(w - 8, 32), 18); else if (dado(i, sz, 997) < 0.5) um('igreja', 12, 16, 20); else um('posto_gasolina', 6, 28, 20); } }
  if (obra.planta.dentro(x0 + 51, z0 + 8) && obra.planta.dentro(x0 + 56, z0 + 12)) obra.erguer({ tipo: 'banca', x0: x0 + 51, z0: z0 + 8, w: 5, d: 4, frente: 0, renda: 1, nome: chaveNome('Banca do Eixo'), regiao: REG }, { minha, aceita: LIVRE_OU_PATIO }); obra.largar('placa_onibus', x0 + 58, z0 + 6, 2); obra.largar('hidrante', x0 + 62, z0 + 6);
}
/** Faixa verde entre o eixo e as quadras e entre a última quadra e a avenida: renque de árvore e o que rolou da pista. */
function cinturao(obra, minha, s, quadras) {
  const verde = (x, z) => { const e = arco(z), d = Math.abs(x - e); return (d > 13 && d < 27) || (x > quadras[1].x0 + LADO_Q + 1 && x < e - 42) || (x > e + 42 && x < quadras[2].x0 - 1) || (x < quadras[0].x0 - 1 && x > avenidaOeste(z) + 9) || (x > quadras[3].x0 + LADO_Q + 1 && x < avenidaLeste(z) - 9); };
  for (let z = obra.z0 + 5; z < obra.z0 + TAM; z += 8) for (let x = obra.x0 + 3; x < obra.x0 + TAM; x += 7) { if (!verde(x, z) || !minha(x, z) || !s.chance(0.62)) continue; obra.largar(s.porPeso({ ipe: 5, mangueira: 4, arvore_copa: 6, arvore_seca: 2, arbusto: 2 }), x + s.inteiro(-1, 1), z + s.inteiro(-1, 1)); }
  for (let q = 0; q < 14; q++) { const x = obra.x0 + s.inteiro(2, 124), z = obra.z0 + s.inteiro(8, 120); if (verde(x, z) && minha(x, z)) s.chance(0.3) ? obra.carroQualquer(x, z, s.n() * TAU, 0.9) : obra.largar(s.um(['corpo', 'pneu_solto', 'mala_aberta', 'cruz_madeira', 'placa_aviso', 'barraca_campanha', 'entulho', 'conteiner', 'outdoor']), x, z, s.inteiro(0, 3)); }
}
/** Tesourinhas: quatro alças em volta de um gramado redondo, do lado de fora dos eixinhos, ligam a via expressa à rua da quadra. */
function tesourinhas(obra, minha, zc) {
  const s = obra.sorteio, R = 10.5; for (const lx of [-1, 1]) for (const lz of [-1, 1]) {
    const cz = zc + lz * (5.5 + R), cx = arco(cz) + lx * (39.5 + R); if (cx < obra.x0 - 16 || cx > obra.x0 + TAM + 16 || cz < obra.z0 - 16 || cz > obra.z0 + TAM + 16) continue;
    for (let b = -15; b <= 15; b++) for (let a = -15; a <= 15; a++) {
      const x = Math.floor(cx) + a, z = Math.floor(cz) + b, i = obra.i(x, z); if (i < 0) continue; const r = Math.hypot(x + 0.5 - cx, z + 0.5 - cz), oc = obra.ocup[i]; if (r > 14.6 || !(LIVRE_OU_PATIO[oc] || oc === O.CALCADA || oc === O.OBJETO || oc === O.DETALHE)) continue; const pista = r > R - 2.6 && r < R + 2.6; if (!pista && oc === O.CALCADA) continue;
      if (oc === O.OBJETO || oc === O.DETALHE) { if (!pista) continue; obra.tirar(x, z, 1, 1); } if (pista) { obra.chao(x, z, Math.abs(r - R - 2.2) < 0.4 ? 'faixa_branca' : onda(x / 7, z / 7, obra.semente + 61) > 0.74 ? 'terra' : 'asfalto_velho'); obra.marcar(x, z, O.PISTA); } else if (r >= R + 2.6) { if (LIVRE_OU_PATIO[oc]) { obra.chao(x, z, 'cimento'); obra.marcar(x, z, O.CALCADA); } } else obra.chao(x, z, 'grama_seca');
    }
    obra.largar('ipe', Math.floor(cx), Math.floor(cz)); for (let n = 0; n < 7; n++) obra.largar(s.um(['capim', 'arbusto', 'placa_aviso', 'folhas_secas', 'pneu_solto', 'lixo_solto']), Math.floor(cx) + s.inteiro(-5, 5), Math.floor(cz) + s.inteiro(-5, 5), s.inteiro(0, 3));
    if (s.chance(0.7)) { const g = s.n() * TAU, x = cx + Math.sin(g) * R, z = cz + Math.cos(g) * R; if (obra.planta.dentro(Math.floor(x), Math.floor(z))) obra.carro(s.um(['hatch', 'sedan', 'picape', 'viatura']), x, z, g + TAU / 4, s.um(['batido', 'abandonado', 'queimado'])); }
  } void minha;
}
/** Passagem de pedestre por baixo das três pistas do eixo. Uma por fileira sem trevo na divisa norte; fica no meio da quadra. */
function passagens(obra, sz) {
  const zc = sz * TAM + 60, e = Math.round(arco(zc + 2)), l = 4, x0 = e - 44, x1 = e + 44; if (trevo(sz) || x1 + 9 < obra.x0 || x0 - 9 > obra.x0 + TAM) return; const { planta: p, terreno: t, sorteio: s } = obra, H = Math.round(Math.min(t.altura(e, zc), t.altura(e - 34, zc), t.altura(e + 34, zc)) * 100) / 100, piso = H - 3.05;
  const a0 = Math.max(x0, obra.x0), a1 = Math.min(x1, obra.x0 + TAM); let pr = null, c = 0; if (a1 - a0 > 1) { pr = p.predio({ tipo: 'passagem', nome: chaveNome('Passagem subterrânea'), x0: a0, z0: zc, x1: a1, z1: zc + l, base: H, pisos: 0, subsolos: 1, cobertura: 'nenhuma', acab: 'azulejo_branco', estado: 'mofada', renda: 0, regiao: REG }); c = obra.s.comodos.length; obra.s.comodos.push({ i: c, id: `c${obra.sx}_${obra.sz}_${c}`, predio: pr.i, tipo: 'tunel', k: -1, x0: a0, z0: zc, x1: a1, z1: zc + l, area: (a1 - a0) * l }); for (let z = zc; z < zc + l; z++) for (let x = a0; x < a1; x++) { const poca = onda(x / 5, z / 3, obra.semente + 50); p.piso(x, z, -1, piso, poca > 0.6 ? 'agua_rasa' : poca > 0.5 ? 'lama' : 'azulejo_piso', c); if (z === zc) p.parede(x, z, -1, 0, 'parede', 'azulejo_branco'); if (z === zc + l - 1) p.parede(x, z, -1, 2, 'parede', 'azulejo_branco'); } }
  // escadas a céu aberto: quantos degraus o barranco pedir de cada lado
  for (const [bx, d] of [[x0 - 1, -1], [x1, 1]]) { const alto = t.altura(bx + d * 6, zc + 2), n0 = Math.max(3, Math.ceil((alto - piso) / 0.78) - 1); for (let z = zc - 3; z < zc + l + 3; z++) for (let n = -2; n < n0 + 4; n++) { const x = bx + d * n, i = obra.i(x, z), oc = obra.o(x, z); if (i < 0 || !(LIVRE_OU_PATIO[oc] || oc === O.OBJETO || oc === O.DETALHE)) continue; if (oc !== O.LIVRE) obra.tirar(x, z, 1, 1); obra.chao(x, z, 'cimento', alto); obra.marcar(x, z, O.PATIO); }
    for (let z = zc; z < zc + l; z++) { for (let n = 0; n < n0; n++) { const x = bx + d * n; if (!p.dentro(x, z)) continue; p.piso(x, z, 0, piso + ((alto - piso) / (n0 + 1)) * (n + 1), 'degrau_cimento', 0); obra.marcar(x, z, O.LOTE); if (z === zc) p.parede(x, z, 0, 0, 'mureta', 'concreto'); if (z === zc + l - 1) p.parede(x, z, 0, 2, 'mureta', 'concreto'); } p.parede(d < 0 ? x0 : x1 - 1, z, 0, d < 0 ? 3 : 1, 'mureta', 'concreto'); } obra.largar('placa_aviso', bx + d * (n0 + 2), zc - 1, 0, { textoId: 'mundo.placa.passagem' }); }
  if (!pr || a1 - a0 < 14) return; for (const [tipo, n] of [['mofo', 9], ['lixo_solto', 6], ['papelao', 2], ['poca_sangue', 4], ['garrafas_vazias', 3], ['ossada', 1], ['corpo', 2], ['colchao', 1]]) for (let q = 0; q < n; q++) { const x = s.inteiro(a0 + 1, a1 - 3), z = zc + s.inteiro(0, l - 2); if (p.livre(x, z, 1, 1, -1)) p.objeto(tipo, x, z, -1, s.inteiro(0, 3)); } const nx = (a0 + a1) >> 1; p.objeto('ninho_sereno', nx, zc + 1, -1); p.ponto('ninho', nx, zc + 1, -1, { tam: s.inteiro(4, 8), umido: true }); p.ponto('descoberta', nx, zc + 1, -1, { cena: 'passagem' }); p.objeto('luz_fria', a0 + 2, zc, -1, 0, { ligado: false, quebrada: true });
}
/** Faixa a leste da avenida: embaixadas muradas, colégio, igreja, clube, hospital, com jardim e guarita. */
const LESTE = [['embaixada'], ['escola', 56, 40], ['embaixada'], ['igreja', 22, 36], ['clube', 60, 48], ['embaixada'], ['hospital', 60, 46], ['embaixada'], ['escola', 48, 44], ['embaixada']];
/** Alguma pista ou calçada passa por dentro do lote? */
const naRua = (obra, x, z, w, d) => { for (let b = 0; b < d; b += 3) for (let c = 0; c < w; c += 3) { const o = obra.o(x + c, z + b); if (o === O.PISTA || o === O.CALCADA) return true; } return false; };
function leste(obra, minha, s, sz) {
  const X = obra.x0, Z = obra.z0, a = Math.max(X + 3, Math.ceil(Math.max(...[0, 16, 32, 48, 64, 80, 96, 112, 128].map((q) => avenidaLeste(Z + q)))) + 16), b = X + TAM - 3; if (b - a < 34 || !minha(a + 20, Z + 64)) return; const L = b - a, meio = Z + 64; const novo = versaoDe(obra.ctx.dados) >= 2; /* o mundo já salvo (mapa 1) fica como estava */ const beira = novo ? Math.floor(avenidaLeste(meio)) : a - 16; obra.rua({ emX: true, c: meio, de: beira, ate: b, larg: 7, calc: 1, minha });
  if (novo) { const B = { o: obra, meu: minha }, r = { emX: true, c: meio, larg: 7 }; if ([0, 1].some((k) => LESTE[(sz * 2 + k + (obra.sx % 3)) % LESTE.length][0] === 'escola')) lombada(B, r, a + (L >> 1), true); /* rua sem saída: placa na boca e mureta no fim, com o mato atrás */ placa(B, beira + 14, meio - 5, 'sem_saida', 3); for (let v = -3; v < 4; v += 2) obra.largar('barreira_concreto', b - 2, meio + v, 1); }
  obra.estacionar({ emX: true, c: meio, de: a, ate: b, larg: 7, chance: 0.3 });
  for (const [k, z0, f] of [[0, Z + 9, 2], [1, Z + 73, 0]]) { const [tipo, w0, d0] = LESTE[(sz * 2 + k + (obra.sx % 3)) % LESTE.length], D = 46; if (tipo === 'embaixada') { for (let x = a; x + 32 <= b; x += 46) { const w = Math.min(42, b - x), est = s.porPeso({ saqueada: 40, abandonada: 30, mofada: 14, queimada: 12 }); if (w < 30 || !minha(x + 2, z0 + 2) || !minha(x + w - 3, z0 + D - 3) || naRua(obra, x, z0, w, D)) continue; obra.murar(x, z0, w, D, { tipo: 'muro', acab: 'branco_sujo', falhas: 0.03, portao: { lado: f, pos: w >> 1 } }); obra.erguer({ tipo: 'mansao', x0: x + 5, z0: z0 + 12, w: w - 10, d: 24, frente: f, renda: 3, estado: est, regiao: REG, nome: chaveNome('Embaixada Vazia') }, { minha, aceita: LIVRE_OU_PATIO }); for (let q = 0; q < 5; q++) obra.largar(s.um(['coqueiro', 'planta_vaso', 'mangueira', 'mastro_bandeira', 'arbusto']), x + s.inteiro(2, w - 3), z0 + s.inteiro(2, D - 3)); obra.largar('sacos_areia', x + (w >> 1) - 2, f === 2 ? z0 + D : z0 - 1); obra.largar('bloqueio_policia', x + (w >> 1) + 2, f === 2 ? z0 + D : z0 - 1); } }
    else { obra.patio(a, z0, L, D, 'cimento', { falha: 0.55, outro: 'grama_seca' }); obra.erguer({ tipo, x0: a + 3, z0: f === 2 ? z0 + D - d0 - 3 : z0 + 3, w: Math.min(w0, L - 6), d: d0, frente: f, renda: 3, estado: s.um(['saqueada', 'abandonada', 'mofada']), regiao: REG }, { minha, aceita: LIVRE_OU_PATIO }); for (let u = a + 6; u < b - 4; u += 5) if (s.chance(0.3)) obra.carroQualquer(u, f === 2 ? z0 + 5 : z0 + D - 5, 0, 0.5); obra.planta.ponto('horda', a + (L >> 1), z0 + 20, 0, { tam: 12 }); } }
}
