// Combate: equipamento de tropa. Granada de luz e som, fumaça, sinalizador, spray de pimenta, arma de choque, escudo e o que segura bala.
// Eventos: 'clarao' { x, y, z, k, cega 0..1 (quanto pegou nos olhos do jogador) }, 'spray' { de, x, y, z, k, dx, dz, dist }, 'aparou' { ser, de, tipo, x, y, z, k, dx, dz }, 'choque' { de, ser, x, y, z, k }, 'colete' { ser, parte }.
import { limitar, giro, anguloPara } from '../core/contas.js';
import { t } from '../core/texto.js';
import { especie, familia, roupa, chuvaEm, gastarFolego, noChao, tiraDaMao } from './combate_base.js';
import { derrubar } from './combate_corpo.js';
import { mover, noArco } from './combate_golpe.js';

const TUDO = Math.PI * 2;
/** Etiquetas que estouram ao cair, sem precisar de fogo na mão. */
const ESTOURA = { clarao, nevoa, sinal };
export const tipoDeEstouro = (def) => def?.etiquetas.find((e) => e in ESTOURA) || null;

// ---- o que se joga ----------------------------------------------------------------------------------------------
/** Chegou no lugar: devolve true se era coisa daqui. de: quem jogou. */
export function estouroDeTropa(c, p, de) { const e = tipoDeEstouro(c.sim.dados.itens[p.tipo]); if (!e) return false; ESTOURA[e](c, p, de); return true; }
/** Quem está à vista do clarão perde o rumo: infectado, gente, bicho e quem jogou. Parede e costas viradas salvam. */
function clarao(c, p, de) {
  const { sim } = c, L = c.B.tropa.clarao, m = sim.mundo, j = sim.jogador; sim.som.emitir({ tipo: 'explosao', x: p.x, z: p.z, k: p.k, alcance: L.ruido, forca: 0.5, fonte: de }); let cega = 0;
  for (const s of [...sim.seres()]) {
    const d = Math.hypot(s.x - p.x, s.z - p.z); if (!s.vivo || d > L.raio || Math.abs((s.y || 0) - p.y) > 3 || (d > 0.6 && !m.ve(p.x, p.z, p.y + 0.35, s.x, s.z, (s.y || 0) + (noChao(c, s) ? 0.4 : 1.4)))) continue;
    const deFrente = Math.abs(giro(s.ang || 0, anguloPara(p.x - s.x, p.z - s.z))) < 1.7, forca = limitar(1.15 - d / L.raio, 0.25, 1) * (deFrente ? 1 : L.de_costas); tontear(c, s, L.zonzo * forca, L.tonto * forca, de);
    if (s === j) { cega = forca; c.surdo(L.surdez * forca, true); c.mira = 0; sim.mente.abalar({ panico: L.panico * forca, motivo: t('combate.motivo_mental.clarao') }); }
  }
  c.lampejos.push({ id: `lampejo_${++c.nProjetil}`, x: p.x, y: p.y, z: p.z, k: p.k, ate: sim.segundos + 0.28 }); sim.eventos.emitir('clarao', { x: p.x, y: p.y, z: p.z, k: p.k, cega }); sim.eventos.emitir('fumaca', { x: p.x, z: p.z, k: p.k, qtd: 0.6 }); if (cega > 0.2) c.pensar('clarao', 'medo', 10);
}
function nevoa(c, p, de) { const N = c.B.tropa.nevoa; c.nevoas.push({ x: p.x, z: p.z, y: p.y, k: p.k, t: 0, dura: N.dura, sopro: 0 }); c.sim.som.emitir({ tipo: 'fogo', x: p.x, z: p.z, k: p.k, alcance: N.ruido, fonte: de }); if (de === c.sim.jogador) c.pensar('nevoa', 'corpo', 30); }
function sinal(c, p, de) { const S = c.B.tropa.sinal; c.sinais.push({ id: `sinal_${++c.nProjetil}`, x: p.x, z: p.z, y: p.y, k: p.k, t: 0, dura: S.dura, chama: 0 }); c.sim.som.emitir({ tipo: 'fogo', x: p.x, z: p.z, k: p.k, alcance: S.ruido, fonte: de }); if (de === c.sim.jogador) c.pensar('sinal', 'corpo', 30); }

