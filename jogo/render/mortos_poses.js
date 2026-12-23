// Como um corpo fica depois que cai: as poses de quem morreu e a conta que faz o corpo assentar onde está. Sem three.js: roda no Node e no jogo.
// Uma pose é um punhado de ângulos em graus (nomes em gente_cinematica.js). Ninguém fica exatamente nela: acomodar() deixa cada junta cair até achar
// chão, degrau, parede, móvel ou o próprio corpo, então mão e pé encostam sem furar e dois corpos na mesma pose não saem iguais.
import { O } from './gente_ossos.js';
import { ASSENTADAS } from './mortos_assentadas.js';
import { I, N_POSE, METROS, calcularEsqueleto, novoEsqueleto } from './gente_cinematica.js';
const G = Math.PI / 180, lim = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---- as poses ------------------------------------------------------------------------------------------------------------
// onde: chao, parede (costas nela, olhando para +z), porta, escada (cabeça para baixo do lance), mesa e balcao (o tampo na frente), janela, banco (carro), maca, rede, agua, arrasto.
// por: causas em que ela aparece mais. rx 90 = de bruços, -90 = de costas, rz ±90 = de lado. duro: quanto resiste ao peso (1 comum, 4 enrijecido).
export const POSES = {
  costas_joelho: { onde: ['chao'], por: ['tiro', 'golpe', 'doenca'], v: { y: -0.83, rx: -90, ry: 4, pt_y: 9, pc_y: 14, cb_y: 34, cb_z: 8, pc: 6, md: 20, ef: 22, ea: 74, et: -62, ec: 46, en: -18, em: 22, ed: 46, df: 34, da: 16, dt: 52, dc: 84, dn: 34, dm: 20, dd: 40, pef: 34, pea: 34, pet: -44, pej: 66, pep: 28, pdf: 3, pda: 9, pdt: -42, pdj: 6, pdp: 34 } },
  costas_aberto: { onde: ['chao'], por: ['tiro', 'explosao', 'corte'], v: { y: -0.83, rx: -90, ry: -6, ab_z: 6, pt_z: 5, pc_y: -20, cb_y: -42, cb_z: -10, md: 24, ef: 20, ea: 112, et: -86, ec: 38, en: -20, em: 30, ed: 52, df: 8, da: 44, dt: -58, dc: 20, dn: -30, dm: 24, dd: 44, pef: 4, pea: 20, pet: -50, pej: 10, pep: 32, pdf: 10, pda: 26, pdt: -58, pdj: 34, pdp: 36 } },
  costas_torcido: { onde: ['chao'], por: ['golpe', 'atropelado', 'mordida'], v: { y: -0.82, rx: -86, ry: 34, ab_y: -20, pt_y: -24, pc_y: 16, cb_y: 26, cb_z: 14, md: 22, ef: 28, ea: 62, et: -54, ec: 72, en: 12, em: 34, ed: 52, df: 16, da: 88, dt: -76, dc: 16, dn: -24, dm: 18, dd: 36, pef: 46, pea: -6, pet: 12, pej: 74, pep: 30, pdf: 26, pda: 10, pdt: -22, pdj: 58, pdp: 32 } },
  brucos_braco: { onde: ['chao'], por: ['tiro', 'golpe', 'corte', 'doenca'], v: { y: -0.83, rx: 90, ry: -8, pt: -6, pc: -8, pc_y: 30, cb_y: 48, cb_z: -10, md: 16, ef: 48, ea: 8, et: 66, ec: 96, en: 20, em: 16, ed: 50, df: 128, da: 46, dt: 26, dc: 82, dn: 40, dm: 6, dd: 34, pef: 4, pea: 7, pet: 26, pej: 8, pep: 52, pdf: 40, pda: 46, pdt: -46, pdj: 74, pdp: 40 } },
  brucos_aberto: { onde: ['chao'], por: ['tiro', 'mordida', 'explosao', 'fome'], v: { y: -0.83, rx: 90, ry: 10, pt: -5, pt_z: -6, pc: -10, pc_y: -34, cb_y: -46, cb_z: 8, md: 20, ef: 150, ea: 34, et: 12, ec: 34, en: 40, em: 8, ed: 40, df: 104, da: 66, dt: 34, dc: 74, dn: 34, dm: 10, dd: 48, pef: 26, pea: 34, pet: -34, pej: 52, pep: 44, pdf: -2, pda: 12, pdt: 20, pdj: 10, pdp: 54 } },
  brucos_joelhos: { onde: ['chao'], por: ['tiro', 'golpe', 'corte'], v: { y: -0.66, rx: 62, ry: 8, ab: 22, pt: 20, pc: 16, pc_y: 20, cb_y: 40, cb: 6, md: 18, ef: 34, ea: 26, et: 24, ec: 46, en: 30, em: 24, ed: 48, df: 118, da: 30, dt: 30, dc: 96, dn: 40, dm: 10, dd: 44, pef: 104, pea: 12, pet: -8, pej: 118, pep: 46, pdf: 78, pda: 22, pdt: -14, pdj: 104, pdp: 48 } },
  lado_encolhido: { onde: ['chao'], por: ['fome', 'doenca', 'corte', 'mordida'], v: { y: -0.8, rx: 8, ry: 12, rz: 84, ab: 24, pt: 26, pc: 22, cb: 18, cb_z: 14, md: 14, ef: 62, ea: 4, et: 48, ec: 112, en: 30, em: 26, ed: 58, df: 54, da: -2, dt: 40, dc: 104, dn: 34, dm: 30, dd: 56, pef: 82, pea: 4, pet: 4, pej: 104, pep: 26, pdf: 66, pda: 0, pdt: 0, pdj: 92, pdp: 30 } },
  lado_solto: { onde: ['chao'], por: ['golpe', 'tiro', 'doenca', 'gente'], v: { y: -0.8, rx: 26, ry: -14, rz: 80, ab: 8, ab_y: 8, pt: 10, pt_y: 14, pc: 6, cb_z: 20, cb_y: 18, md: 20, ef: 78, ea: 10, et: 30, ec: 38, en: 36, em: 30, ed: 46, df: 96, da: 6, dt: 10, dc: 30, dn: 10, dm: 22, dd: 46, pef: 46, pea: -4, pet: 8, pej: 58, pep: 34, pdf: 14, pda: 2, pdt: -4, pdj: 26, pdp: 40 } },
  atropelado: { onde: ['chao'], por: ['atropelado', 'carro', 'queda'], v: { y: -0.82, rx: 82, ry: 26, ab_y: 26, ab_z: 14, pt_y: 24, pc_y: -26, cb_y: -52, cb_z: 20, md: 28, ef: -34, ea: 34, et: 78, ec: 74, en: 24, em: 30, ed: 44, df: 158, da: 18, dt: -14, dc: 12, dn: 20, dm: 30, dd: 34, pef: 58, pea: 28, pet: 62, pej: 34, pep: 40, pdf: -8, pda: 34, pdt: -66, pdj: 86, pdp: 50 } },
  queda_alta: { onde: ['chao'], por: ['queda', 'explosao', 'atropelado'], v: { y: -0.82, rx: -84, ry: -28, ab_y: 22, ab_z: -12, pt_y: 14, pc_z: 20, cb_y: 40, cb_z: 24, md: 26, ef: 172, ea: 20, et: -20, ec: 22, en: -30, em: 20, ed: 40, df: -20, da: 30, dt: 66, dc: 62, dn: 20, dm: 30, dd: 46, pef: 62, pea: 48, pet: -58, pej: 96, pep: 20, pdf: 20, pda: 4, pdt: 40, pdj: 20, pdp: 44 } },
  fogo: { onde: ['chao'], por: ['fogo'], duro: 6, v: { y: -0.82, rx: -84, ry: 6, ab: 8, pt: 14, pc: 10, cb: 8, cb_y: 12, md: 30, ef: 62, ea: 34, et: 8, ec: 116, en: 20, em: 52, ed: 96, df: 78, da: 28, dt: 14, dc: 104, dn: 14, dm: 56, dd: 98, pef: 44, pea: 26, pet: -24, pej: 72, pep: 34, pdf: 34, pda: 20, pdt: -20, pdj: 62, pdp: 36 } },
  arrastado: { onde: ['arrasto'], por: ['mordida', 'arrastado'], v: { y: -0.83, rx: -90, ry: 3, pc: -12, pc_y: 10, cb_y: 30, cb: -8, md: 24, ef: 166, ea: 16, et: -8, ec: 16, en: -10, em: 18, ed: 42, df: 158, da: 24, dt: -14, dc: 26, dn: -14, dm: 22, dd: 38, pef: 0, pea: 6, pet: -36, pej: 4, pep: 40, pdf: 2, pda: 10, pdt: -48, pdj: 8, pdp: 40 } },
  mala: { onde: ['mala'], por: ['fome', 'doenca', 'tiro'], v: { y: -0.8, rx: 30, ry: 10, rz: 80, ab: 16, pt: 22, pt_y: 10, pc: 20, cb: 12, cb_z: 12, md: 12, ef: 74, ea: 16, et: 26, ec: 66, en: 40, em: 24, ed: 56, df: 82, da: 14, dt: 20, dc: 78, dn: 24, dm: 30, dd: 58, pef: 56, pea: 4, pet: 6, pej: 72, pep: 30, pdf: 30, pda: 2, pdt: 0, pdj: 44, pdp: 34 } },
  rosto_agua: { onde: ['agua'], por: ['afogado', 'doenca', 'mordida'], v: { y: -0.83, rx: 90, ry: 0, pc: 8, cb: 12, cb_y: 14, md: 20, ef: 118, ea: 58, et: 20, ec: 58, en: 40, em: 6, ed: 34, df: 88, da: 74, dt: 24, dc: 66, dn: 36, dm: 8, dd: 32, pef: 6, pea: 16, pet: 22, pej: 10, pep: 54, pdf: 10, pda: 22, pdt: 10, pdj: 22, pdp: 50 } },
  sentado_parede: { onde: ['parede'], por: ['tiro', 'corte', 'mordida', 'fome', 'doenca'], v: { y: -0.85, z: -0.02, rx: -22, ab: 14, pt: 16, pt_z: 7, pc: 30, pc_z: 8, cb: 26, cb_z: 12, cb_y: 14, md: 16, ef: 14, ea: 20, et: 20, ec: 34, en: -30, em: 20, ed: 46, df: 40, da: 12, dt: 40, dc: 70, dn: 6, dm: 24, dd: 44, pef: 68, pea: 14, pet: -34, pej: 8, pep: 30, pdf: 82, pda: 26, pdt: -30, pdj: 58, pdp: 20 } },
  sentado_tombado: { onde: ['parede'], por: ['golpe', 'tiro', 'doenca', 'gente'], v: { y: -0.84, z: 0, rx: -26, rz: 26, ab: 12, ab_z: 16, pt: 10, pt_z: 20, pc: 14, pc_z: 18, cb: 14, cb_z: 26, md: 18, ef: 20, ea: 14, et: 22, ec: 52, en: 10, em: 26, ed: 44, df: 30, da: 34, dt: 16, dc: 36, dn: 14, dm: 22, dd: 40, pef: 58, pea: 10, pet: -30, pej: 34, pep: 32, pdf: 52, pda: 22, pdt: -34, pdj: 16, pdp: 34 } },
  porta: { onde: ['porta'], por: ['mordida', 'fome', 'corte'], v: { y: -0.7, z: 0, rx: 14, rz: -10, ab: 10, pt: 16, pt_z: -12, pc: 20, pc_z: -14, cb: 16, cb_z: -16, md: 18, ef: 150, ea: 14, et: 6, ec: 40, en: 40, em: 20, ed: 62, df: 34, da: 12, dt: 26, dc: 54, dn: 24, dm: 24, dd: 44, pef: 84, pea: 10, pet: 10, pej: 132, pep: 48, pdf: 56, pda: 20, pdt: 0, pdj: 118, pdp: 50 }, duro: 2.2 },
  escada: { onde: ['escada'], por: ['queda', 'golpe', 'tiro'], v: { y: -0.8, rx: -108, ry: 14, ab_z: 10, pt_z: 8, pc_y: 18, cb_y: 36, cb: -14, pc: -12, md: 26, ef: 154, ea: 34, et: -30, ec: 34, en: -20, em: 24, ed: 44, df: 60, da: 60, dt: -20, dc: 60, dn: 10, dm: 26, dd: 46, pef: 28, pea: 20, pet: -30, pej: 48, pep: 30, pdf: -4, pda: 10, pdt: -40, pdj: 16, pdp: 38 } },
  mesa: { onde: ['mesa'], por: ['tiro', 'doenca', 'fome', 'gente'], v: { y: -0.47, rx: 20, ab: 28, pt: 32, pc: 12, pc_y: 20, cb_y: 44, cb: 10, md: 14, ef: 108, ea: 34, et: 40, ec: 78, en: 44, em: 6, ed: 36, df: 16, da: 10, dt: 4, dc: 14, dn: 20, dm: 14, dd: 44, pef: 106, pea: 8, pet: -6, pej: 84, pep: 0, pdf: 100, pda: 12, pdt: -10, pdj: 70, pdp: 6 } },
  balcao: { onde: ['balcao'], por: ['tiro', 'golpe', 'corte'], v: { y: -0.06, z: 0.06, rx: 58, ab: 18, pt: 14, pc: 10, pc_y: -20, cb_y: -46, md: 20, ef: 128, ea: 24, et: 14, ec: 30, en: 40, em: 26, ed: 42, df: 84, da: 30, dt: 34, dc: 64, dn: 36, dm: 8, dd: 40, pef: 62, pea: 8, pet: 0, pej: 28, pep: 10, pdf: 70, pda: 14, pdt: 8, pdj: 58, pdp: 24 } },
  janela: { onde: ['janela'], por: ['tiro', 'mordida', 'corte'], v: { y: 0.02, z: -0.02, rx: 84, ab: 26, pt: 24, pc: 18, cb: 16, cb_y: 14, md: 22, ef: 150, ea: 14, et: 4, ec: 12, en: 30, em: 14, ed: 34, df: 164, da: 10, dt: -4, dc: 18, dn: 24, dm: 16, dd: 38, pef: 78, pea: 6, pet: 4, pej: 20, pep: 22, pdf: 84, pda: 14, pdt: 8, pdj: 44, pdp: 28 } },
  volante: { onde: ['banco'], por: ['tiro', 'carro', 'golpe', 'doenca'], v: { y: -0.5, rx: 6, ab: 24, pt: 26, pc: 18, pc_y: -14, cb_y: -34, cb: 8, md: 16, ef: 74, ea: 18, et: 20, ec: 40, en: 40, em: 16, ed: 50, df: 26, da: 12, dt: 14, dc: 34, dn: 14, dm: 20, dd: 44, pef: 88, pea: 12, pet: -10, pej: 56, pep: 6, pdf: 84, pda: 10, pdt: -8, pdj: 44, pdp: 10 } },
  maca: { onde: ['maca'], por: ['doenca', 'corte'], v: { y: -0.83, rx: -90, pc: 4, cb_y: 26, cb_z: 6, md: 18, ef: 2, ea: 14, et: 4, ec: 12, en: 10, em: 8, ed: 34, df: -6, da: 40, dt: 0, dc: 20, dn: 14, dm: 20, dd: 38, pef: 0, pea: 6, pet: -40, pej: 4, pep: 36, pdf: 2, pda: 8, pdt: -46, pdj: 6, pdp: 36 } },
  rede: { onde: ['rede'], por: ['doenca', 'fome'], v: { y: -0.86, rx: -92, ab: 18, pt: 18, pc: 22, cb: 12, cb_y: 24, md: 20, ef: 20, ea: 8, et: 34, ec: 62, en: 24, em: 18, ed: 40, df: 4, da: 34, dt: -20, dc: 26, dn: 4, dm: 24, dd: 42, pef: 22, pea: 4, pet: -30, pej: 12, pep: 30, pdf: 20, pda: 8, pdt: -36, pdj: 18, pdp: 34 } },
};
export const NOMES_POSES = Object.keys(POSES);
/** Poses que a sorte pode dar para quem morreu solto no chão. */
const SOLTAS = NOMES_POSES.filter((n) => POSES[n].onde[0] === 'chao' && n !== 'fogo');

