// A figura do corpo: prancha de anatomia a nanquim, montada parte por parte, com roupa, ferida, curativo e dor.
// Só desenha: recebe o estado pronto e devolve SVG. Nada aqui muda a simulação.
import { sujeiraDe, corSegura, escurecer, clarear, escapar } from './tinta.js';

/** Partes que a figura sabe desenhar. O "e" (esquerdo da pessoa) fica à direita de quem olha de frente. */
export const PARTES = ['cabeca', 'pescoco', 'torax', 'abdome', 'braco_d', 'braco_e', 'mao_d', 'mao_e', 'coxa_d', 'coxa_e', 'perna_d', 'perna_e', 'pe_d', 'pe_e'];
const APELIDOS = { tronco: 'torax', peito: 'torax', costas: 'torax', barriga: 'abdome', abdomen: 'abdome', quadril: 'abdome', antebraco: 'braco', canela: 'perna', joelho: 'perna', rosto: 'cabeca' };
/** Descobre onde desenhar um id de parte, mesmo que ele venha com outro nome. */
export function parteDesenhada(id = '') {
  if (PARTES.includes(id)) return id; const m = /^(.*?)_?(esquerd[oa]|direit[oa]|esq|dir|e|d)$/.exec(id); const base = m ? m[1] : id, lado = m ? (m[2][0] === 'e' ? '_e' : '_d') : ''; const b = APELIDOS[base] || base;
  return PARTES.includes(b + lado) ? b + lado : PARTES.includes(b) ? b : PARTES.includes(`${b}_d`) ? `${b}_d` : 'torax';
}

// ---- forma do corpo ---------------------------------------------------------------------------------------------
// Meio corpo, do eixo (x = 0) para fora. y desce da cabeça (0) ao chão (812).
const BRACO_FORA = [[80, 151], [99, 159], [111, 180], [116, 215], [117, 258], [121, 290], [133, 316], [139, 345], [143, 382], [147, 403]];
const BRACO_DENTRO = [[80, 214], [92, 250], [97, 288], [106, 318], [116, 358], [124, 384], [128, 407]];
const PERNA_FORA = [[77, 378], [85, 420], [83, 470], [74, 530], [66, 572], [64, 592], [70, 628], [67, 666], [55, 716], [49, 752]];
const PERNA_DENTRO = [[2, 422], [8, 452], [14, 510], [21, 572], [22, 594], [18, 630], [22, 672], [30, 720], [31, 752]];
const TRONCO = [[80, 214], [78, 234], [72, 268], [64, 305], [68, 345], [77, 378]];
const MAO = [[147, 403], [154, 424], [158, 446], [161, 468], [158, 483], [153, 482], [152, 460], [153, 478], [151, 495], [145, 495], [144, 462], [144, 482], [141, 501], [135, 500], [136, 462], [134, 480], [131, 493], [125, 491], [127, 456], [123, 442], [118, 454], [111, 467], [106, 463], [110, 446], [117, 426], [128, 407]];
const PE = [[49, 752], [53, 770], [63, 793], [62, 806], [48, 812], [32, 811], [24, 803], [26, 780], [31, 752]];
const CABECA = [[0, 0], [23, 5], [37, 25], [41, 50], [40, 68], [35, 88], [22, 105], [9, 112], [0, 113]];
const PESCOCO = [[23, 96], [23, 116], [28, 130], [46, 141]];

const f1 = (n) => Math.round(n * 10) / 10;
/** Curva lisa que passa pelos pontos. */
export function curva(p, fechada = true, tensao = 0.17) {
  const n = p.length, a = (i) => (fechada ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]); let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 0; i < (fechada ? n : n - 1); i++) { const p0 = a(i - 1), p1 = a(i), p2 = a(i + 1), p3 = a(i + 2); d += `C${f1(p1[0] + (p2[0] - p0[0]) * tensao)} ${f1(p1[1] + (p2[1] - p0[1]) * tensao)} ${f1(p2[0] - (p3[0] - p1[0]) * tensao)} ${f1(p2[1] - (p3[1] - p1[1]) * tensao)} ${f1(p2[0])} ${f1(p2[1])}`; }
  return d + (fechada ? 'Z' : '');
}
/** Ponto na linha quebrada, t de 0 a 1 pelo comprimento em y. */
function naLinha(l, t) { const y = l[0][1] + (l.at(-1)[1] - l[0][1]) * t; for (let i = 1; i < l.length; i++) if (y <= l[i][1] || i === l.length - 1) { const [a, b] = [l[i - 1], l[i]], u = Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1] || 1))); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; } return l.at(-1); }
const trecho = (l, a, b, n = 7) => Array.from({ length: n }, (_, i) => naLinha(l, a + ((b - a) * i) / (n - 1)));

class Corpo {
  constructor({ sexo = 'm', massa = 1 }) { this.f = sexo === 'f'; this.g = 1 + (Math.max(0.75, Math.min(1.5, massa)) - 1) * 0.55; }
  /** Ajusta um ponto do molde ao corpo da pessoa. */
  p([x, y], folga = 0) {
    let e = y < 114 ? 1 + (this.g - 1) * 0.35 : this.g; if (this.f) { if (y > 114 && y < 250) e *= 0.93; else if (y >= 250 && y < 340) e *= 0.92; else if (y >= 340 && y < 470) e *= 1.05; else if (y >= 470) e *= 0.98; }
    return [x * e + folga * Math.sign(x || 1), y];
  }
  l(lista, folga = 0) { return lista.map((q) => this.p(q, folga)); }
  /** Tubo do braço de a até b, com folga de tecido. */
  braco(a, b, folga = 0, boca = 0) { const o = this.l(trecho(BRACO_FORA, a, b), folga), i = this.l(trecho(BRACO_DENTRO, Math.max(0, a), b), -folga); o[o.length - 1][0] += boca; i[i.length - 1][0] -= boca; return [...o, ...i.reverse()]; }
  perna(a, b, folga = 0, boca = 0) { const o = this.l(trecho(PERNA_FORA, a, b, 9), folga), i = this.l(trecho(PERNA_DENTRO, a, b, 9), -folga * 0.6); o[o.length - 1][0] += boca; i[i.length - 1][0] -= boca; if (a === 0) i[0][0] = 0; return [...o, ...i.reverse()]; }
  /** Tronco inteiro (dois lados) do ombro até y. */
  tronco(ate, folga = 0, boca = 0, gola = 26, funda = 150) { const lado = [[gola, 134], [48, 141], [80, 151 - folga * 0.3], ...TRONCO.filter((q) => q[1] < ate), naLinha([...TRONCO, [85, 420], [83, 470], [80, 540]], (ate - 214) / (540 - 214))]; const d = this.l(lado, folga); d[0][0] = gola; d[1][0] -= folga; d[d.length - 1][0] += boca; const e = d.map(([x, y]) => [-x, y]).reverse(); return { d, e, funda }; }
}
const espelhar = (l) => l.map(([x, y]) => [-x, y]);

