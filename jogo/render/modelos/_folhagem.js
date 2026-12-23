// Copa de folha desenhada: cada cartão é um raminho recortado de texturas_folha.js. Com duas ou quatro faces se vê uma dúzia de folhas ou flores.
// A luz da copa vem da forma inteira (normal de dentro para fora), nunca do cartão: assim ela tem volume e não pisca quando o vento bate.
import { T } from '../pecas.js';
import { SUP } from '../superficies.js';
import { TAU, mix, suave, rgb, claro, soma, norma, cruz } from './_rua_formas.js';
export const CARTAO = 300;   // somado ao número da superfície: material.js lê o lugar no desenho em aux.yz
const SECAS = ['#4d3a24', '#5b4a2b', '#3a2c1d'];

export class Folhagem {
  constructor() { this.p = []; this.n = []; this.c = []; this.x = []; this.s = []; this.i = []; }
  ponto(p, n, c, u, v, sup) { this.p.push(...p); this.n.push(...n); this.c.push(...c); this.x.push(u, v); this.s.push(sup); return this.s.length - 1; }
  /** Um cartão. pe = onde o raminho nasce, g = para onde a ponta vai, l = lado, N = normal da copa ali, compr e larg em metros, verga = quanto a ponta desce. */
  cartao(pe, g, l, N, compr, larg, cor, desenho, { verga = 0, pe_ = 0.6, ponta = 1.12, vira = false } = {}) {
    const sup = CARTAO + SUP[desenho], w = larg / 2, linhas = verga ? [0, 0.52, 1] : [0, 1]; let ant = null;
    for (const t of linhas) { const m = soma(soma(pe, g, compr * t), [0, -1, 0], verga * compr * t * t); const c = claro(cor, mix(pe_, ponta, t)); const a = this.ponto(soma(m, l, -w), N, c, vira ? 0.995 : 0.005, 0.99 - t * 0.98, sup), b = this.ponto(soma(m, l, w), N, c, vira ? 0.005 : 0.995, 0.99 - t * 0.98, sup); if (ant) this.i.push(ant[0], ant[1], b, ant[0], b, a); ant = [a, b]; }
  }
  /** Copia para o Molde, na transformação em que ele está. */
  por(m, { rug = 0.8, exposto = 1 } = {}) {
    const mt = m.pilha.at(-1), n3 = new T.Matrix3().getNormalMatrix(mt), a = m.pos.length / 3, v = new T.Vector3(); m.ini?.push(m.ind.length);
    for (let k = 0; k < this.s.length; k++) { v.fromArray(this.p, k * 3).applyMatrix4(mt); m.pos.push(v.x, v.y, v.z); v.fromArray(this.n, k * 3).applyMatrix3(n3).normalize(); m.nor.push(v.x, v.y, v.z); m.cor.push(this.c[k * 3], this.c[k * 3 + 1], this.c[k * 3 + 2]); m.sup.push(this.s[k]); m.aux.push(rug, this.x[k * 2], this.x[k * 2 + 1], exposto); }
    for (const q of this.i) m.ind.push(q + a); return m;
  }
}
/** Um tufo de copa em volta de c, com raios r. n = cartões, tam = comprimento do raminho, larg = largura sobre comprimento, desenho = folha_ramo, folha_miuda ou flor_cacho,
    mortas = fração parda, caida = quanto a ponta desce, de = até onde desce o tufo (-1 a bola inteira), centro = meio da árvore (a luz segue a copa toda), dentro = fração de cartões no miolo escuro. */
export function tufo(f, c, r, s, { n = 14, tam = 0.5, larg = 0.86, desenho = 'folha_ramo', cores = ['#4a5a2a'], mortas = 0.08, corMorta = SECAS, caida = 0.4, de = -0.45, centro = null, dentro = 0.36, verga = 0.16, fundo = 0.42, luz = 1 } = {}) {
  r = Array.isArray(r) ? r : [r, r * 0.8, r]; const meio = centro ? norma([c[0] - centro[0], (c[1] - centro[1]) * 0.8, c[2] - centro[2]]) : [0, 0, 0];
  for (let k = 0; k < n; k++) {
    const miolo = k < n * dentro, y = s.entre(de, 1), a = k * 2.39996 + s.entre(-0.5, 0.5), q = Math.sqrt(1 - Math.min(1, y * y)), d = [Math.cos(a) * q, y, Math.sin(a) * q], e = miolo ? s.entre(0.2, 0.5) : s.entre(0.62, 0.98); const p = [c[0] + d[0] * r[0] * e, c[1] + d[1] * r[1] * e, c[2] + d[2] * r[2] * e];
    const g = norma([d[0] + s.entre(-0.75, 0.75), d[1] * 0.45 + 0.1 - caida * s.entre(0.1, 1.1), d[2] + s.entre(-0.75, 0.75)]), olha = norma([d[0] * 0.7 + s.entre(-0.45, 0.45), Math.abs(d[1]) * 0.6 + 0.75, d[2] * 0.7 + s.entre(-0.45, 0.45)]); const l = norma(cruz(g, olha)), N = norma([d[0] * 0.75 + meio[0] * 0.7, d[1] * 0.75 + meio[1] * 0.7 + 0.28, d[2] * 0.75 + meio[2] * 0.7]);
    const L = tam * s.entre(0.78, 1.22) * (miolo ? 1.12 : 1), morta = s.chance(miolo ? mortas * 0.4 : mortas), tom = (miolo ? fundo : mix(0.7, 1.12, suave(-0.7, 0.8, y + meio[1] * 0.4))) * s.entre(0.84, 1.16) * luz;
    let cor = claro(rgb(s.um(morta ? corMorta : cores)), tom); if (!morta && desenho !== 'flor_cacho') cor = [cor[0] * 0.7, cor[1] * 0.88, cor[2] * 0.9]; /* o sol da tarde já puxa tudo para o amarelo */
    f.cartao(soma(p, g, -L * 0.42), g, l, N, L, L * larg, cor, desenho, { verga: miolo ? 0 : verga, vira: s.chance(0.5) });
  }
}
/** Folhas ou pétalas caídas: cartões deitados, mais juntos perto do tronco. */
export function tapete(f, raio, n, s, cores, { tam = 1.05, y = 0.014, luz = 0.72 } = {}) {
  for (let k = 0; k < n; k++) { const a = k * 2.39996 + s.entre(-0.4, 0.4), d = raio * Math.sqrt((k + 0.3) / n) * s.entre(0.75, 1.1), g = s.entre(0, TAU), L = tam * s.entre(0.8, 1.25), gx = Math.cos(g), gz = Math.sin(g), h = y + k * 0.0022; f.cartao([Math.cos(a) * d - gx * L / 2, h, Math.sin(a) * d - gz * L / 2], [gx, 0, gz], [-gz, 0, gx], [0, 1, 0], L, L, claro(rgb(s.um(cores)), s.entre(0.72, 1.1) * luz), 'folha_tapete', { pe_: 1, ponta: 1, vira: s.chance(0.5) }); }
}
