// Duas faces no mesmo plano piscam quando a câmera anda (a placa de vídeo não sabe qual está na frente).
// Aqui a peça menor sobe 2,2 mm em cima da maior, camada por camada. Vale para todo modelo montado com o Molde.
// Só mexe em faces de peças diferentes, viradas para o mesmo lado, que se sobrepõem e têm cor ou superfície diferente.
const PASSO = 0.0022, PERTO = 0.0021, Q = 0.004, MIUDO = 1.2e-5;
/** Dois triângulos no plano (u, v) se sobrepõem? Eixo separador com folga: só encostar na borda não conta. */
function cobre(a, b) {
  for (let volta = 0; volta < 2; volta++) { const p = volta ? b : a, o = volta ? a : b; for (let i = 0; i < 6; i += 2) { const j = (i + 2) % 6; let nx = p[j + 1] - p[i + 1], ny = p[i] - p[j]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (let k = 0; k < 6; k += 2) { const s = p[k] * nx + p[k + 1] * ny, t = o[k] * nx + o[k + 1] * ny; if (s < a0) a0 = s; if (s > a1) a1 = s; if (t < b0) b0 = t; if (t > b1) b1 = t; } if (a1 - b0 < 0.0005 || b1 - a0 < 0.0005) return false; } }
  return true;
}
/** partes: [{ pos, cor, sup, ind, ini }]: listas do Molde ou de uma geometria. ini: primeiro índice de cada peça. cruzado: só compara peças de partes diferentes. */
export function afastarRentes(partes, cruzado = false) {
  const planos = new Map(); let peca = 0, movidos = 0;
  for (let q = 0; q < partes.length; q++) {
    const { pos: P, ind: I, ini } = partes[q]; let k = 0; const n = I.length; peca++;
    for (let i = 0; i < n; i += 3) {
      while (k < ini.length && ini[k] <= i) { k++; peca++; }
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2]; let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = Math.sqrt(x * x + y * y + z * z); if (l < MIUDO * 2) continue; x /= l; y /= l; z /= l; const d = x * P[a] + y * P[a + 1] + z * P[a + 2];
      const chave = (Math.floor(x * 24 + 24.37) * 50 + Math.floor(y * 24 + 24.37)) * 50 + Math.floor(z * 24 + 24.37), f = Math.floor(d / Q); const id = chave * 65536 + (f + 32768); let g = planos.get(id); if (!g) planos.set(id, (g = [])); g.push({ q, i, x, y, z, d, peca, area: l / 2 });
    }
  }
  for (const [id, base] of planos) {
    const viz = planos.get(id + 1); let varias = false; for (let i = 1; i < base.length; i++) if (base[i].peca !== base[0].peca) { varias = true; break; } if (!varias && !viz) continue; const todas = viz ? base.concat(viz) : base; if (todas.length > 1600) continue;
    // as faces de cada peça neste plano, da maior para a menor
    const por = new Map(); for (const t of todas) { if (Math.abs(t.d - base[0].d) > Q * 2) continue; let g = por.get(t.peca); if (!g) por.set(t.peca, (g = { t: [], area: 0, peca: t.peca, q: t.q })); g.t.push(t); g.area += t.area; } if (por.size < 2) continue; const l = [...por.values()].sort((a, b) => b.area - a.area || a.peca - b.peca);
    const plana = (t) => { if (t.p2) return t.p2; const { pos: P, ind: I } = partes[t.q], ax = Math.abs(t.y) > 0.7 ? [0, 2] : Math.abs(t.x) > 0.7 ? [2, 1] : [0, 1]; const r = []; for (let k = 0; k < 3; k++) { const v = I[t.i + k] * 3; r.push(P[v + ax[0]], P[v + ax[1]]); } return (t.p2 = r); };
    const cor = (t) => { if (t.c) return t.c; const { cor: C, sup: S, ind: I } = partes[t.q]; const r = [0, 0, 0, S[I[t.i]]]; for (let k = 0; k < 3; k++) for (let e = 0; e < 3; e++) r[e] += C[I[t.i + k] * 3 + e] / 3; return (t.c = r); };
    for (let j = 1; j < l.length; j++) {
      const m = l[j]; let sobe = 0; for (let i = 0; i < j; i++) { const o = l[i]; if (cruzado && o.q === m.q) continue; for (const a of m.t) for (const b of o.t) { const h = a.d + sobe - b.d; if (h > PERTO || h < -PERTO || a.x * b.x + a.y * b.y + a.z * b.z < 0.9992) continue; const ca = cor(a), cb = cor(b); if (ca[3] === cb[3] && Math.abs(ca[0] - cb[0]) + Math.abs(ca[1] - cb[1]) + Math.abs(ca[2] - cb[2]) < 0.012) continue; if (cobre(plana(a), plana(b))) sobe += PASSO - h; } }
      if (sobe <= 0) continue; const { pos: P, ind: I } = partes[m.q]; const feitos = new Set(); for (const t of m.t) { t.d += sobe; for (let k = 0; k < 3; k++) { const v = I[t.i + k]; if (feitos.has(v)) continue; feitos.add(v); P[v * 3] += t.x * sobe; P[v * 3 + 1] += t.y * sobe; P[v * 3 + 2] += t.z * sobe; movidos++; } }
    }
  }
  return movidos;
}
/** Partes já viradas geometria (corpo, luz, vidro, folha...): compara uma com a outra. */
export function afastarPartes(geos) { const l = geos.filter((g) => g?.index && g.userData.ini).map((g) => ({ pos: g.attributes.position.array, cor: g.attributes.color.array, sup: g.attributes.sup.array, ind: g.index.array, ini: g.userData.ini, g })); if (l.length > 1 && afastarRentes(l, true)) for (const q of l) q.g.attributes.position.needsUpdate = true; }
