// Fogo com volume, o mesmo para fogueira, tocha, casa em chamas e gente queimando: labareda de verdade dentro de uma caixa (o raio atravessa a chama e soma o que encontra),
// fagulha que sobe com o ar quente e marca que assenta em qualquer superfície (fuligem na parede, brasa no chão).
// Nada corta em serrote: a chama para onde está a superfície atrás dela, lida de uma cópia da profundidade da cena, tirada uma vez por quadro e só se há fogo na tela.
// O custo acompanha o tamanho na tela: de longe poucos passos, de perto muitos. Uso: zerar(); corpo(...); fagulhas(...); marca(...); pronto().
import * as T from '/assets/three/three.module.js';
import { U } from './material.js';
import { TEMPO } from './tempo.js';

// ---- cópia da profundidade ---------------------------------------------------------------------------------------------------
export const FUNDO = { tFundo: { value: null }, uFundo: { value: 0 }, uAltura: { value: 900 } };
let copia = null, feito = -1, semCopia = false;
/** Copia a profundidade do que já foi desenhado neste quadro (tudo que é opaco). Vai no onBeforeRender de quem precisa dela. */
export function copiarFundo(r) {
  if (semCopia || feito === r.info.render.frame) return; feito = r.info.render.frame; const de = r.getRenderTarget(); if (!de?.depthTexture) { FUNDO.uFundo.value = 0; return; }
  try {
    const { width: w, height: h } = de, gl = r.getContext(), S = r.state, P = r.properties; if (!copia || copia.width !== w || copia.height !== h) { copia?.depthTexture?.dispose(); copia?.dispose(); copia = new T.WebGLRenderTarget(w, h, { samples: 0, depthTexture: new T.DepthTexture(w, h, de.depthTexture.type), generateMipmaps: false }); r.initRenderTarget(copia); }
    const q = P.get(de), fonte = (de.samples > 0 && q.__webglMultisampledFramebuffer) || q.__webglFramebuffer; S.bindFramebuffer(gl.READ_FRAMEBUFFER, fonte); S.bindFramebuffer(gl.DRAW_FRAMEBUFFER, P.get(copia).__webglFramebuffer); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); S.bindFramebuffer(gl.FRAMEBUFFER, fonte); FUNDO.tFundo.value = copia.depthTexture; FUNDO.uFundo.value = 1; FUNDO.uAltura.value = h;
  } catch (e) { semCopia = true; FUNDO.uFundo.value = 0; console.warn('labareda: sem cópia da profundidade', e.message); }
}
/** Trechos para outros desenhos: no vértice, `vPr=PROJ;`; no fragmento, zFundo() dá a distância (negativa, na vista) do que está atrás deste ponto. */
export const PROJ = 'vec4(projectionMatrix[2][2],projectionMatrix[3][2],projectionMatrix[2][3],projectionMatrix[3][3])';
export const FUNDO_F = 'uniform highp sampler2D tFundo; uniform float uFundo; flat varying vec4 vPr; float zEm(ivec2 p){ float n=texelFetch(tFundo,p,0).r*2.-1.; return (vPr.y-n*vPr.w)/(n*vPr.z-vPr.x); } float zFundo(){ return uFundo<.5?-1e5:zEm(ivec2(gl_FragCoord.xy)); }';

// ---- ruído em 3 dimensões ----------------------------------------------------------------------------------------------------
let ruido = null;
function texturaDeRuido() { if (ruido) return ruido; const n = 32, d = new Uint8Array(n * n * n); let s = 20077; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s >>> 24; } ruido = new T.Data3DTexture(d, n, n, n); ruido.format = T.RedFormat; ruido.type = T.UnsignedByteType; ruido.minFilter = ruido.magFilter = T.LinearFilter; ruido.wrapS = ruido.wrapT = ruido.wrapR = T.RepeatWrapping; ruido.unpackAlignment = 1; ruido.needsUpdate = true; return ruido; }
const RUIDO3 = 'uniform highp sampler3D tRuido; float r3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture(tRuido,(i+f+.5)/32.).r; }';

