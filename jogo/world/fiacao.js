// Por onde passa o fio de luz: escolhe quais postes se ligam e em que altura, sem entrar em parede, telhado, varanda, árvore ou barranco.
// Quem desenha é render/fiacao.js. Vão barrado tenta esticar, subir na cruzeta e encostar de um lado; se nada passa, o poste liga outro vizinho e a casa do caminho ganha o ramal dela.
import { TAM, PE_DIREITO, PAREDES, DX, DZ } from './tabelas.js';
import { Mundo } from './mundo.js';
import { Eventos } from '../core/eventos.js';
export const ALCANCE = 46; export const POSTES = new Set(['poste', 'poste_madeira']);
/** Onde o cabo prende no poste, em metros: cruzeta, rede baixa e até onde a rede baixa pode subir. */
const PRESO = { poste: { alta: 7.42, baixa: 4.86, sobe: [5.75, 6.75] }, poste_madeira: { alta: 6.6, baixa: 4.6, sobe: [5.4, 6.1] } };
/** Poste de madeira é torto no desenho (render/modelos/rua.js): quanto a madeira sai do meio a cada metro de altura, já virada para o lado do poste. A variante sai da mesma conta de render/objetos.js. */
const TORTO = [0.02, 0.09, -0.05]; const sorteDo = (id) => { let h = 2166136261; const s = String(id); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/** O poste como o fio o vê: id, tipo, pé e inclinação (tx, tz por metro). */
export function pontoDoPoste(o, c) { let tx = 0, tz = 0; if (o.tipo === 'poste_madeira') { const v = o.variante ?? Math.floor(sorteDo(o.id) * 977) % 3, inc = TORTO[((v % 3) + 3) % 3], ang = (o.r || 0) * (Math.PI / 2) + (o.giro || 0); tx = inc * Math.cos(ang); tz = -inc * Math.sin(ang); } return { id: o.id, tipo: o.tipo, x: c.x, y: c.y || 0, z: c.z, tx, tz }; }
/** O que não enche a célula por igual, medido nos modelos: raio, topo e onde começa a copa. */
const REDONDOS = { arvore_cerrado: [2.9, 5.1, 1.8], arvore_copa: [3, 5.8, 2], ipe: [2.6, 5.5, 2.2], mangueira: [3.1, 5.8, 1.8], coqueiro: [1.9, 5.6, 2.6], bananeira: [1.2, 3.1, 1.2], buriti: [1.6, 7.9, 3], pequizeiro: [2.4, 4, 1.8], arvore_mangue: [1.8, 4, 1.5], arvore_seca: [2, 3.5, 1.8], pinheiro: [2.4, 8.8, 2.4], bambu: [1.4, 4.6, 0], puxadinho: [1.6, 5.1, 2.6], marquise_loja: [1.6, 4.6, 3], volume_sacada: [1.5, 0, 2.8], volume_brise: [1.1, 0, 2.8], volume_ar: [1.2, 0, 2.8] };
const FORA = new Set(['poste', 'poste_madeira', 'poste_ornamental', 'transformador', 'fio_eletrico', 'gato_luz', 'pipa_presa', 'semaforo', 'placa_rua', 'letreiro', 'cano_parede', ...Object.keys(REDONDOS)]); const VAZIO = { corpo: [], beira: null }; const BL = 16;

/** Pergunta ao mundo o que ocupa cada coluna de ar. */
export class Barreiras {
  constructor(mundo) { this.mundo = mundo; this.red = new WeakMap(); this.esquecer(); }
  esquecer() { this.cel = new Map(); } // a lista de copas fica: árvore derrubada só faz o fio desviar à toa
  /** Corpo: [de, até, o quê, prédio]. Beira: a faixa do beiral, que sai meio metro para fora da parede. */
  coluna(x, z) { const c = x + z * 8192; let v = this.cel.get(c); if (!v) this.cel.set(c, (v = this.#ler(x, z))); return v; }
  #ler(x, z) {
    const m = this.mundo, s = m.setor(x, z); if (!s || x < 0 || z < 0) return VAZIO; const i = (z - s.z0) * TAM + x - s.x0, corpo = []; let beira = null;
    for (const k of s.ks) { if (k < 0) continue; const c = s.camadas[k], h = c.altura[i]; if (Number.isNaN(h)) continue; const cm = s.comodos[c.comodo[i]], p = cm ? m.setores.get(cm.setor)?.predios[cm.predio] : null;
      if (p) { const cima = s.camadas[k + 1], tem = cima && !Number.isNaN(cima.altura[i]); let ate = h + PE_DIREITO; if (!tem) { const y = Math.max(ate, p.base + PE_DIREITO * (k + 1)), sobe = agua(p, x, z); ate = y + sobe; if (p.cobertura === 'telha' || p.cobertura === 'zinco') beira = [y - 0.35, ate, 'telhado', p]; corpo.push([y - 0.1, ate, 'telhado', p]); } corpo.push([k ? h - 0.3 : -99, h + PE_DIREITO, k && !p.pisos ? 'varanda' : 'parede', p]); }
      else { let alto = k ? 1.1 : 0; const w = c.parede[i]; if (w) for (let l = 0; l < 4; l++) alto = Math.max(alto, PAREDES[(w >> (l * 4)) & 15].alt); corpo.push(k ? [h - 0.35, h + alto, 'varanda', null] : [-99, h, 'chao', null]); if (!k && alto) corpo.push([h, h + alto, 'parede', null]); }
      for (const o of m.objetosEm(x, z, k)) { const f = m.dados.moveis[o.tipo]; if (!f?.solido || !(f.alto >= 1) || o.lado !== undefined || FORA.has(o.tipo)) continue; corpo.push([h, h + f.alto, 'coisa', null]); } }
    return { corpo, beira };
  }
  /** Copas e sacadas do setor, em caixas de 16 m. */
  copas(s) {
    let g = s.fios?.copas || this.red.get(s); if (g) return g; this.red.set(s, (g = new Map())); const m = this.mundo; for (const id of s.ids) { const o = m.objetos.get(id), r = o && !o.quebrada && REDONDOS[o.tipo]; if (!r) continue; const c = m.centro(o); let [raio, topo, pe] = r; const y = c.y || 0; if (!topo) { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const p = m.predio(o.x + a, o.z + b, 0); if (p) topo = Math.max(topo, p.base + PE_DIREITO * p.pisos - y); } if (!topo) continue; }
      const q = { x: c.x, z: c.z, r: raio, pe: y + pe, topo: y + topo, que: o.tipo.startsWith('volume') || o.tipo === 'puxadinho' || o.tipo === 'marquise_loja' ? 'varanda' : 'arvore' }; const ch = `${Math.floor(c.x / BL)},${Math.floor(c.z / BL)}`; const l = g.get(ch); if (l) l.push(q); else g.set(ch, [q]); } return g;
  }
  perto(a, b) {
    const l = [], x0 = Math.floor((Math.min(a.x, b.x) - 4) / BL), x1 = Math.floor((Math.max(a.x, b.x) + 4) / BL), z0 = Math.floor((Math.min(a.z, b.z) - 4) / BL), z1 = Math.floor((Math.max(a.z, b.z) + 4) / BL); const vx = b.x - a.x, vz = b.z - a.z, L = vx * vx + vz * vz || 1;
    for (let q = z0; q <= z1; q++) for (let p = x0; p <= x1; p++) { const s = this.mundo.setor(p * BL, q * BL); if (!s || p < 0 || q < 0) continue; for (const o of this.copas(s).get(`${p},${q}`) || []) { const t = Math.max(0, Math.min(1, ((o.x - a.x) * vx + (o.z - a.z) * vz) / L)); if (Math.hypot(a.x + vx * t - o.x, a.z + vz * t - o.z) < o.r + 1.2) l.push(o); } } return l;
  }
  /** O que o fio encontra: null se passa. folga: metros para cima e para baixo; lado: metros para os lados; chao: vão livre sobre o chão. */
  bate(pts, red, { folga = 0.3, lado = 0.2, chao = 2.6, passo = 0.4, fim = 0 } = {}) {
    let falta = 0; if (fim) for (let i = 1; i < pts.length; i++) falta += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]); const limite = falta - fim; let andado = 0;
    for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], d = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.max(1, Math.ceil(d / passo)); for (let j = 0; j <= n; j++) { const t = j / n; if (fim && andado + d * t > limite) return null; const r = this.ponto(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, red, folga, lado, chao); if (r) return { ...r, x: p[0] + (q[0] - p[0]) * t, z: p[2] + (q[2] - p[2]) * t, d: andado + d * t }; } andado += d; }
    return null;
  }
  ponto(x, y, z, red, folga, lado, chao) {
    const ax = Math.floor(x - lado), bx = Math.floor(x + lado), az = Math.floor(z - lado), bz = Math.floor(z + lado);
    for (let c = az; c <= bz; c++) for (let a = ax; a <= bx; a++) for (const f of this.coluna(a, c).corpo) if (y > f[0] - folga && y < f[1] + (f[2] === 'chao' ? chao : folga)) return { que: f[2], predio: f[3] };
    const w0 = 0.5 + lado, cx = Math.floor(x - w0), dx = Math.floor(x + w0), cz = Math.floor(z - w0), dz = Math.floor(z + w0); for (let c = cz; c <= dz; c++) for (let a = cx; a <= dx; a++) { const b = this.coluna(a, c).beira; if (b && y > b[0] - folga && y < b[1] + folga) return { que: 'telhado', predio: b[3] }; }
    for (const o of red) { const d = Math.hypot(o.x - x, o.z - z) - lado; if (d >= o.r) continue; const w = Math.sqrt(1 - (Math.max(0, d) / o.r) ** 2), meio = (o.pe + o.topo) / 2; if (y > meio - (meio - o.pe) * w - folga && y < meio + (o.topo - meio) * w + folga) return { que: o.que, predio: null }; }
    return null;
  }
}
/** Quanto o telhado sobe acima da última laje naquele ponto: as mesmas contas de render/chao_telhado.js, arredondadas para cima. */
function agua(p, x, z) {
  const w = p.x1 - p.x0, d = p.z1 - p.z0, W = Math.min(w, d); if (p.cobertura === 'nenhuma') return 0; if (p.cobertura === 'casca') return 4; if (p.cobertura === 'laje') return 0.12; const v = w >= d ? z + 0.5 - (p.z0 + p.z1) / 2 : x + 0.5 - (p.x0 + p.x1) / 2; if (p.cobertura === 'telha') return Math.max(0, W / 2 - Math.max(0, Math.abs(v) - 0.5)) * 0.34 + 0.22; return W > 9 ? Math.max(0, W / 2 - Math.max(0, Math.abs(v) - 0.5)) * 0.16 + 0.7 : W * 0.1 + 0.3;
}

