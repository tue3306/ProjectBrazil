// O corte da roupa: como o pano assenta no tronco, no braço e na perna. Aqui moram caimento, barra costurada, gola, punho, saia e calçado.
// As peças prontas (camiseta, jaleco, farda...) são montadas com isto em roupas.js, roupas_mais.js e roupas_farda.js.
import { COR, CAMADA, curva, ruido, suave, sino } from './gente_malha.js';
import { O, MEMBRO, REPOUSO, AFASTA_PERNA } from './gente_ossos.js';
import { tronco, ossosTronco, ossosPeleTronco, braco, ossosBraco, perna, ossosPerna, NIVEIS, aneis } from './corpos.js';
const PI = Math.PI, TAU = PI * 2;
export const PANO = { sup: 'pano', camada: CAMADA.pano, qual: COR.a };
export const volta = (n) => Array.from({ length: n }, (_, i) => i / n);
export const faixa = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const ladoDe = (th) => Math.abs(th > PI ? th - TAU : th);

/** Abaixo do quadril o pano segue as coxas. No meio ele fica entre as duas: a saia e o jaleco não racham quando a pessoa anda. */
export function ossosSaia(y, s) {
  const k = suave(0.965, 0.865, y); if (k <= 0) return;
  const l = s.x >= 0, c = suave(0, 0.105, Math.abs(s.x)); const minha = l ? O.coxa_e : O.coxa_d;
  if (y >= 0.865) { s.a = O.quadril; s.b = minha; s.w = k * c * 0.97; } else { s.a = l ? O.coxa_d : O.coxa_e; s.b = minha; s.w = 0.5 + 0.485 * c; }
  s.x += (l ? 1 : -1) * AFASTA_PERNA * (y >= 0.865 ? s.w : 2 * s.w - 1); // as pernas repousam abertas: sem este desconto a barra afunila
}
/** Pano que pende reto do peito e das escápulas, em vez de grudar na cintura. */
export const CAI = { y: 1.35, larg: 0.166, frente: 0.106, costas: 0.102, abre: 0.02 };
function pende(s, y, th, c, f) {
  const t = suave(c.y, c.y - 0.13, y); if (t <= 0) return;
  const d = Math.max(0, c.y - y) * c.abre, sn = Math.sin(th), cs = Math.cos(th);
  const X = Math.sign(sn) * Math.abs(sn) ** 0.72 * (c.larg + d + f), Z = -0.004 + Math.sign(cs) * Math.abs(cs) ** 0.72 * ((cs > 0 ? c.frente : c.costas) + d * 0.6 + f);
  if (Math.abs(X) > Math.abs(s.x)) s.x += (X - s.x) * t; if (Math.abs(Z) > Math.abs(s.z)) s.z += (Z - s.z) * t;
}
/** Lugar por cima da camisa: o ponto do corpo ou o do pano que pende, o que estiver mais para fora. Para cinto, alça, crachá e avental. */
export function porCima(y, th, folga, s) { const t = ((th % TAU) + TAU) % TAU; tronco(y, t, folga, s, 1); pende(s, y, t, CAI, folga + 0.004); return s; }
/** Dobras grandes do pano no tronco, em metros: puxam da axila para o quadril e abrem perto da barra. */
function dobraTronco(y, th, q, sem) {
  const lado = ladoDe(th); const axila = Math.sin((y - 1.2) * 62 - Math.abs(lado - PI / 2) * 5.2 + sem) * sino(y, 1.17, 0.11) * sino(lado, PI / 2, 0.75);
  const barra = Math.sin(th * 5 + sem * 1.7 + (y - 0.9) * 6) * suave(1.1, 0.9, y);
  return q * (axila * 0.8 + barra * 0.75 + (ruido(Math.sin(th) * 3.1, y * 13, Math.cos(th) * 3.1 + sem) - 0.5) * 0.9);
}
/** Anéis com a barra dobrada para dentro e a linha da costura logo acima. */
function barraDe(y, dir, n, op) { if (op.barra === false) return [{ y, d: -0.006, k: 0.6 }]; return n === 0 ? [{ y: y + dir * 0.02, d: -0.011, k: 0.34 }, { y, d: -0.0095, k: 0.42 }, { y, d: 0.0006 }, { y: y + dir * 0.0135, d: 0.0008 }, { y: y + dir * 0.0165, d: -0.0014, k: 0.74 }, { y: y + dir * 0.0195, d: 0 }] : [{ y, d: -0.0095, k: 0.42 }, { y, d: 0 }]; }

/** Casca do tronco de y0 a y1. folga(y, lado, th) em metros.
    op.frente: meia abertura na frente em radianos (casaco aberto) · op.saia: quanto abre abaixo do quadril · op.cai: pende reto (objeto CAI ou true)
    op.decote(lado): quanto a gola desce · op.justa: segue o corpo até embaixo (cós de calça) · op.ruga: tamanho das dobras. */
