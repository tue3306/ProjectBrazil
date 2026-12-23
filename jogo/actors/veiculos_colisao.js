// Batida: lataria (retângulo girado) contra parede, móvel, árvore, outro veículo e gente. Só contas de contato; o estrago é aplicado em veiculos_estrago.js.
import { PAREDE, PAREDES, PISO, DX, DZ, OPOSTO } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
import { limitar, numeroDoId } from '../core/contas.js';
import { arrancar, bateu, quebrarCoisa, atropelou, passouPorCima, bateuCarro, esmagar } from './veiculos_estrago.js';

const AGUA_FUNDA = PISO.agua_funda, AGUA_RASA = PISO.agua_rasa, DEGRAUS = new Set([PISO.degrau_cimento, PISO.degrau_madeira, PISO.degrau_pintado]), PORTA = PAREDE.porta, PORTAO = PAREDE.portao, JANELA = PAREDE.janela;
// contato mais fundo da varredura (reaproveitado: nada é criado por quadro)
const C = { pen: 0, nx: 0, nz: 0, x: 0, z: 0, que: '', parede: 0, lado: 0, cx: 0, cz: 0, k: 0, obj: null }; let s = 0, c = 1, hl = 1, hw = 1, X = 0, Z = 0, achou = false, VX = 0, VZ = 0, H = 0;

