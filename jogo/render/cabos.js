// O que a pessoa puxou de um lado para o outro: cabo de gerador no chão, fio esticado de casa em casa, mangueira e cano de caixa para caixa.
import * as T from '/assets/three/three.module.js';
import { material } from './material.js';
import { Molde } from './pecas.js';
import { Fita, pendurar } from './fio_fino.js';
import { Barreiras, gatoDaCasa } from '../world/fiacao.js';
const FIO = { fino: true }, PAU = { cor: '#6b5138', sup: 'madeira', lados: 5 }, LARANJA = { cor: '#8a4a1e', sup: 'borracha', lados: 4, aberto: true }, MANGUEIRA = { cor: '#3f5946', sup: 'borracha', lados: 5, aberto: true }, CANO = { cor: '#b9b3a2', sup: 'plastico', lados: 6, aberto: true };
export class Cabos {
  constructor(raiz) { this.raiz = new T.Group(); this.raiz.name = 'cabos'; raiz.add(this.raiz); this.malha = null; this.sim = null; this.solta = []; this.sujo = false; this.calma = 0; }
  async preparar() {}
  opcoes() {}
  ligar(sim) {
    this.desligar(); this.sim = sim; const e = sim.eventos, suja = () => { this.sujo = true; }; const mexe = ({ obj, campos }) => { if (obj.cabo || obj.mangueira || (campos && ('cabo' in campos || 'mangueira' in campos))) suja(); };
    this.solta = [e.em('objeto:mudou', ({ obj, campos }) => { if (campos && ('cabo' in campos || 'mangueira' in campos || ((obj.cabo || obj.mangueira) && 'x' in campos))) suja(); }), e.em('objeto:novo', mexe), e.em('objeto:saiu', mexe), e.em('fio:esticado', suja), e.em('comando:feito', ({ nome }) => { if (nome === 'FazerPonte' || nome === 'TrocarDisjuntor') this.depois = 12; }), e.em('setor:entrou', ({ setor: s }) => { this.barra.esquecer(); this.andam = new WeakMap(); for (const v of sim.mundo.setores.values()) if (Math.abs(v.x0 - s.x0) <= 128 && Math.abs(v.z0 - s.z0) <= 128) for (const p of v.predios) { const g = this.rotas.get(p); if (g) g.rever = true; else this.rotas.delete(p); } suja(); }), e.em('setor:saiu', suja)]; this.rotas = new WeakMap(); this.andam = new WeakMap(); this.barra = new Barreiras(sim.mundo); this.sujo = true;
  }
  desligar() { for (const f of this.solta) f(); this.solta = []; this.#tirar(); this.sim = null; }
  #tirar() { this.fios?.tirar(); this.fios = null; if (this.malha) { this.raiz.remove(this.malha); this.malha.geometry.dispose(); this.malha = null; } }
  quadro(dt) { if (this.depois > 0 && (this.depois -= dt) <= 0) this.sujo = true; if (!this.sim || !this.sujo || (this.calma -= dt) > 0) return; this.calma = 0.4; this.sujo = false; this.#montar(); }
  y(x, z, k, padrao) { const y = this.sim.mundo.altura(Math.floor(x), Math.floor(z), k); return Number.isFinite(y) ? y : padrao; }
  /** Largado no chão, com uma barriga para o lado; de altura para altura, frouxo no ar. */
  #puxar(m, a, b, r, op, dura) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (!(d > 0.2) || d > 60) return; const ar = dura || Math.abs(a.y - b.y) > 0.8 || a.ar, n = Math.max(2, Math.min(40, Math.ceil(d / (ar ? 1.4 : 0.8)))); const px = -dz / d, pz = dx / d, pts = []; let ant = null;
    for (let i = 0; i <= n; i++) { const q = i / n, torto = ar ? 0 : Math.sin(q * Math.PI) * Math.sin(q * 9 + d) * Math.min(0.5, d * 0.05); const x = a.x + dx * q + px * torto - this.ox, z = a.z + dz * q + pz * torto - this.oz; const reto = a.y + (b.y - a.y) * q; const y = ar ? reto - (dura ? 0 : 4 * q * (1 - q) * Math.min(0.9, d * 0.04)) : this.y(a.x + dx * q, a.z + dz * q, a.k, reto) + r; const p = [x, y, z]; if (op.fino) pts.push(p); else if (ant) m.vara(ant, p, r, op); ant = p; } if (op.fino) this.fita.por(pts, r);
  }
  /** Caminho do gato, guardado por casa. Procura em fatias de uns poucos ms; enquanto falta, volta a montar daqui a pouco. */
  #caminho(p, postes) {
    const ja = this.rotas.get(p); if (ja === null) return null; const vale = ja && !ja.o.quebrada && this.sim.mundo.objetos.get(ja.o.id) === ja.o ? ja : null; if (vale && !vale.rever) return vale; /* poste caído ou setor novo ao lado: procura outro, e o fio de antes fica até achar */ if (this.fatias-- <= 0) { this.sujo = true; return vale; } let anda = this.andam.get(p); if (!anda) this.andam.set(p, (anda = {})); const g = gatoDaCasa(this.sim.mundo, this.barra, p, postes, anda); if (g === undefined) { this.sujo = true; return vale; } this.andam.delete(p); this.rotas.set(p, g); return g;
  }
  /** Gato: a casa que se ligou direto no poste, sem relógio nem disjuntor. O fio desce torto até a beira do telhado. */
  #gatos(m) {
    const { sim } = this, E = sim.energia, postes = []; let n = 0; this.fatias = 2; for (const o of sim.mundo.objetos.values()) if ((o.tipo === 'poste' || o.tipo === 'poste_madeira') && !o.quebrada) postes.push(o); if (!postes.length) return false;
    for (const s of sim.mundo.setores.values()) for (const p of s.predios) { if (n >= 90) return true; if (!Number.isFinite(p.base) || !E.casa(p).ponte) continue; const g = this.#caminho(p, postes); if (!g) continue; if (g.pau) { const x = g.b.x - this.ox, z = g.b.z - this.oz; m.vara([x, g.pe - 0.05, z], [x + 0.03, g.b.y + 0.12, z - 0.02], 0.035, PAU); } const abre = g.pau ? 0 : 0.3; for (let i = 0; i < 2; i++) this.#puxar(m, { x: g.a.x + i * 0.08, z: g.a.z, k: 0, y: g.a.y - i * 0.25, ar: true }, { x: g.b.x + i * abre * g.lx, z: g.b.z + i * abre * g.lz, k: 0, y: g.b.y - (g.pau ? i * 0.1 : 0) }, 0.012, FIO); n++; }
    return n > 0;
  }
  #montar() {
    this.#tirar(); this.fita = new Fita(); const { sim } = this, m = new Molde(), M = sim.mundo, E = sim.energia; let tem = false; const j = sim.jogador; this.ox = Math.round(j.x); this.oz = Math.round(j.z);
    const de = (o, alto) => { const c = M.centro(o); return { x: c.x, z: c.z, k: o.k, y: this.y(o.x, o.z, o.k, c.y || 0) + alto }; };
    for (const f of E.fontes.values()) { const c = f.obj.cabo; if (!c || !Number.isFinite(c.x)) continue; const a = de(f.obj, 0.02); this.#puxar(m, a, { x: c.x + 0.5, z: c.z + 0.5, k: c.k, y: this.y(c.x, c.z, c.k, a.y) + 0.02 }, 0.018, LARANJA); tem = true; }
    for (const c of Object.values(E.casas)) { const v = c.vem; if (!v) continue; const a = { x: v.dx + 0.5, z: v.dz + 0.5, k: v.dk, y: this.y(v.dx, v.dz, v.dk, NaN) + 2.5, ar: true }, b = { x: v.x + 0.5, z: v.z + 0.5, k: v.k, y: this.y(v.x, v.z, v.k, NaN) + 2.5 }; if (!Number.isFinite(a.y + b.y)) continue; this.#puxar(m, a, b, 0.014, FIO); tem = true; }
    for (const o of sim.agua.caixas.values()) { const d = o.mangueira && M.objetos.get(o.mangueira.id); if (!d) continue; const cano = !!o.mangueira.cano, a = de(o, 0.15), b = de(d, Math.min(1, (sim.dados.moveis[d.tipo].alto || 1) * 0.9)); this.#puxar(m, a, b, cano ? 0.03 : 0.02, cano ? CANO : MANGUEIRA, cano); tem = true; }
    if (this.#gatos(m)) tem = true;
    if (!this.fita.vazia) this.fios = pendurar(this.fita, this.ox, this.oz, null); if (!tem || !m.pos.length) return; const g = m.geometria(); this.malha = new T.Mesh(g, material({})); this.malha.position.set(this.ox, 0, this.oz); this.malha.castShadow = false; this.malha.receiveShadow = true; this.raiz.add(this.malha);
  }
}