const ALVOS = new Map();
/** A pose escrita, em radianos, com o corpo todo um pouco diferente por variante; espelha troca esquerda e direita. */
export function alvoDe(nome, variante = 0, espelha = false) {
  const ch = `${nome}|${variante}|${espelha ? 1 : 0}`; let p = ALVOS.get(ch); if (p) return p; const d = POSES[nome] || POSES.costas_joelho; p = new Float32Array(N_POSE); for (const [n, v] of Object.entries(d.v)) p[I[n]] = METROS.has(I[n]) ? v : v * G;
  if (variante) for (let i = 0; i < N_POSE; i++) { const s = SOLTO[i]; if (!s || i < 6) continue; const r = Math.sin((i + 1) * 91.7 + variante * 47.3) * 43758.5; p[i] += ((r - Math.floor(r)) * 2 - 1) * s * 0.42; }
  if (espelha) p = espelhar(p); ALVOS.set(ch, p); return p;
}
const NOMES = Object.keys(I), PAR = NOMES.map((n) => I[/^e[a-z]$/.test(n) && n !== 'eo' ? `d${n[1]}` : /^d[a-z]$/.test(n) && n !== 'do' ? `e${n[1]}` : n === 'eo' ? 'do' : n === 'do' ? 'eo' : /^pe[a-z]$/.test(n) ? `pd${n[2]}` : /^pd[a-z]$/.test(n) ? `pe${n[2]}` : n]);
const VIRA = new Set(['x', 'ry', 'rz', 'ab_y', 'ab_z', 'pt_y', 'pt_z', 'pc_y', 'pc_z', 'cb_y', 'cb_z'].map((n) => I[n]));
export function espelhar(p) { const q = new Float32Array(N_POSE); for (let i = 0; i < N_POSE; i++) q[PAR[i]] = p[i] * (VIRA.has(i) ? -1 : 1); return q; }

