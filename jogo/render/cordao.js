// A beira do mapa na tela: o gás verde em camadas baixas que andam com o vento (pintado no acabamento, render/pos.js), o que ele matou no chão, a fita de aviso,
// quem ficou de pé lá dentro e a cena da morte. Só lê sim.cordao. Longe da beira não custa nada: uGas.x fica em zero e nenhuma peça é posta.
import * as T from '/assets/three/three.module.js';
import { material } from './material.js';
import { Molde } from './pecas.js';
import { Lote } from './_particulas.js';
import { PISO } from '../world/tabelas.js';
import { limitar, degrauSuave, misturar } from '../core/contas.js';

/** Malha em volta da câmera: metros até a linha, altura do chão e água, para o acabamento saber onde e quão alto é o gás. */
const N = 96, PASSO = 2.75, LADO = N * PASSO, dados4 = new Uint16Array(N * N * 4), meio = T.DataUtils.toHalfFloat;
const malha = new T.DataTexture(dados4, N, N, T.RGBAFormat, T.HalfFloatType); malha.minFilter = malha.magFilter = T.LinearFilter; malha.wrapS = malha.wrapT = T.ClampToEdgeWrapping; malha.needsUpdate = true;
/** Ruído pronto numa folha que se repete: uma leitura no lugar de quatro sorteios por ponto. */
const R256 = 256, folhaR = new Uint8Array(R256 * R256 * 4); for (let i = 0, h = 0x9e3779b9; i < folhaR.length; i++) { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; folhaR[i] = h >>> 24; }
const ruidos = new T.DataTexture(folhaR, R256, R256, T.RGBAFormat, T.UnsignedByteType); ruidos.minFilter = ruidos.magFilter = T.LinearFilter; ruidos.wrapS = ruidos.wrapT = T.RepeatWrapping; ruidos.needsUpdate = true;
/** uGas: x liga (0 a 1), y quanto a pessoa já respirou, z o relógio de depois da linha, w a hora da cena da morte (0 a 1). uGasOnde: canto da malha (x, z), lado em metros, altura de referência. */
export const UGAS = { tGas: { value: malha }, tGasR: { value: ruidos }, uGas: { value: new T.Vector4() }, uGasOnde: { value: new T.Vector4(0, 0, LADO, 0) }, /** Quem joga: x, y, z e o raio em que o ar ralea para dar para ver a pessoa. */ uGasEu: { value: new T.Vector4(0, 0, 0, 3.6) } };
/** Entra no acabamento. gasDaBeira mistura o gás na cor já tratada: assim ele continua verde de noite, quando o resto vai para o azul. */
export const GAS_GLSL = `uniform sampler2D tGas, tGasR; uniform vec4 uGas, uGasOnde, uGasEu; float gasRuido(vec2 p){ vec2 i=floor(p), f=p-i; return textureLod(tGasR,(i+f*f*(3.-2.*f)+.5)/256.,0.).x; }
float gasForte(float f){ return f>112.?.05*smoothstep(262.,112.,f):f>0.?mix(.05,.36,pow(1.-f/112.,1.45)):mix(.36,1.25,smoothstep(0.,-40.,f)); }
/* o relevo do gás visto de cima, 0 a 1: rolo grande torcido, rolo médio e fiapo esticado no rumo do vento. Cada tamanho anda na sua pressa. */
float gasRolo(vec2 q, vec2 vt){ vec2 d=(vec2(gasRuido((q-vt*.35)*.043),gasRuido((q.yx+vt*.3)*.043+7.3))-.5)*11.; vec2 r=q-vt+d*.9; r=vec2(r.x*.84+r.y*.54,r.y*.84-r.x*.54); return gasRuido((q-vt*.5+d)*.062)*.46+gasRuido((q-vt*.8+d*1.2)*.15)*.27+gasRuido(r*vec2(.13,.42))*.17+gasRuido((q-vt*1.7+d*.4)*.95)*.10; }
vec3 gasTom(float l, float dia){ vec3 d=l<.5?mix(vec3(.060,.080,.027),vec3(.170,.196,.066),l*2.):mix(vec3(.170,.196,.066),vec3(.41,.43,.18),l*2.-1.), n=mix(vec3(.0014,.0030,.0014),vec3(.0225,.0400,.0135),l*l*(3.-2.*l)); return mix(n,d,dia); }
vec3 gasDaBeira(vec3 x, vec3 p, bool vazio){
  vec3 w=normalize((uParaMundo*vec4(0.,0.,1.,0.)).xyz); /* para a câmera: a vista não tem perspectiva */ if(vazio) p+=w*((uBase-p.y)/w.y);
  /* o chão que fica atrás deste ponto da tela, achado pela malha: muda macio de um ponto ao outro, então o gás não quebra em muro, degrau nem telhado */
  vec3 b=p+w*((uGasOnde.w-p.y)/w.y); vec4 m; float chao=uGasOnde.w; for(int i=0;i<2;i++){ m=textureLod(tGas,clamp((b.xz-uGasOnde.xy)/uGasOnde.z,vec2(.006),vec2(.994)),0.); chao=m.g+uGasOnde.w; b+=w*((chao-b.y)/w.y); }
  float f=m.r; if(f>262.) return x; float s=gasForte(f), cheio=smoothstep(12.,-44.,f), H=f>112.?mix(2.6,1.2,smoothstep(112.,250.,f)):f>0.?mix(4.6,2.6,f/112.):mix(4.6,9.,smoothstep(0.,-60.,f)); H=mix(H,min(H,1.15),uGas.w); s*=mix(1.,1.6,uGas.w)*mix(mix(.30,.07,smoothstep(2.,-16.,f)),1.,smoothstep(uGasEu.w*.25,uGasEu.w,length(cross(p-uGasEu.xyz,w)))); /* na cena da morte o ar baixa até a cintura: dá para ver quem ficou de pé */ vec3 topo=b+w*(H/w.y); float L=(chao+H-max(p.y,chao-3.))/w.y; if(L<=0.) return x; L=min(L,H/w.y);
  float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))-.5, T=1., alto=0., soma=0.; vec2 vt=uTempo*vec2(1.05,.68), onde=vec2(0.);
  for(int i=0;i<5;i++){ /* de cima para baixo, como o olho vê */ vec3 r=topo-w*L*((float(i)+.5)/5.), q=r-w*L*j*mix(.17,.05,cheio); float h=clamp((q.y-chao)/H,0.,1.), n=gasRolo(q.xz+vec2(h*3.),vt), corte=mix(.36,.70,h)-cheio*mix(.34,.16,h); float a=1.-exp(-smoothstep(corte-.15,corte+.19,n)*s*L*.48); float u=T*a; soma+=u; alto+=u*(h*.55+n*.75); onde+=u*r.xz; T*=1.-a; }
  float A=vazio?smoothstep(262.,70.,f):soma; if(A<.003) return x; float k=1./max(soma,.0001); alto*=k; onde=soma>.0001?onde*k:p.xz; A*=uGas.x*(1.-uDentro*.55*step(0.,f)); float dia=clamp(dot(uNevoaCor,vec3(.3,.6,.1))*uExpo*2.6,0.,1.);
  { /* fio e galho fino acima do gás: a profundidade falha num ponto sim, outro não; a cor escura diz que ali tem coisa */ float eu=fundo(vUv), perto=min(min(fundo(vUv+vec2(uPx.x,0.)),fundo(vUv-vec2(uPx.x,0.))),min(fundo(vUv+vec2(0.,uPx.y)),fundo(vUv-vec2(0.,uPx.y)))); if(eu-perto>.9&&p.y+w.y*(eu-perto)>chao+H*.8) { vec3 v=vec3(.3,.6,.1); vec2 u=uPx*2.; float aqui=dot(textureLod(tCor,vUv,0.).rgb,v), volta=.25*dot(textureLod(tCor,vUv+vec2(u.x,0.),0.).rgb+textureLod(tCor,vUv-vec2(u.x,0.),0.).rgb+textureLod(tCor,vUv+vec2(0.,u.y),0.).rgb+textureLod(tCor,vUv-vec2(0.,u.y),0.).rgb,v); A*=mix(1.,smoothstep(.5,.95,aqui/max(volta,.00001)),.92); } }
  float rolo=gasRolo(onde,vt), luz=rolo-gasRolo(onde+vec2(-2.4,-1.5),vt); /* a face virada para a claridade acende, a outra afunda */
  float l=clamp(mix(.20+(alto-.42)*1.05,.40+(rolo-.5)*1.15,cheio)+luz*1.25,0.,1.); vec3 c=gasTom(l,dia); float pulsa=.72+.28*sin(uTempo*.37+gasRuido(b.xz*.03)*9.); c*=mix(pulsa*mix(.55,1.35,smoothstep(90.,-40.,f)),1.,dia); c+=uClarao*vec3(.20,.24,.10)*l;
  for(int i=0;i<10;i++){ vec3 q=topo-w*L*.5-uLuzPos[i].xyz; float r=length(q)/uLuzPos[i].w; if(r<1.) c+=uLuzCor[i]*vec3(.75,.95,.42)*(1.-r)*(1.-r)*(.07+.16*l); } if(uLantPos.y>-50.){ vec3 q=p-uLantPos.xyz; float r=length(q.xz), an=acos(clamp(dot(q.xz/max(r,.01),uLantDir.xy),-1.,1.)); c+=vec3(.66,.82,.36)*uLantDir.w*smoothstep(uLantDir.z,uLantDir.z*.3,an)*max(0.,1.-r/uLantPos.w)*(.04+.10*l); }
  if(!vazio&&m.b>.02&&f<200.){ /* nata verde por cima da água, com veio claro na beira de cada mancha */ vec2 t=vec2(uTempo*.021,-uTempo*.015), z=p.xz; float o=gasRuido(z*.13+t+vec2(gasRuido(z*.27-t),gasRuido(z.yx*.24+t*1.3))*2.2)*.72+gasRuido(z*.71+t*3.)*.28, nata=smoothstep(.40,.70,o), veio=smoothstep(.13,.0,abs(fract(o*5.5+gasRuido(z*.4)*.6)-.5))*smoothstep(.36,.5,o); float q=smoothstep(200.,50.,f)*smoothstep(.02,.6,m.b)*(1.-smoothstep(.5,1.3,p.y-chao)); x=mix(x,x*vec3(.42,.62,.26)+vec3(.022,.032,.007)*(dia*.95+.05),nata*q*.88); x+=vec3(.030,.044,.012)*veio*q*(dia*.95+.08); }
  return mix(x,c,A); }
/* o corpo de quem respira: a vista esverdeia e fecha pelas beiras */
vec3 gasNoOlho(vec3 x, vec2 q){ float e=uGas.y, z=uGas.z, r=length(q); float l=dot(x,vec3(.25,.65,.1)); x=mix(x,l*vec3(.70,1.12,.36)+vec3(.004,.008,.001),clamp(e*.62+z*.3,0.,.85)*mix(.55,1.,smoothstep(.1,.6,r))); float pulso=.03*sin(uTempo*(4.+5.*z))*e; float dentro=mix(mix(1.02,.30,e),.02,z*z), fora=mix(mix(1.55,.78,e),.34,z*z); return x*(1.-smoothstep(dentro+pulso,fora+pulso,r)*clamp(e*1.05+z,0.,.97)); }
`;

