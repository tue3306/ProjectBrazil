// O C4 aceso preso na porta (sim/portas_forcar.js, lista cargas). Usa o mesmo desenho do item carga_porta, de pé na folha, do lado de quem o prendeu.
// Só lê a simulação. Uma camada como as outras: preparar, ligar, quadro, desligar.
import * as T from '/assets/three/three.module.js';
import { material } from './material.js';
import { geoDoItem } from './modelos/itens.js';
import { modeloDe } from './modelos/indice.js';
/** Altura do meio da carga; na blindada fica abaixo do volante. */
const alturaEm = (tipo) => (tipo === 'porta_blindada' ? 0.66 : 1.12), LADO_ANG = [Math.PI, Math.PI / 2, 0, -Math.PI / 2], raio = new T.Raycaster(), faces = new Map();

/** Distância do meio do vão até a face da folha, de cada lado (+1 e -1), na altura da carga. */
function face(o, lado) {
  const chave = `${o.tipo}|${o.variante ?? 0}|${lado}`; let d = faces.get(chave); if (d !== undefined) return d; d = 0; const alto = alturaEm(o.tipo);
  for (const p of modeloDe(o.tipo, o.variante ?? 0) || []) { const malha = new T.Mesh(p.geo, new T.MeshBasicMaterial({ side: T.DoubleSide })); for (const x of [-0.07, 0, 0.07]) for (const y of [-0.08, 0, 0.08]) { raio.set(new T.Vector3(x, alto + y, lado), new T.Vector3(0, 0, -lado)); raio.far = 1; const b = raio.intersectObject(malha, false)[0]; if (b) d = Math.max(d, b.point.z * lado); } malha.material.dispose(); }
  d = d || 0.03; faces.set(chave, d); return d;
}

export class CargaPresa {
  constructor(raiz) { this.raiz = new T.Group(); this.raiz.name = 'carga_presa'; raiz.add(this.raiz); this.malhas = new Map(); this.sim = null; }
  async preparar() {}
  ligar(sim) { this.desligar(); this.sim = sim; }
  desligar() { for (const id of [...this.malhas.keys()]) this.#tirar(id); this.sim = null; }
  #tirar(id) { this.raiz.remove(this.malhas.get(id).malha); this.malhas.delete(id); } // a geometria é a guardada do item: não se joga fora
  #por(q, o) {
    const j = this.sim.jogador, ang = LADO_ANG[o.lado ?? 2], nx = Math.sin(ang), nz = Math.cos(ang), lado = (j.x - q.x) * nx + (j.z - q.z) * nz < 0 ? -1 : 1, malha = new T.Mesh(geoDoItem('carga_porta'), material({})); malha.castShadow = malha.receiveShadow = true; this.raiz.add(malha); const f = { malha, lado, nx, nz, ang, aberta: null }; this.malhas.set(q.obj, f); return f;
  }
  quadro(dt, alfa, vista) {
    const { sim } = this, l = sim?.forcar?.cargas; if (!l || (!l.length && !this.malhas.size)) return; const M = sim.mundo, vale = new Set();
    for (const q of l) {
      const o = M.objetos.get(q.obj); if (!o) continue; vale.add(q.obj); const f = this.malhas.get(q.obj) || this.#por(q, o), solta = !!(o.aberta || o.quebrada);
      if (f.aberta !== solta) { f.aberta = solta; const y = M.altura(o.x, o.z, o.k) || 0, d = solta ? 0.28 : face(o, f.lado), m = f.malha; m.position.set(q.x + f.nx * f.lado * d, y + (solta ? 0.005 : alturaEm(o.tipo)), q.z + f.nz * f.lado * d); m.rotation.set(solta ? 0 : Math.PI / 2, f.ang + (f.lado < 0 ? Math.PI : 0), 0, 'YXZ'); } // porta aberta ou caída: a carga fica no chão do vão
      const cx = Math.floor(q.x + f.nx * f.lado * 0.4), cz = Math.floor(q.z + f.nz * f.lado * 0.4); f.malha.visible = q.k === sim.jogador.k && vista.ve(cx, cz, q.k) > 0.05;
    }
    for (const id of [...this.malhas.keys()]) if (!vale.has(id)) this.#tirar(id);
  }
}
