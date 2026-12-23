// Quanto custa, em metros de som, ir de um lugar a outro: anda pela malha pagando parede, porta, janela e laje.
// Beco segura o som no eixo dele; laje aberta deixa descer para todas as ruas em volta. Um campo serve a todo som do mesmo lugar.
import { TAM, DX, DZ, OPOSTO, PAREDE, PAREDES, PISOS, K_MIN, K_MAX } from '../world/tabelas.js';
const CAMADAS = K_MAX - K_MIN + 1, U = 10, BALDES = 2048;                 // custo guardado em décimos de metro
const PORTA = PAREDE.porta, PORTAO = PAREDE.portao, JANELA = PAREDE.janela;
const ABAFA = 20;                                                          // a partir de 2 m de custo, uma parede fecha beco

class CampoSom {
  constructor(raio) { this.raio = raio; const L = (this.L = raio * 2 + 1), n = L * L * CAMADAS; this.custo = new Uint16Array(n); this.marca = new Uint16Array(n); this.gen = 0; this.sobra = new Int16Array(L * L); for (let z = 0; z < L; z++) for (let x = 0; x < L; x++) { const a = Math.abs(x - raio), b = Math.abs(z - raio); this.sobra[z * L + x] = Math.round((Math.hypot(a, b) - a - b) * U); } this.x = this.z = this.k = NaN; this.ate = 0; this.versao = -1; this.uso = 0; }
  /** Metros de som da fonte até a célula (já com paredes), ou Infinity. */
  em(x, z, k) { const a = Math.floor(x) - this.x + this.raio, b = Math.floor(z) - this.z + this.raio, L = this.L; if (a < 0 || b < 0 || a >= L || b >= L || k < K_MIN || k > K_MAX) return Infinity; const r = b * L + a, i = (k - K_MIN) * L * L + r; return this.marca[i] === this.gen ? (this.custo[i] + this.sobra[r]) / U : Infinity; }
}

