// De quem é cada parede. O corte que mostra a pessoa dentro de casa só abre o prédio dela e os que tapam de verdade a pessoa ou o cômodo dela;
// o prédio colado do lado ou atrás continua inteiro. Escreve em U: uDono, uPredioTopo, uCobreDono, uCobreTopo, as vagas 2 em diante de uCobre e uViz.
import { U, COBREM, VIZINHOS } from './material.js';
/** Marca de quem não é de prédio nenhum (muro da rua, terreno, tinta de pista). */
export const SEM_DONO = 65535;
const PE = 3, DE_CENA = 2, NADA = -1e4, PERTO = 6.5, LONGE = 8.5; const suave = (a, b, v, dt) => b + (a - b) * Math.exp(-v * dt);
const area = (p) => p.vista || [p.x0, p.z0, p.x1, p.z1];
const conta = (a, b, c, d) => { let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(d, 1640531513)) | 0; h = Math.imul(h ^ (h >>> 15), 1274126177); return (((h ^ (h >>> 13)) >>> 0) % 65533) + 1; };
/** Número do prédio que vai em cada vértice de parede, piso e telhado dele (caneta.dono). Sai do contorno: o mesmo em todo bloco e em toda partida. */
export const donoDe = (p) => conta(...area(p));
const topoDe = (p, y = 0) => (p.base ?? y) + (p.pisos || 1) * PE;