// ---- quanto cada junta cede, e até onde vai ------------------------------------------------------------------------------------
const SOLTO = new Float64Array(N_POSE), MIN = new Float64Array(N_POSE).fill(-9), MAX = new Float64Array(N_POSE).fill(9);
const junta = (n, s, a, b) => { SOLTO[I[n]] = METROS.has(I[n]) ? s : s * G; if (a !== undefined) { MIN[I[n]] = METROS.has(I[n]) ? a : a * G; MAX[I[n]] = METROS.has(I[n]) ? b : b * G; } };
junta('y', 9); junta('x', 0.2); junta('z', 0.2); junta('rx', 26); junta('rz', 22); junta('ry', 14); junta('ab', 14, -26, 62); junta('ab_y', 10, -34, 34); junta('ab_z', 11, -34, 34); junta('pt', 14, -30, 58); junta('pt_y', 10, -38, 38); junta('pt_z', 11, -32, 32); junta('pc', 20, -44, 48); junta('pc_y', 16, -44, 44); junta('pc_z', 18, -36, 36); junta('cb', 20, -40, 40); junta('cb_y', 18, -58, 58); junta('cb_z', 20, -34, 34);
for (const b of ['e', 'd']) { junta(`${b}f`, 30, -58, 184); junta(`${b}a`, 30, -26, 176); junta(`${b}t`, 34, -96, 96); junta(`${b}c`, 24, 0, 146); junta(`${b}n`, 36, -84, 84); junta(`${b}m`, 26, -66, 74); junta(`${b}z`, 16, -22, 26); junta(`${b}d`, 14, 8, 100); }
for (const b of ['pe', 'pd']) { junta(`${b}f`, 26, -22, 132); junta(`${b}a`, 20, -24, 62); junta(`${b}t`, 26, -72, 56); junta(`${b}j`, 24, 0, 148); junta(`${b}p`, 26, -14, 62); }
const LIVRES = []; for (let i = 0; i < N_POSE; i++) if (SOLTO[i]) LIVRES.push(i);
// pega primeiro o que carrega peso: bacia, tronco, perna, braço; os giros miúdos por último
const PESO_ORDEM = (n) => (n === 'y' ? 0 : /^r[xz]$/.test(n) ? 1 : /^(ab|pt)/.test(n) ? 2 : /^p[ed]/.test(n) ? 3 : /^(pc|cb)/.test(n) ? 4 : 5); LIVRES.sort((a, b) => PESO_ORDEM(NOMES[a]) - PESO_ORDEM(NOMES[b]));

