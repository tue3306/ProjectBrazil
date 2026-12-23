// O ar do cordão: vento abafado que não refresca, assobio em arame e placa, e o peito de quem está de máscara.
const par = (o, seg) => [o.vazio(seg), o.vazio(seg)], leito = (o, seg, cor = 'rosa') => o.laco(o[cor](seg + 0.8), 0.8);
export const cordao = {
  /** Vento surdo, pesado, que vai e volta como se a mata respirasse. Por cima, um chiado fino de coisa que encosta. */
  gas_vento: { n: 2, sr: 22050, laco: true, vol: 0.62, grupo: 'ambiente', faz(o) {
    const seg = 19, m = o.vagueio(seg, 0.22, true), f = o.vagueio(seg, 0.6, true); return par(o, seg).map((_, k) => {
      const d = o.n(0.5 * k), g = (i) => { const u = 0.5 + 0.5 * m[(i + d) % m.length]; return 0.22 + 0.78 * u * u; }, G = (t) => g(Math.min(m.length - 1, Math.floor(t * o.sr))), r = leito(o, seg, 'marrom'), h = leito(o, seg);
      o.varrer(r, 'baixa', (t) => 140 + 420 * G(t), 1); o.varrer(h, 'banda', (t) => 2300 + 900 * G(t), 1.4); for (let i = 0; i < r.length; i++) r[i] = r[i] * 1.7 * g(i) + h[i] * 0.11 * (0.5 + 0.5 * f[(i + d) % f.length]) * g(i); return r; }); } },
  /** Duas notas de vento que quase combinam e batem uma na outra. Não chega a ser voz. */
  gas_assobio: { n: 3, sr: 22050, laco: true, vol: 0.26, grupo: 'ambiente', faz(o) {
    const seg = 16, p = par(o, seg), base = [392, 349, 311][Math.floor(o.s.n() * 3)] * o.perto(1, 0.02); for (let k = 0; k < 3; k++) { const f = base * [1, 1.0595, 1.498][k], v = o.vagueio(seg, 0.3 + 0.13 * k, true), t2 = o.vagueio(seg, 0.8, true), r = leito(o, seg), em = (t) => Math.min(v.length - 1, Math.floor(t * o.sr)); o.varrer(r, 'banda', (t) => f * (1 + 0.035 * v[em(t)] + 0.008 * t2[em(t)]), 48); for (let i = 0; i < r.length; i++) { const u = 0.5 + 0.5 * v[(i + k * 9000) % v.length]; r[i] *= u * u * u; } o.porLado(p, r, 0, [0.9, 0.7, 0.35][k], [-0.7, 0.6, 0.1][k]); } return p; } },
  /** Puxa pelo filtro, solta pela válvula: ar apertado dentro de borracha. */
  respira_mascara: { n: 5, sr: 32000, vol: 0.3, ref: 1.6, grupo: 'corpo', faz(o) {
    const a = 0.85 + o.s.n() * 0.2, b = o.vazio(a * 2.5 + 0.1), puxa = o.rosa(a), solta = o.rosa(a * 1.1); o.varrer(puxa, 'banda', (t) => 900 + 900 * Math.sin((t / a) * Math.PI), 2.2); o.env(puxa, [[0, 0], [a * 0.18, 0.7], [a * 0.75, 1], [a, 0]]); o.varrer(solta, 'banda', (t) => 620 - 220 * (t / a), 1.6); o.env(solta, [[0, 0], [0.04, 1], [a * 0.5, 0.55], [a * 1.1, 0]]); o.somar(b, puxa, 0.02, 0.7); o.modal(b, 0.02 + a, [[420, 0.03, 1], [980, 0.018, 0.6], [1900, 0.01, 0.3]], { g: 0.16, contato: 0.0012 }); o.somar(b, solta, a + 0.1, 1); o.modal(b, a * 2.15 + 0.1, [[300, 0.035, 1], [760, 0.02, 0.5]], { g: 0.1, contato: 0.0016 }); return o.bordas(o.sala(b, 0.0022, 0.55), 0.01, 0.05); } },
  /** O ar que não vem: garganta fechando depois da linha. */
  sufoca: { n: 4, sr: 32000, vol: 0.44, ref: 2.5, grupo: 'corpo', faz(o) {
    const d = 0.8 + o.s.n() * 0.2, b = o.vazio(d + 0.15), r = o.rosa(d); o.varrer(r, 'banda', (t) => 700 + 1500 * (t / d), 4); const w = 24 + o.s.n() * 9; for (let i = 0; i < r.length; i++) r[i] *= 0.35 + 0.65 * Math.abs(Math.sin((i / o.sr) * 3.1416 * w)); o.env(r, [[0, 0], [d * 0.3, 1], [d * 0.85, 0.8], [d, 0]]); o.somar(b, r, 0.01, 1); o.atrito(b, 0.03, d * 0.9, () => w * 1.6, [[260, 0.02, 1], [540, 0.014, 0.8], [1250, 0.009, 0.4]], { g: 0.4, irregular: 0.6, env: (u) => u }); return o.bordas(b, 0.01, 0.06); } },
};