export function cascaTronco(g, n, y0, y1, folga, op = {}) {
  const N = NIVEIS[n], sem = op.semente || 0, cai = op.cai === true ? CAI : op.cai; const ab = op.frente || 0, Q = op.justa ? 0 : y0 < 0.84 ? 0.955 : 0.895;
  const barra = barraDe(y0, 1, n, op), fundo = barra[barra.length - 1].y; const meio = op.ys ? op.ys.filter((y) => y > fundo + 0.008) : aneis(faixa(fundo + 0.03, y1, Math.max(3, Math.round((y1 - fundo - 0.03) / 0.036))), n);
  const L = [...barra, ...meio.map((y) => ({ y, d: 0 })), ...(op.fimDobra === false ? [] : [{ y: y1, d: -0.007, k: 0.6 }])]; const us = ab ? faixa(0, 1, N.tronco) : volta(N.tronco); const dec = op.decote || null;
  const ponto = (y, th, d, s) => {
    const lado = ladoDe(th), f = folga(y, lado, th) + d + (n === 2 && !op.maxOsso && op.sobe !== 0 ? 0.009 * suave(1.37, 1.43, y) : 0) + (op.justa ? 0 : 0.012 * suave(0.99, 0.9, y) * Math.max(0, -Math.cos(th))); /* sobra atrás: a calça não fura a barra quando a coxa recua */ const yy = Math.max(Q, dec ? y - dec(lado) * suave(1.33, y1, y) : y); tronco(yy, th, f, s, 0.75); let some = 0; if (n < 2 && yy > 1.31 && !op.maxOsso) { /* onde já é braço, o pano do tronco mergulha por baixo da manga */ const o = { x: s.x, y: s.y, z: s.z, w: 0 }; ossosPeleTronco(Math.min(1.5, s.y), o); some = o.w >= 2 ? suave(n ? 0.6 : 0.5, n ? 0.95 : 0.85, o.w - 2) : 0; if (some > 0) tronco(yy, th, f + ((n ? f * 0.5 - 0.012 : f * 0.45 - 0.0185) - f) * some, s, 0.75); /* casaco continua por fora da camisa */ } if (cai && some < 1) { const x = s.x, y0_ = s.y, z = s.z; pende(s, yy, th, cai, f); s.x += (x - s.x) * some; s.y += (y0_ - s.y) * some; s.z += (z - s.z) * some; }
    if (y < Q) { const k = 1 + (Q - y) * (op.saia ?? 0.35); s.x *= k; s.z *= k; s.y = y; }
    const nr = dobraTronco(y, th, op.ruga ?? 0.0045, sem) * (1 - some); s.x += Math.sin(th) * nr; s.z += Math.cos(th) * nr; if (n) s.y += (op.sobe ?? 1) * (n === 1 ? 0.0075 : 0.011) * suave(1.395, 1.44, y) * (1 - 0.75 * suave(1.468, 1.486, y)) * (1 - some); /* com poucos lados a corda do pano passa por baixo da pele na descida do ombro */ if (y > 1.3 && !op.maxOsso) ossosPeleTronco(Math.min(1.5, s.y), s); /* o pano do ombro anda com o braço, como a pele: sem isso a manga caía e deixava uma quina */ else ossosTronco(Math.min(y, op.maxOsso ?? 1.5), s); if (y < 0.965 && !op.justa) ossosSaia(y, s); s.t = y; return lado;
  };
  g.grade((u, j, s) => { const { y, d, k } = L[j]; const th = ab ? ab + u * (TAU - ab * 2) : u * TAU; const lado = ponto(y, th, d, s); s.k = (k ?? 1) * (1 - 0.14 * sino(y, 1.37, 0.045) * sino(lado, PI / 2, 0.3)); if (op.cor) op.cor(s, y, lado, th); }, { us, vs: L.map((_, i) => i), fecha: !ab, ...PANO, ...op.sup, m: MEMBRO.tronco, fora: (p) => [0, p[1], 0] });
  // o avesso da barra: sem ele, saia, vestido e jaleco parecem ocos vistos por baixo
  if (n < 2 && y0 < 0.9 && !op.justa) { const F = L.filter(({ y }) => y < Q + 0.02); if (F.length > 1) g.grade((u, j, s) => { const { y, d } = F[j]; ponto(y, ab ? ab + u * (TAU - ab * 2) : u * TAU, d - 0.0045, s); s.k = 0.5; }, { us, vs: F.map((_, i) => i), fecha: !ab, ...PANO, ...op.sup, m: MEMBRO.tronco, vira: true, fora: (p) => [0, p[1], 0] }); }
  if (ab) for (const l of [1, -1]) g.grade((u, y, s) => { const th = l > 0 ? ab : TAU - ab; ponto(y, th, -u * 0.012, s); s.x -= l * u * 0.004; s.k = 1 - u * 0.5; }, { nu: 1, vs: [y0, ...meio], ...PANO, ...op.sup, m: MEMBRO.tronco, fora: [-l * 0.1, 1.2, -0.05] });
}
/** Manga do ombro até fim (metros desde o ombro). folga(a, th). A curta abre em corte reto; a comprida junta pano no cotovelo e no punho. */
export function manga(g, n, lado, fim, folga, op = {}) {
  const N = NIVEIS[n], curta = fim < 0.3; const ls = aneis([-0.04, -0.028, ...faixa(-0.008, fim - 0.024, Math.max(4, Math.round((fim - 0.016) / 0.036)))], n);
  const barra = n === 0 ? [{ a: fim - 0.0195, d: 0 }, { a: fim - 0.0165, d: -0.0014, k: 0.74 }, { a: fim - 0.0135, d: 0.0008 }, { a: fim, d: 0.0006 }, { a: fim, d: -0.0095, k: 0.42 }, { a: fim - 0.02, d: -0.011, k: 0.3 }] : [{ a: fim, d: 0 }, { a: fim, d: -0.0095, k: 0.4 }];
  const L = [{ a: -0.046, d: 0 }, ...ls.map((a) => ({ a, d: 0 })), ...barra]; const q = op.ruga ?? 0.0045, sem = lado * 5 + (op.semente || 0);
  g.grade((u, j, s) => {
    const { a, d, k } = L[j]; const th = u * TAU, fora = Math.sin(th) * lado; let f = a < -0.045 ? -0.0042 : folga(a, th) + d; /* a ponta de cima fecha */
    /* a cabeça da manga assenta no ombro e o pano cai reto dali: a folga nasce quase zero e só cresce braço abaixo. No sovaco sobra pano */
    const cab = suave(0.125, 0.015, a) * suave(-0.75, 0.05, fora); if (a > -0.045) f += ((op.cabeca ?? [-0.0045, -0.0015, 0.013][n] + Math.min(n ? 0.0035 : 0.0015, 0.5 * Math.max(0, folga(a, th) - 0.01))) + (n ? 0 : 0.004) * Math.max(0, -Math.cos(th)) - f) * cab;
    if (a > -0.02) f += (1 - 0.85 * cab) * q * ((ruido(Math.sin(th) * 2.5 + sem, a * 22, Math.cos(th) * 2.5) - 0.5) * 1.1 + (curta ? Math.sin(a * 48 + th * 2 + sem) * 0.45 * sino(a, 0.07, 0.05) : Math.sin(a * 88 + Math.cos(th) * 2.2 + sem) * (0.95 * sino(a, 0.285, 0.055) + 0.9 * sino(a, 0.475, 0.035)) + Math.sin(a * 48 + th) * 0.5 * sino(a, 0.08, 0.05)));
    if (a > -0.045 && a < 0.1) { /* a ponta da manga some por baixo do pano do ombro, sem beirada em cima dele */ braco(a, th, f, lado, s); ossosBraco(a, lado, s); if (s.w >= 2 && n < 2) f -= 0.005 * suave(0.2, 0.8, s.w - 2); } braco(a, th, f, lado, s); if (a < 0.02) s.y += (a < -0.045 ? 0.0125 : f) * 0.3 * suave(0.02, -0.03, a); if (curta && a > 0.05) s.y += (fora > 0 ? 0 : 0.008) * suave(0.05, fim, a);
    ossosBraco(a, lado, s); if (s.b === O.mao_e || s.b === O.mao_d) s.w = 0; s.k = (k ?? 1) * (1 - 0.16 * sino(a, 0.05, 0.05) * Math.max(0, -fora));
  }, { us: volta(N.braco), vs: L.map((_, i) => i), fecha: true, ...PANO, ...op.sup, fora: (p) => [lado * REPOUSO[O.braco_e][0], p[1], REPOUSO[O.braco_e][2]] });
}
/** Perna da calça até fim. Lisa na virilha (a prega ali é a do corpo), quebra no joelho e sanfona em cima do calçado. */
export function calcaPerna(g, n, lado, fim, folga, op = {}) {
  const N = NIVEIS[n], longa = fim > 0.7; const ls = aneis([-0.07, ...faixa(-0.035, fim - 0.028, Math.max(6, Math.round((fim + 0.007) / 0.045)))], n);
  const barra = n === 0 ? [{ a: fim - 0.023, d: 0 }, { a: fim - 0.02, d: -0.0014, k: 0.72 }, { a: fim - 0.017, d: 0.0008 }, { a: fim, d: 0.0006 }, { a: fim, d: -0.0095, k: 0.42 }, { a: fim - 0.03, d: -0.012, k: 0.28 }] : [{ a: fim, d: 0 }, { a: fim, d: -0.0095, k: 0.4 }];
  const L = [{ a: -0.085, d: 0 }, ...ls.map((a) => ({ a, d: 0 })), ...barra]; const q = op.ruga ?? 0.0055, sem = lado * 5 + (op.semente || 0);
  g.grade((u, j, s) => {
    const { a, d, k } = L[j]; const th = u * TAU; let f = a < -0.08 ? 0 : folga(a, th) + d; const solto = suave(0.02, 0.13, a);
    f += q * solto * ((ruido(Math.sin(th) * 2.5 + sem, a * 20, Math.cos(th) * 2.5) - 0.5) * 1.1 + Math.sin(a * 72 + Math.cos(th) * 2.4 + sem) * (0.8 * sino(a, 0.44, 0.05) * (0.45 + 0.55 * Math.max(0, -Math.cos(th))) + (longa ? 1.05 * suave(0.68, 0.79, a) * suave(fim, fim - 0.03, a) : 0)));
    perna(a, th, f, lado, s); ossosPerna(a, lado, s); if (s.b === O.pe_e || s.b === O.pe_d) s.w = 0; s.k = (k ?? 1) * (1 - 0.2 * sino(a, 0.05, 0.08) * Math.max(0, -Math.sin(th) * lado));
  }, { us: volta(N.perna), vs: L.map((_, i) => i), fecha: true, ...PANO, ...op.sup, fora: (p) => [lado * REPOUSO[O.coxa_e][0], p[1], 0] });
}
/** Gola em fita chata, costurada na boca da camisa. dec: o mesmo decote da casca. */
export function golaFita(g, n, y, alto, folga, dec, op = {}) {
  const P = [[-0.0045, 0.0004, 0.8], [-0.0025, 0.0028, 0.92], [0, 0.0034, 1], [alto, 0.0022, 1], [alto, -0.006, 0.6]];
  g.grade((u, j, s) => { const th = u * TAU, [dy, df, k] = P[j]; tronco(y - dec(ladoDe(th)) + dy, th, folga + df + (n === 2 ? 0.009 : 0) /* o pano da multidão é mais solto no ombro */, s, 0.8); ossosPeleTronco(Math.min(1.49, s.y), s); s.t = 1; s.k = k; }, { us: volta(NIVEIS[n].tronco), vs: P.map((_, i) => i), fecha: true, ...PANO, ...op.sup, m: MEMBRO.tronco, fora: (p) => [0, p[1], 0] });
}
/** Rolo de tecido em volta do pescoço (moletom, suéter). */
export function gola(g, n, y, r, op = {}) { const L = NIVEIS[n].tronco; const pts = Array.from({ length: L + 1 }, (_, i) => { const th = (i / L) * TAU; const s = {}; tronco(y + (op.cai ? -op.cai * Math.max(0, Math.cos(th)) : 0), th, op.folga ?? 0.008, s, 1); return [s.x, s.y + (op.sobe || 0), s.z, r]; }); g.tubo(pts, { lados: n === 0 ? 6 : 4, ...PANO, ...op.sup, pontas: false, m: MEMBRO.tronco, a: O.peito, ponto: (s) => { ossosTronco(Math.min(1.49, s.y), s); s.t = 1; } }); }
/** Punho justo no fim da manga comprida: fita com botão ou elástico. */
export function punho(g, n, l, a, op = {}) { const P = [[0.012, -0.004, 0.55], [0.012, 0.0035, 0.95], [-0.026, 0.0045, 1], [-0.03, -0.002, 0.7]]; g.grade((u, j, s) => { const [da, df, k] = P[j], th = u * TAU; braco(a + da, th, 0.0065 + df, l, s); ossosBraco(a, l, s); s.w = 0; s.a = l > 0 ? O.antebraco_e : O.antebraco_d; s.b = s.a; s.t = a; s.k = k; }, { us: volta(NIVEIS[n].braco), vs: P.map((_, i) => i), fecha: true, ...PANO, ...op.sup, fora: (p) => [l * REPOUSO[O.braco_e][0], p[1], REPOUSO[O.braco_e][2]] }); }
/** Linha onde o pescoço nasce: mais alta atrás do que na frente. */
const nuca = (th) => 1.476 + 0.021 * (0.5 - 0.5 * Math.cos(th));
/** Altura a que se chega descendo `comp` metros por cima do pano: no ombro quase deitado, descer pela altura jogava a folha da gola longe demais. */
function descePano(folga) { const guarda = new Map(); return (th, y0, comp) => { const ch = th.toFixed(4); let l = guarda.get(ch); if (!l) { l = [[y0, 0]]; let a = tronco(y0, th, folga, {}, 1), s = 0; for (let i = 1; i <= 26; i++) { const y = y0 - i * 0.0045, b = tronco(y, th, folga, {}, 1); s += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); l.push([y, s]); a = b; } guarda.set(ch, l); } let i = 1; while (i < l.length - 1 && l[i][1] < comp) i++; const [y1, s1] = l[i - 1], [y2, s2] = l[i]; return y1 + (y2 - y1) * Math.min(1, (comp - s1) / (s2 - s1 || 1)); }; }
/** Gola virada: pé em volta do pescoço e folha dobrada que assenta no ombro e termina em dois bicos.
 * folga: do pano de baixo · alt: altura do pé · folha: quanto desce · bico: quanto o bico passa disso · abre: distância da folha · vao: abertura na frente (rad) · grossa: espessura */