/** Gato: do poste até a casa sem cruzar nada. Prende na beira do telhado; se a vizinha tapa, num pau fincado na laje (pau: altura dele). Tenta do mais curto ao mais comprido, em fatias: undefined = ainda procurando (chame de novo com o mesmo andamento), null = nada passa. */
const SOBE_PAU = [0, 1, 1.8, 2.8], TENTA = 216, FATIA = 10;
export function gatoDaCasa(mundo, barra, p, postes, anda = {}, limite = 34) {
  const l = anda.l || [], topo = p.base + (p.pisos || 1) * PE_DIREITO, mx = (p.x0 + p.x1) / 2, mz = (p.z0 + p.z1) / 2; let perto = []; if (!anda.l) for (const o of postes) { const c = mundo.centro(o), x = Math.max(p.x0, Math.min(p.x1, c.x)), z = Math.max(p.z0, Math.min(p.z1, c.z)), d = Math.hypot(c.x - x, c.z - z); if (d >= 1 && d < limite) perto.push({ o, c, x, z, d }); } perto = perto.sort((a, b) => a.d - b.d).slice(0, 6);
  for (const q of perto) for (const [x, z] of [[q.x, q.z], [mx, p.z0], [mx, p.z1], [p.x0, mz], [p.x1, mz], [p.x0, p.z0], [p.x1, p.z0], [p.x0, p.z1], [p.x1, p.z1]]) { const d = Math.hypot(q.c.x - x, q.c.z - z); if (d >= 1 && d < limite) for (const [n, pau] of SOBE_PAU.entries()) l.push({ q, x, z, d, pau, custo: d + n * 5 }); } if (!anda.l) { l.sort((a, b) => a.custo - b.custo); anda.l = l; anda.i = 0; }
  for (const fim = anda.i + FATIA; anda.i < l.length && anda.i < TENTA; ) { if (anda.i >= fim) return undefined; const { q, x, z, d, pau } = l[anda.i++];
    const sob = pau ? agua(p, Math.max(p.x0, Math.min(p.x1 - 1, Math.floor(x))), Math.max(p.z0, Math.min(p.z1 - 1, Math.floor(z)))) : 0, dentro = pau ? 0.18 : 0; const h = PRESO[q.o.tipo].sobe[1] - 0.2, pe = pontoDoPoste(q.o, q.c), a = { x: pe.x + pe.tx * h, z: pe.z + pe.tz * h, y: pe.y + h }, b = { x: x + Math.sign(mx - x) * Math.min(dentro, Math.abs(mx - x)), z: z + Math.sign(mz - z) * Math.min(dentro, Math.abs(mz - z)), y: topo + (pau ? sob + pau : -0.25) }, pts = [], n = Math.max(4, Math.ceil(d / 2.5));
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 4 * t * (1 - t) * Math.min(0.9, d * 0.04), a.z + (b.z - a.z) * t]); } if (barra.bate(pts, barra.perto(a, b), { folga: 0.1, lado: 0.05, chao: 2.2, fim: pau ? 0 : 0.75 })) continue;
    const emX = x > p.x0 && x < p.x1; return { o: q.o, a, b, d, pau, pe: topo + sob, lx: emX ? 1 : 0, lz: emX ? 0 : 1 };
  } return null;
}

