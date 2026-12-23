// Fiação da rua: cabos frouxos de poste a poste, ramal que chega na casa e tênis pendurado. Uma malha por bloco de 64 m. Quem decide por onde o fio passa é world/fiacao.js.
import * as T from '/assets/three/three.module.js';
import { material } from './material.js';
import { Molde } from './pecas.js';
import { Fita, pendurar, ralar } from './fio_fino.js';
import { Traco, POSTES, pontoDoPoste, ALCANCE as ALC } from '../world/fiacao.js';
const BL = 64, TAM = 128;
export class Fiacao {
  constructor(raiz) { this.raiz = new T.Group(); this.raiz.name = 'fiacao'; raiz.add(this.raiz); this.malhas = new Map(); this.sujos = new Set(); }
  ligar(sim) {
    this.desligar(); this.sim = sim; this.postes = new Map(); this.traco = new Traco(sim.mundo); this.velho = true; const e = sim.eventos; const por = (o) => { if (!POSTES.has(o.tipo) || o.quebrada) return; const c = sim.mundo.centro(o); this.postes.set(o.id, pontoDoPoste(o, c)); this.#suja(c.x, c.z); }; for (const o of sim.mundo.objetos.values()) por(o);
    const tira = (id) => { const p = this.postes.get(id); if (p) { this.postes.delete(id); this.#suja(p.x, p.z); } };
    this.soltar = [e.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) { const o = sim.mundo.objetos.get(id); if (o) por(o); } for (const p of this.postes.values()) if (p.x > setor.x0 - ALC && p.x < setor.x0 + TAM + ALC && p.z > setor.z0 - ALC && p.z < setor.z0 + TAM + ALC) this.sujos.add(`${Math.floor(p.x / BL)},${Math.floor(p.z / BL)}`); this.velho = true; this.calma = 0.5; }), e.em('setor:saiu', () => { for (const id of [...this.postes.keys()]) if (!sim.mundo.objetos.has(id)) tira(id); }), e.em('objeto:novo', ({ obj }) => por(obj)), e.em('objeto:saiu', ({ obj }) => tira(obj.id)), e.em('objeto:mudou', ({ obj, campos }) => { if ('quebrada' in campos && obj.quebrada) tira(obj.id); })];
  }
  desligar() { for (const f of this.soltar || []) f(); this.soltar = null; for (const c of [...this.malhas.keys()]) this.#tirar(c); this.sujos.clear(); this.sim = this.traco = this.obra = null; }
  opcoes() {}
  #tirar(c) { const v = this.malhas.get(c); if (!v) return; this.malhas.delete(c); v.fios?.tirar(); if (v.pecas) { this.raiz.remove(v.pecas); v.pecas.geometry.dispose(); } }
  #suja(x, z) { for (const a of [x - ALC, x, x + ALC]) for (const b of [z - ALC, z, z + ALC]) this.sujos.add(`${Math.floor(a / BL)},${Math.floor(b / BL)}`); this.velho = true; this.calma = 0.5; }
  quadro(dt, alfa, vista) { if (!this.sim) return; const perto = ralar(vista.metros); if (perto !== this.perto) { this.perto = perto; for (const m of this.malhas.values()) m.fios?.sombra(perto); } if (!this.sujos.size && !this.obra) return; this.calma -= dt; if (this.calma > 0) return; if (this.velho) { this.traco.esquecer([...this.postes.values()]); this.velho = false; if (this.obra) { this.sujos.add(this.obra.c); this.obra = null; } } if (this.obra) return this.#seguir(); let c = null, d = 1e9; for (const s of this.sujos) { const [a, b] = s.split(',').map(Number); const q = ((a + 0.5) * BL - vista.centro.x) ** 2 + ((b + 0.5) * BL - vista.centro.z) ** 2; if (q < d) { d = q; c = s; } } this.sujos.delete(c); this.#montar(c); }
  /** Um bloco por vez, em fatias de 3 ms: procurar passagem entre casas custa, e o quadro não pode engasgar. A malha velha só sai quando a nova está pronta. */
  #montar(c) {
    const [bx, bz] = c.split(',').map(Number); this.obra = { c, ox: bx * BL, oz: bz * BL, m: new Molde(), fita: new Fita(), tem: false, fila: this.traco.postes.filter((a) => Math.floor(a.x / BL) === bx && Math.floor(a.z / BL) === bz) }; this.#seguir();
  }
  #seguir() {
    const o = this.obra, { c, m, ox, oz } = o, ate = performance.now() + 3; while (o.fila.length) { const a = o.fila.pop(); for (const q of this.traco.doPoste(a)) { this.#vao(m, q, ox, oz); o.tem = true; } for (const r of this.traco.ramais(a)) { this.#ramal(m, r, ox, oz); o.tem = true; } if (performance.now() > ate) break; } if (o.fila.length) return; if (o.tem && !o.fechar) { o.fechar = true; return; } /* a malha se monta sozinha num quadro */
    this.obra = null; this.#tirar(c); if (!o.tem) return; const f = { fios: null, pecas: null }; if (!o.fita.vazia) { f.fios = pendurar(o.fita, ox, oz, this.raiz); f.fios.sombra(!!this.perto); } if (m.pos.length) { const q = (f.pecas = new T.Mesh(m.geometria(), material({}))); q.position.set(ox, 0, oz); q.updateMatrix(); q.matrixAutoUpdate = false; this.raiz.add(q); } this.malhas.set(c, f);
  }
  #vao(m, { alta, baixa, n }, ox, oz) {
    const { fita } = this.obra; for (const l of alta) fita.por(l, 0.011, ox, oz); for (const l of baixa) fita.por(l, 0.017, ox, oz);
    if (baixa.length && n > 0.55 && n < 0.8) { const l = baixa[1], [px, y, pz] = l[Math.max(1, Math.min(l.length - 2, Math.round(l.length * (0.3 + n * 0.4))))], x = px - ox, z = pz - oz; for (const s of [-1, 1]) { m.vara([x, y, z], [x + s * 0.07, y - 0.42, z + s * 0.03], 0.005, { cor: '#8c877a', sup: 'pano', lados: 3 }); m.caixa(0.09, 0.08, 0.24, x + s * 0.08, y - 0.48, z + s * 0.04, { cor: '#6d6a66', sup: 'pano', raio: 0.03, rx: 0.9, ry: s }); } }
  }
  /** Ramal: dois cabos finos até o suporte de ferro na parede, com o isolador de louça na ponta. */
  #ramal(m, { cabos, x, y, z, nx, nz }, ox, oz) { for (const l of cabos) this.obra.fita.por(l, 0.012, ox, oz); const a = x - ox, b = z - oz; m.vara([a, y, b], [a + nx * 0.27, y - 0.02, b + nz * 0.27], 0.018, { cor: '#5b4a3e', sup: 'metal_enferrujado', lados: 5 }); m.vara([a + nx * 0.05, y - 0.02, b + nz * 0.05], [a + nx * 0.27, y - 0.24, b + nz * 0.27], 0.012, { cor: '#5b4a3e', sup: 'metal_enferrujado', lados: 4 }); m.caixa(0.075, 0.1, 0.075, a, y + 0.02, b, { cor: '#c9bfa8', sup: 'ceramica', raio: 0.02 }); }
}
