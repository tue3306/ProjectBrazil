// O helicóptero que passa: corpo, rotor girando, luz que pisca, sombra correndo no chão, vento quando está baixo e o facho do holofote de noite.
// Só lê sim.acontecimentos.noCeu. Uma camada como as outras: preparar, ligar, quadro, desligar.
import { Molde, T } from './pecas.js';
import { Particulas, FORMA } from './_particulas.js';
const TETO = 20;   // de cima, mais alto que isto sai da tela
const r = Math.random, vai = (n) => (r() - 0.5) * 2 * n;
const PINTURA = { heli_evacua: '#6d6a58', heli_caixa: '#5a6152', heli_busca: '#4b5647', heli_cai: '#56604f' };

/** Nariz para +z, esquis no zero. Sem emblema: a tinta diz que é da tropa, e só. */
function corpo(cor) {
  const m = new Molde(); m.com({ cor, sup: 'metal', rug: 0.7, metal: 0.25, varia: 0.05 });
  m.bola(1.15, 0, 1.75, 1.2, { s: [1, 1, 1.55], lados: 16 }).caixa(2.1, 1.7, 3.2, 0, 1.85, -0.2, { raio: 0.35 }).caixa(1.3, 0.55, 2.3, 0, 2.85, -0.5, { raio: 0.2 });
  m.vara([0, 2.3, -1.6], [0, 2.75, -7.2], 0.48, { r2: 0.2, lados: 10 }).caixa(0.12, 1.7, 0.9, 0, 3.2, -7.2, { rx: -0.35 }).caixa(1.9, 0.08, 0.5, 0, 2.75, -6.3);
  m.bola(1.02, 0, 1.95, 1.75, { cor: '#0e1518', s: [1, 0.86, 1.25], rug: 0.1, metal: 0.2, lados: 14 }); for (const l of [-1, 1]) m.caixa(0.05, 0.75, 1.1, l * 1.06, 2.05, -0.1, { cor: '#0e1518', rug: 0.15 });
  for (const l of [-1, 1]) { m.vara([l * 1.15, 0.08, -2], [l * 1.15, 0.08, 2.3], 0.07, { cor: '#23261f' }).vara([l * 1.15, 0.08, 2.3], [l * 1.15, 0.4, 2.8], 0.07, { cor: '#23261f' }); for (const z of [-1.1, 1.1]) m.vara([l * 1.15, 0.08, z], [l * 0.7, 1.1, z], 0.06, { cor: '#23261f' }); }
  m.tubo(0.14, 0.18, 0.55, 0, 3.35, -0.3, { cor: '#1d1f1c' }); return m.geometria();
}
function pas(n, raio, larg) { const m = new Molde(); m.com({ cor: '#171916', sup: 'metal', rug: 0.7, metal: 0.2 }); for (let i = 0; i < n; i++) m.grupo({ ry: (i / n) * Math.PI * 2 }, (q) => q.caixa(larg, 0.05, raio, 0, 0, raio / 2)); m.tubo(0.2, 0.2, 0.16, 0, 0, 0); return m.geometria(); }
/** Mancha redonda que some na beira, para sombra, disco do rotor e pé do facho. */
function mancha(cor, op, aditiva = false) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: aditiva ? T.AdditiveBlending : T.NormalBlending, uniforms: { cor: { value: new T.Color(cor) }, op: { value: op } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform vec3 cor; uniform float op; void main(){ float d=length(u); if(d>1.) discard; gl_FragColor=vec4(cor,op*smoothstep(1.,.35,d)); }' });
}

