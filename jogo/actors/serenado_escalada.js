// Quem está acordado de verdade sobe atrás de quem fugiu por cima: muro alto, carro encostado, móvel ou caixa empilhada. Lento, barulhento e com tombo no caminho.
import { limitar, misturar, anguloPara } from '../core/contas.js';
import { DX, DZ, PAREDES, PAREDE, PISO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';

/** Tem corpo para isso agora? Dois braços, pé inteiro e umidade alta. */
export const consegue = (sis, s) => !s.rasteja && s.atividade >= sis.B.escalada.atividade && s.partes.braco_e > 0 && s.partes.braco_d > 0 && !s.quebrado.some((p) => p.startsWith('perna')) && sis.sim.segundos >= (s.escalaEm || 0);
const folga = (sis, s) => { s.escalaEm = sis.sim.segundos + sis.sorteio.entre(...sis.B.escalada.espera_s); };
const pessoas = (sis, x, z, k, menos) => sis.perto(x, z, 0.8, k).some((o) => o !== menos && o.vivo);

/** Começa a subida: vai em pé até o apoio, puxa o corpo e cai do outro lado. */
function comecar(sis, s, x, z, k, y, alto, pose, dur) {
  folga(sis, s); s.vel = 0; s.ang = anguloPara(x - s.x, z - s.z); const E = sis.B.escalada; s.travessia = { x0: s.x, z0: s.z, y0: s.y, x, z, k, y, t: 0, dur: dur * misturar(1.5, 0.85, s.atividade), tipo: 'escalada', alto, cai: sis.sorteio.chance(limitar(E.cai * misturar(1.5, 0.8, s.atividade) * (s.tipo === 'encharcado' ? 1.4 : s.tipo === 'recente' ? 0.6 : 1), 0, 0.9)) }; pose(s, 'escalar', s.travessia.dur); sis.som('porta', s);
}
/** Muro de quintal no caminho: tenta passar por cima. Devolve se começou. */
export function porCimaDoMuro(sis, s, lado, pose) {
  const m = sis.sim.mundo, E = sis.B.escalada; if (!consegue(sis, s)) return false; const cx = Math.floor(s.x), cz = Math.floor(s.z), nx = cx + DX[lado], nz = cz + DZ[lado], kn = m.camadaPerto(nx, nz, m.altura(cx, cz, s.k)); if (kn === NADA) return false;
  const p = Math.max(m.parede(cx, cz, s.k, lado) === PAREDE.muro ? 1 : 0, m.parede(nx, nz, kn, (lado + 2) % 4) === PAREDE.muro ? 1 : 0); if (!p || m.solido(nx, nz, kn) || m.coberto(cx, cz, s.k)) return false; if (!sis.sorteio.chance(E.tenta)) { folga(sis, s); return false; }
  if (pessoas(sis, nx + 0.5, nz + 0.5, kn, s)) return false; comecar(sis, s, nx + 0.5, nz + 0.5, kn, m.alturaSuave(nx + 0.5, nz + 0.5, kn), PAREDES[PAREDE.muro].alt - 0.5, pose, E.muro_s); return true;
}
/** Altura do que dá para pisar nesta célula: capô, geladeira, pilha de caixa. 0 = nada. */
function apoioEm(m, x, z, k) {
  if (m.ocupacao?.get(x + z * 8192) === k) return 1.4; let a = 0; for (const o of m.objetosEm(x, z, k)) { const f = m.dados.moveis[o.tipo]; if (o.lado !== undefined || !f.solido || o.quebrada || f.alto > 2.4 || f.marcas?.includes('arvore') || f.marcas?.includes('poste')) continue; let h = f.alto || 0; if (o.pilha) for (const p of o.pilha) h += (m.dados.moveis[p.tipo]?.alto || 0) * 0.8; a = Math.max(a, h); } return a;
}
/** O alvo está em cima (laje, telhado, plataforma): procura em volta dele o apoio que ele usou. { x, z, k, alto, tx, tz, tk } ou null. */
export function acharApoio(sis, x, z, k) {
  const m = sis.sim.mundo, E = sis.B.escalada, R = E.procura_m, ty = m.altura(x, z, k), X = Math.floor(x), Z = Math.floor(z); if (Number.isNaN(ty)) return null; let melhor = null, nota = 1e9;
  for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
    const tx = X + a, tz = Z + b, q = m.camadaPerto(tx, tz, ty, 0.6); if (q === NADA || m.solido(tx, tz, q) || m.piso(tx, tz, q) === PISO.agua_funda) continue; for (let l = 0; l < 4; l++) {
      const nx = tx + DX[l], nz = tz + DZ[l], kb = m.camadaAbaixo(nx + 0.5, nz + 0.5, ty - 1.2); if (kb === NADA || m.camadaPerto(nx, nz, ty, 0.6) !== NADA) continue; const p = PAREDES[m.parede(tx, tz, q, l)]; if (!p.anda && !p.pula) continue;
      const alto = apoioEm(m, nx, nz, kb), sobe = ty - m.altura(nx, nz, kb); if (alto < E.apoio_min || sobe - alto > E.braco_m) continue; const d = Math.hypot(a, b) + (l & 1) * 0.01; if (d < nota) { nota = d; melhor = { x: nx + 0.5, z: nz + 0.5, k: kb, alto, tx: tx + 0.5, tz: tz + 0.5, tk: q }; }
    }
  } return melhor;
}
/** Perseguindo alguém que está em cima. Devolve o ponto para onde ir, 'subindo' quando já começou, ou null. */
export function atrasDeQuemSubiu(sis, s, M, pose) {
  const m = sis.sim.mundo, E = sis.B.escalada, agora = sis.sim.segundos; if (M.k <= s.k || !consegue(sis, s) || Math.hypot(M.x - s.x, M.z - s.z) > E.longe_m) return null; const ty = m.altura(M.x, M.z, M.k); if (!(ty - s.y > 1.4 && ty - s.y < 4.4)) return null;
  // o mesmo apoio serve para a turma toda: a conta é feita uma vez a cada segundo e meio
  const c = (sis.apoioAtual ??= { x: NaN, z: 0, k: 0, ate: -1, a: null }); if (agora > c.ate || c.k !== M.k || Math.abs(c.x - M.x) > 1.5 || Math.abs(c.z - M.z) > 1.5) Object.assign(c, { x: M.x, z: M.z, k: M.k, ate: agora + 1.5, a: acharApoio(sis, M.x, M.z, M.k) }); const a = c.a; if (!a) return null;
  if (a.k !== s.k || Math.hypot(a.x - s.x, a.z - s.z) > E.pega_m) return a; if (!sis.sorteio.chance(E.tenta)) { folga(sis, s); return null; } if (pessoas(sis, a.tx, a.tz, a.tk, s)) { folga(sis, s); return null; }
  comecar(sis, s, a.tx, a.tz, a.tk, m.alturaSuave(a.tx, a.tz, a.tk), 0, pose, E.apoio_s); return 'subindo';
}
/** Um instante da subida. Devolve true quando chegou do outro lado, 'caiu' quando a mão soltou. */
export function subir(sis, s, v, dt) {
  v.t += dt; const u = limitar(v.t / v.dur, 0, 1), sobe = limitar(u / 0.68, 0, 1), passa = limitar((u - 0.6) / 0.4, 0, 1), w = passa * passa * (3 - 2 * passa), topo = Math.max(v.y0, v.y) + v.alto; s.x = v.x0 + (v.x - v.x0) * (0.18 * sobe + 0.82 * w); s.z = v.z0 + (v.z - v.z0) * (0.18 * sobe + 0.82 * w); s.y = passa <= 0 ? v.y0 + (topo - v.y0) * sobe : topo + (v.y - topo) * w * w;
  if (v.cai && u > 0.5) { soltarDoAlto(s, v); return 'caiu'; } return u >= 1;
}
/** Volta para o lado de onde veio, na altura em que estava: a queda faz o resto. */
export function soltarDoAlto(s, v) { s.x = v.x0; s.z = v.z0; s.travessia = null; }
