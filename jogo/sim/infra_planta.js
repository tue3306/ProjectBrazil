// Por onde passa ar, luz e fumaça em cada cômodo: janelas, portas, vãos, cobogós e escadas. Monta uma vez e refaz só quando a obra muda.
import { DX, DZ, OPOSTO, PAREDE } from '../world/tabelas.js';
import { NADA } from '../world/mundo.js';
const { janela: JANELA, porta: PORTA, portao: PORTAO, vao: VAO, cobogo: COBOGO, grade: GRADE, vidro: VIDRO, mureta: MURETA, guarda_corpo: GUARDA, cerca: CERCA, quebrada: QUEBRADA, zinco: ZINCO } = PAREDE;
/** Cômodos sem parede de verdade: para quem está ao lado, valem como rua coberta. */
export const ABERTOS = new Set(['varanda', 'pilotis', 'quadra']);
const AR = { [VAO]: 1, [COBOGO]: 0.45, [GRADE]: 1, [MURETA]: 1, [GUARDA]: 1, [CERCA]: 1, [QUEBRADA]: 1, 0: 1, [VIDRO]: 0, [ZINCO]: 0 };

export class PlantaDeAr {
  constructor(sim) {
    this.sim = sim; this.feitas = new Map(); this.escadas = new Map(); const e = sim.eventos;
    e.em('celula:mudou', ({ x, z, k }) => { this.soltarEm(x, z, k); for (let l = 0; l < 4; l++) this.soltarEm(x + DX[l], z + DZ[l], k); });
    const vaos = ({ obj }) => { if (obj.lado === undefined) return; this.soltarEm(obj.x, obj.z, obj.k); this.soltarEm(obj.x + DX[obj.lado], obj.z + DZ[obj.lado], obj.k); };
    e.em('objeto:novo', vaos); e.em('objeto:saiu', vaos);
    e.em('setor:entrou', ({ setor }) => { for (const p of setor.pontos) if (p.tipo === 'escada') this.#escada(p); });
    e.em('setor:saiu', ({ setor }) => { for (const c of setor.comodos) if (c) { this.feitas.delete(c.id); this.escadas.delete(c.id); } });
  }
  #escada(p) { const m = this.sim.mundo, a = m.comodo(p.x, p.z, p.k), b = m.comodo(p.x + DX[p.lado] * 3, p.z + DZ[p.lado] * 3, p.k + 1) || m.comodo(p.x + DX[p.lado] * 2, p.z + DZ[p.lado] * 2, p.k + 1); if (!a && !b) return; const por = (c, o, sobe) => { if (!c) return; let l = this.escadas.get(c.id); if (!l) this.escadas.set(c.id, (l = [])); l.push({ comodo: o, sobe }); this.feitas.delete(c.id); }; por(a, b, true); por(b, a, false); }
  soltarEm(x, z, k) { const c = this.sim.mundo.comodo(x, z, k); if (c) this.feitas.delete(c.id); }
  /** { c, celulas: [x, z, ...], vaos: [{ x, z, k, lado, tipo, obj, viz (cômodo ou null), fora, coberto }], lados (quantas faces dão para fora), topo (sem andar em cima), escadas } */
  de(c) {
    let p = this.feitas.get(c.id); if (p) return p; const m = this.sim.mundo, k = c.k; p = { c, celulas: [], vaos: [], lados: 0, topo: false, escadas: this.escadas.get(c.id) || [], volume: 1 }; const faces = [0, 0, 0, 0]; let semTeto = 0;
    for (let z = c.z0; z < c.z1; z++) for (let x = c.x0; x < c.x1; x++) {
      if (m.comodo(x, z, k) !== c) continue; p.celulas.push(x, z); if (!m.comodo(x, z, k + 1)) semTeto++; const h = m.altura(x, z, k);
      for (let l = 0; l < 4; l++) {
        const xn = x + DX[l], zn = z + DZ[l], kn = m.camadaPerto(xn, zn, h); const viz = kn === NADA ? null : m.comodo(xn, zn, kn); if (viz === c) continue;
        let tipo = m.parede(x, z, k, l); if (!tipo && kn !== NADA) tipo = m.parede(xn, zn, kn, OPOSTO[l]); const obj = tipo === JANELA || tipo === PORTA || tipo === PORTAO ? m.abertura(x, z, k, l) : null;
        if (!(tipo in AR) && !obj && tipo !== JANELA && tipo !== PORTA && tipo !== PORTAO) continue;
        const rua = !viz || ABERTOS.has(viz.tipo); p.vaos.push({ x, z, k, lado: l, tipo, obj, viz: rua ? null : viz, fora: rua, coberto: rua && kn !== NADA && m.coberto(xn, zn, kn) }); if (rua && !faces[l]) { faces[l] = 1; p.lados++; }
      }
    }
    const n = p.celulas.length / 2; p.topo = n > 0 && semTeto >= n * 0.5; p.volume = Math.max(4, n) * 2.7; this.feitas.set(c.id, p); return p;
  }
  /** Quanto ar passa por este vão, 0 a 1. */
  ar(v) {
    const o = v.obj; if (v.tipo === JANELA) { if (!o) return 0.8; const t = 1 - (o.tabuas || 0) * 0.24; return (o.quebrada ? t : o.aberta ? t * (o.cortina ? 0.6 : 0.9) : 0.04) * (o.vedada ? 0.1 : 1); }
    if (v.tipo === PORTA || v.tipo === PORTAO) { if (!o || o.quebrada || o.aberta) return 1; return (this.sim.dados.moveis[o.tipo].vaza ? 0.55 : 0.05) * (o.vedada ? 0.1 : 1); } return AR[v.tipo] ?? 0;
  }
  /** Quanta luz passa por este vão, 0 a 1. b: balance.luz.janela */
  luz(v, b) {
    const o = v.obj; if (v.tipo === JANELA) { if (!o) return b.aberta; let q = o.quebrada || o.aberta || o.tipo === 'janela_grade' ? b.aberta : o.tipo === 'janela_madeira' ? b.madeira_fechada : b.vidro; if (o.tipo === 'basculante') q *= 0.45; if (o.cortina) q *= b.cortina; return q * Math.max(0, 1 - (o.tabuas || 0) * b.tabua) * (v.coberto ? 0.5 : 1); }
    if (v.tipo === PORTA || v.tipo === PORTAO) { if (!o || o.quebrada || o.aberta) return v.coberto ? 0.55 : 1; return o.tipo === 'porta_vidro' ? b.vidro * 0.8 : this.sim.dados.moveis[o.tipo].vaza ? b.grade * 0.6 : 0.02; }
    if (v.tipo === COBOGO) return b.cobogo; if (v.tipo === ZINCO) return 0; if (v.tipo === VIDRO) return b.vidro; return v.coberto ? 0.6 : b.grade;
  }
  /** Meio do vão, do lado de dentro. */
  meio(v) { return { x: v.x + 0.5 + DX[v.lado] * 0.5, z: v.z + 0.5 + DZ[v.lado] * 0.5 }; }
}
