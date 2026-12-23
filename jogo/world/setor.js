// Um setor do mapa: 128 × 128 células de 1 m, com várias camadas de piso (térreo 0, andares 1 a 8, subsolos -1 e -2).
import { TAM, AREA, PISO, PAREDE, ACAB, PE_DIREITO, DX, DZ, OPOSTO, K_MIN, K_MAX } from './tabelas.js';

export class Camada {
  constructor() {
    this.altura = new Float32Array(AREA).fill(NaN);  // altura do piso em metros; NaN = não há piso aqui
    this.piso = new Uint8Array(AREA);                 // índice em PISOS
    this.parede = new Uint16Array(AREA);              // 4 bits por lado: (v >> (lado * 4)) & 15 → índice em PAREDES
    this.acab = new Uint8Array(AREA);                 // índice em ACABAMENTOS (lado de fora das paredes desta célula)
    this.comodo = new Uint16Array(AREA);              // índice em setor.comodos; 0 = ar livre
  }
}
/** O gerador devolve isto; tudo aqui passa por postMessage sem perda. */
export function setorVazio(sx, sz) { return { sx, sz, camadas: {}, comodos: [null], predios: [], objetos: [], pontos: [], proximoId: 1 }; }

/** Caneta de desenhar setor. Todas as coordenadas são células do MUNDO (inteiros); o que cai fora do setor é ignorado. */
export class Planta {
  constructor(setor, dados) { this.s = setor; this.dados = dados; this.x0 = setor.sx * TAM; this.z0 = setor.sz * TAM; }
  dentro(x, z) { return x >= this.x0 && z >= this.z0 && x < this.x0 + TAM && z < this.z0 + TAM; }
  i(x, z) { return this.dentro(x, z) ? (z - this.z0) * TAM + (x - this.x0) : -1; }
  camada(k) { if (k < K_MIN || k > K_MAX) throw new Error(`Camada fora do limite: ${k}`); const c = this.s.camadas[k]; if (c) return c; this.andares = null; return (this.s.camadas[k] = new Camada()); }
  /** As camadas que existem, em lista [k, camada]: para os laços que olham todas em cada célula. */
  lista() { return (this.andares ??= Object.keys(this.s.camadas).map((k) => [+k, this.s.camadas[k]])); }
  altura(x, z, k = 0) { const i = this.i(x, z); const c = this.s.camadas[k]; return i < 0 || !c ? NaN : c.altura[i]; }
  /** Terreno ou piso de uma célula. piso: nome em PISOS. comodo: índice (0 = ar livre). */
  piso(x, z, k, altura, piso, comodo = 0) { const i = this.i(x, z); if (i < 0) return; const c = this.camada(k); c.altura[i] = altura; c.piso[i] = PISO[piso] ?? falta('piso', piso); c.comodo[i] = comodo; }
  chao(x, z, altura, piso) { this.piso(x, z, 0, altura, piso, 0); }
  furo(x, z, k) { const i = this.i(x, z); const c = this.s.camadas[k]; if (i >= 0 && c) { c.altura[i] = NaN; c.comodo[i] = 0; } }
  /** Parede no lado da célula. A parede pertence à célula; use a célula de DENTRO do prédio. */
  parede(x, z, k, lado, tipo, acab) { const i = this.i(x, z); if (i < 0) return; const c = this.camada(k); const t = PAREDE[tipo] ?? falta('parede', tipo); c.parede[i] = (c.parede[i] & ~(15 << (lado * 4))) | (t << (lado * 4)); if (acab !== undefined) c.acab[i] = ACAB[acab] ?? falta('acabamento', acab); }
  qualParede(x, z, k, lado) { const i = this.i(x, z); const c = this.s.camadas[k]; return i < 0 || !c ? 0 : (c.parede[i] >> (lado * 4)) & 15; }
  /** Paredes em volta de um retângulo, pelo lado de dentro. */
  contorno(x, z, w, d, k, tipo, acab) { for (let a = 0; a < w; a++) { this.parede(x + a, z, k, 0, tipo, acab); this.parede(x + a, z + d - 1, k, 2, tipo, acab); } for (let b = 0; b < d; b++) { this.parede(x, z + b, k, 3, tipo, acab); this.parede(x + w - 1, z + b, k, 1, tipo, acab); } }
  /** Registra um prédio. campos: tipo, nome, x0, z0, x1, z1 (x1 e z1 fora), base, pisos, subsolos, cobertura ('laje'|'telha'|'zinco'|'nenhuma'), acab, estado, renda. */
  predio(campos) { const p = { i: this.s.predios.length, id: `p${this.s.sx}_${this.s.sz}_${this.s.predios.length}`, subsolos: 0, pisos: 1, cobertura: 'laje', estado: 'abandonada', renda: 1, ...campos }; this.s.predios.push(p); return p; }
  /** Cômodo retangular: cria o piso na altura do prédio e devolve o índice do cômodo. Não levanta paredes. */
  sala(p, x, z, w, d, k, { tipo, piso = 'cimento_queimado', ...resto }) {
    const n = this.s.comodos.length; this.s.comodos.push({ i: n, id: `c${this.s.sx}_${this.s.sz}_${n}`, predio: p.i, tipo, k, x0: x, z0: z, x1: x + w, z1: z + d, area: w * d, ...resto });
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) this.piso(x + a, z + b, k, p.base + k * PE_DIREITO, piso, n);
    return n;
  }
  /** Objeto do mapa. (x,z) é sempre o canto noroeste ocupado; r em quartos de volta (0 = frente para o sul, +z). */
  objeto(tipo, x, z, k = 0, r = 0, extra = {}) {
    if (!this.dentro(x, z)) return null;
    if (!this.dados.moveis[tipo]) falta('objeto em moveis.json', tipo);
    const o = { id: `o${this.s.sx}_${this.s.sz}_${this.s.proximoId++}`, tipo, x, z, k, r: ((r % 4) + 4) % 4, ...extra }; this.s.objetos.push(o); return o;
  }
  porta(x, z, k, lado, tipo = 'porta_madeira', extra = {}) { this.parede(x, z, k, lado, tipo.startsWith('portao') ? 'portao' : 'porta'); return this.objeto(tipo, x, z, k, lado, { lado, aberta: false, trancada: false, ...extra }); }
  janela(x, z, k, lado, tipo = 'janela_vidro', extra = {}) { this.parede(x, z, k, lado, 'janela'); return this.objeto(tipo, x, z, k, lado, { lado, aberta: false, quebrada: false, ...extra }); }
  /** Escada reta: 3 degraus a partir de (x,z) subindo para o lado; a 4ª célula é a chegada na camada k + 1. Abre o vão em cima. */
  escada(x, z, k, lado, piso = 'degrau_cimento') {
    const h = this.altura(x, z, k); const comodo = this.s.camadas[k]?.comodo[this.i(x, z)] || 0;
    for (let n = 0; n < 3; n++) { const a = x + DX[lado] * n, b = z + DZ[lado] * n; this.piso(a, b, k, h + 0.75 * (n + 1), piso, comodo); this.furo(a, b, k + 1); }
    this.ponto('escada', x, z, k, { lado });
  }
  ponto(tipo, x, z, k = 0, extra = {}) { if (this.dentro(x, z)) this.s.pontos.push({ tipo, x, z, k, ...extra }); }
  /** A área está com piso, sem objeto sólido e no mesmo nível? */
  livre(x, z, w, d, k) {
    const h = this.altura(x, z, k); if (Number.isNaN(h)) return false;
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) if (this.altura(x + a, z + b, k) !== h) return false;
    return !this.s.objetos.some((o) => { if (o.k !== k || o.lado !== undefined) return false; const m = this.dados.moveis[o.tipo]; const [ow, od] = o.r % 2 ? [m.tam[1], m.tam[0]] : m.tam; return o.x < x + w && o.x + ow > x && o.z < z + d && o.z + od > z; });
  }
}
function falta(que, nome) { throw new Error(`Não existe ${que}: "${nome}"`); }
export { OPOSTO };
