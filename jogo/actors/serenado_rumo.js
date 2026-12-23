// Caminho e espaço dos serenados: o campo de nav.js montado em fatias (muitos seguem o mesmo), reta livre e separação entre corpos.
import { Campo } from '../world/nav.js';
import { NADA } from '../world/mundo.js';
import { DX, DZ, OPOSTO, K_MIN } from '../world/tabelas.js';

/** O mesmo campo de direções de nav.js, só que feito um pouco por passo: montar tudo de uma vez custa até 10 ms e daria engasgo a cada esquina que o jogador vira. */
export class CampoEmFatias extends Campo {
  iniciar(mundo, x, z, k, quem) {
    Object.assign(this, { x, z, k, quem, x0: x - this.raio, z0: z - this.raio, c: 0, resta: 1, pronto: false, versao: mundo.versao }); this.custo.fill(65535); this.lado.fill(-1); for (const b of this.baldes) b.length = 0;
    const i = this.i(x, z, k); this.custo[i] = 0; this.baldes[0].push(i); return this;
  }
  /** Avança até n células. Devolve quantas sobraram do orçamento. */
  avancar(mundo, n) {
    const { baldes, L, custo, lado, quem } = this, LL = L * L;
    while (this.resta > 0) {
      const c = this.c, balde = baldes[c & 63];
      while (balde.length) {
        if (n <= 0) return 0; const i = balde.pop(); this.resta--; if (custo[i] !== c) continue; n--; const ck = ((i / LL) | 0) + K_MIN, r = i % LL, cz = ((r / L) | 0) + this.z0, cx = (r % L) + this.x0;
        for (let l = 0; l < 4; l++) {
          const kn = mundo.passo(cx, cz, ck, l, quem); if (kn === NADA) continue; const j = this.i(cx + DX[l], cz + DZ[l], kn); if (j < 0) continue;
          const nc = c + 1 + Math.min(60, mundo.custo); if (nc < custo[j]) { custo[j] = nc; lado[j] = OPOSTO[l]; baldes[nc & 63].push(j); this.resta++; }
        }
      }
      if (++this.c > 60000) break;
    }
    this.pronto = true; return n;
  }
  /** Como rumo(), mas entre caminhos igualmente curtos cada um segue na faixa em que já está: a multidão ocupa a rua inteira em vez de virar fila indiana no meio dela. (gx, gz): o destino. */
  rumoLargo(mundo, a, gx, gz, saida) {
    const cx = Math.floor(a.x), cz = Math.floor(a.z), i = this.i(cx, cz, a.k); if (i < 0) return null; const { custo, lado, quem } = this, c = custo[i]; if (lado[i] < 0) return null; const ux = gx - a.x, uz = gz - a.z; let l = lado[i], melhor = -1e9, k1 = NADA;
    for (let q = 0; q < 4; q++) { const kn = mundo.passo(cx, cz, a.k, q, quem); if (kn === NADA) continue; const e = 1 + Math.min(60, mundo.custo), j = this.i(cx + DX[q], cz + DZ[q], kn); if (j < 0 || (q !== lado[i] && custo[j] + e > c)) continue; const nota = DX[q] * ux + DZ[q] * uz; if (nota + (a.faixa === (i << 2) + q ? 1e6 : 0) > melhor) { melhor = nota + (a.faixa === (i << 2) + q ? 1e6 : 0); l = q; k1 = kn; } } a.faixa = (i << 2) + l; // na mesma célula não troca de ideia: senão samba na quina do obstáculo
    const nx = cx + DX[l], nz = cz + DZ[l]; saida.x = nx + 0.5; saida.z = nz + 0.5; if (k1 === NADA) return saida;
    // rua livre à frente: mira mais longe na mesma faixa, sem se prender ao centro da célula
    const f = mundo.passo(nx, nz, k1, l, quem); if (f !== NADA && mundo.custo === 0 && k1 === a.k) { const j = this.i(nx + DX[l], nz + DZ[l], f); if (j >= 0 && custo[j] < c) { if (DX[l]) { saida.x = nx + 0.5 + DX[l]; saida.z = Math.min(cz + 0.72, Math.max(cz + 0.28, a.z)); } else { saida.z = nz + 0.5 + DZ[l]; saida.x = Math.min(cx + 0.72, Math.max(cx + 0.28, a.x)); } return saida; } }
    const i1 = this.i(nx, nz, k1), l2 = i1 < 0 ? -1 : lado[i1]; if (l2 >= 0 && l2 !== l && mundo.passo(cx, cz, a.k, l2) !== NADA && mundo.passo(nx, nz, k1, l2) !== NADA && mundo.solido(cx + DX[l2], cz + DZ[l2], a.k) === 0) { saida.x += DX[l2] * 0.5; saida.z += DZ[l2] * 0.5; } return saida;
  }
}
/** Poucos campos para todo mundo. Quem persegue o mesmo lugar usa o mesmo campo. */
export class Rumos {
  constructor(sim, { quantos = 8, raio = 44, fatia = 500 } = {}) { this.sim = sim; this.fatia = fatia; this.vagas = Array.from({ length: quantos }, () => ({ atual: new CampoEmFatias(raio), outro: new CampoEmFatias(raio), vale: false, montando: false, uso: -1e9, quando: -1e9, qx: 0, qz: 0, qk: 0, falhou: -1 })); this.feitos = 0; this.remendos = 0; }
  /** Campo que leva até perto de (x, z, k). null enquanto não fica pronto (quem pediu segue em linha reta). */
  para(x, z, k, tol = 2.6) {
    const agora = this.sim.segundos, cx = Math.floor(x), cz = Math.floor(z); let melhor = null, dist = tol + 1e-3, livre = null;
    for (const v of this.vagas) {
      if (v.vale || v.montando) { const a = v.vale ? v.atual : v.outro; const d1 = a.k === k ? Math.max(Math.abs(a.x - cx), Math.abs(a.z - cz)) : 1e9, d2 = v.montando && v.outro.k === k ? Math.max(Math.abs(v.outro.x - cx), Math.abs(v.outro.z - cz)) : 1e9; const d = Math.min(d1, d2); if (d < dist) { dist = d; melhor = v; } }
      if (!livre || v.uso < livre.uso) livre = v;
    }
    if (melhor) {
      const m = this.sim.mundo; melhor.uso = agora; const a = melhor.atual;
      if (melhor.vale && a.versao !== m.versao && melhor.falhou !== m.versao) { const l = m.mudancasDesde(a.versao); if (l && a.remendar(m, l, a.quem)) { a.versao = m.versao; this.remendos++; } else melhor.falhou = m.versao; } // porta ou móvel que mudou: conserta só o trecho
      const longe = !melhor.vale || a.x !== cx || a.z !== cz, velho = a.versao !== m.versao;
      if (!melhor.montando && ((longe && agora - melhor.quando > 0.55) || (velho && agora - melhor.quando > 1.4))) this.#pedir(melhor, cx, cz, k, agora); return melhor.vale ? a : null;
    }
    if (agora - livre.uso < 0.8 && livre.vale) return null; livre.vale = false; livre.uso = agora; this.#pedir(livre, cx, cz, k, agora); return null;
  }
  #pedir(v, x, z, k, agora) { v.outro.iniciar(this.sim.mundo, x, z, k, 'serenado'); v.montando = true; v.quando = agora; }
  /** Um pedaço do serviço por passo do jogo. */
  trabalhar(dt) { let n = Math.min(5000, this.fatia * Math.max(1, dt * 60)); for (const v of this.vagas) { if (!v.montando) continue; n = v.outro.avancar(this.sim.mundo, n); if (v.outro.pronto) { const a = v.atual; v.atual = v.outro; v.outro = a; v.vale = true; v.montando = false; this.feitos++; } if (n <= 0) return; } }
}

