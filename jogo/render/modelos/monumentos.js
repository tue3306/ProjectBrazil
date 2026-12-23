// Marcos do Planalto: catedral de colunas curvas, casa das leis (cúpula, bacia e torres), torre do eixo, ponte de arcos, estádio e palácio. Formas próprias.
import { Molde, Trama, TAU, sorteio, lim, mix, claro, tinta, rgb, fbm } from './_rua_formas.js';
import { anel } from '../../world/anel.js';
const CAL = '#cfcabb', CIM = '#a8a294', ESC = '#6d685c', FER = '#8b4a2c', VID = '#22343a';
const BR = { cor: CAL, sup: 'concreto', varia: 0.07 }, CI = { cor: CIM, sup: 'concreto', varia: 0.09 };
/** Mancha de chuva: escurece de cima para baixo em faixas, como concreto sem lavagem há anos. */
const lavar = (m, s, f = 0.3) => { const k = s.entre(0, 50), n = m.pos.length / 3; for (let i = 0; i < n; i++) { const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; const q = 1 - f * fbm(x * 0.55 + k, y * 0.09, z * 0.55); m.cor[i * 3] *= q; m.cor[i * 3 + 1] *= q * 0.985; m.cor[i * 3 + 2] *= q * 0.95; } return m; };
/** Face virada para o lado de n, seja qual for a ordem dos pontos. */
const virada = (t, pts, c, n) => { const [a, b, , d] = pts, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...q) || 1, certo = q[0] * n[0] + q[1] * n[1] + q[2] * n[2] >= 0; const f = certo ? 1 / l : -1 / l; t.face(certo ? pts : [...pts].reverse(), c, { n: [q[0] * f, q[1] * f, q[2] * f] }); };
/** Fita: seção retangular (l × e) que acompanha os pontos [x, y, z]; lado = vetor da largura em cada ponto. */
function fita(m, pts, larg, esp, op, lado) {
  const t = new Trama(), c = rgb(op.cor), P = (i) => pts[i], n = pts.length; const cs = []; for (let i = 0; i < n; i++) {
    const a = P(Math.max(0, i - 1)), b = P(Math.min(n - 1, i + 1)); let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; d = d.map((q) => q / l); const w = lado(i / (n - 1)); const e = [d[1] * w[2] - d[2] * w[1], d[2] * w[0] - d[0] * w[2], d[0] * w[1] - d[1] * w[0]]; const L = larg(i / (n - 1)) / 2, E = esp(i / (n - 1)) / 2, p = P(i);
    cs.push([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [0, 1, 2].map((q) => p[q] + w[q] * L * u + e[q] * E * v)));
  }
  const meio = (l) => [0, 1, 2].map((q) => l.reduce((x, y) => x + y[q], 0) / l.length), menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  for (let i = 0; i < n - 1; i++) for (let q = 0; q < 4; q++) { const r = (q + 1) % 4, f = [cs[i][q], cs[i + 1][q], cs[i + 1][r], cs[i][r]]; virada(t, f, claro(c, q % 2 ? 0.92 : 1), menos(meio(f), meio([...cs[i], ...cs[i + 1]]))); } virada(t, cs[0], claro(c, 0.8), menos(P(0), P(1))); virada(t, cs[n - 1], c, menos(P(n - 1), P(n - 2))); t.por(m, { sup: op.sup, rug: op.rug, metal: op.metal }); return m;
}
/** Uma das 16 colunas da Catedral do Cerrado: nasce no chão, afina, quase se junta às outras a 15 m e abre a mão para o céu. Leva junto o vitral do vão. */
export const CATEDRAL = { n: 16, raio: 13 };
function colunaCatedral(v) {
  const s = sorteio('catedral', v), m = new Molde(), g = new Molde(), l = anel(CATEDRAL.n, CATEDRAL.raio).find((q) => q.r === 0 && q.v === v % 4), cx = Math.cos(l.ang) * CATEDRAL.raio - l.dx, cz = Math.sin(l.ang) * CATEDRAL.raio - l.dz; // centro da nave visto da célula do pé
  const R = (t) => (t < 0.74 ? mix(CATEDRAL.raio, 3.4, Math.sin((t / 0.74) * Math.PI / 2)) : mix(3.4, 6.4, ((t - 0.74) / 0.26) ** 1.5)), Y = (t) => 21 * t; const ponto = (t, a = 0) => { const r = R(t), th = l.ang + a + t * 0.16; return [Math.cos(th) * r - cx, Y(t), Math.sin(th) * r - cz]; };
  const N = 16, pts = Array.from({ length: N + 1 }, (_, i) => ponto(i / N)); fita(m, pts, (t) => 0.5 + 0.34 * Math.sin(t * Math.PI), (t) => mix(1.7, 0.7, lim(t * 1.5)) * (t > 0.8 ? mix(1, 0.35, (t - 0.8) / 0.2) : 1), BR, (t) => { const th = l.ang + t * 0.16; return [-Math.sin(th), 0, Math.cos(th)]; });
  m.bloco(1.5, 0.35, 1.5, l.dx, 0, l.dz, { ...CI, ry: -l.ang, base: 0.3 }); const passo = TAU / CATEDRAL.n; // anel de amarração e vitral entre esta coluna e a próxima
  for (const t of [0.3, 0.52, 0.74]) m.vara(ponto(t), ponto(t, passo), t > 0.7 ? 0.22 : 0.1, { cor: CAL, sup: 'concreto', lados: 6 });
  const tr = new Trama(), cores = ['#2c5a7a', '#3f7f86', '#7a9a8c', '#c7b36a', '#7e3f35', '#2a4668']; for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) { if (s.chance(0.2 + (j < 2 ? 0.2 : 0))) continue; const t0 = 0.17 + (j / 9) * 0.57, t1 = 0.17 + ((j + 0.94) / 9) * 0.57, a0 = (i / 4) * passo + 0.012, a1 = ((i + 0.94) / 4) * passo; const f = [ponto(t0, a0), ponto(t0, a1), ponto(t1, a1), ponto(t1, a0)]; const n = [Math.cos(l.ang), 0.35, Math.sin(l.ang)]; virada(tr, f, claro(cores[(i + j * 2 + (v % 2)) % 6], s.entre(0.7, 1.15)), n); virada(tr, f, claro(cores[(i + j * 2 + (v % 2)) % 6], 0.6), n.map((q) => -q)); }
  tr.por(g, { sup: 'vidro', rug: 0.25, metal: 0 }); for (let i = 1; i < m.pos.length; i += 3) if (m.pos[i] < -0.12) m.pos[i] = -0.12; /* o pé é inclinado: sem isto a quina descia 59 cm na terra */ return [{ molde: lavar(m, s, 0.35), papel: 'corpo' }, { molde: g, papel: 'corpo' }];
}
function pontaCatedral() { const m = new Molde(); m.torno([[3.3, 0], [3.5, 0.25], [2.6, 0.5], [0.5, 0.7], [0.14, 1.2], [0.1, 6]], 0, 15.4, 0, { ...BR, lados: 16 }); m.caixa(1.9, 0.16, 0.16, 0, 20, 0, BR); return m; }
/** Torre dupla da Casa das Leis: cada lâmina é um objeto; a passarela no alto liga as duas. */
function torreLei(v) {
  const s = sorteio('torre_lei', v), m = new Molde(), H = 57, W = 8, D = 8.4, andar = 3.2, n = 17; m.bloco(W, 0.6, D, 0, 0, 0, { ...CI, base: 0.3 }); for (const x of [-1, 1]) m.bloco(0.45, H, D, x * (W / 2 - 0.22), 0, 0, BR); m.bloco(W - 0.8, H - 1.4, D - 0.7, 0, 0.6, 0, { cor: '#1d2a2e', sup: 'vidro', rug: 0.3, varia: 0.12 }); m.bloco(W, 1.6, D, 0, H - 1.6, 0, BR); m.bloco(3, 2.4, 3.6, 0.6, H, 0, CI); m.vara([0.6, H + 2.4, 0], [0.6, H + 8, 0], 0.07, { cor: ESC, sup: 'metal' });
  for (let k = 0; k < n; k++) for (const z of [-1, 1]) { const y = 2.2 + k * andar; m.caixa(W - 0.85, 0.5, 0.3, 0, y, z * (D / 2 - 0.2), { ...BR, varia: 0.12 }); for (let i = 0; i < 7; i++) { const x = -3 + i; if (s.chance(0.16)) m.caixa(0.86, 2.4, 0.06, x, y + 1.6, z * (D / 2 - 0.3), { cor: s.um(['#0c0f10', '#7f7a68', '#4a3a2c', '#0c0f10']), sup: 'liso', rug: 0.9 }); m.caixa(0.08, 2.7, 0.14, x + 0.5, y + 1.6, z * (D / 2 - 0.28), { cor: '#8f8a7c', sup: 'metal', rug: 0.7 }); } }
  const lz = v % 2 ? -1 : 1; for (const y of [28, 31.2]) m.caixa(3.4, 0.4, 2.6, 0, y, lz * (D / 2 + 1.2), BR); for (const x of [-1.6, 1.6]) m.caixa(0.12, 2.9, 2.6, x, 29.7, lz * (D / 2 + 1.2), { cor: VID, sup: 'vidro', rug: 0.3 }); return lavar(m, s, 0.4);
}
/** Cúpula do plenário velho: casca fechada, com faixa de respiro embaixo e rachadura. */
function cupula(v) { const s = sorteio('cupula', v), m = new Molde(); const p = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; p.push([Math.cos(a) * 10 + 0.02, Math.sin(a) * 5.6 + 0.9]); } m.torno([[10.4, 0], [10.4, 0.35], [9.5, 0.4], [9.5, 0.9]], 0, 0, 0, { cor: '#4a473f', sup: 'concreto', lados: 40 }); m.torno(p, 0, 0, 0, { ...BR, lados: 40 }); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; m.bloco(0.35, 0.95, 0.5, Math.cos(a) * 9.7, 0, Math.sin(a) * 9.7, { ...BR, ry: -a }); } return lavar(m, s, 0.45); }
/** Bacia do plenário novo: a mesma casca virada para o céu, cheia de água de chuva e lodo. */
function bacia(v) { const s = sorteio('bacia', v), m = new Molde(); m.torno([[5.4, 0], [5.6, 0.5], [8.4, 1.6], [11, 3.4], [12.4, 5.3], [12.6, 5.7], [12.1, 5.7], [10.6, 3.8], [8, 2.3], [4, 1.5], [0.05, 1.4]], 0, 0, 0, { ...BR, lados: 44 }); m.tubo(10.9, 10.9, 0.05, 0, 4.1, 0, { cor: '#29301d', sup: 'agua', rug: 0.12, lados: 40 }); return lavar(m, s, 0.45); }
/** Torre do Eixo: tripé de concreto, mirante e treliça até a ponta. */
function torreEixo() {
  const s = sorteio('torre_eixo', 1), m = new Molde(), fer = { cor: '#7f7468', sup: 'metal_enferrujado', rug: 0.7, metal: 0.5, lados: 5 }; for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI / 2, c = Math.cos(a), z = Math.sin(a); fita(m, [[c * 9, 0, z * 9], [c * 6.4, 5, z * 6.4], [c * 3.6, 10, z * 3.6], [c * 1.6, 14, z * 1.6]], () => 1.5, (t) => mix(2.4, 1.1, t), CI, () => [-z, 0, c]); } m.tubo(5.6, 4.4, 0.9, 0, 14.4, 0, { ...CI, lados: 6 }); m.tubo(5.4, 5.4, 2.6, 0, 16.2, 0, { cor: VID, sup: 'vidro', rug: 0.3, lados: 6 }); m.tubo(5.9, 5.9, 0.6, 0, 17.8, 0, { ...CI, lados: 6 }); m.tubo(1.4, 1.6, 14, 0, 7, 0, { ...CI, lados: 6 });
  const L = (y) => mix(3.1, 0.35, (y - 18) / 40); for (let k = 0; k < 13; k++) { const y0 = 18 + k * 3.1, y1 = y0 + 3.1, a = L(y0), b = L(y1), q = (r, i) => [Math.cos((i / 3) * TAU + 0.5) * r, Math.sin((i / 3) * TAU + 0.5) * r]; for (let i = 0; i < 3; i++) { const [ax, az] = q(a, i), [bx, bz] = q(b, i), [cx, cz] = q(b, i + 1), [dx, dz] = q(a, i + 1); m.vara([ax, y0, az], [bx, y1, bz], 0.14, fer); m.vara([ax, y0, az], [cx, y1, cz], 0.07, fer); m.vara([dx, y0, dz], [bx, y1, bz], 0.07, fer); m.vara([bx, y1, bz], [cx, y1, cz], 0.07, fer); } }
  m.tubo(1.7, 1.7, 0.3, 0, 37, 0, { ...CI, lados: 6 }); m.vara([0, 58, 0], [0, 68, 0], 0.12, { ...fer, cor: FER, r2: 0.04 }); return lavar(m, s, 0.3);
}
/** Trecho de 8 m do arco da ponte. São 15 por arco; o par do outro lado é o mesmo arco virado. O arco abre para fora e segura o tabuleiro por cabos. */
export const ARCO = { n: 15, passo: 8 };
function arcoPonte(v) {
  const m = new Molde(), H = 25, F = (t) => { const q = 4 * t * (1 - t); return [H * q ** 0.85 + 0.2, -(0.7 + 6.4 * q)]; }, i = v % ARCO.n, pts = []; for (let k = 0; k <= 4; k++) { const t = lim((i + k / 4) / ARCO.n, 0.0001, 0.9999), [y, z] = F(t); pts.push([(k / 4 - 0.5) * ARCO.passo, y - 0.4, z]); }
  fita(m, pts, () => 1.5, () => 1.15, { cor: '#c4c0b2', sup: 'concreto' }, () => [0, 0.25, 0.97]); for (const k of [0.25, 0.75]) { const [y, z] = F((i + k) / ARCO.n); if (y > 2.4) m.vara([(k - 0.5) * ARCO.passo, y - 0.9, z], [(k - 0.5) * ARCO.passo, 0.1, -0.3], 0.05, { cor: '#4b4a45', sup: 'metal', lados: 4 }); } return lavar(m, sorteio('arco', v), 0.35);
}
function pePonte() { const m = new Molde(); m.bloco(5, 1.2, 3, 0, -1.2, 0, CI); m.bloco(3.4, 5.6, 1.7, 0, -0.4, 0, { ...CI, base: 0.4 }); m.bloco(4.6, 0.6, 2.6, 0, 4.7, 0, CI); return lavar(m, sorteio('pe_ponte', 1), 0.5); }
/** Coluna do estádio com o pedaço da cobertura em anel que ela segura. */
export const ESTADIO = { n: 48, raio: 64 };
function colunaEstadio(v) {
  const l = anel(ESTADIO.n, ESTADIO.raio).find((q) => q.r === 0 && q.v === v % (ESTADIO.n / 4)), m = new Molde(), H = 21, c = Math.cos(l.ang), z = Math.sin(l.ang), ox = l.dx, oz = l.dz; m.tubo(0.42, 0.62, H, ox, H / 2, oz, { ...BR, lados: 10, base: 0.25 }); const meio = Math.PI / ESTADIO.n, R = ESTADIO.raio, cx = c * R - ox, cz = z * R - oz; const P = (r, a, y) => [Math.cos(l.ang + a) * r - cx, y, Math.sin(l.ang + a) * r - cz];
  const t = new Trama(), topo = rgb('#b9b4a5'), dentro = rgb('#7c776a'), r0 = R + 2.4, r1 = R - 9, y0 = H + 1.1, y1 = H - 0.5; virada(t, [P(r1, -meio, y1 + 0.3), P(r1, meio, y1 + 0.3), P(r0, meio, y0), P(r0, -meio, y0)], topo, [0, 1, 0]); virada(t, [P(r0, -meio, y0 - 1.1), P(r0, meio, y0 - 1.1), P(r1, meio, y1), P(r1, -meio, y1)], dentro, [0, -1, 0]); virada(t, [P(r0, -meio, y0), P(r0, meio, y0), P(r0, meio, y0 - 1.1), P(r0, -meio, y0 - 1.1)], topo, [c, 0, z]); virada(t, [P(r1, meio, y1 + 0.3), P(r1, -meio, y1 + 0.3), P(r1, -meio, y1), P(r1, meio, y1)], dentro, [-c, 0, -z]); t.por(m, { sup: 'concreto' }); return lavar(m, sorteio('estadio', v), 0.3);
}
/** Vão de 4 m da colunata do palácio: meia coluna em leque de cada lado e a laje fina por cima. */
function colunata(v) {
  const m = new Molde(), H = 6.6; for (const x of [-2, 2]) { const d = -Math.sign(x); const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8, a = Math.sin(t * Math.PI); pts.push([x + d * (0.12 + 1.35 * (1 - a) ** 1.6 * (t > 0.5 ? 1 : 0.55)), t * H, 0]); } fita(m, pts, () => 0.34, (t) => 0.24 + 0.2 * (1 - Math.sin(t * Math.PI)), BR, () => [0, 0, 1]); } m.bloco(4, 0.5, 3.6, 0, H, -1.2, BR); m.bloco(4, 0.14, 1, 0, 0, 0, CI); return lavar(m, sorteio('colunata', v), 0.35);
}
function peMonumento() { const m = new Molde(); m.bloco(1.1, 0.5, 1.1, 0, 0, 0, { ...CI, base: 0.4 }); return m; }
/** Cobertura de plataforma da rodoviária: laje fina num pilar só. */
function abrigoPlataforma(v) { const s = sorteio('abrigo_plat', v), m = new Molde(); m.bloco(0.5, 4.2, 0.9, 0, 0, 0, { ...CI, base: 0.35 }); m.bloco(3.6, 0.35, 5.98, 0, 4.2, 0, { cor: '#97917f', sup: 'concreto', varia: 0.1 }); m.bloco(1.4, 0.4, 5.98, 0, 3.8, 0, CI); m.caixa(1.5, 0.42, 0.08, 0, 3.4, 2.2, { cor: '#1f4d3a', sup: 'metal' }); return lavar(m, s, 0.45); }
void tinta;
/** Duas beiras de pedra em volta do espelho d'água redondo: escondem o dente das células. */
function bordaEspelho() { const m = new Molde(), P = { cor: '#c9c3b2', sup: 'marmore', lados: 88, varia: 0.05 }; for (const [a, b] of [[14.05, 15.5], [17.45, 18.95]]) m.torno([[a, -0.4], [a, 0.05], [b, 0.05], [b, -0.4], [a, -0.4]], -0.5, 0, -0.5, P); return m; }
export const MODELOS = { borda_espelho: bordaEspelho, coluna_catedral: colunaCatedral, ponta_catedral: pontaCatedral, torre_lei: torreLei, cupula_lei: cupula, bacia_lei: bacia, torre_eixo: torreEixo, arco_ponte: arcoPonte, pe_ponte: pePonte, coluna_estadio: colunaEstadio, colunata_palacio: colunata, pe_monumento: peMonumento, abrigo_plataforma: abrigoPlataforma };
export const VARIANTES = { borda_espelho: 1, ponta_catedral: 1, cupula_lei: 1, bacia_lei: 1, torre_eixo: 1, pe_ponte: 1, pe_monumento: 1, coluna_catedral: CATEDRAL.n / 4, torre_lei: 2, arco_ponte: ARCO.n, coluna_estadio: ESTADIO.n / 4, colunata_palacio: 3, abrigo_plataforma: 2 };
