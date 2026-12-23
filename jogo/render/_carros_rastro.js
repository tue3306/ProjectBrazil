// O que o carro deixa para trás: peça que voa na batida, marca de pneu no chão e sangue no para-brisa com o limpador passando.
// Só enfeite: nada aqui volta para a simulação. Marca e sangue multiplicam a cor que já está na tela, então valem de dia e de noite sem luz própria.
import * as T from '/assets/three/three.module.js';
import { Lote, juntar } from './_particulas.js';
const PI = Math.PI, r = Math.random, vai = (n) => (r() - 0.5) * 2 * n, lim = (v, a, b) => (v < a ? a : v > b ? b : v);
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();
const MARCAS = 420, PECAS = 40, VIDROS = 5, DURA_MARCA = 75, DURA_PECA = 34;

const MARCA_V = `attribute vec4 tinta; attribute vec2 onde; attribute float nasce; varying vec4 vT; varying vec2 vO; varying float vI; uniform float uAgora; void main(){ vT=tinta; vO=onde; vI=clamp((uAgora-nasce)/${DURA_MARCA.toFixed(1)},0.,1.); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const MARCA_F = `varying vec4 vT; varying vec2 vO; varying float vI; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
void main(){ float x=abs(vO.x), sulco=.62+.38*step(.34,abs(fract(x*2.4+.5)-.5)*2.); float falha=.72+.28*h(floor(vec2(vO.x*5.,vO.y*22.))); float rubro=step(.2,vT.r-vT.g); falha*=mix(1.,smoothstep(.12,.5,h(floor(vec2(vO.x*3.,vO.y*5.)))*.6+h(floor(vO.yy*1.7))*.5),rubro); /* sangue no pneu carimba em falhas, não pinta faixa */ float a=vT.a*(1.-smoothstep(.72,1.,x))*sulco*falha*(1.-smoothstep(.55,1.,vI)); gl_FragColor=vec4(mix(vec3(1.),vT.rgb,a),1.); }`;
const VIDRO_V = `varying vec2 vO; void main(){ vO=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
// u: 0..1 de um lado a outro do vidro; v: 0 embaixo. Dois braços presos embaixo varrem um leque cada um.
const VIDRO_F = `varying vec2 vO; uniform float uSangue, uSemente, uVarre, uLimpo, uProp; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
void main(){ vec2 p=vec2(vO.x*uProp,vO.y); float m=n(p*3.1+uSemente)*.55+n(p*7.7+uSemente*2.)*.3+n(p*19.)*.15; float gota=smoothstep(.62-uSangue*.42,.72-uSangue*.3,m); gota=max(gota,smoothstep(.8,.86,n(vec2(p.x*24.,p.y*2.2)+uSemente))*step(vO.y,m+.15)*uSangue);
  float leque=0., braco=0.; for(int i=0;i<2;i++){ vec2 c=vec2((i==0?.27:.72)*uProp,-.04), d=p-c; float R=length(d), a=atan(d.x,d.y); float dentro=step(abs(a),1.12)*step(R,.9)*step(.14,R); leque=max(leque,dentro); float g=abs(a-uVarre)*R; braco=max(braco,step(R,.92)*(1.-smoothstep(.012,.026,g))*step(-.5,uVarre-1.-0.*R+2.)); }
  float borra=.16+.3*smoothstep(.45,.75,n(vec2(length(p-vec2(.27*uProp,-.04))*26.,uSemente))); gota*=mix(1.,borra,leque*uLimpo); float a=gota*smoothstep(0.,.03,vO.x)*smoothstep(1.,.97,vO.x)*smoothstep(1.,.96,vO.y); vec3 c=mix(vec3(1.),mix(vec3(.42,.05,.04),vec3(.2,.02,.018),smoothstep(.4,.9,m)),a*.92); c=mix(c,vec3(.12),braco*step(.001,uLimpo)); gl_FragColor=vec4(c,1.); }`;
const vezes = { transparent: true, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };

export class Rastro {
  constructor(raiz, mat) { this.raiz = raiz; this.mat = mat; this.t = 0; this.voando = []; this.lotes = {}; this.nivel = 1; this.#marcas(); this.#vidros(); }
  /** Moldes das peças soltas. Molde vem de modelos/_rua_formas.js, na mesma conta do resto da lataria. */
  preparar(Molde) {
    if (this.lotes.calota) return; const faz = (nome, f) => { const pinta = new Molde(), resto = new Molde(); f(pinta, resto); this.lotes[nome] = new Lote(this.raiz, juntar([[pinta, 1], [resto, 0]].filter(([m]) => !m.vazio)), this.mat, { cap: 6 }); };
    faz('calota', (p, m) => { m.torno([[0.19, 0], [0.2, 0.012], [0.15, 0.03], [0.05, 0.036]], 0, 0, 0, { cor: '#8d8b84', sup: 'metal', rug: 0.4 }); m.torno([[0.045, 0.034], [0.03, 0.048]], 0, 0, 0, { cor: '#4c4b48', sup: 'metal' }); });
    faz('parachoque', (p, m) => { m.caixa(1.44, 0.13, 0.09, 0, 0.065, 0, { cor: '#232324', sup: 'plastico', rug: 0.6 }); for (const l of [-1, 1]) m.caixa(0.09, 0.12, 0.3, l * 0.7, 0.062, -0.12, { cor: '#1d1d1e', sup: 'plastico' }); m.caixa(0.36, 0.1, 0.012, 0.05, 0.07, 0.05, { cor: '#a9a79c', sup: 'metal' }); });
    faz('lamina', (p, m) => { p.caixa(0.62, 0.02, 0.34, 0, 0.03, 0, { cor: '#ffffff', sup: 'liso', rug: 0.4 }); m.caixa(0.6, 0.012, 0.32, 0.01, 0.012, 0, { cor: '#3a3530', sup: 'metal_enferrujado' }); });
    faz('espelho', (p, m) => { p.caixa(0.17, 0.1, 0.07, 0, 0.05, 0, { cor: '#ffffff', sup: 'liso' }); m.caixa(0.14, 0.08, 0.012, 0, 0.052, 0.038, { cor: '#93a2a6', sup: 'metal', rug: 0.15 }); m.caixa(0.09, 0.03, 0.03, -0.12, 0.035, -0.01, { cor: '#1c1c1d', sup: 'plastico' }); });
    { const pinta = new Molde(), conta = (x, y, i) => pinta.caixa(0.026, 0.026, 0.026, x, y, 0, { cor: i % 5 ? '#6b2f1c' : '#d8c9a2', sup: 'liso', rug: 0.4 }); for (let i = 0; i < 9; i++) { const a = i / 8, l = Math.sin(a * PI) * 0.05 + 0.012; conta(l, -0.02 - a * 0.2, i); conta(-l, -0.02 - a * 0.2, i + 2); } for (let i = 0; i < 3; i++) conta(0, -0.245 - i * 0.03, i + 1); pinta.caixa(0.022, 0.11, 0.014, 0, -0.385, 0, { cor: '#c8b78c', sup: 'metal', rug: 0.35 }); pinta.caixa(0.075, 0.022, 0.014, 0, -0.365, 0, { cor: '#c8b78c', sup: 'metal', rug: 0.35 }); pinta.caixa(0.03, 0.2, 0.006, 0.045, -0.12, 0.012, { cor: '#b3261c', sup: 'liso', rug: 0.8 }); pinta.caixa(0.2, 0.06, 0.03, 0, 0.02, 0.01, { cor: '#1b1b1c', sup: 'plastico' }); this.terco = new Lote(this.raiz, juntar([[pinta, 0]]), this.mat, { cap: 4 }); }
    faz('farol', (p, m) => { m.caixa(0.2, 0.09, 0.13, 0, 0.045, 0, { cor: '#2a2a2b', sup: 'plastico' }); m.caixa(0.17, 0.07, 0.02, 0, 0.047, 0.07, { cor: '#b9bdb8', sup: 'liso', rug: 0.2 }); });
  }
  limpar() { this.voando.length = 0; this.nM = 0; this.geoM.setDrawRange(0, 0); this.malhaM.visible = false; this.cheioM = 0; for (const v of this.vidros) { v.visible = false; v.userData.de = null; } for (const l of [...Object.values(this.lotes), this.terco]) if (l) { l.comecar(); l.fim(); } }

  // ---- peça que voa ------------------------------------------------------------------------------------------------
  /** dx, dz: para onde a batida joga; cor: linear da lataria. */
  voar(tipo, x, y, z, chao, dx, dz, forca, cor, escala = 1) { if (this.voando.length >= PECAS * this.nivel) this.voando.shift(); const f = 1.6 + forca * 5; this.voando.push({ tipo, x, y, z, chao, vx: dx * f * (0.4 + r()) + vai(1.6), vy: 1.4 + r() * (1.6 + forca * 2.6), vz: dz * f * (0.4 + r()) + vai(1.6), a: r() * 6.28, b: vai(0.6), c: vai(0.6), wa: vai(9), wb: vai(11), wc: vai(11), t: 0, cor, escala, roda: tipo === 'calota' && r() < 0.6 }); }
  #pecas(dt) {
    for (const k in this.lotes) this.lotes[k].comecar(); const m = this.sim?.mundo; for (let i = this.voando.length - 1; i >= 0; i--) {
      const p = this.voando[i]; p.t += dt; if (p.t > DURA_PECA) { this.voando.splice(i, 1); continue; } if (!p.quieta) {
        p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.wa * dt; p.b += p.wb * dt; p.c += p.wc * dt;
        if (p.y <= p.chao) { if (m) { const h = m.alturaSuave(p.x, p.z, p.k || 0); if (h === h && Math.abs(h - p.chao) < 1.5) p.chao = h; } p.y = p.chao; p.vy = Math.abs(p.vy) > 0.7 ? -p.vy * 0.34 : 0; const q = p.roda ? 0.93 : 0.62; p.vx *= q; p.vz *= q; p.wa *= 0.6; p.wb *= 0.35; p.wc *= 0.35; const e = Math.exp(-14 * dt); p.b = Math.round(p.b / PI) * PI + (p.b - Math.round(p.b / PI) * PI) * e; p.c = Math.round(p.c / PI) * PI + (p.c - Math.round(p.c / PI) * PI) * e; if (!p.vy && Math.hypot(p.vx, p.vz) < 0.12) { p.quieta = true; p.b = Math.round(p.b / PI) * PI; p.c = Math.round(p.c / PI) * PI; } }
      }
      const some = lim((DURA_PECA - p.t) / 2, 0, 1) * p.escala; Q.setFromEuler(E.set(p.b, p.a, p.c, 'YXZ')); M.compose(P.set(p.x, p.y + (p.quieta && (Math.abs(p.b) > 3 || Math.abs(p.c) > 3) ? 0.06 : 0.01), p.z), Q, S.set(some, some, some)); const c = p.cor; this.lotes[p.tipo]?.por(M, c[0], c[1], c[2], 0, 0, 0.25);
    } for (const k in this.lotes) this.lotes[k].fim();
  }

  // ---- marca de pneu -----------------------------------------------------------------------------------------------
  #marcas() {
    const g = (this.geoM = new T.BufferGeometry()), n = MARCAS * 4, faz = (nome, k) => { const a = new T.BufferAttribute(new Float32Array(n * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(nome, a); return a; }; this.aP = faz('position', 3); this.aT = faz('tinta', 4); this.aO = faz('onde', 2); this.aN = faz('nasce', 1); const ind = new Uint16Array(MARCAS * 6); for (let i = 0; i < MARCAS; i++) ind.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6); g.setIndex(new T.BufferAttribute(ind, 1)); g.setDrawRange(0, 0);
    this.uAgora = { value: 0 }; const m = (this.malhaM = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: MARCA_V, fragmentShader: MARCA_F, uniforms: { uAgora: this.uAgora }, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...vezes }))); m.name = 'marca de pneu'; m.frustumCulled = false; m.renderOrder = 1; m.visible = false; m.matrixAutoUpdate = false; this.raiz.add(m); this.nM = 0; this.cheioM = 0;
  }
  /** Um trecho de (ax, az) a (bx, bz). Alturas já com folga. */
  riscar(ax, ay, az, bx, by, bz, larg, cor, forca, anda) {
    const i = this.nM++ % MARCAS; this.cheioM = Math.min(MARCAS, this.cheioM + 1); let dx = bx - ax, dz = bz - az; const d = Math.hypot(dx, dz) || 1; dx = (dx / d) * larg * 0.5; dz = (dz / d) * larg * 0.5; const p = this.aP.array, t = this.aT.array, o = this.aO.array, q = this.aN.array; p.set([ax - dz, ay, az + dx, ax + dz, ay, az - dx, bx - dz, by, bz + dx, bx + dz, by, bz - dx], i * 12); for (let k = 0; k < 4; k++) { t[i * 16 + k * 4] = cor[0]; t[i * 16 + k * 4 + 1] = cor[1]; t[i * 16 + k * 4 + 2] = cor[2]; t[i * 16 + k * 4 + 3] = forca; o[i * 8 + k * 2] = k & 1 ? 1 : -1; o[i * 8 + k * 2 + 1] = anda + (k > 1 ? d : 0); q[i * 4 + k] = this.t; }
    this.geoM.setDrawRange(0, this.cheioM * 6); this.malhaM.visible = true; for (const a of [this.aP, this.aT, this.aO, this.aN]) a.needsUpdate = true;
  }
  /** Pneu que arrasta, terra fofa e sangue na roda deixam risco. f: ficha do carro; q: molde montado. */
  pneus(v, f, q, x, y, z, ang, vab, freia) {
    const piso = v.f?.nomePiso || '', mole = /barro|lama|terra|areia|grama|mato/.test(piso), sangue = v.rodaSangue || 0, der = v.derrapa || 0; let forca = 0, cor = PRETO; if (sangue > 0.12) { forca = lim(sangue * 0.9, 0.2, 0.85); cor = RUBRO; } else if (mole && vab > 0.8) { forca = /grama|mato/.test(piso) ? 0.3 : 0.42 + der * 0.3; cor = /areia/.test(piso) ? AREIA : LAMA; } else if (!mole && !piso.includes('agua')) { const trava = freia && vab > 7 ? 0.45 : 0; forca = Math.max(der > 0.22 ? lim(der * 1.1, 0.25, 0.8) : 0, trava, v.patina && v.motor === 'ligado' ? 0.35 : 0); }
    if (v.tombado || vab < 0.5 || forca <= 0 || !q.rodas.length) { f.riscos = null; return; } const sa = Math.sin(ang), ca = Math.cos(ang), mundo = this.sim.mundo, l = (f.riscos ??= {}); f.andou = f.andou || 0;
    for (const w of q.rodas) { if (w.z > 0 && !(freia && vab > 7) && !mole && !sangue) continue; if (w.z > 0 && mole && !sangue && !v.esterco) continue; const px = x + w.x * ca + w.z * sa, pz = z - w.x * sa + w.z * ca, a = l[w.id]; if (!a) { const h = mundo.alturaSuave(px, pz, v.k || 0); if (h === h) l[w.id] = { x: px, y: h + 0.025, z: pz, n: 0 }; continue; } const d = Math.hypot(px - a.x, pz - a.z); if (d < 0.42) continue; const h = mundo.alturaSuave(px, pz, v.k || 0); if (h !== h || Math.abs(h - a.y) > 0.7 || d > 4) { delete l[w.id]; continue; } this.riscar(a.x, a.y, a.z, px, h + 0.025, pz, Math.max(0.1, (w.larg || 0.18) * 1.05), cor, forca * Math.min(1, 0.4 + a.n * 0.3), a.d || 0); a.x = px; a.y = h + 0.025; a.z = pz; a.n++; a.d = (a.d || 0) + d; }
  }

  // ---- para-brisa --------------------------------------------------------------------------------------------------
  #vidros() { this.vidros = []; const g = new T.PlaneGeometry(1, 1); for (let i = 0; i < VIDROS; i++) { const m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: VIDRO_V, fragmentShader: VIDRO_F, side: T.DoubleSide, uniforms: { uSangue: { value: 0 }, uSemente: { value: i * 3.7 }, uVarre: { value: 0 }, uLimpo: { value: 0 }, uProp: { value: 2 } }, ...vezes })); m.name = 'sangue no vidro'; m.visible = false; m.frustumCulled = false; m.renderOrder = 4; m.matrixAutoUpdate = false; this.raiz.add(m); this.vidros.push(m); } this.nV = 0; }
  /** Sangue no vidro da frente. Com o motor ligado e alguém no volante, o limpador varre e espalha. */
  parabrisa(v, f, q, CORPO, dt) {
    const m = q.medidas, tem = v.sangueVidro || 0; if (tem < 0.05 || m.zpb === undefined || !(v.pecas?.vidro_frente > 0) || v.queimado || this.nV >= VIDROS) return; const g = this.vidros[this.nV++], u = g.material.uniforms, varre = v.motor === 'ligado' && !!v.bancos?.[0] && !v.tombado; f.varre = (f.varre || 0) + (varre ? dt : 0); f.limpo = lim((f.limpo || 0) + (varre ? dt * 0.8 : -dt * 0.02), 0, 1); if (f.sv !== undefined && tem > f.sv + 0.15) f.limpo *= 0.35; f.sv = tem;
    const y0 = m.cintura + 0.03, y1 = m.alto - 0.1, dy = y1 - y0, dz = m.zpt - m.zpb, alto = Math.hypot(dy, dz), larg = m.larg * 0.76, inc = Math.atan2(dz, dy); u.uSangue.value = lim(tem, 0, 1); u.uSemente.value = f.s * 40; u.uProp.value = larg / alto; u.uLimpo.value = f.limpo; u.uVarre.value = varre || f.limpo > 0.01 ? (varre ? Math.sin(f.varre * 5.2) * 1.1 : -1.1) : 0;
    Q.setFromEuler(E.set(inc, 0, 0)); M.compose(P.set(0, (y0 + y1) / 2 + Math.abs(dz / alto) * 0.045, (m.zpb + m.zpt) / 2 + (dy / alto) * 0.045), Q, S.set(larg, alto, 1)); g.matrix.multiplyMatrices(CORPO, M); g.matrixWorldNeedsUpdate = true; g.visible = true;
  }
  /** Terço no espelho de carro que ganhou nome. Balança com a freada e com a curva. */
  enfeite(v, f, q, CORPO, dt) { const m = q.medidas; if (!v.batismo || !this.terco || m.zpt === undefined || v.queimado || !(v.pecas?.vidro_frente > 0)) return; f.tz = (f.tz || 0) + (f.vtz = ((f.vtz || 0) + ((f.acel || 0) * 0.12 - (f.tz || 0) * 38) * dt) * Math.exp(-1.6 * dt)) * dt; f.tx = (f.tx || 0) + (f.vtx = ((f.vtx || 0) + ((f.rola || 0) * 26 - (f.tx || 0) * 38) * dt) * Math.exp(-1.6 * dt)) * dt; Q.setFromEuler(E.set(lim(f.tz, -0.7, 0.7), 0, lim(f.tx, -0.7, 0.7) + Math.sin(this.t * 2.1 + f.s * 7) * 0.02)); M.compose(P.set(0, m.alto - 0.2, m.zpt + (m.zpb - m.zpt) * 0.3 - 0.06), Q, S.set(1.25, 1.25, 1.25)); M.premultiply(CORPO); this.terco.por(M, 1, 1, 1, 0, 0, 0.05); }
  comecar() { this.terco?.comecar(); for (const g of this.vidros) g.visible = false; this.nV = 0; }
  quadro(dt) { this.t += dt; this.uAgora.value = this.t; this.terco?.fim(); this.#pecas(dt); }
}
const PRETO = [0.2, 0.2, 0.21], LAMA = [0.4, 0.31, 0.24], AREIA = [0.62, 0.54, 0.45], RUBRO = [0.4, 0.07, 0.06];