const numero = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return ((h >>> 0) % 9973) / 9973; };
/** Cabo frouxo entre dois pontos de altura ha e hb, corrido para o lado. */
export function cabo(a, b, ha, hb, lado, cai) { const ax = a.x + (a.tx || 0) * ha, az = a.z + (a.tz || 0) * ha, dx = b.x + (b.tx || 0) * hb - ax, dz = b.z + (b.tz || 0) * hb - az, d = Math.hypot(dx, dz) || 1, px = -dz / d, pz = dx / d, N = Math.max(4, Math.min(9, Math.ceil(d / 4))), l = []; for (let k = 0; k <= N; k++) { const t = k / N; l.push([ax + dx * t + px * lado, (a.y + ha) * (1 - t) + (b.y + hb) * t - cai * 4 * t * (1 - t), az + dz * t + pz * lado]); } return l; }
/** Modos da rede alta: [desvio para o lado, aperto da cruzeta, frouxidão]; apertada, os três cabos ficam um embaixo do outro. */
const ALTA = [[0, 0.62, 1], [0, 0.62, 0.3], [0.34, 0, 0.35], [-0.34, 0, 0.35], [0.66, 0, 0.3], [-0.66, 0, 0.3]];
/** Modos da rede baixa: [ponto de subida (0 = lugar de sempre), desvio, frouxidão]. */
const BAIXA = [[0, 0, 1], [0, 0, 0.35], [0, 0.34, 0.35], [0, -0.34, 0.35], [1, 0, 0.35], [2, 0, 0.3], [1, 0.34, 0.35], [1, -0.34, 0.35], [2, 0.34, 0.3], [2, -0.34, 0.3]];
export class Traco {
  /** postes(): lista de { id, tipo, x, y, z } carregados. */
  constructor(mundo) { this.b = new Barreiras(mundo); this.mundo = mundo; this.esquecer([]); }
  /** Poste que ficou dentro de casa (mundo antigo) não aparece na tela: também não recebe fio. */
  esquecer(postes) { this.postes = postes.filter((p) => !this.mundo.comodo(p.x, p.z, 0)); this.vaos = new Map(); this.escolhas = new Map(); this.b.esquecer(); }
  /** O vão entre dois postes: { alta: [cabos], baixa: [cabos] } ou, sem passagem, { barrado }. */
  vao(a, b) {
    if (a.id > b.id) [a, b] = [b, a]; const ch = a.id + '|' + b.id; let v = this.vaos.get(ch); if (v) return v; v = this.#pronto(a, b, ch); if (v) { this.vaos.set(ch, v); return v; } const n = numero(ch), d = Math.hypot(b.x - a.x, b.z - a.z), solta = (cai, i) => cai * (d / 32) * (0.8 + ((n * (i + 3) * 7.7) % 1) * 0.5); const red = this.b.perto(a, b), A = PRESO[a.tipo], B = PRESO[b.tipo]; let alta = null, baixa = null, barrado = null;
    const cabe = (l) => { for (const c of l) { const r = this.b.bate(c, red); if (r) { barrado ||= r; return false; } } return true; };
    for (const [lado, abre, f] of ALTA) { const l = [-1, 0, 1].map((q) => cabo(a, b, A.alta - (abre ? 0 : (q + 1) * 0.24), B.alta - (abre ? 0 : (q + 1) * 0.24), lado + q * abre, solta(0.68 + q * 0.04, q + 1) * f)); if (cabe(l)) { alta = l; break; } }
    for (const [s, lado, f] of BAIXA) { const ha = s ? A.sobe[s - 1] : A.baixa, hb = s ? B.sobe[s - 1] : B.baixa; const l = [[0, 0.06, 1.15], [0.17, 0.02, 1.4], [0.3, 0.1, 1.3]].map(([h, q, c], i) => cabo(a, b, ha - h, hb - h, lado + q, solta(c, i + 3) * f)); if (!cabe(l)) continue; baixa = l; for (const [de, h, c] of [[0.4, 0.42, 2.1 + n * 0.8], [0.72, 0.5, 2.9]]) if (n > de) { const e = cabo(a, b, ha - h, hb - h, lado + 0.04, solta(c, 6) * f); if (!this.b.bate(e, red)) l.push(e); } break; }
    v = alta || baixa ? { alta: alta || [], baixa: baixa || [], n } : { barrado, n }; this.vaos.set(ch, v); return v;
  }
  /** Vão já calculado no trabalhador. Onde alguém mexeu em parede ou piso, calcula de novo. */
  #pronto(a, b, ch) { const s = this.mundo.setor(Math.floor(a.x), Math.floor(a.z)), v = s?.fios?.vaos.get(ch); if (!v || s !== this.mundo.setor(Math.floor(b.x), Math.floor(b.z))) return null; if (s.fiosValem === undefined) { s.fiosValem = true; const d = this.mundo.diferencas; for (let q = 0; q < 16; q++) { const m = d[`${s.sx * 4 + (q & 3)}_${s.sz * 4 + (q >> 2)}`]; if (m?.celulas && Object.keys(m.celulas).length) { s.fiosValem = false; break; } } } return s.fiosValem ? v : null; }
  /** Até três vizinhos, um por rumo, do mais perto ao mais longe; vão barrado cede o rumo ao próximo. */
  vizinhos(a) {
    let r = this.escolhas.get(a.id); if (r) return r; const perto = []; for (const b of this.postes) { if (b === a) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < ALCANCE && d > 4) perto.push({ b, d, ang: Math.atan2(dx, dz) }); } perto.sort((p, q) => p.d - q.d || (p.b.id < q.b.id ? -1 : 1)); r = { liga: [], barrados: [] }; const abre = (p, q) => Math.abs(Math.atan2(Math.sin(p.ang - q.ang), Math.cos(p.ang - q.ang))) < 1.2; let feitas = 0;
    for (const p of perto) { if (r.liga.some((e) => abre(e, p))) continue; if (++feitas > 9) break; const v = this.vao(a, p.b); if (v.barrado) { r.barrados.push({ ...p, bate: v.barrado }); continue; } r.liga.push(p); if (r.liga.length > 2) break; } this.escolhas.set(a.id, r); return r;
  }
  /** Os vãos que este poste desenha (cada par sai uma vez só). */
  doPoste(a) { return this.vizinhos(a).liga.filter(({ b }) => a.id < b.id || !this.vizinhos(b).liga.some((q) => q.b === a)).map(({ b }) => ({ b, ...this.vao(a, b) })); }
  /** Ramais: a casa que barrou o vão recebe o fio na parede, no isolador, em vez de ser atravessada. */
  ramais(a) {
    const r = [], casas = new Set(); for (const q of this.vizinhos(a).barrados) { if (r.length > 1) break; const ux = (q.b.x - a.x) / q.d, uz = (q.b.z - a.z) / q.d; let px = Math.floor(a.x), pz = Math.floor(a.z);
      for (let d = 0.5; d < Math.min(18, q.d); d += 0.25) { const x = Math.floor(a.x + ux * d), z = Math.floor(a.z + uz * d); if (x === px && z === pz) continue; const p = this.mundo.predio(x, z, 0); if (!p) { px = x; pz = z; continue; } if (d < 1.6 || casas.has(p) || (x !== px && z !== pz)) break; casas.add(p); let l = -1; for (let t = 0; t < 4; t++) if (px + DX[t] === x && pz + DZ[t] === z) l = t; const chao = this.mundo.altura(px, pz, 0); let y = NaN;
        for (let k = Math.min(p.pisos, 4) - 1; k >= 0; k--) { const h = p.base + PE_DIREITO * k + 2.72; if (h > a.y + PRESO[a.tipo].baixa + 0.6 || !(h > chao + 2.5) || !this.mundo.predio(x, z, k)) continue; if (PAREDES[this.mundo.parede(px, pz, k, l) || this.mundo.parede(x, z, k, (l + 2) % 4)].alt >= 3) { y = h; break; } }
        if (l < 0 || Number.isNaN(y)) break; const f = { x: DX[l] ? px + (DX[l] > 0 ? 1 : 0) - DX[l] * 0.24 : a.x + ux * d, z: DZ[l] ? pz + (DZ[l] > 0 ? 1 : 0) - DZ[l] * 0.24 : a.z + uz * d, y: 0 }; if (DX[l]) f.z = Math.max(pz + 0.15, Math.min(pz + 0.85, f.z)); else f.x = Math.max(px + 0.15, Math.min(px + 0.85, f.x)); const L = Math.hypot(f.x - a.x, f.z - a.z), red = this.b.perto(a, f); const cabos = [0, 1].map((n) => cabo(a, f, PRESO[a.tipo].baixa - 0.1 - n * 0.14, y - n * 0.05, 0.03 * n, L * (0.022 + n * 0.012))); if (cabos.every((c) => !this.b.bate(c, red, { folga: 0.04, lado: 0.03, chao: 2.3, fim: 0.3, passo: 0.25 }))) r.push({ cabos, x: f.x, y, z: f.z, nx: DX[l], nz: DZ[l] }); break; } }
    return r;
  }
}
const BORDA = 5; // perto da divisa a copa ou o beiral do vizinho conta, e o trabalhador só conhece o próprio setor
/** Roda no trabalhador, junto com a geração: os vãos com as duas pontas dentro do setor. Devolve { vaos: par de postes → vão, copas: caixa de 16 m → árvores e sacadas }. */
export function fiosDoSetor(cru, dados) {
  if (!cru.objetos.some((o) => POSTES.has(o.tipo))) return null; const m = new Mundo({ dados, eventos: new Eventos(), gerador: null }); m.instalar(cru); const l = []; for (const o of m.objetos.values()) { if (!POSTES.has(o.tipo) || o.quebrada) continue; const c = m.centro(o), x = c.x - cru.sx * TAM, z = c.z - cru.sz * TAM; if (x < BORDA || z < BORDA || x > TAM - BORDA || z > TAM - BORDA) continue; l.push(pontoDoPoste(o, c)); }
  const t = new Traco(m); t.esquecer(l); for (const a of t.postes) t.vizinhos(a); for (const v of t.vaos.values()) if (v.barrado) v.barrado = { que: v.barrado.que }; return { vaos: t.vaos, copas: t.b.copas(m.setor(cru.sx * TAM, cru.sz * TAM)) };
}