// ---- labareda ----------------------------------------------------------------------------------------------------------------
// iPos: pé da chama e altura. iForma: meia largura, meia fundura, giro, semente. iJeito: força, para onde a ponta vai (x, z, em metros), tipo (0 solta, 1 saindo de um vão para o lado z da caixa, 2 em cima de um corpo: rala, para se ver quem queima).
const CORPO_V = `uniform float uAltura; uniform vec3 uVento; attribute vec4 iPos, iForma, iJeito; flat varying vec4 vPr, vPos, vForma, vJeito; flat varying vec2 vGiro; flat varying vec3 vCaixa; flat varying float vPassos; flat varying vec2 vVento; varying vec3 vW;
void main(){ vPr=${PROJ}; vPos=iPos; vForma=iForma; vGiro=vec2(cos(iForma.z),sin(iForma.z)); vec2 cai=vec2(iJeito.y*vGiro.x-iJeito.z*vGiro.y,iJeito.y*vGiro.y+iJeito.z*vGiro.x); vJeito=vec4(iJeito.x,cai,iJeito.w); vVento=uVento.xy*uVento.z; vVento=vec2(vVento.x*vGiro.x-vVento.y*vGiro.y,vVento.x*vGiro.y+vVento.y*vGiro.x)*iPos.w*.34; vCaixa=vec3(iForma.x*1.45+abs(cai.x)+abs(vVento.x),iPos.w,iForma.y*1.45+abs(cai.y)+abs(vVento.y)); vec3 l=vec3(position.x*2.*vCaixa.x,(position.y+.5)*vCaixa.y,position.z*2.*vCaixa.z);
  vW=iPos.xyz+vec3(l.x*vGiro.x+l.z*vGiro.y,l.y,-l.x*vGiro.y+l.z*vGiro.x); vec4 o=viewMatrix*vec4(vW,1.); gl_Position=projectionMatrix*o; vec4 c=viewMatrix*vec4(iPos.xyz+vec3(0.,iPos.w*.5,0.),1.); float px=iPos.w*projectionMatrix[1][1]*.5*uAltura/(projectionMatrix[3][3]>.5?1.:max(.4,-c.z)); vPassos=floor(clamp(9.+px*.06,9.,48.)); }`;
