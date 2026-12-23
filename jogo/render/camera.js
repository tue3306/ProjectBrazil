// Câmera de cima, inclinada e sem perspectiva: 4 lados, zoom, folga ao seguir, olhar para o mouse e tremor.
import * as T from '/assets/three/three.module.js';
import { U } from './material.js';
export const INCLINACAO = (40 * Math.PI) / 180, LONGE = 170;
const PERTO_M = 6.2, LONGE_M = 36, PADRAO_M = 13.4;   // metros de altura que cabem na tela
const amortece = (a, b, v, dt) => b + (a - b) * Math.exp(-v * dt);
const v3 = new T.Vector3(), raio = new T.Vector3();
export class Camera {
  constructor() {
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, LONGE * 2.4); this.lado = 0; this.giro = 0; this.metros = this.alvoMetros = PADRAO_M; this.foco = new T.Vector3(); this.olhar = new T.Vector3(); this.adiante = new T.Vector3(); /** Vista do voo: { metros, x, z } ou null (render/avioes.js). */ this.voo = null; this.trauma = 0; this.tremor = 1; this.t = 0; this.l = 1600; this.a = 900; this.mouse = { x: 0.5, y: 0.5, tem: false }; this.puxa = new T.Vector3(); this.novo = true;
  }
  redimensionar(l, a) { this.l = Math.max(1, l); this.a = Math.max(1, a); }
  girar(s) { this.lado += Math.sign(s); }
  /** Até onde se afasta (é o que mais pesa: quanto mais longe, mais mundo desenhado) e quanto o mouse puxa a vista. */
  opcoes(o = {}) { this.longeM = { curta: 20, media: 27 }[o.distancia] || LONGE_M; this.alvoMetros = Math.min(this.longeM, this.alvoMetros); this.sensivel = typeof o.sensibilidade === 'number' ? o.sensibilidade : 1; }
  zoom(d) { this.alvoMetros = Math.min(this.longeM || LONGE_M, Math.max(PERTO_M, this.alvoMetros * Math.exp(d * 0.12))); }
  tremer(f) { this.trauma = Math.min(1, this.trauma + f); }
  /** Ângulo horizontal da câmera em volta do alvo. */
  get azimute() { return Math.PI / 4 + this.giro * (Math.PI / 2); }
  /** Pula direto para o ponto (ao entrar no mundo). */
  saltar(x, y, z) { this.foco.set(x, y, z); this.puxa.set(0, 0, 0); this.giro = this.lado; this.metros = this.alvoMetros; this.novo = false; }
  /** Metros do mundo por pixel da tela. */
  get porPixel() { return this.metros / this.a; }
  /** alvo: { x, y, z }; mira: 0 a 1, quanto olhar para o mouse. */
  quadro(dt, alvo, mira = 0) {
    this.t += dt; if (this.novo || Math.hypot(alvo.x - this.foco.x, alvo.z - this.foco.z) > 30) this.saltar(alvo.x, alvo.y, alvo.z); this.giro = amortece(this.giro, this.lado, 9, dt); if (Math.abs(this.giro - this.lado) < 0.001) this.giro = this.lado; const V = this.voo; this.metros = amortece(this.metros, V ? Math.max(V.metros, this.alvoMetros) : this.alvoMetros, V || this.metros > (this.longeM || LONGE_M) + 1 ? 1.1 : 10, dt); if (V || this.adiante.lengthSq() > 0.01) { this.adiante.x = amortece(this.adiante.x, V ? V.x : 0, 1.4, dt); this.adiante.z = amortece(this.adiante.z, V ? V.z : 0, 1.4, dt); } else this.adiante.set(0, 0, 0); /* no avião a vista abre e olha para a frente dele */
    this.foco.x = amortece(this.foco.x, alvo.x, 9, dt); this.foco.z = amortece(this.foco.z, alvo.z, 9, dt); this.foco.y = amortece(this.foco.y, alvo.y, 6, dt);
    const az = this.azimute, sx = Math.sin(az), sz = Math.cos(az), asp = this.l / this.a; const mx = this.mouse.tem ? (this.mouse.x - 0.5) * 2 : 0, my = this.mouse.tem ? (this.mouse.y - 0.5) * 2 : 0; const f = (0.05 + mira * 0.17) * (this.sensivel ?? 1); const lx = mx * f * this.metros * asp * 0.5, lz = my * f * this.metros * 0.5 / Math.sin(INCLINACAO); v3.set(lx * sz + lz * sx, 0, -lx * sx + lz * sz); this.puxa.lerp(v3, 1 - Math.exp(-5 * dt));
    this.trauma = Math.max(0, this.trauma - dt * 1.5); const q = this.trauma ** 2 * this.tremor, t = this.t * 31; const tx = q * 0.42 * (Math.sin(t) + Math.sin(t * 2.3 + 1)) * 0.5, ty = q * 0.42 * (Math.sin(t * 1.3 + 4) + Math.sin(t * 2.7)) * 0.5, tr = q * 0.028 * Math.sin(t * 1.7 + 2);
    const c = this.cam, ce = Math.cos(INCLINACAO), se = Math.sin(INCLINACAO); this.olhar.set(this.foco.x + this.puxa.x + this.adiante.x + (this.desvio?.x || 0) + tx * sz, this.foco.y + 0.8 + ty, this.foco.z + this.puxa.z + this.adiante.z + (this.desvio?.z || 0) - tx * sx); c.position.set(this.olhar.x + sx * ce * LONGE, this.olhar.y + se * LONGE, this.olhar.z + sz * ce * LONGE); c.up.set(0, 1, 0); c.lookAt(this.olhar); if (tr) c.rotateZ(tr);
    const h = this.metros / 2; c.top = h; c.bottom = -h; c.left = -h * asp; c.right = h * asp; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); U.uCamera.value.set(sx, 0, sz); U.uInclina.value = ce / se;
  }
  /** Raio de chão, em metros, que a tela alcança. */
  get alcance() { return Math.hypot((this.metros * this.l) / this.a / 2, this.metros / 2 / Math.sin(INCLINACAO)); }
  direcao(x, y) { const az = this.azimute; const sx = Math.sin(az), sz = Math.cos(az); return { x: x * sz - y * sx, z: -x * sx - y * sz }; }
  /** Ponto do mundo na altura y debaixo do pixel. */
  noChao(px, py, y) { v3.set((px / this.l) * 2 - 1, 1 - (py / this.a) * 2, 0).unproject(this.cam); this.cam.getWorldDirection(raio); const t = (y - v3.y) / raio.y; return { x: v3.x + raio.x * t, z: v3.z + raio.z * t }; }
  naTela(x, y, z) { v3.set(x, y, z).project(this.cam); return { x: ((v3.x + 1) / 2) * this.l, y: ((1 - v3.y) / 2) * this.a, visivel: Math.abs(v3.x) <= 1 && Math.abs(v3.y) <= 1 }; }
}