export function golaVirada(g, n, op = {}) {
  const { alt = 0.03, folha = 0.03, bico = 0.026, abre = 0.0065, vao = 0.1, grossa = 0.0022 } = op, folga = (op.folga ?? 0.0095) + (n === 2 ? 0.008 : 0), S = { ...PANO, ...op.sup, m: MEMBRO.tronco }, nf = n === 0 ? 14 : n === 1 ? 6 : 4;
  const desceAte = descePano(folga), topo = (th) => nuca(th) + alt * (0.72 + 0.28 * (0.5 - 0.5 * Math.cos(th))); const osso = (s) => { ossosPeleTronco(Math.min(1.468, s.y), s); s.t = 1.47; }; /* a folha deita com o pano do ombro */
  g.grade((u, v, s) => { const th = vao + u * (TAU - vao * 2), b = nuca(th) - 0.008; tronco(b + (topo(th) - b) * v, th, folga * (1 - 0.35 * v) + 0.001, s, 1); osso(s); s.k = 0.62 + 0.2 * v; }, { nu: n === 0 ? 24 : 10, vs: n === 2 ? [0, 1] : [0, 0.6, 1], ...S, fora: (p) => [0, p[1], -0.01] });
  // sombra que a folha faz no pano de baixo: é ela que descola a gola do peito
  if (n < 2) for (const l of [1, -1]) g.grade((u, v, s) => { const th0 = l * (vao + u * (PI - vao)), p = suave(0.34, 0, u), t = th0 + l * p * v * 0.2, desce = folha + bico * p ** 1.4 + alt; const y = desceAte(th0 < 0 ? th0 + TAU : th0, topo(th0), v < 1 ? v * desce : desce + (v - 1) * 0.011); tronco(y, t < 0 ? t + TAU : t, folga + 0.0013 + (v > 1 ? -0.0004 : 0), s, 1); osso(s); s.k = v < 1 ? 0.34 : v < 1.2 ? 0.46 : v < 1.7 ? 0.78 : 0.98; }, { nu: nf, vs: [0.72, 1, 1.35, 2], ...S, fora: (p) => [0, p[1] - 0.04, -0.01] });
  for (const l of [1, -1]) for (const dentro of n === 0 ? [0, 1] : [0]) g.grade((u, v, s) => {
    const th0 = l * (vao + u * (PI - vao)), p = suave(0.34, 0, u), t = th0 + l * p * v * 0.2, th = t < 0 ? t + TAU : t, T0 = topo(th0), desce = folha + bico * p ** 1.4 + alt; const r = Math.sin(Math.min(1, v * 7) * PI * 0.5); const y = desceAte(th0 < 0 ? th0 + TAU : th0, T0, v * desce) + 0.0022 * Math.sin(Math.min(1, v * 5) * PI);
    tronco(y, th, folga * 0.68 + 0.001 + (0.0042 + abre * v ** 0.7) * r + folga * 0.42 * v - dentro * grossa, s, 1); osso(s); s.k = dentro ? 0.45 : v > 0.97 || u < 0.01 ? 0.66 : v > 0.9 ? 0.96 : v < 0.02 ? 0.85 : 1.07; if (op.cor && !dentro) op.cor(s, u, v);
  }, { nu: nf, vs: n === 0 ? [0, 0.05, 0.13, 0.3, 0.55, 0.8, 0.955, 1] : n === 1 ? [0, 0.14, 0.6, 1] : [0, 0.2, 1], ...S, qual: op.golaB ? COR.b : op.sup?.qual ?? COR.a, vira: !!dentro, fora: (p) => [0, p[1] - 0.04, -0.01] });
}
/** Colarinho de camisa. */
export const colarinho = (g, n, op = {}) => golaVirada(g, n, { folga: 0.0095, alt: 0.029, folha: 0.008, bico: 0.034, ...op });
/** Cós: abraça o quadril por baixo da barra da camisa e fecha entre as pernas. */
export function quadrilPano(g, n, folga, y1 = 1.035) {
  cascaTronco(g, n, 0.848, y1, () => folga + 0.002, { semente: 31, ruga: 0.0012, maxOsso: 1.0, justa: true, barra: false, ys: aneis([0.862, 0.88, 0.905, 0.94, 0.98, 1.01, y1], Math.min(n, 1)) });
  const P = [[-0.034, 0.001, 0.8], [-0.032, 0.0048, 1], [-0.001, 0.0052, 1], [0, -0.004, 0.5]];
  g.grade((u, j, s) => { const [dy, df, k] = P[j], th = u * TAU; tronco(y1 + dy, th, folga + df, s, 1); s.a = O.quadril; s.b = O.abdome; s.w = 0.35; s.t = 1; s.k = k; }, { us: volta(NIVEIS[n].tronco), vs: P.map((_, i) => i), fecha: true, ...PANO, m: 0, fora: (p) => [0, p[1], 0] });
}
// ---- pés --------------------------------------------------------------------------------------------------------------
export const PX = REPOUSO[O.pe_e][0];
export const opPe = (l) => ({ a: l > 0 ? O.pe_e : O.pe_d, b: l > 0 ? O.pe_e : O.pe_d, m: l > 0 ? MEMBRO.perna_e : MEMBRO.perna_d, t: 0.86 });
// Forma do sapato: 25 cm por 9,6, bico redondo, calcanhar cheio, arco levantado. As pontas fecham em meia-lua, sem fresta.
const SOLA = curva([[-0.081, 0], [-0.0795, 0.012], [-0.074, 0.0225], [-0.061, 0.0305], [-0.04, 0.0335], [-0.01, 0.0315], [0.02, 0.0325], [0.055, 0.0395], [0.09, 0.0462], [0.115, 0.0474], [0.137, 0.0425], [0.154, 0.0325], [0.166, 0.0195], [0.1725, 0.0085], [0.1745, 0]]);
const FINO_ = curva([[0.05, 1], [0.1, 0.96], [0.14, 0.82], [0.165, 0.7], [0.18, 0.6]]); // bico fino do sapato social
const ZS = [[-0.081, -0.0795, -0.074, -0.061, -0.04, -0.01, 0.02, 0.055, 0.09, 0.115, 0.137, 0.154, 0.166, 0.1725, 0.1745], [-0.081, -0.076, -0.055, -0.01, 0.05, 0.1, 0.14, 0.165, 0.1745], [-0.081, -0.066, 0.07, 0.145, 0.167, 0.1745]];
const desvio = (l, z) => l * (0.0025 + 0.0045 * suave(0.03, 0.1, z) - 0.002 * suave(0.12, 0.175, z)), larguraDe = (z, op) => SOLA(z)[0] * (op.fino ? FINO_(Math.min(0.18, Math.max(0.05, z)))[0] : 1);
/** Sola: parede reta, quina viva, bico levemente erguido e arco vazado. op.salto: quanto o arco sobe · op.duas: faixa de baixo escura (sola de outra cor). */
export function sola(g, l, n, alto, folga, op = {}) {
  const zs = ZS[n], sal = op.salto ?? 0.004, y = (z, b) => { const chao = suave(0.12, 0.175, z) * 0.009 + sal * suave(-0.036, -0.026, z) * suave(0.07, 0.035, z); return chao + b * (alto - chao); };
  const C = n === 2 ? [[-1, 0], [-1, 1], [1, 1], [1, 0]] : n === 0 && op.duas ? [[-0.93, 0, 0.32], [-1, 0.1, 0.36], [-1, 0.34, 0.36], [-0.985, 0.37, 0.7], [-1, 0.42, 1], [-1, 0.93, 1], [-0.94, 1, 0.8], [0.94, 1, 0.8], [1, 0.93, 1], [1, 0.42, 1], [0.985, 0.37, 0.7], [1, 0.34, 0.36], [1, 0.1, 0.36], [0.93, 0, 0.32]] : [[-0.94, 0], [-1, 0.14], [-1, 0.88], [-0.95, 1], [0.95, 1], [1, 0.88], [1, 0.14], [0.94, 0]];
  g.grade((u, j, s) => { const z = zs[j], w = larguraDe(z, op), [a, b, k] = C[u]; s.x = l * PX + desvio(l, z) + a * (w + folga * Math.min(1, w * 60)); s.y = y(z, b); s.z = z + (z > 0.1 ? folga : z < -0.05 ? -folga : 0) * 0.7 + (op.longo || 0) * suave(0.03, 0.12, z); s.k = k ?? (b < 0.1 ? 0.5 : b > 0.95 ? 0.85 : 1); }, { us: C.map((_, i) => i), vs: zs.map((_, i) => i), fecha: true, camada: CAMADA.duro, ...opPe(l), ...op });
}
//                         z     meia larg.  peito do pé
const CABEDAL = curva([[-0.077, 0, 0.055], [-0.0755, 0.013, 0.074], [-0.07, 0.0215, 0.086], [-0.057, 0.0285, 0.0915], [-0.036, 0.0325, 0.0925], [-0.01, 0.0335, 0.094], [0.015, 0.0345, 0.0905], [0.045, 0.0372, 0.0755], [0.075, 0.0422, 0.0628], [0.1, 0.0445, 0.0545], [0.122, 0.0432, 0.0495], [0.142, 0.036, 0.0455], [0.157, 0.0255, 0.0405], [0.1665, 0.0135, 0.0345], [0.17, 0, 0.028]]);
const ZC = [[-0.077, -0.0755, -0.07, -0.057, -0.036, -0.01, 0.015, 0.045, 0.075, 0.1, 0.114, 0.1155, 0.129, 0.142, 0.157, 0.1665, 0.17], [-0.077, -0.07, -0.045, 0.0, 0.045, 0.09, 0.125, 0.152, 0.17], [-0.077, -0.06, 0.06, 0.135, 0.162, 0.17]];
export const peito = (z) => CABEDAL(z)[1];
/** Ponto na pele de fora do cabedal: lado q (1 ou -1), altura y, em z. Listras e costuras pousam aqui. */
export const noLado = (l, z, y, q, f = 0.003, y0 = 0.02, baixo = 0) => { let [w, t] = CABEDAL(z); t = t + f - baixo * suave(0.05, 0.12, z); const meio = y0 + (t - y0) * 0.4, cs = y > meio ? Math.min(1, (y - meio) / (t - meio)) ** 1.163 : 0, sn = Math.sqrt(1 - cs * cs); return [desvio(l, z) + q * sn ** 0.74 * (w + f) * (1 - 0.4 * cs * cs * suave(0.09, 0, z)), Math.min(y, t), z]; };
/** Corpo do calçado, fechado em cima do pé. op.y0: altura da sola · op.bico: biqueira na cor B · op.fino: bico fino · op.baixo: abaixa o bico · op.cor(s, z, cs, sn): pinta painéis. */
export function cabedal(g, l, n, op) {
  const f = op.folga, y0 = op.y0 ?? 0.012, zs = ZC[n];
  g.grade((u, j, s) => {
    const z = zs[j]; let [w, t] = CABEDAL(z); if (op.fino) w *= FINO_(Math.min(0.18, Math.max(0.05, z)))[0]; const a = u * TAU, sn = Math.sin(a), cs = Math.cos(a), ab = Math.min(1, w * 60); t = Math.max(y0 + 0.012, t + f - (op.baixo || 0) * suave(0.05, 0.12, z)); const meio = y0 + (t - y0) * 0.4;
    s.x = l * PX + desvio(l, z) + Math.sign(sn) * Math.abs(sn) ** 0.74 * (w + f * ab) * (cs > 0 ? 1 - 0.4 * cs * cs * suave(0.09, 0, z) : 1); s.y = cs > 0 ? meio + cs ** 0.86 * (t - meio) : meio - Math.abs(cs) ** 0.6 * (meio - y0); s.z = z + (z > 0.12 ? f : z < -0.05 ? -f : 0) * 0.7;
    if (op.bico && z > 0.115) s.qual = COR.b; s.k = 1 - 0.34 * suave(y0 + 0.012, y0, s.y); if (!n && (z === 0.114 || z === 0.1155) && op.costura !== false) s.k *= 0.62; op.cor?.(s, z, cs, sn);
  }, { nu: n === 0 ? 20 : n === 1 ? 9 : 6, vs: zs.map((_, i) => i), fecha: true, camada: CAMADA.duro, qual: COR.a, sup: 'couro', ...opPe(l), ...op.sup });
}
/** Cano do calçado, do tornozelo até y1, com a boca grossa. */
/** aberto: true quando a peça é fotografada sem ninguém dentro (inventário): sai a meia e aparece o escuro da boca. */
export const MODO = { aberto: false };
/** Tampa escura que faz as vezes do vão de um cano ou de uma gola. */
export function vao(g, l, y, rx, rz, z, op = {}) { g.grade((u, v, s) => { const a = u * TAU; s.x = l * PX + l * 0.001 + Math.sin(a) * rx * v; s.y = y - 0.004 * (1 - v); s.z = z + Math.cos(a) * rz * v; s.k = 0.35 + 0.65 * v * v; }, { nu: 20, vs: [0, 0.6, 1], fecha: true, camada: CAMADA.duro, sup: 'pano', cor: '#2a2521', qual: COR.propria, ...opPe(l), fora: [l * PX, y - 1, z], ...op }); }
export function cano(g, l, n, y1, folga, op = {}) { if (MODO.aberto && !op.meia) { const p = {}; perna(0.925 - y1, 0, 0, l, p); vao(g, l, y1 - 0.006, 0.034 + folga + suave(0.2, 0.4, y1) * 0.02, 0.036 + folga + suave(0.2, 0.4, y1) * 0.022, p.z - 0.036 - suave(0.2, 0.4, y1) * 0.018); } if (MODO.aberto && op.meia) return; const s0 = 0.925 - y1, L = n === 2 ? 2 : n === 1 ? 3 : 5; g.grade((u, v, s) => { const a = 0.86 - Math.min(1, v) * (0.86 - s0); perna(a, u * TAU, folga + (v > 1 ? -0.009 : 0) + 0.0025 * Math.sin(v * 9) + (v > 0.86 && v <= 1 ? 0.002 : 0), l, s); if (v > 1) s.y -= 0.012 * (v > 1.5 ? 1 : 0); ossosPerna(a, l, s); if (a > 0.6) s.w = suave(0.8, 0.86, a); s.k = v > 1.5 ? 0.25 : v > 1 ? 0.55 : 1; }, { nu: NIVEIS[n].perna, vs: [...faixa(0, 1, L), 1.1, 2], fecha: true, camada: CAMADA.duro, qual: COR.a, sup: 'couro', ...op, fora: (p) => [l * PX, p[1], 0] }); }
/** Cadarço cruzado em cima da língua, com laço. op.dy: sobe · op.q: fileiras. */
export const cadarco = (g, l, n, cor, op = {}) => {
  if (n === 2) return; const fio = { lados: n ? 3 : 4, sup: 'pano', cor, camada: CAMADA.duro, ...opPe(l) }, r = n ? 0.0028 : 0.0021, dy = (op.dy ?? 0) + (op.folga ?? 0.003), q = n ? 3 : op.q ?? 5, cx = l * PX + l * 0.0035, t = (z) => CABEDAL(z)[1] + dy;
  for (let i = 0; i < q; i++) { const z = 0.018 + (i / (q - 1)) * 0.06, w = 0.0155 + 0.001 * i, d = n ? 0 : 0.0062, k = i % 2 ? 1 : -1; g.tubo([[cx - k * w, t(z) - 0.0052, z - d, r], [cx - k * w * 0.4, t(z) + 0.0004, z - d * 0.4, r], [cx + k * w * 0.4, t(z) + 0.0004, z + d * 0.4, r], [cx + k * w, t(z) - 0.0052, z + d, r]], fio); }
  if (!n) for (const k of [1, -1]) { g.tubo([[cx, t(0.012) + 0.002, 0.014, r], [cx + k * 0.012, t(0.014) + 0.0045, 0.012, r], [cx + k * 0.023, t(0.02) - 0.003, 0.02, r], [cx + k * 0.013, t(0.024) + 0.0005, 0.027, r], [cx, t(0.016) + 0.002, 0.017, r]], fio); g.tubo([[cx, t(0.014) + 0.003, 0.016, r], [cx + k * 0.013, t(0.035), 0.036, r], [cx + k * 0.02, t(0.05) - 0.004, 0.05, 0.0017]], fio); }
};
/** Pano de avental: peito reto com cantos cortados, saia que abraça a frente e cai rente às coxas em gomos rasos. barra: altura do chão · topo: altura do peito · larg: meia largura do peito em rad */
export function aventalPano(g, n, op = {}) {
  const { barra = 0.585, topo = 1.345, larg = 0.56, duro = 0, folga = 0.024 } = op, nu = [18, 8, 5][n], alt = [barra, barra + 0.002, barra + 0.025, ...faixa(barra + 0.09, 0.93, Math.max(3, Math.round((0.93 - barra) / 0.075))), 0.97, 1.0, 1.04, 1.08, 1.12, 1.16, 1.22, 1.28, topo - 0.012, topo];
  for (const dentro of n < 2 ? [0, 1] : [0]) g.grade((u, y, s) => {
    const a = (u - 0.5) * 2, L = y > 1.12 ? larg - 0.2 * suave(1.12, topo, y) : larg + 0.44 * suave(1.12, 1.045, y), th = a * L, b = Math.abs(a) > 0.985 ? 1 : 0, k = Math.max(0, 0.97 - y), q = suave(0.02, 0.4, k);
    porCima(Math.max(0.97, y), th, folga + 0.004 * suave(1.18, 1.02, y) - b * 0.007 - dentro * 0.003, s);
    if (y < 0.97) { const gomo = Math.cos(a * 7.6 + 0.4) * (1 - duro * 0.6); s.x *= 1 - k * (0.16 - duro * 0.08); s.z += gomo * 0.012 * q - k * 0.012 - Math.abs(a) ** 3 * k * 0.05; s.y = y; s.k = 0.92 + 0.08 * gomo * q; }
    const x0 = s.x, z0 = s.z; ossosTronco(y, s); if (y < 0.965) { ossosSaia(y, s); const abre = s.x - x0; s.x = x0 + abre; } s.z = z0; s.t = y; s.k *= dentro ? 0.5 : b || y > topo - 0.004 ? 0.72 : 1;
  }, { us: [0, 0.02, ...faixa(0.09, 0.91, nu - 2), 0.98, 1], vs: aneis(alt, n), ...PANO, ...op.sup, m: 0, vira: !!dentro, fora: [0, 1, -0.2] });
}