const CORPO_F = `uniform float uTempo; ${FUNDO_F} ${RUIDO3} flat varying vec4 vPos, vForma, vJeito; flat varying vec2 vGiro; flat varying vec3 vCaixa; flat varying float vPassos; flat varying vec2 vVento; varying vec3 vW;
vec3 paraCaixa(vec3 v){ return vec3(v.x*vGiro.x-v.z*vGiro.y,v.y,v.x*vGiro.y+v.z*vGiro.x); }
void main(){
  bool reta=vPr.w>.5; vec3 frente=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]); vec3 rd=reta?frente:normalize(vW-cameraPosition), ro=reta?vW-rd*(vCaixa.x+vCaixa.y+vCaixa.z)*2.5:cameraPosition;
  vec3 o=paraCaixa(ro-vPos.xyz), d=paraCaixa(rd); vec3 id=1./(d+sign(d)*1e-5+vec3(equal(d,vec3(0.)))*1e-5), a=(vec3(-vCaixa.x,0.,-vCaixa.z)-o)*id, b=(vCaixa-o)*id, mn=min(a,b), mx=max(a,b); float t0=max(max(mn.x,max(mn.y,mn.z)),0.), t1=min(mx.x,min(mx.y,mx.z));
  float zo=(viewMatrix*vec4(ro,1.)).z, dz=dot(rd,frente), fundo=(zo-zFundo())/max(dz,1e-4); t1=min(t1,fundo); if(t1<=t0) discard;
  float h=vPos.w, s=vForma.w, forca=vJeito.x, vao=vJeito.w, N=vPassos, passo=(t1-t0)/N, g=fract(sin(dot(gl_FragCoord.xy+floor(mod(uTempo*60.,61.))*3.7,vec2(12.9898,78.233)))*43758.5453); g=mix(.5,g,clamp((N-8.)/22.,.18,1.)); /* de longe, poucos passos e quase sem grão */ 
  float t=uTempo*(1.75+s*.5)/sqrt(max(h,.12)); vec3 semente=vec3(s*37.,s*91.,s*53.); 
  float larg=1.7*h/(vForma.x+vForma.y), k=clamp(larg*.5,.75,2.2); vec3 cor=vec3(0.); float resta=1.;
  for(float i=0.;i<48.;i++){ if(i>=N||resta<.03) break; float q=t0+(i+g)*passo; vec3 m=o+d*q; float y=m.y/h; vec2 meio=(vJeito.yz+vVento)*y*y; if(vao>.5&&vao<1.5) meio.y+=vForma.y*(-.72+1.15*smoothstep(0.,.62,y)); 
    vec3 u=vec3((m.xz-meio)/vForma.xy,y); vec3 p=vec3(m.x,m.y,m.z)/h*vec3(k,1.,k)+semente; // tudo em alturas de chama: labareda grande tem língua grande e anda devagar
    float w1=r3(p*vec3(2.3,2.5,2.3)-vec3(0.,t*.95,0.)), w2=r3(p*vec3(2.3,2.5,2.3)+vec3(11.3,-t*1.,5.1)); u.xy+=(vec2(w1,w2)-.5)*(.25+1.9*y); // a chama inteira serpenteia
    float n1=r3(p*vec3(5.,2.9,5.)-vec3(0.,t*1.35,0.)+w1*.8), n2=r3(p*vec3(10.5,5.8,10.5)-vec3(0.,t*2.3,0.)+w2*1.4); float n=mix(n1,n2,N<15.?.2:.36); if(N>11.) n=mix(n,r3(p*vec3(25.,11.,25.)-vec3(0.,t*3.7,0.)+w1*2.),N>24.?.25:.17);
    float perfil=mix(.62,1.,smoothstep(0.,.2,y))*pow(max(0.,1.-y),.82); float f=1.-length(u.xy)/max(perfil,.03); f=f*.95+(n-.5)*(1.15+1.75*y)-smoothstep(.32,1.02,y)*.3-(1.-forca)*.3; 
    float den=smoothstep(.0,.22,f)*smoothstep(0.,.1,y+.02)*smoothstep(1.,.86,y); den*=smoothstep(0.,.05*h+.03,fundo-q)*smoothstep(1.,.78,abs(m.x)/vCaixa.x)*smoothstep(1.,.78,abs(m.z)/vCaixa.z); if(den<.004) continue;
    float dobra=1.-abs(2.*n2-1.); float quente=clamp(f*1.05-y*.42+.14+(dobra*dobra-.5)*.62,0.,1.); // folhas dobradas: a borda da dobra é a parte clara
    vec3 c=mix(vec3(.2,.014,.001),vec3(.95,.135,.006),smoothstep(0.,.34,quente)); c=mix(c,vec3(1.9,.52,.04),smoothstep(.3,.66,quente)); c=mix(c,vec3(2.7,1.3,.27),smoothstep(.64,1.,quente)); c*=mix(.62,1.22,smoothstep(.25,.75,n));
    float da=1.-exp(-den*passo*(5.2+quente*5.)*(vao>1.5?.33:1.)/(h*.32)); cor+=c*da*resta; resta*=1.-da*.93; }
  float al=1.-resta; if(al<.008) discard; gl_FragColor=vec4(cor*(.85+.45*forca)*mix(.74,1.,clamp((N-9.)/12.,0.,1.)),al*.9); }`;

