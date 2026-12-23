// Corpo jogado longe: voa em arco, bate na lataria e na parede, quica, escorrega e para. Quem manda no lugar do corpo é isto aqui; o desenho (render/gente_queda.js) solta braços e pernas em volta. Vale para infectado, gente e bicho, vivo ou morto.
import { NADA } from '../world/mundo.js';
import { limitar } from '../core/contas.js';
import { topoDoCarro, baixo } from '../actors/veiculos_topo.js';
import { pontoNaLataria } from '../actors/veiculos_colisao.js';
const G = 9.8, CAIR = { cair: true }, P = { x: 0, z: 0, fora: 0, nx: 0, nz: 0 };
/** Lança um corpo. vx, vy, vz: m/s. gira: rad/s para trás por cima da batida (pé para a frente, cabeça para o capô); torce: rad/s em pé. carro: quem bateu (não bate nele de novo). aoPousar: chamado uma vez, quando ele para. */
export function lancar(c, ser, { vx, vy, vz, gira = 0, torce = 0, carro = null, de = null, aoPousar = null, pesado = false }) {
  const i = c.impulsos.findIndex((p) => p.ser === ser); if (i >= 0) c.impulsos.splice(i, 1); const q = { n: (c.nVoo = (c.nVoo || 0) + 1), ser, vx, vy, vz, vx0: vx, vy0: vy, vz0: vz, y: ser.y || 0, t: 0, chao: false, noCarro: false, gira, torce, carro, de, aoPousar, pesado, bateu: false, pulos: 0, rastro: 0 };
  if (ser.serenado) { ser.caindo = true; ser.vy = 0; ser.queda = 0; ser.rola = 0; ser.empurraT = 0; } c.voos.set(ser, q); return q;
}
/** Tudo que está no ar ou escorregando anda um passo. */
export function passoVoos(c, dt) {
  const m = c.sim.mundo, A = c.sim.dados['balance/veiculos'].atropelar;
  for (const q of [...c.voos.values()]) {
    const s = q.ser; q.t += dt; if (s.sumir || s.veiculo || q.t > A.voo_max_s || !m.pronto(s.x, s.z)) { parou(c, q, null); continue; }
    s.caindo = false; m.mover(s, q.vx * dt, q.vz * dt, CAIR); s.caindo = !!s.serenado; if (s.bateu) naParede(c, q, s.bateu, A);
    let chao = m.alturaSuave(s.x, s.z, s.k); if (chao !== chao) { const k = m.camadaAbaixo(s.x, s.z, q.y + 0.3); if (k === NADA) { parou(c, q, null); continue; } s.k = k; chao = m.alturaSuave(s.x, s.z, k); if (chao !== chao) { parou(c, q, null); continue; } }
    q.noCarro = false; const piso = Math.max(chao, porCima(c, q, s, dt, A));
    if (q.chao && !q.noCarro && q.y > piso + 0.35) { q.chao = false; q.vy = 0; }
    if (!q.chao) {
      q.vy -= G * dt; q.y += q.vy * dt; if (q.y <= piso) { const cai = -q.vy; q.y = piso; if (cai > A.voo_quica_de) { if (!q.pulos++) tombou(c, q, cai, A); q.vy = cai * A.voo_quica; q.vx *= A.voo_segura; q.vz *= A.voo_segura; } else { q.vy = 0; if (!q.noCarro) { if (!q.pulos++) tombou(c, q, cai, A); q.chao = true; } } }
    } else {
      q.y = piso; const v = Math.hypot(q.vx, q.vz), perde = A.voo_arrasta * dt; if (v <= perde + 0.3) { parou(c, q, piso); continue; } const k = (v - perde) / v; q.vx *= k; q.vz *= k;
      if ((q.rastro -= v * dt) <= 0) { q.rastro = 0.55; c.sim.eventos.emitir('sangue', { x: s.x, y: q.y + 0.03, z: s.z, k: s.k, dx: q.vx / v, dz: q.vz / v, qtd: limitar(0.25 + v * 0.06, 0, 0.9), tipo: 'arrasto', ser: s }); }
    } s.y = q.y;
  }
}
/** Carro debaixo ou no caminho do corpo. Devolve a altura da lataria, ou -Infinity. */
function porCima(c, q, s, dt, A) {
  let alto = -Infinity; const meu = q.carro, l = c.sim.veiculos.cobertas?.get(Math.floor(s.x) + Math.floor(s.z) * 8192);
  const ve = (v) => {
    const t = topoDoCarro(v, s.x, s.z); if (t !== t) return; const y = v.y + t;
    if (v === meu && (q.pesado || !baixo(v.f.m))) { // frente alta: a grade empurra o corpo enquanto ele está no ar
      if (!q.chao && q.t < 0.7) { const g = v.vel < 0 ? -1 : 1, sa = Math.sin(v.ang) * g, ca = Math.cos(v.ang) * g, vf = q.vx * sa + q.vz * ca, quer = Math.abs(v.vel) * 1.04; if (vf < quer) { q.vx += sa * (quer - vf); q.vz += ca * (quer - vf); } } return;
    }
    if (q.y > y - 0.5 || (v === meu && !q.chao)) { alto = Math.max(alto, Math.min(y, q.y + 8 * dt)); if (q.y <= alto + 0.02) { q.noCarro = true; if (q.y < y - 0.05) q.vy = Math.max(q.vy, 1.2); const k = Math.min(1, 0.7 * dt), ca = Math.cos(v.ang), sa = Math.sin(v.ang), b = -(s.x - v.x) * ca + (s.z - v.z) * sa, g = (b < 0 ? -1 : 1) * A.voo_escorre * dt; q.vx += (v.vx - q.vx) * k - ca * g; q.vz += (v.vz - q.vz) * k + sa * g; } return; }
    if (v === meu) return; pontoNaLataria(v, s.x, s.z, P); const e = (s.r || 0.28) - P.fora; if (e <= 0) return; c.sim.mundo.mover(s, P.nx * e, P.nz * e); s.caindo = !!s.serenado; const vn = (q.vx - v.vx) * P.nx + (q.vz - v.vz) * P.nz; if (vn < 0) { q.vx -= P.nx * vn * 1.2; q.vz -= P.nz * vn * 1.2; if (vn < -2 && !q.bateu) { q.bateu = true; c.sim.som.emitir({ tipo: 'corpo_cai', x: s.x, z: s.z, k: s.k, fonte: s, alcance: 14 - vn }); v.tranco = Math.min(1, (v.tranco || 0) + 0.2); v.sujeira = Math.min(1, (v.sujeira || 0) + 0.02); } }
  };
  if (meu && meu.f) ve(meu); if (l) for (const v of l) if (v !== meu && v.f && v.id !== s.veiculo) ve(v); return alto;
}
function naParede(c, q, b, A) {
  const emX = b.lado === 1 || b.lado === 3, v = emX ? q.vx : q.vz, forte = Math.abs(v), hx = q.vx, hz = q.vz; if (emX) { q.vx *= -A.voo_parede; q.vz *= 0.7; } else { q.vz *= -A.voo_parede; q.vx *= 0.7; } if (q.bateu || forte < 3) return; q.bateu = true; const h = Math.hypot(hx, hz) || 1; c.baterNaParede({ ser: q.ser, dx: hx / h, dz: hz / h, m: forte * 0.09, t: 0, de: q.de }, b);
}
/** Primeira pancada no chão (ou no teto do carro): barulho, sangue e o resto do estrago, conforme a velocidade com que chega. */
function tombou(c, q, cai, A) {
  const s = q.ser, v = Math.hypot(q.vx, q.vz, cai); if (v > A.voo_dano_de && s.vivo !== false && !s.animal) c.ferir(s, { parte: c.sorteio.chance(0.4) ? 'cabeca' : c.sorteio.um(['tronco', 'tronco', 'braco_e', 'braco_d', 'perna_e']), dano: (v - A.voo_dano_de) * A.voo_dano, tipo: 'contusao', dx: 0, dz: 0, de: q.de, arma: 'queda' });
  c.sim.som.emitir({ tipo: 'corpo_cai', x: s.x, z: s.z, k: s.k, fonte: s, alcance: limitar(7 + cai * 1.6, 7, 20) }); c.sim.eventos.emitir('sangue', { x: s.x, y: q.y + 0.1, z: s.z, k: s.k, dx: 0, dz: 0, qtd: limitar(0.3 + cai * 0.06, 0, 0.9), tipo: 'poca', ser: s }); }
function parou(c, q, y) {
  const s = q.ser; c.voos.delete(s); if (y !== null) s.y = y; if (s.serenado) { s.caindo = false; s.vy = 0; s.queda = 0; if (s.vivo && s.estado === 'caido') s.dur = Math.max(s.dur, s.t + 0.9); } q.aoPousar?.(s);
}