/** Sem olho e sem ouvido por uns segundos. zonzo: não acha ninguém; tonto: não anda nem bate. */
export function tontear(c, s, zonzo, tonto, de = null) {
  const { sim } = c, e = especie(sim, s); if (e === 'serenado') { s.zonzo = Math.max(s.zonzo || 0, zonzo); s.tonto = Math.max(s.tonto || 0, tonto); s.nota = 0; if (s.agarra) sim.serenados.soltar(s, 'golpe'); if (s.estado === 'perseguindo') s.mem.vale = false; return; }
  s.cego = Math.max(s.cego || 0, sim.segundos + zonzo); if (s === sim.jogador) return; c.largarGolpe(s); if (c.recargas.has(s.id)) c.pararRecarga('golpe', s); if (e !== 'bicho' && c.sorteio.chance(limitar(tonto / 5, 0, 0.5))) derrubar(c, s, tonto * 0.6, 0, 0, de); else if (s.pose) s.pose = { acao: 'atingido', t: 0, dur: Math.max(0.4, tonto) };
}

// ---- tempo ------------------------------------------------------------------------------------------------------
export function passoTropa(c, dt) {
  const { sim, B, sorteio: S } = c;
  for (let i = c.nevoas.length - 1; i >= 0; i--) {
    const n = c.nevoas[i], N = B.tropa.nevoa, v = sim.clima.agora(n.x, n.z), fora = !sim.mundo.coberto(n.x, n.z, n.k); n.t += dt * (1 + (fora ? (v?.vento?.forca || 0) * N.vento + (v?.chuva || 0) * N.chuva : 0)); if (n.t >= n.dura) { c.nevoas.splice(i, 1); continue; }
    if ((n.sopro -= dt) > 0) continue; n.sopro = N.sopro_s; const r = raioDaNevoa(c, n); for (let q = 0; q < 2; q++) { const a = S.entre(0, TUDO), d = Math.sqrt(S.n()) * r * 0.85, x = n.x + Math.sin(a) * d, z = n.z + Math.cos(a) * d; if (sim.mundo.ve(n.x, n.z, n.y + 0.8, x, z, n.y + 0.8)) sim.eventos.emitir('fumaca', { x, z, k: n.k, qtd: N.qtd }); }
  }
  for (let i = c.sinais.length - 1; i >= 0; i--) {
    const s = c.sinais[i], P = B.tropa.sinal; if ((s.t += dt) >= s.dura) { c.sinais.splice(i, 1); continue; } if ((s.chama -= dt) > 0) continue; s.chama = P.chama_s; if (S.chance(0.5)) sim.eventos.emitir('fumaca', { x: s.x, z: s.z, k: s.k, qtd: 0.12 });
    for (const z of sim.serenados.perto(s.x, s.z, P.puxa_m)) if (z.vivo && !z.alvo && S.chance(P.puxa) && sim.mundo.ve(z.x, z.z, z.y + 1.5, s.x, s.z, s.y + 0.4)) sim.serenados.ouviu(z, { tipo: 'fogo', x: s.x, z: s.z, k: s.k, alcance: P.puxa_m, fonte: null }, 0.8);
  }
}
/** Quantos metros a nuvem tapa agora, do meio até a beira. */
export const raioDaNevoa = (c, n) => { const N = c.B.tropa.nevoa; return N.raio * limitar(n.t / N.abre_s, 0.2, 1) * limitar((n.dura - n.t) / N.some_s, 0, 1); };
/** A fumaça corta a vista entre dois pontos? Conta quantos metros da linha passam por dentro. */
export function naNevoa(c, ax, az, bx, bz) {
  if (!c.nevoas.length) return false; const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < c.B.tropa.nevoa.perto) return false; const ux = dx / L, uz = dz / L; let dentro = 0;
  for (const n of c.nevoas) { const r = raioDaNevoa(c, n), px = n.x - ax, pz = n.z - az, ao = px * ux + pz * uz, lado2 = px * px + pz * pz - ao * ao; if (lado2 >= r * r) continue; const meia = Math.sqrt(r * r - lado2); dentro += Math.max(0, Math.min(L, ao + meia) - Math.max(0, ao - meia)); } return dentro > c.B.tropa.nevoa.tapa;
}
/** Para a luz do mundo: sinalizadores acesos agora e o estouro da granada de luz. */
export function luzesDeTropa(c) { const l = c.sinais.map((s) => ({ id: s.id, tipo: 'fogo', x: s.x, y: s.y + 0.35, z: s.z, k: s.k, cor: c.B.tropa.sinal.cor, forca: c.B.tropa.sinal.forca * limitar((s.dura - s.t) / 4, 0.15, 1), alcance: c.B.tropa.sinal.alcance, pisca: true, ang: 0, abertura: 0 })); if (c.lampejos.length) { c.lampejos = c.lampejos.filter((q) => q.ate > c.sim.segundos); for (const q of c.lampejos) l.push({ id: q.id, tipo: 'fogo', x: q.x, y: q.y + 0.6, z: q.z, k: q.k, cor: '#fff4dc', forca: 6, alcance: 16, pisca: false, ang: 0, abertura: 0 }); } return l; }

