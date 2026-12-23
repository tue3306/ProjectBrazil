// O que está pendurado para secar ou defumar: manta de carne, peixe aberto, erva. Some quando se recolhe.
import * as T from '/assets/three/three.module.js';
import { material } from './material.js';
import { Molde } from './pecas.js';
const LONGE = 40;
export class Varais {
  constructor(raiz) { this.raiz = new T.Group(); this.raiz.name = 'varais'; raiz.add(this.raiz); this.malhas = new Map(); this.sim = null; this.solta = []; this.sujos = new Set(); this.falta = 0; }
  async preparar() {}
  opcoes() {}
  ligar(sim) {
    this.desligar(); this.sim = sim; const e = sim.eventos, olha = (o) => { if (o && (o.penduradas?.length || this.malhas.has(o.id))) this.sujos.add(o.id); }; for (const o of sim.mundo.objetos.values()) olha(o);
    this.solta = [e.em('objeto:novo', ({ obj }) => olha(obj)), e.em('objeto:mudou', ({ obj }) => olha(obj)), e.em('objeto:saiu', ({ obj }) => olha(obj)), e.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) olha(sim.mundo.objetos.get(id)); }), e.em('setor:saiu', () => { for (const id of this.malhas.keys()) this.sujos.add(id); })];
  }
  desligar() { for (const f of this.solta) f(); this.solta = []; for (const id of [...this.malhas.keys()]) this.#tirar(id); this.sujos.clear(); this.sim = null; }
  #tirar(id) { const m = this.malhas.get(id); if (m) { this.raiz.remove(m.malha); m.malha.geometry.dispose(); this.malhas.delete(id); } }
  quadro(dt, alfa, vista) { if (!this.sim || (this.falta -= dt) > 0) return; this.falta = 0.3; for (const id of this.sujos) this.#montar(id); this.sujos.clear(); const c = vista.centro; for (const m of this.malhas.values()) m.malha.visible = Math.hypot(m.x - c.x, m.z - c.z) < LONGE && vista.ve(Math.floor(m.x), Math.floor(m.z), m.k) > 0.05; }
  #montar(id) {
    const M = this.sim.mundo, o = M.objetos.get(id), l = o?.penduradas; if (!l?.length) { this.#tirar(id); return; } const marca = l.map((h) => `${h.item.tipo}${Math.round((h.item.qtd ?? 1) * 2)}${Math.round((h.parte || 0) * 4)}`).join(); const tem = this.malhas.get(id); if (tem?.marca === marca && tem.ox === o.x && tem.oz === o.z) return; this.#tirar(id);
    const c = M.centro(o), y = M.altura(o.x, o.z, o.k); if (!Number.isFinite(y)) return; const [w, d] = M.tamanho(o), D = this.sim.dados, alto = (D.moveis[o.tipo].alto || 1.6) * 0.93, longo = Math.max(w, d) - 0.5, m = new Molde(); let pedacos = []; for (const h of l) for (let i = 0; i < Math.min(5, Math.max(1, Math.ceil(h.item.qtd ?? 1))); i++) pedacos.push(h.item); pedacos = pedacos.slice(0, 12);
    pedacos.forEach((item, i) => { const e = D.itens[item.tipo].etiquetas || [], n = ((i * 7 + 3) % 5) / 5, s = (i + 0.5) / pedacos.length - 0.5, alt = 0.32 + n * 0.16, peixe = e.includes('peixe'), carne = e.includes('carne') || e.includes('proteina'); const cor = peixe ? ['#8b8a80', '#7a6f5c'][i % 2] : carne ? ['#6d2f26', '#7a3a2c', '#5a2a22'][i % 3] : ['#6b7046', '#8a7a4a'][i % 2]; const p = w >= d ? [s * longo, 0, 0] : [0, 0, s * longo]; const op = { cor, sup: 'pano', ry: (w >= d ? 0 : Math.PI / 2) + (n - 0.5) * 0.5, rz: (n - 0.5) * 0.14 };
      m.caixa(peixe ? 0.15 : 0.2, alt, 0.022, p[0], alto - alt / 2, p[2], op); m.caixa(peixe ? 0.09 : 0.14, alt * 0.3, 0.02, p[0], alto - alt * 1.1, p[2], op); m.vara([p[0], alto - 0.02, p[2]], [p[0], alto + 0.03, p[2]], 0.006, { cor: '#8c877a', sup: 'pano', lados: 3 }); });
    const malha = new T.Mesh(m.geometria(), material({})); malha.position.set(c.x, y, c.z); malha.castShadow = true; malha.receiveShadow = true; this.raiz.add(malha); this.malhas.set(id, { malha, marca, x: c.x, z: c.z, k: o.k, ox: o.x, oz: o.z });
  }
}