/** Caixa alinhada ao mapa contra a lataria. fN..fO: aquele lado da caixa está exposto? (sem isso, o carro engancha na emenda de uma parede reta) */
function caixa(x0, z0, x1, z1, fN, fL, fS, fO, que, cx, cz, k, parede, lado, obj) {
  const bx = (x0 + x1) / 2, bz = (z0 + z1) / 2, ex = (x1 - x0) / 2, ez = (z1 - z0) / 2, dx = X - bx, dz = Z - bz; const as = Math.abs(s), ac = Math.abs(c);
  const px = as * hl + ac * hw + ex - Math.abs(dx); if (px <= 0) return; const pz = ac * hl + as * hw + ez - Math.abs(dz); if (pz <= 0) return; const a = dx * s + dz * c, b = -dx * c + dz * s; const pf = hl + ex * as + ez * ac - Math.abs(a); if (pf <= 0) return; const pr = hw + ex * ac + ez * as - Math.abs(b); if (pr <= 0) return;
  // por onde entrou: das faces livres de que o carro se aproxima, a que ele cruzou por último (o menor tempo). Parado ou raspando, a mais rasa.
  let pen = Infinity, nx = 0, nz = 0, tempo = Infinity, tn = 0, tx = 0, tz = 0; const livre = (n, m) => (Math.abs(n) > Math.abs(m) ? (n > 0 ? fL : fO) : m > 0 ? fS : fN); const face = (p, ax, az, folga) => { const chega = -(VX * ax + VZ * az); if (chega > 1.5 && p / chega < tempo) { tempo = p / chega; tn = p; tx = ax; tz = az; } if (p < pen * folga) { pen = p; nx = ax; nz = az; } };
  { const q = dx > 0 ? 1 : -1; if (dx > 0 ? fL : fO) face(px, q, 0, 1); } { const q = dz > 0 ? 1 : -1; if (dz > 0 ? fS : fN) face(pz, 0, q, 1); } { const q = a > 0 ? 1 : -1; if (livre(s * q, c * q)) face(pf, s * q, c * q, 0.92); } { const q = b > 0 ? 1 : -1; if (livre(-c * q, s * q)) face(pr, -c * q, s * q, 0.92); }
  if (tempo < H * 1.5) { pen = tn; nx = tx; nz = tz; }
  if (pen === Infinity || (achou && pen <= C.pen)) return;
  // ponto de contato: canto da lataria dentro da caixa, ou o ponto da caixa mais perto do meio do carro
  let qx = 0, qz = 0, n = 0; for (let i = 0; i < 4; i++) { const u = i & 1 ? hl : -hl, w = i & 2 ? hw : -hw, gx = X + s * u - c * w, gz = Z + c * u + s * w; if (gx >= x0 - 0.02 && gx <= x1 + 0.02 && gz >= z0 - 0.02 && gz <= z1 + 0.02) { qx += gx; qz += gz; n++; } }
  for (let i = 0; i < 4; i++) { const gx = i & 1 ? x1 : x0, gz = i & 2 ? z1 : z0, u = (gx - X) * s + (gz - Z) * c, w = -(gx - X) * c + (gz - Z) * s; if (Math.abs(u) <= hl + 0.02 && Math.abs(w) <= hw + 0.02) { qx += gx; qz += gz; n++; } }
  if (n) { qx /= n; qz /= n; } else { qx = limitar(X, x0, x1); qz = limitar(Z, z0, z1); }
  achou = true; C.pen = pen; C.nx = nx; C.nz = nz; C.x = qx; C.z = qz; C.que = que; C.parede = parede; C.lado = lado; C.cx = cx; C.cz = cz; C.k = k; C.obj = obj;
}
/** O que sobra do quadrado de 1 m: o tronco, o poste, o corpo do móvel, na medida do desenho (balance › colisao › pegada). Devolve false quando o objeto enche a célula. */
function pegada(sis, mundo, cx, cz, k, fN, fL, fS, fO) {
  const T = sis.b.colisao.pegada, l = mundo.objetosEm(cx, cz, k); let fino = 0; for (const o of l) { if (o.lado !== undefined || o.atravessa || !mundo.dados.moveis[o.tipo].solido) continue; if (!T[o.tipo]) return false; fino++; } if (!fino) return false;
  for (const o of l) { const q = o.lado === undefined && !o.atravessa && mundo.dados.moveis[o.tipo].solido ? T[o.tipo] : null; if (!q) continue; const e = mundo.centro(o); let [x0, z0, x1, z1] = q; const r = (o.r || 0) & 3; if (r === 1) [x0, z0, x1, z1] = [z0, -x1, z1, -x0]; else if (r === 2) [x0, z0, x1, z1] = [-x1, -z1, -x0, -z0]; else if (r === 3) [x0, z0, x1, z1] = [-z1, x0, -z0, x1];
    if (sis.troncos.has(o.tipo)) { const n = numeroDoId(o.id); e.x += (((n * 37) % 1) - 0.5) * 0.3; e.z += (((n * 53) % 1) - 0.5) * 0.3; } x0 += e.x; x1 += e.x; z0 += e.z; z1 += e.z; const a = Math.max(x0, cx), b = Math.min(x1, cx + 1), d = Math.max(z0, cz), f = Math.min(z1, cz + 1); if (a >= b || d >= f) continue; caixa(a, d, b, f, z0 >= cz || fN, x1 <= cx + 1 || fL, z1 <= cz + 1 || fS, x0 >= cx || fO, 'objeto', cx, cz, k, 0, 0, o); }
  return true;
}
const molhada = (p) => p === AGUA_FUNDA || p === AGUA_RASA;
/** O que uma célula é para este veículo: 0 livre, 1 obstáculo cheio, 2 degrau alto ou fora do mapa. Deixa a camada em cel.k */
const cel = { k: 0, obj: null };
/** Ponta do carro que passa do eixo: rampa sobe junto com a distância. bal: folga a mais (m); ix, iz: célula vizinha do lado do carro; deg: degrau que a lataria aceita. */
let bal = 0, ix = 0, iz = 0, deg = 0;
function rampa(m, cx, cz, h, tol) { const k = m.camadaPerto(cx, cz, h, tol + bal); if (k === NADA) return NADA; const q = m.altura(cx, cz, k); return m.camadaPerto(cx - ix, cz - iz, q, deg) === NADA ? NADA : k; }
function celula(sis, v, cx, cz, h, tol, barco) {
  const m = sis.sim.mundo; cel.obj = null; let k = m.camadaPerto(cx, cz, h, tol); if (k === NADA && bal > 0) k = rampa(m, cx, cz, h, tol); cel.k = k;
  if (k === NADA) { if (!m.pronto(cx, cz)) return 2; if (m.camadaPerto(cx, cz, h + tol + 0.8, 0.8) !== NADA) return 2; return m.camadaAbaixo(cx, cz, h) === NADA ? 2 : 0; }
  const p = m.piso(cx, cz, k); if (barco) { if (!molhada(p)) return 2; } else if (DEGRAUS.has(p)) return 2;
  return m.solido(cx, cz, k) ? 1 : 0;
}
const acaba = (mundo, x, z, k, l) => { const w = mundo.parede(x, z, k, l); return !w || (PAREDES[w].anda && w !== PORTA && w !== PORTAO); };
function varrer(sis, v, m, barco) {
  const mundo = sis.sim.mundo; achou = false; C.pen = 0; const as = Math.abs(s), ac = Math.abs(c), rx = as * hl + ac * hw, rz = ac * hl + as * hw; const x0 = Math.floor(X - rx - 0.02), x1 = Math.floor(X + rx + 0.02), z0 = Math.floor(Z - rz - 0.02), z1 = Math.floor(Z + rz + 0.02); const ta = Math.tan(v.arfagem), tb = Math.tan(v.rolagem), tol = (m.sobe || 0.3) + 0.24;
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
    const dx = cx + 0.5 - X, dz = cz + 0.5 - Z, a = dx * s + dz * c, b = -dx * c + dz * s, ex = 0.5 * (as + ac) + 0.05; if (Math.abs(a) > hl + ex || Math.abs(b) > hw + ex) continue;
    const fora = a > 0 ? a - m.eixo_d : m.eixo_t - a; bal = fora > 0 && m.rampa ? Math.min(fora, hl) * m.rampa : 0; if (bal > 0) { const d = Math.hypot(dx, dz) || 1; ix = Math.round(dx / d); iz = Math.round(dz / d); deg = (m.sobe || 0.3) + 0.1; } const h = v.y + ta * limitar(a, -hl, hl) - (m.bitola ? tb * limitar(b, -hw, hw) : 0); const q = celula(sis, v, cx, cz, h, tol, barco);
    if (q) { const k = cel.k, fN = !celula(sis, v, cx, cz - 1, h, tol, barco), fL = !celula(sis, v, cx + 1, cz, h, tol, barco), fS = !celula(sis, v, cx, cz + 1, h, tol, barco), fO = !celula(sis, v, cx - 1, cz, h, tol, barco); if (q === 1 && pegada(sis, mundo, cx, cz, k, fN, fL, fS, fO)) continue; caixa(cx, cz, cx + 1, cz + 1, fN, fL, fS, fO, q === 1 ? 'objeto' : 'chao', cx, cz, k, 0, 0, null); continue; }
    const k = cel.k; if (k === NADA) continue;
    for (let l = 0; l < 4; l++) { const t = mundo.parede(cx, cz, k, l); if (!t) continue; let obj = null; if (PAREDES[t].anda) { if (t !== PORTA && t !== PORTAO) continue; obj = mundo.abertura(cx, cz, k, l); if (!obj || obj.quebrada || (obj.aberta && !obj.tabuas)) continue; }
      const e = 0.08; // ponta da parede só é quina se a parede acaba ali
      if (l === 0) caixa(cx, cz - e, cx + 1, cz + e, true, acaba(mundo, cx + 1, cz, k, l), true, acaba(mundo, cx - 1, cz, k, l), 'parede', cx, cz, k, t, l, obj); else if (l === 2) caixa(cx, cz + 1 - e, cx + 1, cz + 1 + e, true, acaba(mundo, cx + 1, cz, k, l), true, acaba(mundo, cx - 1, cz, k, l), 'parede', cx, cz, k, t, l, obj);
      else if (l === 1) caixa(cx + 1 - e, cz, cx + 1 + e, cz + 1, acaba(mundo, cx, cz - 1, k, l), true, acaba(mundo, cx, cz + 1, k, l), true, 'parede', cx, cz, k, t, l, obj); else caixa(cx - e, cz, cx + e, cz + 1, acaba(mundo, cx, cz - 1, k, l), true, acaba(mundo, cx, cz + 1, k, l), true, 'parede', cx, cz, k, t, l, obj); }
  }
  return achou;
}
/** Velocidade do contato ao longo da normal (negativa = entrando). */
const entrando = (v, ox, oz, nx, nz) => (v.vx + v.giro * oz) * nx + (v.vz - v.giro * ox) * nz;
/** Bate num corpo que não se mexe. Devolve a mudança de velocidade (m/s) do veículo. */
function impulso(v, ox, oz, nx, nz, volta, raspa) {
  const f = v.f, vn = entrando(v, ox, oz, nx, nz); if (vn >= 0) return 0; const braco = oz * nx - ox * nz; const j = (-(1 + volta) * vn) / (1 / f.massa + (braco * braco) / f.inercia); v.vx += (nx * j) / f.massa; v.vz += (nz * j) / f.massa; v.giro += (braco * j) / f.inercia;
  const tx = -nz, tz = nx, vt = (v.vx + v.giro * oz) * tx + (v.vz - v.giro * ox) * tz, bt = oz * tx - ox * tz; const jt = limitar(-vt / (1 / f.massa + (bt * bt) / f.inercia), -raspa * j, raspa * j); v.vx += (tx * jt) / f.massa; v.vz += (tz * jt) / f.massa; v.giro += (bt * jt) / f.inercia; return j / f.massa;
}
function armar(v) { s = Math.sin(v.ang); c = Math.cos(v.ang); hl = v.f.hl; hw = v.f.hw; X = v.x; Z = v.z; VX = v.vx; VZ = v.vz; }