const TRONCO = LIVRES.filter((i) => PESO_ORDEM(NOMES[i]) < 3 || PESO_ORDEM(NOMES[i]) === 4), MEMBROS = LIVRES.filter((i) => !TRONCO.includes(i));

// ---- o corpo em bolas: onde ele encosta --------------------------------------------------------------------------------------------
// osso, x, y, z a partir da junta, raio, peso (fração), grupo: 0 tronco, 1 cabeça, 2 e 3 braços, 4 e 5 pernas; livre: pode bater nas outras partes
const B = []; const bola = (o, x, y, z, r, m, g, livre = 0) => B.push({ o, x, y, z, r, m, g, livre, gordo: g === 0 ? 1 : 0 });
for (const s of [1, -1]) { bola(O.quadril, 0.075 * s, -0.03, -0.044, 0.074, 0.05, 0); bola(O.quadril, 0.07 * s, -0.01, 0.016, 0.073, 0.03, 0); bola(O.quadril, 0.1 * s, -0.02, -0.008, 0.066, 0.01, 0); bola(O.abdome, 0.07 * s, 0.05, 0.004, 0.08, 0.035, 0); bola(O.peito, 0.085 * s, 0.125, 0.02, 0.084, 0.045, 0); bola(O.peito, 0.088 * s, 0.13, -0.034, 0.076, 0.045, 0); bola(O.peito, 0.075 * s, 0.03, 0.0, 0.084, 0.03, 0); }
bola(O.peito, 0, 0.22, -0.02, 0.07, 0.02, 0); bola(O.pescoco, 0, 0.03, 0, 0.055, 0.01, 1); bola(O.cabeca, 0, 0.085, -0.02, 0.083, 0.03, 1); bola(O.cabeca, 0, 0.1, 0.02, 0.078, 0.02, 1); bola(O.cabeca, 0, 0.035, 0.052, 0.05, 0.01, 1); bola(O.cabeca, 0, 0.055, 0.092, 0.018, 0.002, 1); for (const s of [1, -1]) bola(O.cabeca, 0.022 * s, 0.09, 0.0, 0.06, 0.002, 1);
for (const [s, br, an, ma, de, g] of [[1, O.braco_e, O.antebraco_e, O.mao_e, O.dedos_e, 2], [-1, O.braco_d, O.antebraco_d, O.mao_d, O.dedos_d, 3]]) { bola(br, 0, 0, 0, 0.054, 0.012, g); bola(br, 0, -0.15, 0, 0.046, 0.016, g, 1); bola(an, 0, 0, 0, 0.041, 0.008, g, 1); bola(an, 0, -0.08, 0, 0.04, 0.009, g, 1); bola(an, 0, -0.17, 0, 0.032, 0.007, g, 1); bola(ma, 0, 0, 0, 0.026, 0.003, g, 1); bola(ma, 0, -0.045, 0.026, 0.017, 0.002, g, 1); bola(ma, 0, -0.05, -0.026, 0.016, 0.002, g, 1); bola(de, 0, -0.045, 0.02, 0.012, 0.0016, g, 1); bola(de, 0, -0.045, -0.02, 0.012, 0.0016, g, 1); }
for (const [s, co, ca, pe, g] of [[1, O.coxa_e, O.canela_e, O.pe_e, 4], [-1, O.coxa_d, O.canela_d, O.pe_d, 5]]) { bola(co, 0, -0.1, 0, 0.083, 0.05, g); bola(co, 0, -0.26, 0, 0.068, 0.04, g, 1); bola(ca, 0, 0, 0.008, 0.056, 0.02, g, 1); bola(ca, 0, -0.13, -0.014, 0.055, 0.02, g, 1); bola(ca, 0, -0.29, -0.004, 0.04, 0.012, g, 1); bola(pe, 0, 0, 0, 0.037, 0.004, g, 1); bola(pe, 0, -0.05, -0.046, 0.034, 0.005, g, 1); bola(pe, 0.022 * s, -0.062, 0.09, 0.025, 0.003, g, 1); bola(pe, -0.022 * s, -0.062, 0.1, 0.025, 0.003, g, 1); bola(pe, 0, -0.064, 0.155, 0.021, 0.003, g, 1); }
const N = B.length, PARES = []; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const a = B[i], b = B[j]; if (a.g === b.g || !(a.livre || b.livre)) continue; if ((a.g < 2 && b.livre) || (b.g < 2 && a.livre) || (a.livre && b.livre)) PARES.push(i, j); }
export const BOLAS = B;
const X = new Float64Array(N), Y = new Float64Array(N), Z = new Float64Array(N), R = new Float64Array(N); const E = novoEsqueleto(); const PARADO = [0, 0, 0, 0];
/** Põe as bolas no lugar da pose. c: { x, y, z, ang, esc, ombro, quadril } */
function bolas(p, c) { calcularEsqueleto(E, p, c); const e = c.esc; for (let i = 0; i < N; i++) { const b = B[i], m = E.R[b.o], q = b.o * 3; X[i] = E.P[q] + (m[0] * b.x + m[1] * b.y + m[2] * b.z) * e; Y[i] = E.P[q + 1] + (m[3] * b.x + m[4] * b.y + m[5] * b.z) * e; Z[i] = E.P[q + 2] + (m[6] * b.x + m[7] * b.y + m[8] * b.z) * e; } }
const K = 340, KP = 220;
/** Quanto o corpo quer sair desta pose: peso no alto, parte enfiada no chão, na parede ou em outra parte, junta forçada. */
function esforco(p, alvo, c, w) {
  bolas(p, c); let e = 0; const { alt, paredes, caixas, outros } = w; for (let i = 0; i < N; i++) { if (w.so && B[i].g > 1) continue;
    const x = X[i], y = Y[i], z = Z[i], r = R[i]; e += B[i].m * (y - c.y); const f = (alt ? alt(x, z) : c.y) + r - y; if (f > 0) e += K * f * f;
    if (paredes) for (const q of paredes) { const d = q[2] + r - (x * q[0] + z * q[1]); if (d > 0) e += K * d * d; }
    if (caixas) for (const q of caixas) { const dx = Math.max(q.x0 - x, x - q.x1), dy = Math.max(q.y0 - y, y - q.y1), dz = Math.max(q.z0 - z, z - q.z1); const fora = Math.sqrt(Math.max(dx, 0) ** 2 + Math.max(dy, 0) ** 2 + Math.max(dz, 0) ** 2) + Math.min(0, Math.max(dx, dy, dz)); const d = r - fora; if (d > 0) e += K * d * d; }
    if (outros) for (const q of outros) { const dx = x - q[0], dy = y - q[1], dz = z - q[2], s = r + q[3], d2 = dx * dx + dy * dy + dz * dz; if (d2 < s * s) { const d = s - Math.sqrt(d2); e += K * 0.6 * d * d; } }
  }
  if (!w.so) for (let k = 0; k < PARES.length; k += 2) { const i = PARES[k], j = PARES[k + 1], dx = X[i] - X[j], dy = Y[i] - Y[j], dz = Z[i] - Z[j], s = (R[i] + R[j]) * 0.94, d2 = dx * dx + dy * dy + dz * dz; if (d2 < s * s) { const d = s - Math.sqrt(d2); e += KP * d * d; } }
  const duro = 0.0016 * w.duro; for (const i of w.lista) { const d = (p[i] - alvo[i]) / SOLTO[i]; e += duro * d * d; } return e;
}
const PASSO = new Float64Array(N_POSE);
/** Medida do corpo que o assentamento usa. m: o que gente_visual.js devolve (esc, ombro, quadril, gordo, grosso) */
export const medidaDe = (m, x = 0, y = 0, z = 0, ang = 0) => ({ x, y, z, ang, esc: m?.esc ?? 1, ombro: m?.ombro || 0, quadril: m?.quadril || 0, gordo: m?.gordo || 0, grosso: m?.grosso || null, balanco: PARADO });
function raios(c) { const g = c.grosso; for (let i = 0; i < N; i++) { const b = B[i]; const k = !g ? 1 : b.g === 0 ? g[0] : b.g === 1 ? g[5] : b.g < 4 ? (b.o === O.mao_e || b.o === O.mao_d || b.o >= O.dedos_e && b.o === O.dedos_e || b.o === O.dedos_d ? g[2] : g[1]) : b.o === O.pe_e || b.o === O.pe_d ? g[4] : g[3]; R[i] = b.r * c.esc * k * (1 + (b.g === 0 ? Math.max(0, c.gordo) * 0.1 : 0)) - 0.004; } }
/** Deixa o corpo cair dentro da pose até assentar. mundo: { alt(x, z) → altura (sem ela, chão plano em c.y), paredes: [[nx, nz, d]] (fica do lado de n), caixas: [{ x0, x1, y0, y1, z0, z1 }], outros: [[x, y, z, raio]], duro }.
    Devolve outro vetor de pose. voltas: quanto capricha. */
