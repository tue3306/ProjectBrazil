// O corpo de quem está vivo andando, correndo, agachado e parado.
// Regra do pé: enquanto está apoiado ele recua, no corpo, exatamente o que o corpo avança no mundo. Por isso o passo (passadaDe) e o apoio saem da velocidade, nunca de um número solto.
import { PI, TAU, I, N_POSE, lim, mix, suaviza, onda, pernaEm, maoEm } from './gente_cinematica.js';
/** Tornozelo sobre a sola, calcanhar atrás dele e planta do pé à frente (m). */
const TORNOZELO = 0.085, CALCANHAR = 0.055, PLANTA = 0.105, PERNA_MAX = 0.8385;
/** Quanto daquela velocidade é corrida, 0 a 1. */
export const corrida = (v) => suaviza((v - 2.35) / 0.55);
/** O jeito de cada um, sorteado uma vez: passo, balanço, gingado, ponta do pé para fora, postura. h(n) devolve 0..1. */
export function novoFeitio(h) { const s = (n) => h(n) * 2 - 1; return { passo: 1 + s(31) * 0.07, bal: 0.78 + h(32) * 0.5, um: s(33) * 0.24, cot: s(34) * 0.13, ginga: 0.7 + h(35) * 0.75, fora: 0.02 + h(36) * 0.1, base: s(37) * 0.02, curva: s(38) * 0.07, cabeca: s(39) * 0.07, quica: 0.75 + h(40) * 0.6, ombro: s(41) * 0.012 }; }
/** Metros de um passo (de um pé ao outro), já no tamanho do corpo. */
export function passadaDe(c, v, frente) {
  const h = c.humor, k = corrida(v), lado = 1 - Math.abs(frente); let p = mix(0.36 + 0.19 * Math.min(v, 2.4), 0.55 + 0.152 * v, k) * c.feitio.passo;
  p *= 1 - 0.12 * h.cansaco - 0.16 * h.medo * (1 - k) - 0.14 * c.peso - 0.16 * c.velho - 0.2 * h.manca - 0.1 * c.agacha; p *= 1 - 0.3 * lado - 0.2 * Math.max(0, -frente); return lim(p, 0.24, 1.5) * c.esc;
}
const PE = { d: 0, y: 0, z: 0, inc: 0, u: 0, chao: false };
/** O pé rola do calcanhar para a planta: com a inclinação dada (positiva: ponta para baixo), onde fica o tornozelo. */
function rola(inc) { const s = Math.sin(inc), c = Math.cos(inc); if (inc < 0) { PE.z = CALCANHAR * c + TORNOZELO * s - CALCANHAR; PE.y = TORNOZELO * c - CALCANHAR * s; } else { PE.z = PLANTA - PLANTA * c + TORNOZELO * s; PE.y = PLANTA * s + TORNOZELO * c; } PE.inc = inc; }
/** Um pé na fração f do ciclo. L: quanto recua no apoio; ap: fração apoiada; frente: parte do recuo à frente do quadril; toca e sai: inclinação ao pousar e ao soltar; ergue: altura do voo; chuta: calcanhar sobe atrás. */
export function caminhoDoPe(f, L, ap, frente, toca, sai, ergue, chuta) {
  f -= Math.floor(f); if (f < ap) { const u = f / ap; PE.chao = true; PE.u = u; PE.d = L * (frente - u); const k = lim((u - 0.55) / 0.45, 0, 1); rola(-toca * (1 - suaviza(u / 0.16)) + sai * k * k * (1.6 - 0.6 * k)); return; }
  const w = (f - ap) / (1 - ap), w2 = w * w, w3 = w2 * w; PE.chao = false; PE.u = w; const V = (-L / ap) * (1 - ap) * 0.5; PE.d = L * (frente - 1) * (2 * w3 - 3 * w2 + 1) + (w3 - 2 * w2 + w) * V * 0.25 + L * frente * (3 * w2 - 2 * w3) + (w3 - w2) * V;
  rola(mix(sai, -toca, suaviza(w * (1.45 - 0.35 * lim(chuta, 0, 1)))) + chuta * Math.sin(PI * w ** 0.7) * (1 - w)); PE.y += ergue * Math.sin(PI * w ** 0.68) ** 1.2;
}
export const pePronto = () => PE;
/** Quanto o quadril pode subir sem que esta perna saia do chão. */
export function tetoDoQuadril(p, lado, x, y, z, c) {
  const sx = Math.sin(p[I.rx]), cx = Math.cos(p[I.rx]), sy = Math.sin(p[I.ry]), cy = Math.cos(p[I.ry]), sz = Math.sin(p[I.rz]), cz = Math.cos(p[I.rz]); const hx = lado * 0.092 * (1 + c.quadril * 0.7), hy = -0.025; const ax = (cy * cz + sy * sx * sz) * hx + (sy * sx * cz - cy * sz) * hy, ay = cx * sz * hx + cx * cz * hy, az = (cy * sx * sz - sy * cz) * hx + (sy * sz + cy * sx * cz) * hy;
  const dx = x - p[I.x] - ax, dz = z - p[I.z] - az; return y - 0.95 - ay + Math.sqrt(Math.max(0.09, PERNA_MAX * PERNA_MAX - dx * dx - dz * dz));
}
const ALVO = [new Float64Array(6), new Float64Array(6)]; const TMP = new Float32Array(N_POSE);
/** Anda, corre, agacha e fica parado. a: { vel, t, piso, giro (rad/s), rampa: [frente, lado], ocupado, livre (mãos vazias) } */
export function gente(p, c, a) {
  const h = c.humor, F = c.feitio, t = a.t, s = c.semente, v = a.vel, f = c.fase; p.fill(0); const anda = c.anda, calmo = 1 - anda, corre = corrida(v), pe_ = 1 - corre, ag = c.agacha, cansa = h.cansaco, medo = h.medo, frio = h.frio, velho = c.velho, peso = c.peso, escuro = c.escuro * calmoOu(anda, corre); const manca = h.manca, ruim = h.ladoManca > 0 ? 1 : -1;
  const S = Math.sin(f * TAU), C = Math.cos(f * TAU), resp = Math.sin(t * (1.45 + corre * 3.2 + cansa * 2.1 + medo) + s) * (0.013 + cansa * 0.034 + corre * 0.014);
  // para onde anda, visto do corpo: o quadril vira para lá e o peito fica onde está
  const fr = c.dirZ, la = c.dirX; let gira = Math.atan2(la, fr); if (Math.abs(gira) > 1.85) gira -= Math.sign(gira) * PI; gira = lim(gira, -0.85, 0.85) * anda * lim(Math.abs(la) * 1.6, 0, 1); const paraFrente = Math.max(0, fr), paraTras = Math.max(0, -fr);
  const vira = c.giroSuave, vaiGira = c.passoGiro;
  // ---- quadril e tronco
  const pel = -C * (0.085 + 0.06 * corre) * anda * (fr >= 0 ? 1 : -0.5); p[I.ry] = gira + pel; p[I.rz] = S * (0.05 + 0.012 * c.quadril * 10) * F.ginga * anda * (1 - 0.45 * corre) - lim(v * vira * 0.045, -0.2, 0.2); p[I.x] = Math.sin((f - 0.05) * TAU) * (0.02 + c.gordo * 0.014) * F.ginga * anda * (1 - 0.6 * corre);
  const lanca = c.inclina * (1 - ag * 0.5); p[I.rx] = (0.025 + 0.125 * corre) * anda * mix(1, -0.7, paraTras) + lanca * 0.75 + peso * 0.07 + ag * 0.16 + a.rampa[0] * 0.28 * anda;
  p[I.ab] = 0.02 + F.curva * 0.5 + corre * 0.05 + cansa * 0.1 + medo * 0.05 + ag * 0.34 + peso * 0.08 + velho * 0.1 - c.gordo * 0.05 + lanca * 0.3 + resp * 0.5; p[I.pt] = 0.015 + F.curva + corre * 0.04 + cansa * 0.17 + ag * 0.28 + frio * 0.16 + medo * 0.07 + velho * 0.2 + peso * 0.08 - resp;
  const ombros = C * (0.1 + 0.085 * corre) * anda * F.bal * (1 - ag * 0.6), solta = ombros - p[I.ry]; p[I.ab_y] = solta * 0.38; p[I.pt_y] = solta * 0.62; p[I.ab_z] = -p[I.rz] * 0.55; p[I.pt_z] = -p[I.rz] * 0.6 + Math.sin((f - 0.03) * TAU) * -0.025 * F.ginga * anda; p[I.eo] = resp * 0.35 + frio * 0.024 + medo * 0.017 - cansa * 0.008 + F.ombro; p[I.do] = resp * 0.35 + frio * 0.024 + medo * 0.017 - cansa * 0.008 - F.ombro;
  // ---- altura do quadril: baixa no pé duplo, sobe no apoio; na corrida o contrário
  const fundo = -Math.cos((f - 0.05) * TAU * 2), salto = -Math.cos((f - 0.14) * TAU * 2); p[I.y] = -0.012 - 0.018 * anda + fundo * 0.017 * F.quica * anda * pe_ + corre * (-0.035 + salto * 0.034 * F.quica) - ag * mix(0.39, 0.29, anda) - velho * 0.025 - medo * 0.022 - peso * 0.02 - manca * 0.012;
  // ---- pernas
  const pl = c.passada / c.esc; const ap0 = mix(lim(0.86 / (2 * pl), 0.5, 0.64), lim(0.74 / (2 * pl), 0.27, 0.46), corre); const arrasta = 1 - cansa * 0.45 - peso * 0.3 - velho * 0.35; const larg = 0.098 + F.base + c.gordo * 0.022 + peso * 0.02 + velho * 0.014 + ag * 0.05; const toca = (0.3 - 0.2 * corre) * paraFrente * (1 - ag * 0.8) - 0.3 * paraTras, sai = (mix(0.95, 1.12, corre) - velho * 0.3 - cansa * 0.12) * mix(0.16, 1, paraFrente) * (1 - ag * 0.35);
  const cg = Math.cos(gira), sg = Math.sin(gira); let teto = 9; const freq = Math.max(0.2, v / Math.max(0.2, 2 * c.passada));
  for (let i = 0; i < 2; i++) {
    const l = i ? -1 : 1, doi = manca * (l === ruim ? 1 : 0), ap = lim(ap0 * (1 - doi * 0.3) + (manca && !doi ? 0.05 * manca * pe_ : 0), 0.24, 0.72); const L = 2 * pl * ap; caminhoDoPe(f + (i ? 0.5 : 0), L, ap, mix(0.41, 0.33, corre) - paraTras * 0.02, toca * (1 - doi * 0.7), sai * (1 - doi * 0.75), (mix(0.034, 0.1 + v * 0.052, corre) * arrasta + ag * 0.03 + paraTras * 0.06 + Math.abs(la) * 0.03 + (a.degrau ? 0.07 : 0)) * (1 - doi * 0.65), corre * (0.35 + v * 0.05));
    // lugar de descanso: pés separados, um pouco abertos, um à frente do outro; agachado, um pé atrás na ponta
    const tr = c.apoio * l, livre = lim(-tr, 0, 1); let bx = l * (0.118 + F.base + c.gordo * 0.024 + ag * 0.03), bz = l * 0.03 * c.apoioLado + livre * 0.082 + l * ag * 0.15, by = TORNOZELO, binc = 0; if (ag > 0.3 && l < 0) { by += 0.075 * ag; binc = 0.75 * ag; } bx += lim(tr, -0.4, 1) * 0.008 * l;
    // onde o pé está andando
    const base = l * (larg - 0.02 * corre) * (1 - 0.3 * Math.abs(la)); let x = base * cg + la * PE.d + sg * PE.z, z = -base * sg + fr * PE.d + cg * PE.z; /* de lado as pernas se cruzam: uma sempre pela frente da outra */ z += l * 0.045 * Math.abs(la); let y = PE.y, inc = PE.inc; x += doi * l * (PE.chao ? 0 : 0.045 * Math.sin(PI * PE.u));
    // trocar os pés para virar no lugar
    let torce = 0; if (vaiGira > 0.01) { const g = (f + (i ? 0.5 : 0)) % 1, w = g < 0.62 ? g / 0.62 - 0.5 : 0.5 - (g - 0.62) / 0.38; torce -= Math.sign(vira) * w * 0.75 * vaiGira; if (g >= 0.62) by += 0.05 * Math.sin((PI * (g - 0.62)) / 0.38) * vaiGira; }
    if (anda > 0.02) torce += lim(-vira * (PE.chao ? PE.u - 0.5 : 0.5 - PE.u) * (PE.chao ? ap : 1 - ap) / freq, -0.4, 0.4) * anda - pel * anda;
    const muda = 4 * anda * calmo * lim(Math.hypot(x - bx, z - bz) * 4, 0, 1) * 0.035; const px = mix(bx, x, anda), pz = mix(bz, z, anda), chao = a.piso[i] + (a.rampa[0] * pz + a.rampa[1] * px); const py = mix(by, y, anda) + chao + muda; const A = ALVO[i]; A[0] = px; A[1] = py; A[2] = pz; A[3] = mix(binc, inc, anda) - (a.degrau ? 0 : a.rampa[0] * (PE.chao ? 0.8 : 0.3)); A[4] = F.fora * (1 - 0.7 * corre) + calmo * (0.05 + 0.24 * livre) + ag * 0.22 + velho * 0.08 + l * torce; teto = Math.min(teto, tetoDoQuadril(p, l, px, py, pz, c)); if (doi && PE.chao && anda > 0.3) { const k = manca * Math.sin(PI * PE.u) * anda; p[I.y] -= 0.028 * k; p[I.pt_z] -= l * 0.13 * k; p[I.pt] += 0.07 * k; p[I.rz] -= l * 0.035 * k; }
  }
  // ---- parado: o peso cai numa perna, a bacia inclina, o ombro compensa
  if (calmo > 0.01) { const k = c.apoio * calmo * (1 - ag * 0.8) * (1 - corre); const cai = k * (0.75 + 0.25 * Math.sin(s * 3.7)); p[I.x] += k * 0.046; p[I.rz] += k * 0.092; p[I.ab_z] -= k * 0.085; p[I.pt_z] -= k * 0.082; p[I.pt_y] += k * 0.07; p[I.ry] += k * 0.085; p[I.pt] += 0.03 * calmo; p[I.eo] -= cai * 0.013; p[I.do] += cai * 0.013; p[I.y] -= Math.abs(k) * 0.006; }
  p[I.y] = Math.min(p[I.y], teto); for (let i = 0; i < 2; i++) { const A = ALVO[i]; pernaEm(p, i ? -1 : 1, A[0], A[1], A[2], A[3], A[4], c); }
  // ---- braços: contrários às pernas, com o cotovelo atrasado e a mão mole
  const amp = mix(0.12 + 0.15 * Math.min(v, 2.2), 0.78, corre) * anda * F.bal * (1 - ag * 0.65) * (1 - medo * 0.35 * pe_) * (1 - peso * 0.4) * (1 - 0.6 * Math.abs(la)) * (1 - 0.5 * paraTras); const cot0 = mix(0.3 + F.cot + medo * 0.45 + velho * 0.22, 1.52, corre) + ag * 0.75 * (1 - corre);
  for (const [b, l] of [[I.ef, 1], [I.df, -1]]) {
    const g = -C * l, atras = -Math.cos((f - 0.07) * TAU) * l, um = 1 + F.um * l; p[b] = 0.03 + g * amp * um + (g > 0 ? 0.05 : 0) * anda - corre * 0.1 + ag * 0.42 + medo * 0.12 - peso * 0.04 - (p[I.ab] + p[I.pt]) * 0.35 * pe_ * (1 - ag);
    p[b + 1] = 0.13 + corre * 0.07 + c.gordo * 0.15 + (c.volume || 0) * 3 + c.jeito * l * 0.025 + Math.max(0, -atras) * corre * 0.12 - medo * 0.04; p[b + 3] = 0.2 + corre * (0.22 + Math.max(0, atras) * 0.35) + ag * 0.25; p[b + 4] = cot0 + atras * mix(0.17, 0.22, corre) * anda * um + 0.05 * Math.sin(t * 0.7 + s + l) * calmo; p[b + 5] = 0.12 + corre * -0.1; p[b + 6] = 0.08 - Math.cos((f - 0.16) * TAU) * l * -0.12 * anda * pe_; p[b + 8] = mix(0.42, 0.95, corre) + medo * 0.25 + 0.06 * Math.sin(s + l * 2);
  }
  // ---- cabeça estável: desfaz o que o tronco fez e olha para a frente
  const inclinado = p[I.rx] + p[I.ab] + p[I.pt]; p[I.pc] = 0.05 + F.cabeca * 0.4 + cansa * 0.14 + velho * 0.12 + frio * 0.1 - inclinado * 0.34; p[I.cb] = -0.02 + F.cabeca * 0.3 + cansa * 0.16 - inclinado * 0.45 + resp * 0.4 - velho * 0.06; const virou = p[I.ry] + p[I.ab_y] + p[I.pt_y]; p[I.pc_y] = -virou * 0.4; p[I.cb_y] = -virou * 0.5; const pendeu = p[I.rz] + p[I.ab_z] + p[I.pt_z]; p[I.pc_z] = -pendeu * 0.4; p[I.cb_z] = -pendeu * 0.4;
  if (vira) p[I.cb_y] += lim(vira * 0.09, -0.35, 0.35);
  if (calmo > 0.01) { p[I.cb_y] += onda(s + 3, t * (0.2 + medo * 0.9)) * (0.24 + medo * 0.55) * calmo; p[I.cb] += onda(s + 5, t * 0.3) * 0.07 * calmo; p[I.cb_z] += onda(s + 7, t * 0.17) * 0.06 * calmo; for (const b of [I.ef, I.df]) { const l = b === I.ef ? 1 : -1; p[b] += (onda(s + b, t * 0.33) * 0.035 + l * c.jeito * 0.07 - 0.02) * calmo; p[b + 4] += (0.05 + 0.12 * lim(-l * c.apoio, 0, 1)) * calmo; p[b + 6] += l * c.jeito * 0.09 * calmo; p[b + 4] += onda(s + b + 8, t * 0.4) * 0.09 * calmo; p[b + 8] += onda(s + b + 4, t * 0.8) * 0.14 * calmo; } }
  if (medo > 0.35 && anda > 0.5) { const o = lim(onda(s + 60, t * 0.55) * 3 - 1.4, -1, 1), k = lim(Math.abs(o) - 0.2, 0, 1) * Math.sign(o) * suaviza((medo - 0.35) / 0.3) * anda; p[I.cb_y] += k * 0.7; p[I.pt_y] += k * 0.28; }
  modos(p, c, a, { anda, calmo, corre, ag, cansa, medo, frio, peso, escuro, t, s });
}
const calmoOu = (anda, corre) => 1 - corre * 0.8;
const misturaBracos = (p, k, lados) => { if (lados !== -1) for (let i = I.ef; i < I.df; i++) p[i] = mix(p[i], TMP[i], k); if (lados !== 1) for (let i = I.df; i < I.pef; i++) p[i] = mix(p[i], TMP[i], k); };
/** O que muda o corpo por cima do passo: frio abraça, cansado apoia no joelho, peso segura a alça, escuro tateia, dor segura a ferida; e os cacoetes de quem espera.
    A régua: mão ocupada com frio, medo ou dor só em quem está parado ou andando devagar (c.quieto). Quem corre usa os braços para correr. */