/** Beco: corredor de até beco_largura células, fechado dos dois lados. Nele o guidão não passa; viela larga e portão, sim. */
function fechado(sis, v, cx, cz, k, l, h, tol) { const m = sis.sim.mundo, w = m.parede(cx, cz, k, l); if (w && (!PAREDES[w].anda || w === PORTA || w === PORTAO)) return true; const x = cx + DX[l], z = cz + DZ[l]; if (celula(sis, v, x, z, h, tol, false) !== 0) return true; const q = cel.k === NADA ? 0 : m.parede(x, z, cel.k, OPOSTO[l]); return q !== 0 && (!PAREDES[q].anda || q === PORTA || q === PORTAO); }
function apertado(sis, v, cx, cz, la, lb, h, tol, max) {
  bal = 0; if (celula(sis, v, cx, cz, h, tol, false) !== 0 || cel.k === NADA) return NaN; const k0 = cel.k, y = sis.sim.mundo.altura(cx, cz, k0); let n = 1;
  for (let i = 0; i < 2; i++) { const l = i ? lb : la; let x = cx, z = cz, k = k0, fim = false; for (let q = 0; q < max; q++) { if (fechado(sis, v, x, z, k, l, y, tol)) { fim = true; break; } x += DX[l]; z += DZ[l]; n++; k = sis.sim.mundo.camadaPerto(x, z, y, tol); if (k === NADA) return NaN; } if (!fim) return NaN; } return n <= max ? y : NaN;
}
function bocaDeBeco(sis, v, m) {
  if (Math.abs(v.vx) + Math.abs(v.vz) < 0.05) return; const emX = Math.abs(v.vx) > Math.abs(v.vz), dx = emX ? Math.sign(v.vx) : 0, dz = emX ? 0 : Math.sign(v.vz), la = emX ? 0 : 1, lb = emX ? 2 : 3, max = sis.b.colisao.beco_largura, tol = (m.sobe || 0.3) + 0.24; const fx = Math.floor(v.x + dx * (v.f.hl + 0.08)), fz = Math.floor(v.z + dz * (v.f.hl + 0.08)), id = (fx + fz * 8192) * 4 + (emX ? 0 : 2) + (dx + dz > 0 ? 1 : 0);
  if (v.celBeco === id && !v.noBeco) return; v.celBeco = id; v.noBeco = false; if (!Number.isNaN(apertado(sis, v, Math.floor(v.x), Math.floor(v.z), la, lb, v.y, tol, max))) return; let h = v.y; for (let q = 0; q < 3; q++) { h = apertado(sis, v, fx + dx * q, fz + dz * q, la, lb, h, tol, max); if (Number.isNaN(h)) return; }
  v.noBeco = true; const dv = Math.abs(emX ? v.vx : v.vz); if (emX) v.vx = 0; else v.vz = 0; v.giro = 0; if (dv > sis.b.colisao.sente_de) bateu(sis, v, dv, v.vel >= 0 ? 'frente' : 'tras', v.x + dx * v.f.hl, v.z + dz * v.f.hl, -dx, -dz, 'parede'); if (v.motorista) sis.dizer('veiculos.frase.beco_moto', 'corpo', 8);
}
export function colidir(sis, v, dt) {
  const { sim, b } = sis, F = b.fisica, m = v.f.m, barco = m.classe === 'barco'; v.segura = 0; H = dt;
  for (let volta = 0; volta < 5; volta++) {
    armar(v); if (!varrer(sis, v, m, barco)) break; const { nx, nz, pen, x, z } = C; const ox = x - v.x, oz = z - v.z; const vn = -entrando(v, ox, oz, nx, nz);
    if (vn > 0.5 && C.que !== 'chao') { const kj = resistencia(sis, C); if (kj < Infinity) { const energia = (0.5 * v.f.massa * vn * vn) / 1000; if (energia >= kj) { const novo = Math.sqrt(Math.max(0, vn * vn - (2000 * kj) / v.f.massa)), dv = vn - novo; v.vx += nx * dv; v.vz += nz * dv; const lado = ladoDaBatida(v, ox, oz); quebrarCoisa(sis, v, C); bateu(sis, v, dv * 0.8, lado, x, z, nx, nz, C.que); continue; } } }
    const dv = impulso(v, ox, oz, nx, nz, dvRessalta(vn, F), F.raspa); v.x += nx * (pen + 0.001); v.z += nz * (pen + 0.001); if (dv > b.colisao.sente_de) bateu(sis, v, dv, ladoDaBatida(v, ox, oz), x, z, nx, nz, C.que, C); else if (dv > 0.05 && Math.abs(v.vel) > 2) v.raspando = 0.2;
  }
  if (m.classe === 'moto') bocaDeBeco(sis, v, m);
  for (const o of sis.perto(v)) if (o !== v) contraCarro(sis, v, o); contraGente(sis, v, dt);
}
const dvRessalta = (vn, F) => (vn > 2 ? F.ressalto : 0);
/** Frente, traseira, esquerda ou direita, pelo ponto do contato. */
export function ladoDaBatida(v, ox, oz) { const f = v.f, sa = Math.sin(v.ang), ca = Math.cos(v.ang), a = (ox * sa + oz * ca) / f.hl, b = (-ox * ca + oz * sa) / f.hw; return Math.abs(a) >= Math.abs(b) * 0.96 ? (a > 0 ? 'frente' : 'tras') : b > 0 ? 'dir' : 'esq'; }
/** Quantos kJ derrubam o que está na frente. Alvenaria de prédio, árvore e poste não caem. */
function resistencia(sis, q) {
  const b = sis.b.colisao, { mundo, dados } = sis.sim; if (q.que === 'parede') { if (q.parede === JANELA) return Infinity; if (q.obj) return (b.paredes[PAREDES[q.parede].nome] || 20) * (0.35 + 0.65 * Math.min(1.5, (q.obj.vida ?? dados.moveis[q.obj.tipo].vida) / dados.moveis[q.obj.tipo].vida)) * (dados.moveis[q.obj.tipo].material === 'metal' ? 1.6 : 1); return b.paredes[PAREDES[q.parede].nome] ?? Infinity; }
  let kj = 0, alvo = null; for (const o of mundo.objetosEm(q.cx, q.cz, q.k)) { const d = dados.moveis[o.tipo]; if (!d.solido || o.lado !== undefined) continue; const r = sis.moles.has(o.tipo) ? b.objeto_kj_min : b.derruba_kj[o.tipo] ? b.derruba_kj[o.tipo] : d.quebra ? Math.max(b.objeto_kj_min, (o.vida ?? d.vida) * b.objeto_kj_por_vida) : Infinity; if (r >= kj) { kj = r; alvo = o; } } q.obj = alvo; return alvo ? kj : Infinity;
}
/** Dois veículos: divide o impulso pelo peso. O outro acorda e anda, se for leve ou estiver solto. */
function contraCarro(sis, v, o) {
  const fo = o.f && !o.f.sujo ? o.f : sis.medir(o); if (Math.abs(o.y - v.y) > 1.9) return; const dx = v.x - o.x, dz = v.z - o.z, alc = v.f.hl + fo.hl + 0.6; if (dx * dx + dz * dz > alc * alc) return;
  armar(v); const so = Math.sin(o.ang), co = Math.cos(o.ang); let pen = Infinity, nx = 0, nz = 0;
  for (let i = 0; i < 4; i++) { const ax = i === 0 ? s : i === 1 ? -c : i === 2 ? so : -co, az = i === 0 ? c : i === 1 ? s : i === 2 ? co : so; const p = Math.abs(s * ax + c * az) * hl + Math.abs(-c * ax + s * az) * hw + Math.abs(so * ax + co * az) * fo.hl + Math.abs(-co * ax + so * az) * fo.hw; const d = dx * ax + dz * az, q = p - Math.abs(d); if (q <= 0) return; if (q < pen) { pen = q; const g = d > 0 ? 1 : -1; nx = ax * g; nz = az * g; } }
  // contato: cantos de um dentro do outro
  let x = 0, z = 0, n = 0; for (let i = 0; i < 4; i++) { const u = i & 1 ? 1 : -1, w = i & 2 ? 1 : -1; let gx = v.x + s * u * hl - c * w * hw, gz = v.z + c * u * hl + s * w * hw; let p = (gx - o.x) * so + (gz - o.z) * co, r = -(gx - o.x) * co + (gz - o.z) * so; if (Math.abs(p) <= fo.hl + 0.03 && Math.abs(r) <= fo.hw + 0.03) { x += gx; z += gz; n++; } gx = o.x + so * u * fo.hl - co * w * fo.hw; gz = o.z + co * u * fo.hl + so * w * fo.hw; p = (gx - v.x) * s + (gz - v.z) * c; r = -(gx - v.x) * c + (gz - v.z) * s; if (Math.abs(p) <= hl + 0.03 && Math.abs(r) <= hw + 0.03) { x += gx; z += gz; n++; } }
  if (n) { x /= n; z /= n; } else { x = (v.x + o.x) / 2; z = (v.z + o.z) / 2; }
  const ox = x - v.x, oz = z - v.z, px = x - o.x, pz = z - o.z; const vn = (v.vx + v.giro * oz - o.vx - o.giro * pz) * nx + (v.vz - v.giro * ox - o.vz + o.giro * px) * nz; const ma = v.f.massa, mb = fo.massa, bv = oz * nx - ox * nz, bo = pz * nx - px * nz;
  if (vn < 0) { const j = (-(1 + (vn < -2 ? sis.b.fisica.ressalto : 0)) * vn) / (1 / ma + 1 / mb + (bv * bv) / v.f.inercia + (bo * bo) / fo.inercia); v.vx += (nx * j) / ma; v.vz += (nz * j) / ma; v.giro += (bv * j) / v.f.inercia; o.vx -= (nx * j) / mb; o.vz -= (nz * j) / mb; o.giro -= (bo * j) / fo.inercia; bateuCarro(sis, v, o, j / ma, j / mb, x, z, nx, nz, ladoDaBatida(v, ox, oz), ladoDaBatida(o, px, pz)); }
  if (ma > mb * 1.9 && !o.motorista) o.arrastado = 0.5; else if (mb > ma * 1.9 && !v.motorista) v.arrastado = 0.5;
  const t = mb / (ma + mb); v.x += nx * pen * t; v.z += nz * pen * t; o.x -= nx * pen * (1 - t); o.z -= nz * pen * (1 - t); sis.acordar(o); sis.tocado(o);
}
/** Ponto da lataria mais perto de (x, z). Preenche p { x, z, fora (m, negativo = dentro), nx, nz }. */
export function pontoNaLataria(v, x, z, p) {
  const f = v.f, sa = Math.sin(v.ang), ca = Math.cos(v.ang), dx = x - v.x, dz = z - v.z, a = dx * sa + dz * ca, b = -dx * ca + dz * sa; const u = limitar(a, -f.hl, f.hl), w = limitar(b, -f.hw, f.hw);
  if (u === a && w === b) { const fa = f.hl - Math.abs(a), fb = f.hw - Math.abs(b); if (fa < fb) { const g = a > 0 ? 1 : -1; p.nx = sa * g; p.nz = ca * g; p.fora = -fa; p.x = x + p.nx * fa; p.z = z + p.nz * fa; } else { const g = b > 0 ? 1 : -1; p.nx = -ca * g; p.nz = sa * g; p.fora = -fb; p.x = x + p.nx * fb; p.z = z + p.nz * fb; } return p; }
  p.x = v.x + sa * u - ca * w; p.z = v.z + ca * u + sa * w; const ex = x - p.x, ez = z - p.z, d = Math.hypot(ex, ez) || 1e-6; p.fora = d; p.nx = ex / d; p.nz = ez / d; return p;
}
const P = { x: 0, z: 0, fora: 0, nx: 0, nz: 0 };
/** Tira velocidade no rumo em que o carro vai: corpo mole não entorta a direção nem dá soco. */
function pagar(v, q) { const u = Math.hypot(v.vx, v.vz); v.deve = Math.max(0, (v.deve || 0) - q); if (u < 0.01) { v.deve = 0; return; } const k = Math.max(0, u - q) / u; v.vx *= k; v.vz *= k; }
/** Quanto do empurrão o carro sente. Corpo solto sai voando e quase não pesa; massa apertada se escora em quem está atrás e segura. Carro pesado sente menos. */
function cobranca(sis, v, g, A) { let n = 0; for (const o of sis.corpos(v)) if (o !== g && o.vivo && Math.abs(o.x - g.x) < A.aperto_m && Math.abs(o.z - g.z) < A.aperto_m && (o.x - g.x) ** 2 + (o.z - g.z) ** 2 < A.aperto_m ** 2 && !sis.noChao(o)) n++; return A.cobra * (1 + A.aperto * Math.min(A.aperto_max, n)) * (v.f.massa > 3500 ? A.cobra_pesado : 1); }
/** Lataria em movimento contra gente, infectado e bicho. Devagar empurra e pesa; depressa atropela e o corpo voa. Cada corpo cobra velocidade uma vez só. */
function contraGente(sis, v, dt) {
  const alc = v.f.hl + 0.7, A = sis.b.atropelar, duas = v.f.m.classe === 'moto' || v.f.m.classe === 'bicicleta'; let peso = 0; if (v.deve > 0) pagar(v, v.deve * (1 - Math.exp(-dt / A.cobra_s))); const rapido = Math.hypot(v.vx, v.vz) + Math.abs(v.giro) * v.f.hl;
  for (const g of sis.corpos(v)) {
    if (g.veiculo || g.preso || g.atrelado || g.sobreCarro > sis.sim.segundos || Math.abs(g.x - v.x) > alc || Math.abs(g.z - v.z) > alc || Math.abs(g.y - v.y) > 1.7) continue; const voo = sis.sim.combate.voos.get(g); if (voo && (!voo.chao || (voo.carro === v && voo.t < 0.5))) continue; /* no ar ele já não pesa no carro */ pontoNaLataria(v, g.x, g.z, P); const r = g.r || 0.28; if (P.fora > r) continue;
    const ox = P.x - v.x, oz = P.z - v.z, nx = P.nx, nz = P.nz; const vn = (v.vx + v.giro * oz) * nx + (v.vz - v.giro * ox) * nz;
    if (!g.vivo || sis.noChao(g)) { if (rapido > 0.4) { const n = passouPorCima(sis, v, g, dt); if (rapido < A.rasteira_ate || duas) peso += n; } continue; }
    if (vn > A.empurra_ate && g !== sis.sim.jogador) { const q = (g.massa || A.massa_corpo) * (g.aparencia?.massa || 1), dv = (vn * q) / (v.f.massa + q); if (duas) { v.vx -= nx * dv; v.vz -= nz * dv; } else { const c = dv * cobranca(sis, v, g, A); pagar(v, c * 0.3); v.deve = (v.deve || 0) + c * 0.7; } const foi = atropelou(sis, v, g, vn, nx, nz, P.x, P.z, ladoDaBatida(v, ox, oz)); if (foi) continue; }
    else if (vn > A.empurra_ate) { v.vx -= nx * vn * 0.06; atropelou(sis, v, g, vn, nx, nz, P.x, P.z, 'frente'); }
    else if (vn > -0.2) peso += A.segura_por_corpo_n;
    const sai = r - P.fora + 0.01; sis.sim.mundo.mover(g, nx * sai, nz * sai);
  }
  if (peso) { v.segura = Math.min(A.segura_max_n, peso); v.corposNaFrente = Math.round(peso / A.segura_por_corpo_n); } else v.corposNaFrente = 0;
}
/** O que está debaixo das rodas: caco, prego, corpo, buraco, quebra-mola. Uma vez por célula e por roda. */
const RODAS = [['d', -1], ['d', 1], ['t', -1], ['t', 1]];
export function tocarRodas(sis, v, andou) {
  const f = v.f, m = f.m; if (m.classe === 'barco') return; if (Math.abs(v.vel) > 1.2) parachoque(sis, v); const { mundo } = sis.sim, sa = Math.sin(v.ang), ca = Math.cos(v.ang); const cels = (v.celRodas ??= [0, 0, 0, 0]);
  for (let i = 0; i < 4; i++) { if (!m.bitola && i & 1) continue; const [e, l] = RODAS[i], u = e === 'd' ? m.eixo_d : m.eixo_t, w = m.bitola * l; const cx = Math.floor(v.x + sa * u - ca * w), cz = Math.floor(v.z + ca * u + sa * w), id = cx + cz * 8192; if (cels[i] === id) continue; cels[i] = id; sis.rodaPisou(v, cx, cz, mundo.camadaPerto(cx, cz, v.y, 1), m.bitola ? `pneu_${e}${l < 0 ? 'e' : 'd'}` : `pneu_${e}`, l); }
}
/** O para-choque leva o que é mole: saco de lixo, cone, cadeira de plástico. Uma vez por célula da frente. */
function parachoque(sis, v) {
  const f = v.f, { mundo } = sis.sim, sa = Math.sin(v.ang), ca = Math.cos(v.ang), u = f.hl * (v.vel < 0 ? -1 : 1), id = Math.floor(v.x + sa * u) + Math.floor(v.z + ca * u) * 8192; if (v.celFrente === id) return; v.celFrente = id; const n = Math.max(1, Math.ceil(f.hw * 2));
  for (let i = 0; i <= n; i++) { const w = f.hw * (n ? (i / n) * 2 - 1 : 0) * 0.96, cx = Math.floor(v.x + sa * u - ca * w), cz = Math.floor(v.z + ca * u + sa * w), k = mundo.camadaPerto(cx, cz, v.y, 1); if (k === NADA) continue; const l = mundo.objetosEm(cx, cz, k); for (let q = l.length - 1; q >= 0; q--) if (l[q] && l[q].lado === undefined) { if (sis.moles.has(l[q].tipo)) esmagar(sis, v, l[q]); else if (sis.b.colisao.estaca_kj[l[q].tipo]) arrancar(sis, v, l[q]); } }
}
/** Gente andando contra veículo parado: escorrega na lataria em vez de atravessar. */
export function segurarGente(sis, g) {
  if (sis.sim.combate.voando(g)) return;  const l = sis.cobertas.get(Math.floor(g.x) + Math.floor(g.z) * 8192); if (!l) return; for (const v of l) { if (v.id === g.veiculo || Math.abs(g.y - v.y) > 1.6 || (v.aperto > sis.sim.segundos && g === sis.sim.jogador) || g.sobreCarro > sis.sim.segundos) continue; pontoNaLataria(v, g.x, g.z, P); const r = g.r || 0.28; if (P.fora >= r) continue; const sai = r - P.fora; sis.sim.mundo.mover(g, P.nx * sai, P.nz * sai); }
}
/** Último contato medido (para inspeção em teste). */
export { C as contato };
