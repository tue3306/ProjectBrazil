// O que se mexe no aeroporto e só existe na tela: os bastões vermelhos do sinaleiro (balançam, cruzam, apontam), o clarão das luzes da pista, as malas que dão a volta no carrossel e na esteira, a espuma dos bombeiros.
// Só lê sim.aeroporto; longe de lá não custa nada.
import * as T from '/assets/three/three.module.js';
import { material } from './material.js';
import { TEMPO } from './tempo.js';
import { Molde } from './pecas.js';
import { Particulas, Lote, FORMA, juntar, materialTingido } from './_particulas.js';
import { MODELOS } from './modelos/aviacao_terminal.js';
const r = Math.random, vai = (n) => (r() - 0.5) * 2 * n, M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), UM = new T.Vector3(1, 1, 1), CIMA = new T.Vector3(0, 1, 0), D = new T.Vector3();
/** Clarões somados à imagem, um ponto por luz: tamanho em metros, cor e força. */
const VS = 'attribute vec4 onde; attribute vec4 tinta; varying vec2 u; varying vec4 c; void main(){ u=uv*2.-1.; c=tinta; vec4 p=viewMatrix*vec4(onde.xyz,1.); p.xy+=position.xy*onde.w; p.z+=.35; gl_Position=projectionMatrix*p; }';
const FS = 'varying vec2 u; varying vec4 c; void main(){ float d=length(u); if(d>1.) discard; float a=pow(1.-d,2.4)*.8+smoothstep(.16,.05,d)*1.4; gl_FragColor=vec4(c.rgb*a*c.a,1.); }';
class Claroes {
  constructor(raiz, max) { const b = new T.PlaneGeometry(2, 2), g = (this.g = new T.InstancedBufferGeometry()); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); for (const n of ['onde', 'tinta']) { this[n] = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); this[n].setUsage(T.DynamicDrawUsage); g.setAttribute(n, this[n]); } this.max = max; this.n = 0; g.instanceCount = 0; this.m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); this.m.frustumCulled = false; this.m.renderOrder = 8; this.m.visible = false; raiz.add(this.m); }
  comecar() { this.n = 0; }
  por(x, y, z, t, cr, cg, cb, a) { if (this.n >= this.max) return; const i = this.n++ * 4; this.onde.array.set([x, y, z, t], i); this.tinta.array.set([cr, cg, cb, a], i); }
  fim() { this.g.instanceCount = this.n; this.m.visible = this.n > 0; if (this.n) this.onde.needsUpdate = this.tinta.needsUpdate = true; }
}
const bastao = () => { const m = new Molde(); m.tubo(0.022, 0.024, 0.15, 0, 0.075, 0, { cor: '#1b1d1f', sup: 'plastico', lados: 8 }); m.tubo(0.019, 0.026, 0.42, 0, 0.36, 0, { cor: '#ff2a18', sup: 'plastico', lados: 8, brilho: 2.6 }); m.bola(0.021, 0, 0.57, 0, { cor: '#ff5a3a', sup: 'plastico', lados: 8, brilho: 2.6 }); return m; };
/** Onde fica cada mão e para onde o bastão aponta, por fase: [lado, alto, frente, inclinação para o lado, para a frente]. */
const GESTO = { aceno: (t, l) => { const q = Math.sin(t * 3.4) * 0.6; return [l * (0.5 + q * 0.08), 1.62 + q * 0.12, 0.16, l * (0.55 - q), 0.25]; }, cruza: (_, l) => [l * 0.07, 1.98, 0.1, -l * 0.82, 0.05], apito: (_, l) => [l * 0.34, 1.3, 0.2, l * 0.3, 0.3], aponta: (_, l) => [l * 0.16, 1.34, 0.56, l * 0.05, 1.5] };
export class Aeroporto {
  constructor(raiz) { this.g = new T.Group(); this.g.name = 'aeroporto'; raiz.add(this.g); this.sim = null; this.t = 0; this.menos = 1; this.mostra = 0; }
  async preparar() { this.mat = materialTingido(material({ a: 'tingido' })); this.claro = new Claroes(this.g, 160); this.po = new Particulas(this.g, 420, 'espuma'); this.bastoes = new Lote(this.g, juntar([[bastao(), 0]]), this.mat, { cap: 2, sombra: false }); this.malas = [1, 2, 4, 7].map((v) => new Lote(this.g, juntar([[MODELOS.mala_fechada(v), 0]]), this.mat, { cap: 4 })); }
  opcoes(o = {}) { this.menos = o.desempenho === 'leve' ? 0.4 : o.desempenho === 'medio' ? 0.7 : 1; }
  ligar(sim) { this.desligar(); this.sim = sim; this.car = null; }
  desligar() { this.sim = null; if (!this.claro) return; this.#nada(); }
  #nada() { for (const l of [this.claro, this.bastoes, ...this.malas]) { l.comecar(); l.fim(); } this.po.limpar(); this.mostra = 0; }
  quadro(dt, alfa, vista) {
    const a = this.sim?.aeroporto; if (!a?.ativo || !a.perto) { if (this.mostra) this.#nada(); return; } this.mostra = 1; const anda = this.sim.pausado ? 0 : Math.min(dt, 0.1); this.t += anda; for (const l of [this.claro, this.bastoes, ...this.malas]) l.comecar();
    const s = a.sinaleiro.s; if (s?.vivo && a.sinaleiro.fase) this.#sinal(s, a.sinaleiro.fase, alfa); this.#pista(a.forca, vista); if (a.saguao.anda > 0) this.#malas(vista); if (a.saguao.poca) this.#espuma(a.saguao.poca, anda, vista); for (const l of [this.claro, this.bastoes, ...this.malas]) l.fim(); this.po.quadro(anda, vista.centro.y);
  }
  #sinal(s, fase, alfa) {
    const x = (s.xa ?? s.x) + (s.x - (s.xa ?? s.x)) * alfa, z = (s.za ?? s.z) + (s.z - (s.za ?? s.z)) * alfa, sn = Math.sin(s.ang), cs = Math.cos(s.ang), noite = 0.35 + 0.65 * TEMPO.noite, passo = GESTO[fase] || GESTO.aceno;
    for (const l of [-1, 1]) { const [la, al, fr, inc, tomba] = passo(this.t, l); P.set(x + cs * la + sn * fr, s.y + al, z - sn * la + cs * fr); Q.setFromEuler(E.set(tomba, s.ang, -inc, 'YXZ')); M.compose(P, Q, UM); this.bastoes.por(M); D.copy(CIMA).multiplyScalar(0.36).applyQuaternion(Q).add(P); this.claro.por(D.x, D.y, D.z, 0.62, 1, 0.13, 0.06, 0.95 * noite); this.claro.por(D.x, D.y, D.z, 2.3, 1, 0.1, 0.04, 0.16 * noite); }
  }
  #pista(f, vista) { if (!f.viva('pista') || !f.fogos.size) return; const c = vista.centro, raio = vista.raio + 6, noite = 0.25 + 0.75 * TEMPO.noite, m = this.sim.mundo; for (const o of f.fogos.values()) { if (Math.abs(o.x - c.x) > raio || Math.abs(o.z - c.z) > raio) continue; const y = m.altura(o.x, o.z, 0); if (!Number.isFinite(y)) continue; const v = (o.variante || 0) % 4, cor = v === 1 ? [0.1, 1, 0.35] : v === 2 ? [1, 0.12, 0.08] : v === 3 ? [0.16, 0.36, 1] : [1, 0.86, 0.6]; this.claro.por(o.x + 0.5, y + 0.34, o.z + 0.5, 1.7, ...cor, 0.62 * noite); this.claro.por(o.x + 0.5, y + 0.34, o.z + 0.5, 5, ...cor, 0.07 * noite); } }
  /** A volta do carrossel que ainda anda: um trilho de cantos redondos, malas em fila. */
  #malas(vista) {
    if (!this.car || this.sim.mundo.objetos.get(this.car.id) !== this.car) { this.car = null; for (const o of this.sim.mundo.objetosPerto(vista.centro.x, vista.centro.z, vista.raio + 10, 0)) if (o.carrossel) { this.car = o; break; } if (!this.car) return; } const o = this.car, y = this.sim.mundo.altura(o.x, o.z, 0); if (!Number.isFinite(y)) return; const cx = o.x + 2, cz = o.z + 5, R = 1.32, reta = 5.6, volta = 2 * reta + 2 * Math.PI * R;
    for (let i = 0; i < 9; i++) { let u = (this.t * 0.55 + (i * volta) / 9 + (i % 3) * 0.35) % volta, x, z, ang; if (u < reta) { x = R; z = u - reta / 2; ang = 0; } else if ((u -= reta) < Math.PI * R) { const b = u / R; x = Math.cos(b) * R; z = reta / 2 + Math.sin(b) * R; ang = -b; } else if ((u -= Math.PI * R) < reta) { x = -R; z = reta / 2 - u; ang = Math.PI; } else { const b = (u - reta) / R; x = -Math.cos(b) * R; z = -reta / 2 - Math.sin(b) * R; ang = Math.PI - b; } M.compose(P.set(cx + x, y + 0.56, cz + z), Q.setFromEuler(E.set(0, ang + (i * 1.7) % 0.9, 0)), UM); this.malas[i % this.malas.length].por(M, 1, 1, 1, 0, 0, 0.3); }
  }
  #espuma(p, dt, vista) { const n = 60 * dt * this.menos; for (let i = 0; i < n; i++) { if (i + 1 > n && r() > n - i) break; const a = r() * 6.28, d = Math.sqrt(r()) * p.r, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; this.po.soltar(x, vista.centro.y + 0.1 + r() * 0.3, z, vai(0.15), 0.05 + r() * 0.12, vai(0.15), 3.2 + r() * 2, 0.55, 1.15, 0.78, 0.82, 0.84, 0.85, FORMA.nuvem, 0, 2.4); } }
}
