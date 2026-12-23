// Aleatoriedade com semente: cada sistema tem o seu sorteio, e a mesma semente dá sempre o mesmo resultado.
export function mistura(...partes) {
  let h = 2166136261 >>> 0;
  for (const p of partes) {
    const s = typeof p === 'number' ? p | 0 : String(p);
    if (typeof s === 'number') { h = Math.imul(h ^ (s & 0xffff), 16777619); h = Math.imul(h ^ (s >>> 16), 16777619); }
    else for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    h ^= h >>> 13;
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
export class Sorteio {
  constructor(semente = 1) { this.estado = semente >>> 0; }
  /** 0 ≤ n < 1 */
  n() { let t = (this.estado = (this.estado + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  entre(a, b) { return a + (b - a) * this.n(); }
  /** Inteiro de a até b, incluindo os dois. */
  inteiro(a, b) { return a + Math.floor(this.n() * (b - a + 1)); }
  chance(p) { return this.n() < p; }
  um(lista) { return lista[Math.floor(this.n() * lista.length)]; }
  /** Escolhe a chave de { chave: peso }. */
  porPeso(pesos) { let total = 0; for (const k in pesos) total += pesos[k]; let v = this.n() * total; let ultimo; for (const k in pesos) { ultimo = k; v -= pesos[k]; if (v < 0) return k; } return ultimo; }
  embaralhar(lista) { const l = [...lista]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.n() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
  /** Curva em sino aproximada, média 0 e desvio 1. */
  sino() { return (this.n() + this.n() + this.n() + this.n() + this.n() + this.n() - 3) * 1.414; }
}
/** Ruído suave de valor em 2D, 0 a 1. */
export function ruido(semente, x, z) {
  const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const h = (a, b) => mistura(semente, a, b) / 4294967296;
  const a = h(x0, z0), b = h(x0 + 1, z0), c = h(x0, z0 + 1), d = h(x0 + 1, z0 + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Conjunto de sorteios por sistema, que pode ser salvo e recuperado. */
export class Sementes {
  constructor(base) { this.base = String(base); this.sorteios = {}; }
  para(sistema) { return (this.sorteios[sistema] ??= new Sorteio(mistura(this.base, sistema))); }
  salvar() { return Object.fromEntries(Object.entries(this.sorteios).map(([k, s]) => [k, s.estado])); }
  carregar(d) { for (const [k, e] of Object.entries(d || {})) if (Number.isInteger(e)) this.para(k).estado = e >>> 0; }
}
