// O caminho que o celular propõe: anda pelas vias do mapa de antes de tudo. Não sabe de ponte caída nem de rua tomada.
import { PISO } from '../world/tabelas.js';
const LADO = 48;
export class Rotas {
  /** br: quanto vale cada metro de rodovia federal (menor que 1: o caminho prefere a BR, onde dá para correr). */
  constructor(vias, b, br = 1) { this.b = b; this.br = br > 0 && br < 1 ? br : 1; this.eBR = new Set(this.br < 1 ? Object.keys(vias).filter((id) => vias[id].br) : []); this.nos = []; this.grade = new Map(); this.#montar(vias); }
  #no(x, z, via) { const n = { i: this.nos.length, x, z, via, para: [] }; this.nos.push(n); const c = `${Math.floor(x / LADO)},${Math.floor(z / LADO)}`; const l = this.grade.get(c); if (l) l.push(n); else this.grade.set(c, [n]); return n; }
  #ligar(a, b) { const d = Math.hypot(a.x - b.x, a.z - b.z) * (a.via === b.via && this.eBR.has(a.via) ? this.br : 1); a.para.push([b.i, d]); b.para.push([a.i, d]); }
  #montar(vias) {
    for (const [id, v] of Object.entries(vias)) {
      if (v.tipo === 'trilho' || !(v.pontos?.length > 1)) continue; let antes = null;
      for (let i = 0; i < v.pontos.length; i++) { const [x, z] = v.pontos[i]; if (i) { const [a, b] = v.pontos[i - 1], n = Math.max(1, Math.ceil(Math.hypot(x - a, z - b) / this.b.passo_m)); for (let q = 1; q <= n; q++) { const novo = this.#no(a + ((x - a) * q) / n, b + ((z - b) * q) / n, id); this.#ligar(antes, novo); antes = novo; } } else antes = this.#no(x, z, id); }
    }
    // passagem que não é via do mapa (rua de vila, plataforma, rua de quadra): só a rota sabe dela. Fica de fora no mundo em que as pontas não existem
    (this.b.ligas || []).forEach((l, i) => { if (![l[0], l.at(-1)].every(([x, z]) => !this.perto(x, z, this.b.liga_m).next().done)) return; let antes = null; l.forEach(([x, z], k) => { const [a, b] = l[k - 1] || [x, z], n = k ? Math.max(1, Math.ceil(Math.hypot(x - a, z - b) / this.b.passo_m)) : 1; for (let q = 1; q <= n; q++) { const novo = this.#no(a + ((x - a) * q) / n, b + ((z - b) * q) / n, `liga${i}`); if (antes) this.#ligar(antes, novo); antes = novo; } }); });
    for (const n of this.nos) for (const m of this.perto(n.x, n.z, this.b.liga_m)) if (m.i > n.i && m.via !== n.via) this.#ligar(n, m);
    // via que desemboca numa rua de bairro, e não noutra via: a ponta liga na via mais perto
    for (const n of this.nos) { if (n.para.length !== 1) continue; let m = null, d = this.b.ponta_m; for (const q of this.perto(n.x, n.z, d)) { const e = Math.hypot(q.x - n.x, q.z - n.z); if (q.via !== n.via && e < d) { d = e; m = q; } } if (m) this.#ligar(n, m); }
  }
  *perto(x, z, raio) { for (let a = Math.floor((x - raio) / LADO); a <= Math.floor((x + raio) / LADO); a++) for (let b = Math.floor((z - raio) / LADO); b <= Math.floor((z + raio) / LADO); b++) for (const n of this.grade.get(`${a},${b}`) || []) if (Math.hypot(n.x - x, n.z - z) <= raio) yield n; }
  /** [[x, z], ...] do ponto a até o ponto b. Perto, ou sem via que preste, vai em linha reta. */
  tracar(ax, az, bx, bz) {
    const reto = Math.hypot(ax - bx, az - bz), direto = [[ax, az], [bx, bz]]; if (reto < this.b.reto_m) return direto;
    const saidas = [...this.perto(ax, az, this.b.entra_m)], fim = new Map(); for (const n of this.perto(bx, bz, this.b.entra_m)) fim.set(n.i, Math.hypot(n.x - bx, n.z - bz) * this.b.fora_da_via); if (!saidas.length || !fim.size) return direto;
    const custo = new Float64Array(this.nos.length).fill(Infinity), veio = new Int32Array(this.nos.length).fill(-1), fila = new Fila(); for (const n of saidas) { const c = Math.hypot(n.x - ax, n.z - az) * this.b.fora_da_via; custo[n.i] = c; fila.por(n.i, c + Math.hypot(n.x - bx, n.z - bz) * this.br); }
    let melhor = reto < this.b.volta_m ? reto * this.b.fora_da_via : Infinity, chega = -1; // perto, cortar pelo mato ganha de volta grande; longe, só estrada serve
    while (fila.n) { const [i, f] = fila.tirar(); if (f >= melhor) break; const n = this.nos[i], c = custo[i]; if (fim.has(i) && c + fim.get(i) < melhor) { melhor = c + fim.get(i); chega = i; } for (const [q, d] of n.para) if (c + d < custo[q] - 1e-6) { custo[q] = c + d; veio[q] = i; fila.por(q, c + d + Math.hypot(this.nos[q].x - bx, this.nos[q].z - bz) * this.br); } }
    if (chega < 0) return direto; const l = []; for (let i = chega; i >= 0; i = veio[i]) l.push([this.nos[i].x, this.nos[i].z]); l.reverse(); return [[ax, az], ...l, [bx, bz]];
  }
}
const RUA = new Set(['asfalto', 'asfalto_velho', 'paralelepipedo', 'faixa_branca', 'faixa_amarela', 'tabua_ponte'].map((n) => PISO[n])), PASSEIO = new Set(['calcada', 'pedra_portuguesa', 'cimento', 'degrau_cimento', 'degrau_pintado', 'terra_vermelha', 'terra', 'laje'].map((n) => PISO[n])), AGUA = new Set(['agua_rasa', 'agua_funda'].map((n) => PISO[n])); const Q = 4;
/** O começo da rota, rua por rua, no pedaço do mundo que já está montado em volta da pessoa. Devolve { l, ate }: a linha nova e o ponto onde o detalhe acaba (null se foi até o destino). */
export function detalhar(mundo, linha) {
  const [ax, az] = linha[0], tem = (x, z) => !!mundo.setor(x, z); if (!tem(ax, az)) return { l: linha, ate: null };
  // até onde a linha grossa anda dentro do que está montado
  let fx = ax, fz = az, seg = 1, acabou = true; fora: for (let i = 1; i < linha.length; i++) { const [x0, z0] = linha[i - 1], [x1, z1] = linha[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 8)); for (let q = 1; q <= n; q++) { const x = x0 + ((x1 - x0) * q) / n, z = z0 + ((z1 - z0) * q) / n; if (!tem(x, z)) { acabou = false; break fora; } fx = x; fz = z; seg = i; } }
  const cx = (v) => Math.floor(v / Q), alvoX = cx(fx), alvoZ = cx(fz), ix = cx(ax), iz = cx(az), R = 110, L = R * 2 + 1; if (Math.abs(alvoX - ix) > R || Math.abs(alvoZ - iz) > R || (alvoX === ix && alvoZ === iz)) return { l: linha, ate: null };
  const preco = new Float32Array(L * L), custo = new Float32Array(L * L).fill(Infinity), veio = new Int32Array(L * L).fill(-1), fila = new Fila(), id = (x, z) => (z - iz + R) * L + (x - ix + R); const vale = (x, z, k) => { if (preco[k]) return preco[k]; const mx = x * Q + 2, mz = z * Q + 2; if (!tem(mx, mz)) return (preco[k] = 1e6); const p = mundo.piso(mx, mz, 0); return (preco[k] = mundo.predio(mx, mz, 0) ? 14 : RUA.has(p) ? 1 : PASSEIO.has(p) ? 1.6 : AGUA.has(p) ? 30 : 4); };
  const de = id(ix, iz), ate = id(alvoX, alvoZ), falta = (x, z) => Math.hypot(x - alvoX, z - alvoZ); custo[de] = 0; fila.por(de, falta(ix, iz)); let achou = false; while (fila.n) { const [k, f] = fila.tirar(); if (k === ate) { achou = true; break; } const x = (k % L) - R + ix, z = ((k / L) | 0) - R + iz; if (f > custo[k] + falta(x, z) + 1e-3) continue; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if ((!a && !b) || Math.abs(x + a - ix) > R || Math.abs(z + b - iz) > R) continue; const q = id(x + a, z + b), v = vale(x + a, z + b, q); if (v >= 1e6) continue; const c = custo[k] + v * (a && b ? 1.4142 : 1); if (c < custo[q] - 1e-4) { custo[q] = c; veio[q] = k; fila.por(q, c + falta(x + a, z + b)); } } }
  if (!achou) return { l: linha, ate: null }; const passos = []; for (let k = veio[ate]; k >= 0 && k !== de; k = veio[k]) passos.push([((k % L) - R + ix) * Q + 2, (((k / L) | 0) - R + iz) * Q + 2]); passos.reverse(); const l = [[ax, az]]; passos.forEach((p, i) => { const a = passos[i - 1], d = passos[i + 1]; if (!a || !d || (p[0] - a[0]) * (d[1] - p[1]) !== (p[1] - a[1]) * (d[0] - p[0])) l.push(p); }); l.push([fx, fz]); if (!acabou) l.push(...linha.slice(seg)); return { l, ate: acabou ? null : [fx, fz] };
}
/** Fila que entrega sempre o menor. */
class Fila {
  constructor() { this.v = []; } get n() { return this.v.length; }
  por(i, f) { const v = this.v; let k = v.push([i, f]) - 1; while (k) { const p = (k - 1) >> 1; if (v[p][1] <= f) break; v[k] = v[p]; k = p; } v[k] = [i, f]; }
  tirar() { const v = this.v, topo = v[0], u = v.pop(); if (v.length) { let k = 0; for (;;) { let f = 2 * k + 1; if (f >= v.length) break; if (f + 1 < v.length && v[f + 1][1] < v[f][1]) f++; if (v[f][1] >= u[1]) break; v[k] = v[f]; k = f; } v[k] = u; } return topo; }
}
export const comprimento = (l) => { let d = 0; for (let i = 1; i < l.length; i++) d += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return d; };
