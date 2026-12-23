// O que o equipamento de tropa faz na tela: nuvem que tapa de verdade, jato de pimenta, faísca no escudo, estalo da arma de choque e o clarão da granada.
import * as T from '/assets/three/three.module.js';
import { Particulas, FORMA } from './_particulas.js';
const R = Math.random, entre = (a, b) => a + R() * (b - a);
/** O estouro de luz: brilho somado por cima da cena, sem cortar no chão. uT vai de 0 a 1. */
function estouro() {
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false, blending: T.AdditiveBlending, uniforms: { uT: { value: 1 }, uGiro: { value: 0 }, uForca: { value: 1 } },
    vertexShader: 'varying vec2 q; void main(){ q=position.xy; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*7.5; gl_Position=projectionMatrix*c; }',
    fragmentShader: 'varying vec2 q; uniform float uT,uGiro,uForca; void main(){ float d=length(q), a=atan(q.y,q.x)+uGiro; float raio=pow(.5+.5*sin(a*7.),6.)*.55+pow(.5+.5*sin(a*11.+2.),9.)*.4; float some=1.-uT; float miolo=exp(-d*d*90./(.3+uT*1.6)); float halo=exp(-d*5.2)*.55; float risca=raio*exp(-d*6.5)*(1.-uT*.8); float v=(miolo*3.2+halo+risca)*some*some*uForca*smoothstep(1.,.75,d); gl_FragColor=vec4(vec3(1.,.95,.84)*v,v); }' });
  const o = new T.Mesh(new T.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.renderOrder = 12; o.visible = false; o.name = 'tropa:clarao'; return o;
}
export class Tropa {
  constructor(raiz) { this.p = new Particulas(raiz, 620, 'tropa'); this.leve = false; this.sim = null; this.soltar = []; this.jatos = []; this.luz = estouro(); this.tLuz = 1; raiz.add(this.luz); }
  preparar() {}
  opcoes(a = {}) { this.manso = a.flash === false; this.leve = a.desempenho === 'leve'; this.p.tampa = this.leve ? 0.6 : 1; }
  ligar(sim) { this.desligar(); this.sim = sim; const em = (n, f) => this.soltar.push(sim.eventos.em(n, f)); em('clarao', (e) => this.#clarao(e)); em('spray', (e) => this.jatos.push({ ...e, t: 0 })); em('aparou', (e) => this.#aparou(e)); em('colete', ({ ser }) => { if (Number.isFinite(ser?.x)) this.#po(ser.x, (ser.y || 0) + 1.2, ser.z, 5, 0.32); }); em('choque', (e) => this.#choque(e)); }
  desligar() { for (const f of this.soltar) f(); this.soltar = []; this.jatos = []; this.luz.visible = false; this.p.limpar(); this.sim = null; }
  longe(x, z) { const c = this.vista?.centro, r = (this.vista?.raio || 30) + 8; return c ? Math.abs(x - c.x) > r || Math.abs(z - c.z) > r : false; }
  #po(x, y, z, n, a) { for (let i = 0; i < n; i++) this.p.soltar(x, y, z, entre(-0.7, 0.7), entre(0.1, 0.7), entre(-0.7, 0.7), entre(0.5, 1.1), 0.05, 0.32, 0.34, 0.32, 0.29, a, FORMA.nuvem, 0, 2); }
  #chispas(x, y, z, dx, dz, n, f = 1, cor = [1, 0.62, 0.24]) { for (let i = 0; i < n; i++) this.p.soltar(x, y, z, -dx * entre(0.6, 3.2) * f + entre(-1.8, 1.8) * f, entre(0.4, 3) * f, -dz * entre(0.6, 3.2) * f + entre(-1.8, 1.8) * f, entre(0.14, 0.42), 0.05, 0.02, ...cor, 1, FORMA.chispa, 7, 0.8, entre(3, 7)); }
  #clarao({ x, y = 0, z }) {
    if (this.longe(x, z)) return; const h = y + 0.4; this.luz.position.set(x, h + 0.2, z); this.luz.material.uniforms.uGiro.value = R() * 6.28; this.luz.material.uniforms.uForca.value = this.manso ? 0.35 : 1; this.tLuz = 0; this.luz.visible = true; this.#chispas(x, h, z, 0, 0, this.leve ? 12 : 26, 2.1, [1, 0.9, 0.7]);
    for (let i = 0; i < 12; i++) { const a = R() * 6.28, v = entre(1.2, 3.4); this.p.soltar(x, h, z, Math.sin(a) * v, entre(0.2, 1.1), Math.cos(a) * v, entre(1.4, 2.8), 0.35, 1.5, 0.62, 0.61, 0.58, 0.34, FORMA.nuvem, 0, 2.4); }
  }
  #aparou({ tipo, x, y, z, dx, dz }) { if (this.longe(x, z)) return; if (tipo === 'tiro') this.#chispas(x, y, z, dx, dz, 14, 1.2); else this.#chispas(x, y, z, dx, dz, 4, 0.6); this.#po(x, y, z, tipo === 'tiro' ? 4 : 2, 0.28); }
  #choque({ x, y, z }) { if (this.longe(x, z)) return; this.#chispas(x, y, z, 0, 0, 16, 0.7, [0.55, 0.78, 1]); }
  /** O jato dura uns três décimos e fica no ar mais um tempo. */
  #borrifa(dt) { for (let i = this.jatos.length - 1; i >= 0; i--) { const q = this.jatos[i]; q.t += dt; if (q.t > 0.34) { this.jatos.splice(i, 1); continue; } for (let n = 0; n < (this.leve ? 3 : 6); n++) { const v = (q.dist || 3) * entre(2.2, 3.6), a = entre(-0.17, 0.17), c = Math.cos(a), s = Math.sin(a), dx = q.dx * c - q.dz * s, dz = q.dx * s + q.dz * c; this.p.soltar(q.x + q.dx * 0.45, q.y + 0.02, q.z + q.dz * 0.45, dx * v, entre(-0.2, 0.35), dz * v, entre(0.7, 1.5), 0.03, 0.42, 0.86, 0.5, 0.2, 0.24, FORMA.nuvem, 0, 2.3); } } }
  /** Nuvem da bomba de fumaça: densa no miolo, rasgada na beira. O tamanho é o mesmo que corta a vista na simulação. */
  #nuvens(dt) {
    const c = this.sim.combate; for (const n of c.nevoas || []) {
      if (this.longe(n.x, n.z)) continue; const r = c.raioDaNuvem(n); n.solta = (n.solta || 0) + dt * (this.leve ? 16 : 38) * (r / 4); while (n.solta >= 1) { n.solta--; const a = R() * 6.28, d = Math.sqrt(R()) * r * 0.86, x = n.x + Math.sin(a) * d, z = n.z + Math.cos(a) * d; if (!this.sim.mundo.ve(n.x, n.z, (n.y || 0) + 0.9, x, z, (n.y || 0) + 0.9)) continue; const g = entre(0.82, 1.12), miolo = d < r * 0.55; this.p.soltar(x, (n.y || 0) + entre(0.45, miolo ? 2 : 1.3), z, Math.sin(a) * 0.35, entre(0.05, 0.26), Math.cos(a) * 0.35, entre(2.8, 4.8), 0.9, entre(1.9, 2.8), g, g * 0.99, g * 0.95, miolo ? 0.92 : 0.66, FORMA.nuvem, 0, 0.7); }
      if (n.t < 2.2) for (let i = 0; i < 2; i++) this.p.soltar(n.x, (n.y || 0) + 0.12, n.z, entre(-0.9, 0.9), entre(1.2, 2.6), entre(-0.9, 0.9), entre(0.9, 1.6), 0.08, 0.9, 0.7, 0.7, 0.67, 0.55, FORMA.nuvem, 0, 1.6);
    }
    for (const s of c.sinais || []) { if (this.longe(s.x, s.z)) continue; if (R() < dt * 34) this.p.soltar(s.x, (s.y || 0) + 0.1, s.z, entre(-0.5, 0.5), entre(0.8, 2.2), entre(-0.5, 0.5), entre(0.15, 0.4), 0.06, 0.02, 1, 0.26, 0.12, 1, FORMA.chispa, 5, 0.6, 7); if (R() < dt * 9) this.p.soltar(s.x, (s.y || 0) + 0.25, s.z, entre(-0.15, 0.15), entre(0.5, 0.9), entre(-0.15, 0.15), entre(1.6, 3), 0.12, 0.95, 0.85, 0.3, 0.24, 0.32, FORMA.nuvem, 0, 0.8); }
  }
  quadro(dt, alfa, vista) { if (!this.sim) return; this.vista = vista; if (this.luz.visible) { this.tLuz += dt / 0.42; this.luz.material.uniforms.uT.value = Math.min(1, this.tLuz); if (this.tLuz >= 1) this.luz.visible = false; } this.#borrifa(dt); this.#nuvens(dt); const j = this.sim.jogador, v = this.sim.mundo.coberto(j.x, j.z, j.k) ? null : this.sim.clima.agora(j.x, j.z)?.vento; this.p.quadro(dt, -1e4, v); }
}
