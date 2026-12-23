// Teco-teco e jatinho: corpo, hélice que gira e vira disco, luz de ponta de asa, piloto no banco, poeira da partida, fumaça de motor ruim.
// No ar a câmera segue o chão debaixo do avião: ele é desenhado mais alto conforme sobe, até um teto; a sombra que corre no chão é a do sol do mundo, uma só.
import * as T from '/assets/three/three.module.js';
import { material, U, ATRAS } from './material.js';
import { TEMPO } from './tempo.js'; import { LACO } from './gente_laco.js';
import { Particulas, Lote, FORMA, juntar, materialTingido } from './_particulas.js';
import { VOADORES } from './modelos/aviacao.js';
import { MOVEIS, helice as moldeHelice, movel, vidros, piloto, rosto, cabelo, fone } from './modelos/aviacao_teco.js';
import { pintarTeco, pintarJato } from './modelos/aviacao_pintura.js';
const PI = Math.PI, r = Math.random, vai = (n) => (r() - 0.5) * 2 * n;
const M = new T.Matrix4(), H = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), UM = new T.Vector3(1, 1, 1), EIXO = new T.Vector3(), COR = new T.Color();
/** Altura na tela para uma altura de verdade: rente ao chão é igual, lá em cima quase não muda. */
export const alturaVista = (h) => (h <= 2 ? h : 2 + 12 * (1 - Math.exp(-(h - 2) / 48)));
const VS = 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
/** Hélice rodando: véu quase nada e duas manchas largas de pá, com o amarelo só dentro da mancha. Sem aro nem linha dura. */
const discoDe = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { op: { value: 0 }, giro: { value: 0 }, dia: { value: 1 } }, vertexShader: VS, fragmentShader: 'varying vec2 u; uniform float op,giro,dia; void main(){ float d=length(u); if(d>1.) discard; float a=atan(u.y,u.x)-giro, q=.5+.5*cos(a*2.), pa=pow(q,mix(3.,9.,d)), rasto=pow(.5+.5*cos(a*2.+.9),4.)*.35, corpo=(1.-smoothstep(.74,1.,d))*smoothstep(.12,.3,d), ponta=smoothstep(.7,.86,d)*(1.-smoothstep(.86,1.,d)); vec3 c=mix(vec3(.012,.013,.014),vec3(.3,.2,.04)*mix(.15,1.,dia),ponta*.55*pa); gl_FragColor=vec4(c,op*corpo*(.05+.72*max(pa,rasto))); }' });
/** Avião não abre buraco em volta da pessoa: quem está atrás dele aparece riscado por cima, como nos carros. */
const inteiro = (f) => f.replace('uRecorte>0. && h>1.05', 'uRecorte>0. && h>99.');
/** Lata pintada: a cor vem da folha de pintura do avião; o resto (luz, pó, molhado, sangue) é o material do mundo. */
function peleDe(nome, tela) {
  const m = materialTingido(material({ a: `aviao_${nome}` })), t = new T.CanvasTexture(tela), antes = m.onBeforeCompile; t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; m.customProgramCacheKey = () => 'aviao_pele';
  m.onBeforeCompile = (s, r) => { antes(s, r); s.uniforms.uPele = { value: t }; s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec3 pele; varying vec3 vPele;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPele=pele;'); s.fragmentShader = inteiro(s.fragmentShader).replace('#include <common>', 'varying vec3 vPele; uniform sampler2D uPele;\n#include <common>').replace('#include <color_fragment>', '#include <color_fragment>\nif(vPele.z>.5) diffuseColor.rgb=texture2D(uPele,vPele.xy).rgb;').replace('roughnessFactor=mix(latRug,', 'roughnessFactor=mix(vPele.z>.5?max(latRug,.5):latRug,').replace('mix(.062,.03,', 'mix(vPele.z>.5?.036:.062,.03,'); }; return m;
}
/** Vidro do avião: menos espelho do céu que o do carro, para se ver quem está dentro. */
const vidroDe = () => { const m = material({ a: 'aviao_vidro', transparente: true }), antes = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { antes(s, r); s.fragmentShader = inteiro(s.fragmentShader).replace('float A=clamp(diffuseColor.a+dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.5)),0.,.97); gl_FragColor=vec4(outgoingLight/A,A);', 'vec3 cru=reflectedLight.directSpecular+reflectedLight.indirectSpecular, esp=reflectedLight.directSpecular*.8+reflectedLight.indirectSpecular*.3; float A=clamp(diffuseColor.a*.34+dot(esp,vec3(.4)),0.,.97); gl_FragColor=vec4((outgoingLight-cru+esp)/A,A);'); }; return m; };
/** Molde pronto para desenhar, com o lugar de cada ponto na folha. */
const montar = (m, tinge = 0) => { const g = juntar([[m, tinge]]), n = m.pos.length, a = new Float32Array(n); if (m.pele) a.set(m.pele); g.setAttribute('pele', new T.BufferAttribute(a, 3)); return g; };
/** Clarão redondo das luzes do avião. */
const brilho = () => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.18, '#ffffffb0'); g.addColorStop(0.5, '#ffffff22'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c); };

