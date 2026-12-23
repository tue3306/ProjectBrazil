// Parques fechados: a Cidade Girassol (diversões, com montanha-russa em que se anda) e a Lagoa Doce (parque aquático, com toboágua). Cabem inteiros em um setor.
import { chaveNome, O, TAU, LIVRE_OU_PATIO } from './obra.js';
import { sangrar } from '../miudezas.js';
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const varios = (o, lista) => { for (const [t, x, z, r, ex] of lista) o.largar(t, x, z, r || 0, ex); };
const erguer = (o, l, tipo, x, z, w, d, frente, nome, ex = {}) => o.erguer({ tipo, x0: x, z0: z, w, d, frente, renda: 1, regiao: l.regiao, ...ex, nome: chaveNome(nome) }, { aceita: LIVRE_OU_PATIO, margem: 0 });
const mortos = (o, l, n) => { const s = o.sorteio; for (let k = 0; k < n; k++) { const x = l.x + s.inteiro(3, l.w - 4), z = l.z + s.inteiro(3, l.d - 4); if (o.largar('corpo', x, z, s.inteiro(0, 3), { estado: s.um(['gasto', 'podre', 'podre']) })) sangrar(o, x, z, s); } };
const tralha = (o, l, tipos, n) => { const s = o.sorteio; for (let k = 0; k < n; k++) o.largar(s.um(tipos), l.x + s.inteiro(1, l.w - 3), l.z + s.inteiro(1, l.d - 3), s.inteiro(0, 3)); };
/** Volta em retângulo, 2 m de largura, a partir do meio do lado de baixo: [[x, z, s, dx, dz], ...] com s em metros. */
function volta(x, z, w, d) {
  const c = []; let s = 0; const anda = (x0, z0, dx, dz, n) => { for (let i = 0; i < n; i++) c.push([x0 + dx * i, z0 + dz * i, s++, dx, dz]); };
  const m = w >> 1; anda(x + m, z + d - 2, 1, 0, w - m - 2); anda(x + w - 2, z + d - 2, 0, -1, d - 2); anda(x + w - 2, z, -1, 0, w - 2); anda(x, z, 0, 1, d - 2); anda(x, z + d - 2, 1, 0, m); return c;
}
/** Altura do trilho: estação, subida da corrente, a queda e três lombadas. A rampa nunca passa do degrau que se sobe a pé. */
function perfil(n) {
  const p = new Float64Array(n).fill(0.5), pontos = [[0, 0.5], [12, 0.5], [34, 11], [40, 11], [56, 1.8], [68, 6.8], [80, 2], [92, 5.4], [104, 1.6], [114, 3.4], [126, 6.2], [138, 1.4], [150, 4.6], [162, 0.5], [n, 0.5]];
  for (let i = 0; i < n; i++) { let k = 0; while (k < pontos.length - 2 && pontos[k + 1][0] <= i) k++; const [a, h0] = pontos[k], [b, h1] = pontos[k + 1]; p[i] = h0 + (h1 - h0) * lim((i - a) / (b - a || 1), 0, 1); } return p;
}
function montanhaRussa(o, x, z, w, d, base) {
  const s = o.sorteio, pl = o.planta, c = volta(x, z, w, d), p = perfil(c.length), feito = new Map();
  c.forEach(([a, b, n]) => { for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const ch = `${a + u},${b + v}`; if (!feito.has(ch)) feito.set(ch, [a + u, b + v, p[n], n]); } });
  for (const [a, b, h, n] of feito.values()) { if (n > 114 && n < 118) continue; if (h < 0.75) { o.chao(a, b, 'tabua', base + h); o.marcar(a, b, O.PISTA); } else pl.piso(a, b, 1, base + h, n % 3 ? 'tabua' : 'trilho'); } // o vão de três metros é onde a última volta terminou
  c.forEach(([a, b, n, dx, dz]) => { if (n % 5 || p[n] < 2.6) return; const t = p[n] > 7.4 ? 'poste' : 'pilar_madeira'; o.largar(t, a - dz * (dx ? 0 : 1) + (dx ? 0 : dz > 0 ? -1 : 3), b + (dx ? (dx > 0 ? 2 : -1) : 0)); if (p[n] < 7.4) o.largar(t, a, b); });
  const e = [x + (w >> 1), z + d - 2]; varios(o, [['cancela', e[0] - 3, e[1] + 3, 0, { aberta: true }], ['cabine_pedagio', e[0] - 7, e[1] + 3], ['bloqueio_policia', e[0] + 2, e[1] + 3], ['bilhete', e[0], e[1] + 4, 0, { textoId: 'mundo.bilhete.montanha' }]]);
  // o carrinho que saiu do trilho no vão e o que sobrou de quem ia nele
  const q = c[116] || c[0]; for (let n = 0; n < 5; n++) o.largar(s.um(['corpo', 'ossada', 'sapato_perdido', 'mochila_largada', 'entulho']), q[0] + s.inteiro(3, 8), q[1] + s.inteiro(-4, 4), s.inteiro(0, 3)); o.largar('gaiola_teleferico', q[0] + 4, q[1], 1, { quebrada: true }); pl.ponto('descoberta', q[0] + 5, q[1] + 2, 0, { cena: 'montanha_russa' });
}
/** Roda-gigante tombada: o eixo no meio e as gaiolas no lugar em que cada uma bateu. */
function rodaGigante(o, cx, cz) { const s = o.sorteio; o.largar('torre_energia', cx - 1, cz - 1); for (let n = 0; n < 10; n++) { const g = (n / 10) * TAU; o.largar('gaiola_teleferico', Math.round(cx + Math.sin(g) * 9), Math.round(cz + Math.cos(g) * 9), n % 4, { quebrada: s.chance(0.6), sangue: +s.n().toFixed(2) }); } for (let n = 0; n < 12; n++) o.largar(s.um(['vidro_quebrado', 'entulho', 'corpo', 'poca_sangue', 'sapato_perdido']), cx + s.inteiro(-9, 9), cz + s.inteiro(-9, 9), s.inteiro(0, 3)); }
function carrossel(o, cx, cz) { const h = o.h(cx, cz); for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) if (Math.hypot(a, b) < 6.3) o.chao(cx + a, cz + b, Math.hypot(a, b) < 5.2 ? 'tabua' : 'metal', h + 0.25); o.largar('estatua', cx, cz); for (let n = 0; n < 9; n++) { const g = (n / 9) * TAU; o.largar(n % 3 ? 'triciclo' : 'brinquedo_praca', Math.round(cx + Math.sin(g) * 4), Math.round(cz + Math.cos(g) * 4), n % 4); } o.largar('boneca_pano', cx + 1, cz + 2); }