function moldes(c) {
  const lado = (l, s) => curva(s > 0 ? l : espelhar(l)); const braco = [...c.l(BRACO_FORA), ...c.l(BRACO_DENTRO).reverse()]; const perna = c.l(PERNA_FORA), dentro = c.l(PERNA_DENTRO);
  const coxa = [...perna.slice(0, 5), ...dentro.slice(0, 4).reverse(), [0, 420]], canela = [...perna.slice(4), ...dentro.slice(3).reverse()];
  const cab = [...c.l(CABECA), ...espelhar(c.l(CABECA)).reverse().slice(1, -1)]; const pes = [...c.l(PESCOCO), [0, 150], ...espelhar(c.l(PESCOCO)).reverse()];
  const ombro = [[26, 133], [48, 141], [80, 151], [93, 160], [88, 190], [80, 214], [78, 234], [72, 268]]; const torax = [...c.l(ombro), [0, 280], ...espelhar(c.l(ombro)).reverse(), [0, 144]];
  const ventre = [[72, 266], [64, 305], [68, 345], [77, 378], [62, 400], [30, 414]]; const abdome = [...c.l(ventre), [0, 424], ...espelhar(c.l(ventre)).reverse(), [0, 276]];
  const m = { cabeca: curva(cab), pescoco: curva(pes), torax: curva(torax), abdome: curva(abdome) };
  for (const [s, n] of [[1, 'x'], [-1, 'y']]) { m[`braco_${n}`] = lado(braco, s); m[`mao_${n}`] = curva(s > 0 ? c.l(MAO) : espelhar(c.l(MAO)), true, 0.15); m[`coxa_${n}`] = lado(coxa, s); m[`perna_${n}`] = lado(canela, s); m[`pe_${n}`] = lado(c.l(PE), s); }
  return m;
}
/** Ponto do meio de cada parte e o tamanho que uma ferida pode ter ali. */
const MEIOS = { cabeca: [0, 50, 22], pescoco: [0, 126, 13], torax: [0, 212, 30], abdome: [0, 322, 28], braco: [111, 262, 15], mao: [136, 446, 13], coxa: [46, 480, 24], perna: [44, 650, 19], pe: [43, 794, 13] };
export function meioDa(parte, frente = true) { const [base, lado] = parte.split('_'); const [x, y, r] = MEIOS[base] || MEIOS.torax; const s = !lado ? 1 : (lado === 'e') === frente ? 1 : -1; return { x: x * s, y, r, s }; }