// ---- na mão -----------------------------------------------------------------------------------------------------
/** Spray e arma de choque: usa e devolve o motivo (ou null). undefined = a mão não tem nada disso, siga com o golpe comum. */
export function usarDaMao(c, ser, ang) {
  const item = ser.maos?.dir, M = item && c.B.tropa.mao[item.tipo]; if (!M) return undefined; const { sim } = c; if (c.golpes.has(ser.id)) return t('combate.motivo.no_meio'); if (item.espera > sim.segundos) { if (ser === sim.jogador) c.pensar('choque_carrega', 'corpo', 6); return undefined; }
  mover(c, ser, { acao: 'golpe_perfura', preparo: M.preparo, recuo: M.recuo, ang, freio: 0.6, extra: { arma: item.tipo }, impacto: () => (M.jeito === 'jato' ? borrifar(c, ser, item, M, ang) : eletrizar(c, ser, item, M, ang)) }); return null;
}
function gastar(c, ser, item) { if (ser === c.sim.jogador) c.sim.itens.gastar(item, 1); else { item.usos = (item.usos ?? 1) - 1; if (item.usos <= 0) tiraDaMao(c, ser, item); } }
function borrifar(c, ser, item, M, ang) {
  const { sim } = c, v = sim.clima.agora(ser.x, ser.z)?.vento, fora = !sim.mundo.coberto(ser.x, ser.z, ser.k), contra = fora && v ? -(Math.sin(ang) * (v.x || 0) + Math.cos(ang) * (v.z || 0)) * (v.forca || 0) : 0; gastarFolego(c, ser, 0.01); gastar(c, ser, item); sim.som.emitir({ tipo: 'agua', x: ser.x, z: ser.z, k: ser.k, alcance: M.ruido, fonte: ser });
  sim.eventos.emitir('spray', { de: ser, x: ser.x, y: (ser.y || 0) + 1.4, z: ser.z, k: ser.k, dx: Math.sin(ang), dz: Math.cos(ang), dist: M.alcance });
  for (const q of noArco(c, ser, ang, M.alcance, (M.arco * Math.PI) / 180, { fura: true, deitados: true })) { const gente = especie(sim, q.s) !== 'serenado'; tontear(c, q.s, M.zonzo * (gente ? M.gente : 1), M.tonto, ser); if (especie(sim, q.s) === 'npc') c.violencia(ser, q.s, false, 0.3); }
  if (contra > M.volta) { tontear(c, ser, M.zonzo * 0.4, 0, ser); if (ser === sim.jogador) { c.mira = 0; c.pensar('spray_volta', 'corpo', 10); } }
}
function eletrizar(c, ser, item, M, ang) {
  const { sim } = c, q = noArco(c, ser, ang, M.alcance, (M.arco * Math.PI) / 180, { fura: true, maximo: 1 })[0]; gastar(c, ser, item); item.espera = sim.segundos + M.espera; sim.som.emitir({ tipo: 'recarregar', x: ser.x, z: ser.z, k: ser.k, alcance: M.ruido, fonte: ser }); if (!q) { sim.eventos.emitir('erro_golpe', { de: ser, arma: item.tipo, motivo: 'errou' }); return; }
  const s = q.s, molhado = chuvaEm(sim, s.x, s.z, s.k) > 0.2 || (s.umid || 0) > 0.5; tontear(c, s, M.zonzo, M.tonto, ser); if (s.pose) s.pose = { acao: 'tremer', t: 0, dur: 0.9 }; sim.eventos.emitir('choque', { de: ser, ser: s, x: s.x, y: (s.y || 0) + (noChao(c, s) ? 0.3 : 1.15), z: s.z, k: s.k }); if (c.sorteio.chance(molhado ? 1 : M.derruba)) derrubar(c, s, M.chao, Math.sin(ang), Math.cos(ang), ser); if (especie(sim, s) === 'npc') c.violencia(ser, s, false, 0.5); if (ser === sim.jogador) c.pensar('choque_pegou', 'corpo', 25);
}

