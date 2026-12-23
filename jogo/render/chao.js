// Terreno, paredes e telhados do mundo carregado: uma malha por bloco de 32 m, montada em fatias para nunca travar.
import * as T from '/assets/three/three.module.js';
import { material, U } from './material.js';
import { PISO_VISUAL } from './chao_cores.js';
import { Caneta } from './caneta.js';
import { Bloco, B } from './chao_bloco.js';
import { piso } from './chao_piso.js';
import { paredes } from './chao_paredes.js';
import { telhados } from './chao_telhado.js';
import { Recorte, donoDe, SEM_DONO } from './recorte.js';
import { semear } from './chao_miudezas.js';
import { tintaDaRodovia } from './rodovia_tinta.js';
import { dobrar, desenhar } from './rodovia_reta.js';
import { tintaDoAeroporto, tisnaDoAeroporto } from './aeroporto_tinta.js';
export { vaoDaJanela } from './chao_paredes.js';
import { LARGURA, ALTURA_MAPA, PAREDES, OPOSTO } from '../world/tabelas.js';
import { LADO_I } from './chao_bloco.js';
/** 128: casa da rua e porão de prédio, que quem está debaixo da terra não vê (material.js, uPorao). Túnel, galeria e metrô passam de um setor a outro e ficam: 0. */
const daSuperficie = (bl, k, x, z) => (k >= 0 ? 128 : (bl.predio(bl.cam[k].sala[bl.i(x, z)])?.tipo ?? 'passagem') === 'passagem' ? 0 : 128);
const chave = (x, z) => x * 4096 + z, COLUNAS = LARGURA / B, FILEIRAS = ALTURA_MAPA / B;