// ---- fagulha -----------------------------------------------------------------------------------------------------------------
// iPos: de onde sai e até que altura vai. iJeito: semente, quanto se espalha, tamanho em metros, força. Cada uma renasce sozinha, num lugar e num caminho novos.
const FAG_V = `uniform float uTempo, uAltura; uniform vec3 uVento; attribute vec4 iPos, iJeito; varying vec2 vUv; varying vec4 vC;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
vec3 onde(float t,float a,float b,float c){ float s=iJeito.y; vec3 p=vec3((a-.5)*s*2.,0.,(b-.5)*s*2.); p.y=iPos.w*(1.-(1.-t)*(1.-t))*(.45+.55*c); p.xz+=vec2(sin(t*9.+a*30.)+sin(t*21.+c*17.)*.45,cos(t*8.+b*27.)+cos(t*19.+a*13.)*.45)*(.05+.16*t)*iPos.w*.42; p.xz+=uVento.xy*uVento.z*t*t*iPos.w*.9; return iPos.xyz+p; }
void main(){ vUv=uv*2.-1.; float vida=1.1+iJeito.x*1.9, v=uTempo/vida+iJeito.x*17.3, n=floor(v), t=fract(v); float a=h1(n+iJeito.x*91.), b=h1(n*1.7+iJeito.x*53.), c=h1(n*2.3+iJeito.x*29.); vec3 p=onde(t,a,b,c), q=onde(min(1.,t+.035),a,b,c); vec4 o=viewMatrix*vec4(p,1.), e=viewMatrix*vec4(q,1.); vec2 dir=e.xy-o.xy; float an=length(dir); dir=an>1e-5?dir/an:vec2(0.,1.); float m=projectionMatrix[1][1]*.5*uAltura/(projectionMatrix[3][3]>.5?1.:max(.2,-o.z)), g=max(iJeito.z*(.6+.8*c),1.05/m); o.xy+=vec2(dir.y,-dir.x)*position.x*g*2.+dir*position.y*(g*2.+min(an*.8,.16)); gl_Position=projectionMatrix*o;
  float some=smoothstep(0.,.04,t)*(1.-smoothstep(.55+.4*b,1.,t)), pisca=.65+.35*sin(uTempo*(23.+a*30.)+b*40.); vC=vec4(mix(vec3(3.4,1.9,.55),vec3(1.7,.3,.02),smoothstep(0.,.7,t)),some*pisca*iJeito.w); }`;
const FAG_F = 'varying vec2 vUv; varying vec4 vC; void main(){ float d=dot(vUv,vUv); float a=smoothstep(1.,.0,d)*vC.a; if(a<.01) discard; gl_FragColor=vec4(vC.rgb*a,0.); }';

