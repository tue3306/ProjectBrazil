// O perfil de cima do carro: altura do capô, do vidro e do teto em cada ponto. Serve para o corpo atropelado rolar por cima da lataria, na simulação e no desenho.
const CARRO = [[1, 0.5], [0.94, 0.6], [0.44, 0.7], [0.1, 1], [-0.52, 1], [-0.76, 0.72], [-0.97, 0.66], [-1, 0.5]], CACAMBA = [[1, 0.5], [0.94, 0.58], [0.5, 0.66], [0.2, 1], [-0.12, 1], [-0.18, 0.62], [-1, 0.6]], ALTO = [[1, 0.94], [0.95, 1], [-1, 1]];
/** Carro baixo joga o corpo para cima do capô; van, caminhão e blindado batem de cara. */
export const baixo = (m) => !!m.bitola && m.alto < 1.95;
/** Altura da lataria acima do pé do carro naquele ponto, em metros; NaN fora dela. px, pz, ang: lugar do carro (o desenho passa o ponto entre dois passos). */
export function topoDoCarro(v, x, z, px = v.x, pz = v.z, ang = v.ang) {
  const f = v.f, m = f?.m; if (!m || !m.bitola || v.tombado) return NaN; const s = Math.sin(ang), c = Math.cos(ang), dx = x - px, dz = z - pz, a = dx * s + dz * c, b = -dx * c + dz * s; if (Math.abs(a) > f.hl || Math.abs(b) > f.hw) return NaN;
  const P = !baixo(m) ? ALTO : /picape/.test(v.modelo) ? CACAMBA : CARRO, u = a / f.hl; for (let i = 1; i < P.length; i++) if (u >= P[i][0]) { const [u1, h1] = P[i - 1], [u0, h0] = P[i]; return m.alto * (h0 + ((h1 - h0) * (u - u0)) / (u1 - u0)); } return m.alto * P[P.length - 1][1];
}