// ---- proteção ---------------------------------------------------------------------------------------------------
/** Escudo no braço (esquerdo ou direito), virado para quem bate. (dx, dz) é para onde a pancada vai. */
export function atrasDoEscudo(c, ser, dx, dz) { const E = c.B.tropa.escudo, i = [ser.maos?.esq, ser.maos?.dir].find((q) => q && c.sim.dados.itens[q.tipo]?.etiquetas.includes('escudo')); if (!i || !(dx || dz) || ser.agarrado || (i.cond ?? 1) <= 0.02 || (ser.guarda || 0) > c.sim.segundos || noChao(c, ser) || ser.dormindo) return null; return Math.abs(giro(ser.ang || 0, anguloPara(-dx, -dz))) < E.arco ? i : null; }
/** Tenta segurar a pancada no escudo. Devolve true se segurou: gasta o escudo e o fôlego, faz barulho e não fere. */
export function aparar(c, ser, g) {
  const E = c.B.tropa.escudo, item = E.segura.includes(g.tipo) && atrasDoEscudo(c, ser, g.dx || 0, g.dz || 0); if (!item) return false; const { sim } = c, forca = limitar((g.dano || 10) / 60, 0.1, 1.5); item.cond = Math.max(0, (item.cond ?? 1) - E.gasta * forca * (g.tipo === 'tiro' ? E.gasta_tiro : 1)); if (ser === sim.jogador) { sim.itens.mexeu?.(); gastarFolego(c, ser, E.folego * forca); c.pensar(item.cond <= 0.02 ? 'escudo_acabou' : 'escudo', 'corpo', item.cond <= 0.02 ? 5 : 20); }
  sim.som.emitir({ tipo: 'golpe', x: ser.x, z: ser.z, k: ser.k, alcance: E.ruido, fonte: ser }); sim.eventos.emitir('aparou', { ser, de: g.de ?? null, tipo: g.tipo, x: ser.x + Math.sin(ser.ang || 0) * 0.45, y: (ser.y || 0) + 1.1, z: ser.z + Math.cos(ser.ang || 0) * 0.45, k: ser.k, dx: g.dx || 0, dz: g.dz || 0 }); return true;
}
/** Agarrão contra o escudo: quem vem bate na chapa e recua. */
export function rebaterNoEscudo(c, ser, de) { const E = c.B.tropa.escudo; return c.sorteio.chance(E.agarrao) && aparar(c, ser, { tipo: 'contusao', dano: E.peso_agarrao, dx: ser.x - de.x, dz: ser.z - de.z, de }); }
const PECAS = { cabeca: ['cabeca'], tronco: ['casaco', 'tronco'] };
/** 0..1: quanto a roupa segura de uma bala nesta parte. Peça gasta segura menos. */
export function seguraBala(c, ser, parte) { let v = 0, peca = null; for (const s of PECAS[familia(parte)] || []) { const b = c.sim.dados.itens[roupa(ser, s)]?.balistico || 0, cond = ser.vestindo?.[s]?.cond ?? 1; if (b * (0.4 + 0.6 * cond) > v) { v = b * (0.4 + 0.6 * cond); peca = ser.vestindo?.[s] || null; } } return { v, peca }; }
/** Passa a bala pela proteção. Muda g: menos dano e, quando segura de vez, vira pancada. */
export function amortecerBala(c, ser, g) {
  const { v, peca } = seguraBala(c, ser, g.parte); if (v <= 0) return; if (peca) { peca.cond = Math.max(0.02, (peca.cond ?? 1) - c.B.tropa.colete.gasta * limitar(g.dano / 60, 0.2, 1.5)); if (ser === c.sim.jogador) c.sim.itens.mexeu?.(); }
  g.dano *= 1 - v; if (!c.sorteio.chance(v)) return; g.tipo = 'contusao'; g.osso = false; g.decepa = g.esmaga = false; g.teto = Math.min(g.teto ?? 1, c.B.tropa.colete.teto); c.sim.eventos.emitir('colete', { ser, parte: g.parte }); if (ser === c.sim.jogador) c.pensar('colete', 'corpo', 6);
}
