// Fumaça, vapor, poeira, faísca, caco e inseto: um só desenho para tudo. Usado por carros.js e bichos.js.
import * as T from '/assets/three/three.module.js';
import { U } from './material.js';
import { ULUZ } from './luzes.js';
import { TEMPO } from './tempo.js';
export const FORMA = { nuvem: 0, caco: 1, chispa: 2, mosca: 3, chama: 4, gota: 5, lingua: 6 };
const VS = `attribute vec4 onde; attribute vec4 tinta; attribute vec4 jeito; varying vec2 vUv; varying vec4 vTinta; varying vec4 vJeito; varying vec3 vLuz;
uniform vec3 uCeu, uChaoCor; uniform vec4 uLuzPos[10]; uniform vec3 uLuzCor[10]; uniform float uDia, uFrente;
void main(){ vUv=uv*2.-1.; vTinta=tinta; vJeito=jeito; vec3 lado=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), cima=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  float c=cos(jeito.x), s=sin(jeito.x); vec2 q=position.xy*onde.w; q=vec2(q.x*c-q.y*s,q.x*s+q.y*c); if(jeito.y>2.5&&jeito.y<3.5) q.y*=.72; if(jeito.y>5.5) q=vec2(q.x*.8,q.y*1.7); if(jeito.y>1.5&&jeito.y<2.5) q=vec2(q.x*.22,q.y); vec3 l=(uCeu*1.25+uChaoCor*.7)*mix(.75,1.15,uDia); for(int i=0;i<10;i++){ float d=distance(onde.xyz,uLuzPos[i].xyz)/uLuzPos[i].w; if(d<1.) l+=uLuzCor[i]*(1.-d)*(1.-d)*.85; } vLuz=l;
  vec4 olho=viewMatrix*vec4(onde.xyz+lado*q.x+cima*q.y,1.); gl_Position=projectionMatrix*olho; if(uFrente>0.&&jeito.y<.5){ vec4 perto=projectionMatrix*(olho+vec4(0.,0.,onde.w*uFrente,0.)); gl_Position.z=perto.z/perto.w*gl_Position.w; } }`;
const FS = `varying vec2 vUv; varying vec4 vTinta; varying vec4 vJeito; varying vec3 vLuz; uniform float uTempo;
float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } float r(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
void main(){ float d=length(vUv), a; vec3 c=vTinta.rgb; float f=vJeito.y;
  if(f<.5){ vec2 p=vUv*1.7+vJeito.w*17.; float n=r(p)*.55+r(p*2.3+3.)*.3+r(p*4.9)*.15; a=smoothstep(1.,.15,d+(n-.5)*.9); c*=vLuz*(.62+n*.55+vUv.y*.16); }
  else if(f<1.5){ float k=max(abs(vUv.x)*1.3+vUv.y*.4,abs(vUv.y)); a=step(k,.8); c*=vLuz*1.5; }
  else if(f<2.5){ a=smoothstep(1.,.0,d); c*=vJeito.z; }
  else if(f<3.5){ float asa=smoothstep(.95,.6,length(vec2(abs(vUv.x)-.45,vUv.y-.1)*vec2(1.5,2.6)))*.35; float corpo=smoothstep(.62,.4,length(vUv*vec2(1.5,.95))); a=max(asa*step(.0,sin(uTempo*90.+vJeito.w*50.)),corpo); c*=vLuz; }
  else if(f<4.5){ vec2 p=vec2(vUv.x*1.5,vUv.y*.9-uTempo*2.4)+vJeito.w*9.; float n=r(p*1.6)*.6+r(p*3.7)*.4; a=smoothstep(.95,.2,d+(n-.5)*1.1+max(0.,vUv.y)*.3); c=mix(vec3(1.,.16,.02),vec3(1.,.62,.18),smoothstep(.55,.05,d+n*.3))*vJeito.z; }
  else if(f>5.5){ float y=vUv.y*.5+.5, s=vJeito.w; float x=abs(vUv.x+(r(vec2(y*2.4-uTempo*2.8,s*31.))-.5)*1.1*y), l=mix(.62,.03,pow(y,1.2))*(.72+.28*smoothstep(0.,.2,y)), n=r(vec2(vUv.x*2.2,y*3.2-uTempo*3.4)+s*9.); a=smoothstep(l,l*.3,x+(n-.5)*.2)*smoothstep(1.,.72,y)*smoothstep(0.,.13,y); c=mix(vec3(1.,.17,.02),vec3(1.,.66,.22),smoothstep(l*.95,0.,x)*(1.-y*.75))*vJeito.z; }
  else { a=smoothstep(1.,.55,d); c*=vLuz*1.4; }
  a*=vTinta.a; if(a<.012) discard; gl_FragColor=vec4(c,a); }`;