export function parqueDiversoes(o, l) {
  const { x, z } = l, s = o.sorteio, base = o.h(x + 50, z + 50); o.patio(x, z, l.w, l.d, 'cimento', { falha: 0.3, outro: 'grama_seca' }); o.murar(x, z, l.w, l.d, { acab: 'amarelo_velho', portao: { ...o.porta, larg: 6 }, falhas: 0.06 });
  montanhaRussa(o, x + 30, z + 6, 68, 34, base); rodaGigante(o, x + 80, z + 62); carrossel(o, x + 52, z + 60);
  erguer(o, l, 'galpao', x + 5, z + 8, 18, 22, 2, 'Trem Fantasma', { estado: 'mofada' }); o.planta.ponto('ninho', x + 14, z + 18, 0, { tam: 8 }); erguer(o, l, 'restaurante', x + 5, z + 40, 16, 14, 1, 'Lanchonete do Girassol', { estado: 'saqueada' }); erguer(o, l, 'loja', x + 5, z + 62, 12, 12, 1, 'Brindes do Girassol', { estado: 'saqueada' });
  // carrinhos de batida: pista de chapa com mureta
  const h = o.h(x + 34, z + 78); for (let b = 0; b < 12; b++) for (let a = 0; a < 18; a++) o.chao(x + 28 + a, z + 74 + b, 'metal', h); o.murar(x + 28, z + 74, 18, 12, { tipo: 'mureta', acab: 'vinho_velho', portao: { lado: 0, pos: 8, larg: 3 }, falhas: 0.05 }); for (let n = 0; n < 9; n++) o.largar('triciclo', x + 30 + s.inteiro(0, 14), z + 76 + s.inteiro(0, 8), s.inteiro(0, 3), { quebrada: s.chance(0.5) });
  for (let n = 0; n < 7; n++) { o.largar('barraca_feira', x + 28 + n * 5, z + 47, 0, { quebrada: s.chance(0.4) }); o.largar(s.um(['boneca_pano', 'isopor', 'garrafas_vazias', 'caixote']), x + 29 + n * 5, z + 50); } for (let n = 0; n < 8; n++) o.largar('bandeirola', x + 26 + n * 7, z + 44, 0); for (let n = 0; n < 9; n++) o.largar(n % 2 ? 'banco_praca' : 'poste_ornamental', x + 25, z + 12 + n * 8, 1);
  varios(o, [['carrinho_feira', x + 64, z + 50], ['trailer_lanche', x + 60, z + 74, 0], ['orelhao', x + 24, z + 56], ['gerador', x + 24, z + 34], ['holofote', x + 66, z + 80], ['bilhete', x + 24, z + 58, 0, { textoId: 'mundo.bilhete.parque' }]]);
  tralha(o, l, ['balanco', 'lixeira', 'arbusto', 'capim', 'mato_rachadura', 'saco_lixo', 'boneca_pano', 'sapato_perdido', 'folhas_secas', 'lixo_solto', 'garrafas_vazias', 'mochila_largada', 'poca_sangue'], 170); mortos(o, l, 12);
  o.planta.ponto('horda', x + 55, z + 52, 0, { tam: 14 }); o.planta.ponto('descoberta', x + 52, z + 66, 0, { cena: 'parque' });
}

