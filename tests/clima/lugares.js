// Acha lugares no mapa carregado para os testes.
/** Célula de rua a céu aberto com a maior rampa por perto: { x, z, g } */
export function ladeiraPerto(sim, cx, cz, raio) {
  const m = sim.mundo; let melhor = null; for (let x = Math.floor(cx) - raio; x < cx + raio; x += 2) for (let z = Math.floor(cz) - raio; z < cz + raio; z += 2) {
    if (!m.pronto(x, z) || m.comodo(x, z, 0) || m.coberto(x, z, 0) || m.solido(x, z, 0)) continue; const h = m.altura(x, z, 0), a = m.altura(x + 2, z, 0), b = m.altura(x - 2, z, 0), c = m.altura(x, z + 2, 0), d = m.altura(x, z - 2, 0); if ([h, a, b, c, d].some(Number.isNaN)) continue; const g = Math.hypot(a - b, c - d) / 4; if (g > 0.12 && g < 0.6 && (!melhor || g > melhor.g) && ['terra', 'cimento', 'asfalto', 'laje'].includes(sim.mundo.nomePiso?.(x, z, 0) ?? 'terra')) melhor = { x, z, g };
  } return melhor;
}