export class Malha {
  constructor(sim, b) {
    this.sim = sim; this.b = b; this.campos = []; this.relogio = 0; this.celulas = 0; this.feitos = 0; this.reusos = 0; const cap = 1 << 17; this.cab = new Int32Array(BALDES).fill(-1); this.prox = new Int32Array(cap); this.cel = new Int32Array(cap); this.cap = cap;
    this.parede = PAREDES.map((p) => Math.round((b.parede[p.nome] ?? 0) * U)); this.pisos = PISOS.map((n) => b.pisos[n] ?? 1); this.w = new Int32Array(4); this.kv = new Int32Array(4); this.laje = Math.round(b.laje * U); this.alto = Math.round(b.movel_alto * U); this.beco = Math.round(U * b.beco); this.aberta = Math.round(U * b.laje_aberta);
    this.grande = Math.ceil(b.malha_ate_m) + 2;
  }
  /** Quanto o tipo de chão muda o barulho do passo. */
  chao(piso) { return this.pisos[piso] ?? 1; }
  /** Campo de som a partir da célula, até tantos metros. Reaproveita o que já foi feito enquanto nada se mexer no mundo. */
  campo(x, z, k, ate) {
    x = Math.floor(x); z = Math.floor(z); const v = this.sim.mundo.versao; ate = Math.min(ate, this.b.malha_ate_m); let livre = null; const raio = ate <= 9 ? 16 : this.grande;
    for (const c of this.campos) { if (c.x === x && c.z === z && c.k === k && c.versao === v && c.ate >= ate) { c.uso = ++this.relogio; this.reusos++; return c; } if (c.raio === raio && (!livre || c.uso < livre.uso)) livre = c; }
    const meus = this.campos.reduce((n, c) => n + (c.raio === raio), 0); if (meus < this.b.campos / 2 || !livre) this.campos.push((livre = new CampoSom(raio))); livre.uso = ++this.relogio; this.#montar(livre, x, z, k, ate, v); this.feitos++; return livre;
  }
  esquecer() { for (const c of this.campos) c.versao = -1; }
  /** Custo de atravessar o lado l da célula, em décimos de metro. */
  #lado(m, t, x, z, k, l) {
    const b = this.b; if (t === PORTA || t === PORTAO) { const o = m.abertura(x, z, k, l); if (!o || o.quebrada || (o.aberta && !o.tabuas)) return Math.round(b.parede.porta_aberta * U); return Math.round(((t === PORTAO ? b.parede.portao : b.parede.porta) + (o.tabuas || 0) * b.parede.tabua) * U); }
    if (t === JANELA) { const o = m.abertura(x, z, k, l), extra = o ? (o.tabuas || 0) * b.parede.tabua + (o.cortina ? b.parede.cortina : 0) : 0; return Math.round(((o && (o.aberta || o.quebrada) ? b.parede.janela_aberta : b.parede.janela) + extra) * U); } return this.parede[t];
  }
  #montar(c, x0, z0, k0, ate, versao) {
    const m = this.sim.mundo, { custo, marca, sobra, L, raio } = c, LL = L * L, { cab, prox, cel, cap, w, kv } = this, max = Math.round(ate * U), ox = x0 - raio, oz = z0 - raio; c.x = x0; c.z = z0; c.k = k0; c.ate = ate; c.versao = versao; c.gen = (c.gen + 1) & 0xffff; if (!c.gen) { marca.fill(0); c.gen = 1; } const gen = c.gen;
    let n = 0, topo = 0, feitas = 0, s = null, sx = -1, sz = -1; const degrau = this.b.degrau_m * U, sobe = this.b.sobe_m * U;
    const por = (i, r, v) => { if (v + sobra[r] > max || v >= BALDES) return; if (marca[i] === gen && custo[i] <= v) return; if (n >= cap) return; marca[i] = gen; custo[i] = v; cel[n] = i; prox[n] = cab[v]; cab[v] = n++; if (v > topo) topo = v; };
    const ini = (k0 - K_MIN) * LL + raio * L + raio; por(ini, raio * L + raio, 0);
    for (let v = 0; v <= topo; v++) {
      while (cab[v] >= 0) {
        const e = cab[v]; cab[v] = prox[e]; const i = cel[e]; if (custo[i] !== v) continue; feitas++; const kc = (i / LL) | 0, r = i - kc * LL, rz = (r / L) | 0, rx = r - rz * L, x = rx + ox, z = rz + oz, k = kc + K_MIN; if (x < 0 || z < 0) continue;
        const ax = (x / TAM) | 0, az = (z / TAM) | 0; if (ax !== sx || az !== sz) { sx = ax; sz = az; s = m.setor(x, z); } if (!s) continue; const cam = s.camadas[k]; if (!cam) continue; const ci = (z - s.z0) * TAM + x - s.x0, h = cam.altura[ci]; if (h !== h) continue; const dentro = cam.comodo[ci] !== 0, ks = s.ks;
        // o que há por cima e por baixo na mesma coluna: laje custa 10 m, e só sobe para o telhado quem está a céu aberto
        let acima = -99, ha = 1e9, abaixo = -99, hb = -1e9; for (let q = 0; q < ks.length; q++) { const kq = ks[q]; if (kq === k) continue; const a = s.camadas[kq].altura[ci]; if (a > h + 1.2 && a < ha) { ha = a; acima = kq; } else if (a < h - 1.2 && a > hb) { hb = a; abaixo = kq; } }
        if (acima !== -99) por((acima - K_MIN) * LL + r, r, v + this.laje + Math.round((ha - h) * U)); if (abaixo !== -99) por((abaixo - K_MIN) * LL + r, r, v + this.laje + Math.round((h - hb) * U));
        const aberto = !dentro && acima === -99;
        for (let l = 0; l < 4; l++) {
          const xn = x + DX[l], zn = z + DZ[l]; w[l] = 9999; kv[l] = -99; const rn = r + DX[l] + DZ[l] * L; if (rx + DX[l] < 0 || rx + DX[l] >= L || rz + DZ[l] < 0 || rz + DZ[l] >= L) continue;
          const sn = xn >= s.x0 && xn < s.x0 + TAM && zn >= s.z0 && zn < s.z0 + TAM ? s : m.setor(xn, zn); if (!sn || xn < 0 || zn < 0) continue; const ni = (zn - sn.z0) * TAM + xn - sn.x0; let kn = -99, dif = 0.801, alto = -1e9, kt = -99;
          const nks = sn.ks; for (let q = 0; q < nks.length; q++) { const a = sn.camadas[nks[q]].altura[ni]; if (a !== a) continue; const d = a > h ? a - h : h - a; if (d < dif) { dif = d; kn = nks[q]; } if (a > alto) { alto = a; kt = nks[q]; } }
          if (kn === -99 && alto < h) w[l] = 0;                                      // beirada não é parede
          if (kn !== -99) { const t1 = (cam.parede[ci] >> (l * 4)) & 15, t2 = (sn.camadas[kn].parede[ni] >> (OPOSTO[l] * 4)) & 15; let p = 0; if (t1) p = this.#lado(m, t1, x, z, k, l); if (t2) { const p2 = this.#lado(m, t2, xn, zn, kn, OPOSTO[l]); if (p2 > p) p = p2; } if (sn.solido[kn][ni] === 2) p += this.alto; w[l] = p; kv[l] = kn; }
          // a céu aberto o som passa por cima: sobe para a laje vizinha ou desce dela para a rua
          if (aberto && kt !== -99 && kt !== kn && sn.camadas[kt].comodo[ni] === 0) { const dh = alto - h; if (dh > 0.8 || dh < -0.8) por((kt - K_MIN) * LL + rn, rn, v + U + Math.round(dh > 0 ? dh * sobe : -dh * degrau)); }
        }
        // beco: paredes dos dois lados a até 2 células uma da outra seguram o som no eixo
        const cx = !dentro && this.#estreito(m, x, z, k, 0, 2), cz = !dentro && this.#estreito(m, x, z, k, 1, 3), livre = aberto && k > 0 ? this.aberta : U;
        for (let l = 0; l < 4; l++) if (kv[l] !== -99) { const rn = r + DX[l] + DZ[l] * L; por((kv[l] - K_MIN) * LL + rn, rn, v + ((l & 1 ? cx : cz) ? this.beco : livre) + w[l]); }
      }
    }
    this.celulas += feitas; c.feitas = feitas;
  }
  /** As paredes dos lados a e b (opostos) deixam uma passagem de até beco_largura células? w já está preenchido para a célula. */
  #estreito(m, x, z, k, a, b) {
    const { w, kv } = this, A = w[a] >= ABAFA, B = w[b] >= ABAFA; if (A && B) return true; if ((!A && !B) || this.b.beco_largura < 2) return false; const l = A ? b : a, xn = x + DX[l], zn = z + DZ[l], kn = kv[l]; if (kn === -99) return false;
    const t = m.parede(xn, zn, kn, l); if (t && this.parede[t] >= ABAFA) return true; const x2 = xn + DX[l], z2 = zn + DZ[l], k2 = m.camadaPerto(x2, z2, m.altura(xn, zn, kn)); if (k2 === -99) return true; const t2 = m.parede(x2, z2, k2, OPOSTO[l]); return !!t2 && this.parede[t2] >= ABAFA;
  }
}