export function acomodar(alvo, c, mundo = {}, voltas = 22, de = null) {
  raios(c); const w = { alt: mundo.alt || null, paredes: mundo.paredes || null, caixas: mundo.caixas || null, outros: mundo.outros || null, duro: mundo.duro || 1 }; const p = Float32Array.from(de || alvo), a = Float32Array.from(alvo);
  // primeiro o tronco e a cabeça acham onde deitar; depois braço e perna saem do caminho deles; no fim tudo junto se ajeita
  if (!mundo.preso) { bolas(p, c); let sobe = -9; for (let i = 0; i < N; i++) if (B[i].g < 2) sobe = Math.max(sobe, (w.alt ? w.alt(X[i], Z[i]) : c.y) + R[i] - Y[i]); p[I.y] += sobe / c.esc; w.so = true; descer(p, a, c, w, TRONCO, voltas, 9, mundo.fixo); w.so = false; }
  descer(p, a, c, w, MEMBROS, voltas, 11, mundo.fixo); descer(p, a, c, w, LIVRES, voltas, 4, mundo.fixo); return p;
}
function descer(p, a, c, w, lista, voltas, grau, fixo) {
  w.lista = lista; for (const i of lista) PASSO[i] = METROS.has(i) ? 0.05 : grau * G; let e = esforco(p, a, c, w); for (let v = 0; v < voltas; v++) { let mexeu = 0; for (const i of lista) { if (fixo?.has(i)) continue; const s = PASSO[i]; if (Math.abs(s) < (METROS.has(i) ? 0.0006 : 0.18 * G)) continue; const b = p[i]; let t = lim(b + s, MIN[i], MAX[i]); p[i] = t; let q = esforco(p, a, c, w); if (q < e - 1e-7) { e = q; PASSO[i] = s * 1.35; mexeu++; continue; } t = lim(b - s, MIN[i], MAX[i]); p[i] = t; q = esforco(p, a, c, w); if (q < e - 1e-7) { e = q; PASSO[i] = -s * 1.35; mexeu++; continue; } p[i] = b; PASSO[i] = s * 0.45; } if (!mexeu && v > 4) break; }
}
/** Pose já assentada, outro corpo: só sobe ou desce até a parte mais baixa encostar. Serve quando o chão é plano. */
export function encostar(p, c) { const q = Float32Array.from(p); raios(c); bolas(q, c); let falta = -9; for (let i = 0; i < N; i++) falta = Math.max(falta, c.y + R[i] - Y[i]); q[I.y] += (falta - 0.004) / c.esc; return q; }
/** As bolas do corpo já assentado, para o de cima se apoiar. */
export function volume(p, c) { raios(c); bolas(p, c); const l = []; for (let i = 0; i < N; i++) l.push([X[i], Y[i], Z[i], R[i]]); return l; }
/** Conferência: quanto a parte mais enfiada passa do chão (m) e quanto a mais solta fica acima dele. */
export function folga(p, c, alt = null) { raios(c); bolas(p, c); let fura = 0; const solta = {}; for (let i = 0; i < N; i++) { const d = Y[i] - R[i] - (alt ? alt(X[i], Z[i]) : c.y); fura = Math.max(fura, -d); const g = B[i].g; solta[g] = Math.min(solta[g] ?? 9, d); } return { fura, solta }; }