export class Avioes {
  constructor(raiz) { this.raiz = raiz; this.g = new T.Group(); this.g.name = 'avioes'; raiz.add(this.g); this.sim = null; this.t = 0; this.menos = 1; this.lotes = new Map(); this.fichas = new Map(); }
  async preparar(dados) {
    this.dados = dados; this.B = dados['balance/avioes']; this.mat = materialTingido(material({ a: 'tingido' })); this.po = new Particulas(this.g, 300, 'poeira do avião'); this.livres = [];
    { const map = brilho(), l = (color) => new T.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }); this.matLuz = { v: l('#ff4a30'), d: l('#46ff7c'), b: l('#fff4dc') }; } this.peles = new Map(); this.matVidro = vidroDe();
    this.plano = new T.PlaneGeometry(2, 2); this.lote('tecoteco', 0); await new Promise((ok) => setTimeout(ok));
  }
  /** Corpo por modelo e pintura; hélice inteira, torta ou nenhuma. */
  #novo(c, faz) { let l = this.lotes.get(c); if (!l) this.lotes.set(c, (l = faz())); return l; }
  #pele(modelo, pintura) { const c = `${modelo}_${pintura}`; let m = this.peles.get(c); if (!m) this.peles.set(c, (m = peleDe(c, (modelo === 'tecoteco' ? pintarTeco : pintarJato)(pintura, this.menos < 0.5 ? 0.5 : 1)))); return m; }
  lote(modelo, pintura, leve = false) { return this.#novo(`${modelo}|${pintura}|${leve}`, () => new Lote(this.g, montar(VOADORES[modelo].corpo(pintura, { leve })), this.#pele(modelo, pintura), { cap: 2 })); }
  movel(nome, pintura) { return this.#novo(`${nome}|${pintura}`, () => new Lote(this.g, montar(movel(nome, pintura)), this.#pele('tecoteco', pintura), { cap: 2 })); }
  helice(torta) { return this.#novo(`helice|${torta}`, () => new Lote(this.g, montar(moldeHelice(torta)), this.mat, { cap: 4 })); }
  vidro() { return this.#novo('vidro', () => new Lote(this.g, montar(vidros()), this.matVidro, { cap: 4, sombra: false, ordem: 3 })); }
gente(n) { return this.#novo(`gente|${n}`, () => new Lote(this.g, montar([piloto, rosto, cabelo, fone][n](), n < 3 ? 1 : 0), this.mat, { cap: 2 })); }
  #ficha(v, m) {
    let f = this.fichas.get(v.id); if (f) return f; f = { pa: r() * PI, disco: null, luzes: [], volta: 0, sobe: 0 };
    if (m.helice) { f.disco = new T.Mesh(this.plano, discoDe()); f.disco.frustumCulled = false; f.disco.renderOrder = 5; this.g.add(f.disco); } for (const k of ['v', 'd', 'b', 'b']) { const q = new T.Sprite(this.matLuz[k]); q.scale.setScalar(k === 'b' ? 0.5 : 0.34); q.frustumCulled = false; q.renderOrder = 6; q.visible = false; this.g.add(q); f.luzes.push(q); } this.fichas.set(v.id, f); return f;
  }
  #solta(id) { const f = this.fichas.get(id); if (!f) return; this.g.remove(...f.luzes); if (f.disco) this.g.remove(f.disco); f.disco?.material.dispose(); this.fichas.delete(id); }
  opcoes(o = {}) { this.menos = o.desempenho === 'leve' ? 0.4 : o.desempenho === 'medio' ? 0.7 : 1; if (this.po) this.po.tampa = this.menos; }
  ligar(sim) { this.desligar(); this.sim = sim; }
  desligar() { this.sim = null; if (this.semFuro) { U.uRecorte.value = this.semFuro; this.semFuro = 0; } for (const id of [...this.fichas.keys()]) this.#solta(id); for (const l of this.lotes.values()) { l.comecar(); l.fim(); } this.po?.limpar(); }
  quadro(dt, alfa, vista) {
    const { sim } = this; if (!sim?.avioes) return; dt = Math.min(dt, 0.1); this.#vista(sim.avioes.meu, vista.tela); const anda = sim.pausado ? 0 : dt; this.t += anda; const c = vista.centro, raio = vista.raio + 14; for (const l of this.lotes.values()) l.comecar();
    for (const v of sim.avioes.lista) { const m = this.B.modelos[v.modelo]; if (!m || v.longe || !v.posto && !v.voando || Math.abs(v.x - c.x) > raio || Math.abs(v.z - c.z) > raio) { this.#solta(v.id); continue; } this.#desenhar(v, m, anda, alfa); }
    for (const l of this.lotes.values()) l.fim(); this.po.quadro(anda, c.y); ATRAS.tem = sim.avioes.meu ? false : ATRAS.tem || this.#tampa(sim);
  }
  /** A pessoa está atrás da asa ou do corpo de um avião, para quem olha de cima? Segue a linha dela até a câmera. */
  #tampa(sim) {
    const j = sim.jogador, o = U.uCamera.value, inc = U.uInclina.value || 1; for (const v of sim.avioes.lista) { const dx = j.x - v.x, dz = j.z - v.z, m = this.B.modelos[v.modelo]; if (!m || v.quebrado || Math.abs(dx) > 14 || Math.abs(dz) > 14) continue; const sn = Math.sin(v.ang), cs = Math.cos(v.ang), meia = m.largo_m / 2 + 0.1, asa = m.asa_y_m + (m.helice ? 0.4 : 0.1);
      for (let t = 0; t < 5; t += 0.35) { const y = (j.y || 0) - v.y + 1.1 + t * inc, wx = dx + o.x * t, wz = dz + o.z * t, lx = Math.abs(wx * cs - wz * sn), lz = wx * sn + wz * cs; if (y < m.alto_m && lx < meia && Math.abs(lz) < m.comp_m / 2) return true; if (Math.abs(y - asa) < 0.35 && lx < m.enverga_m / 2 && Math.abs(lz - (m.helice ? 0 : m.asa_z_m)) < 1.1) return true; } }
    return false;
  }
  /** Quem pilota vê longe: a câmera abre conforme sobe e acelera, e mostra mais do lado para onde o avião vai. */
  #vista(v, cam) { if (!cam) return; const noAr = !!v && !v.longe && !v.solo; if (noAr !== !!this.semFuro) { if (noAr) { this.semFuro = U.uRecorte.value || 3.4; U.uRecorte.value = 0; } else { U.uRecorte.value = this.semFuro; this.semFuro = 0; } } /* no ar não há parede tampando ninguém: sem isto as casas e a própria asa se abriam em pontinhos */ if (!v || v.longe) { cam.voo = null; return; } const V = this.B.vista, h = this.sim.avioes.alto(v), q = (cam.voo ||= { metros: 0, x: 0, z: 0 }), f = Math.min(1, v.vel / V.cheia_ms); q.metros = V.chao_m + (V.alto_m - V.chao_m) * Math.max(Math.min(1, h / V.cheia_alto_m), f * 0.55); q.x = Math.sin(v.ang) * v.vel * V.adiante_s; q.z = Math.cos(v.ang) * v.vel * V.adiante_s; }
  #desenhar(v, m, dt, alfa) {
    const { sim } = this, f = this.#ficha(v, m), x = v.xa + (v.x - v.xa) * alfa, z = v.za + (v.z - v.za) * alfa, y = v.ya + (v.y - v.ya) * alfa, ang = v.anga + (v.ang - v.anga) * alfa, chao = sim.avioes.chao(x, z) ?? f.chao ?? y; f.chao = chao; const h = Math.max(0, y - chao), hv = alturaVista(h), treme = v.motor === 'ligado' && v.solo ? Math.sin(this.t * 61) * 0.006 * (0.4 + v.giro) : 0;
    const incl = v.inclina + (v.quebrado ? 0 : v.pecas.pneu < 0.05 && v.solo ? 0.07 : 0), baixo = v.quebrado ? -0.35 : 0; M.compose(P.set(x, chao + hv + treme + baixo, z), Q.setFromEuler(E.set(-v.arfagem, ang, incl, 'YXZ')), UM); const suj = v.quebrado ? 0.6 : 0.12, teco = v.modelo === 'tecoteco', tom = 2.35; this.lote(v.modelo, v.pintura || 0, this.menos < 0.5).por(M, 1, 1, 1, v.sangue || 0, 0, suj, tom); if (v.quem === 'jogador') { const b = LACO.figuras?.bonecos.get(sim.jogador.id ?? 'jogador'); if (b) b.visto = -1; } /* o corpo em pé que o mundo desenharia no mesmo lugar */ if (teco) this.#cabine(v, f, dt, suj, tom);
    const e = VOADORES[v.modelo].helice; if (e && f.disco) { f.pa += dt * v.giro * 46; const rapido = v.giro > 0.2; if (!(v.pecas.helice <= 0.02 && v.quebrado)) { H.makeRotationZ(f.pa); H.setPosition(e[0], e[1], e[2]); H.premultiply(M); if (!rapido) this.helice(v.pecas.helice < 0.45 ? 1 : 0).por(H, 1, 1, 1, v.sangue || 0, 0, suj, 0); } f.disco.visible = rapido; if (rapido) { H.makeScale(0.97, 0.97, 1); H.setPosition(e[0], e[1], e[2]); H.premultiply(M); f.disco.matrixAutoUpdate = false; f.disco.matrix.copy(H); f.disco.matrixWorldNeedsUpdate = true; f.disco.material.uniforms.giro.value = f.pa; f.disco.material.uniforms.op.value = 0.45 + 0.4 * v.giro; f.disco.material.uniforms.dia.value = 1 - TEMPO.noite * 0.9; } }
    const luz = v.motor === 'ligado', pts = teco ? [[5.53, 2.39, 0.14], [-5.53, 2.39, 0.14], [0, 2.72, -4.62], [-0.235, 0.853, 2.52]] : [[7.15, 2.02, -2.66], [-7.15, 2.02, -2.66], [0, 4.62, -7.6], [0, 0.62, 5.08]]; f.luzes.forEach((q, i) => { if (i === 3) { P.set(...pts[3]).applyMatrix4(M); const o = U.uCamera.value, de = (o.x * Math.sin(ang) + o.z * Math.cos(ang)) / Math.sqrt(1 + (U.uInclina.value || 0) ** 2); q.visible = luz && de > 0.1; q.scale.setScalar(0.25 + 1.5 * Math.max(0, de) ** 6); q.position.copy(P); return; } q.visible = luz && (i < 2 || this.t % 1.2 < 0.12); if (!q.visible) return; P.set(...pts[i]).applyMatrix4(M); q.position.copy(P); });
    if (!dt) return; const s = Math.sin(ang), k = Math.cos(ang);
    // corrida no chão: cada roda puxa o seu rastro de poeira, e a esteira da hélice abre atrás da cauda
    if (v.solo && v.vel > 3) { const n = Math.min(3, v.vel * 2.2 * dt * this.menos * 3); for (let i = 0; i < n; i++) { if (i + 1 > n && r() > n - i) break; const l = (r() < 0.5 ? 1 : -1) * (teco ? 1.17 : 1.35) + vai(0.12), a = -0.5 - r() * 0.8; this.po.soltar(x + s * a + k * l, chao + 0.1, z + k * a - s * l, s * v.vel * 0.25 + vai(0.7), 0.5 + r() * 1.1, k * v.vel * 0.25 + vai(0.7), 1 + r() * 1.1, 0.22, 1.5 + v.vel * 0.05, 0.4, 0.31, 0.22, 0.24, FORMA.nuvem, 0, 1); } }
    if (v.solo && v.giro > 0.2) { const n = 34 * dt * v.giro * this.menos * (v.vel > 3 ? 1.5 : 1); for (let i = 0; i < n; i++) { if (i + 1 > n && r() > n - i) break; const l = vai(1.6), a = -r() * m.comp_m * 0.5; this.po.soltar(x + s * a - k * l, chao + 0.12, z + k * a + s * l, -s * (3 + 6 * v.giro) + vai(1), 0.3 + r() * 0.8, -k * (3 + 6 * v.giro) + vai(1), 0.7 + r() * 0.8, 0.25, 1.5, 0.42, 0.36, 0.29, 0.2, FORMA.nuvem, 0, 1.2); if (r() < 0.2) this.po.soltar(x + s * a - k * l, chao + 0.15, z + k * a + s * l, -s * 7 + vai(1.5), 1 + r() * 2, -k * 7 + vai(1.5), 1.2, 0.05, 0.05, 0.3, 0.27, 0.18, 1, FORMA.caco, 3, 0.8); } }
    const ruim = v.quebrado ? 1 : v.engasga > 0 ? 0.9 : v.motor === 'ligado' && v.pecas.motor < 0.5 ? 0.5 : v.partida ? 0.6 : 0; if (ruim && r() < ruim * 22 * dt) { P.set(m.helice ? -0.26 : 0.2, m.helice ? 0.48 : 1, m.helice ? 1.45 : -m.comp_m * 0.35).applyMatrix4(M); this.po.soltar(P.x, P.y, P.z, vai(0.3) - s * 0.6, 0.7, vai(0.3) - k * 0.6, 1.6 + r(), 0.25, 1.5, 0.07, 0.07, 0.07, 0.42, FORMA.nuvem, 0, 0.5); }
  }
  /** Aileron, profundor e leme seguem o comando de quem pilota; vidro por cima; gente no banco quando há quem pilote. */
  #cabine(v, f, dt, suj, tom) {
    const q = 1 - Math.exp(-9 * dt), e = v.entrada || {}, vivo = !!v.quem && !v.quebrado; f.volta += ((vivo ? e.volta || 0 : 0) - f.volta) * q; f.sobe += ((vivo ? e.sobe || 0 : -0.35) - f.sobe) * q; const treme = v.vel > 12 ? Math.sin(this.t * 37) * 0.012 : 0;
    const giro = { aileronD: -0.36 * f.volta + treme, aileronE: -0.36 * f.volta - treme, profundor: 0.42 * f.sobe + treme, leme: 0.4 * f.volta }; for (const n in giro) { const [a, b] = MOVEIS[n]; EIXO.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); H.makeRotationAxis(EIXO, giro[n]); H.setPosition(a[0], a[1], a[2]); H.premultiply(M); this.movel(n, v.pintura || 0).por(H, 1, 1, 1, v.sangue || 0, 0, suj, tom); }
    this.vidro().por(M, 1, 1, 1, v.sangue || 0, 0, suj, 0); if (v.quem) this.#gente(v);
  }
  /** Quem voa vai sentado, com a própria roupa, pele e cabelo. */
  #gente(v) { const eu = v.quem === 'jogador', a = (eu && this.sim.jogador.aparencia) || {}, r = a.roupas || {}, cor = (h, p) => COR.set(/^#[0-9a-f]{6}$/i.test(h || '') ? h : p); let c = cor(r.casaco?.cor || r.tronco?.cor, '#6d6248'); this.gente(0).por(M, c.r, c.g, c.b); c = cor(a.pele, '#8d5a3a'); this.gente(1).por(M, c.r, c.g, c.b); c = cor(a.cabelo?.cor, '#1b1512'); this.gente(2).por(M, c.r, c.g, c.b); this.gente(3).por(M); }
}