// ---- traços de dentro -------------------------------------------------------------------------------------------
const risco = (d, o = 0.5, w = 1.1) => `<path d="${d}" fill="none" stroke="#2a1710" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
const dois = (d, o, w) => risco(d, o, w) + `<g transform="scale(-1 1)">${risco(d, o, w)}</g>`;
function anatomia(c, frente) {
  if (!frente) return dois('M14 166C34 178 50 200 56 232C46 246 28 240 20 226', 0.4) + risco('M0 142C-2 200 2 270 0 356', 0.45, 1.4) + dois('M6 300C14 330 20 350 26 362', 0.25) + dois('M34 590C40 594 50 594 58 588', 0.35) + dois('M42 610C38 640 40 672 44 690', 0.32) + dois('M106 288C112 294 118 294 122 290', 0.35) + dois('M36 756C38 768 38 776 40 786', 0.35) + [180, 204, 228, 252, 276, 300].map((y) => risco(`M-3 ${y}q3 3 6 0`, 0.4)).join('');
  const peito = c.f ? '' : dois('M4 214C22 226 52 224 70 204', 0.42) + dois('M36 210l2 2', 0.5, 2.4);
  return dois('M8 146C28 148 52 148 82 158', 0.5) + peito + risco('M0 214C-1 250 1 290 0 312', 0.3) + dois('M10 262C28 258 48 262 62 276', 0.28) + dois('M14 286C24 284 32 286 38 292', 0.2) + risco('M-3 336q3 5 6 0', 0.6, 1.5) + dois('M70 352C58 380 40 398 26 408', 0.3) + dois('M34 566C44 560 58 564 62 574C62 590 50 596 40 592C32 588 30 574 34 566', 0.38) + dois('M52 616C48 650 44 690 42 726', 0.22) + dois('M28 752q8 6 18 0', 0.4) + dois('M30 806v-7M37 808v-8M44 809v-8M51 808v-8', 0.4) + dois('M102 292q9 6 17 0', 0.35) + dois('M94 190C102 206 106 232 104 252', 0.22) + dois('M126 412q10 4 20 -2', 0.35) + dois('M132 450l1 6M139 452l1 6M147 450l1 6', 0.4);
}
const JUNTAS = (c) => dois('M82 214C88 206 92 190 90 172', 0.55, 1.5) + dois('M24 568C36 578 54 578 64 570', 0.28) + dois('M129 406q9 5 17 -2', 0.4) + dois('M31 752q9 6 18 0', 0.35) + dois('M4 424C24 420 56 404 74 384', 0.4);
function rosto(e, c) {
  const dor = Math.min(1, (e.dor || 0) * 1.3), sono = Math.min(1, (e.cansaco || 0) / 4), pele = corSegura(e.pele, '#8d5a3a'); const escuro = escurecer(pele, 0.5), p = [];
  const palp = 3.6 - sono * 1.9 - dor * 0.7;
  for (const s of [-1, 1]) p.push(`<g transform="translate(${s * 15.5} 58) scale(${s} 1)"><ellipse cx="0" cy="2" rx="12" ry="9" fill="${escuro}" opacity="${f1(0.28 + sono * 0.4)}"/><path d="M-8 0Q0 ${-palp - 2} 8 0.6Q0 ${palp} -8 0Z" fill="#d9cfbd" stroke="#1d100b" stroke-width="1"/><circle cx="0" cy="-0.4" r="${f1(Math.min(3, palp))}" fill="#22130c"/><circle cx="1" cy="-1.4" r="0.7" fill="#fff" opacity=".7"/><path d="M-9 -1Q0 ${-palp - 3.6} 9 0" fill="none" stroke="#1d100b" stroke-width="1.7"/><path d="M-9 ${f1(-9 + dor * 4)}Q0 -13 10 ${f1(-9 - dor * 1)}" fill="none" stroke="${escurecer(corSegura(e.cabelo?.cor, '#1c1410'), 0.2)}" stroke-width="2.8" stroke-linecap="round"/><path d="M-7 6Q0 10 7 6" fill="none" stroke="#3a1c14" stroke-width="1" opacity="${f1(0.25 + sono * 0.6)}"/></g>`);
  p.push(risco('M3 60C5 70 8 76 5 79C2 82 -3 82 -5 79', 0.55, 1.3), `<path d="M-11 ${f1(94 + dor * 2)}Q0 ${f1(94 - dor * 5)} 11 ${f1(94 + dor * 2)}" fill="none" stroke="#3a1410" stroke-width="2.2" stroke-linecap="round"/>`, risco('M-6 99Q0 101 6 99', 0.3), dor > 0.35 ? risco('M-4 47l1 5M4 47l-1 5M-17 80Q-14 88 -17 95M17 80Q14 88 17 95', 0.5) : '');
  const cor = corSegura(e.cabelo?.cor, '#1c1410'); if (e.barba === 'cheia') p.push(`<path d="M-40 66C-38 92 -24 118 0 120C24 118 38 92 40 66C32 82 22 84 0 84C-22 84 -32 82 -40 66Z" fill="${cor}" opacity=".9"/><path d="M-10 94Q0 91 10 94" stroke="#54211a" stroke-width="2.4" fill="none"/>`); else if (e.barba === 'curta') p.push(`<path d="M-40 70C-37 92 -22 114 0 114C22 114 37 92 40 70C30 86 20 87 0 86C-20 87 -30 86 -40 70Z" fill="url(#pontilhado)" opacity=".85"/>`); else if (e.barba === 'bigode') p.push(`<path d="M-14 90Q-6 83 0 86Q6 83 14 90Q6 89 0 89Q-6 89 -14 90Z" fill="${cor}"/>`);
  return p.join('');
}
function cabelo(e, frente) {
  const h = e.cabelo || {}, cor = corSegura(h.cor, '#1c1410'), t = h.tipo || 'curto', luz = clarear(cor, 0.22); const tapa = (d, extra = '') => `<path d="${d}" fill="${cor}" stroke="#120a07" stroke-width="1.2"/>${extra}`; const topo = 'M-42 56C-45 14 -24 -8 0 -8C24 -8 45 14 42 56C38 40 34 30 22 24C6 30 -16 30 -26 22C-36 32 -39 42 -42 56Z';
  const nuca = 'M-42 60C-46 12 -24 -8 0 -8C24 -8 46 12 42 60C38 84 26 96 0 97C-26 96 -38 84 -42 60Z'; const fios = (n, r) => Array.from({ length: n }, (_, i) => { const a = Math.PI * (1 + i / (n - 1)); return `<circle cx="${f1(Math.cos(a) * r)}" cy="${f1(34 + Math.sin(a) * r)}" r="9.5" fill="${cor}" stroke="#120a07" stroke-width=".8"/>`; }).join('');
  if (t === 'careca') return ''; if (t === 'raspado') return `<path d="${frente ? topo : nuca}" fill="url(#pontilhado)" opacity=".9"/>`;
  const base = frente ? tapa(topo, `<path d="M-30 14C-18 0 14 -2 28 12" fill="none" stroke="${luz}" stroke-width="2" opacity=".5"/>`) : tapa(nuca, `<path d="M-30 14C-18 0 14 -2 28 12M-34 40C-20 60 20 60 34 40" fill="none" stroke="${luz}" stroke-width="1.6" opacity=".4"/>`);
  switch (t) {
    case 'black': return `<ellipse cx="0" cy="${frente ? 18 : 34}" rx="62" ry="${frente ? 48 : 62}" fill="${cor}" stroke="#120a07"/>${fios(13, 55)}${frente ? '' : `<ellipse cx="0" cy="36" rx="54" ry="54" fill="${cor}"/>`}`;
    case 'crespo': return fios(11, 42) + base; case 'cacheado': return fios(11, 44) + base + (frente ? '' : tapa('M-44 50C-52 90 -40 122 0 126C40 122 52 90 44 50Z'));
    case 'coque': return `<circle cx="0" cy="-15" r="17" fill="${cor}" stroke="#120a07"/>${base}`; case 'rabo': return base + (frente ? '' : tapa('M-9 44C-16 90 -12 140 2 172C14 140 14 90 9 44Z'));
    case 'tranca': return base + (frente ? tapa('M34 40C48 80 44 120 40 158C34 150 30 90 30 60Z') : tapa('M-9 60C-14 110 -6 150 0 190C8 150 14 110 9 60Z', [80, 98, 116, 134, 152].map((y) => `<path d="M-9 ${y}q9 9 18 0" fill="none" stroke="${luz}" opacity=".6"/>`).join('')));
    case 'liso_medio': return base + (frente ? tapa('M-42 40C-48 74 -46 100 -40 112C-34 96 -34 60 -34 40Z') + tapa('M42 40C48 74 46 100 40 112C34 96 34 60 34 40Z') : tapa('M-43 40C-48 90 -40 124 0 126C40 124 48 90 43 40Z'));
    case 'liso_longo': return base + (frente ? tapa('M-42 40C-52 90 -50 150 -44 190C-32 160 -34 80 -34 40Z') + tapa('M42 40C52 90 50 150 44 190C32 160 34 80 34 40Z') : tapa('M-43 40C-54 110 -46 200 0 208C46 200 54 110 43 40Z')); default: return base;
  }
}
/** O cabelo comprido e o black ficam atrás da cabeça quando se olha de frente. */
const cabeloAtras = (t) => ['black', 'crespo', 'cacheado'].includes(t);

// ---- roupa ------------------------------------------------------------------------------------------------------
const MANGA = { camiseta: 0.42, camisa_social: 0.97, regata: 0, moletom: 1, jaqueta_couro: 1, jaqueta_jeans: 1, capa_chuva: 1, capa_saco: 0.34, colete_refletivo: 0, jaleco: 0.98, vestido: 0.24 };
const BARRA = { camiseta: 392, camisa_social: 402, regata: 388, moletom: 396, jaqueta_couro: 380, jaqueta_jeans: 372, capa_chuva: 520, capa_saco: 460, colete_refletivo: 380, jaleco: 512, vestido: 524 };
const PERNAS = { calca_jeans: 0.97, calca_moletom: 1, bermuda: 0.5, saia: 0 };
const dobra = (d, o = 0.35) => `<path d="${d}" fill="none" stroke="#0d0806" stroke-width="1.2" opacity="${o}" stroke-linecap="round"/>`;
function tecido(d, cor, classe = '') { return `<path d="${d}" fill="${cor}" stroke="#150c08" stroke-width="1.7" stroke-linejoin="round" class="${classe}"/><path d="${d}" fill="url(#pano)" opacity=".5"/><path d="${d}" fill="url(#lado)" opacity=".8"/>`; }
function peca(c, tipo, corCrua, frente, slot) {
  const cor = corSegura(corCrua, '#5b5a52'), s = []; const lados = (d) => { s.push(tecido(curva(d), cor), tecido(curva(espelhar(d)), cor)); };
  if (slot === 'pernas') {
    if (tipo === 'saia') { const d = [...c.l([[64, 338], [80, 390], [96, 470], [104, 540]], 4), [0, 552], ...espelhar(c.l([[64, 338], [80, 390], [96, 470], [104, 540]], 4)).reverse()]; s.push(tecido(curva(d), cor), dobra('M-40 380C-50 440 -56 500 -60 540M0 372V546M40 380C50 440 56 500 60 540')); }
    else { const fim = PERNAS[tipo] ?? 0.97, larga = tipo === 'calca_moletom' ? 6 : tipo === 'bermuda' ? 8 : 4; lados(c.perna(0, fim, larga, tipo === 'bermuda' ? 5 : 2)); const q = [[65, 330], [70, 352], [79, 384], [62, 408], [28, 420]]; const cos = [...c.l(q, larga), [0, 432], ...espelhar(c.l(q, larga)).reverse(), [0, 336]]; s.push(tecido(curva(cos), cor), dobra('M0 344C1 370 0 400 0 428M-60 350C-54 372 -40 384 -34 386M60 350C54 372 40 384 34 386'), dobra('M22 560q14 8 32 2M24 578q14 6 34 0M-22 560q-14 8 -32 2M-24 578q-14 6 -34 0', 0.4), tipo === 'calca_jeans' ? '<path d="M-66 338H66" stroke="#c9a24a" stroke-width="1" stroke-dasharray="3 3" opacity=".6"/>' : ''); }
  } else if (slot === 'tronco' || slot === 'casaco') {
    const fim = BARRA[tipo] ?? 392, manga = MANGA[tipo] ?? 0.42, folga = slot === 'casaco' ? 9 : 4, gola = tipo === 'regata' || tipo === 'colete_refletivo' ? 36 : 25;
    if (manga > 0) lados(c.braco(0, manga, folga, manga < 0.6 ? 4 : 0)); const { d, e } = c.tronco(fim, folga, fim > 420 ? 14 : 2, gola); const decote = frente ? (tipo === 'regata' ? 196 : tipo === 'camisa_social' || tipo === 'jaleco' ? 172 : 158) : 142; const aberto = slot === 'casaco' && frente;
    if (aberto) { const meio = (l, q) => curva([...l, [q * 9, fim + 3], [q * 7, 260], [q * 18, 166]], true, 0.1); s.push(tecido(meio(d, 1), cor), tecido(meio(e.slice().reverse(), -1), cor)); }
    else s.push(tecido(`${curva([...d, [0, fim + 5], ...e], false, 0.15)}Q${-gola * 0.8} ${decote} 0 ${decote}Q${gola * 0.8} ${decote} ${gola} 134Z`, cor));
    s.push(dobra('M-70 226C-58 240 -52 262 -56 290M70 226C58 240 52 262 56 290M-60 330C-40 344 -20 346 -8 340M58 334C44 348 30 350 16 344'));
    if (tipo === 'camisa_social' && frente) s.push(dobra(`M0 ${decote}V${fim}`, 0.5), [196, 232, 268, 304, 340, 372].map((y) => `<circle cx="0" cy="${y}" r="2" fill="#e8dfca" stroke="#20120b" stroke-width=".6"/>`).join('')); if (tipo === 'jaleco') s.push(`<path d="M-46 300h26v30h-26zM20 300h26v30h-26z" fill="none" stroke="#33251c" opacity=".45"/>`); if (tipo === 'colete_refletivo') s.push('<path d="M-72 262H72M-68 312H68M-44 142L-36 380M44 142L36 380" stroke="#e8e6cf" stroke-width="8" opacity=".85"/>'); if (tipo === 'moletom') s.push(dobra('M-34 300H34L42 350H-42Z', 0.5)); if (tipo === 'jaqueta_jeans' || tipo === 'jaqueta_couro') s.push(dobra('M-56 200h30v22h-30zM26 200h30v22h-30z', 0.5));
  } else if (slot === 'pes') {
    const cano = { bota: 0.86, galocha: 0.78, tenis: 0.985, chinelo: 1 }[tipo] ?? 0.985; for (const q of [1, -1]) { const pe = c.l(PE, 3); const d = tipo === 'chinelo' ? null : cano < 0.98 ? [...c.perna(cano, 1, 5).slice(0, 9), ...pe.slice(1, 8), ...c.perna(cano, 1, 5).slice(9)] : pe;
      if (d) s.push(tecido(curva(q > 0 ? d : espelhar(d)), cor)); else s.push(`<g transform="scale(${q} 1)"><path d="M24 806Q42 822 64 804" stroke="${cor}" stroke-width="7" fill="none"/><path d="M43 776L30 800M43 776L58 798" stroke="${cor}" stroke-width="5"/></g>`); if (tipo === 'tenis' && frente) s.push(`<g transform="scale(${q} 1)"><path d="M34 768l16 5M33 776l19 5M32 784l22 4" stroke="#e7dfcd" stroke-width="1.8"/><path d="M25 806Q42 816 63 805" stroke="#d8cfbb" stroke-width="4" fill="none"/></g>`); }
  } else if (slot === 'maos') { for (const q of [1, -1]) s.push(tecido(curva(q > 0 ? c.l(MAO, 1) : espelhar(c.l(MAO, 1)), true, 0.15), cor)); }
  else if (slot === 'cabeca') { const casco = tipo === 'capacete_moto' ? 'M-52 60C-58 0 -30 -20 0 -20C30 -20 58 0 52 60C52 96 36 122 0 122C-36 122 -52 96 -52 60Z' : tipo === 'chapeu_palha' ? 'M-34 16C-32 -26 32 -26 34 16C62 18 92 26 92 32C60 42 -60 42 -92 32C-92 26 -62 18 -34 16Z' : tipo === 'gorro' ? 'M-45 40C-50 -2 -28 -20 0 -20C28 -20 50 -2 45 40C20 30 -20 30 -45 40Z' : 'M-44 32C-48 -6 -26 -16 0 -16C26 -16 48 -6 44 32C20 24 -20 24 -44 32Z';
    s.push(tecido(casco, cor)); if (tipo === 'bone') s.push(tecido(frente ? 'M-40 26C-30 40 30 40 40 26C44 38 30 48 0 48C-30 48 -44 38 -40 26Z' : 'M-16 24q16 8 32 0v6q-16 8 -32 0Z', escurecer(cor, 0.2))); if (tipo === 'capacete_moto' && frente) s.push('<path d="M-42 44C-20 36 20 36 42 44C44 62 38 76 0 78C-38 76 -44 62 -42 44Z" fill="#0f1514" stroke="#000"/><path d="M-30 50C-18 46 -4 45 4 45" stroke="#93a7a5" stroke-width="3" fill="none" opacity=".6"/>'); if (tipo === 'capacete_obra') s.push(tecido('M-52 32Q0 18 52 32Q54 40 0 38Q-54 40 -52 32Z', cor), dobra('M0 -16V22M-14 -14L-16 22M14 -14L16 22')); }
  else if (slot === 'rosto' && frente) s.push(tecido('M-37 70C-20 64 20 64 37 70C36 94 22 112 0 113C-22 112 -36 94 -37 70Z', cor), dobra('M-30 82Q0 76 30 82M-26 94Q0 88 26 94'), dobra('M-37 72L-43 60M37 72L43 60', 0.7));
  else if (slot === 'olhos' && frente) s.push('<g fill="rgba(190,215,210,.18)" stroke="#14110e" stroke-width="2.6"><rect x="-28" y="48" width="25" height="20" rx="7"/><rect x="3" y="48" width="25" height="20" rx="7"/><path d="M-3 56q3 -3 6 0M-28 54L-42 52M28 54L42 52" fill="none"/></g>');
  else if (slot === 'costas') s.push(frente ? `<g stroke="${escurecer(cor, 0.15)}" stroke-width="11" fill="none" stroke-linecap="round"><path d="M-52 142C-60 190 -62 230 -70 262M52 142C60 190 62 230 70 262"/></g>${dobra('M-52 142C-60 190 -62 230 -70 262M52 142C60 190 62 230 70 262', 0.6)}` : tecido('M-56 156C-50 142 50 142 56 156C66 210 66 280 58 322C40 334 -40 334 -58 322C-66 280 -66 210 -56 156Z', cor) + dobra('M-44 250H44V310H-44ZM-40 176Q0 190 40 176', 0.6));
  else if (slot === 'cintura') s.push(tecido('M-72 344C-30 356 30 356 72 344L73 362C30 374 -30 374 -73 362Z', cor), frente ? tecido('M-26 352h52v34q-26 10 -52 0Z', cor) : '');
  return `<g class="roupa" data-slot="${slot}">${s.join('')}</g>`;
}
const roupaDeBaixo = (c, frente) => { const q = [[69, 350], [77, 378], [80, 402], [60, 420], [22, 432]]; const d = [...c.l(q, 1), [0, 430], ...espelhar(c.l(q, 1)).reverse(), [0, 352]]; return tecido(curva(d), '#5d5c55') + (c.f ? tecido(curva([...c.l([[52, 176], [72, 204], [77, 232], [68, 244]], 1), [0, 250], ...espelhar(c.l([[52, 176], [72, 204], [77, 232], [68, 244]], 1)).reverse(), [0, frente ? 214 : 226]]), '#5d5c55') + dobra('M-52 178L-46 142M52 178L46 142', 0.9) : ''); };

// ---- ferida, curativo e sinal -----------------------------------------------------------------------------------
/** Número fixo 0..1 a partir de um texto: a mesma ferida fica sempre no mesmo lugar. */
export function numeroDe(texto, n = 0) { let h = 2166136261 ^ n; for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }
const MARCA_DENTE = Array.from({ length: 8 }, (_, i) => { const a = -2.7 + (i * 2.3) / 7; return `<ellipse cx="${f1(Math.cos(a) * 13)}" cy="${f1(Math.sin(a) * 8 - 2)}" rx="2.5" ry="1.7"/><ellipse cx="${f1(Math.cos(a) * 12)}" cy="${f1(-Math.sin(a) * 8 + 3)}" rx="2.2" ry="1.5"/>`; }).join('');
const carne = (d, viva) => `<path d="${d}" fill="${viva ? '#5e0b0b' : '#4a201a'}" stroke="${viva ? '#2b0303' : '#2e1510'}" stroke-width="1.6"/>`;
export function desenhoDaFerida(f, raio = 20) {
  const e = f.estado || 'aberto', g = 0.55 + Math.min(1, f.gravidade ?? 0.5) * 0.75, viva = e === 'aberto' || e === 'limpo' || e === 'infectado', cic = e === 'cicatriz', p = [], id = String(f.id);
  if (e === 'infectado') p.push('<ellipse rx="22" ry="17" fill="url(#pus)"/>', risco('M-16 -6C-26 -14 -30 -22 -40 -28M14 8C26 14 30 24 40 32M12 -10C20 -20 22 -28 32 -34', 0.55, 1.6).replace('#2a1710', '#8c1f1a')); else if (viva) p.push('<ellipse rx="20" ry="15" fill="url(#inflamado)"/>');
  if (cic) p.push('<path d="M-15 1C-6 -4 6 5 15 -1" fill="none" stroke="#e3b9a0" stroke-width="4" opacity=".75"/><path d="M-15 1C-6 -4 6 5 15 -1" fill="none" stroke="#7a4030" stroke-width="1.1" opacity=".8"/>');
  else switch (f.tipo) {
    case 'arranhao': p.push(`<g fill="none" stroke="${viva ? '#7d1010' : '#5a2a1e'}" stroke-linecap="round"><path d="M-16 -9C-4 -5 8 -7 17 -11" stroke-width="2.6"/><path d="M-18 0C-4 4 8 1 19 -2" stroke-width="3.2"/><path d="M-14 9C-2 12 8 10 16 7" stroke-width="2.2"/></g>`); break;
    case 'corte': p.push(carne('M-20 2C-8 -8 8 -8 20 -2C9 7 -7 9 -20 2Z', viva), viva ? '<path d="M-14 1C-5 -3 6 -3 14 -1" stroke="#c0352a" stroke-width="2.4" fill="none"/><path d="M-9 -2C-3 -5 4 -5 9 -3" stroke="#e8a08a" stroke-width="1" fill="none"/>' : ''); break;
    case 'perfuracao': p.push('<circle r="9" fill="#3b0808"/><circle r="4.6" fill="#120202"/><path d="M-8 -3Q0 -11 8 -3" stroke="#b5392c" stroke-width="1.8" fill="none"/>'); break;
    case 'mordida': p.push(`<ellipse rx="17" ry="12" fill="#6d1712" opacity=".75"/><path d="M-9 -3C-3 -7 6 -6 9 0C6 7 -5 8 -10 3Z" fill="#2f0505"/><path d="M-6 0C-1 -3 4 -2 6 1" stroke="#c9473a" stroke-width="2" fill="none"/><g fill="#1f0303" stroke="#94241c" stroke-width=".9">${MARCA_DENTE}</g>`); break;
    case 'queimadura': p.push('<path d="M-22 -3C-20 -17 -4 -18 6 -14C20 -14 25 -2 20 8C12 18 -4 16 -14 13C-22 12 -25 5 -22 -3Z" fill="#8c2f20" opacity=".9"/><path d="M-14 -4C-10 -12 4 -12 11 -6C16 2 6 10 -3 9C-12 8 -16 2 -14 -4Z" fill="#d06a4c" opacity=".85"/><path d="M-6 -3C-2 -7 5 -5 6 0C4 5 -5 5 -6 -3Z" fill="#efc7a4" opacity=".8"/><g fill="#f1d8b8" stroke="#7d2c1c" stroke-width=".8"><circle cx="-14" cy="5" r="3"/><circle cx="12" cy="-9" r="2.4"/><circle cx="15" cy="5" r="3.2"/></g>'); break;
    case 'contusao': p.push('<ellipse rx="24" ry="17" fill="url(#roxo)"/><ellipse cx="4" cy="-2" rx="11" ry="7" fill="#1e0f24" opacity=".55"/>'); break;
    case 'entorse': p.push('<ellipse rx="24" ry="18" fill="url(#roxo)" opacity=".75"/><g fill="none" stroke="#7d1010" stroke-width="2" opacity=".8"><path d="M-22 -10A26 26 0 0 1 -4 -24M22 10A26 26 0 0 1 4 24"/><path d="M-4 -24l-8 -1M-4 -24l-3 7M4 24l8 1M4 24l3 -7"/></g>'); break;
    case 'fratura': p.push('<ellipse rx="26" ry="21" fill="url(#roxo)"/>', carne('M-15 4C-11 -8 10 -10 16 -1C13 10 -8 13 -15 4Z', true), '<path d="M-7 5L-3 -17L-6 -23L1 -20L5 -25L6 -16L10 -13L5 4C2 8 -4 8 -7 5Z" fill="#e2d6b8" stroke="#3d0f08" stroke-width="1.5"/><path d="M0 -17L-1 2M4 -14L3 -2" stroke="#a89672" stroke-width="1.1"/><path d="M-8 5C-3 10 4 9 7 4" stroke="#7d0d0b" stroke-width="3" fill="none"/>'); break;
    case 'bolha': p.push('<g fill="#e2b79a" stroke="#8c4a36" stroke-width="1.1"><ellipse rx="8" ry="6"/><circle cx="-11" cy="5" r="3.6"/><circle cx="10" cy="-6" r="4"/></g><path d="M-4 -2q3 -3 6 -1" stroke="#fff" opacity=".7" fill="none"/>'); break;
    case 'corpo_estranho': p.push(carne('M-14 1C-6 -7 7 -6 14 0C6 7 -6 8 -14 1Z', true), '<path d="M-3 3L3 -20L9 -17L4 3Z" fill="#9db3ae" stroke="#20302e" stroke-width="1.1"/><path d="M3 -18L4 0" stroke="#e6f1ee" stroke-width="1"/>'); break;
    default: p.push(carne('M-14 1C-6 -6 7 -6 14 0C6 6 -6 7 -14 1Z', viva));
  }
  if (e === 'cicatrizando') p.push('<path d="M-17 0C-8 -8 8 -7 17 -1C8 8 -8 8 -17 0Z" fill="#3a1610" opacity=".85" stroke="#1c0a07"/><path d="M-10 -1C-3 -4 5 -3 11 -1M-7 3C-1 5 4 4 8 2" stroke="#6f3524" fill="none"/>');
  if (f.costurada) p.push('<g stroke="#111" stroke-width="1.3">' + [-12, -5, 2, 9].map((x) => `<path d="M${x} -7l3 13"/>`).join('') + '</g>');
  if (f.sangra > 0 && viva) { const q = Math.min(1, f.sangra) * 34 + 10; for (let i = 0; i < 3; i++) { const x = f1(-8 + i * 7 + numeroDe(id, i) * 5), y = f1(q * (0.5 + numeroDe(id, i + 7) * 0.6)); p.push(`<path class="escorre" d="M${x} 2C${x + 1} ${f1(y * 0.4)} ${x - 1} ${f1(y * 0.7)} ${x} ${y}" stroke="#7a0c0c" stroke-width="${f1(2.6 - i * 0.5)}" fill="none" stroke-linecap="round"/><circle class="escorre" cx="${x}" cy="${y}" r="2.6" fill="#7a0c0c"/>`); } }
  return `<g transform="rotate(${f1(numeroDe(id, 3) * 70 - 35)}) scale(${f1((g * raio) / 20)})">${p.join('')}</g>`;
}
/** A ferida fica atrás do corpo? A mesma ferida fica sempre do mesmo lado. */
export const nasCostas = (f) => f.costas ?? numeroDe(String(f.id), 9) > 0.72;
/** Faixa enrolada em volta da parte, com o sangue que já passou. */
function atadura(m, sujo, sangra) {
  const w = m.r * 1.5, h = Math.min(26, m.r * 1.15), cor = sujo > 0.6 ? '#a48f6c' : sujo > 0.3 ? '#c5b594' : '#ded3b8'; const p = []; for (let i = -2; i <= 1; i++) p.push(`<path d="M${f1(-w)} ${f1(i * h * 0.42)}L${f1(w)} ${f1(i * h * 0.42 + h * 0.18)}L${f1(w)} ${f1(i * h * 0.42 + h * 0.62)}L${f1(-w)} ${f1(i * h * 0.42 + h * 0.46)}Z" fill="${cor}" stroke="#4a3b28" stroke-width="1"/>`);
  if (sangra > 0 || sujo > 0.35) p.push(`<ellipse cx="2" cy="0" rx="${f1(m.r * (0.4 + Math.min(1, sangra + sujo * 0.5) * 0.5))}" ry="${f1(h * 0.55)}" fill="url(#encharca)"/>`); return p.join('');
}
const TALA = (m) => `<g><rect x="${f1(-m.r * 1.25)}" y="-54" width="8" height="108" rx="2" fill="#8a6a42" stroke="#2d1d10"/><rect x="${f1(m.r * 1.25 - 8)}" y="-54" width="8" height="108" rx="2" fill="#7c5d38" stroke="#2d1d10"/>${[-36, 0, 36].map((y) => `<path d="M${f1(-m.r * 1.5)} ${y - 5}H${f1(m.r * 1.5)}V${y + 5}H${f1(-m.r * 1.5)}Z" fill="#cdbf9f" stroke="#4a3b28"/>`).join('')}</g>`;

const DEFS = `<defs>
<filter id="tinta-treme" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" result="r"/><feDisplacementMap in="SourceGraphic" in2="r" scale="3.2"/></filter>
<linearGradient id="lado"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".34" stop-color="#000" stop-opacity="0"/><stop offset=".66" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
<linearGradient id="embaixo" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
<radialGradient id="roxo"><stop offset="0" stop-color="#2a1233" stop-opacity=".92"/><stop offset=".55" stop-color="#58264a" stop-opacity=".68"/><stop offset=".82" stop-color="#7d7431" stop-opacity=".42"/><stop offset="1" stop-color="#7d7431" stop-opacity="0"/></radialGradient>
<radialGradient id="inflamado"><stop offset=".3" stop-color="#a3261c" stop-opacity=".65"/><stop offset="1" stop-color="#a3261c" stop-opacity="0"/></radialGradient>
<radialGradient id="pus"><stop offset=".2" stop-color="#b9a83f" stop-opacity=".85"/><stop offset=".55" stop-color="#8d5a1c" stop-opacity=".6"/><stop offset="1" stop-color="#8c1f1a" stop-opacity="0"/></radialGradient>
<radialGradient id="encharca"><stop offset=".1" stop-color="#5c0808" stop-opacity=".95"/><stop offset=".7" stop-color="#7c1a12" stop-opacity=".75"/><stop offset="1" stop-color="#8d4a2e" stop-opacity="0"/></radialGradient>
<radialGradient id="dor-brilho"><stop offset="0" stop-color="#c22418" stop-opacity=".85"/><stop offset="1" stop-color="#c22418" stop-opacity="0"/></radialGradient>
<pattern id="hachura" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0V5" stroke="#1a0d08" stroke-width="1"/></pattern>
<pattern id="pontilhado" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(20)"><circle cx="1" cy="1" r=".95" fill="#17100c"/><circle cx="3" cy="3" r=".8" fill="#17100c"/></pattern>
<pattern id="pano" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0H3M0 0V3" stroke="#000" stroke-width=".5" opacity=".5"/></pattern>
<pattern id="molhado" width="16" height="20" patternUnits="userSpaceOnUse"><path d="M4 2q-3 6 0 8q3 -2 0 -8M12 11q-3 6 0 8q3 -2 0 -8" fill="#7fb7c4" opacity=".75"/></pattern>
</defs>`;
const ROTULO_MAX = 7;
/** Etiquetas com linha até a parte, sem uma cobrir a outra. itens: [{ parte, texto, tom }] */
function etiquetas(itens, frente) {
  const cols = { 1: [], '-1': [] }; for (const i of itens) { const m = meioDa(i.parte, frente); let s = m.x > 4 ? 1 : m.x < -4 ? -1 : cols[1].length <= cols[-1].length ? 1 : -1; if (cols[s].length >= ROTULO_MAX) s = -s; if (cols[s].length < ROTULO_MAX) cols[s].push({ ...i, m, y: m.y }); }
  let r = ''; for (const s of [1, -1]) { const l = cols[s].sort((a, b) => a.y - b.y); for (let i = 1; i < l.length; i++) l[i].y = Math.max(l[i].y, l[i - 1].y + 31); const sobra = l.length ? l.at(-1).y - 806 : 0; if (sobra > 0) for (const q of l) q.y -= sobra; for (let i = l.length - 2; i >= 0; i--) l[i].y = Math.min(l[i].y, l[i + 1].y - 31);
    for (const q of l) { const larg = Math.min(152, 18 + Math.min(15, q.texto.length) * 9), x = s > 0 ? 296 : -296; r += `<g class="rot-parte ${q.tom}" data-ir="${escapar(q.parte)}"><path d="M${f1(q.m.x + s * q.m.r * 0.6)} ${q.m.y}L${s * 172} ${f1(q.y)}H${x - s * larg}" class="fio"/><circle cx="${f1(q.m.x + s * q.m.r * 0.6)}" cy="${q.m.y}" r="3"/><rect x="${f1(s > 0 ? x - larg : x)}" y="${f1(q.y - 13)}" width="${f1(larg)}" height="26"/><text x="${f1(s > 0 ? x - larg / 2 : x + larg / 2)}" y="${f1(q.y + 5)}" text-anchor="middle">${escapar(q.texto.length > 15 ? q.texto.slice(0, 14) + '…' : q.texto)}</text></g>`; } }
  return r;
}

// Por onde o sangue desce: da ferida até a ponta do membro, e da ponta até o chão.
const DESCE = { cabeca: ['pescoco', 'torax'], pescoco: ['torax'], torax: ['abdome', 'coxa'], abdome: ['coxa', 'perna'], braco: ['mao'], mao: [], coxa: ['perna', 'pe'], perna: ['pe'], pe: [] };
/** Sangue vivo escorrendo de cada ferida aberta, dentro da silhueta, com pingo e poça embaixo de quem perde muito. */
function escorridos(partes, frente, contorno) {
  let fios = '', chao = '', total = 0; for (const [id, fs] of Object.entries(partes)) { const [base, lado] = id.split('_'); for (const f of fs) { const q = Math.min(1, f.sangra || 0); if (!(q > 0) || f.curativo) continue; total += q; const m = meioDa(id, frente), k = String(f.id); const l = lado || (numeroDe(k, 9) > 0.5 ? 'e' : 'd'); let x = m.x + (numeroDe(k, 3) - 0.5) * m.r * 0.6, y = m.y; const quantos = 2 + Math.round(q * 3);
      const passos = DESCE[base].slice(0, q > 0.5 ? 2 : 1).map((b) => meioDa(['torax', 'abdome', 'pescoco'].includes(b) ? b : `${b}_${l}`, frente)); let ultimo = m;
      for (let i = 0; i < quantos; i++) { let px = x + (numeroDe(k, i + 20) - 0.5) * m.r * 1.1, py = y + 4, d = `M${f1(px)} ${f1(py)}`; for (const [n, p] of passos.entries()) { const parte = i && n === passos.length - 1 ? 0.35 + numeroDe(k, i + 40) * 0.65 : 1; const nx = p.x + (numeroDe(k, i * 7 + n) - 0.5) * p.r * 1.3, ny = py + (p.y - py) * parte; d += `C${f1(px + (numeroDe(k, i + n + 50) - 0.5) * 14)} ${f1(py + (ny - py) * 0.4)} ${f1(nx + (numeroDe(k, i + n + 60) - 0.5) * 12)} ${f1(py + (ny - py) * 0.7)} ${f1(nx)} ${f1(ny)}`; px = nx; py = ny; } if (!passos.length) d += `l${f1((numeroDe(k, i) - 0.5) * 6)} ${f1(14 + q * 20)}`; fios += `<path d="${d}" stroke-width="${f1(1.4 + q * 3.4 * (1 - i / (quantos + 1)))}"/>`; }
      ultimo = passos.at(-1) || m; if (base === 'braco' || base === 'mao') for (let i = 0; i < 3 + q * 4; i++) { const gy = ultimo.y + 34 + (780 - ultimo.y) * numeroDe(k, i + 80); chao += `<ellipse cx="${f1(ultimo.x + (numeroDe(k, i + 90) - 0.5) * 16)}" cy="${f1(gy)}" rx="2.2" ry="${f1(3.5 + numeroDe(k, i + 70) * 4)}"/>`; } chao += `<ellipse cx="${f1((ultimo.x || 0) * 1.05)}" cy="${f1(812 + numeroDe(k, 4) * 8)}" rx="${f1(16 + q * 58)}" ry="${f1(4 + q * 9)}"/>`; } }
  if (!total) return { fios: '', chao: '' }; return { fios: `<clipPath id="silhueta">${contorno}</clipPath><g class="escorrido" clip-path="url(#silhueta)" fill="none" stroke="#5e0808" stroke-linecap="round" opacity=".88">${fios}</g>`, chao: `<g class="pocas" fill="#4d0606" opacity=".86">${chao}</g>` };
}

/** e: { sexo, massa, pele, cabelo, barba, roupas: { slot: { tipo, cor } }, vestida, frente, dor, cansaco, sangue, faltando, escolhida, partes: [{ id, nome, dor, molhada, ferimentos }], rotulos: [{ parte, texto, tom }] } */
export function desenharCorpo(e) {
  const c = new Corpo(e), m = moldes(c), frente = e.frente !== false; const palida = Math.max(0, 1 - (e.sangue ?? 1)); const pele = clarear(corSegura(e.pele, '#8d5a3a'), palida * 0.35, '#b9b3a4'); const doLado = (n) => (frente ? (n === 'x' ? 'e' : 'd') : n === 'x' ? 'd' : 'e'); const falta = new Set(e.faltando || []);
  const porParte = {}; for (const p of e.partes || []) { const d = parteDesenhada(p.id); const q = (porParte[d] ??= { ids: [], nome: p.nome, dor: 0, molhada: 0, ferimentos: [] }); q.ids.push(p.id); q.dor = Math.max(q.dor, p.dor || 0); q.molhada = Math.max(q.molhada, Number(p.molhada) || 0); q.ferimentos.push(...(p.ferimentos || [])); }
  const forma = (id) => { const [b, l] = id.split('_'); return l ? m[`${b}_${doLado('x') === l ? 'x' : 'y'}`] : m[b]; };
  const ordem = ['pescoco', 'mao_d', 'mao_e', 'pe_d', 'pe_e', 'perna_d', 'perna_e', 'coxa_d', 'coxa_e', 'braco_d', 'braco_e', 'abdome', 'torax', 'cabeca'].filter((id) => ![...falta].some((x) => { const [a, l] = x.split('_'); const [b, k] = id.split('_'); return l === k && ((a === 'braco' && (b === 'braco' || b === 'mao')) || (a === 'perna' && (b === 'perna' || b === 'pe'))); }));
  const cabA = frente && cabeloAtras(e.cabelo?.tipo) ? cabelo(e, true) : ''; const cab = cabA ? '' : cabelo(e, frente); const contorno = ordem.map((id) => `<path d="${forma(id)}"/>`).join('');
  const partes = `<g fill="#24130c" stroke="#24130c" stroke-width="4.4" stroke-linejoin="round">${contorno}</g>` + ordem.map((id) => { const d = forma(id), q = porParte[id]; return `<path class="pele" d="${d}" fill="${pele}" stroke="${pele}" stroke-width=".8"/><path d="${d}" fill="url(#lado)"/><path d="${d}" fill="url(#hachura)" opacity=".12"/>${q?.molhada > 0.2 ? `<path d="${d}" fill="url(#molhado)" opacity="${f1(Math.min(0.8, q.molhada))}"/>` : ''}`; }).join('') + JUNTAS(c);
  const orelhas = `<path d="M-40 54C-50 50 -50 74 -39 76M40 54C50 50 50 74 39 76" fill="${pele}" stroke="#24130c" stroke-width="1.6"/>`;
  const slots = ['pes', 'pernas', 'tronco', 'maos', 'casaco', 'cintura', 'costas', 'rosto', 'olhos', 'cabeca']; const r = e.roupas || {}; const roupas = e.vestida === false ? '' : slots.filter((s) => r[s]?.tipo).map((s) => peca(c, r[s].tipo, r[s].cor, frente, s)).join('');
  const corre = escorridos(Object.fromEntries(Object.entries(porParte).map(([id, q]) => [id, [...q.ferimentos]])), frente, contorno); let feridas = ''; for (const [id, q] of Object.entries(porParte)) { const mm = meioDa(id, frente); q.ferimentos = q.ferimentos.filter((f) => f.curativo || f.imobilizada || nasCostas(f) !== frente); const abertas = q.ferimentos.filter((f) => !f.curativo); const n = q.ferimentos.length; q.ferimentos.slice(0, 6).forEach((f, i) => { const chave = String(f.id), a = numeroDe(chave, 1) * 6.28, dist = n > 1 || mm.r > 24 ? mm.r * (0.25 + numeroDe(chave, 2) * 0.55) : 0; const x = f1(mm.x + Math.cos(a) * dist), y = f1(mm.y + Math.sin(a) * dist * 1.25 + (n > 1 ? (i - (n - 1) / 2) * 15 : 0)); const coberta = e.vestida !== false && cobre(r, id);
      if (f.imobilizada || (f.tipo === 'fratura' && f.curativo)) feridas += `<g class="ferida" transform="translate(${mm.x} ${mm.y})">${TALA(mm)}</g>`; else if (f.curativo) feridas += `<g class="ferida" transform="translate(${mm.x} ${y}) rotate(${f1(numeroDe(chave, 5) * 16 - 8)})">${atadura(mm, typeof f.curativo === 'object' ? f.curativo.sujo ?? 0.2 : f.curativoSujo ?? 0.2, f.sangra || 0)}</g>`;
      else if (coberta) feridas += f.sangra > 0 || f.estado === 'aberto' || f.estado === 'infectado' ? `<g class="ferida" transform="translate(${x} ${y}) rotate(${f1(a * 57)})">${sujeiraDe(chave, mm.r * (0.7 + (f.gravidade || 0.3)), '#5a0a0a')}</g>` : ''; else feridas += `<g class="ferida" transform="translate(${x} ${y})">${desenhoDaFerida(f, mm.r)}</g>`; }); if (q.dor > 0.25 && !abertas.length) feridas += `<circle class="dor" cx="${mm.x}" cy="${mm.y}" r="${f1(mm.r * (1 + q.dor))}" fill="url(#dor-brilho)" opacity="${f1(Math.min(0.8, q.dor))}"/>`; }
  const tocos = [...falta].filter((x) => /_/.test(x)).map((x) => { const [a, l] = x.split('_'); const s = (l === 'e') === frente ? 1 : -1; const [px, py] = a === 'braco' ? [90, 176] : [46, 566]; return `<g transform="translate(${s * px} ${py})"><ellipse rx="20" ry="13" fill="#d8ccb0" stroke="#4a3b28"/><ellipse rx="12" ry="7" fill="url(#encharca)"/></g>`; }).join('');
  const alvos = ordem.map((id) => { const q = porParte[id]; return `<path class="alvo${e.escolhida === id ? ' escolhida' : ''}${q?.ferimentos.length ? ' ferido' : ''}" d="${forma(id)}" data-parte="${id}" tabindex="0" role="button" aria-pressed="${e.escolhida === id}" aria-label="${escapar(e.nomes?.[id] || q?.nome || id)}"/>`; }).join('');
  const sujeira = (e.sujo || 0) > 0.25 ? `<g opacity="${f1(Math.min(0.75, e.sujo))}">${sujeiraDe('a', 40, '#3a2a18', -30, 240)}${sujeiraDe('b', 34, '#3a2a18', 42, 500)}${sujeiraDe('c', 26, '#3a2a18', -44, 640)}</g>` : ''; const sangueRoupa = (e.ensanguentado || 0) > 0.15 ? `<g opacity="${f1(Math.min(0.95, 0.4 + e.ensanguentado * 0.6))}">${sujeiraDe('s1', 20 + e.ensanguentado * 34, '#5a0a0a', 24, 220)}${sujeiraDe('s2', 12 + e.ensanguentado * 26, '#5a0a0a', -34, 300)}${sujeiraDe('s3', 8 + e.ensanguentado * 18, '#5a0a0a', 48, 470)}</g>` : '';
  return `<svg class="figura" viewBox="-300 -34 600 868" role="group" aria-label="${escapar(e.titulo || '')}">${DEFS}<ellipse cx="0" cy="812" rx="118" ry="13" fill="#000" opacity=".33"/>${corre.chao}<g filter="url(#tinta-treme)">${cabA}${partes}${orelhas}${anatomia(c, frente)}${frente ? rosto(e, c) : ''}${roupaDeBaixo(c, frente)}${cab}${roupas}${sujeira}${sangueRoupa}${corre.fios}${tocos}${feridas}</g>${alvos}${etiquetas(e.rotulos || [], frente)}</svg>`;
}
/** A roupa que a pessoa veste tapa esta parte? */
export function cobre(r, parte) {
  const b = parte.split('_')[0]; const c = r.casaco?.tipo, t = r.tronco?.tipo; const manga = Math.max(c ? MANGA[c] ?? 0 : 0, t ? MANGA[t] ?? 0 : 0);
  if (b === 'torax' || b === 'abdome') return !!(c || t); if (b === 'braco') return manga > 0.6; if (b === 'mao') return !!r.maos; if (b === 'coxa') return !!r.pernas || (BARRA[t] || 0) > 500; if (b === 'perna') return (PERNAS[r.pernas?.tipo] ?? 0) > 0.6; if (b === 'pe') return !!r.pes && r.pes.tipo !== 'chinelo'; if (b === 'cabeca') return r.cabeca?.tipo === 'capacete_moto'; return false;
}
