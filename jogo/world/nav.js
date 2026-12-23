// Caminhos em várias camadas: um campo de direções para muitos seguirem o mesmo alvo e um caminho exato para poucos.
import { DX, DZ, OPOSTO, K_MIN, K_MAX } from './tabelas.js';
import { NADA } from './mundo.js';
const CAMADAS = K_MAX - K_MIN + 1;

export class Campo {
  constructor(raio) { this.raio = raio; this.L = raio * 2 + 1; const n = this.L * this.L * CAMADAS; this.custo = new Uint16Array(n); this.lado = new Int8Array(n); this.baldes = Array.from({ length: 64 }, () => []); }
  i(x, z, k) { const a = x - this.x0, b = z - this.z0; return a < 0 || b < 0 || a >= this.L || b >= this.L ? -1 : (k - K_MIN) * this.L * this.L + b * this.L + a; }
  montar(mundo, x, z, k, quem) {
    Object.assign(this, { x, z, k, x0: x - this.raio, z0: z - this.raio }); this.custo.fill(65535); this.lado.fill(-1); const { baldes, L } = this; for (const b of baldes) b.length = 0;
    const ini = this.i(x, z, k); this.custo[ini] = 0; baldes[0].push(ini); let resta = 1;
    for (let c = 0; resta > 0; c++) {
      const balde = baldes[c & 63];
      while (balde.length) {
        const i = balde.pop(); resta--; if (this.custo[i] !== c) continue; const ck = ((i / (L * L)) | 0) + K_MIN, r = i % (L * L), cz = ((r / L) | 0) + this.z0, cx = (r % L) + this.x0;
        for (let l = 0; l < 4; l++) {
          const kn = mundo.passo(cx, cz, ck, l, quem); if (kn === NADA) continue; const j = this.i(cx + DX[l], cz + DZ[l], kn); if (j < 0) continue;
          const nc = c + 1 + Math.min(60, mundo.custo); if (nc < this.custo[j]) { this.custo[j] = nc; this.lado[j] = OPOSTO[l]; baldes[nc & 63].push(j); resta++; }
        }
      }
      if (c > 60000) break;
    }
    return this;
  }
  /**
   * Refaz só o trecho mexido (porta, parede ou móvel que mudou), sem montar o campo outra vez. lista: de mundo.mudancasDesde(). Devolve false, com o campo
   * como estava, quando sai mais barato montar tudo: mudança grande, em cima do alvo, ou de que depende muita célula.
   */
  remendar(mundo, lista, quem, limite = 4000) {
    const { L, raio, custo, lado, baldes } = this, LL = L * L, fora = [], era = [], de = []; const tira = (i) => { fora.push(i); era.push(custo[i]); de.push(lado[i]); custo[i] = 65535; lado[i] = -1; };
    const volta = () => { for (let n = 0; n < fora.length; n++) { custo[fora[n]] = era[n]; lado[fora[n]] = de[n]; } return false; };
    for (const { x0, z0, x1, z1 } of lista) {
      const a0 = Math.max(0, x0 - 1 - this.x0), a1 = Math.min(L - 1, x1 + 1 - this.x0), b0 = Math.max(0, z0 - 1 - this.z0), b1 = Math.min(L - 1, z1 + 1 - this.z0); if (a0 > a1 || b0 > b1) continue;
      if ((a1 - a0 + 1) * (b1 - b0 + 1) > 400 || (raio >= a0 && raio <= a1 && raio >= b0 && raio <= b1)) return volta();
      for (let q = 0; q < CAMADAS; q++) for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const i = q * LL + b * L + a; if (custo[i] !== 65535) tira(i); }
    }
    // quem chegava ao alvo passando pelo trecho também perde o caminho; as vizinhas que continuam valendo são por onde ele se refaz
    const beira = new Set(), vizinhas = (i, f) => { const r = i % LL, a = r % L, b = (r / L) | 0; for (let l = 0; l < 4; l++) { const x = a + DX[l], z = b + DZ[l]; if (x < 0 || z < 0 || x >= L || z >= L) continue; for (let j = z * L + x; j < custo.length; j += LL) if (custo[j] !== 65535) f(j, l); } };
    for (let n = 0; n < fora.length; n++) { if (fora.length > limite) return volta(); const c = era[n]; vizinhas(fora[n], (j, l) => { if (lado[j] === OPOSTO[l] && custo[j] > c) tira(j); }); }
    for (const i of fora) vizinhas(i, (j) => beira.add(j)); const ini = [...beira].sort((a, b) => custo[a] - custo[b]); for (const b of baldes) b.length = 0;
    for (let c = 0, s = 0, resta = 0; s < ini.length || resta > 0; c++) {
      if (!resta) c = Math.max(c, custo[ini[s]]); const balde = baldes[c & 63]; while (s < ini.length && custo[ini[s]] <= c) { balde.push(ini[s++]); resta++; }
      while (balde.length) {
        const i = balde.pop(); resta--; if (custo[i] !== c) continue; const r = i % LL, cx = (r % L) + this.x0, cz = ((r / L) | 0) + this.z0, ck = ((i / LL) | 0) + K_MIN;
        for (let l = 0; l < 4; l++) { const kn = mundo.passo(cx, cz, ck, l, quem); if (kn === NADA) continue; const j = this.i(cx + DX[l], cz + DZ[l], kn); if (j < 0) continue; const nc = c + 1 + Math.min(60, mundo.custo); if (nc < custo[j]) { custo[j] = nc; lado[j] = OPOSTO[l]; baldes[nc & 63].push(j); resta++; } }
      }
    }
    return true;
  }
  /** Passos até o alvo, ou Infinity. */
  distancia(x, z, k) { const i = this.i(Math.floor(x), Math.floor(z), k); return i < 0 || this.custo[i] === 65535 ? Infinity : this.custo[i]; }
  /** Para que lado andar nesta célula (0 a 3), ou -1 se chegou ou não há caminho. */
  direcao(x, z, k) { const i = this.i(Math.floor(x), Math.floor(z), k); return i < 0 ? -1 : this.lado[i]; }
  /** Ponto para onde apontar o corpo agora (corta a quina quando dá). Preenche e devolve saida {x, z}; null se não há caminho. */
  rumo(mundo, a, saida) {
    const cx = Math.floor(a.x), cz = Math.floor(a.z), l = this.direcao(cx, cz, a.k); if (l < 0) return null; const nx = cx + DX[l], nz = cz + DZ[l]; saida.x = nx + 0.5; saida.z = nz + 0.5;
    const kn = mundo.camadaPerto(nx, nz, mundo.altura(cx, cz, a.k)); if (kn === NADA) return saida; const l2 = this.direcao(nx, nz, kn);
    if (l2 >= 0 && l2 !== l && mundo.passo(cx, cz, a.k, l2) !== NADA && mundo.passo(nx, nz, kn, l2) !== NADA && mundo.solido(cx + DX[l2], cz + DZ[l2], a.k) === 0) { saida.x += DX[l2] * 0.5; saida.z += DZ[l2] * 0.5; } return saida;
  }
}
export class Nav {
  constructor(mundo, { raio = 44, guardar = 10 } = {}) { this.mundo = mundo; this.raio = raio; this.guardar = guardar; this.campos = new Map(); this.livres = []; this.relogio = 0; this.feitos = 0; this.remendos = 0; }
  /** Campo de direções até a célula. Mudança pequena no mapa refaz só o trecho; a grande monta de novo, no máximo a cada segundo. agora em segundos. */
  campo(x, z, k, agora = 0, quem = 'serenado') {
    x = Math.floor(x); z = Math.floor(z); const c = `${x},${z},${k},${quem}`; let g = this.campos.get(c);
    if (g && g.versao !== this.mundo.versao && g.falhou !== this.mundo.versao) { const l = this.mundo.mudancasDesde(g.versao); if (l && g.campo.remendar(this.mundo, l, quem)) { g.versao = this.mundo.versao; this.remendos++; } else g.falhou = this.mundo.versao; }
    if (g && (g.versao === this.mundo.versao || agora - g.quando < 1)) { g.uso = ++this.relogio; return g.campo; }
    let campo = g?.campo; if (!campo) { if (this.campos.size >= this.guardar) { let velho; for (const [ch, v] of this.campos) if (!velho || v.uso < velho[1].uso) velho = [ch, v]; this.campos.delete(velho[0]); campo = velho[1].campo; } else campo = new Campo(this.raio); }
    campo.montar(this.mundo, x, z, k, quem); this.feitos++; g = { campo, versao: this.mundo.versao, quando: agora, uso: ++this.relogio }; this.campos.set(c, g); return campo;
  }
  /** Caminho exato (A*). a e b: { x, z, k }. Devolve lista de { x, z, k } em centros de célula, ou null. */
  caminho(a, b, { quem = 'gente', maximo = 12000 } = {}) {
    const m = this.mundo, ax = Math.floor(a.x), az = Math.floor(a.z), bx = Math.floor(b.x), bz = Math.floor(b.z); const ch = (x, z, k) => (x + z * 8192) * 16 + k - K_MIN; const alvo = ch(bx, bz, b.k); const de = new Map(), g = new Map(), monte = []; const est = (x, z, k) => Math.abs(x - bx) + Math.abs(z - bz) + Math.abs(k - b.k) * 4;
    const sobe = (n) => { let i = monte.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (monte[p].f <= monte[i].f) break; [monte[p], monte[i]] = [monte[i], monte[p]]; i = p; } }; const tira = () => { const t = monte[0], u = monte.pop(); if (monte.length) { monte[0] = u; let i = 0; for (;;) { let m2 = i; const e = 2 * i + 1; if (e < monte.length && monte[e].f < monte[m2].f) m2 = e; if (e + 1 < monte.length && monte[e + 1].f < monte[m2].f) m2 = e + 1; if (m2 === i) break; [monte[m2], monte[i]] = [monte[i], monte[m2]]; i = m2; } } return t; };
    const ini = ch(ax, az, a.k); g.set(ini, 0); sobe({ x: ax, z: az, k: a.k, c: ini, f: est(ax, az, a.k) }); let vistos = 0;
    while (monte.length && vistos++ < maximo) {
      const n = tira(); if (n.c === alvo) { const lista = []; let c = alvo; while (c !== ini) { const k = (c % 16) + K_MIN, r = Math.floor(c / 16); lista.push({ x: (r % 8192) + 0.5, z: Math.floor(r / 8192) + 0.5, k }); c = de.get(c); } return lista.reverse(); }
      const gn = g.get(n.c); if (n.f - est(n.x, n.z, n.k) > gn + 1e-6) continue;
      for (let l = 0; l < 4; l++) { const kn = m.passo(n.x, n.z, n.k, l, quem); if (kn === NADA) continue; const x = n.x + DX[l], z = n.z + DZ[l], c = ch(x, z, kn), v = gn + 1 + m.custo; if (v < (g.get(c) ?? Infinity)) { g.set(c, v); de.set(c, n.c); sobe({ x, z, k: kn, c, f: v + est(x, z, kn) }); } }
    }
    return null;
  }
}