export class Aeronaves {
  constructor(raiz) { this.raiz = raiz; this.sim = null; this.t = 0; this.giro = 0; this.tem = false; this.pos = new T.Vector3(); this.pe = new T.Vector3(); this.ang = 0; this.menos = 1; }
  async preparar() {
    const g = (this.grupo = new T.Group()); g.visible = false; this.mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.2 });
    this.formas = {}; for (const k in PINTURA) this.formas[k] = corpo(PINTURA[k]); this.nave = new T.Mesh(this.formas.heli_busca, this.mat); this.nave.rotation.order = 'YXZ'; this.rotor = new T.Mesh(pas(4, 5.4, 0.3), this.mat); this.rotor.position.set(0, 3.66, -0.3); this.cauda = new T.Mesh(pas(3, 0.95, 0.14), this.mat); this.cauda.position.set(0.22, 3.1, -7.3); this.cauda.rotation.z = Math.PI / 2;
    const plano = new T.PlaneGeometry(2, 2); plano.rotateX(-Math.PI / 2); this.disco = new T.Mesh(plano, mancha('#0b0d0b', 0.2)); this.disco.scale.setScalar(5.6); this.disco.position.set(0, 3.68, -0.3); this.pisca = new T.Mesh(new T.SphereGeometry(0.16, 8, 6), new T.MeshBasicMaterial({ color: '#ff2a18' })); this.pisca.position.set(0, 0.7, -0.4); this.nave.add(this.rotor, this.cauda, this.disco, this.pisca);
    this.sombra = new T.Mesh(plano, mancha('#000000', 0.42)); this.poca = new T.Mesh(plano, mancha('#cfdcff', 0.2, true));
    // facho: cone de um metro de altura, com a ponta no zero, esticado até o chão
    const cone = new T.CylinderGeometry(0.06, 1, 1, 22, 1, true); cone.translate(0, -0.5, 0); this.facho = new T.Mesh(cone, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { op: { value: 0.1 } }, vertexShader: 'varying float h; void main(){ h=-position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float h; uniform float op; void main(){ gl_FragColor=vec4(vec3(.8,.87,1.),op*(1.-h*.75)); }' }));
    g.add(this.nave, this.sombra, this.poca, this.facho); for (const o of [this.nave, this.sombra, this.poca, this.facho, this.rotor, this.cauda, this.disco, this.pisca]) o.frustumCulled = false; this.raiz.add(g); this.po = new Particulas(this.raiz, 260, 'vento_do_rotor');
  }
  opcoes(o = {}) { this.menos = o.particulas === false ? 0 : typeof o.particulas === 'number' ? o.particulas : o.qualidade === 'baixa' ? 0.45 : 1; }
  ligar(sim) { this.desligar(); this.sim = sim; }
  desligar() { this.sim = null; this.tem = false; if (this.grupo) this.grupo.visible = false; this.po?.limpar(); }
  #chao(x, z, reserva) { const m = this.sim.mundo, X = Math.floor(x), Z = Math.floor(z); if (!m.pronto(X, Z)) return reserva; const y = m.altura(X, Z, 0); return Number.isNaN(y) ? reserva : y; }
  quadro(dt, alfa, vista) {
    const { sim } = this; if (!sim || !this.grupo) return; const a = sim.acontecimentos.noCeu, anda = sim.pausado ? 0 : dt; this.t += anda; const c = vista.centro;
    if (!a || Math.hypot(a.x - c.x, a.z - c.z) > 130) { this.tem = false; this.grupo.visible = false; this.po.quadro(anda); return; }
    const solo = this.#chao(a.x, a.z, c.y), alto = Math.min(TETO, Math.max(0, a.y - solo)), y = solo + alto; if (!this.tem) { this.tem = true; this.pos.set(a.x, y, a.z); this.ang = a.ang; } const q = 1 - Math.exp(-14 * anda); this.pos.x += (a.x - this.pos.x) * q; this.pos.z += (a.z - this.pos.z) * q; this.pos.y += (y - this.pos.y) * (1 - Math.exp(-3 * anda)); this.ang += Math.atan2(Math.sin(a.ang - this.ang), Math.cos(a.ang - this.ang)) * (1 - Math.exp(-2 * anda));
    const g = this.nave, voa = Math.min(1, alto / 6), ruim = a.tipo === 'heli_cai' && alto < TETO - 0.5; this.grupo.visible = true; const f = this.formas[a.tipo] || this.formas.heli_busca; if (g.geometry !== f) g.geometry = f; if (ruim) this.ang += anda * 2.4;
    g.position.copy(this.pos); g.rotation.set(voa * 0.14 + (ruim ? 0.22 : 0), this.ang, Math.sin(this.t * 0.9) * 0.04 * voa + (ruim ? Math.sin(this.t * 5) * 0.25 : 0)); this.giro += anda * 31; this.rotor.rotation.y = this.giro; this.cauda.rotation.x = this.giro * 1.7; this.pisca.visible = this.t % 1.1 < 0.14;
    const claro = sim.energia.claridade?.(this.pos.x, this.pos.z, 0) ?? 0.6, ys = this.#chao(this.pos.x, this.pos.z, solo); this.sombra.position.set(this.pos.x, ys + 0.09, this.pos.z); this.sombra.rotation.y = this.ang; this.sombra.scale.set(2.4, 1, 5); this.sombra.material.uniforms.op.value = 0.1 + 0.38 * Math.min(1, claro);
    const luz = !!a.farol && Number.isFinite(a.fx); this.facho.visible = this.poca.visible = luz; if (luz) { const yp = this.#chao(a.fx, a.fz, solo); this.pe.x += ((a.fx - this.pe.x) || 0) * (Math.hypot(this.pe.x - a.fx, this.pe.z - a.fz) > 30 ? 1 : q); this.pe.z += (a.fz - this.pe.z) * (Math.abs(this.pe.z - a.fz) > 30 ? 1 : q); this.poca.position.set(this.pe.x, yp + 0.12, this.pe.z); this.poca.scale.set(6, 1, 6); const dx = this.pe.x - this.pos.x, dy = yp - this.pos.y - 0.6, dz = this.pe.z - this.pos.z, L = Math.hypot(dx, dy, dz) || 1; this.facho.position.set(this.pos.x, this.pos.y + 0.6, this.pos.z); this.facho.quaternion.setFromUnitVectors(BAIXO, V.set(dx / L, dy / L, dz / L)); this.facho.scale.set(4.6, L, 4.6); }
    // perto do chão, o rotor levanta a rua: poeira, folha e papel correndo para fora
    if (anda && alto < 9) { const n = 70 * anda * (1 - alto / 9) * this.menos; for (let i = 0; i < n; i++) { if (i + 1 > n && r() > n - i) break; const w = r() * Math.PI * 2, d = 2 + r() * 4, s = Math.sin(w), k = Math.cos(w); if (r() < 0.75) this.po.soltar(this.pos.x + s * d, ys + 0.15, this.pos.z + k * d, s * 6, 0.4 + r(), k * 6, 0.9 + r() * 0.8, 0.3, 1.5, 0.4, 0.34, 0.27, 0.24, FORMA.nuvem, 0, 1.4); else this.po.soltar(this.pos.x + s * d, ys + 0.2, this.pos.z + k * d, s * 7 + vai(1), 1 + r() * 2, k * 7 + vai(1), 1.4, 0.05, 0.05, 0.32, 0.29, 0.2, 1, FORMA.caco, 3, 0.8); } }
    if (ruim && anda) for (let i = 0; i < 2; i++) this.po.soltar(this.pos.x + vai(0.4), this.pos.y + 3, this.pos.z + vai(0.4), vai(0.5), 0.8, vai(0.5), 2.4, 0.5, 2, 0.05, 0.05, 0.05, 0.5, FORMA.nuvem, 0, 0.4); this.po.quadro(anda);
  }
}
const BAIXO = new T.Vector3(0, -1, 0), V = new T.Vector3();
