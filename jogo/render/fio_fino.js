// Fio fino que não pica: pintado por cima da imagem pronta, com no mínimo 1,3 ponto de largura e a força caindo na mesma medida.
// Dentro da cena um fio menor que um ponto some da profundidade em trechos, e a neblina e o canto escuro o cortam em tracinhos.
import * as T from '/assets/three/three.module.js';
import { UGAS } from './cordao.js';
import { U } from './material.js';
export const MINIMO = 1.3; // pontos da tela
/* Neblina, fumaça e gás que ficam entre o olho e o fio: as mesmas contas de render/pos.js e render/cordao.js, sem os rolos. */
const AR = `uniform float uNebl, uBase, uFumaca; uniform vec3 uOlho; uniform sampler2D tGas; uniform vec4 uGas, uGasOnde;
float limpo(vec3 p, float sobe){ float d=length(p.xz-uOlho.xz), alto=max(0.,p.y-uBase), a=1.; if(uNebl>.01) a*=exp(-exp(-alto*mix(1.1,.32,uNebl))*.85*uNebl*(.5+smoothstep(2.5,17.,d)*2.5)); a*=1.-uFumaca*.27*smoothstep(1.,20.,d);
  if(uGas.x>.001){ vec4 m=textureLod(tGas,clamp((p.xz-uGasOnde.xy)/uGasOnde.z,vec2(.006),vec2(.994)),0.); float f=m.r, H=f>0.?mix(4.6,2.6,min(1.,f/112.)):mix(4.6,9.,smoothstep(0.,-60.,f)); H=mix(H,min(H,1.15),uGas.w); float s=f>112.?.03:f>0.?mix(.05,.36,pow(1.-f/112.,1.45)):mix(.36,1.25,smoothstep(0.,-40.,f)); a*=exp(-max(0.,m.g+uGasOnde.w+H-p.y)/max(.2,sobe)*s*.45*uGas.x); } return a; }`;
