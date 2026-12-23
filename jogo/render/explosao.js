// Explosão na tela: clarão, bola de fogo curta que enrola e sobe, estilhaço, faísca, poeira rente ao chão, coluna de fumaça e o chão que fica marcado.
// Só lê a simulação: o evento 'explosao' dá o estouro e o objeto marca_explosao (que vai no jogo salvo) diz onde o chão queimou.
import * as T from '/assets/three/three.module.js';
import { U } from './material.js';
import { TEMPO } from './tempo.js';
import { Particulas, FORMA } from './_particulas.js';
const R = Math.random, entre = (a, b) => a + R() * (b - a), BOLAS = 64, CELULAS = 420;
const RUIDO = 'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float r(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }';
// ---- bola de fogo: cobre o que está atrás (somando, vira mancha branca) e esfria de dentro para fora ------------------------
const BOLA_V = 'attribute vec4 iOnde; attribute vec4 iDado; varying vec2 vUv; varying vec4 vD; void main(){ vUv=uv*2.-1.; vD=iDado; vec3 lado=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), cima=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec4 p=viewMatrix*vec4(iOnde.xyz+(lado*position.x+cima*position.y)*iOnde.w*2.,1.); p.z+=iOnde.w*.5; gl_Position=projectionMatrix*p; }';
const BOLA_F = `varying vec2 vUv; varying vec4 vD; ${RUIDO}
void main(){ float t=vD.x, s=vD.y*29.; float c=cos(s+t*1.1), n0=sin(s+t*1.1); vec2 q=vec2(vUv.x*c-vUv.y*n0,vUv.x*n0+vUv.y*c); float d=length(vUv); float a1=r(q*1.7+s), a2=r(q*3.6-t*1.4+s*2.), a3=r(q*7.8+t*2.+s); float n=a1*.5+a2*.32+a3*.18; float corpo=d+(n-.5)*(.7+t*.8); float a=smoothstep(1.,.58,corpo)*(1.-smoothstep(.55,1.,t+(n-.5)*.5)); if(a<.01) discard;
  float calor=clamp(1.25-t*1.35-corpo*.55+(n-.45)*1.3,0.,1.); vec3 frio=vec3(.05,.022,.012), verm=vec3(.95,.13,.015), lar=vec3(1.,.42,.075), ama=vec3(1.,.8,.4); vec3 cor=mix(frio,verm*1.1,smoothstep(.04,.3,calor)); cor=mix(cor,lar*2.1,smoothstep(.28,.6,calor)); cor=mix(cor,ama*3.4,smoothstep(.62,1.,calor)); float op=a*mix(.72,.96,calor); gl_FragColor=vec4(cor*op,op); }`;
