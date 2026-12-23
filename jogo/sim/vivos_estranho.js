// Família do estranho: o que os serenados fazem quando ninguém está sendo caçado. Dá para fugir, seguir, aproveitar a brecha ou estragar tudo.
import { anguloPara } from '../core/contas.js';
import { lugares, rua, quadro, pensa, cronica, ouve, ve, bate, cercar, larga } from './vivos_base.js';
import { AREIA } from './cenarios_lugar.js';

const CACA = new Set(['perseguindo', 'atacando', 'procurando', 'caido', 'despertando']);
const os = (h, a) => (a.ids || []).map((id) => h.sim.serenados.porId(id)).filter((s) => s?.vivo && !s.agarra);
/** Leva um serenado a um ponto sem que ele esqueça de ser o que é: se viu alguém, larga tudo. */
function leva(s, x, z, ang = null) { if (CACA.has(s.estado)) return false; if (s.estado !== 'vagando') { if (s.estado === 'dormente') return false; s.estado = 'vagando'; } s.mem.vale = false; s.espera = 0; s.tAnda = 0; s.destino.vale = true; s.destino.x = x; s.destino.z = z; s.destino.ang = ang; s.destino.refugio = false; return true; }

export const ESTRANHO = {
  /** Andam em fila, no mesmo passo, para um lugar que só eles sabem. Quem não se mexe não é visto. */
  procissao: {
    comeca(h, a, e) {
      const p = h.palco, s = p.s, l = rua(h, e, { comp: 12, larg: 4, rumo: null }); if (!l) return false; const j = h.sim.jogador; let { dx, dz } = l; if ((j.x - l.x) * dx + (j.z - l.z) * dz < 0) { dx = -dx; dz = -dz; } const L = 95; a.ids = []; const n = s.inteiro(6, 11);
      for (let i = 0; i < n * 2 && a.ids.length < n; i++) { const u = -a.ids.length * 1.5, v = (a.ids.length % 2 ? 0.55 : -0.55), x = l.x + dx * u - dz * v, z = l.z + dz * u + dx * v; if (!p.livre(x, z, 0)) break; const q = p.trazer(x, z, 0, { raio: 190, estado: 'vagando', acomodar: false }); if (!q) break; q.jeito = 1; q.canta = 60; a.ids.push(q.id); } if (a.ids.length < 4) return false;
      let bx = l.x, bz = l.z; for (let q = 4; q <= L; q += 4) { const x = l.x + dx * q, z = l.z + dz * q; if (!h.sim.mundo.pronto(x, z) || !p.livre(x, z, 0)) break; bx = x; bz = z; } if (Math.hypot(bx - l.x, bz - l.z) < 24) return false; Object.assign(a, { x: l.x, z: l.z, bx, bz, dx, dz, u: 0 }); return true;
    },
    passo(h, a, dt) {
      if (!bate(a, 'p', dt, 0.6)) return; const p = h.palco, l = os(h, a); if (l.length < 2) return void (a.fim = 0); const [g] = l; a.x = g.x; a.z = g.z; let soltos = 0; const passada = g.passada; for (let i = 0; i < l.length; i++) { const s = l[i], frente = i ? l[i - 1] : null; if (CACA.has(s.estado)) { soltos++; continue; } leva(s, frente ? frente.x - a.dx * 1.4 : a.bx, frente ? frente.z - a.dz * 1.4 : a.bz); s.jeito = 1; if (i) s.passada = passada; }
      if (bate(a, 's', 0.6, 2.4)) p.som('coro', g.x, g.z, 0, 46); ouve(h, a, 44, g.x, g.z); ve(h, a, 22, g.x, g.z, 'medo'); if (soltos && !a.quebrou) { a.quebrou = true; pensa(h, 'procissao.viu', 'medo'); } if (Math.hypot(g.x - a.bx, g.z - a.bz) < 3) { a.chegou = true; a.fim = 0; }
    },
    fim(h, a) { const l = os(h, a), p = h.palco; for (const s of l) { s.jeito = 1; s.roda = { x: a.bx, z: a.bz, ate: h.sim.segundos + 240 }; } for (let u = 0; u < 60; u += 5) p.por('pegadas', a.bx - a.dx * u, a.bz - a.dz * u, 0, 0, { desde: a.ini }); if (a.viu && !a.quebrou) { pensa(h, 'procissao.passou', 'mundo'); cronica(h, 'procissao.cronica', 0.25); } },
  },
  /** Todos param ao mesmo tempo. Dura pouco. Depois, todos olham para o mesmo lado. */
  silencio: {
    pode: (h) => h.sim.serenados.perto(h.sim.jogador.x, h.sim.jogador.z, 42).filter((s) => s.estado !== 'dormente').length >= 4,
    comeca(h, a) { const j = h.sim.jogador, g = h.palco.s.n() * 6.283; Object.assign(a, { x: j.x, z: j.z, lx: j.x + Math.sin(g) * 160, lz: j.z + Math.cos(g) * 160, seg: h.palco.s.entre(38, 60), k: 0 }); pensa(h, 'silencio.para', 'medo', null, true); return true; },
    passo(h, a, dt) {
      const S = h.sim.serenados, j = h.sim.jogador; if ((a.seg -= dt) <= 0) return void (a.fim = 0); if (!bate(a, 'c', dt, 0.25)) return; for (const s of S.lista) { if (!s.vivo || s.estado === 'dormente' || s.agarra || Math.abs(s.x - j.x) > 75 || Math.abs(s.z - j.z) > 75) continue; if (Math.hypot(s.x - j.x, s.z - j.z) < 1.1 && s.k === j.k) { a.tocou = true; a.fim = 0; return; } s.estado = 'vagando'; s.alvo = null; s.mem.vale = false; s.destino.vale = false; s.espera = 1; s.vel = 0; s.olhaPara = anguloPara(a.lx - s.x, a.lz - s.z); } if (!a.virou && a.seg < 14) { a.virou = true; pensa(h, 'silencio.olham', 'medo', { rumo: h.palco.direcao(a.lx, a.lz) }, true); }
    },
    fim(h, a) { const S = h.sim.serenados, j = h.sim.jogador; h.palco.som('coro', j.x + (a.lx - j.x) * 0.3, j.z + (a.lz - j.z) * 0.3, 0, 90); for (const s of S.lista) if (s.vivo && s.estado === 'vagando' && Math.abs(s.x - j.x) < 75 && Math.abs(s.z - j.z) < 75) { s.espera = 0; s.roda = null; leva(s, s.x + (a.lx - s.x) * 0.25, s.z + (a.lz - s.z) * 0.25); } pensa(h, a.tocou ? 'silencio.tocou' : 'silencio.volta', 'medo', null, true); },
  },
  /** O corpo repete o que fazia: fila no ponto, banco da praça, trave do campinho. */
  costume: {
    comeca(h, a, e) {
      const p = h.palco, s = p.s, m = h.sim.mundo, j = h.sim.jogador; const alvo = m.objetosPerto(j.x, j.z, e.dist[1], 0).filter((o) => COSTUME[o.tipo] && p.dist(o.x, o.z) > e.dist[0] && lugares(h).dentroDoMapa(o.x, o.z) && p.escondido(o.x + 0.5, o.z + 0.5, 0, 14)); if (!alvo.length) return false; const o = s.um(alvo), c = COSTUME[o.tipo], C = m.centro(o); a.ids = []; const n = s.inteiro(...c.n), g0 = s.n() * 6.283;
      for (let i = 0; i < n; i++) { const [x, z] = c.fila ? [C.x + Math.sin(g0) * (1.4 + i * 1.05), C.z + Math.cos(g0) * (1.4 + i * 1.05)] : [C.x + Math.sin(g0 + (i / n) * 6.283) * c.r, C.z + Math.cos(g0 + (i / n) * 6.283) * c.r]; if (!p.livre(x, z, 0)) continue; const q = p.trazer(x, z, 0, { raio: 180, estado: 'vagando', acomodar: false }); if (q) a.ids.push(q.id); } if (a.ids.length < 3) return false; Object.assign(a, { x: C.x, z: C.z, como: c.id, k: 0 }); return true;
    },
    passo(h, a, dt) { if (!bate(a, 'p', dt, 0.8)) return; const l = os(h, a); if (l.length < 2) return void (a.fim = 0); let soltos = 0; for (const s of l) { /* barulho qualquer não desfaz a fila; gente perto, sim */ if (CACA.has(s.estado) || (s.estado === 'investigando' && h.palco.dist(s.x, s.z) < 14)) { soltos++; continue; } s.estado = 'vagando'; s.mem.vale = false; s.espera = 2; s.vel = 0; s.destino.vale = false; s.olhaPara = anguloPara(a.x - s.x, a.z - s.z); } if (!a.viu && h.palco.dist(a.x, a.z) < 22 && h.palco.aVista(a.x, a.z, 0, 1.4)) { a.viu = true; pensa(h, `costume.${a.como}`, 'medo'); } if (soltos > l.length / 2) a.fim = 0; },
  },
  /** A maré sobe e traz quem tinha ido embora por ela. */
  mare: {
    comeca(h, a, e) { const p = h.palco, l = lugares(h).chao(p.s, AREIA, { comp: 8, larg: 6, dmin: e.dist[0], dmax: e.dist[1], rumo: h.sim.cenarios.rumo }); if (!l) return false; Object.assign(a, { x: l.x, z: l.z, faltam: p.s.inteiro(4, 8), k: 0 }); quadro(h, a, l).solto([['roupa_espalhada', 3], ['lixo_solto', 3]]); return true; },
    passo(h, a, dt) { const p = h.palco; if (bate(a, 's', dt, 5)) { p.som('agua', a.x, a.z, 0, 40); ouve(h, a, 60); } if (a.faltam > 0 && bate(a, 'v', dt, 7)) { a.faltam--; const g = p.s.n() * 6.283, x = a.x + Math.sin(g) * 3, z = a.z + Math.cos(g) * 3; const q = p.trazer(x, z, 0, { raio: 260, estado: 'vagando', acomodar: false, tipo: 'encharcado', umid: 0.95 }); if (q) { q.aparencia.molhado = 1; (a.ids ??= []).push(q.id); } } if (bate(a, 'o', dt, 1)) ve(h, a, 26, a.x, a.z, 'medo'); },
    fim(h, a) { larga(h, a.x, a.z, h.palco.s.embaralhar([['garrafa_agua'], ['corda'], ['vara_pesca'], ['faca_cozinha'], ['documento']]).slice(0, 2)); },
  },
};
/** Móvel → costume que ele chama. */
const COSTUME = { placa_onibus: { id: 'ponto', n: [4, 8], fila: true }, trave: { id: 'campinho', n: [5, 9], r: 5 }, orelhao: { id: 'orelhao', n: [3, 6], fila: true }, caixa_eletronico: { id: 'banco', n: [4, 7], fila: true }, cruzeiro_alto: { id: 'cruzeiro', n: [6, 10], r: 3.4 }, mesa_domino: { id: 'domino', n: [3, 4], r: 1.6 }, bomba_combustivel: { id: 'posto', n: [3, 6], fila: true }, torre_relogio: { id: 'relogio', n: [6, 10], r: 4 } };
export const COSTUMES = COSTUME;