export class Recorte {
  constructor() { this.zerar(); }
  zerar() { this.vagas = Array.from({ length: COBREM - DE_CENA }, () => ({ p: null, q: 0 })); this.quer = []; this.frente = new Set(); this.fator = new Array(DE_CENA).fill(1); this.era = new Array(DE_CENA).fill(0); this.sala = null; this.jx = this.jz = this.cx = 1e9; this.t = 9; this.chave = ''; U.uDono.value = 0; for (let i = 0; i < COBREM; i++) { U.uCobreQ.value[i] = 0; U.uCobreDono.value[i] = 0; } U.uVizY.value.fill(NADA); }
  /** Prédios que tapam a própria pessoa: na frente dela para a câmera, num leque que abre com a distância (o mesmo do trecho baixado em material.js). Quem está só do lado ou atrás não conta. */
  #tapamPessoa(m, meu, y, j) {
    const cx = U.uCamera.value.x, cz = U.uCamera.value.z, inc = U.uInclina.value || 1, l = []; for (let s = 0.4; s < 14 && l.length < this.vagas.length; s += 0.6) for (const d of [0, -0.7, 0.7, -1.4, 1.4, -2.1, 2.1]) { if (Math.abs(d) > 0.55 + s * 0.8) continue; const p = m.predio(j.x + cx * s + cz * d, j.z + cz * s - cx * d, 0); if (p && p !== meu && p.id !== meu?.id && !l.includes(p) && topoDe(p, y) + 1.1 - y > s / inc) l.push(p); } return l;
  }
  /** Prédios altos entre a câmera e o pedaço do cômodo em volta da pessoa: tapariam quem está com ela na sala. Os que tapam mais perto vêm primeiro; quem já abriu só fecha com folga. */
  #tapamSala(m, sala, meu, y, j) {
    const cx = U.uCamera.value.x, cz = U.uCamera.value.z, inc = U.uInclina.value || 1, perto = new Map(); const x0 = Math.max(sala.x0 + 0.5, j.x - LONGE), x1 = Math.min((sala.x1 ?? sala.x0 + (sala.w || 1)) - 0.5, j.x + LONGE), z0 = Math.max(sala.z0 + 0.5, j.z - LONGE), z1 = Math.min((sala.z1 ?? sala.z0 + (sala.d || 1)) - 0.5, j.z + LONGE);
    for (let b = 0; b < 7; b++) for (let a = 0; a < 7; a++) { const x = x0 + ((x1 - x0) * a) / 6, z = z0 + ((z1 - z0) * b) / 6, d = Math.hypot(x - j.x, z - j.z); if (d > LONGE) continue; for (let s = 0.8; s < 20; s += 1.2) { const p = m.predio(x + cx * s, z + cz * s, 0); if (p && p !== meu && topoDe(p, y) + 0.6 - y > s / inc && !(perto.get(p) <= d)) perto.set(p, d); } }
    return [...perto].filter(([p, d]) => d < PERTO || this.quer.includes(p)).sort((a, b) => a[1] - b[1]).slice(0, this.vagas.length).map((q) => q[0]);
  }
  #acha(m, r) { for (const p of m.setor(r.x, r.y)?.predios || []) { const a = area(p); if (a[0] === r.x && a[1] === r.y && a[2] === r.z && a[3] === r.w) return p; } return null; }
  /** Prédios encostados nos que estão abertos: o que é deles não entra no corte. */
  #vizinhos(m, abertos) {
    const l = [], donos = new Set(abertos.map((r) => conta(r.x, r.y, r.z, r.w))), vistos = new Set(); for (const r of abertos) for (const [x, z] of [[r.x - 1, r.y - 1], [r.z + 1, r.y - 1], [r.x - 1, r.w + 1], [r.z + 1, r.w + 1]]) { const s = x < 0 || z < 0 ? null : m.setor(x, z); if (!s) continue; for (const p of s.predios) { if (!p?.pisos || vistos.has(p)) continue; const a = area(p); if (a[0] > r.z + 0.8 || a[2] < r.x - 0.8 || a[1] > r.w + 0.8 || a[3] < r.y - 0.8) continue; vistos.add(p); if (!donos.has(donoDe(p))) l.push([a, topoDe(p)]); } }
    for (let i = 0; i < VIZINHOS; i++) { const v = l[i]; if (v) U.uViz.value[i].set(...v[0]); U.uVizY.value[i] = v ? v[1] : NADA; }
  }
  /** Depois que cena.js escreveu uPredio e as duas primeiras vagas de uCobre (quem tapa a pessoa). */
  quadro(dt, sim) {
    const m = sim.mundo, j = sim.jogador, sala = m.comodo(j.x, j.z, j.k), meu = sala ? m.predio(j.x, j.z, j.k) : null; if (meu) { U.uDono.value = donoDe(meu); U.uPredioTopo.value = topoDe(meu); }
    const Q = U.uCobreQ.value, C = U.uCobre.value, D = U.uCobreDono.value; if (U.uPorao.value > 0.5) { /* debaixo da terra a casa da rua nem aparece: não há o que abrir, e abrir sumia com os móveis da sala ao lado */ this.quer = []; this.sala = null; for (const v of this.vagas) v.p = null, (v.q = 0); for (let i = 0; i < COBREM; i++) Q[i] = D[i] = 0; for (let i = 0; i < VIZINHOS; i++) U.uVizY.value[i] = NADA; return; } for (let i = 0; i < DE_CENA; i++) D[i] = Q[i] > 0 ? conta(C[i].x, C[i].y, C[i].z, C[i].w) : 0;
    if (!meu && U.uDentro.value === 0) U.uDono.value = 0; const y = sala ? m.altura(j.x, j.z, j.k) : j.y || 0; if (sala !== this.sala || Math.hypot(j.x - this.jx, j.z - this.jz) > 0.4 || Math.abs(U.uCamera.value.x - this.cx) > 0.02 || (this.t += dt) > 1.5) { this.sala = sala; this.jx = j.x; this.jz = j.z; this.cx = U.uCamera.value.x; this.t = 0; const pes = this.#tapamPessoa(m, meu, y, j); this.frente = new Set(pes.map(donoDe)); this.quer = [...new Set([...pes, ...(sala && j.k >= 0 ? this.#tapamSala(m, sala, meu, y, j) : [])])].slice(0, this.vagas.length); }
    for (let i = 0; i < DE_CENA; i++) { const na = D[i] && this.frente.has(D[i]) ? 1 : 0; if (D[i] !== this.era[i]) { this.era[i] = D[i]; this.fator[i] = na; } this.fator[i] = Math.abs(this.fator[i] - na) < 0.015 ? na : suave(this.fator[i], na, 9, dt); Q[i] *= this.fator[i]; if (!Q[i]) D[i] = 0; } /* cena.js abre também quem está ao lado: aqui só fica quem tapa mesmo */
    const naCena = (p) => { const d = donoDe(p); for (let i = 0; i < DE_CENA; i++) if (D[i] === d) return Q[i]; return 0; }; const quer = this.quer.filter((p) => naCena(p) < 0.98);
    for (const v of this.vagas) if (v.q < 0.02 && !quer.includes(v.p)) v.p = null; for (const p of quer) if (!this.vagas.some((v) => v.p === p)) { const v = this.vagas.find((w) => !w.p); if (v) { v.p = p; v.q = naCena(p); } }
    this.vagas.forEach((v, n) => { const i = n + DE_CENA; if (!v.p) { Q[i] = 0; D[i] = 0; return; } const quero = quer.includes(v.p); v.q = !quero && naCena(v.p) >= 0.98 ? 0 : suave(v.q, quero ? 1 : 0, 9, dt); if (v.q > 0.985) v.q = 1; C[i].set(...area(v.p)); U.uCobreY.value[i] = Math.max(0, (v.p.base ?? y) - U.uPiso.value); Q[i] = v.q; D[i] = donoDe(v.p); });
    let chave = `${U.uDono.value}`; for (let i = 0; i < COBREM; i++) chave += `,${D[i]}`; if (chave === this.chave && (this.tv = (this.tv || 0) + dt) < 2) return; this.chave = chave; this.tv = 0;
    const abertos = []; if (U.uDono.value) abertos.push(U.uPredio.value); for (let i = 0; i < COBREM; i++) if (D[i]) { abertos.push(C[i]); const p = this.#acha(m, C[i]); U.uCobreTopo.value[i] = p ? topoDe(p) : 1e4; } this.#vizinhos(m, abertos);
  }
}
