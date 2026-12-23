// Corpo do bicho: andar, contornar, pular muro, nadar, voar. Só movimento; quem decide para onde é a cabeça de cada um.
import { limitar, giro, anguloPara, seguir } from '../core/contas.js';
import { PISO, PAREDES, DX, DZ, OPOSTO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';

const MOLHADO = new Set([PISO.agua_rasa, PISO.agua_funda]);
export const naAgua = (m, x, z, k) => MOLHADO.has(m.piso(x, z, k));
/** Velocidade em m/s neste ritmo, já com fome, ferida, idade e barro. */
export function rapidez(sis, a, ritmo) {
  const f = a.ficha, b = sis.B.corpo; let v = f.vel[ritmo] ?? f.vel.andar; v *= 0.55 + 0.45 * Math.min(1, a.porte + 0.2); if (a.corpo < 0.4) v *= 0.62 + a.corpo; if (a.manco > 0) v *= 1 - 0.5 * a.manco; if (ritmo === 'correr') v *= a.folego < 0.15 ? 0.55 : 1; const p = sis.sim.mundo.piso(a.x, a.z, a.k); if (p === PISO.lama || p === PISO.lama_mangue) v *= f.cerebro === 'caranguejo' || f.cerebro === 'capivara' ? 1 : b.lama; else if (MOLHADO.has(p) && f.cerebro !== 'capivara') v *= p === PISO.agua_funda ? 0.5 : 0.75; return v;
}
/** Anda um tanto na direção (ângulo). Devolve quantos metros andou. */
/** Bicho da mesma espécie não ocupa o lugar do outro: quem está em cima é empurrado de leve, sem atravessar parede. Só perto da pessoa. */
export function separar(sis, dt) {
  const l = sis.lista.filter((a) => a.vivo && a.nivel === 'completo' && a.r >= 0.12 && !a.voando && !a.pulo && !a.colo && !a.noCarro && !a.montado && !a.atrelado), m = sis.sim.mundo, passo = Math.min(0.05, dt * 0.9);
  for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) { const a = l[i], b = l[k]; if (a.especie !== b.especie || a.k !== b.k) continue; const min = (a.r + b.r) * 1.5; let dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > min || Math.abs(dz) > min) continue; let d = Math.hypot(dx, dz); if (d >= min) continue; if (d < 0.02) { dx = Math.sin(i * 2.4 + 1); dz = Math.cos(i * 2.4 + 1); d = 1; } const e = Math.min(passo, (min - d) / 2 + 0.005) / d; m.mover(a, -dx * e, -dz * e); m.mover(b, dx * e, dz * e); }
}
export function andar(sis, a, ang, vel, dt) {
  const m = sis.sim.mundo; a.ang += limitar(giro(a.ang, ang), -dt * a.vira, dt * a.vira); const torto = Math.abs(giro(a.ang, ang)); a.vel = seguir(a.vel, torto > 1.4 ? vel * 0.35 : vel, 9, dt); const d = a.vel * dt; if (d <= 0) return 0;
  const sx = Math.sin(a.ang) * d, cz = Math.cos(a.ang) * d; if (!a.ficha.nada) { const nx = Math.floor(a.x + sx * 1.5 + Math.sin(a.ang) * a.r), nz = Math.floor(a.z + cz * 1.5 + Math.cos(a.ang) * a.r); if ((nx !== Math.floor(a.x) || nz !== Math.floor(a.z)) && m.piso(nx, nz, m.camadaPerto(nx, nz, m.altura(a.x, a.z, a.k))) === PISO.agua_funda) { a.bateu = MURO; a.vel = 0; return 0; } }
  const andou = m.mover(a, sx, cz); if (andou < d * 0.25) { a.trava += dt; a.vel *= 0.5; } else a.trava = Math.max(0, a.trava - dt * 2); a.passada += andou; return andou;
}
const MURO = { x: 0, z: 0, lado: -1, obj: null };
/** Pula mureta, muro ou cerca que cabe no salto desta espécie. */
export function saltar(sis, a, folga = 0) {
  const b = a.bateu, m = sis.sim.mundo, alcance = (a.ficha.pula_m || 0) + folga; if (!b || b.lado < 0 || alcance <= 0 || a.porte < 0.5) return false; const x = Math.floor(a.x), z = Math.floor(a.z), l = b.lado, xn = x + DX[l], zn = z + DZ[l], h = m.altura(x, z, a.k); let k = m.camadaPerto(xn, zn, h); if (k === NADA) { k = m.camadaPerto(xn, zn, h, 1.7); if (k === NADA || Math.abs(m.altura(xn, zn, k) - h) > alcance) return false; }
  const p1 = PAREDES[m.parede(x, z, a.k, l)], p2 = PAREDES[m.parede(xn, zn, k, OPOSTO[l])]; if ((!p1.anda && (!p1.pula || p1.alt > alcance)) || (!p2.anda && (!p2.pula || p2.alt > alcance))) return false; let dx = xn + 0.5, dz = zn + 0.5;
  if (m.solido(xn, zn, k)) { const o = m.objetosEm(xn, zn, k).find((q) => q.lado === undefined && sis.sim.dados.moveis[q.tipo]?.solido); const f = o && sis.sim.dados.moveis[o.tipo]; if (!f || f.alto > alcance) return false; const xm = xn + DX[l], zm = zn + DZ[l]; if (m.solido(xm, zm, k) || m.passo(xn, zn, k, l) === NADA) return false; dx = xm + 0.5; dz = zm + 0.5; }
  a.pulo = { x0: a.x, z0: a.z, y0: a.y, x: dx, z: dz, y: m.alturaSuave(dx, dz, k), k, t: 0, dur: 0.38 + Math.hypot(dx - a.x, dz - a.z) * 0.12 }; a.ang = anguloPara(dx - a.x, dz - a.z); a.trava = 0; sis.pose(a, 'pular', a.pulo.dur); sis.som(a, 'pulo', 4); return true;
}
export function passoDoPulo(a, dt) { const p = a.pulo; p.t += dt; const u = limitar(p.t / p.dur, 0, 1); a.x = p.x0 + (p.x - p.x0) * u; a.z = p.z0 + (p.z - p.z0) * u; a.y = p.y0 + (p.y - p.y0) * u + Math.sin(u * Math.PI) * 0.7; if (u >= 1) { a.k = p.k; a.pulo = null; } }
/** Vai até (x, z). Contorna o que estiver no caminho. Devolve 'chegou' | 'indo' | 'preso'. */
export function irPara(sis, a, x, z, k, ritmo, dt, perto = 0.35) {
  const d = Math.hypot(x - a.x, z - a.z); if (d <= perto && (k === undefined || k === a.k)) { a.vel = seguir(a.vel, 0, 12, dt); a.rota = null; a.trava = 0; return 'chegou'; }
  let tx = x, tz = z; const r = a.rota; if (r) { if (Math.abs(r.fx - x) + Math.abs(r.fz - z) > 1.8) a.rota = null; else { while (r.i < r.l.length && Math.hypot(r.l[r.i].x - a.x, r.l[r.i].z - a.z) < 0.45) r.i++; if (r.i >= r.l.length) a.rota = null; else { tx = r.l[r.i].x; tz = r.l[r.i].z; } } }
  let vel = rapidez(sis, a, ritmo); if (d < 1.2 && ritmo !== 'correr') vel *= 0.45 + d * 0.45; andar(sis, a, anguloPara(tx - a.x, tz - a.z), vel, dt); if (a.bateu && saltar(sis, a)) return 'indo'; if (a.trava > 0.45) { if (!a.rota || a.trava > 1.6) { const rota = sis.caminho(a, x, z, k ?? a.k); if (rota === undefined) return 'indo'; if (!rota) { a.trava = 0; return 'preso'; } a.rota = { l: rota, i: 0, fx: x, fz: z }; a.trava = 0.2; } }
  return 'indo';
}
/** Metros livres andando para aquele lado, até o máximo. */
export function livre(sis, a, ang, max) {
  const m = sis.sim.mundo; let x = Math.floor(a.x), z = Math.floor(a.z), k = a.k; const sx = Math.sin(ang), sz = Math.cos(ang); let px = a.x, pz = a.z, d = 0;
  while (d < max) { px += sx * 0.5; pz += sz * 0.5; d += 0.5; const nx = Math.floor(px), nz = Math.floor(pz); if (nx === x && nz === z) continue; let kn = k; if (nx !== x) { kn = m.passo(x, z, kn, nx > x ? 1 : 3); if (kn === NADA) break; x = nx; } if (nz !== z) { kn = m.passo(x, z, kn, nz > z ? 2 : 0); if (kn === NADA) break; z = nz; } k = kn; if (!a.ficha.nada && m.piso(x, z, k) === PISO.agua_funda) break; }
  return Math.max(0, d - 0.5);
}
/** Direção de fuga: longe do perigo, com espaço livre e, se der, mantendo o cheiro dele no nariz. */
export function melhorFuga(sis, a, px, pz) {
  const longe = anguloPara(a.x - px, a.z - pz), v = sis.sim.clima.agora(a.x, a.z).vento; let melhor = longe, nota = -9; const max = Math.min(10, 4 + a.ficha.vel.correr); for (let i = 0; i < 14; i++) { const ang = longe + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 7.5; const l = livre(sis, a, ang, max) / max; const n = l * 1.5 + Math.cos(ang - longe) + (l < 0.2 ? -1.5 : 0) + (Math.sin(ang) * v.x + Math.cos(ang) * v.z) * v.forca * 0.5; if (n > nota) { nota = n; melhor = ang; } } a.livreFuga = livre(sis, a, melhor, max); return melhor;
}
/** Voo: x, z livres e altura sobre o que houver embaixo. */
export function voar(sis, a, x, z, alt, vel, dt) {
  const m = sis.sim.mundo; const alvo = anguloPara(x - a.x, z - a.z); a.ang += limitar(giro(a.ang, alvo), -dt * 2.2, dt * 2.2); a.vel = seguir(a.vel, vel, 3, dt); a.x += Math.sin(a.ang) * a.vel * dt; a.z += Math.cos(a.ang) * a.vel * dt; const topo = m.camadaAbaixo(a.x, a.z, 1e6); const chao = topo === NADA ? a.chao ?? a.y - alt : m.altura(a.x, a.z, topo); if (topo !== NADA) { a.chao = chao; a.k = topo; } a.y = seguir(a.y, chao + alt, 1.1, dt); return Math.hypot(x - a.x, z - a.z);
}
export function pousar(sis, a, k) { const m = sis.sim.mundo; const q = k ?? m.camadaAbaixo(a.x, a.z, a.y + 1); if (q === NADA || Number.isNaN(m.altura(a.x, a.z, q)) || m.solido(Math.floor(a.x), Math.floor(a.z), q)) return false; a.k = q; a.voando = false; a.vel = 0; return true; }