// ---- chão plano: a conta é feita uma vez por pose e serve para todos ------------------------------------------------------------------
/** As poses de chão já assentadas ficam gravadas em mortos_assentadas.js (node tools/assentar-mortos.mjs). Mudou uma pose e não gravou de novo? A marca não bate e a conta é feita na hora. */
export const marcaDasPoses = () => { let h = 7; const t = JSON.stringify([POSES, PILHAS]); for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; };
let vale; const pronta = (ch) => { vale ??= ASSENTADAS.marca === marcaDasPoses(); const l = vale && ASSENTADAS.poses[ch]; return l ? Float32Array.from(l, (x) => x / 1000) : null; };
const PLANOS = new Map(), PADRAO = medidaDe(null); export const VARIANTES = 4;
export function noChaoPlano(nome, variante = 0, espelha = false) { const v = variante % VARIANTES, ch = `${nome}|${v}`; let p = PLANOS.get(ch); if (!p) PLANOS.set(ch, (p = pronta(ch) || acomodar(alvoDe(nome, v), PADRAO, { duro: POSES[nome].duro || 1 }))); return espelha ? espelhar(p) : p; }

/** Pano, saco ou outro corpo por cima deste: a altura que fica sobre as bolas, esticada como tecido. queda: quanto ele desce por metro para o lado; liso: quantas passadas de alisar. */
export function manto(vol, { x0 = -1.3, x1 = 1.3, z0 = -1.3, z1 = 1.3, passo = 0.045, folga = 0.02, queda = 1.5, liso = 6, piso = 0 } = {}) {
  const nx = Math.ceil((x1 - x0) / passo) + 1, nz = Math.ceil((z1 - z0) / passo) + 1, C = new Float32Array(nx * nz).fill(piso); for (const [x, y, z, r0] of vol) { const r = r0 + folga, a0 = Math.max(0, Math.ceil((x - r - x0) / passo)), a1 = Math.min(nx - 1, Math.floor((x + r - x0) / passo)), b0 = Math.max(0, Math.ceil((z - r - z0) / passo)), b1 = Math.min(nz - 1, Math.floor((z + r - z0) / passo)); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const dx = x0 + a * passo - x, dz = z0 + b * passo - z, d = r * r - dx * dx - dz * dz; if (d > 0) C[b * nx + a] = Math.max(C[b * nx + a], y + Math.sqrt(d)); } }
  const H = Float32Array.from(C), q = queda * passo, qd = q * 1.4142; for (let v = 0; v < 2; v++) { for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const i = b * nx + a; let h = H[i]; if (a) h = Math.max(h, H[i - 1] - q); if (b) { h = Math.max(h, H[i - nx] - q); if (a) h = Math.max(h, H[i - nx - 1] - qd); if (a < nx - 1) h = Math.max(h, H[i - nx + 1] - qd); } H[i] = h; } for (let b = nz - 1; b >= 0; b--) for (let a = nx - 1; a >= 0; a--) { const i = b * nx + a; let h = H[i]; if (a < nx - 1) h = Math.max(h, H[i + 1] - q); if (b < nz - 1) { h = Math.max(h, H[i + nx] - q); if (a < nx - 1) h = Math.max(h, H[i + nx + 1] - qd); if (a) h = Math.max(h, H[i + nx - 1] - qd); } H[i] = h; } }
  for (let v = 0; v < liso; v++) for (let b = 1; b < nz - 1; b++) for (let a = 1; a < nx - 1; a++) { const i = b * nx + a; H[i] = Math.max(C[i], (H[i] * 2 + H[i - 1] + H[i + 1] + H[i - nx] + H[i + nx]) / 6); }
  const le = (G) => (x, z) => { const u = lim((x - x0) / passo, 0, nx - 1.001), w = lim((z - z0) / passo, 0, nz - 1.001), a = u | 0, b = w | 0, fu = u - a, fw = w - b, i = b * nx + a; return (G[i] * (1 - fu) + G[i + 1] * fu) * (1 - fw) + (G[i + nx] * (1 - fu) + G[i + nx + 1] * fu) * fw; }; return { alt: le(H), corpo: le(C) };
}
/** Conta feita uma vez por tools/assentar-mortos.mjs e guardada; se as poses mudaram, é feita na hora. */
const FEITAS = new Map(); const guardada = (ch, faz) => { let p = FEITAS.get(ch); if (!p) FEITAS.set(ch, (p = pronta(ch) || faz())); return p; };
/** Quem já é só osso: a mesma pose, com o corpo murcho encostando de novo no chão. */
export const MEDIDA_OSSO = { ...medidaDe(null), grosso: [0.72, 0.36, 0.5, 0.36, 0.5, 0.95] };
export const poseDeOsso = (nome, v = 0) => guardada(`osso|${nome}|${v}`, () => acomodar(noChaoPlano(nome, v), MEDIDA_OSSO, { duro: 1 }, 22));
/** Móvel que segura o corpo, medido do modelo dele, a partir do chão embaixo da bacia. +z é para onde o corpo olha; deitado, a cabeça fica em -z. d: da bacia até a beira; alto: tampo ou peitoril; bacia: altura dela. */
const LONA = 1.72 * 0.87; export const APOIOS = {
  maca: { alt: (x, z) => (Math.abs(x) > 0.35 || Math.abs(z) > 0.93 ? 0 : 0.765 + Math.max(0, -0.3 - z) * 0.33) },
  rede: { alt: (x, z) => { const t = lim(Math.abs(z) * 2 / LONA, 0, 1), w = Math.max(0.08, 0.06 + 0.4 * Math.max(0, Math.cos(t * Math.PI / 2)) ** 0.55), u = Math.min(1, Math.abs(x) / w); return 0.39 + 0.533 * t ** 2.1 + u * u * 0.24 * Math.cos(t * Math.PI / 2); } },
  mesa: { d: 0.3, alto: 0.8, bacia: 0.55 }, balcao: { d: 0.1, alto: 1, bacia: 0.97 }, janela: { d: 0.06, alto: 0.92, bacia: 0.95, fundo: 0.2 },
};
const SO = (re) => new Set(Object.entries(I).filter(([n]) => !re.test(n)).map(([, i]) => i)), SO_CIMA = SO(/^(ab|pt|pc|cb|[ed][factnmzd]$)/), SO_PERNA = SO(/^p[ed][fatjp]$/);
export function noMovel(nome, variante = 0, espelha = false, alto = APOIOS[nome].alto) {
  const v = variante % VARIANTES, A = APOIOS[nome], p = guardada(`movel|${nome}|${v}|${Math.round((alto || 0) * 20)}`, () => {
    if (A.alt) return acomodar(alvoDe(nome, v), PADRAO, { alt: A.alt, duro: nome === 'rede' ? 0.5 : 1 }, 30);
    const q = Float32Array.from(alvoDe(nome, v)); q[I.y] = A.bacia + (alto - A.alto) * 0.6 - 0.95; q[I.x] = q[I.z] = 0; const em = (x, z) => (z > A.d && (!A.fundo || z < A.d + A.fundo) ? alto : 0);
    const cima = acomodar(q, PADRAO, { preso: true, alt: em, fixo: SO_CIMA, duro: 0.6 }, 30); return acomodar(cima, PADRAO, { preso: true, fixo: SO_PERNA, duro: 1 }, 24);
  }); return espelha ? espelhar(p) : p;
}
/** Pilha de corpos: cada um assenta em cima dos que já estavam. [x, z, giro, pose, variante, espelha, tamanho] a partir do meio da pilha (2 x 2 m). */
export const PILHAS = [
  [[-0.48, 0.02, 0.12, 'costas_joelho', 0, 0, 1], [0.0, -0.06, 3.3, 'brucos_braco', 1, 0, 0.97], [0.5, 0.05, -0.15, 'costas_torcido', 2, 1, 1.02], [-0.1, 0.42, 1.72, 'brucos_aberto', 0, 0, 0.96], [0.08, -0.4, -1.45, 'costas_aberto', 3, 1, 1], [0.05, 0.05, 0.75, 'lado_solto', 1, 0, 0.98]],
  [[-0.5, 0.35, 1.5, 'brucos_braco', 2, 1, 1], [0.1, -0.45, -1.62, 'costas_joelho', 3, 0, 1.03], [0.55, 0.4, 0.4, 'lado_encolhido', 0, 0, 0.94], [-0.25, -0.1, 0.2, 'costas_aberto', 1, 0, 0.98], [0.35, 0.0, 2.9, 'brucos_aberto', 2, 1, 1], [-0.05, 0.1, -0.9, 'costas_torcido', 1, 0, 0.97], [-0.3, -0.35, 2.3, 'lado_solto', 2, 1, 0.95]],
  [[0.45, -0.1, 3.0, 'costas_aberto', 2, 0, 1], [-0.05, 0.1, 0.1, 'brucos_aberto', 3, 1, 0.98], [-0.5, -0.1, 3.4, 'costas_joelho', 1, 1, 0.96], [0.2, 0.3, -1.3, 'costas_torcido', 0, 0, 1.02], [-0.15, -0.35, 1.3, 'brucos_braco', 2, 0, 0.97]],
  [[-0.3, -0.5, 1.6, 'costas_torcido', 3, 0, 1], [0.25, 0.45, -1.5, 'brucos_braco', 0, 0, 1], [0.0, 0.0, 1.75, 'costas_joelho', 2, 1, 0.95], [0.5, -0.1, 0.25, 'brucos_aberto', 1, 0, 1.03], [-0.45, 0.1, 3.05, 'costas_aberto', 0, 1, 0.98], [0.0, -0.2, -0.6, 'lado_encolhido', 3, 1, 0.96], [0.1, 0.25, 2.2, 'costas_joelho', 3, 0, 1]],
];
/** Onde fica o quadril do corpo i para que o corpo inteiro, de mão a pé, fique centrado no ponto da lista. */
const LUGARES = new Map(); export function lugarNaPilha(n, i) { const ch = n * 10 + i; let c = LUGARES.get(ch); if (c) return c; const [x, z, a, nome, v, vira, e] = PILHAS[n][i]; c = { ...medidaDe(null, 0, 0, 0, a), esc: e }; const l = volume(noChaoPlano(nome, v, !!vira), c), m = (k, r) => (Math.max(...l.map((b) => b[k] + r * b[3])) + Math.min(...l.map((b) => b[k] - r * b[3]))) / 2; c.x = x - m(0, 1); c.z = z - m(2, 1); LUGARES.set(ch, c); return c; }
export const poseNaPilha = (n, i) => guardada(`pilha|${n}|${i}`, () => { const vol = []; for (let j = 0; j < i; j++) vol.push(...volume(poseNaPilha(n, j), lugarNaPilha(n, j))); const [, , , nome, v, vira] = PILHAS[n][i], c = lugarNaPilha(n, i); return acomodar(alvoDe(nome, v, !!vira), c, { duro: 0.7, alt: i ? manto(vol, { x0: -1.9, x1: 1.9, z0: -1.9, z1: 1.9, folga: 0.004, queda: 2.6, liso: 1 }).alt : null }, 26); });

// ---- qual pose -------------------------------------------------------------------------------------------------------------------------
/** Escolhe a pose de quem morreu. causa e onde são palavras; frente: -1 caiu para trás, 1 para a frente, 0 tanto faz; r(n): sorteio fixo do corpo. */
export function escolherPose({ causa = '', onde = 'chao', frente = 0, r }) {
  const lista = onde === 'chao' ? (causa === 'fogo' ? ['fogo'] : SOLTAS) : NOMES_POSES.filter((n) => POSES[n].onde.includes(onde)); if (!lista.length) return escolherPose({ causa, onde: 'chao', frente, r });
  let total = 0; const pesos = lista.map((n) => { const d = POSES[n]; let w = d.por.includes(causa) ? 3 : 1; if (/atropelado|queda_alta/.test(n) && !d.por.includes(causa)) w = 0.12; if (onde === 'chao' && frente) { const cara = d.v.rx > 45 ? 1 : d.v.rx < -45 ? -1 : 0; w *= cara === 0 ? 0.6 : cara === frente ? 2.4 : 0.16; } total += w; return w; });
  let v = r(301) * total; for (let i = 0; i < lista.length; i++) if ((v -= pesos[i]) <= 0) return lista[i]; return lista.at(-1);
}