/** Prédio da célula: o do cômodo; sem cômodo (laje, sacada, vão), o que está embaixo na mesma coluna. */
function donoDaCelula(bl, k, i, soSala = false) { const d = (s) => { const p = bl.predio(s); return p ? donoDe(p) : SEM_DONO; }; const s = bl.cam[k].sala[i]; if (s) return d(s); if (soSala || k <= 0) return SEM_DONO; for (let n = bl.ks.indexOf(k) - 1; n >= 0 && bl.ks[n] >= 0; n--) { const q = bl.cam[bl.ks[n]].sala[i]; if (q) return d(q); } return SEM_DONO; }
/** Prédio que tem cômodo encostado nesta parede, mesmo com o piso em outra altura (casas coladas na ladeira). */
function colado(bl, h, j, meu) { for (const k of bl.ks) { const q = bl.cam[k], y = q.h[j]; if (k >= 0 && q.sala[j] && Math.abs(y - h) < 1.5 && (y > h - 0.3 || bl.cam[k + 1]?.sala[j])) { const d = donoDe(bl.predio(q.sala[j]) || SEM_AREA); if (d !== meu) return d; } } return SEM_DONO; }
/** Há cômodo do outro lado com o piso noutra altura: as duas casas desenham a mesma face, no mesmo plano. */
const facesJuntas = (bl, h, j) => bl.ks.some((k) => k >= 0 && bl.cam[k].sala[j] && Math.abs(bl.cam[k].h[j] - h) < 2.95);
/** Paredes que têm uma face para cada lado (parede, janela, porta, vão e parede arrombada); cobogó, grade e zinco são uma peça só, de quem os tem. */
const DUPLAS = new Set([1, 2, 3, 4, 15]);
const SEM_AREA = { x0: 0, z0: 0, x1: 0, z1: 0 };
/** Parede entre dois donos: cada face fica com o prédio do lado para onde ela olha, e a parede alta vista da laje fica com o prédio que ela fecha. */
function repartir(bl, pen, ini, k, x, z, meu) {
  const i = bl.i(x, z), c = bl.cam[k], w = c.w[i], h = Number.isNaN(c.h[i]) ? (bl.predio(c.sala[i])?.base ?? NaN) + 3 * k : c.h[i]; for (let l = 0; l < 4; l++) {
    const t = (w >> (l * 4)) & 15; if (!DUPLAS.has(t)) continue; const j = i + LADO_I[l], kn = bl.ligada(h, j); const solta = kn === null || !bl.cam[kn].sala[j], outro = solta ? (c.sala[i] ? colado(bl, h, j, meu) : SEM_DONO) : donoDaCelula(bl, kn, j, true); const muda = outro !== SEM_DONO && outro !== meu, junto = solta && !!c.sala[i] && facesJuntas(bl, h, j); if (!muda && !junto) continue; const tudo = !c.sala[i] && PAREDES[t].alt >= 2.5; if (!tudo && !c.sala[i]) continue;
    const sx = l === 1 ? 2 * x + 2 : l === 3 ? 2 * x : 2 * x + 1, sz = l === 0 ? 2 * z : l === 2 ? 2 * z + 2 : 2 * z + 1; for (let v = ini; v < pen.n; v++) { if ((pen.sup[v * 4 + 1] & 127) !== sx || pen.sup[v * 4 + 2] !== sz) continue; const q = v * 3, px = pen.pos[q], pz = pen.pos[q + 2]; const fora = l === 1 ? px - x - 1 : l === 3 ? x - px : l === 2 ? pz - z - 1 : z - pz; if (!tudo && fora < 0.004) continue; if (muda) pen.cor[v * 4 + 3] = outro;
      if (junto && fora > 0.06) { if (l % 2) pen.pos[q] -= l === 1 ? 0.005 : -0.005; else pen.pos[q + 2] -= l === 2 ? 0.005 : -0.005; } /* esta fica atrás da outra, senão as duas pinturas piscam juntas */ }
    /* tampa e batente vão de um lado ao outro da parede: a peça inteira fica com um dono só, senão metade dela some e o topo vira dente de serra */ if (muda) for (let n = 0; n < 2; n++) for (let q = pen.ni - 3; q >= 0 && pen.ind[q] >= ini; q -= 3) { const e = pen.ind, d = pen.cor, a = e[q] * 4 + 3, b = e[q + 1] * 4 + 3, g = e[q + 2] * 4 + 3; if (d[a] !== d[b] || d[a] !== d[g]) d[a] = d[b] = d[g] = meu; }
  }
}
/** Todas as miudezas do mesmo tipo que estão à vista, num desenho só. Enche de novo quando entra ou sai um bloco. */
class Canteiro {
  constructor(raiz, geo, mat) { this.raiz = raiz; this.geo = geo; this.mat = mat; this.cap = 0; this.malha = null; }
  encher(lotes, n) {
    if (n > this.cap) { if (this.malha) { this.raiz.remove(this.malha); this.malha.dispose(); } this.cap = Math.ceil(n * 1.35) + 64; const m = (this.malha = new T.InstancedMesh(this.geo, this.mat, this.cap)); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; this.raiz.add(m); }
    const m = this.malha; if (!m) return; m.count = n; m.visible = n > 0; if (!n) return; let a = 0; for (const q of lotes) { m.instanceMatrix.array.set(q.mat, a * 16); m.instanceColor.array.set(q.cor, a * 3); a += q.n; } for (const [t, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { t.clearUpdateRanges(); t.addUpdateRange(0, n * w); t.needsUpdate = true; }
  }
}
export class Chao {
  constructor(raiz) { this.raiz = new T.Group(); this.raiz.name = 'chao'; raiz.add(this.raiz); this.blocos = new Map(); this.canteiros = new Map(); this.quais = ''; this.sujos = new Set(); this.obra = null; this.pen = null; this.orcamento = 4; this.densidade = 1; this.recorte = new Recorte(); this.medidas = { blocos: 0, maior: 0, soma: 0, verts: 0 }; }
  async preparar() { PISO_VISUAL.forEach((v, i) => U.uPisoCor.value[i]?.set(...v.cor)); this.pen = new Caneta(90000); this.vidro = new Caneta(4000); this.mat = material({ mundo: true, dupla: true }); this.matVidro = material({ mundo: true, transparente: true, dupla: true, opaco: 0.34 }); this.matMiudo = material({ solo: true }); this.matVento = material({ vento: true, dupla: true, solo: true }); }
  ligar(sim) {
    this.desligar(); this.sim = sim; this.recorte.zerar(); const ev = sim.eventos; const suja = (x, z) => { for (const a of [x - 1, x + 1]) for (const b of [z - 1, z + 1]) this.sujos.add(chave(Math.floor(a / B), Math.floor(b / B))); };
    this.soltar = [ev.em('celula:mudou', ({ x, z }) => suja(x, z)), ev.em('setor:entrou', ({ setor }) => { for (const b of this.blocos.values()) if (b.falta && Math.abs(b.bx * B + 16 - setor.x0 - 64) < 100 && Math.abs(b.bz * B + 16 - setor.z0 - 64) < 100) this.sujos.add(chave(b.bx, b.bz)); }), ev.em('setor:saiu', ({ setor }) => { for (const [c, b] of this.blocos) if (b.bx >> 2 === setor.sx && b.bz >> 2 === setor.sz) this.#tirar(c, b); })];
    this.soltar.push(ev.em('telhado:mudou', ({ predio: p }) => { if (p) this.sujos.add(chave(Math.floor(p.x0 / B), Math.floor(p.z0 / B))); }), ev.em('dia', ({ dia }) => { if (dia % 45 === 0) for (const c of this.blocos.keys()) this.sujos.add(c); })); // a ferrugem anda devagar
    for (const n of ['objeto:novo', 'objeto:saiu']) this.soltar.push(ev.em(n, ({ obj }) => { if (obj.lado !== undefined) suja(obj.x, obj.z); }));
  }
  desligar() { for (const f of this.soltar || []) f?.(); this.soltar = null; for (const [c, b] of this.blocos) this.#tirar(c, b); this.sujos.clear(); this.obra = null; this.sim = null; }
  opcoes(a = {}) { const d = { pouca: 0.35, media: 0.7, cheia: 1 }[a.grama] ?? (a.desempenho === 'leve' ? 0.35 : a.desempenho === 'medio' ? 0.7 : 1); if (d !== this.densidade) { this.densidade = d; for (const c of this.blocos.keys()) this.sujos.add(c); } }
  #tirar(c, b) { for (const o of b.malhas) { this.raiz.remove(o); o.geometry.dispose(); } this.blocos.delete(c); this.quais = ''; }
  /** Miudezas dos blocos que cabem na tela agora. */
  #canteiros(vista) {
    const c = vista.centro, cam = vista.tela; const sx = cam ? Math.sin(cam.azimute) : 0, cz = cam ? Math.cos(cam.azimute) : 1, asp = cam ? cam.l / cam.a : 1.8; const meiaL = (vista.metros * asp) / 2 + 25, meiaA = vista.metros / 2 / 0.64 + 27; const vis = []; let quais = ''; for (const [k, b] of this.blocos) { if (!b.miudos.length) continue; const dx = b.bx * B + 16 - c.x, dz = b.bz * B + 16 - c.z; if (Math.abs(dx * cz - dz * sx) > meiaL || Math.abs(dx * sx + dz * cz) > meiaA) continue; vis.push(b); quais += `${k}:${b.vez},`; }
    if (quais === this.quais) return; this.quais = quais; const por = new Map(); for (const b of vis) for (const q of b.miudos) { let l = por.get(q.forma); if (!l) por.set(q.forma, (l = { n: 0, q, lotes: [] })); l.n += q.n; l.lotes.push(q); } for (const [f, l] of por) { let k = this.canteiros.get(f); if (!k) this.canteiros.set(f, (k = new Canteiro(this.raiz, l.q.geo, l.q.vento ? this.matVento : this.matMiudo))); k.encher(l.lotes, l.n); } for (const [f, k] of this.canteiros) if (!por.has(f)) k.encher([], 0);
  }
  /** Morro entre a câmera e a pessoa: o alto dele entra na tela mesmo estando longe, e sem isto se via o vazio por baixo da encosta. */
  #encostaNaFrente(vista, raio) {
    const cam = vista.tela; if (!cam) return; const { x, y, z } = vista.centro, sx = Math.sin(cam.azimute), cz = Math.cos(cam.azimute), pe = vista.metros / 2 / 0.643, lado = (vista.metros * cam.l) / cam.a / 2 + 23, ate = raio + 44, m = this.sim.mundo;
    for (let b = Math.floor((z - ate) / B); b <= Math.floor((z + ate) / B); b++) for (let a = Math.floor((x - ate) / B); a <= Math.floor((x + ate) / B); a++) { if (a < 0 || b < 0 || a >= COLUNAS || b >= FILEIRAS) continue; const c = chave(a, b); if (this.blocos.has(c) && !this.sujos.has(c)) continue; const dx = a * B + 16 - x, dz = b * B + 16 - z, d = dx * sx + dz * cz; if (d < pe || Math.abs(dx * cz - dz * sx) > lado || this.fila.some((f) => f[0] === a && f[1] === b) || !this.#cabe(a, b)) continue; if (m.altura(a * B + 16, b * B + 16, 0) + 8 >= y + (d - 23 - pe) * 0.839) this.fila.push([a, b, dx * dx + dz * dz]); }
  }
  #cabe(bx, bz) { const m = this.sim.mundo; for (const [a, b] of [[bx * B, bz * B]]) if (!m.pronto(a, b)) return false; return true; }
  /** Vizinhos ainda não carregados: monta mesmo assim e refaz quando chegarem. */
  #incompleto(bx, bz) { const m = this.sim.mundo; for (const [a, b] of [[bx * B - 9, bz * B], [bx * B + B + 8, bz * B], [bx * B, bz * B - 9], [bx * B, bz * B + B + 8]]) if (a >= 0 && b >= 0 && a < LARGURA && b < ALTURA_MAPA && !m.pronto(a, b)) return true; return false; }
  *#montar(bx, bz) {
    const bl = new Bloco(this.sim, bx, bz); bl.tisna = tisnaDoAeroporto(bl); yield; const { pen, vidro } = this; pen.limpar(); vidro.limpar(); for (const k of bl.ks) { const marco = pen.n; for (let z = 0; z < B; z++) { for (let x = 0; x < B; x++) { pen.cima = daSuperficie(bl, k, x, z); pen.dono = donoDaCelula(bl, k, bl.i(x, z)); piso(bl, pen, k, x, z); } if (z % 3 === 2) yield; } for (let z = 0; z < B; z++) { for (let x = 0; x < B; x++) { pen.cima = vidro.cima = daSuperficie(bl, k, x, z); const i = bl.i(x, z); if (!bl.cam[k].w[i]) continue; const a = pen.n, b = vidro.n, d = (pen.dono = vidro.dono = donoDaCelula(bl, k, i)); paredes(bl, pen, vidro, k, x, z); if (pen.n > a) repartir(bl, pen, a, k, x, z, d); if (vidro.n > b) repartir(bl, vidro, b, k, x, z, d); } if (z % 2) yield; } dobrar(bl, pen, k, marco); } pen.dono = vidro.dono = SEM_DONO; pen.cima = vidro.cima = 128; desenhar(bl, pen, daSuperficie, donoDaCelula); yield; tintaDaRodovia(bl, pen); tintaDoAeroporto(bl, pen); yield* telhados(bl, pen); yield;
    const malhas = []; if (!pen.vazia) malhas.push(new T.Mesh(pen.geometria(), this.mat)); yield; if (!vidro.vazia) { const v = new T.Mesh(vidro.geometria(), this.matVidro); v.renderOrder = 2; v.userData.vidro = true; malhas.push(v); } const miudos = yield* semear(bl, this.densidade); yield;
    for (const o of malhas) { o.position.set(bl.x0, 0, bl.z0); o.updateMatrix(); o.matrixAutoUpdate = false; o.receiveShadow = true; o.castShadow = !o.userData.vidro; } return { malhas, miudos };
  }
  /** Falta montar algo a até raio metros? 0 a 1 (1 = tudo pronto). */
  pronto(x, z, raio = 40) { let n = 0, t = 0; for (let b = Math.floor((z - raio) / B); b <= Math.floor((z + raio) / B); b++) for (let a = Math.floor((x - raio) / B); a <= Math.floor((x + raio) / B); a++) if (a >= 0 && b >= 0) { t++; if (this.blocos.has(chave(a, b)) || !this.sim?.mundo.pronto(a * B, b * B)) n++; } return t ? n / t : 1; }
  quadro(dt, alfa, vista) {
    if (!this.sim) return; this.recorte.quadro(dt, this.sim); const { x, z } = vista.centro, raio = Math.max(48, vista.raio + 26); const t0 = performance.now(); const voo = vista.tela?.voo, limite = this.pronto(x, z, 24) < 1 ? 40 : voo ? Math.max(this.orcamento, this.pronto(x, z, vista.raio * 0.8) < 1 ? 18 : 9) : this.orcamento; /* de avião o chão passa depressa: monta mais por quadro, e o que falta vem antes do que só precisa de retoque */
    if (!this.varreu || t0 - this.varreu > 400 || !this.fila) { this.varreu = t0; for (const [c, b] of this.blocos) if (Math.max(Math.abs(b.bx * B + 16 - x), Math.abs(b.bz * B + 16 - z)) > raio + 60) this.#tirar(c, b); this.fila = []; for (let b = Math.floor((z - raio) / B); b <= Math.floor((z + raio) / B); b++) for (let a = Math.floor((x - raio) / B); a <= Math.floor((x + raio) / B); a++) { if (a < 0 || b < 0 || a >= COLUNAS || b >= FILEIRAS) continue; const c = chave(a, b); if ((!this.blocos.has(c) || this.sujos.has(c)) && this.#cabe(a, b)) this.fila.push([a, b, (a * B + 16 - x) ** 2 + (b * B + 16 - z) ** 2 - (this.sujos.has(c) ? (voo ? -1e5 : 1e5) : 0)]); } if (!voo) this.#encostaNaFrente(vista, raio); this.fila.sort((p, q) => p[2] - q[2]); }
    else if (this.sujos.size && !this.fila.length) { for (const c of this.sujos) if (this.blocos.has(c)) this.fila.push([Math.floor(c / 4096), c % 4096, -1e6]); else this.sujos.delete(c); }
    while (performance.now() - t0 < limite) {
      if (!this.obra) { const f = this.fila.shift(); if (!f) break; const c = chave(f[0], f[1]); this.sujos.delete(c); this.obra = { c, bx: f[0], bz: f[1], g: this.#montar(f[0], f[1]), ms: 0 }; }
      const a = performance.now(); let r; try { r = this.obra.g.next(); } catch (e) { console.error('Bloco que não montou', this.obra.bx, this.obra.bz, e); r = { done: true, value: { malhas: [], miudos: [] } }; } const ms = performance.now() - a; this.obra.ms += ms; this.medidas.maior = Math.max(this.medidas.maior, ms);
      if (r.done) { const o = this.obra, velho = this.blocos.get(o.c); if (velho) this.#tirar(o.c, velho); for (const m of r.value.malhas) this.raiz.add(m); this.blocos.set(o.c, { bx: o.bx, bz: o.bz, vez: this.medidas.blocos, malhas: r.value.malhas, miudos: r.value.miudos, falta: this.#incompleto(o.bx, o.bz) }); this.medidas.blocos++; this.medidas.soma += o.ms; this.medidas.verts = Math.max(this.medidas.verts, r.value.malhas[0]?.geometry.attributes.position.count || 0); this.obra = null; }
    }
    this.#canteiros(vista);
  }
}