const sorte = (x, z, n) => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(n | 0, 982451653); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const MAT = new T.Matrix4(), ONDE = new T.Vector3(), GIRO = new T.Quaternion(), EULER = new T.Euler(0, 0, 0, 'YXZ'), TAM3 = new T.Vector3(), AGUA = new Set([PISO.agua_rasa, PISO.agua_funda]);
const matriz = (x, y, z, ry, rx = 0, rz = 0, s = 1, sz = s) => MAT.compose(ONDE.set(x, y, z), GIRO.setFromEuler(EULER.set(rx, ry, rz)), TAM3.set(s, s, sz));

// ---- peças ---------------------------------------------------------------------------------------------------------
/** Passarinho de barriga para cima, asa aberta. Quase branco: a cor vem de cada um. */
function passarinho() {
  const m = new Molde().com({ sup: 'pano', cor: '#d8d2c6', varia: 0.12 }); m.bola(0.05, 0, 0.044, 0, { s: [1, 0.86, 1.62], lados: 10 }); m.bola(0.031, 0.012, 0.036, 0.098, { lados: 9 }); m.tubo(0.001, 0.008, 0.032, 0.016, 0.034, 0.138, { rx: Math.PI / 2, cor: '#4a4238', lados: 5 });
  const asa = [[0, -0.045], [0.05, -0.062], [0.105, -0.075], [0.15, -0.066], [0.125, -0.02], [0.08, 0.024], [0.035, 0.044], [0, 0.04]]; m.chapa(asa, 0.006, 0.035, 0.012, 0.012, { rx: -Math.PI / 2, rz: 0.12, cor: '#a39c8e' }); m.chapa(asa, 0.006, -0.032, 0.016, 0.004, { rx: -Math.PI / 2, ry: 0.35, s: [-0.72, 1, 1], cor: '#a39c8e' });
  m.chapa([[-0.014, 0], [0.014, 0], [0.034, -0.085], [0, -0.076], [-0.03, -0.09]], 0.005, 0, 0.022, -0.07, { rx: Math.PI / 2, cor: '#8f887a' }); for (const l of [-1, 1]) { m.vara([l * 0.014, 0.08, -0.03], [l * 0.022, 0.118, -0.042], 0.0028, { cor: '#6b5a44', lados: 4 }); m.vara([l * 0.022, 0.118, -0.042], [l * 0.03, 0.112, -0.02], 0.0024, { cor: '#6b5a44', lados: 3 }); } return m.geometria();
}
/** Peixe boiando de lado, barriga clara para o céu. */
function peixe() {
  const m = new Molde().com({ sup: 'pele', cor: '#cfd2c2', varia: 0.08, rug: 0.32 }); m.bola(0.062, 0, 0.012, 0, { s: [0.95, 0.52, 2.5], lados: 12 }); m.bola(0.05, -0.024, 0.006, -0.004, { s: [0.8, 0.5, 2.7], cor: '#7d8674', lados: 10 }); m.chapa([[0, 0], [0.045, 0.075], [0.012, 0.062], [-0.03, 0.082], [-0.018, 0.02]], 0.006, 0, 0.012, -0.145, { rx: -Math.PI / 2, cor: '#8b937f' }); m.chapa([[0, -0.03], [0.05, 0.0], [0, 0.04]], 0.005, 0.045, 0.02, 0.02, { rx: -Math.PI / 2, cor: '#969d88' }); m.bola(0.0095, 0.018, 0.036, 0.118, { cor: '#efece0', rug: 0.15, lados: 7 }); m.bola(0.005, 0.02, 0.043, 0.119, { cor: '#14120f', lados: 5 }); return m.geometria();
}
function estaca() { const m = new Molde().com({ sup: 'madeira', cor: '#7c6a50', varia: 0.14 }); m.tubo(0.02, 0.026, 1.22, 0, 0.55, 0, { lados: 6 }); m.tubo(0.002, 0.021, 0.05, 0, 1.18, 0, { lados: 6 }); m.caixa(0.052, 0.07, 0.052, 0, 1.02, 0, { cor: '#c9a21c', sup: 'plastico' }); m.chapa([[0, 0], [0.018, -0.34], [0.05, -0.30], [0.045, 0]], 0.004, 0.02, 1.0, 0.02, { cor: '#c9a21c', sup: 'plastico', ry: 0.5 }); return m.geometria(); }
/** Fita zebrada de um metro de comprimento no papel: cada vão estica a sua. */
function fita() { const m = new Molde(), n = 30; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, y = (t) => 1.02 - 0.2 * 4 * t * (1 - t) + Math.sin(t * 19) * 0.006, u = (a + b) / 2; m.caixa(0.004, 0.068, 1 / n + 0.0005, 0, y(u), u, { rx: -Math.atan2((y(b) - y(a)) * 1, (b - a) * 7), cor: i % 2 ? '#17150f' : '#d3a813', sup: 'plastico', varia: 0.04 }); } return m.geometria(); }
/** Quem ficou de pé: braço caído, cabeça baixa. Visto sempre através do gás. */
function parado(jeito) {
  const m = new Molde().com({ sup: 'pano', cor: '#8d8a82', varia: 0.1 }), c = '#3a3833', pele = '#77705f'; for (const l of [-1, 1]) { m.pilula(0.072, 0.3, l * 0.098, 0.68, l === jeito ? 0.03 : 0, { cor: c, s: [1, 1, 1.05] }); m.pilula(0.055, 0.34, l * 0.104, 0.27, l === jeito ? 0.0 : -0.015, { cor: c }); m.caixa(0.09, 0.075, 0.25, l * 0.108, 0.04, 0.045, { raio: 0.03, cor: '#1e1c19', sup: 'couro' }); }
  m.torno([[0.12, 0], [0.165, 0.05], [0.155, 0.2], [0.175, 0.38], [0.185, 0.47], [0.13, 0.55], [0.058, 0.585]], 0, 0.86, 0, { s: [1.12, 1, 0.72], lados: 14 }); for (const l of [-1, 1]) { m.pilula(0.05, 0.22, l * 0.225, 1.21, 0, { rz: l * 0.12 }); m.pilula(0.038, 0.22, l * 0.248, 0.93, 0.03, { rx: -0.12, cor: pele, sup: 'pele' }); m.bola(0.042, l * 0.252, 0.775, 0.05, { s: [0.75, 1.35, 0.9], cor: pele, sup: 'pele', lados: 8 }); }
  m.grupo({ x: 0.012 * jeito, y: 1.44, z: 0.02, rx: jeito > 0 ? 0.42 : -0.3, rz: 0.16 * jeito }, () => { m.tubo(0.048, 0.056, 0.1, 0, 0.03, 0, { cor: pele, sup: 'pele' }); m.bola(0.102, 0, 0.165, 0.016, { s: [0.86, 1.16, 1.0], cor: pele, sup: 'pele' }); m.bola(0.108, 0, 0.2, -0.012, { s: [0.9, 0.98, 1.0], cor: '#211d18', sup: 'cabelo' }); }); return m.geometria();
}
const PENAS = [[0.42, 0.33, 0.24], [0.5, 0.36, 0.2], [0.62, 0.55, 0.22], [0.1, 0.1, 0.11], [0.55, 0.56, 0.58], [0.36, 0.38, 0.3]], ROUPA = [[0.5, 0.42, 0.38], [0.3, 0.36, 0.46], [0.56, 0.52, 0.44], [0.24, 0.26, 0.24], [0.52, 0.3, 0.26], [0.36, 0.4, 0.34]];

