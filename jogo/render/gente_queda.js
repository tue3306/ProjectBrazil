// Boneco de queda: um corpo de 16 pontos presos por varas, com peso, chão, parede e pancada. Assenta em até 3 s e vira uma pose comum.
import { O, JUNTA } from './gente_ossos.js';
import { I, N_POSE, calcularEsqueleto, novoEsqueleto } from './poses.js';
// 0 bacia, 1 quadril e, 2 quadril d, 3 peito, 4 ombro e, 5 ombro d, 6 pescoço, 7 cabeça, 8 cotovelo e, 9 mão e, 10 cotovelo d, 11 mão d, 12 joelho e, 13 pé e, 14 joelho d, 15 pé d
const NEUTRO = [[0, 0.95, 0], [0.092, 0.925, 0], [-0.092, 0.925, 0], [0, 1.28, 0], [0.178, 1.425, -0.008], [-0.178, 1.425, -0.008], [0, 1.475, -0.01], [0, 1.65, 0.01], [0.178, 1.14, -0.008], [0.178, 0.86, -0.008], [-0.178, 1.14, -0.008], [-0.178, 0.86, -0.008], [0.092, 0.505, 0], [0.092, 0.085, 0], [-0.092, 0.505, 0], [-0.092, 0.085, 0]];
const RAIO = [0.1, 0.085, 0.085, 0.115, 0.06, 0.06, 0.07, 0.095, 0.045, 0.035, 0.045, 0.035, 0.055, 0.055, 0.055, 0.055], MASSA = [4, 3, 3, 5, 2, 2, 2, 2.6, 1, 0.7, 1, 0.7, 2, 1.2, 2, 1.2];
const dist = (a, b) => Math.hypot(NEUTRO[a][0] - NEUTRO[b][0], NEUTRO[a][1] - NEUTRO[b][1], NEUTRO[a][2] - NEUTRO[b][2]);
const VARAS = [[0, 1], [0, 2], [1, 2], [0, 3], [1, 3], [2, 3], [3, 4], [3, 5], [4, 5], [3, 6], [4, 6], [5, 6], [6, 7], [4, 8], [8, 9], [5, 10], [10, 11], [1, 12], [12, 13], [2, 14], [14, 15]].map(([a, b]) => [a, b, dist(a, b)]);
/** Limites: distância entre a e b fica entre mín. e máx. (juntas não dobram ao avesso nem o corpo se atravessa). */
const LIMITES = [[1, 4, 0.36, 0.53], [2, 5, 0.36, 0.53], [1, 5, 0.38, 0.6], [2, 4, 0.38, 0.6], [3, 7, 0.27, 0.39], [4, 7, 0.17, 0.33], [5, 7, 0.17, 0.33], [4, 9, 0.17, 0.537], [5, 11, 0.17, 0.537], [1, 13, 0.24, 0.84], [2, 15, 0.24, 0.84], [12, 14, 0.12, 0.8], [13, 15, 0.1, 1.5], [3, 9, 0.13, 0.9], [3, 11, 0.13, 0.9], [3, 12, 0.36, 0.95], [3, 14, 0.36, 0.95], [9, 7, 0.13, 1.2], [11, 7, 0.13, 1.2], [0, 9, 0.12, 1.2], [0, 11, 0.12, 1.2]];
const PARTIDA = [O.quadril, O.coxa_e, O.coxa_d, O.peito, O.braco_e, O.braco_d, O.pescoco, O.cabeca, O.antebraco_e, O.mao_e, O.antebraco_d, O.mao_d, O.canela_e, O.pe_e, O.canela_d, O.pe_d];
/** Ossos do tronco que não podem afundar: [osso, raio, ponto que sabe a altura do chão ali]. */
const TRONCO = [[O.quadril, 0.09, 0], [O.coxa_e, 0.075, 1], [O.coxa_d, 0.075, 2], [O.abdome, 0.085, 0], [O.peito, 0.09, 3], [O.braco_e, 0.05, 4], [O.braco_d, 0.05, 5], [O.pescoco, 0.055, 6]];
const SOBE = 1.1 / 60, PARADO = [0, 0, 0, 0], MASSA_TODA = MASSA.reduce((s, m) => s + m, 0);
/** Quanto cada ponto sai à toa quando o corpo é jogado (m/s): ponta de braço e de perna mais que o tronco. */
const SOLTO = [0.4, 0.4, 0.4, 0.5, 0.9, 0.9, 0.8, 1.6, 3, 4.8, 3, 4.8, 3.6, 5.2, 3.6, 5.2];
export class Queda {
  /** esq: esqueleto atual (mundo); c: { x, y, z, ang, esc }; golpe: { dx, dz, f }; chao(x, z) → altura; limites: { x0, x1, z0, z1 } onde não há parede */
  constructor(esq, c, golpe, chao, limites, sorte = Math.random, vel = 0, voo = null) {
    this.c = { x: c.x, y: c.y, z: c.z, ang: c.ang, esc: c.esc, ombro: c.ombro || 0, quadril: c.quadril || 0, balanco: PARADO }; this.chao = chao; this.lim = limites; this.t = 0; this.quieto = 0; this.fim = false; this.pose = new Float32Array(N_POSE); this.p = new Float64Array(48); this.a = new Float64Array(48); this.ch = new Float64Array(16); this.emCima = new Uint8Array(16); this.passos = 0;
    const { P, R } = esq; for (let i = 0; i < 16; i++) { const o = PARTIDA[i]; let x = P[o * 3], y = P[o * 3 + 1], z = P[o * 3 + 2]; if (i === 3 || i === 7) { const m = R[o], k = (i === 3 ? 0.08 : 0.09) * c.esc; x += m[1] * k; y += m[4] * k; z += m[7] * k; } this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; }
    const g = golpe || { dx: 0, dz: 0, f: 0 }; const f = (g.f ?? 0.5) * 2.6, gx = Math.sin(c.ang) * vel, gz = Math.cos(c.ang) * vel; const lado = (sorte() - 0.5) * 1.5, tomba = (sorte() - 0.42) * 1.7; const dt = 1 / 60;
    for (let i = 0; i < 16; i++) { const alto = Math.max(0, this.p[i * 3 + 1] - c.y) / 1.5; const vx = gx + g.dx * f * alto * 1.5 + Math.cos(c.ang) * lado * alto + Math.sin(c.ang) * tomba * alto + (sorte() - 0.5) * 0.7, vz = gz + g.dz * f * alto * 1.5 - Math.sin(c.ang) * lado * alto + Math.cos(c.ang) * tomba * alto + (sorte() - 0.5) * 0.7, vy = f * 0.16 * alto; this.a[i * 3] = this.p[i * 3] - vx * dt; this.a[i * 3 + 1] = this.p[i * 3 + 1] - vy * dt; this.a[i * 3 + 2] = this.p[i * 3 + 2] - vz * dt; }
    // joelhos cedem: um puxão para a frente deles
    for (const j of [12, 14]) { const k = 0.35 + sorte() * 1.1; this.a[j * 3] -= Math.sin(c.ang) * k * dt; this.a[j * 3 + 2] -= Math.cos(c.ang) * k * dt; } if (voo) this.lancar(voo, sorte); this.extrair();
  }
  /** Jogado longe por carro. voo: { vx, vy, vz (m/s), gira (rad/s, pé para a frente da batida e cabeça para trás), torce (rad/s em pé) }. Cada ponto sai com a velocidade do corpo mais a do giro, e braço, perna e cabeça vão soltos. */
  lancar(voo, sorte) {
    const { p, a } = this, dt = 1 / 60, m = this.meio(), h = Math.hypot(voo.vx, voo.vz) || 1, ux = voo.vx / h, uz = voo.vz / h; this.voo = true; this.t = 0; this.quieto = 0; this.fim = false; this.alvo = null;
    for (let i = 0; i < 16; i++) { const q = i * 3, x = p[q] - m[0], y = p[q + 1] - m[1], z = p[q + 2] - m[2], d = x * ux + z * uz, solto = SOLTO[i]; const vx = voo.vx - ux * y * voo.gira + z * voo.torce + (sorte() - 0.5) * solto, vz = voo.vz - uz * y * voo.gira - x * voo.torce + (sorte() - 0.5) * solto, vy = voo.vy + d * voo.gira + (sorte() - 0.4) * solto; a[q] = p[q] - vx * dt; a[q + 1] = p[q + 1] - vy * dt; a[q + 2] = p[q + 2] - vz * dt; }
  }
  /** Centro de massa dos pontos. */
  meio() { const p = this.p, o = (this.cm ??= [0, 0, 0]); o[0] = o[1] = o[2] = 0; for (let i = 0; i < 16; i++) { const k = MASSA[i] / MASSA_TODA; o[0] += p[i * 3] * k; o[1] += p[i * 3 + 1] * k; o[2] += p[i * 3 + 2] * k; } return o; }
  /** Onde a simulação diz que o corpo está agora. y: chão ali; lataria(x, z): altura do carro ou NaN; frente: { x, z, dx, dz } a cara do carro que empurra. voando: false quando ele parou de vez. */
  guiar(x, y, z, voando, lataria = null, frente = null, alto = y, vx = 0, vz = 0) { const c = this.c; this.vx = vx; this.vz = vz; this.alvo ??= [0, 0, 0]; this.alvo[2] = alto; this.alvo[0] = x; this.alvo[1] = z; const mx = x - c.x, mz = z - c.z; if (mx || mz) { c.x = x; c.z = z; if (y === y) c.y = y; } this.voo = voando; this.lataria = lataria; this.frente = frente; }
  avancar(dt) { if (this.fim) return false; this.sobra = (this.sobra || 0) + Math.min(dt, 0.1); let n = 0; while (this.sobra >= 1 / 60 && n++ < 6) { this.sobra -= 1 / 60; this.passo(1 / 60); } if (n) this.extrair(); return true; }
  passo(dt) {
    const { p, a, ch } = this, e = this.c.esc; this.t += dt; if (this.passos++ % 4 === 0 || this.lataria) for (let i = 0; i < 16; i++) { const h = this.chao(p[i * 3], p[i * 3 + 2]); ch[i] = Number.isFinite(h) && h < p[i * 3 + 1] + 0.75 ? h : ch[i] || this.c.y; }
    const voo = this.voo, G = [0, 0, 0]; if (voo) { for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) G[j] += ((p[i * 3 + j] - a[i * 3 + j]) * MASSA[i]) / MASSA_TODA; } this.emCima.fill(0); if (this.lataria) for (let i = 0; i < 16; i++) this.naLataria(i, e);
    if (voo) { /* o chão segura o que encosta e o resto do corpo continua indo: é isso que faz rolar */ const k = 0.22, dx = (this.vx * dt - G[0]) * k, dz = (this.vz * dt - G[2]) * k; for (let i = 0; i < 48; i += 3) { a[i] -= dx; a[i + 2] -= dz; } G[0] += dx; G[2] += dz; const v = Math.hypot(this.vx, this.vz), m = this.meio(); if (v > 2 && m[1] - this.c.y < 0.62) { /* no chão e ainda correndo: tomba para a frente em vez de deslizar feito tábua */ const f = Math.min(8, v) * 3.4 * dt * dt, ux = this.vx / v, uz = this.vz / v; for (let i = 0; i < 48; i += 3) { const y = p[i + 1] - m[1], d = (p[i] - m[0]) * ux + (p[i + 2] - m[2]) * uz; a[i] -= ux * y * f; a[i + 2] -= uz * y * f; a[i + 1] += d * f; } } }
    let mov = 0; for (let i = 0; i < 48; i++) { const v = voo ? G[i % 3] + (p[i] - a[i] - G[i % 3]) * 0.994 : (p[i] - a[i]) * 0.988; a[i] = p[i]; p[i] += v - (i % 3 === 1 ? 9.8 * dt * dt : 0); mov = Math.max(mov, Math.abs(v)); }
    for (let k = 0; k < 7; k++) {
      for (const [i, j, d] of VARAS) this.prender(i, j, d * e, d * e); for (const [i, j, d0, d1] of LIMITES) this.prender(i, j, d0 * e, d1 * e);
      const L = this.lim; for (let i = 0; i < 16; i++) { const q = i * 3, r = RAIO[i] * e; if (p[q + 1] < ch[i] + r) { p[q + 1] = ch[i] + r; const C = this.emCima[i] ? this.frente : null, at = (voo ? (k === 0 ? 0.2 : 0.03) : k === 0 ? 0.42 : 0.12) * (C ? 0.35 : 1), cx = C ? C.vx * dt : 0, cz = C ? C.vz * dt : 0; /* em cima do carro, o atrito é com a lataria que anda */ a[q] += (p[q] - cx - a[q]) * at; a[q + 2] += (p[q + 2] - cz - a[q + 2]) * at; a[q + 1] = p[q + 1] + (a[q + 1] - p[q + 1]) * 0.25; if (voo && p[q + 1] - a[q + 1] > SOBE) a[q + 1] = p[q + 1] - SOBE; /* a lataria que passa por baixo levanta, mas não arremessa de novo */ } if (L) { if (p[q] < L.x0 + r) p[q] = L.x0 + r; else if (p[q] > L.x1 - r) p[q] = L.x1 - r; if (p[q + 2] < L.z0 + r) p[q + 2] = L.z0 + r; else if (p[q + 2] > L.z1 - r) p[q + 2] = L.z1 - r; } }
    }
    if (this.alvo) { /* puxado para onde a simulação está, sem mexer no balanço dele */ const m = this.meio(), k = voo ? 0.16 : 0.06, dx = (this.alvo[0] - m[0]) * k, dz = (this.alvo[1] - m[2]) * k; const passa = voo ? m[1] - this.alvo[2] - 1.15 : 0, dy = passa > 0 ? passa * 0.05 : 0; for (let i = 0; i < 48; i += 3) { p[i] += dx; a[i] += dx; p[i + 2] += dz; a[i + 2] += dz; p[i + 1] -= dy; } }
    if (voo) { this.t = Math.min(this.t, 0.4); this.quieto = 0; return; } if (this.t > 0.5 && mov < 0.0022) this.quieto += dt; else this.quieto = 0; if (this.quieto > 0.3 || this.t > 3.2) this.fim = true;
  }
  /** Ponto do corpo contra o carro: em cima da lataria vira chão; enfiado na frente, a frente leva. */
  naLataria(i, e) {
    const p = this.p, a = this.a, q = i * 3, h = this.lataria(p[q], p[q + 2]); if (h !== h) return; if (p[q + 1] > h - 0.32) { if (h > this.ch[i]) { this.ch[i] = h; this.emCima[i] = 1; } return; }
    const f = this.frente; if (!f) return; const d = (f.x - p[q]) * f.dx + (f.z - p[q + 2]) * f.dz + RAIO[i] * e; if (d <= 0 || d > 1.1) return; const k = Math.min(d, 0.3); p[q] += f.dx * k; p[q + 2] += f.dz * k; a[q] += f.dx * k * 0.6; a[q + 2] += f.dz * k * 0.6;
  }
  prender(i, j, d0, d1) { const p = this.p, a = i * 3, b = j * 3; let dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2]; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5; const alvo = d < d0 ? d0 : d > d1 ? d1 : d; if (alvo === d) return; const k = (d - alvo) / d, mi = MASSA[j] / (MASSA[i] + MASSA[j]); dx *= k; dy *= k; dz *= k; p[a] += dx * mi; p[a + 1] += dy * mi; p[a + 2] += dz * mi; const mj = 1 - mi; p[b] -= dx * mj; p[b + 1] -= dy * mj; p[b + 2] -= dz * mj; }
  /** Dos pontos para o vetor de pose, em relação ao corpo { x, y, z, ang }. */
  extrair() {
    const p = this.p, c = this.c, o = this.pose; const sa = Math.sin(c.ang), ca = Math.cos(c.ang); const L = (i, r) => { const x = p[i * 3] - c.x, y = p[i * 3 + 1] - c.y, z = p[i * 3 + 2] - c.z; r[0] = (x * ca - z * sa) / c.esc; r[1] = y / c.esc; r[2] = (x * sa + z * ca) / c.esc; return r; };
    const b = (this.loc ??= Array.from({ length: 16 }, () => [0, 0, 0])); for (let i = 0; i < 16; i++) L(i, b[i]); o.fill(0);
    const Rp = base(sub(b[3], b[0]), sub(b[1], b[2]), (this.r0 ??= new Float64Array(9))), Rt = base(sub(b[6], b[3]), sub(b[4], b[5]), (this.r1 ??= new Float64Array(9)));
    eulerDe(Rp, o, I.rx, I.ry, I.rz); o[I.x] = b[0][0]; o[I.y] = b[0][1] - 0.95; o[I.z] = b[0][2]; const rel = tv(Rp, Rt, (this.r2 ??= new Float64Array(9))); const e = [0, 0, 0]; eulerPara(rel, e); o[I.ab] = lim(e[0] * 0.45, -0.7, 1); o[I.ab_y] = lim(e[1] * 0.45, -0.7, 0.7); o[I.ab_z] = lim(e[2] * 0.45, -0.7, 0.7); o[I.pt] = lim(e[0] * 0.55, -0.8, 1.1); o[I.pt_y] = lim(e[1] * 0.55, -0.8, 0.8); o[I.pt_z] = lim(e[2] * 0.55, -0.8, 0.8);
    // o tronco desenhado dobra menos que o dos pontos: braços, pernas e cabeça miram a partir de onde os ossos ficaram de verdade, sem furar o chão
    const E = (this.esq ??= novoEsqueleto()), P = E.P, es = c.esc, ch = this.ch; calcularEsqueleto(E, o, c); let sobe = 0; for (const [i, r, k] of TRONCO) sobe = Math.max(sobe, ch[k] + r * es - P[i * 3 + 1]); if (sobe > 0) { o[I.y] += sobe / es; for (let i = 1; i < P.length; i += 3) P[i] += sobe; }
    const mira = (de, q, comp, r, sai) => { const d = [p[q * 3] - de[0], p[q * 3 + 1] - de[1], p[q * 3 + 2] - de[2]]; nz(d); const piso = (ch[q] + r * es - de[1]) / (comp * es); if (d[1] < piso) { const y = Math.min(0.98, piso), h = Math.hypot(d[0], d[2]) || 1e-4, k = Math.sqrt(1 - y * y) / h; d[0] *= k; d[2] *= k; d[1] = y; } if (sai) { sai[0] = de[0] + d[0] * comp * es; sai[1] = de[1] + d[1] * comp * es; sai[2] = de[2] + d[2] * comp * es; } return d; }; const osso = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], meio = [0, 0, 0];
    const dc = emLocal(E.R[O.peito], mira(osso(O.pescoco), 7, 0.175, 0.1)); const cx = lim(Math.atan2(dc[2], Math.max(0.05, dc[1])), -1.2, 1.2), cz = lim(-Math.asin(lim(dc[0], -1, 1)), -1, 1); o[I.pc] = cx * 0.45; o[I.cb] = cx * 0.55; o[I.pc_z] = cz * 0.45; o[I.cb_z] = cz * 0.55; o[I.cb_y] = lim(cz * 0.7, -0.8, 0.8); o[I.md] = 0.26;
    let d1 = mira(osso(O.braco_e), 8, 0.285, 0.045, meio); membro(E.R[O.peito], d1, mira(meio, 9, 0.35, 0.035), 1, o, I.ef, 1); d1 = mira(osso(O.braco_d), 10, 0.285, 0.045, meio); membro(E.R[O.peito], d1, mira(meio, 11, 0.35, 0.035), -1, o, I.df, 1); d1 = mira(osso(O.coxa_e), 12, 0.42, 0.055, meio); membro(E.R[O.quadril], d1, mira(meio, 13, 0.42, 0.05), 1, o, I.pef, -1); d1 = mira(osso(O.coxa_d), 14, 0.42, 0.055, meio); membro(E.R[O.quadril], d1, mira(meio, 15, 0.42, 0.05), -1, o, I.pdf, -1); o[I.ed] = 0.3; o[I.dd] = 0.35; o[I.em] = 0.05; o[I.dm] = 0.08; o[I.pep] = 0.6; o[I.pdp] = 0.55;
  }
}
const lim = (v, a, b) => (v < a ? a : v > b ? b : v); const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; const nz = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; }; const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Rotação com y para cima do corpo e x para a esquerda dele. */
function base(cima, esq, m) { nz(cima); const f = nz(cr(esq, cima)); const x = cr(cima, f); m[0] = x[0]; m[3] = x[1]; m[6] = x[2]; m[1] = cima[0]; m[4] = cima[1]; m[7] = cima[2]; m[2] = f[0]; m[5] = f[1]; m[8] = f[2]; return m; }
const tv = (a, b, o) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i] * b[j] + a[i + 3] * b[j + 3] + a[i + 6] * b[j + 6]; return o; };
const emLocal = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
/** Inverso de Ry(y)·Rx(x)·Rz(z) */
function eulerPara(m, e) { e[0] = Math.asin(lim(-m[5], -1, 1)); if (Math.abs(m[5]) < 0.9999) { e[1] = Math.atan2(m[2], m[8]); e[2] = Math.atan2(m[3], m[4]); } else { e[1] = Math.atan2(-m[6], m[0]); e[2] = 0; } return e; }
function eulerDe(m, o, a, b, c) { const e = eulerPara(m, [0, 0, 0]); o[a] = e[0]; o[b] = e[1]; o[c] = e[2]; }
/** Ângulos de um braço (dobra 1, para a frente) ou perna (dobra -1, para trás) a partir das duas direções. */
function membro(R, d1, d2, lado, o, i0, dobra) {
  const u = nz(emLocal(R, d1)), v = nz(emLocal(R, d2)); const cs = lim(u[0] * v[0] + u[1] * v[1] + u[2] * v[2], -1, 1); const ang = Math.acos(cs); let z = [v[0] - u[0] * cs, v[1] - u[1] * cs, v[2] - u[2] * cs]; const n = Math.hypot(...z); if (n < 0.06) { const t = [0, 0, 1]; const k = t[0] * u[0] + t[1] * u[1] + t[2] * u[2]; z = nz([t[0] - u[0] * k, t[1] - u[1] * k, t[2] - u[2] * k]); } else { nz(z); if (dobra < 0) { z[0] = -z[0]; z[1] = -z[1]; z[2] = -z[2]; } }
  const y = [-u[0], -u[1], -u[2]], x = cr(y, z); /* colunas x, y, z */ const B = Math.asin(lim(-y[0], -1, 1)), A = Math.atan2(y[2], y[1]), C = Math.atan2(z[0], x[0]); o[i0] = -A; o[i0 + 1] = lado * B; if (dobra > 0) { o[i0 + 3] = -lado * C; o[i0 + 4] = ang; } else { o[i0 + 2] = -lado * C; o[i0 + 3] = ang; }
}
export { JUNTA };