/** Bacia de piscina com borda; a água que sobrou é rasa e parada. */
function bacia(o, x, z, w, d, dentro, h) { for (let b = -1; b <= d; b++) for (let a = -1; a <= w; a++) { const f = dentro(a, b); if (!f) continue; const agua = f === 2; o.chao(x + a, z + b, agua ? 'agua_rasa' : 'azulejo_piso', agua ? h - 0.55 : h + 0.05); if (agua) o.marcar(x + a, z + b, O.AGUA); } }
/** Toboágua em ziguezague: escadaria de um lado, calha de azulejo descendo até a bacia. Dá para subir, e dá para escorregar para fora. */
function toboagua(o, x, z, base) {
  const pl = o.planta, topo = 9; for (let n = 0; n < 16; n++) for (let v = 0; v < 2; v++) { const h = 0.55 + n * 0.56; if (h < 0.8) o.chao(x + n, z + v, 'cimento', base + h); else pl.piso(x + n, z + v, 1, base + Math.min(topo, h), 'degrau_cimento'); }
  for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) pl.piso(x + 16 + a, z - 1 + b, 1, base + topo, 'laje'); for (const [a, b] of [[16, -1], [20, -1], [16, 3], [20, 3]]) o.largar('poste', x + a, z + b);
  let s = 0; const cel = []; const reta = (x0, z0, dx, dz, n) => { for (let i = 0; i < n; i++, s++) cel.push([x0 + dx * i, z0 + dz * i, s, dx, dz]); }; reta(x + 18, z + 4, 0, 1, 5); reta(x + 18, z + 9, -1, 0, 15); reta(x + 3, z + 9, 0, 1, 6); reta(x + 3, z + 15, 1, 0, 15);
  const n = cel.length, feito = new Set(); for (const [a, b, q, dx] of cel) { const h = topo - (topo - 0.7) * (q / (n - 1)); for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const c = `${a + u},${b + v}`; if (feito.has(c)) continue; feito.add(c); pl.piso(a + u, b + v, 1, base + h, 'azulejo_piso'); } if (q % 6 === 3 && h > 2.8) o.largar(h > 6 ? 'poste_madeira' : 'pilar_concreto', a + (dx ? 0 : 2), b + (dx ? 2 : 0)); }
  return [x + 18, z + 13];
}
export function parqueAquatico(o, l) {
  const { x, z } = l, s = o.sorteio, base = o.h(x + 34, z + 50); o.patio(x, z, l.w, l.d, 'pedra_portuguesa', { falha: 0.28, outro: 'grama_seca' }); o.murar(x, z, l.w, l.d, { acab: 'azul_velho', portao: { ...o.porta, larg: 5 }, falhas: 0.04 });
  const [px, pz] = toboagua(o, x + 30, z + 8, base); bacia(o, px, pz, 16, 10, (a, b) => (a < 0 || b < 0 || a >= 16 || b >= 10 ? 1 : 2), base);
  // rio lento em volta da ilha das crianças
  const cx = x + 26, cz = z + 62; bacia(o, cx - 18, cz - 12, 36, 24, (a, b) => { const e = Math.hypot((a - 17.5) / 18, (b - 11.5) / 12); return e > 1.06 ? 0 : e > 1 ? 1 : e > 0.72 ? 2 : e > 0.68 ? 1 : 0; }, base); for (let v = -13; v < -7; v++) for (let u = -1; u < 2; u++) o.chao(cx + u, cz + v, 'tabua', base + 0.1);
  varios(o, [['escorregador', cx - 6, cz - 3], ['brinquedo_praca', cx + 3, cz - 2], ['gangorra', cx - 3, cz + 3], ['guarda_sol', cx + 6, cz + 3], ['boneca_pano', cx, cz], ['corpo', cx + 1, cz + 3, 1, { estado: 'podre' }]]); o.planta.ponto('ninho', px + 8, pz + 5, 0, { tam: 6, umido: true }); o.planta.ponto('ninho', cx - 15, cz, 0, { tam: 5, umido: true });
  erguer(o, l, 'restaurante', x + 4, z + 6, 18, 14, 2, 'Bar Molhado', { estado: 'mofada' }); erguer(o, l, 'loja', x + 4, z + 26, 14, 12, 1, 'Boias e Toalhas', { estado: 'saqueada' });
  for (let n = 0; n < 26; n++) { const a = x + 48 + (n % 7) * 3, b = z + 56 + ((n / 7) | 0) * 6; o.largar('cadeira_praia', a, b, s.inteiro(0, 3)); if (n % 3 === 0) o.largar('guarda_sol', a + 1, b + 1, 0, { cor: s.um(['azul', 'amarela', 'vermelha', 'verde']) }); } for (let n = 0; n < 8; n++) { o.largar('coqueiro', x + 3 + n * 8, z + l.d - 4); o.largar('coqueiro', x + l.w - 4, z + 8 + n * 9); }
  for (let n = 0; n < 5; n++) if (o.o(px + 2 + n * 3, pz + 3 + (n % 3)) === O.AGUA) o.planta.objeto('corpo', px + 2 + n * 3, pz + 3 + (n % 3), 0, n % 4, { estado: 'podre', boiando: true }); varios(o, [['bomba_dagua', x + 24, z + 24], ['bilhete', x + 27, z + 6, 0, { textoId: 'mundo.bilhete.aquatico' }], ['chuveiro', x + 24, z + 42], ['chuveiro', x + 26, z + 42], ['carrinho_feira', x + 56, z + 50]]);
  tralha(o, l, ['cadeira_praia', 'lixeira', 'saco_lixo', 'mofo', 'arbusto', 'capim', 'mato_rachadura', 'sapato_perdido', 'garrafas_vazias', 'folhas_secas', 'samambaia', 'poca_sangue', 'isopor'], 130); mortos(o, l, 9); o.planta.ponto('horda', x + 40, z + 46, 0, { tam: 9 }); o.planta.ponto('descoberta', px + 8, pz - 2, 0, { cena: 'parque_aquatico' });
}