const CLARAO_F = 'varying vec2 vUv; varying vec4 vD; void main(){ float d=length(vUv); if(d>1.) discard; float v=(exp(-d*d*22.)*1.9+exp(-d*4.6)*.5)*(1.-d)*vD.x; gl_FragColor=vec4(vec3(1.,.74,.42)*v,1.); }';
// ---- chão marcado: escurece o piso que já está lá, célula a célula, na altura de cada uma -----------------------------------
const CHAO_V = 'attribute vec4 iOnde; attribute vec4 iDado; varying vec2 vP; varying vec2 vD; varying vec2 vS; void main(){ vec3 p=iOnde.xyz+vec3(position.x+.5,0.,position.y+.5); vP=iDado.xy+position.xy+.5; vD=iDado.zw; vS=vec2(iOnde.w,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z-=.0006; }';
const CHAO_F = `varying vec2 vP; varying vec2 vD; varying vec2 vS; ${RUIDO}
void main(){ float R=vD.x, l=length(vP)/R; if(l>1.) discard; float a=atan(vP.y,vP.x), s=vS.x*13.; float raio=r(vec2(a*4.4+s,l*1.3+s))*.6+r(vec2(a*11.+s,l*2.1))*.4; float gr=r(vP*5.3+s)*.6+r(vP*13.+s)*.4; float miolo=smoothstep(.62,.12,l+(gr-.5)*.3), riscos=smoothstep(1.,.25,l+(raio-.5)*.95); float q=clamp(miolo*.92+riscos*.62*(.55+gr*.7),0.,.93)*vD.y; float cinza=smoothstep(.3,.05,l+(gr-.5)*.35)*.16; vec3 tom=mix(vec3(1.),vec3(.085,.07,.06)+cinza,q); gl_FragColor=vec4(tom,1.); }`;
export class Explosao {
  constructor(raiz) {
    this.raiz = raiz; this.vivas = []; this.brasas = []; this.t = 0; this.piso = 0; this.marcas = new Map(); this.mudou = true; const quad = new T.PlaneGeometry(1, 1);
    const lote = (n, v, f, op, ordem) => { const g = new T.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv); const l = { n: 0, max: n }; for (const nome of ['iOnde', 'iDado']) { l[nome] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); l[nome].setUsage(T.DynamicDrawUsage); g.setAttribute(nome, l[nome]); } g.instanceCount = 0; const m = (l.m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: v, fragmentShader: f, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, ...op }))); m.frustumCulled = false; m.visible = false; m.renderOrder = ordem; m.name = 'explosao'; raiz.add(m); return l; };
    const mistura = (src, dst) => ({ blending: T.CustomBlending, blendSrc: src, blendDst: dst, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
    this.bola = lote(BOLAS, BOLA_V, BOLA_F, mistura(T.OneFactor, T.OneMinusSrcAlphaFactor), 8); this.luz = lote(4, BOLA_V, CLARAO_F, { ...mistura(T.OneFactor, T.OneFactor), depthTest: false }, 12); this.chao = lote(CELULAS, CHAO_V, CHAO_F, mistura(T.ZeroFactor, T.SrcColorFactor), 1); this.p = new Particulas(raiz, 420, 'explosao:ar');
  }
  async preparar() {}
  opcoes(a = {}) { this.manso = a.flash === false; this.leve = a.desempenho === 'leve'; this.p.tampa = this.leve ? 0.5 : 1; }
  ligar(sim) {
    this.sim = sim; const e = sim.eventos, poe = (o) => { if (o?.tipo === 'marca_explosao') { this.marcas.set(o.id, o); this.mudou = true; } };
    this.soltar = [e.em('explosao', (d) => this.#estoura(d)), e.em('objeto:novo', ({ obj }) => poe(obj)), e.em('objeto:saiu', ({ obj }) => { if (this.marcas.delete(obj?.id)) this.mudou = true; }), e.em('setor:entrou', ({ setor }) => { for (const id of setor.ids) poe(sim.mundo.objetos.get(id)); }), e.em('celula:mudou', () => { if (this.marcas.size) this.mudou = true; })]; for (const o of sim.mundo.objetos.values()) poe(o);
  }
  desligar() { for (const f of this.soltar || []) f(); this.soltar = null; this.sim = null; this.vivas = []; this.brasas = []; this.marcas.clear(); this.p.limpar(); for (const l of [this.bola, this.luz, this.chao]) { l.n = 0; l.m.visible = false; } }
  #longe(x, z) { const c = this.vista?.centro, r = (this.vista?.raio || 30) + 10; return c ? Math.abs(x - c.x) > r || Math.abs(z - c.z) > r : false; }
  #estoura({ x, y, z, k = 0, forca = 0.6, motivo }) {
    if (!Number.isFinite(x) || this.#longe(x, z)) return; const b = this.sim.mundo.altura(x, z, k), chao = Number.isFinite(b) ? b : (y || 1) - 1, S = 0.72 + forca * 0.95, p = this.p, menos = this.leve ? 0.5 : 1; this.piso = chao; this.vivas.push({ t: 0, x, y: chao + 1.05, z, S, clarao: true, bolas: Array.from({ length: Math.round(13 * (0.7 + forca * 0.6)) }, (_, i) => { const a = i * 2.4 + R(), sobe = i % 3 === 0 ? 1 : 0; const v = i === 0 ? 0 : entre(2.2, 6.4) * S; return { x, y: chao + entre(0.5, 1.4), z, vx: Math.sin(a) * v, vy: entre(0.6, 2.2) + sobe * 2.6, vz: Math.cos(a) * v, de: entre(0.28, 0.5) * S, ate: entre(0.75, 1.3) * S, em: i === 0 ? 0 : R() * 0.05, dura: entre(0.42, 0.85), s: R() }; }) });
    this.brasas.push({ t: 0, x, y: chao, z, S, resto: 0 }); if (this.brasas.length > 4) this.brasas.shift();
    const roda = (n, f) => { for (let i = 0; i < n * menos; i++) { const a = R() * 6.283; f(Math.sin(a), Math.cos(a), i); } }, madeira = motivo === 'carga' || motivo === undefined;
    roda(46, (dx, dz) => { const v = entre(3, 12) * S; p.soltar(x, chao + entre(0.6, 1.5), z, dx * v, entre(1, 7.5), dz * v, entre(0.35, 1.15), 0.055, 0.02, 1, entre(0.42, 0.68), 0.2, 1, FORMA.chispa, 1, 1.1, entre(4, 9)); }); // faísca
    roda(34, (dx, dz, i) => { const v = entre(2.5, 9) * S, w = madeira && i % 4 ? [0.4, 0.26, 0.14] : [0.3, 0.29, 0.27], g = entre(0.012, 0.045); p.soltar(x + dx * 0.2, chao + entre(0.4, 1.9), z + dz * 0.2, dx * v, entre(1.2, 5.5), dz * v, entre(1.1, 2.2), g, g, ...w, 1, FORMA.caco, 1.05, 0.35); }); // estilhaço
    roda(26, (dx, dz) => { const v = entre(3, 7.5) * S, g = entre(0.34, 0.46); p.soltar(x + dx * 0.4, chao + entre(0.1, 0.4), z + dz * 0.4, dx * v, entre(0.1, 0.7), dz * v, entre(1.3, 2.8), 0.22, entre(0.8, 1.5) * S, g, g * 0.92, g * 0.82, 0.34, FORMA.nuvem, 0, 2.7); }); // poeira
  }
  #sobe(dt) {
    const p = this.p; for (let i = this.brasas.length - 1; i >= 0; i--) { const q = this.brasas[i]; q.t += dt; if (q.t > 3.4) { this.brasas.splice(i, 1); continue; } if (q.t < 0.1) continue; q.resto += dt * (q.t < 0.7 ? 34 : 13 * (1 - q.t / 3.4) + 2) * (this.leve ? 0.5 : 1); while (q.resto >= 1) { q.resto--; const novo = q.t < 0.7, g = novo ? entre(0.22, 0.34) * (1 + 2 * TEMPO.noite) : entre(0.52, 0.7) * (1 + 2.7 * TEMPO.noite); /* depois do clarão a fumaça é cinza clara: escura, no breu, virava um buraco na tela */ p.soltar(q.x + entre(-0.6, 0.6) * q.S, q.y + entre(0.3, novo ? 1.9 : 0.9), q.z + entre(-0.6, 0.6) * q.S, entre(-0.45, 0.45), entre(1.1, 2.5) * (novo ? 1.2 : 0.85), entre(-0.45, 0.45), entre(2.6, 5), 0.38 * q.S, entre(1.3, 2.3) * q.S, g, g * 0.95, g * 0.9, novo ? 0.4 : 0.26, FORMA.nuvem, 0, 0.5); } if (R() < dt * 16 * (1 - q.t / 3.4)) p.soltar(q.x + entre(-0.5, 0.5), q.y + 0.2, q.z + entre(-0.5, 0.5), entre(-0.5, 0.5), entre(0.9, 2.2), entre(-0.5, 0.5), entre(0.7, 1.7), 0.028, 0.012, 1, 0.4, 0.12, 1, FORMA.chispa, -0.02, 0.6, 5); }
  }
  #fim(l) { l.m.visible = l.n > 0; l.m.geometry.instanceCount = l.n; for (const q of [l.iOnde, l.iDado]) { q.clearUpdateRanges(); q.addUpdateRange(0, l.n * 4); q.needsUpdate = true; } }
  #por(l, a, b) { if (l.n >= l.max) return; const i = l.n++ * 4; l.iOnde.array.set(a, i); l.iDado.array.set(b, i); }
  /** Monta de novo o chão queimado: só as células a que o sopro chegou, cada uma na sua altura. */
  #marcar() {
    const l = this.chao, m = this.sim.mundo; l.n = 0; for (const o of this.marcas.values()) { if (!m.objetos.has(o.id)) { this.marcas.delete(o.id); continue; } const r = 1.35 + (o.forca ?? 0.5) * 1.5, n = Math.ceil(r), cx = o.x + 0.5, cz = o.z + 0.5, h0 = m.altura(o.x, o.z, o.k); if (!Number.isFinite(h0)) continue; const s = ((o.x * 7 + o.z * 13) % 17) / 17; for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) { if (Math.hypot(Math.max(0, Math.abs(a) - 0.5), Math.max(0, Math.abs(b) - 0.5)) > r) continue; const X = o.x + a, Z = o.z + b, k = m.camadaPerto(X, Z, h0), h = m.altura(X, Z, k); if (!Number.isFinite(h) || Math.abs(h - h0) > 0.9) continue; this.#por(l, [X, h + 0.022, Z, s], [a - 0.5, b - 0.5, r, 1]); } }
    this.#fim(l); this.mudou = false;
  }
  quadro(dt, alfa, vista) {
    if (!this.sim) return; this.vista = vista; if (this.mudou) this.#marcar(); const B = this.bola, L = this.luz; if (this.vivas.length || B.n) {
      B.n = L.n = 0; for (let i = this.vivas.length - 1; i >= 0; i--) { const v = this.vivas[i]; v.t += dt; if (v.t > 1) { this.vivas.splice(i, 1); continue; } if (v.t < 0.2) { const f = (1 - v.t / 0.2) ** 2; this.#por(L, [v.x, v.y, v.z, 4.6 * v.S], [f * (this.manso ? 0.3 : 1), 0, 0, 0]); } for (const q of v.bolas) { const t = (v.t - q.em) / q.dura; if (t < 0 || t >= 1) continue; const f = Math.exp(-5.2 * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * Math.exp(-1.6 * dt) + 1.4 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; this.#por(B, [q.x, q.y, q.z, q.de + (q.ate - q.de) * (1 - (1 - t) ** 3)], [t, q.s, 0, 0]); } } this.#fim(B); this.#fim(L);
    }
    this.#sobe(dt); if (this.p.n) this.p.quadro(dt, this.piso, U.uVento ? { x: U.uVento.value.x, z: U.uVento.value.y ?? 0, forca: 0.3 } : null); else if (this.p.malha.visible) this.p.quadro(0);
  }
}