const CAMPOS = 21; // x y z vx vy vz t dur t0 t1 r g b a giro vgiro forma brilho semente peso arrasto
export class Particulas {
  constructor(raiz, max = 500, nome = 'particulas') {
    this.max = max; this.n = 0; this.d = new Float32Array(max * CAMPOS); const g = (this.geo = new T.InstancedBufferGeometry()), b = new T.PlaneGeometry(2, 2); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); for (const n of ['onde', 'tinta', 'jeito']) { const a = (this[n] = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4)); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); } g.instanceCount = 0;
    this.uDia = { value: 1 }; this.uFrente = { value: 0 }; this.mat = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTempo: U.uTempo, uCeu: U.uCeu, uChaoCor: U.uChaoCor, uDia: this.uDia, uFrente: this.uFrente, uLuzPos: ULUZ.uLuzPos, uLuzCor: ULUZ.uLuzCor } }); const m = (this.malha = new T.Mesh(g, this.mat)); m.name = nome; m.frustumCulled = false; m.renderOrder = 6; m.visible = false; raiz.add(m); this.raiz = raiz; this.tampa = 1;
  }
  /** x y z, velocidade, duração, tamanho no começo e no fim, cor linear, força, forma e o resto. Cheio: descarta. */
  soltar(x, y, z, vx, vy, vz, dur, t0, t1, r, g, b, a, forma = 0, peso = 0, arrasto = 0.6, brilho = 1) {
    if (this.n >= this.max * this.tampa) return; const d = this.d, i = this.n++ * CAMPOS; d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = vx; d[i + 4] = vy; d[i + 5] = vz; d[i + 6] = 0; d[i + 7] = dur; d[i + 8] = t0; d[i + 9] = t1; d[i + 10] = r; d[i + 11] = g; d[i + 12] = b; d[i + 13] = a; d[i + 14] = Math.random() * 6.28; d[i + 15] = (Math.random() - 0.5) * (forma === 1 ? 14 : 0.9); d[i + 16] = forma; d[i + 17] = brilho; d[i + 18] = Math.random(); d[i + 19] = peso; d[i + 20] = arrasto; if (forma === 2) d[i + 14] = Math.atan2(vx, 0.001 + vy) * -1; if (forma === 3 || forma === 4 || forma === 6) d[i + 14] = d[i + 15] = 0;
  }
  quadro(dt, piso = -1e4, vento = null) {
    const d = this.d; let n = this.n; const vx = vento ? vento.x * (vento.forca ?? 0.3) * 2.2 : 0, vz = vento ? vento.z * (vento.forca ?? 0.3) * 2.2 : 0; for (let k = 0; k < n; k++) { let i = k * CAMPOS; d[i + 6] += dt; if (d[i + 6] >= d[i + 7]) { n--; if (k < n) d.copyWithin(i, n * CAMPOS, (n + 1) * CAMPOS); k--; continue; } const f = d[i + 16], leve = f === 0 || f === 4 ? 1 : f === 6 ? 0.25 : 0, q = Math.exp(-d[i + 20] * dt); d[i + 3] = d[i + 3] * q + leve * vx * (1 - q); d[i + 5] = d[i + 5] * q + leve * vz * (1 - q); d[i + 4] = d[i + 4] * q - d[i + 19] * 9.8 * dt; d[i] += d[i + 3] * dt; d[i + 1] += d[i + 4] * dt; d[i + 2] += d[i + 5] * dt; d[i + 14] += d[i + 15] * dt; if (d[i + 19] > 0 && d[i + 1] < piso + 0.02) { d[i + 1] = piso + 0.02; d[i + 4] *= -0.3; d[i + 3] *= 0.5; d[i + 5] *= 0.5; d[i + 15] *= 0.3; } }
    this.n = n; const o = this.onde.array, c = this.tinta.array, j = this.jeito.array; for (let k = 0; k < n; k++) { const i = k * CAMPOS, w = k * 4, t = d[i + 6] / d[i + 7], f = d[i + 16]; o[w] = d[i]; o[w + 1] = d[i + 1]; o[w + 2] = d[i + 2]; o[w + 3] = d[i + 8] + (d[i + 9] - d[i + 8]) * (1 - (1 - t) * (1 - t)); c[w] = d[i + 10]; c[w + 1] = d[i + 11]; c[w + 2] = d[i + 12]; c[w + 3] = d[i + 13] * (f === 6 ? Math.min(1, t * 6, (1 - t) * 2.6) : f === 0 || f === 4 ? Math.min(1, t * 7) * (1 - t) : t > 0.8 ? (1 - t) * 5 : 1); j[w] = d[i + 14]; j[w + 1] = f; j[w + 2] = d[i + 17]; j[w + 3] = d[i + 18]; }
    this.uDia.value = 1 - TEMPO.noite; this.geo.instanceCount = n; this.malha.visible = n > 0; if (n) for (const a of [this.onde, this.tinta, this.jeito]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  limpar() { this.n = 0; this.geo.instanceCount = 0; this.malha.visible = false; }
}

const conta = { n: 0 };
/** Cópias de uma geometria. Quem usa: comecar(), por(...) para cada uma, fim(). */
export class Lote {
  constructor(raiz, geo, mat, { sombra = true, ordem = 0, cap = 4 } = {}) { this.raiz = raiz; this.geo = geo; this.mat = mat; this.sombra = sombra; this.ordem = ordem; this.n = 0; this.cap = 0; this.malha = null; this.tri = geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3; conta.n++; this.#crescer(cap); }
  #crescer(cap) {
    const v = this.malha, m = new T.InstancedMesh(this.geo, this.mat, cap), est = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); for (const a of [m.instanceMatrix, m.instanceColor, est]) a.setUsage(T.DynamicDrawUsage); if (v) { m.instanceMatrix.array.set(v.instanceMatrix.array); m.instanceColor.array.set(v.instanceColor.array); est.array.set(this.est.array); }
    this.est = est; this.cap = cap; this.geo.setAttribute('iEstado', est); m.frustumCulled = false; m.castShadow = this.sombra; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = this.ordem; m.count = 0; m.visible = false; this.malha = m; this.raiz.add(m); if (v) { this.raiz.remove(v); v.dispose(); }
  }
  comecar() { this.n = 0; }
  por(m4, r = 1, g = 1, b = 1, sangue = 0, molhado = 0, sujeira = 0, w = 0) { if (this.n >= this.cap) this.#crescer(this.cap * 2); const i = this.n++, c = this.malha.instanceColor.array, e = this.est.array; m4.toArray(this.malha.instanceMatrix.array, i * 16); c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b; e[i * 4] = sangue; e[i * 4 + 1] = molhado; e[i * 4 + 2] = sujeira; e[i * 4 + 3] = w; }
  fim() { const m = this.malha, n = this.n; m.count = n; m.visible = n > 0; if (!n) return; this.#sobe(m.instanceMatrix, n * 16); this.#sobe(m.instanceColor, n * 3); this.#sobe(this.est, n * 4); }
  #sobe(a, n) { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; }
  largar() { this.raiz.remove(this.malha); this.malha.dispose(); this.geo.dispose(); conta.n--; }
}
export const lotesVivos = () => conta.n;
/** Junta moldes numa geometria só. lista: [[molde, tingida 0|1], ...]; tingida = leva a cor da cópia (atributo tinge). */
export function juntar(lista) {
  let nv = 0, ni = 0; for (const [m] of lista) { nv += m.pos.length / 3; ni += m.ind.length; } const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), cor = new Float32Array(nv * 3), sup = new Float32Array(nv), aux = new Float32Array(nv * 4), tin = new Float32Array(nv), ind = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, k = 0; for (const [m, t] of lista) { pos.set(m.pos, a * 3); nor.set(m.nor, a * 3); cor.set(m.cor, a * 3); sup.set(m.sup, a); aux.set(m.aux, a * 4); const n = m.pos.length / 3; tin.fill(t ? 1 : 0, a, a + n); for (let i = 0; i < m.ind.length; i++) ind[k++] = m.ind[i] + a; a += n; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(cor, 3)); g.setAttribute('sup', new T.BufferAttribute(sup, 1)); g.setAttribute('aux', new T.BufferAttribute(aux, 4)); g.setAttribute('tinge', new T.BufferAttribute(tin, 1)); g.setIndex(new T.BufferAttribute(ind, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
/** O mesmo material do mundo, mas a cor da cópia só pega onde tinge = 1 (lataria, pelo) e não no resto (pneu, olho). */
export function materialTingido(m) {
  if (m.userData.tingido) return m; m.userData.tingido = true; const antes = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { antes(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute float tinge;\n#include <common>').replace('#include <color_vertex>', '#ifdef USE_INSTANCING_COLOR\nvColor=vec4(color*mix(vec3(1.),instanceColor.rgb,tinge),1.);\n#else\n#include <color_vertex>\n#endif'); }; return m;
}
