// Canteiro: a caneta das regiões com memória do que já ocupa cada célula. Garante que miudeza nenhuma tampe porta, escada ou beco.
import { TAM, AREA, DX, DZ, OPOSTO, PAREDE, PAREDES, PISO, PE_DIREITO, DEGRAU } from '../tabelas.js';
import { levantar } from './predios.js';
/** r (quartos de volta) de um objeto cuja frente olha para o lado l. */
export const DE_FRENTE = [2, 1, 0, 3];
const AN = PAREDES.map((p) => p.anda), ENCOSTA = PAREDES.map((p) => !p.anda && p.alt >= 2.2);
const RX = [0, 1, 1, 1, 0, -1, -1, -1], RZ = [-1, -1, 0, 1, 1, 1, 0, -1]; // volta completa em torno da célula: N, NE, L, SE, S, SO, O, NO

export class Canteiro {
  constructor({ ctx, planta, terreno, sorteio, minha, sx, sz }) {
    Object.assign(this, { ctx, planta, terreno, s: sorteio, minha, sx, sz, moveis: ctx.dados.moveis, setor: planta.s, x0: sx * TAM, z0: sz * TAM });
    this.oc = {}; this.res = {}; this.vistos = 0; this.portas = []; this.meu = new Uint8Array(AREA); this.nItem = 0; this.cenas = []; this.caixas = new Set();
    for (let z = 0; z < TAM; z++) for (let x = 0; x < TAM; x++) if (minha(this.x0 + x, this.z0 + z)) this.meu[z * TAM + x] = 1;
  }
  i(x, z) { const a = x - this.x0, b = z - this.z0; return a >= 0 && b >= 0 && a < TAM && b < TAM ? b * TAM + a : -1; }
  /** A célula é desta região e está neste setor? */
  dono(x, z) { const i = this.i(x, z); return i >= 0 && this.meu[i] === 1; }
  alt(x, z, k = 0) { const i = this.i(x, z), c = this.setor.camadas[k]; return i < 0 || !c ? NaN : c.altura[i]; }
  dentroDeCasa(x, z, k = 0) { const i = this.i(x, z), c = this.setor.camadas[k]; return i >= 0 && !!c && c.comodo[i] > 0; }
  camadaDe(m, k) { return (m[k] ??= new Uint8Array(AREA)); }
  /** 0 livre, 1 coisa baixa ou mole, 2 sólido */
  ocupado(x, z, k = 0) { const i = this.i(x, z); return i < 0 ? 2 : this.oc[k]?.[i] || 0; }
  reservado(x, z, k = 0) { const i = this.i(x, z); return i < 0 ? 1 : this.res[k]?.[i] || 0; }
  reservar(x, z, k = 0, w = 1, d = 1) { const r = this.camadaDe(this.res, k); for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const i = this.i(x + a, z + b); if (i >= 0) r[i] = 1; } }
  ocupar(x, z, k, w, d, v = 2) { const o = this.camadaDe(this.oc, k); for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const i = this.i(x + a, z + b); if (i >= 0 && o[i] < v) o[i] = v; } }
  tam(tipo, r = 0) { const t = this.moveis[tipo]?.tam; if (!t) throw new Error(`Não existe em moveis.json: ${tipo}`); return r % 2 ? [t[1], t[0]] : t; }
  /** Anota os objetos que outros (levantar, Planta) puseram. */
  sincronizar() {
    const l = this.setor.objetos;
    for (; this.vistos < l.length; this.vistos++) {
      const o = l[this.vistos]; const m = this.moveis[o.tipo];
      if (o.lado !== undefined) { if (m.marcas?.includes('porta')) { this.portas.push(o); this.reservar(o.x, o.z, o.k); for (let q = -2; q <= 8; q++) { const h = this.alt(o.x + DX[o.lado], o.z + DZ[o.lado], q); if (Math.abs(h - this.alt(o.x, o.z, o.k)) <= DEGRAU) this.reservar(o.x + DX[o.lado], o.z + DZ[o.lado], q); } } continue; }
      if (o.tipo === 'caixa_dagua') this.caixas.add(`${o.x},${o.z},${o.k}`); const [w, d] = this.tam(o.tipo, o.r); this.ocupar(o.x, o.z, o.k, w, d, m.solido ? 2 : 1);
    }
  }
  /** Parede entre a célula e o vizinho daquele lado, vista de qualquer dos dois (índice em PAREDES). */
  parede(x, z, k, lado) { const p = this.planta; return p.qualParede(x, z, k, lado) || p.qualParede(x + DX[lado], z + DZ[lado], k, OPOSTO[lado]); }
  /** Lado com parede alta para encostar coisa, ou -1. Paredes de casas mais altas ou mais baixas também servem. */
  encosto(x, z, k = 0) {
    const h = this.alt(x, z, k), ini = this.s.inteiro(0, 3);
    for (let n = 0; n < 4; n++) { const l = (ini + n) % 4; if (this.temParede(x, z, k, l, h)) return l; } return -1;
  }
  temParede(x, z, k, l, h = this.alt(x, z, k)) {
    if (ENCOSTA[this.planta.qualParede(x, z, k, l)]) return true; const nx = x + DX[l], nz = z + DZ[l], i = this.i(nx, nz); if (i < 0) return false;
    if (k === 0 && this.setor.camadas[0].altura[i] - h > 2.2) return true;
    for (const [, c] of this.planta.lista()) { if (Math.abs(c.altura[i] - h) < 1.3 && ENCOSTA[(c.parede[i] >> (OPOSTO[l] * 4)) & 15]) return true; } return false;
  }
  /** A pé, dá para ir da célula ao vizinho nesta camada ou em outra da mesma altura? Devolve a camada ou -9. */
  vai(x, z, k, l, h = this.alt(x, z, k)) {
    const nx = x + DX[l], nz = z + DZ[l], i = this.i(nx, nz); if (i < 0) return -9; if (!AN[this.planta.qualParede(x, z, k, l)]) return -9;
    for (const [q, c] of this.planta.lista()) { if (Math.abs(c.altura[i] - h) > DEGRAU) continue; return AN[(c.parede[i] >> (OPOSTO[l] * 4)) & 15] && (this.oc[q]?.[i] || 0) < 2 ? q : -9; } return -9;
  }
  /** Pôr algo sólido aqui separa quem está de um lado de quem está do outro? (teste local: os vizinhos por onde se passa continuam ligados pela volta) */
  separa(x, z, k) {
    const h = this.alt(x, z, k), ab = SEP, cs = this.planta.lista(); let n = 0;
    for (let v = 0; v < 8; v++) { const nx = x + RX[v], nz = z + RZ[v], i = this.i(nx, nz); ab[v] = 0; if (i < 0) continue; for (let e = 0; e < cs.length; e++) if (Math.abs(cs[e][1].altura[i] - h) <= 1.6 && (this.oc[cs[e][0]]?.[i] || 0) < 2) { ab[v] = 1; break; } }
    const reta = [this.vai(x, z, k, 0) > -9, this.vai(x, z, k, 1) > -9, this.vai(x, z, k, 2) > -9, this.vai(x, z, k, 3) > -9]; for (let l = 0; l < 4; l++) if (reta[l]) n++; if (n < 2) return n === 1 && this.reservado(x, z, k) === 1;
    let inicio = 0; while (!reta[inicio]) inicio++; let grupos = 1, ligado = true; // anda pela volta a partir do primeiro lado aberto
    for (let p = 1; p < 4; p++) { const l0 = (inicio + p - 1) % 4, l = (inicio + p) % 4; const quina = ab[(l0 * 2 + 1) % 8]; ligado = ligado && ab[l0 * 2] === 1 && quina === 1 && ab[l * 2] === 1; if (reta[l]) { if (!ligado) grupos++; ligado = true; } }
    if (grupos > 1) { const ul = (inicio + 3) % 4; if (reta[ul] && ab[(ul * 2 + 1) % 8] && ab[inicio * 2]) grupos--; } return grupos > 1;
  }
  /** Põe um objeto se couber sem tampar passagem. Devolve o objeto ou null. modo: { sobre: aceita coisa mole embaixo, livre: não testa passagem } */
  por(tipo, x, z, k = 0, r = 0, extra = {}, modo = {}) {
    r = ((r % 4) + 4) % 4; const m = this.moveis[tipo]; const [w, d] = this.tam(tipo, r); const h = this.alt(x, z, k); if (Number.isNaN(h)) return null; const oc = this.camadaDe(this.oc, k), c = this.setor.camadas[k]; const comodo = c.comodo[this.i(x, z)];
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) {
      const i = this.i(x + a, z + b); if (i < 0 || !this.meu[i] || !(Math.abs(c.altura[i] - h) <= 0.35) || c.comodo[i] !== comodo) return null; if (oc[i] >= (m.solido ? 2 : modo.sobre ? 2 : 1)) return null; if (m.solido && this.res[k]?.[i]) return null;
      if (a && !AN[(c.parede[i] >> 12) & 15]) return null; if (b && !AN[c.parede[i] & 15]) return null; if (a < w - 1 && !AN[(c.parede[i] >> 4) & 15]) return null; if (b < d - 1 && !AN[(c.parede[i] >> 8) & 15]) return null;
    }
    if (m.solido && !modo.livre) for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const i = this.i(x + a, z + b); if (this.separa(x + a, z + b, k)) { for (let q = 0; q < b * w + a; q++) oc[this.i(x + (q % w), z + ((q / w) | 0))] = 0; return null; } oc[i] = 2; }
    this.ocupar(x, z, k, w, d, m.solido ? 2 : 1); const o = this.planta.objeto(tipo, x, z, k, r, extra); this.vistos = this.setor.objetos.length; return o;
  }
  /** Encosta na parede, de costas para ela. */
  encostar(tipo, x, z, k = 0, extra = {}, modo) { const l = this.encosto(x, z, k); return l < 0 ? null : this.por(tipo, x, z, k, DE_FRENTE[OPOSTO[l]], extra, modo); }
  /** Papel, grafite ou aviso preso na parede daquele lado. */
  cartaz(x, z, k, lado, textoId, extra = {}) { return this.temParede(x, z, k, lado) ? this.por('cartaz', x, z, k, DE_FRENTE[OPOSTO[lado]], { textoId, preso: lado, ...extra }, { sobre: true }) : null; }
  item(tipo, x, z, k = 0, extra = {}) { if (!this.ctx.dados.itens[tipo] || this.dentroDeCasa(x, z, k) || this.ocupado(x, z, k) === 2) return null; const id = `g${this.sx}_${this.sz}_${++this.nItem}`; return this.por('item_chao', x, z, k, this.s.inteiro(0, 3), { item: { id, tipo, qtd: 1, cond: +this.s.entre(0.3, 0.9).toFixed(2), nasc: 0, umid: 0, ...extra }, dx: +this.s.entre(-0.3, 0.3).toFixed(2), dz: +this.s.entre(-0.3, 0.3).toFixed(2) }, { sobre: true }); }
  bilhete(x, z, k, textoId) { return this.por('bilhete', x, z, k, this.s.inteiro(0, 3), { textoId }, { sobre: true }); }
  /** Veículo parado: ocupa o chão e entra na conta de não fechar a rua. */
  veiculo(modelo, x, z, ang, estado = 'abandonado', extra = {}) {
    const [L, A] = VEIC[modelo] || [4, 2]; const deitado = Math.abs(Math.sin(ang)) > 0.7; const w = deitado ? L : A, d = deitado ? A : L; const a0 = Math.round(x - w / 2), b0 = Math.round(z - d / 2); const h = this.alt(a0, b0); const marcadas = [];
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const v = this.alt(a0 + a, b0 + b); if (!this.dono(a0 + a, b0 + b) || !(Math.abs(v - h) < 0.9) || this.ocupado(a0 + a, b0 + b) || this.reservado(a0 + a, b0 + b) || this.dentroDeCasa(a0 + a, b0 + b)) return null; }
    const oc = this.camadaDe(this.oc, 0); for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { if (this.separa(a0 + a, b0 + b, 0)) { for (const i of marcadas) oc[i] = 0; return null; } const i = this.i(a0 + a, b0 + b); oc[i] = 2; marcadas.push(i); }
    const p = { tipo: 'veiculo', modelo, ang, estado, ...extra }; this.planta.ponto('veiculo', a0 + w / 2, b0 + d / 2, 0, p); return p;
  }
  ponto(tipo, x, z, k = 0, extra = {}) { this.planta.ponto(tipo, x, z, k, extra); }
  /** Prédio da equipe de prédios, já anotado aqui. */
  levantar(pedido) { const p = levantar(this.planta, pedido, this.s); this.sincronizar(); return p; }
  /** Abre uma porta na parede de fora: a célula de dentro fica livre. */
  abrirPorta(x, z, k, lado, tipo = 'porta_madeira', extra = {}) {
    const objs = this.setor.objetos; for (let n = objs.length - 1; n >= 0; n--) { const o = objs[n]; if (o.k !== k) continue; if (o.lado !== undefined) { if (o.x === x && o.z === z && o.lado === lado) { objs.splice(n, 1); this.vistos--; } continue; } const m = this.moveis[o.tipo]; if (!m.solido) continue; const [w, d] = this.tam(o.tipo, o.r); if (x >= o.x && x < o.x + w && z >= o.z && z < o.z + d) { objs.splice(n, 1); this.vistos--; const oc = this.camadaDe(this.oc, k); for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const i = this.i(o.x + a, o.z + b); if (i >= 0) oc[i] = 0; } } }
    const o = this.planta.porta(x, z, k, lado, tipo, extra); this.sincronizar(); return o;
  }
  /** Pinta o chão sem mexer na altura. */
  pintar(x, z, piso, k = 0) { const i = this.i(x, z), c = this.setor.camadas[k]; if (i >= 0 && c && this.meu[i] && !Number.isNaN(c.altura[i]) && !c.comodo[i]) c.piso[i] = PISO[piso]; }
  pisoDe(x, z, k = 0) { const i = this.i(x, z), c = this.setor.camadas[k]; return i < 0 || !c ? 0 : c.piso[i]; }
  /** Vários objetos em volta de um ponto, sem repetir lugar. lista: [[tipo, quantos], ...] */
  /** so(x, z): onde vale; sem ele, em qualquer lugar livre. */
  espalhar(x, z, k, raio, lista, so) { let n = 0; for (const [tipo, quantos] of lista) for (let q = 0; q < quantos; q++) for (let t = 0; t < 4; t++) { const a = x + this.s.inteiro(-raio, raio), b = z + this.s.inteiro(-raio, raio); if (this.dentroDeCasa(a, b, k) || (so && !so(a, b))) continue; if (this.por(tipo, a, b, k, this.s.inteiro(0, 3))) { n++; break; } } return n; }
}
const SEP = new Uint8Array(8);
const VEIC = { hatch: [4, 2], sedan: [5, 2], picape: [5, 2], van: [5, 2], perua: [5, 2], viatura: [5, 2], ambulancia: [6, 2], onibus: [11, 3], onibus_escolar: [8, 3], caminhao: [7, 3], caminhao_carga: [12, 3], moto: [2, 1], bicicleta: [2, 1], carroca: [3, 2], barco_pesca: [7, 3], canoa: [4, 1], trator: [4, 2] };
export { AN, ENCOSTA, PAREDE, PE_DIREITO };
