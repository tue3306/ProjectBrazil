// O que se vê do improviso: lençóis com nó pendurados, pano dobrado sobre o muro, jato de hidrante, espirro de quem nada, nuvem de pó de extintor e sal queimando embaixo do pé.
// Só lê a simulação (sim.improviso). Uma camada como as outras: preparar, ligar, quadro, opcoes, desligar.
import * as T from '/assets/three/three.module.js';
import { material } from './material.js';
import { Molde } from './pecas.js';
import { Particulas, FORMA } from './_particulas.js';
import { DX, DZ, PAREDES } from '../world/tabelas.js';
const LONGE = 44, r = Math.random, vai = (n) => (r() - 0.5) * 2 * n;
const COR = { lencol: ['#a39c8c', '#8f8a80', '#9a8b7a'], cobertor: ['#5c4038', '#46505a', '#6b5a3c'], toalha: ['#7f8a86', '#8c6a5e'], corda: ['#8a7a58'], lona: ['#3c5560', '#4a5a42'], colchonete: ['#4a4f63'] };
const cor = (tipo, i) => { const l = COR[tipo] || COR.lencol; return l[i % l.length]; };
/** Rumo do lado: para onde fica o vazio. */
const giroDe = (lado) => [Math.PI, Math.PI / 2, 0, -Math.PI / 2][lado];
export class Improviso {
  constructor(raiz) { this.fora = raiz; this.raiz = new T.Group(); this.raiz.name = 'improviso'; raiz.add(this.raiz); this.malhas = new Map(); this.sim = null; this.solta = []; this.sujo = true; this.falta = 0; this.menos = 1; this.p = null; this.nuvens = []; this.panos = new Map(); }
  async preparar() { this.p = new Particulas(this.fora, 700, 'improviso'); this.p.tampa = Math.max(0.3, this.menos); }
  opcoes(o = {}) { this.menos = o.particulas === false ? 0.25 : typeof o.particulas === 'number' ? Math.max(0.25, o.particulas) : o.desempenho === 'leve' ? 0.4 : o.desempenho === 'medio' ? 0.7 : 1; if (this.p) this.p.tampa = Math.max(0.3, this.menos); }
  ligar(sim) {
    this.desligar(); this.sim = sim; if (!sim.improviso) { this.sim = null; return; } const e = sim.eventos, olha = (o) => { if (o && (o.pano_em_cima || this.panos.has(o.id))) { this.panos.set(o.id, o); this.sujo = true; } }, perto = (q) => { const j = sim.jogador; return this.p && Math.abs(q.x - j.x) < 34 && Math.abs(q.z - j.z) < 34; }; for (const o of sim.mundo.objetos.values()) olha(o); this.sujo = true;
    this.solta = [e.em('lencol:mudou', () => { this.sujo = true; }), e.em('objeto:novo', ({ obj }) => olha(obj)), e.em('objeto:mudou', ({ obj }) => olha(obj)), e.em('objeto:saiu', ({ obj }) => olha(obj)), e.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) olha(sim.mundo.objetos.get(id)); this.sujo = true; }), e.em('setor:saiu', () => { this.sujo = true; }),
      e.em('fogos', (q) => { const c = this.vista?.centro; if (this.p && c && Math.hypot(q.x - c.x, q.z - c.z) < 58) this.#fogos(q); }), e.em('respingo', (q) => { if (perto(q)) this.#respingo(q); }), e.em('po:quimico', (q) => { if (perto(q)) this.nuvens.push({ ...q, t: 0 }); }), e.em('sal:queimou', (q) => { if (!perto(q)) return; const y = this.#chao(q.x, q.z, q.k); for (let i = 0; i < 10 * this.menos; i++) this.p.soltar(q.x + vai(0.18), y + 0.05, q.z + vai(0.18), vai(0.15), 0.35 + r() * 0.4, vai(0.15), 0.9 + r() * 0.6, 0.05, 0.3, 0.55, 0.54, 0.5, 0.4, FORMA.nuvem); })];
  }
  desligar() { for (const f of this.solta) f(); this.solta = []; for (const id of [...this.malhas.keys()]) this.#tirar(id); this.panos.clear(); this.nuvens = []; if (this.corneta) { this.raiz.remove(this.corneta); this.corneta.geometry.dispose(); this.corneta = null; } this.p?.limpar(); this.sim = null; }
  #tirar(id) { const m = this.malhas.get(id); if (!m) return; this.raiz.remove(m.malha); m.malha.geometry.dispose(); this.malhas.delete(id); }
  #chao(x, z, k = 0) { const y = this.sim.mundo.altura(Math.floor(x), Math.floor(z), k); return Number.isNaN(y) ? 0 : y; }
  #respingo({ x, z, k, forca = 0.5 }) {
    const y = this.#chao(x, z, k) + 0.06, n = Math.ceil((8 + 26 * forca) * Math.max(0.6, this.menos)); for (let i = 0; i < n; i++) { const a = r() * 6.28, v = 0.5 + r() * 1.7 * forca; this.p.soltar(x + Math.sin(a) * 0.3, y, z + Math.cos(a) * 0.3, Math.sin(a) * v, 0.8 + r() * 2.2 * forca, Math.cos(a) * v, 0.45 + r() * 0.35, 0.035, 0.02, 0.5, 0.56, 0.56, 0.75, FORMA.gota, 8, 0.3); }
    for (let i = 0; i < 5 * this.menos; i++) this.p.soltar(x + vai(0.4), y - 0.05, z + vai(0.4), vai(0.5), 0.05, vai(0.5), 0.9 + r() * 0.5, 0.12, 0.55, 0.5, 0.54, 0.53, 0.22 * (0.4 + forca), FORMA.nuvem, 0, 1.4);
  }

  // ---- panos -------------------------------------------------------------------------------------------------------
  /** Lençóis torcidos com nó, encostados na parede. O último para um pouco antes do chão. */
  #lencol(q) {
    const M = this.sim.mundo, topo = M.altura(q.x, q.z, q.k), base = M.altura(q.bx, q.bz, q.bk); if (!Number.isFinite(topo) || !Number.isFinite(base)) return; const m = new Molde(), n = Math.max(1, q.panos.length), y1 = topo + 0.92, y0 = base + 0.28, passo = (y1 - y0) / n; let x = 0;
    m.vara([0, y1 - 0.02, -0.62], [0, y1 + 0.03, 0.06], 0.045, { cor: cor(q.panos[0], 0), sup: 'pano', lados: 7 }); // volta por cima do peitoril
    for (let i = 0; i < n; i++) { const tipo = q.panos[i] || 'lencol', c = cor(tipo, i + q.x), a = y1 - i * passo, b = a - passo, nx = Math.sin(i * 2.1 + q.x) * 0.05, fina = tipo === 'corda'; if (fina) m.vara([x, a, 0.09], [nx, b, 0.09], 0.016, { cor: c, sup: 'pano', lados: 6 }); else { const meio = (a + b) / 2, larg = 0.11 + (i % 2) * 0.03; m.vara([x, a, 0.09], [(x + nx) / 2, meio, 0.11], 0.04, { r2: larg, cor: c, sup: 'pano', lados: 9, varia: 0.12 }); m.vara([(x + nx) / 2, meio, 0.11], [nx, b, 0.09], larg, { r2: 0.04, cor: c, sup: 'pano', lados: 9, varia: 0.12 }); } m.bola(fina ? 0.035 : 0.075, nx, b, 0.09, { cor: c, sup: 'pano', lados: 8, s: [1, 0.8, 0.9] }); x = nx; }
    m.caixa(0.16, 0.22, 0.03, x, y0 - 0.12, 0.09, { cor: cor(q.panos[n - 1], n - 1 + q.x), sup: 'pano', rz: 0.12, varia: 0.14 }); const malha = new T.Mesh(m.geometria(), material({})); malha.position.set(q.x + 0.5 + DX[q.lado] * 0.56, 0, q.z + 0.5 + DZ[q.lado] * 0.56); malha.rotation.y = giroDe(q.lado); this.#guardar(q.id, malha, `${q.cond > 0.35}`, q.bx + 0.5, q.bz + 0.5, q.bk, q);
  }
  /** Pano dobrado por cima do topo do muro, caindo dos dois lados. */
  #forro(o) {
    const M = this.sim.mundo, y = M.altura(o.x, o.z, o.k), lado = o.lado ?? 0, p = PAREDES[M.parede(o.x, o.z, o.k, lado)]; if (!Number.isFinite(y)) return; const alt = (p?.alt || 2.3) + 0.1, m = new Molde(), c = cor(o.pano_em_cima, o.x + o.z), op = { cor: c, sup: 'pano', varia: 0.12 };
    m.caixa(0.96, 0.05, 0.36, 0, alt, 0, { ...op, raio: 0.02 }); m.caixa(0.94, 0.62, 0.035, 0.01, alt - 0.3, 0.17, { ...op, rx: -0.05 }); m.caixa(0.9, 0.44, 0.035, -0.02, alt - 0.21, -0.17, { ...op, rx: 0.06 }); for (let i = 0; i < 4; i++) m.vara([-0.36 + i * 0.24, alt - 0.02, 0.195], [-0.34 + i * 0.23, alt - 0.58, 0.215], 0.017, { cor: c, sup: 'pano', lados: 5 });
    const malha = new T.Mesh(m.geometria(), material({})); malha.position.set(o.x + 0.5 + DX[lado] * 0.5, y, o.z + 0.5 + DZ[lado] * 0.5); malha.rotation.y = giroDe(lado); this.#guardar(o.id, malha, o.pano_em_cima, o.x + 0.5, o.z + 0.5, o.k, null);
  }
  /** Poça que se forma em volta do hidrante aberto. */
  #poca(id, q) {
    const y = this.#chao(q.x, q.z, q.k), pontos = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, d = 1.25 + Math.sin(a * 5 + q.x) * 0.1 + Math.sin(a * 3 + q.z) * 0.16 + Math.sin(a * 11 + q.x) * 0.04; pontos.push([Math.cos(a) * d * 1.25, Math.sin(a) * d]); } const m = new Molde(); m.chapa(pontos, 0.012, 0, 0, 0, { cor: '#23282a', sup: 'agua', rx: -Math.PI / 2, varia: 0.02 });
    const malha = new T.Mesh(m.geometria(), material({})); malha.position.set(q.x, (this.sim.mundo.alturaSuave(q.x, q.z, q.k) || y) + 0.05, q.z); this.#guardar(id, malha, 'poca', q.x, q.z, q.k, null); malha.castShadow = false;
  }
  #guardar(id, malha, marca, x, z, k, q) { malha.castShadow = true; malha.receiveShadow = true; this.raiz.add(malha); this.malhas.set(id, { malha, marca, x, z, k, q }); }
  #refazer() {
    const M = this.sim.mundo, vale = new Set(); for (const q of this.sim.improviso.lencois()) { if (!M.pronto(q.x, q.z) || !M.pronto(q.bx, q.bz)) continue; vale.add(q.id); if (!this.malhas.has(q.id)) this.#lencol(q); }
    for (const [id, q] of this.sim.improviso.rua.jatos) { vale.add(id); if (!this.malhas.has(id)) this.#poca(id, q); }
    for (const [id] of this.panos) { const o = M.objetos.get(id); if (!o?.pano_em_cima) { this.panos.delete(id); continue; } vale.add(id); const tem = this.malhas.get(id); if (tem?.marca !== o.pano_em_cima) { this.#tirar(id); this.#forro(o); } } for (const id of [...this.malhas.keys()]) if (!vale.has(id)) this.#tirar(id);
  }

  // ---- carro de som ----------------------------------------------------------------------------------------------------
  /** Cornetas amarradas no teto do carro da pamonha e o pano da propaganda na lateral. Acompanham o carro quadro a quadro. */
  #falante(alfa, vista) {
    const v = this.sim.improviso.falante?.(); if (!v || v.queimado) { if (this.corneta) this.corneta.visible = false; return; } if (!this.corneta) { this.corneta = this.#cornetas(); this.raiz.add(this.corneta); }
    const g = this.corneta, a = alfa ?? 1, da = v.anga === undefined ? 0 : Math.atan2(Math.sin(v.ang - v.anga), Math.cos(v.ang - v.anga)), c = vista.centro; g.visible = Math.hypot(v.x - c.x, v.z - c.z) < LONGE * 1.4 && !v.tombado; if (!g.visible) return;
    g.position.set((v.xa ?? v.x) + (v.x - (v.xa ?? v.x)) * a, (Number.isFinite(v.ya) ? v.ya + ((v.y || 0) - v.ya) * a : v.y || 0) + 2.1, (v.za ?? v.z) + (v.z - (v.za ?? v.z)) * a); g.rotation.y = v.ang - da * (1 - a); const treme = this.sim.improviso.carro.tocando() && !this.sim.pausado ? 1 + r() * 0.006 : 1; g.scale.set(treme, treme, treme);
  }
  #cornetas() {
    const m = new Molde(), ferro = { cor: '#4a4743', sup: 'metal', lados: 7 }, boca = [[0.045, 0], [0.05, 0.12], [0.075, 0.24], [0.13, 0.35], [0.21, 0.42], [0.225, 0.43], [0.2, 0.415], [0.11, 0.33], [0.04, 0.2]];
    for (const z of [0.55, -0.75]) { m.vara([-0.8, 0.1, z], [0.8, 0.1, z], 0.022, ferro); for (const x of [-0.78, 0.78]) m.vara([x, -0.06, z], [x, 0.1, z], 0.02, ferro); } m.vara([-0.5, 0.1, -0.75], [-0.5, 0.1, 0.55], 0.018, ferro); m.vara([0.5, 0.1, -0.75], [0.5, 0.1, 0.55], 0.018, ferro);
    for (const [x, z, ry, cor] of [[-0.46, 0.42, 0.12, '#a9a596'], [0.46, 0.42, -0.12, '#9b9788'], [0, -0.62, Math.PI, '#a39e8e']]) m.grupo({ x, y: 0.34, z, ry }, (q) => { q.torno(boca, 0, 0, 0, { cor, sup: 'metal', rx: Math.PI / 2, lados: 18, varia: 0.1 }); q.tubo(0.075, 0.085, 0.16, 0, 0, -0.08, { cor: '#3a3a38', sup: 'metal', rx: Math.PI / 2, lados: 12 }); q.vara([0, -0.24, 0.02], [0, -0.04, 0.02], 0.02, ferro); });
    m.vara([0.1, 0.2, -0.5], [0.42, 0.13, 0.2], 0.009, { cor: '#1b1b1b', sup: 'borracha', lados: 5 }); m.vara([-0.1, 0.2, -0.5], [-0.42, 0.13, 0.2], 0.009, { cor: '#1b1b1b', sup: 'borracha', lados: 5 });
    for (const x of [-0.99, 0.99]) { m.caixa(0.012, 0.5, 1.5, x, -0.98, -0.35, { cor: '#8a7a2e', sup: 'pano', varia: 0.2 }); m.caixa(0.016, 0.1, 1.3, x, -0.86, -0.35, { cor: '#4d5a2a', sup: 'pano', varia: 0.2 }); m.caixa(0.016, 0.06, 0.9, x, -1.06, -0.35, { cor: '#5b2c1c', sup: 'pano', varia: 0.2 }); } const malha = new T.Mesh(m.geometria(), material({})); malha.castShadow = true; malha.receiveShadow = true; return malha;
  }

  quadro(dt, alfa, vista) {
    const { sim, p } = this; if (!sim) return; this.vista = vista; this.#falante(alfa, vista); const anda = sim.pausado ? 0 : Math.min(0.1, dt), c = vista.centro; if ((this.falta -= dt) <= 0) { this.falta = 0.25; if (this.sujo || this.jatos !== sim.improviso.rua.jatos.size) { this.sujo = false; this.jatos = sim.improviso.rua.jatos.size; this.#refazer(); } for (const m of this.malhas.values()) m.malha.visible = Math.hypot(m.x - c.x, m.z - c.z) < LONGE && (this.#vejo(vista, m) || (!!m.q && vista.ve(m.q.x, m.q.z, m.q.k) > 0.05)); }
    if (!p) return; if (anda) { for (const q of sim.improviso.rua.jatos.values()) if (Math.abs(q.x - c.x) < 32 && Math.abs(q.z - c.z) < 32) this.#jato(q, anda); this.nuvens = this.nuvens.filter((q) => this.#po(q, anda)); } p.quadro(anda, -1e4, sim.clima.agora(c.x, c.z).vento);
  }
  /** Uma flor no céu: abre, para, e cai se apagando. A fumaça fica pendurada na cor do último estouro. */
  #fogos({ x, z, cor: c, grande }) {
    const q = new T.Color(c), y = this.#chao(x, z) + 9 + r() * 5, n = Math.ceil((grande ? 90 : 48) * Math.max(0.5, this.menos)), v0 = grande ? 8.5 : 6; for (let i = 0; i < n; i++) { const a = r() * 6.283, b = Math.acos(1 - 2 * r()), v = v0 * (0.75 + r() * 0.3), s = Math.sin(b); this.p.soltar(x, y, z, Math.sin(a) * s * v, Math.cos(b) * v, Math.cos(a) * s * v, 0.9 + r() * 0.8, 0.11, 0.03, q.r * 1.6 + 0.25, q.g * 1.6 + 0.25, q.b * 1.6 + 0.25, 1, FORMA.chispa, 2.6, 1.5, 6); }
    for (let i = 0; i < 7 * this.menos; i++) this.p.soltar(x + vai(1.6), y + vai(1.2), z + vai(1.6), vai(0.5), -0.15, vai(0.5), 3.5 + r() * 3, 0.8, 3.2, 0.24 + q.r * 0.16, 0.24 + q.g * 0.16, 0.24 + q.b * 0.16, 0.2, FORMA.nuvem, 0, 0.7);
  }
  /** Hidrante tapa a própria célula e o muro tem dois lados: vale também a vizinha. */
  #vejo(vista, m) { const x = Math.floor(m.x), z = Math.floor(m.z); return vista.ve(x, z, m.k) > 0.05 || ([0, 1, 2, 3].some((l) => vista.ve(x + DX[l], z + DZ[l], m.k) > 0.05)); }
  /** Leque de água que sobe do registro, cai na rua e vira névoa. */
  #jato(q, dt) {
    const y = this.#chao(q.x, q.z, q.k) + 0.6, forca = Math.max(0.65, this.menos), conta = (n) => { const v = n * dt * forca; return Math.floor(v) + (r() < v % 1 ? 1 : 0); }, p = this.p;
    // cada gota já nasce um pedaço de caminho andado, senão com poucos quadros por segundo a água sai aos blocos
    const solta = (vx, vy, vz, t0, t1, a, forma) => { const t = r() * Math.max(dt, 0.05); p.soltar(q.x + vx * (0.05 + t), y + vy * t - 3.7 * t * t, q.z + vz * (0.05 + t), vx, vy - 7.5 * t, vz, 0.85 + r() * 0.3, t0, t1, 0.72, 0.78, 0.8, a, forma, 7.5, 0.12); };
    for (let i = conta(210); i-- > 0; ) { const lado = r() < 0.5 ? 1 : -1; solta(lado * (3.9 + r() * 1.2), 2.5 + r() * 0.8, vai(0.3), 0.1, 0.34, 0.85, FORMA.nuvem); } for (let i = conta(110); i-- > 0; ) solta(vai(0.45), 4 + r() * 1.1, vai(0.45), 0.1, 0.3, 0.8, FORMA.nuvem); for (let i = conta(90); i-- > 0; ) { const lado = r() < 0.5 ? 1 : -1; solta(lado * (1.8 + r() * 2.4), 1.4 + r() * 1.8, vai(0.8), 0.022, 0.03, 0.7, FORMA.gota); }
    for (let i = conta(16); i-- > 0; ) { const a = r() * 6.28, d = 0.5 + r() * 2.4; p.soltar(q.x + Math.sin(a) * d, y - 0.45, q.z + Math.cos(a) * d, vai(0.4), 0.22 + r() * 0.3, vai(0.4), 2 + r() * 1.2, 0.35, 1.3, 0.5, 0.54, 0.55, 0.16, FORMA.nuvem, 0, 0.8); }
  }
  /** Pó: sai em jato por meio segundo e fica no ar, baixando. */
  #po(q, dt) {
    q.t += dt; const sai = q.t < 0.55; if (sai) for (let i = Math.ceil(170 * dt * this.menos); i-- > 0; ) { const v = q.dist * (1.4 + r() * 1.1), a = vai(0.42); const dx = q.dx * Math.cos(a) - q.dz * Math.sin(a), dz = q.dx * Math.sin(a) + q.dz * Math.cos(a); this.p.soltar(q.x + dx * 0.55, q.y + vai(0.05), q.z + dz * 0.55, dx * v, 0.1 + vai(0.4), dz * v, 1.6 + r() * q.dura * 0.55, 0.14, 0.75 + r() * 0.45, 0.62, 0.61, 0.57, 0.34, FORMA.nuvem, 0.12, 1.9); } return sai;
  }
}