function modos(p, c, a, m) {
  const h = c.humor, { t, s } = m; if (a.ocupado) return; const y = p[I.y], Q = c.quieto ?? 1, semPressa = 1 - suaviza((a.vel - 1.75) / 0.45);
  if (m.frio > 0.3 && Q > 0.02) { const k = suaviza((m.frio - 0.3) / 0.4) * Q, tm = Math.sin(t * 38 + s) * 0.018 * m.frio; TMP.set(p); maoEm(TMP, 1, -0.115, 1.2 + y, 0.165, 0.75, c); maoEm(TMP, -1, 0.125, 1.165 + y, 0.185, 0.75, c); TMP[I.ed] = TMP[I.dd] = 0.75; misturaBracos(p, k, 0); p[I.ec] += tm * k; p[I.dc] -= tm * k; p[I.pt] += (0.08 + tm) * k; p[I.cb] += 0.08 * k; p[I.cb_z] += tm * k; return; }
  if (m.cansa > 0.68 && m.calmo > 0.6 && m.ag < 0.3) { const k = suaviza((m.cansa - 0.68) / 0.2) * suaviza((m.calmo - 0.6) / 0.4), r = Math.sin(t * 3.1 + s) * 0.035; p[I.rx] += 0.2 * k; p[I.ab] += (0.34 + r) * k; p[I.pt] += (0.22 - r) * k; p[I.y] -= 0.075 * k; p[I.cb] -= 0.22 * k; for (let i = 0; i < 2; i++) { const A = ALVO[i], l = i ? -1 : 1; pernaEm(p, l, A[0] + l * 0.03 * k, A[1], A[2], A[3], A[4] + 0.1 * k, c); } TMP.set(p); maoEm(TMP, 1, 0.155, 0.56 + p[I.y], 0.2, 0.75, c); maoEm(TMP, -1, -0.155, 0.56 + p[I.y], 0.2, 0.75, c); TMP[I.em] = TMP[I.dm] = -0.75; TMP[I.ed] = TMP[I.dd] = 0.35; misturaBracos(p, k, 0); return; }
  if (h.dor > 0.25 && h.segura) { const forte = suaviza((h.dor - 0.25) / 0.3), k = forte * Q, onde = h.segura, l = onde.endsWith('_e') ? 1 : onde.endsWith('_d') ? -1 : 1; TMP.set(p); let com = 1; if (onde.startsWith('braco')) { com = -l; maoEm(TMP, -l, l * 0.17, 1.24 + y, 0.12, 0.9, c); } else if (onde.startsWith('perna')) { com = l; maoEm(TMP, l, l * 0.15, 0.83 + y, 0.14, 0.4, c); } else if (onde === 'cabeca') maoEm(TMP, 1, 0.08, 1.6 + y, 0.13, 0.6, c); else maoEm(TMP, 1, -0.02, 1.07 + y, 0.165, 0.8, c); TMP[com > 0 ? I.ed : I.dd] = 0.5; misturaBracos(p, k, com); const curva = forte * (0.35 + 0.65 * Q); if (onde.startsWith('braco')) { /* o braço ferido fica recolhido mesmo na corrida */ const b = l > 0 ? I.ef : I.df; p[b] = mix(p[b], 0.25, curva); p[b + 4] = mix(p[b + 4], 1.25, curva); p[b + 3] = mix(p[b + 3], 0.7, curva); } p[I.ab] += 0.16 * curva; p[I.pt] += 0.08 * curva; p[I.pt_z] -= l * 0.07 * curva; if (Q > 0.02) return; }
  if (m.peso > 0.45 && c.alca && semPressa > 0.02) { const k = suaviza((m.peso - 0.45) / 0.25) * semPressa; TMP.set(p); maoEm(TMP, 1, 0.115, 1.29 + y, 0.17, 0.35, c); maoEm(TMP, -1, -0.115, 1.29 + y, 0.17, 0.35, c); TMP[I.ed] = TMP[I.dd] = 1.1; misturaBracos(p, k, 0); return; }
  if (m.escuro > 0.25 && semPressa > 0.02) { const k = suaviza((m.escuro - 0.25) / 0.4) * semPressa, w = onda(s + 70, t * 0.9), z = onda(s + 71, t * 0.75); p[I.pt] += 0.06 * k; p[I.cb] -= 0.04 * k; TMP.set(p); maoEm(TMP, 1, 0.13 + w * 0.09, 1.2 + z * 0.06 + y, 0.47, 0.6, c); TMP[I.ed] = 0.12; TMP[I.em] = -0.45; TMP[I.en] = 0.7; misturaBracos(p, k, 1); return; }
  if (m.medo > 0.4 && Q > 0.02) { const k = suaviza((m.medo - 0.4) / 0.35) * Q * (1 - m.anda * 0.35); TMP.set(p); maoEm(TMP, 1, 0.075, 1.27 + y, 0.215, 0.35, c); maoEm(TMP, -1, -0.055, 1.235 + y, 0.215, 0.35, c); const w = Math.sin(t * 21 + s) * 0.03 * m.medo; TMP[I.ec] += w; TMP[I.dc] -= w; TMP[I.ed] = TMP[I.dd] = 1; misturaBracos(p, k, 0); return; }
  if (m.calmo > 0.9 && m.ag < 0.1 && a.livre) espera(p, c, t, s, y);
}
/** Cacoetes: de tempos em tempos, por uns três segundos, mão na cintura, nuca, testa suada, ou braços cruzados. */
function espera(p, c, t, s, y) {
  const T = 13 + ((s * 0.37) % 1) * 9, n = Math.floor(t / T + s), u = (t / T + s - n) * T; const r = Math.sin(n * 91.7 + s * 13.1) * 43758.5; const g = Math.floor((r - Math.floor(r)) * 6), dur = g === 0 ? 7 : g === 3 ? 6 : 3; const k = suaviza(u / 0.6) * (1 - suaviza((u - dur) / 0.6)); if (k < 0.01) return; const l = c.jeito > 0 ? 1 : -1; TMP.set(p); const w = Math.sin(u * 7);
  if (g === 0) { maoEm(TMP, l, l * 0.175, 1.005 + y, 0.02, 1.35, c); TMP[l > 0 ? I.em : I.dm] = -0.75; TMP[l > 0 ? I.ed : I.dd] = 0.55; misturaBracos(p, k, l); }
  else if (g === 1) { maoEm(TMP, l, l * 0.075, 1.56 + y + w * 0.012, -0.1, 1.15, c); TMP[l > 0 ? I.ed : I.dd] = 0.6 + w * 0.2; misturaBracos(p, k, l); p[I.cb] += 0.16 * k; p[I.cb_z] -= l * 0.1 * k; }
  else if (g === 2) { maoEm(TMP, l, l * (0.05 - 0.07 * suaviza((u - 0.9) / 1.4)), 1.66 + y, 0.15, 0.95, c); misturaBracos(p, k, l); p[I.cb] += 0.1 * k; }
  else if (g === 3) { maoEm(TMP, 1, -0.1, 1.2 + y, 0.18, 0.6, c); maoEm(TMP, -1, 0.1, 1.225 + y, 0.205, 0.6, c); TMP[I.ed] = TMP[I.dd] = 0.6; misturaBracos(p, k, 0); }
}