export class Cordao {
  constructor(raiz) { this.raiz = new T.Group(); this.raiz.name = 'cordao'; raiz.add(this.raiz); this.sim = null; this.t = 0; this.zerar(); }
  zerar() { this.cx = this.cz = 1e9; this.quando = -1; this.px = this.pz = 1e9; this.versao = -1; this.gente = []; this.morto = 0; this.perto = false; UGAS.uGas.value.set(0, 0, 0, 0); }
  async preparar() { const o = { recorte: false }, um = (g, op) => new Lote(this.raiz, g, material(o), op); this.L = { ave: um(passarinho()), peixe: um(peixe(), { sombra: false }), estaca: um(estaca()), fita: um(fita()), a: um(parado(1)), b: um(parado(-1)) }; }
  opcoes(o = {}) { this.muito = o.desempenho === 'leve' ? 0.5 : 1; }
  ligar(sim) { this.desligar(); this.sim = sim; this.soltar = [sim.eventos.em('setor:entrou', () => { this.px = 1e9; }), sim.eventos.em('jogador:nasceu', () => { this.morto = 0; })]; }
  desligar() { for (const f of this.soltar || []) f(); this.soltar = null; if (this.L) for (const l of Object.values(this.L)) { l.comecar(); l.fim(); } this.sim = null; if (this.tela) this.tela.desvio = null; this.zerar(); }