/** Dá para ir a pé, em linha reta, de a até (x, z) e chegar na camada k? Anda célula a célula pelas mesmas regras do corpo. */
export function retaLivre(mundo, a, bx, bz, k, max = 26) {
  let x = Math.floor(a.x), z = Math.floor(a.z), q = a.k; const x1 = Math.floor(bx), z1 = Math.floor(bz), dx = bx - a.x, dz = bz - a.z, ix = Math.sign(dx), iz = Math.sign(dz); const tdx = ix ? Math.abs(1 / dx) : Infinity, tdz = iz ? Math.abs(1 / dz) : Infinity; let tx = ix ? (ix > 0 ? x + 1 - a.x : a.x - x) * tdx : Infinity, tz = iz ? (iz > 0 ? z + 1 - a.z : a.z - z) * tdz : Infinity;
  for (let n = 0; n < max; n++) { if (x === x1 && z === z1) return k === undefined || q === k; if (tx < tz) { q = mundo.passo(x, z, q, ix > 0 ? 1 : 3); if (q === NADA) return false; x += ix; tx += tdx; } else { q = mundo.passo(x, z, q, iz > 0 ? 2 : 0); if (q === NADA) return false; z += iz; tz += tdz; } }
  return false;
}

/** Diferença de altura que já é outro andar, em metros. */ const ANDAR = 1.2, SO_ISTO = Object.freeze({ quem: 'corpo' });
/** Vizinhos por célula de 1 m, sem criar lixo: três vetores fixos refeitos a cada passo. */
export class Grade {
  constructor(max = 512) { this.max = max; this.cabeca = new Int16Array(4096); this.prox = new Int16Array(max); this.seres = new Array(max).fill(null); this.n = 0; }
  limpar() { this.cabeca.fill(-1); this.n = 0; }
  /** Sem a camada: na escada, quem está um degrau acima já pode ser de outra camada e continua sendo vizinho. Quem separa andar de andar é a altura (ANDAR). */
  chave(x, z) { return ((Math.imul(x, 73856093) ^ Math.imul(z, 19349663)) >>> 0) & 4095; }
  por(s) { if (this.n >= this.max) return; const i = this.n++, c = this.chave(Math.floor(s.x), Math.floor(s.z)); this.seres[i] = s; this.prox[i] = this.cabeca[c]; this.cabeca[c] = i; }
  /** Depois de todos andarem: dois corpos não ocupam o mesmo lugar. Aqui a distância é regra, não empurrão: quem ficou perto demais é posto para fora aos poucos, sem atravessar parede. Quem vem em sentido contrário, ou está preso, ainda se espreme: porta e beco não entopem. */
  afastar(mundo, dt, M) {
    const { seres, n, prox, cabeca } = this, teto = M.afasta_vel * dt; let tocou = 0;
    for (let i = 0; i < n; i++) {
      const s = seres[i]; if (!s.vivo || s.sumir || s.estado === 'dormente' || s.caindo) continue; const cx = Math.floor(s.x), cz = Math.floor(s.z), preso = s.agarra || s.travessia; // quem segura alguém ou está no meio do pulo não sai do lugar: o outro é que abre espaço
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (let q = cabeca[this.chave(cx + a, cz + b)]; q >= 0; q = prox[q]) {
        if (q >= i) continue; const o = seres[q]; if (!o.vivo || o.sumir || o.estado === 'dormente' || o.caindo || Math.abs(o.y - s.y) > ANDAR) continue; const presoO = o.agarra || o.travessia; if (preso && presoO) continue; let dx = s.x - o.x, dz = s.z - o.z; const d2 = dx * dx + dz * dz; if (d2 >= M.corpo_m * M.corpo_m) continue;
        const cruzam = s.estado !== 'caido' && o.estado !== 'caido' && Math.cos(s.ang - o.ang) < -0.3, min = cruzam || s.presoHa > 0.5 || o.presoHa > 0.5 ? M.espreme_m : M.corpo_m; let d = Math.sqrt(d2); if (d >= min) continue; tocou++;
        if (d < 1e-3) { const g = ((s.semente ?? i) % 628) / 100; dx = Math.sin(g); dz = Math.cos(g); d = 1; } const p = Math.min(min - Math.min(d, min), teto) || teto, ps = preso ? 0 : presoO ? 1 : 0.5; if (ps > 0) mundo.mover(s, (dx / d) * p * ps, (dz / d) * p * ps, SO_ISTO); if (ps < 1) mundo.mover(o, (-dx / d) * p * (1 - ps), (-dz / d) * p * (1 - ps), SO_ISTO);
      }
    } return tocou;
  }
  /** Soma em s.sx e s.sz o quanto os outros corpos empurram, e em s.trava (0..1) o quanto quem está na frente segura o passo: ninguém atravessa ninguém, e beco vira fila. Devolve quantos encostam. */
  separar(s, dist, forca, de = 0.3, ate = 0.5) {
    const cx = Math.floor(s.x), cz = Math.floor(s.z); let n = 0, ex = 0, ez = 0, trava = 1; const fx = Math.sin(s.ang), fz = Math.cos(s.ang);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (let i = this.cabeca[this.chave(cx + a, cz + b)]; i >= 0; i = this.prox[i]) {
      const o = this.seres[i]; if (o === s || Math.abs(o.y - s.y) > ANDAR) continue; const dx = s.x - o.x, dz = s.z - o.z, d2 = dx * dx + dz * dz; if (d2 >= dist * dist) { if (d2 < ate * ate) { const d = Math.sqrt(d2); if (-(dx * fx + dz * fz) / d > 0.6) trava = Math.min(trava, Math.max(0.05, (d - de) / (ate - de))); } continue; } n++;
      if (d2 < 1e-6) { ex += (i % 2 ? 1 : -1) * 0.5; ez += (i % 3 ? 1 : -1) * 0.5; continue; } const d = Math.sqrt(d2), f = (dist - d) / dist / d, frente = -(dx * fx + dz * fz) / d; if (frente > 0.6 && d < ate) trava = Math.min(trava, Math.max(0.05, (d - de) / (ate - de))); ex += dx * f; ez += dz * f;
    }
    const m = Math.hypot(ex, ez); if (m > 1) { ex /= m; ez /= m; } s.trava = trava; s.sx = ex * forca; s.sz = ez * forca; return n;
  }
}
