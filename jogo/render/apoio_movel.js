// Coisa em cima de móvel: em que altura e até onde vai o tampo de verdade. O mapa anota "sobre" (id do móvel) e "alt" (altura do tampo no papel);
// aqui a altura sai do próprio desenho, para o rádio não afundar na cômoda nem boiar nela.
const guardados = new WeakMap();
/** Tampo do modelo: { y, x0, x1, z0, z1 } na medida do modelo, ou null. alto = altura anotada em data/moveis.json. */
export function tampoDe(partes, alto = 1) {
  const g = guardados.get(partes); if (g !== undefined) return g; const PASSO = 0.02, faixa = new Map();
  for (const p of partes) {
    if (p.papel === 'vidro' || p.papel === 'luz') continue; const a = p.geo.attributes.position, ix = p.geo.index, n = ix ? ix.count : a.count;
    for (let i = 0; i < n; i += 3) {
      const A = ix ? ix.getX(i) : i, B = ix ? ix.getX(i + 1) : i + 1, C = ix ? ix.getX(i + 2) : i + 2; const ax = a.getX(A), ay = a.getY(A), az = a.getZ(A), ux = a.getX(B) - ax, uy = a.getY(B) - ay, uz = a.getZ(B) - az, vx = a.getX(C) - ax, vy = a.getY(C) - ay, vz = a.getZ(C) - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, area = Math.hypot(nx, ny, nz) / 2; if (area < 1e-5 || Math.abs(ny) / (area * 2) < 0.96) continue; const y = ay + (uy + vy) / 3; if (y < alto * 0.6 || y > alto * 1.12 + 0.04) continue;
      const c = Math.round(y / PASSO); let f = faixa.get(c); if (!f) faixa.set(c, (f = { area: 0, y: 0, x0: 9, x1: -9, z0: 9, z1: -9 })); f.area += area; f.y += y * area; for (const q of [A, B, C]) { const x = a.getX(q), z = a.getZ(q); if (x < f.x0) f.x0 = x; if (x > f.x1) f.x1 = x; if (z < f.z0) f.z0 = z; if (z > f.z1) f.z1 = z; }
    }
  }
  let maior = 0; for (const f of faixa.values()) maior = Math.max(maior, f.area); let r = null; for (const f of faixa.values()) if (f.area > maior * 0.7 && f.area > 0.03 && (!r || f.y / f.area > r.y)) r = { y: f.y / f.area, x0: f.x0, x1: f.x1, z0: f.z0, z1: f.z1 };
  guardados.set(partes, r); return r;
}
const gira = (x, z, r) => (r === 0 ? [x, z] : r === 1 ? [z, -x] : r === 2 ? [-x, -z] : [-z, x]);
const caixa = (b, r) => { const [a, c] = gira(b.x0, b.z0, r), [d, e] = gira(b.x1, b.z1, r); return { x0: Math.min(a, d), x1: Math.max(a, d), z0: Math.min(c, e), z1: Math.max(c, e) }; };
/** Onde a coisa fica: { y, dx, dz } somados ao centro da célula dela. movel = objeto de apoio; partes e meu = modelos dos dois; c = centro da coisa; cm = centro do móvel. */
export function emCimaDe(movel, partes, alto, o, meu, c, cm) {
  const t = tampoDe(partes, alto); const y = cm.y + (t?.y ?? alto); let b = null; for (const p of meu) { const q = p.geo.boundingBox; b = b ? { x0: Math.min(b.x0, q.min.x), x1: Math.max(b.x1, q.max.x), z0: Math.min(b.z0, q.min.z), z1: Math.max(b.z1, q.max.z), y: Math.min(b.y, q.min.y) } : { x0: q.min.x, x1: q.max.x, z0: q.min.z, z1: q.max.z, y: q.min.y }; }
  let dx = 0, dz = 0; if (t && b) { const T = caixa(t, (movel.r || 0) & 3), M = caixa(b, (o.r || 0) & 3); const cabe = (a0, a1, m0, m1, em, centro) => { const lo = centro + a0 - m0 + 0.015, hi = centro + a1 - m1 - 0.015; return lo > hi ? (lo + hi) / 2 - em : Math.min(hi, Math.max(lo, em)) - em; }; dx = cabe(T.x0, T.x1, M.x0, M.x1, c.x, cm.x); dz = cabe(T.z0, T.z1, M.z0, M.z1, c.z, cm.z); }
  return { y: y - (b && b.y < 0 ? b.y * 0.5 : 0) + 0.002, dx, dz };
}