  quadro(dt, alfa, vista) {
    const { sim } = this, C = sim?.cordao; if (!C || !this.L) return; this.t += dt; this.tela = vista.tela; const c = vista.centro, B = C.B.faixa, f = C.folga(c.x, c.z), perto = C.vale !== false && f < 262 + vista.raio, u = UGAS.uGas.value; const k = 1 - Math.exp(-dt * 2.5);
    u.y += (Math.max(C.exposto, 0) - u.y) * k; u.z += ((C.morte ? 0 : C.fim) - u.z) * (1 - Math.exp(-dt * 7)); if (C.morte) u.y += (0.12 - u.y) * (1 - Math.exp(-dt * 0.9)); this.#morte(dt, C, vista);
    if (!perto) { u.x = 0; if (this.perto) { this.perto = false; for (const l of Object.values(this.L)) { l.comecar(); l.fim(); } this.gente.length = 0; this.px = this.cx = 1e9; } return; } u.x = Math.min(1, u.x + dt * 0.8); if (!this.perto) { this.perto = true; u.x = 1; }
    const j = sim.jogador, eu = UGAS.uGasEu.value, raio = C.morte || !sim.veiculos.meu ? 3.6 : 5.5; eu.set(j.x, (j.y || 0) + 0.8, j.z, eu.w + (raio - eu.w) * k);
    if (Math.hypot(c.x - this.cx, c.z - this.cz) > 14 || this.versao !== C.linha.versao || this.t - this.quando > 4) this.#malha(c.x, c.z, C); if (Math.hypot(c.x - this.px, c.z - this.pz) > 7 || Math.abs(vista.raio - this.pr) > 6) this.#por(c, vista.raio, C, B); this.#gente(dt, C);
  }
  #malha(cx, cz, C) {
    const m = this.sim.mundo, x0 = Math.floor(cx - LADO / 2), z0 = Math.floor(cz - LADO / 2), ref = Number.isFinite(this.sim.jogador.y) ? this.sim.jogador.y : 0; this.cx = cx; this.cz = cz; this.versao = C.linha.versao; this.quando = this.t; let ultima = 0;
    for (let l = 0, p = 0; l < N; l++) for (let i = 0; i < N; i++, p += 4) { const x = x0 + (i + 0.5) * PASSO, z = z0 + (l + 0.5) * PASSO, y = m.altura(x, z, 0); if (y === y) ultima = y - ref; dados4[p] = meio(limitar(C.folga(x, z), -900, 900)); dados4[p + 1] = meio(ultima); dados4[p + 2] = AGUA.has(m.piso(x, z, 0)) ? 15360 : 0; dados4[p + 3] = 15360; } UGAS.uGasOnde.value.set(x0, z0, LADO, ref); malha.needsUpdate = true;
  }
  /** Tudo é sorteado pela posição no mapa: quem sai e volta acha o mesmo passarinho no mesmo lugar. */
  #por(c, raio, C, B) {
    const { L, sim } = this, m = sim.mundo, R = Math.min(78, raio + 9); this.px = c.x; this.pz = c.z; this.pr = raio; for (const k of ['ave', 'peixe', 'estaca', 'fita']) L[k].comecar(); const seco = (x, z) => { const X = Math.floor(x), Z = Math.floor(z); if (!m.pronto(X, Z)) return NaN; const y = m.altura(X, Z, 0); return y !== y || m.comodo(X, Z, 0) || m.solido(X, Z, 0) ? NaN : y; };
    const G = 3, i0 = Math.floor((c.x - R) / G), i1 = Math.ceil((c.x + R) / G), l0 = Math.floor((c.z - R) / G), l1 = Math.ceil((c.z + R) / G), novos = []; const est = new Map();
    for (let l = l0; l <= l1; l++) for (let i = i0; i <= i1; i++) {
      const x = (i + sorte(i, l, 1)) * G, z = (l + sorte(i, l, 2)) * G; if ((x - c.x) ** 2 + (z - c.z) ** 2 > R * R) continue; const f = C.folga(x, z); if (f > 236 || f < -120) continue; const q = sorte(i, l, 3), chance = (f > 0 ? degrauSuave(236, 26, f) * 0.3 : 0.24 * degrauSuave(-120, -10, f)) * this.muito; const agua = AGUA.has(m.piso(x, z, 0));
      if (q < (agua ? chance * 1.5 : chance)) { const s = sorte(i, l, 4), g = sorte(i, l, 5) * 6.283; if (agua) { const y = m.altura(x, z, 0); if (y === y) { const t = misturar(0.8, 1.9, s * s), v = 0.6 + sorte(i, l, 6) * 0.45; L.peixe.por(matriz(x, y + 0.015, z, g, 0, (sorte(i, l, 7) - 0.5) * 0.5, t), v, v, v * 0.94, 0, 0, 0, 1); } } else { const y = seco(x, z); if (y === y) { const p = PENAS[(s * PENAS.length) | 0], t = misturar(1.05, 1.75, sorte(i, l, 6)); L.ave.por(matriz(x, y + 0.004, z, g, (sorte(i, l, 7) - 0.5) * 0.3, (sorte(i, l, 8) - 0.5) * 1.1, t), p[0] * 1.5, p[1] * 1.5, p[2] * 1.5, 0, 0, 0, 1); } } }
      if (f < -13 && f > -78 && (i & 1) === 0 && (l & 1) === 0 && sorte(i, l, 9) < (sorte(i >> 3, l >> 3, 15) < 0.5 ? 0.74 : 0.2) * degrauSuave(-78, -40, f) + 0.05) { const y = seco(x, z); if (y === y) novos.push({ x, y, z, i, l, g: sorte(i, l, 10) * 6.283, s: misturar(0.9, 1.06, sorte(i, l, 11)), cor: ROUPA[(sorte(i, l, 12) * ROUPA.length) | 0], b: sorte(i, l, 13) < 0.5 }); }
    }
    // a fita segue a curva de onde o ar começa a arder; aqui e ali alguém arrancou
    const E = 7, d = { x: 0, z: 0 }, alvo = B.gas_m + 5; for (let l = Math.floor((c.z - R) / E); l <= Math.ceil((c.z + R) / E); l++) for (let i = Math.floor((c.x - R) / E); i <= Math.ceil((c.x + R) / E); i++) { let x = (i + 0.5) * E, z = (l + 0.5) * E; if (Math.abs(C.folga(x, z) - alvo) > E * 0.5) continue; for (let v = 0; v < 3; v++) { C.linha.paraDentro(x, z, d); const e = alvo - C.folga(x, z); x += d.x * e; z += d.z * e; } C.linha.paraDentro(x, z, d); if (AGUA.has(m.piso(x, z, 0))) continue; const y = seco(x, z); if (y !== y) continue; est.set(`${i},${l}`, { x, y, z, dx: d.x, dz: d.z, i, l }); }
    const lista = [...est.values()]; for (const e of lista) { const q = sorte(e.i, e.l, 21), tomba = q < 0.14 ? 1.25 : (q - 0.5) * 0.24; L.estaca.por(matriz(e.x, e.y, e.z, sorte(e.i, e.l, 22) * 6.283, tomba, (sorte(e.i, e.l, 23) - 0.5) * 0.2), 1, 1, 1, 0, 0, 0, 1); if (q < 0.14 || sorte(e.i, e.l, 24) < 0.22) continue; let b = null, bd = 13; for (const o of lista) { if (o === e || sorte(o.i, o.l, 21) < 0.14) continue; const vx = o.x - e.x, vz = o.z - e.z; if (vx * -e.dz + vz * e.dx <= 0.5) continue; const n = Math.hypot(vx, vz); if (n < bd) { bd = n; b = o; } } if (b) L.fita.por(matriz(e.x, e.y, e.z, Math.atan2(b.x - e.x, b.z - e.z), -Math.atan2(b.y - e.y, bd), 0, 1, Math.hypot(bd, b.y - e.y)), 1, 1, 1, 0, 0, 0, 1); }
    for (const k of ['ave', 'peixe', 'estaca', 'fita']) L[k].fim(); const antes = new Map(this.gente.map((p) => [`${p.i},${p.l}`, p.g])); for (const p of novos) p.g = antes.get(`${p.i},${p.l}`) ?? p.g; this.gente = novos; this.girou = true;
  }
  /** Eles não andam. Quando alguém morre ali, viram devagar para ver. */
  #gente(dt, C) {
    if (!this.girou && !C.morte) return; this.girou = false; const { a, b } = this.L; a.comecar(); b.comecar(); for (const p of this.gente) { if (C.morte && this.morto > 1.6 + sorte(p.i, p.l, 14) * 3) { const alvo = Math.atan2(C.morte.x - p.x, C.morte.z - p.z), falta = Math.atan2(Math.sin(alvo - p.g), Math.cos(alvo - p.g)); p.g += limitar(falta, -dt * 0.5, dt * 0.5); } (p.b ? b : a).por(matriz(p.x, p.y, p.z, p.g, 0, 0, p.s), p.cor[0], p.cor[1], p.cor[2], 0, 0, 0.35, 1); } a.fim(); b.fim();
  }
  /** A câmera sobe devagar e sai um pouco para fora: gás até onde a vista alcança, e quem ficou de pé. Nunca mais longe do que a beira do mapa deixa. */
  #morte(dt, C, vista) {
    const t = vista.tela, u = UGAS.uGas.value; if (!C.morte) { u.w = 0; if (t.desvio) t.desvio = null; this.morto = 0; return; } if (this.morto === 0) { this.de = t.alvoMetros; this.beira = null; } this.morto += dt; const q = degrauSuave(0.5, 6.5, this.morto), m = C.morte, anda = q * 25; u.w = q; const x = m.x + m.dx * anda, z = m.z + m.dz * anda, M = this.sim.dados['balance/cordao'].fim; const sobra = Math.max(20, Math.min(x, z, 6144 - x, 8192 - z) - 8), porMetro = t.alcance / Math.max(1, t.metros); t.desvio = { x: m.dx * anda, z: m.dz * anda }; t.alvoMetros = misturar(this.de, Math.max(this.de, Math.min(M.sobe_m, sobra / porMetro)), q);
  }
}
