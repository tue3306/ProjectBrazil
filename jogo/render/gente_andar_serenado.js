// O corpo do serenado de pé: cabeça caída, braço mole, perna que arrasta. Cada tipo tem contorno e andar próprios, que se leem de longe e no escuro (docs/ARTE.md):
// comum puxa uma perna; recente corre torto, de lado; encharcado bamboleia de pernas abertas; ressecado trava, treme e estala; coro desliza de cabeça erguida.
import { PI, TAU, I, lim, mix, suaviza, onda, pernaEm } from './gente_cinematica.js';
import { caminhoDoPe, pePronto, tetoDoQuadril } from './gente_andar.js';
const TIPO = {
  comum: { passo: 0.88, apoio: 0.59, larg: 0.1, ergue: 0.028, corre: 1.9, balanco: 1 },
  recente: { passo: 0.98, apoio: 0.58, larg: 0.095, ergue: 0.045, corre: 1.5, balanco: 0.8 },
  encharcado: { passo: 0.76, apoio: 0.62, larg: 0.165, ergue: 0.034, corre: 3.5, balanco: 2 },
  ressecado: { passo: 0.72, apoio: 0.68, larg: 0.088, ergue: 0.012, corre: 3.5, balanco: 0.55 },
  coro: { passo: 0.86, apoio: 0.6, larg: 0.085, ergue: 0.02, corre: 2.4, balanco: 0.45 },
};
export const passadaMorta = (c, v, tipo) => { const T = TIPO[tipo] || TIPO.comum, k = suaviza((v - T.corre) / 0.8); return lim(mix(0.27 + 0.23 * v, 0.42 + 0.24 * v, k) * T.passo * (0.92 + ((c.semente * 0.31) % 1) * 0.16), 0.2, 1.3) * c.esc; };
/** Relógio que anda aos trancos: para, e depois corre atrás do tempo perdido. n: trancos por segundo. */
const tranco = (t, n) => { const a = t * n, i = Math.floor(a); return (i + suaviza((a - i - 0.55) / 0.3)) / n; };
const ALVO = [new Float64Array(5), new Float64Array(5)];
/** a.caca 0..1 (perseguindo), a.ativo 0..1, a.tipo */
export function serenado(p, c, a) {
  const tipo = a.tipo || 'comum', T = TIPO[tipo] || TIPO.comum, v = a.vel, s = c.semente, Z = c.zumbi, seco = tipo === 'ressecado', cheio = tipo === 'encharcado', novo = tipo === 'recente', canta = tipo === 'coro'; const caca = a.caca, mole = 1 - caca; const anda = c.anda, calmo = 1 - anda, corre = suaviza((v - T.corre) / 0.8), f = c.fase; const t = seco ? tranco(a.t + s, 1.7) : a.t; p.fill(0);
  const S = Math.sin(f * TAU), C = Math.cos(f * TAU), treme = (k, r, amp) => onda(s + k, t * r) * amp; const esp = Math.max(0, onda(s + 40, a.t * (novo ? 1.5 : 0.9)) - (seco ? 0.4 : 0.6)) * 2.6 * (0.4 + a.ativo), sp = Math.sin(a.t * 47 + s) * esp;
  // a perna ruim: no comum quase sempre; no recente ela pula; o encharcado e o coro têm as duas iguais
  const ruim = Z.lado, arr = (tipo === 'comum' ? Math.max(0.35, Z.arrasta) : novo ? 0.35 : seco ? 0.3 : 0) * (1 - corre * 0.55), cai = Math.max(0, Math.sin((f + (ruim > 0 ? 0 : 0.5) - 0.02) * TAU)) * arr * anda;
  // ---- tronco
  p[I.rx] = (0.04 + 0.12 * caca) * (canta ? 0.3 : 1) + 0.12 * corre + c.inclina * 0.6 + a.rampa[0] * 0.25 * anda; p[I.ry] = -C * 0.1 * anda + Z.vira * 0.12 + (novo ? Z.lado * 0.34 * anda * (0.4 + corre * 0.6) : 0); p[I.rz] = S * 0.06 * T.balanco * anda + Z.torto * 0.05 + treme(1, 0.5, 0.03) - lim(v * c.giroSuave * 0.04, -0.2, 0.2);
  p[I.ab] = 0.08 + Z.curva * 0.15 + 0.08 * caca + treme(2, 0.45, 0.04) + cai * 0.12; p[I.ab_z] = Z.torto * 0.1 - p[I.rz] * 0.4; p[I.pt] = 0.12 + Z.curva * 0.2 + 0.07 * caca + sp * 0.09 + cai * 0.14; p[I.ab_y] = -p[I.ry] * 0.4; p[I.pt_y] = C * 0.1 * anda - p[I.ry] * 0.5 + treme(3, 0.4, 0.09); p[I.pt_z] = Z.torto * 0.14 - p[I.rz] * 0.4 - ruim * cai * 0.16;
  // ---- cabeça: pende no passo, levanta na caça
  p[I.pc] = mix(0.1 + Z.cabeca * 0.2, 0, caca); p[I.pc_z] = Z.pende * 0.22 * (1 - caca * 0.4); p[I.cb] = mix(-0.12 + Z.cabeca * 0.26 - (p[I.rx] + p[I.ab] + p[I.pt]) * 0.45, -0.5, caca) + Math.sin((f - 0.1) * TAU * 2) * 0.06 * anda * mole + sp * 0.12; p[I.cb_z] = Z.pende * 0.36 * (1 - caca * 0.35) + treme(4, 0.6, 0.07) + sp * 0.1 - S * 0.06 * anda * mole; p[I.cb_y] = Z.vira * 0.2 * mole + treme(5, 0.35, 0.18) * mole; p[I.md] = c.mandibula + mix(0.12, 0.32, caca) + Math.max(0, treme(6, 1.6, 0.22)) + (caca > 0.5 ? Math.max(0, Math.sin(a.t * 7 + s)) * 0.24 : 0);
  p[I.y] = -0.016 - Z.curva * 0.016 - 0.014 * caca - 0.014 * Math.cos((f - 0.05) * TAU * 2) * anda - cai * 0.05 - corre * 0.03; p[I.x] = Math.sin((f - 0.05) * TAU) * 0.022 * T.balanco * anda + treme(7, 0.4, 0.028) * calmo; p[I.z] = 0.02 * caca + treme(8, 0.33, 0.03) * calmo; p[I.eo] = Z.torto * 0.024; p[I.do] = -Z.torto * 0.024;
  /* parado ninguém fica reto: a bacia cai para o lado da perna boa, a coluna faz um S, um ombro despenca e o tronco torce */ if (!canta) { const q = -ruim * calmo * (seco ? 0.7 : 1), w = 0.65 + 0.35 * Math.abs(Z.torto), m2 = mole * 0.55 + 0.45; p[I.x] += q * 0.045; p[I.rz] += q * 0.1 * w; p[I.ab_z] -= q * 0.2 * w * m2; p[I.pt_z] -= q * 0.13 * w * m2; p[I.pt_y] += q * 0.2 * w * m2; p[I.ry] -= q * 0.12; p[I.eo] -= Math.max(0, q) * 0.034 * m2; p[I.do] -= Math.max(0, -q) * 0.034 * m2; p[I.cb_z] += q * 0.1; p[I.y] -= 0.02 * calmo; }
  contorno(p, tipo, a.t, s, corre, caca, 0);
  // ---- pernas
  const pl = c.passada / c.esc, ap0 = mix(lim(0.84 / (2 * pl), 0.5, T.apoio), lim(0.72 / (2 * pl), 0.3, 0.46), corre); let teto = 9;
  for (let i = 0; i < 2; i++) {
    const l = i ? -1 : 1, k = l === ruim ? arr : 0, ap = ap0 * (1 - k * 0.3); caminhoDoPe(f + (i ? 0.5 : 0), 2 * pl * ap, ap, mix(0.4, 0.34, corre) - k * 0.12, mix(cheio || seco ? 0.02 : 0.18, -0.5, k), mix(seco ? 0.35 : cheio ? 0.4 : 0.85, 0.75, k), mix(T.ergue, 0.24, corre) * (1 - k * 0.92), corre * 0.4 * (1 - k)); const PE = pePronto();
    const bx = l * (T.larg + 0.018 + Math.abs(Z.pes) * 0.03), bz = l * Z.pes * 0.09; const x = l * T.larg + (PE.chao ? 0 : l * (cheio ? 0.05 : k * 0.05) * Math.sin(PI * PE.u)), z = PE.d + PE.z; const px = mix(bx, x, anda), pz = mix(bz, z, anda), py = mix(0.085, PE.y, anda) + a.piso[i] + a.rampa[0] * pz + a.rampa[1] * px; const tb = !canta && l === ruim ? calmo * (cheio ? 0.45 : 1) : 0; const A = ALVO[i]; A[0] = px + l * tb * 0.035; A[1] = py + tb * (Z.pes > 0 ? 0.05 : 0.008); A[2] = pz + tb * (Z.pes > 0 ? -0.1 : 0.11); A[3] = mix(0, PE.inc, anda) + (Z.pes > 0 ? tb * 0.3 : 0); A[4] = 0.12 - tb * 0.55 + k * 0.7 * anda + (cheio ? 0.35 : 0) + (Z.pes > 0.3 ? -0.3 : Math.abs(Z.pes) * 0.25) * (1 - corre) - l * p[I.ry] * 0.8; teto = Math.min(teto, tetoDoQuadril(p, l, px, py, pz, c));
  }
  p[I.y] = Math.min(p[I.y], teto); for (let i = 0; i < 2; i++) { const A = ALVO[i]; pernaEm(p, i ? -1 : 1, A[0], A[1], A[2], A[3], A[4], c); }
  // ---- braços: moles e pendurados; na caça vão para a frente, tortos e fora de tempo
  for (const [b, l] of [[I.ef, 1], [I.df, -1]]) {
    const mm = l > 0 ? Z.bracoE : Z.bracoD, alt = l > 0 ? Z.altoE : Z.altoD, mao = Z.lado === l; const sw = -Math.cos((f - 0.13) * TAU) * l; const m0 = 0.1 + mm * 0.22 + sw * 0.24 * anda * (seco ? 0.3 : 1) + treme(10 + l, 0.6, 0.08) - (p[I.ab] + p[I.pt]) * 0.55 + (l === ruim ? cai * 0.3 : 0); const cf = 1.2 + alt * 0.4 + Math.sin(a.t * 3.1 + l * 1.7 + s) * 0.12;
    /* um braço vai esticado para a presa, o outro fica para trás; o encharcado anda sempre com um estendido */ const pega = Math.max(caca * (mao ? 1 : 0.45), mao ? a.ench * (0.3 + 0.4 * a.ativo) : 0);
    p[b] = mix(m0, cf + (mao ? 0.14 : 0), pega) + sp * 0.16; p[b + 1] = mix(0.12 + Math.abs(mm) * 0.12, 0.02 + Math.max(0, treme(12 + l, 0.8, 0.26)), caca); p[b + 3] = mix(0.35, 0.2, caca); p[b + 4] = mix(0.16 + Math.max(0, mm) * 0.75, mao ? 0.14 + (1 - alt) * 0.12 : 0.6 + (1 - alt) * 0.3, pega) + treme(14 + l, 0.7, 0.1); p[b + 5] = mix(0.35 + mm * 0.3, 1.15 + mm * 0.4, caca); p[b + 6] = mix(0.32 + mm * 0.25, -0.25 + mm * 0.35, caca) + sp * 0.3; p[b + 7] = mm * 0.2; p[b + 8] = mix(0.28 + mm * 0.2, 0.32 + mm * 0.25 + treme(16 + l, 2.4, 0.4), caca) + Math.max(0, sp) * 0.5; if (!mao && !cheio && !seco && !canta) { const g = calmo * mole * (Math.abs(mm) > 0.45 ? 1 : 0.35); p[b] += 0.22 * g; p[b + 4] += 0.75 * g; p[b + 6] += 0.5 * g; p[b + 8] += 0.55 * g; }
  }
  contorno(p, tipo, a.t, s, corre, caca, 1);
}
/** recente = seta inclinada; encharcado = barril de braços abertos; ressecado = gancho encolhido; coro = peito aberto e cabeça para trás. parte 0 = tronco, 1 = braços. */
function contorno(p, z, t, s, corre, caca, parte) {
  if (z === 'comum') return;
  if (parte === 0) {
    if (z === 'recente') { p[I.rx] += 0.06 + 0.2 * corre; p[I.ab] -= 0.05; p[I.pc] -= 0.1 * (1 - caca); p[I.cb] -= 0.2 * (1 - caca) + 0.18 * corre; p[I.cb_z] += Math.sin(t * 5.3 + s) * 0.1 * corre; }
    else if (z === 'encharcado') { p[I.rx] -= 0.13; p[I.ab] -= 0.1; p[I.pt] += 0.12; p[I.pc] += 0.12 * (1 - caca); p[I.eo] += 0.02; p[I.do] -= 0.015; p[I.y] -= 0.02; }
    else if (z === 'ressecado') { p[I.rx] += 0.1; p[I.ab] += 0.28; p[I.pt] += 0.4; p[I.pc] -= 0.34; p[I.cb] -= 0.3; p[I.y] -= 0.035; const estalo = Math.max(0, onda(s + 90, t * 2.1) - 0.55) * 2; p[I.cb_z] += estalo * 0.5 * Math.sign(onda(s, t * 0.4)); p[I.pt_z] += estalo * 0.16; }
    else if (z === 'coro') { const k = 1 - caca * 0.6, on = Math.sin(t * 1.4 + s) * 0.05; p[I.rx] -= 0.08 * k; p[I.ab] -= 0.14 * k; p[I.pt] -= (0.3 + on) * k; p[I.pc] = p[I.pc] * (1 - k) - 0.3 * k; p[I.cb] = p[I.cb] * (1 - k) - (0.74 + on) * k; p[I.cb_z] *= 1 - 0.7 * k; p[I.md] = Math.max(p[I.md], 0.55 + Math.sin(t * 6.3 + s) * 0.12); }
    return;
  }
  for (const [b, l] of [[I.ef, 1], [I.df, -1]]) {
    if (z === 'recente') { const k = corre * (0.75 - caca * 0.25); p[b] = mix(p[b], -0.55 + Math.sin(t * 9 + l) * 0.35, k * 0.7); p[b + 1] += 0.12 + 0.18 * corre; p[b + 4] = mix(p[b + 4], 1.0, k * 0.6); }
    else if (z === 'encharcado') { p[b + 1] += 0.42; p[b + 4] += 0.22; }
    else if (z === 'ressecado') { const k = 1 - caca * 0.55; p[b] = mix(p[b], 0.5 + l * 0.14, k); p[b + 1] = mix(p[b + 1], 0.06, k); p[b + 3] = mix(p[b + 3], 0.7, k); p[b + 4] = mix(p[b + 4], 1.75 - l * 0.18, k); p[b + 6] = mix(p[b + 6], 0.95, k); p[b + 8] = mix(p[b + 8], 1.05, k); }
    else if (z === 'coro') { const k = 1 - caca * 0.8; p[b] = mix(p[b], -0.2, k); p[b + 1] = mix(p[b + 1], 0.46 + Math.sin(t * 1.4 + s + l) * 0.06, k); p[b + 3] = mix(p[b + 3], -0.7, k); p[b + 4] = mix(p[b + 4], 0.3, k); p[b + 8] = mix(p[b + 8], 0.12, k); }
  }
}