// ---- item largado em cima de móvel -----------------------------------------------------------------------------------
// O item já chega deitado ou de pé. Aqui se mede o relevo de verdade do móvel (travesseiro, caneca e caderno que já vêm no desenho) e a barriga do item,
// procura-se o canto livre mais perto de onde ele foi posto e a altura em que ele encosta sem entrar em nada.
const Q = 0.015, relevos = new WeakMap(), pousados = new WeakMap(); const chave = (a, b) => a * 4096 + b;
/** Risca os triângulos numa grade de 1,5 cm, arestas inclusive (lápis e cabo fino não escapam). alto: guarda o ponto mais alto de cada casa; senão, o mais baixo. girado(x, y, z) → [x, y, z]. */
function riscar(partes, girado, alto) {
  const casas = new Map(); const bota = (x, z, y) => { const k = chave(Math.floor(x / Q) + 2048, Math.floor(z / Q) + 2048), v = casas.get(k); if (v === undefined || (alto ? y > v : y < v)) casas.set(k, y); };
  for (const p of partes) {
    if (p.papel === 'luz') continue; const a = p.geo.attributes.position, ix = p.geo.index, n = ix ? ix.count : a.count, V = []; for (let i = 0; i < a.count; i++) { const v = girado(a.getX(i), a.getY(i), a.getZ(i)); V.push(v); bota(v[0], v[2], v[1]); }
    for (let i = 0; i < n; i += 3) {
      const A = V[ix ? ix.getX(i) : i], B = V[ix ? ix.getX(i + 1) : i + 1], C = V[ix ? ix.getX(i + 2) : i + 2]; for (const [p0, p1] of [[A, B], [B, C], [C, A]]) { const m = Math.ceil(Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) / (Q * 0.7)); for (let k = 1; k < m; k++) { const f = k / m; bota(p0[0] + (p1[0] - p0[0]) * f, p0[2] + (p1[2] - p0[2]) * f, p0[1] + (p1[1] - p0[1]) * f); } }
      const d = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]); if (Math.abs(d) < 1e-7) continue;
      const x0 = Math.floor(Math.min(A[0], B[0], C[0]) / Q), x1 = Math.floor(Math.max(A[0], B[0], C[0]) / Q), z0 = Math.floor(Math.min(A[2], B[2], C[2]) / Q), z1 = Math.floor(Math.max(A[2], B[2], C[2]) / Q);
      for (let u = x0; u <= x1; u++) for (let w = z0; w <= z1; w++) { const x = (u + 0.5) * Q, z = (w + 0.5) * Q, r = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / d, s = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / d, t = 1 - r - s; if (r >= 0 && s >= 0 && t >= 0) bota(x, z, r * A[1] + s * B[1] + t * C[1]); }
    }
  }
  return casas;
}
const deLado = (ang, rx = 0) => { const c = Math.cos(ang), s = Math.sin(ang), cr = Math.cos(rx), sr = Math.sin(rx); return (x, y, z) => { const Y = y * cr - z * sr, Z = y * sr + z * cr; return [x * c + Z * s, Y, -x * s + Z * c]; }; };
/** Triângulos do móvel em gavetas de 4 cm, para saber a altura exata embaixo de um ponto. */
const G = 0.04, gaveta = (x, z) => chave(Math.floor(x / G) + 2048, Math.floor(z / G) + 2048);
function gavetas(partes, girado) {
  const M = new Map(); for (const p of partes) {
    if (p.papel === 'luz') continue; const a = p.geo.attributes.position, ix = p.geo.index, n = ix ? ix.count : a.count, V = []; for (let i = 0; i < a.count; i++) V.push(girado(a.getX(i), a.getY(i), a.getZ(i)));
    for (let i = 0; i < n; i += 3) { const t = [V[ix ? ix.getX(i) : i], V[ix ? ix.getX(i + 1) : i + 1], V[ix ? ix.getX(i + 2) : i + 2]]; const x = t.map((q) => q[0]), z = t.map((q) => q[2]); for (let u = Math.floor(Math.min(...x) / G); u <= Math.floor(Math.max(...x) / G); u++) for (let w = Math.floor(Math.min(...z) / G); w <= Math.floor(Math.max(...z) / G); w++) { const k = chave(u + 2048, w + 2048), l = M.get(k); if (l) l.push(t); else M.set(k, [t]); } }
  }
  return M;
}
/** Pontas e arestas do móvel, um ponto a cada 6 mm: quina de tábua e ponta de vara também seguram o item. */
function pontas(partes, girado) {
  const F = new Map(), bota = (p) => { const k = Math.round(p[0] / 0.006) * 1e4 + Math.round(p[2] / 0.006), v = F.get(k); if (!v || p[1] > v[1]) F.set(k, p); }; for (const p of partes) {
    if (p.papel === 'luz') continue; const a = p.geo.attributes.position, ix = p.geo.index, n = ix ? ix.count : a.count, V = []; for (let i = 0; i < a.count; i++) { const v = girado(a.getX(i), a.getY(i), a.getZ(i)); V.push(v); bota(v); }
    for (let i = 0; i < n; i++) { const A = V[ix ? ix.getX(i) : i], j = i % 3 === 2 ? i - 2 : i + 1, B = V[ix ? ix.getX(j) : j], m = Math.ceil(Math.hypot(B[0] - A[0], B[2] - A[2]) / 0.006); for (let k = 1; k < m; k++) { const q = k / m; bota([A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q, A[2] + (B[2] - A[2]) * q]); } }
  }
  return [...F.values()];
}
/** Altura do desenho no ponto: a mais alta ou, com baixo, a mais baixa. */
function alturaEm(M, x, z, baixo) { let r = baixo ? 9 : -9; for (const [A, B, C] of M.get(gaveta(x, z)) || []) { const d = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]); if (Math.abs(d) < 1e-10) continue; const a = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / d, b = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / d; if (a < -1e-4 || b < -1e-4 || a + b > 1.0002) continue; const y = a * A[1] + b * B[1] + (1 - a - b) * C[1]; if (baixo ? y < r : y > r) r = y; } return r; }
const RASPAO = 0.003;
/** Para que lado sair do que segura o item em (x, z), na altura h: para onde o relevo do móvel cai; de quina fina, que cai para todo lado, na direção do meio do item (mx, mz). [0, 0] se é tampo liso. */
function foraDe(M, [x, z, h], mx, mz) { let ex = 0, ez = 0, n = 0; for (let k = 0; k < 16; k++) { const c = Math.cos((k * Math.PI) / 8), s = Math.sin((k * Math.PI) / 8); if (alturaEm(M, x + c * 0.004, z + s * 0.004) < h - 0.004) { ex += c; ez += s; n++; } } if (n > 12) { ex = mx - x; ez = mz - z; } const L = Math.hypot(ex, ez); return n && L > 0.01 ? [ex / L, ez / L] : [0, 0]; }
/** Quanto o item ainda pode descer (ou precisa subir) no lugar escolhido até encostar de verdade: as casas de 1,5 cm arredondam para cima perto de caneca e beirada. onde: [x, z, altura] do que segura. */
function descer(M, quinas, partes, girado, px, pz, y) {
  let folga = 9, onde = null; const toca = (v, x, z, h) => { if (v < folga) { folga = v; onde = [x + px, z + pz, h]; } };
  const ver = (x, h, z) => { const t = alturaEm(M, x + px, z + pz); if (t > -5) toca(y + h - t, x, z, t); };
  for (const p of partes) { if (p.papel === 'luz') continue; const a = p.geo.attributes.position, ix = p.geo.index, n = ix ? ix.count : a.count, V = []; for (let i = 0; i < a.count; i++) { const v = girado(a.getX(i), a.getY(i), a.getZ(i)); V.push(v); ver(v[0], v[1], v[2]); }
    for (let i = 0; i < n; i += 3) {
      const t = [0, 1, 2].map((q) => V[ix ? ix.getX(i + q) : i + q]); for (const [A, B] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) { const m = Math.ceil(Math.hypot(B[0] - A[0], B[2] - A[2]) / 0.006); for (let k = 1; k < m; k++) { const f = k / m; ver(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f); } }
      const [A, B, C] = t, m = Math.min(40, Math.ceil(Math.max(Math.hypot(B[0] - A[0], B[2] - A[2]), Math.hypot(C[0] - A[0], C[2] - A[2])) / 0.01)); for (let u = 1; u < m; u++) for (let v = 1; u + v < m; v++) { const b = u / m, c = v / m, d = 1 - b - c; ver(A[0] * d + B[0] * b + C[0] * c, A[1] * d + B[1] * b + C[1] * c, A[2] * d + B[2] * b + C[2] * c); }
    } }
  const I = gavetas(partes, girado); for (const [x, h, z] of quinas) { const b = alturaEm(I, x - px, z - pz, true); if (b < 5) toca(y + b - h, x - px, z - pz, h); }
  return { folga: folga > 5 ? 0 : folga, onde };
}
/** Onde o item pousa: { y, dx, dz }; y é a altura da origem dele no mundo, dx e dz somam ao lugar pedido. a: { movel, partes, alto, meu, id, x, z, cx, cy, cz, angM, ang, rx }. */
export function pousar(a) {
  const { movel } = a; let g = relevos.get(movel); if (!g || g.partes !== a.partes || g.ang !== a.angM) relevos.set(movel, (g = { partes: a.partes, ang: a.angM, alto: riscar(a.partes, deLado(a.angM), true), fino: gavetas(a.partes, deLado(a.angM)), quinas: pontas(a.partes, deLado(a.angM)), postos: new Map() }));
  const marca = `${a.x.toFixed(3)}|${a.z.toFixed(3)}|${a.ang.toFixed(3)}|${a.rx}`, feito = pousados.get(a.meu)?.get(a.id); if (feito && feito.g === g && feito.marca === marca) return feito.r;
  const t = tampoDe(a.partes, a.alto); let topo = t?.y ?? a.alto; const baixo = riscar(a.meu, deLado(a.ang, a.rx), false), casas = []; let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (const [k, y] of baixo) { const u = Math.floor(k / 4096) - 2048, w = (k % 4096) - 2048; casas.push(u, w, y); const X = u * Q, Z = w * Q; if (X < x0) x0 = X; if (X + Q > x1) x1 = X + Q; if (Z < z0) z0 = Z; if (Z + Q > z1) z1 = Z + Q; }
  let T = { x0: -0.4, x1: 0.4, z0: -0.4, z1: 0.4 }; if (t) { const f = deLado(a.angM), P = [[t.x0, t.z0], [t.x1, t.z0], [t.x0, t.z1], [t.x1, t.z1]].map(([x, z]) => f(x, 0, z)); T = { x0: Math.min(...P.map((p) => p[0])), x1: Math.max(...P.map((p) => p[0])), z0: Math.min(...P.map((p) => p[2])), z1: Math.max(...P.map((p) => p[2])) }; }
  else { /* sem tampo liso (cadeira, painel de ferramenta, entulho): vale onde o desenho tem altura, no nível mais alto que aguenta alguma coisa */ const L = [...g.alto].filter(([, y]) => y > 0.12 && y < a.alto * 1.15), niveis = new Map(); for (const [, y] of L) { const n = Math.round(y / 0.06); niveis.set(n, (niveis.get(n) || 0) + 1); } const maior = Math.max(0, ...niveis.values()); let n = -1; for (const [k, q] of niveis) if (q > maior * 0.45 && k > n) n = k; const C = L.filter(([, y]) => Math.abs(y / 0.06 - n) <= 1); if (C.length) { T = { x0: 9, x1: -9, z0: 9, z1: -9 }; topo = -9; for (const [k, y] of C) { const x = (Math.floor(k / 4096) - 2048) * Q, z = ((k % 4096) - 2048) * Q; T.x0 = Math.min(T.x0, x); T.x1 = Math.max(T.x1, x + Q); T.z0 = Math.min(T.z0, z); T.z1 = Math.max(T.z1, z + Q); topo = Math.max(topo, y); } } }
  /* faixa em que o centro do item pode ficar sem passar da beirada; o que não cabe fica no meio */
  const faixa = (t0, t1, m0, m1) => { const lo = t0 - m0 + 0.01, hi = t1 - m1 - 0.01; return lo > hi ? [(lo + hi) / 2, (lo + hi) / 2] : [lo, hi]; }; const [lx, hx] = faixa(T.x0, T.x1, x0, x1), [lz, hz] = faixa(T.z0, T.z1, z0, z1); const qx = Math.min(hx, Math.max(lx, a.x - a.cx)), qz = Math.min(hz, Math.max(lz, a.z - a.cz));
  const ocupa = new Set(); for (const [id, s] of g.postos) if (id !== a.id) for (const k of s) ocupa.add(k); let melhor = null; const prova = (px, pz) => {
    const ou = Math.round(px / Q), ow = Math.round(pz / Q); let y = -9, bate = 0, firme = 0; for (let i = 0; i < casas.length; i += 3) { const k = chave(casas[i] + ou + 2048, casas[i + 1] + ow + 2048), h = g.alto.get(k); if (h !== undefined && h - casas[i + 2] > y) y = h - casas[i + 2]; if (ocupa.has(k)) bate++; }
    if (y < -8) return; for (let i = 0; i < casas.length; i += 3) if (y + casas[i + 2] - (g.alto.get(chave(casas[i] + ou + 2048, casas[i + 1] + ow + 2048)) ?? -9) < 0.05) firme += 3; /* pouca sustentação embaixo: na beirada ele cairia */
    const custo = Math.max(0, y - topo + a.base) * 6 + Math.max(0, topo - y - a.base - 0.05) * (t ? 3 : 1) + Math.max(0, 0.35 - firme / casas.length) * 5 + (bate * 3) / casas.length + (bate ? 0.4 : 0) + Math.hypot(px - qx, pz - qz) * 0.5; if (!melhor || custo < melhor.custo) melhor = { custo, y, ou, ow };
  }; a.base = Math.min(...casas.filter((_, i) => i % 3 === 2)); prova(qx, qz); if (melhor && melhor.custo > 0.02) { const N = 7; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) prova(lx + ((hx - lx) * i) / N, lz + ((hz - lz) * j) / N); }
  let sx = 0, sz = 0; if (melhor) { const G2 = deLado(a.ang, a.rx), em = (ax, az) => descer(g.fino, g.quinas, a.meu, G2, melhor.ou * Q + ax, melhor.ow * Q + az, melhor.y); let d = em(0, 0);
    for (let n = 0; n < 3 && d.onde; n++) { /* preso por um raspão de lado: um tiquinho para longe do que segura, e ele assenta */ const [ex, ez] = foraDe(g.fino, d.onde, melhor.ou * Q + sx + (x0 + x1) / 2, melhor.ow * Q + sz + (z0 + z1) / 2); if (!ex && !ez) break; let e = null; for (const q of [RASPAO, RASPAO * 2]) { e = em(sx + ex * q, sz + ez * q); if (e.folga > d.folga + 0.004) { sx += ex * q; sz += ez * q; break; } e = null; } if (!e) break; d = e; }
    melhor.y -= d.folga; }
  const r = melhor ? { y: a.cy + melhor.y + 0.002, dx: a.cx + melhor.ou * Q + sx - a.x, dz: a.cz + melhor.ow * Q + sz - a.z } : { y: a.cy + topo - a.base + 0.002, dx: a.cx + qx - a.x, dz: a.cz + qz - a.z };
  if (melhor) { const s = new Set(); for (let i = 0; i < casas.length; i += 3) s.add(chave(casas[i] + melhor.ou + 2048, casas[i + 1] + melhor.ow + 2048)); g.postos.set(a.id, s); } let q = pousados.get(a.meu); if (!q) pousados.set(a.meu, (q = new Map())); if (q.size > 400) q.clear(); q.set(a.id, { g, marca, r }); return r;
}