const V = `attribute vec3 rumo; attribute vec2 fio; uniform float uPonto; varying float vD, vMeia, vForca, vFundo; varying vec3 vOnde; ${AR}
void main(){ vOnde=(modelMatrix*vec4(position,1.)).xyz; vec4 p=modelViewMatrix*vec4(position,1.); vec2 t=(modelViewMatrix*vec4(rumo,0.)).xy; t=length(t)>1e-4?normalize(t):vec2(1.,0.); float r=fio.y/uPonto; vMeia=max(r,${(MINIMO / 2).toFixed(3)}); vForca=min(1.,r/${(MINIMO / 2).toFixed(3)})*limpo((modelMatrix*vec4(position,1.)).xyz,abs(viewMatrix[1].z)); vD=fio.x*(vMeia+1.); vFundo=-p.z; p.xy+=vec2(-t.y,t.x)*vD*uPonto; gl_Position=projectionMatrix*p; }`;
/* Só escurece o que está atrás: de noite e na sombra nunca fica mais claro que o chão. */
/* Casa aberta: a fachada onde o ramal prende foi cortada, então o fio some aos poucos em cima dela, em vez de boiar no ar e riscar a sala. */
const F = `uniform highp sampler2D tProf; uniform vec2 uTela, uCam; uniform float uForca, uDentro, uPiso; uniform vec4 uPredio; varying float vD, vMeia, vForca, vFundo; varying vec3 vOnde;
void main(){ float cena=mix(uCam.x,uCam.y,textureLod(tProf,gl_FragCoord.xy/uTela,0.).r); if(vFundo>cena+.05) discard; float a=clamp(vMeia+.5-abs(vD),0.,1.)*vForca*uForca; if(uDentro>.01){ vec2 f=max(uPredio.xy-vOnde.xz,vOnde.xz-uPredio.zw); a*=1.-uDentro*(1.-smoothstep(.75,3.,max(f.x,f.y)))*smoothstep(1.6,3.,vOnde.y-uPiso); } if(a<.004) discard; gl_FragColor=vec4(mix(vec3(1.),vec3(.2,.19,.185),a),1.); }`;
const u = { tProf: { value: null }, uTela: { value: new T.Vector2(1, 1) }, uCam: { value: new T.Vector2(1, 400) }, uPonto: { value: 0.02 }, uForca: { value: 1 }, uNebl: { value: 0 }, uBase: { value: 0 }, uFumaca: { value: 0 }, uOlho: { value: new T.Vector3() }, tGas: UGAS.tGas, uGas: UGAS.uGas, uGasOnde: UGAS.uGasOnde, uPredio: U.uPredio, uDentro: U.uDentro, uPiso: U.uPiso };
const tinta = new T.ShaderMaterial({ vertexShader: V, fragmentShader: F, uniforms: u, side: T.DoubleSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor });
/** Sombra: faixa de uns 4 cm (com sol baixo ela se estica no chão), rala na medida da grossura do fio; o filtro da sombra a alisa. */
const uS = { uMeia: { value: 0.02 }, uRala: { value: 1 } };
const molde = new T.MeshDepthMaterial({ side: T.DoubleSide }); molde.customProgramCacheKey = () => 'sombra-fio';
molde.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, uS); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rumo; attribute vec2 fio; uniform float uMeia, uRala; varying float vRala;').replace('#include <project_vertex>', 'vec4 mvPosition=modelViewMatrix*vec4(transformed,1.); { vec2 t=(modelViewMatrix*vec4(rumo,0.)).xy; t=length(t)>1e-4?normalize(t):vec2(1.,0.); mvPosition.xy+=vec2(-t.y,t.x)*fio.x*uMeia; vRala=min(.42,fio.y/uMeia)*uRala; } gl_Position=projectionMatrix*mvPosition;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRala; float grade(vec2 p){ vec2 a=mod(floor(p),2.), b=mod(floor(p*.5),2.); return (4.*mod(a.x*2.+a.y*3.,4.)+mod(b.x*2.+b.y*3.,4.)+.5)/16.; }').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(grade(gl_FragCoord.xy)>vRala) discard;');
};
const oca = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }); // na cena esta malha só existe para a sombra
/** Junta os fios de um pedaço do mundo numa fita só. pts: [x, y, z] já relativos à origem da malha. */
export class Fita {
  constructor() { this.p = []; this.r = []; this.f = []; this.i = []; }
  get vazia() { return !this.i.length; }
  por(pts, raio, ox = 0, oz = 0) { const n = pts.length; if (n < 2) return; const b = this.p.length / 3; for (let k = 0; k < n; k++) { const a = pts[Math.max(0, k - 1)], c = pts[Math.min(n - 1, k + 1)], q = pts[k]; let x = c[0] - a[0], y = c[1] - a[1], z = c[2] - a[2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; for (const s of [-1, 1]) { this.p.push(q[0] - ox, q[1], q[2] - oz); this.r.push(x, y, z); this.f.push(s, raio); } if (k) { const v = b + k * 2; this.i.push(v - 2, v - 1, v, v, v - 1, v + 1); } } }
  geometria() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('rumo', new T.Float32BufferAttribute(this.r, 3)); g.setAttribute('fio', new T.Float32BufferAttribute(this.f, 2)); g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius += 0.3; return g; }
}
const palco = new T.Scene(); palco.matrixWorldAutoUpdate = false;
/** Põe uma fita no mundo. raiz: onde mora a malha da sombra (ou null, sem sombra). Devolve { sombra(ligada), tirar() }. */
export function pendurar(fita, x, z, raiz) {
  const g = fita.geometria(), faz = (mat) => { const m = new T.Mesh(g, mat); m.position.set(x, 0, z); m.updateMatrix(); m.matrixAutoUpdate = false; m.matrixWorld.copy(m.matrix); return m; }; const m = faz(tinta); palco.add(m); let s = null;
  if (raiz) { s = faz(oca); s.customDepthMaterial = molde; s.castShadow = true; s.visible = false; s.onBeforeShadow = (r, o, c, luz) => { const w = luz.isOrthographicCamera ? (luz.right - luz.left) / (r.getRenderTarget()?.width || 2048) : 0.02; uS.uMeia.value = Math.max(0.02, w * 1.3); }; raiz.add(s); }
  return { sombra(q) { if (s) s.visible = q; }, tirar() { palco.remove(m); if (s) raiz.remove(s); g.dispose(); } };
}
/** De longe a sombra do fio some aos poucos, antes de desligar. */
export const ralar = (metros) => { uS.uRala.value = Math.max(0, Math.min(1, (27 - metros) / 6)); return metros < 27; };
const tam = new T.Vector2();
/** Depois do acabamento: um passe só, por cima da imagem pronta. pos dá a profundidade da cena e o que o corpo sente (vista turva apaga o fio). */
export function pintarFios(renderer, camera, pos, andar = 0) {
  if (andar < 0 || !palco.children.length || !pos.u.tProf.value) return; /* no subsolo a rua está cortada, e o fio com ela */ const q = pos.u, v = (n) => q[n]?.value || 0, gas = q.uGas?.value; renderer.getDrawingBufferSize(tam); u.tProf.value = q.tProf.value; u.uTela.value.copy(tam); u.uCam.value.set(camera.near, camera.far); u.uNebl.value = v('uNebl'); u.uBase.value = v('uBase'); u.uFumaca.value = v('uFumaca'); u.uOlho.value.copy(q.uOlho.value); u.uPonto.value = (camera.top - camera.bottom) / tam.y; u.uForca.value = Math.max(0, 1 - Math.min(1, v('uSono') * 0.75 + v('uMorte') * 0.6 + v('uGolpe') * 0.4 + (gas ? gas.y * 0.5 + gas.z * 0.45 : 0)));
  const antes = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(palco, camera); renderer.autoClear = antes;
}
