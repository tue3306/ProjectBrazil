// Forma do mundo das coisas de casa: o mesmo desenho da foto, enxugado até caber no orçamento de triângulos, e com estampa só onde ela aparece de longe.
import { Peca, T } from './casa_pecas.js';
import { FINO } from '../fino.js';
/** Estampa que só vale a pena na foto. No mundo vira a cor média dela, ou outra estampa que já está na folha. */
const SO_FOTO = {
  'c:lado_branco': '#cfc8b6', 'c:lado_cobertor': '#6a1f18', 'c:lado_jornal': '#b9ae94', 'c:lado_lencol': '#d9d2c4', 'c:lado_toalha': '#186a6e', 'c:rolo_espuma': '#2a5fae', 'c:rolo_gaze': '#cfc6b0', 'c:rolo_papel': '#e2ddd0', 'c:rolo_saco': '#8a7650', 'c:rolo_sujo': '#9a865c',
  'c:miudo': '#e4e0d2', 'c:tag_casa': '#c4281c', 'c:tag_zelador': '#e6b024', 'c:rex': '#d0a450', 'c:couro_verm': '#a82e18', 'c:tartaruga': '#8a431a', 'c:cartela_costas': '#b4bcbc', 'c:absorvente': '#f4f1ea', 'c:nota': '#a8c090', 'c:identidade': '#b8d0c0', 'c:etq_praia': '#5ab0c0', 'c:etq_serra': '#c07a3a', 'c:etq_fragil': '#c4241a', 'c:isopor': '#dfe2dc', 'c:isopor_frente': '#dfe2dc',
  'c:pelucia': '#a8703a', 'c:pelucia_clara': '#dcc294', 'c:meia_listra': 'c:vestido', 'c:termo_visor': '#b8c48a', 'c:oficina': '#a81a10', 'c:chave_carro': '#26282c', 'c:lixa': '#5a3a24', 'c:manometro': '#e6e2d4', 'c:altofalante': '#1b1c1f', 'c:carvao_moido': '#1a1817', 'c:areia': '#c4a874', 'c:cascalho': '#8a8478', 'c:bermuda': '#34608c', 'c:fralda_pano': '#ebe8de', 'c:sutura': '#dfe4e4', 'c:campo': '#37908a', 'c:tabua': '#c4975a', 'c:espuma': '#2a5fae',
  'c:perfume': '#efe2c2', 'c:espelho': '#a8c0c8', 'c:lencos:lado': '#4a98c4', 'c:lencos:topo': '#5fb0d8', 'c:filtro_vela:lado': '#d9d4c4', 'c:filtro_vela:topo': '#d9d4c4', 'c:gaze': '#e6dfcc', 'c:papel_hig': '#f0ece2', 'c:estopa': '#a8824c', 'c:pasta': '#e9e6de', 'c:tecla': '#d9d4c4', 'c:topo_carvao': '#1a1817',
};
/** Tira os pontos que quase não mudam o contorno (Douglas-Peucker). */
function poucos(P, tol) { if (P.length < 3 || !tol) return P; const a = P[0], b = P.at(-1), n = a.length, d = b.map((x, i) => x - a[i]), L2 = d.reduce((s, x) => s + x * x, 0); let pior = 0, k = 0; for (let i = 1; i < P.length - 1; i++) { const t = L2 ? Math.max(0, Math.min(1, P[i].reduce((s, x, j) => s + (x - a[j]) * d[j], 0) / L2)) : 0; let q = 0; for (let j = 0; j < n; j++) q += (P[i][j] - a[j] - d[j] * t) ** 2; if (q > pior) { pior = q; k = i; } } return Math.sqrt(pior) > tol ? [...poucos(P.slice(0, k + 1), tol).slice(0, -1), ...poucos(P.slice(k), tol)] : [a, b]; }
const LADOS = [99, 13, 11, 9, 8, 7, 6], TRIPA = [99, 9, 8, 6, 5, 5, 4], TOL = [0, 0.004, 0.007, 0.011, 0.016, 0.022, 0.03], TRAMA = [1, 0.8, 0.65, 0.52, 0.42, 0.34, 0.28], CORTE = [0, 0.02, 0.035, 0.05, 0.065, 0.08, 0.095], QUINA = [0, 0.012, 0.02, 0.035, 0.05, 0.08, 0.2];
class Leve extends Peca {
  constructor(semente, nivel, tam, seco) { super(semente, 0); Object.assign(this, { nivel, tam, seco }); }
  peca(geo, x, y, z, op = {}) {
    if (op.vidro) return this; if (this.nivel) { geo.boundingBox || geo.computeBoundingBox(); const s = op.s ?? 1, k = Array.isArray(s) ? s : [s, s, s], b = geo.boundingBox, e = this.pilha.at(-1).getMaxScaleOnAxis(); if (Math.hypot((b.max.x - b.min.x) * k[0], (b.max.y - b.min.y) * k[1], (b.max.z - b.min.z) * k[2]) * e < CORTE[this.nivel] * this.tam) return this; }
    const t = op.estampa && SO_FOTO[op.estampa]; if (t) op = t[0] === '#' ? { ...op, cor: t, estampa: undefined } : { ...op, estampa: t }; if (this.seco && op.estampa) op = { ...op, estampa: undefined }; return super.peca(geo, x, y, z, op);
  }
  menos(op, tabela, padrao) { return this.nivel ? { ...op, lados: Math.min(op.lados || padrao, tabela[this.nivel]) } : op; }
  torno(P, x, y, z, op = {}) { return super.torno(poucos(P, TOL[this.nivel] * this.tam), x, y, z, (op.lados || 14) > 6 ? this.menos(op, LADOS, 14) : op); }
  tubo(a, b, h, x, y, z, op = {}) { return super.tubo(a, b, h, x, y, z, this.menos(op, Math.max(a, b) < this.tam * 0.04 ? TRIPA : LADOS, 12)); }
  bola(r, x, y, z, op = {}) { const c = op.estampa && SO_FOTO[op.estampa]; if (c?.[0] === '#') op = { ...op, cor: c, estampa: undefined }; return super.bola(r, x, y, z, r < this.tam * 0.05 && this.nivel > 1 && !op.estampa ? { ...op, lados: 6 } : op.estampa ? { ...op, lados: Math.max(7, this.menos(op, LADOS, 12).lados || 12) } : this.menos(op, LADOS, 12)); }
  fio(P, r, op = {}) { return this.linha('fio', P, r, op, 4); }
  tripa(P, r, op = {}) { return this.linha('tripa', P, r, op, 6); }
  /** Curva com menos pontos: a grossura vai junto, para não perder a cintura. */
  linha(nome, P, r, op, padrao) { const v = Array.isArray(r) && r.length === P.length; let Q = P, R = r; if (this.nivel) { const J = poucos(P.map((p, i) => [...p, ...(v ? [].concat(r[i]).length > 1 ? r[i] : [r[i], r[i]] : [0, 0])]), TOL[this.nivel] * this.tam); Q = J.map((p) => p.slice(0, 3)); if (v) R = J.map((p) => p.slice(3)); if (Q.length === 2 && !v) R = r; } return super[nome](Q, R, this.menos(op, nome === 'fio' ? [99, 4, 3, 3, 3, 3, 3] : TRIPA, padrao)); }
  pano(a, b, fn, op) { if (op?.rigido) return super.pano(a, b, fn, op); const f = TRAMA[this.nivel], m = (n) => Math.max(Math.min(n, 2), Math.round(n * f)); return super.pano(m(a), m(b), fn, op); }
  chapa(P, prof, x, y, z, op = {}) { return super.chapa(poucos(P, TOL[this.nivel] * this.tam * 0.6), prof, x, y, z, this.nivel > 1 ? { ...op, chanfro: 0 } : op); }
  q(w, h, d, x, y, z, op = {}) { return (op.k ?? 0.014) < QUINA[this.nivel] * this.tam ? this.caixa(w, h, d, x, y + h / 2, z, { base: 0.14, ...op }) : super.q(w, h, d, x, y, z, op); }
  pedra(r, x, y, z, op = {}) { return super.pedra(r, x, y, z, this.nivel > 1 ? { ...op, detalhe: Math.min(op.detalhe ?? 1, this.nivel > 3 ? 0 : 1) } : op); }
  almofada(w, h, d, x, y, z, op = {}) { return super.almofada(w, h, d, x, y, z, { ...op, n: Math.min(op.n || 5, [9, 5, 4, 4, 3, 3, 3][this.nivel]) }); }
}
/** Embrulha cada item: na foto passa direto; no mundo procura o menor corte que cabe no orçamento (miudeza 420, resto 900) e desenha com ele. */
export function aliviar(itens) {
  return Object.fromEntries(Object.entries(itens).map(([id, fn]) => { let nivel, tam; return [id, (m) => {
    if (FINO.liga) return fn(m); if (nivel === undefined) { const conta = (n, t) => { const k = new Leve(m.semente ?? 1, n, t, true); fn(k); return k; }; const cheio = conta(0, 1), b = new T.Box3().setFromArray(cheio.pos), s = b.getSize(new T.Vector3()); tam = Math.max(s.x, s.y, s.z); const alvo = tam < 0.13 ? 420 : 900; let n = 0, k = cheio; while (k.ind.length / 3 > alvo && n < 6) k = conta(++n, tam); nivel = n; }
    if (!m.pos.length) m.separado = true; /* o desenho já deixa folga entre as faces; o separador do Molde empurraria a caixa por cima do impresso */ const antes = Object.getPrototypeOf(m); Object.setPrototypeOf(m, Leve.prototype); Object.assign(m, { nivel, tam, seco: false }); try { fn(m); } finally { Object.setPrototypeOf(m, antes); }
  }]; }));
}