// ---- marca: fuligem e brasa --------------------------------------------------------------------------------------------------
// iPos: centro do pé e altura. iForma: meia largura, meia fundura, giro, semente. iJeito: força, tipo (0 fuligem na parede, 1 brasa no chão, 2 vão aceso por dentro), claridade.
const MARCA_V = `attribute vec4 iPos, iForma, iJeito; flat varying vec4 vPr, vPos, vForma, vJeito; flat varying vec2 vGiro; varying vec3 vW;
void main(){ vPr=${PROJ}; vPos=iPos; vForma=iForma; vJeito=iJeito; vGiro=vec2(cos(iForma.z),sin(iForma.z)); vec3 l=vec3(position.x*2.*iForma.x,(position.y+.5)*iPos.w,position.z*2.*iForma.y); vW=iPos.xyz+vec3(l.x*vGiro.x+l.z*vGiro.y,l.y,-l.x*vGiro.y+l.z*vGiro.x); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const MARCA_F = `uniform float uTempo; ${FUNDO_F} ${RUIDO3} flat varying vec4 vPos, vForma, vJeito; flat varying vec2 vGiro; varying vec3 vW; float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){ if(uFundo<.5) discard; bool reta=vPr.w>.5; vec3 frente=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]); vec3 rd=reta?frente:normalize(vW-cameraPosition), ro=reta?vW-rd*20.:cameraPosition; float zo=(viewMatrix*vec4(ro,1.)).z; vec3 w=ro+rd*(zo-zFundo())/max(dot(rd,frente),1e-4), v=w-vPos.xyz; vec3 l=vec3(v.x*vGiro.x-v.z*vGiro.y,v.y,v.x*vGiro.y+v.z*vGiro.x), q=vec3(l.x/vForma.x,l.y/vPos.w,l.z/vForma.y); if(abs(q.x)>1.||abs(q.z)>1.||q.y<0.||q.y>1.) discard; float s=vForma.w*31.;
  if(vJeito.y<.5){ float n=r3(vec3(l.x*2.2+s,l.y*1.1,s))*.6+r3(vec3(l.x*6.+s,l.y*2.6,s*2.))*.4, y=q.y; float risco=r3(vec3(l.x*9.+s,l.y*.7,s*3.)); float larg=mix(.46,.8,smoothstep(0.,.6,y))+(n-.5)*.34; float a=(1.-smoothstep(larg*.42,larg,abs(q.x)))*smoothstep(0.,.14,y)*pow(1.-y,.7)*(.5+.55*n+.3*(risco-.5))*vJeito.x*(1.-smoothstep(.75,1.,abs(q.z)))*smoothstep(1.,.86,abs(q.x)); a=min(.86,a*1.3); if(a<.01) discard; gl_FragColor=vec4(vec3(.004,.0035,.003)*a,a); return; }
  if(vJeito.y>1.5){ /* vão aceso: a sala arde atrás da veneziana, da grade e do vidro; mais forte nas frestas, que são o fundo */ float n=r3(vec3(l.x*2.4+s,l.y*1.6-uTempo*1.6,s))*.6+r3(vec3(l.x*5.5+s,l.y*3.4-uTempo*2.9,s*2.))*.4; float fresta=smoothstep(.03,-.05,l.z), k=(.16+1.1*fresta)*smoothstep(.12,.75,n+.22*(1.-q.y))*smoothstep(1.,.9,abs(q.x))*smoothstep(0.,.04,q.y)*smoothstep(1.,.95,q.y)*vJeito.x; if(k<.004) discard; gl_FragColor=vec4(mix(vec3(1.4,.26,.02),vec3(2.9,1.35,.3),smoothstep(.45,.85,n))*k,0.); return; }
  float c=0., cinza=0.; for(int e=0;e<2;e++){ float f=e==0?5.5:11.; vec2 g=w.xz*f+s, i=floor(g); float ha=h2(i), hb=h2(i+7.7), hc=h2(i+3.1); vec2 o=g-i-vec2(.25+.5*hb,.25+.5*hc); float r=length(o*vec2(1.,.8+hb*.7)); float viva=step(e==0?.72:.62,ha); float pulso=.45+.55*sin(uTempo*(1.3+hb*2.6)+hc*40.)*sin(uTempo*.7+ha*20.); c+=viva*smoothstep(.2+.1*hc,.04,r)*max(.12,pulso); cinza+=viva*smoothstep(.32,.1,r); }
  float borda=1.-smoothstep(.35,1.,length(q.xz)+(r3(vec3(w.x*1.7,s,w.z*1.7))-.5)*.9); borda*=1.-smoothstep(.55,1.,q.y); vec3 cor=mix(vec3(1.5,.14,.006),vec3(3.2,.95,.12),clamp(c-.35,0.,1.))*c*borda*vJeito.x*vJeito.z; float al=max(min(.7,cinza*.5)*borda*vJeito.x,vJeito.w*smoothstep(0.,.6,borda)); if(al<.01&&c*borda<.01) discard; gl_FragColor=vec4(cor,al); }`;

// ---- luz que o fogo joga nas coisas ------------------------------------------------------------------------------------------
// Um passe só para todos os clarões: soma as luzes de cada ponto, segura o total (janela ao lado de janela não estoura) e multiplica o que já está desenhado, então parede rosa continua rosa.
// A frente de cada superfície sai da profundidade. Não conta nas dez luzes do jogo e não faz sombra: vale para clarão curto. uOnde: centro e raio. uCor3: cor vezes força, semente. uTreme: quanto balança.
export const CLAROES = 32;
const CLARAO_V = `flat varying vec4 vPr; flat varying vec2 vMeia; varying vec2 vT; void main(){ vPr=${PROJ}; vMeia=1./vec2(projectionMatrix[0][0],projectionMatrix[1][1]); vT=position.xy*2.; gl_Position=vec4(position.xy*2.,0.,1.); }`;
const CLARAO_F = `uniform float uTempo, uAltura, uTeto; uniform int uN; uniform vec4 uOnde[${CLAROES}], uCor3[${CLAROES}]; uniform float uTreme[${CLAROES}]; ${FUNDO_F} flat varying vec2 vMeia; varying vec2 vT;
void main(){ if(uFundo<.5) discard; bool reta=vPr.w>.5; float zf=zFundo(); vec2 q=vT*vMeia; vec3 pv=reta?vec3(q,zf):vec3(q*-zf,zf); mat3 volta=transpose(mat3(viewMatrix)); vec3 w=volta*(pv-viewMatrix[3].xyz); bool tem=false; for(int i=0;i<uN;i++){ vec3 d=uOnde[i].xyz-w; if(dot(d,d)<uOnde[i].w*uOnde[i].w){ tem=true; break; } } if(!tem) discard;
  // frente da superfície: de cada lado, o vizinho mais parecido, para a borda de um corpo não pegar a parede de trás
  ivec2 e=ivec2(gl_FragCoord.xy); float l=zEm(e-ivec2(1,0))-zf, r=zEm(e+ivec2(1,0))-zf, b=zEm(e-ivec2(0,1))-zf, c=zEm(e+ivec2(0,1))-zf; float dzx=abs(l)<abs(r)?-l:r, dzy=abs(b)<abs(c)?-b:c; float m=2.*vMeia.y/uAltura; vec2 lado=reta?vec2(0.):q; if(!reta) m*=-zf; vec3 n=volta*normalize(cross(vec3(m-lado.x*dzx,-lado.y*dzx,dzx),vec3(-lado.x*dzy,m-lado.y*dzy,dzy))), soma=vec3(0.);
  for(int i=0;i<uN;i++){ vec3 v=uOnde[i].xyz-w; float d=length(v)/uOnde[i].w; if(d>=1.) continue; float s=uCor3[i].w*40., treme=1.+uTreme[i]*(.5*sin(uTempo*9.1+s)*sin(uTempo*4.3+s*2.)+.3*sin(uTempo*23.7+s*3.)+.2*sin(uTempo*41.+s)); float cai=1.-d*d; soma+=uCor3[i].rgb*(cai*cai/(1.+7.*d*d)*clamp(dot(n,normalize(v))*.75+.25,0.,1.)*treme); }
  float t=max(soma.r,max(soma.g,soma.b)); gl_FragColor=vec4(soma/(1.+t/uTeto),0.); }`;

/** Os textos dos sombreadores, para ferramenta de teste trocar com o jogo aberto. */
export const TEXTOS = { c: [CORPO_V, CORPO_F], f: [FAG_V, FAG_F], k: [MARCA_V, MARCA_F], l: [CLARAO_V, CLARAO_F] };
const PRE = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, premultipliedAlpha: true, transparent: true, depthWrite: false, toneMapped: false };
const uni = (o) => ({ uTempo: U.uTempo, uVento: U.uVento, ...FUNDO, tRuido: { value: texturaDeRuido() }, ...o });
export class Labaredas {
  constructor(raiz, { corpos = 90, fagulhas = 260, marcas = 0, claroes = false, nome = 'labareda' } = {}) {
    const caixa = new T.BoxGeometry(1, 1, 1), quad = new T.PlaneGeometry(1, 1); const faz = (qual, max, base, nomes, op, ordem, fundo) => { const [v, f] = TEXTOS[qual]; const g = new T.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv); const a = nomes.map((n) => { const q = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); q.setUsage(T.DynamicDrawUsage); g.setAttribute(n, q); return q; }); g.instanceCount = 0; const m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: uni(), ...PRE, ...op })); m.name = nome; m.userData.qual = qual; m.frustumCulled = false; m.visible = false; m.renderOrder = ordem; if (fundo) m.onBeforeRender = copiarFundo; raiz.add(m); return { m, a, n: 0, max }; };
    // a caixa é desenhada pelo lado de dentro: cada ponto da tela uma vez só, e a lente pode até entrar na chama
    this.c = faz('c', corpos, caixa, ['iPos', 'iForma', 'iJeito'], { side: T.BackSide, depthTest: false }, 9, true); this.f = fagulhas ? faz('f', fagulhas, quad, ['iPos', 'iJeito'], {}, 11) : null; this.k = marcas ? faz('k', marcas, caixa, ['iPos', 'iForma', 'iJeito'], { side: T.BackSide, depthTest: false }, 2, true) : null;
    this.lotes = [this.c, this.f, this.k].filter(Boolean); this.l = null;
    if (claroes) { const l = (this.l = { n: 0, onde: Array.from({ length: CLAROES }, () => new T.Vector4()), cor: Array.from({ length: CLAROES }, () => new T.Vector4()), treme: new Float32Array(CLAROES) }); const m = (l.m = new T.Mesh(quad, new T.ShaderMaterial({ vertexShader: TEXTOS.l[0], fragmentShader: TEXTOS.l[1], uniforms: uni({ uN: { value: 0 }, uTeto: { value: 2 }, uOnde: { value: l.onde }, uCor3: { value: l.cor }, uTreme: { value: l.treme } }), ...PRE, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, depthTest: false }))); m.name = nome; m.userData.qual = 'l'; m.frustumCulled = false; m.visible = false; m.renderOrder = 1; m.onBeforeRender = copiarFundo; raiz.add(m); }
  }
  zerar() { for (const l of this.lotes) l.n = 0; if (this.l) this.l.n = 0; }
  #por(l, v) { if (!l || l.n >= l.max) return false; const i = l.n++ * 4; for (let a = 0; a < l.a.length; a++) for (let e = 0; e < 4; e++) l.a[a].array[i + e] = v[a * 4 + e]; return true; }
  /** x, y, z do pé; altura; meia largura e meia fundura; força 0 a 1; semente 0 a 1; giro da caixa; quanto a ponta sai do prumo (metros); tipo 1: sai de um vão, para o lado +z da caixa. */
  corpo(x, y, z, alto, larga, funda, forca, semente, giro = 0, vaiX = 0, vaiZ = 0, tipo = 0) { V[0] = x; V[1] = y; V[2] = z; V[3] = alto; V[4] = larga; V[5] = funda; V[6] = giro; V[7] = semente; V[8] = forca; V[9] = vaiX; V[10] = vaiZ; V[11] = tipo; return this.#por(this.c, V); }
  fagulhas(x, y, z, sobe, espalha, quantas, semente, tamanho = 0.011, forca = 1) { for (let i = 0; i < quantas; i++) { V[0] = x; V[1] = y; V[2] = z; V[3] = sobe; V[4] = (semente * 7.13 + i * 0.61803) % 1; V[5] = espalha; V[6] = tamanho; V[7] = forca; if (!this.#por(this.f, V)) return; } }
  fuligem(x, y, z, alto, larga, funda, giro, semente, forca) { V[0] = x; V[1] = y; V[2] = z; V[3] = alto; V[4] = larga; V[5] = funda; V[6] = giro; V[7] = semente; V[8] = forca; V[9] = 0; V[10] = 0; V[11] = 0; this.#por(this.k, V); }
  /** Janela ou porta com a sala queimando atrás: y é o pé do vão, +z da caixa para fora. */
  vao(x, y, z, alto, larga, giro, semente, forca) { V[0] = x; V[1] = y; V[2] = z; V[3] = alto; V[4] = larga; V[5] = 0.3; V[6] = giro; V[7] = semente; V[8] = forca; V[9] = 2; V[10] = 0; V[11] = 0; this.#por(this.k, V); }
  brasas(x, y, z, raio, semente, forca, claro = 1, queimado = 0) { V[0] = x; V[1] = y - 0.35; V[2] = z; V[3] = 1.1; V[4] = raio; V[5] = raio; V[6] = 0; V[7] = semente; V[8] = forca; V[9] = 1; V[10] = claro; V[11] = queimado; this.#por(this.k, V); }
  /** Clarão que treme: cor de 0 a 1 vezes a força. Com a lista cheia, entra no lugar do mais fraco, se for mais forte que ele. */
  clarao(x, y, z, raio, r, g, b, forca, semente, treme = 0.35) { const l = this.l; if (!l || forca <= 0.01) return; let i = l.n; if (i < CLAROES) l.n++; else { i = 0; const peso = (q) => l.cor[q].x * l.onde[q].w; for (let q = 1; q < CLAROES; q++) if (peso(q) < peso(i)) i = q; if (peso(i) >= r * forca * raio) return; } l.onde[i].set(x, y, z, raio); l.cor[i].set(r * forca, g * forca, b * forca, semente); l.treme[i] = treme; }
  pronto() { for (const l of this.lotes) { l.m.visible = l.n > 0; l.m.geometry.instanceCount = l.n; for (const a of l.a) { a.clearUpdateRanges(); a.addUpdateRange(0, l.n * 4); a.needsUpdate = true; } } const l = this.l; if (l) { const u = l.m.material.uniforms; l.m.visible = l.n > 0; u.uN.value = l.n; u.uTeto.value = 1.5 + 3 * TEMPO.noite; } }
  desligar() { for (const l of this.lotes) { l.n = 0; l.m.visible = false; } if (this.l) { this.l.n = 0; this.l.m.visible = false; } }
}
const V = new Float32Array(12);
