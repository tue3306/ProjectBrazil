// Como a placa de vídeo lê o pano: abre a roupa na folha do tear (roupas_tecido.js), soma dobra, costura, estampa, trama do tecido e o uso de cada pessoa
// (suor, poeira, mancha, remendo, rasgo com fio). gente_material.js encaixa PANO_CAB no topo do programa e PANO_PINTA no lugar do pano.
import * as T from '/assets/three/three.module.js';
import { O, REPOUSO } from './gente_ossos.js';
import { DESENHOS, VESTIR } from './roupas_desenhos.js';
import { MEDE, INCLINA } from './roupas_tecido.js';
import { uniTecido, tecerTudo, CAMADAS } from './roupas_folha.js';
const nomes = Object.keys(DESENHOS), folha = (n) => Math.max(0, nomes.indexOf(n)), N = Math.max(64, nomes.length + 1), f = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : `${s}.`; };
/** Número de cada padrão, na ordem de VESTIR: o que entra em iPeca.x. */
export const PADRAO = Object.fromEntries(Object.keys(VESTIR).map((n, i) => [n, i]));
const lista = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)); const V = Object.values(VESTIR);
// por padrão: camada da camisa, da calça e do casaco · por camada: altura da barra (negativa: é calça), aspereza, trama, quanto desbota na quina
const uPano = { value: lista(N, (i) => new T.Vector4(folha(V[i]?.[0] || 'camiseta'), folha(V[i]?.[1] || 'calca'), folha(V[i]?.[2] || V[i]?.[0] || 'moletom'), /^(refletivo|tatico|choque|revista)$/.test(V[i]?.[2] || '') ? 1 : 0)) };
const uPanoL = { value: lista(N, (i) => { const d = DESENHOS[nomes[i]]; return d ? new T.Vector4(d.perna ? -d.y0 : d.y0, d.rug, d.trama, d.gasto || 0) : new T.Vector4(0.87, 0.9, 0, 0); }) };
export const uniPano = { ...uniTecido, uPano, uPanoL }; tecerTudo();
const bx = REPOUSO[O.braco_e], cx = REPOUSO[O.coxa_e], TOPO = f(MEDE.topo), QY = f(MEDE.quadril[0]), QH = f(MEDE.quadril[1] / 1000), MA = f(MEDE.manga / 1000), PE = f(MEDE.perna / 1000);
export const PANO_CAB = `
uniform highp sampler2DArray uPanoMapa, uPanoCor; uniform vec4 uPano[${N}], uPanoL[${N}]; uniform float uPanoC[${CAMADAS}]; vec2 gInc; /* quanto o relevo do pano sobe de um ponto da tela para o outro */
vec3 panoLinear(vec3 t){ return t*t*(t*.305306011+.682171111)+t*.012522878; }
/** Some antes de virar chuvisco: fr em ciclos por metro. */
float longe(float fr){ return 1.-smoothstep(.1,.34,gPx*fr); }
/** Lugar do ponto na roupa aberta. w: metros na peça (x para o lado, y para o chão; na manga, x desce) · wx, wy: quanto w anda por ponto da tela. */
vec4 abrePano(vec3 p, int mem, bool tipoP, float y0, out vec2 w, out vec2 wx, out vec2 wy){
  vec3 dX=dFdx(p), dY=dFdy(p); vec2 uv;
  if(mem==2||mem==3){ float sx=sign(p.x), l=p.x*sx-${f(bx[0])}, z=p.z-(${f(bx[2])}), r=max(l*l+z*z,1e-5), a=atan(z,l), t=${f(bx[1])}-p.y; float k=smoothstep(.022,-.02,t); w=vec2(t+k*(l-.062),mix(a*.06366,z,k)); float m=mod(w.x+.058,.116)-.058, vi=w.x<0.&&m<0.?-1.:1., X=w.x<0.?abs(m):w.x; /* em cima do ombro o pano segue reto para o pescoço: estampa sem raios */
    wx=vec2((k*dX.x*sx-dX.y)*vi,mix((l*dX.z-z*dX.x*sx)/r*.06366,dX.z,k)); wy=vec2((k*dY.x*sx-dY.y)*vi,mix((l*dY.z-z*dY.x*sx)/r*.06366,dY.z,k)); uv=vec2(clamp(X/${MA},.002,.998),.25-(clamp(w.y*2.5+.5,.012,.988))*.25); return vec4(uv,vec2(1./${MA},-.625)); }
  if((mem==4||mem==5)&&tipoP){ float sx=sign(p.x), l=p.x*sx-${f(cx[0])}, z=p.z, r=max(l*l+z*z,1e-5), a=atan(l,z), t=${f(cx[1])}-p.y; w=vec2(a*.07958,t); wx=vec2((z*dX.x*sx-l*dX.z)/r*.07958,-dX.y); wy=vec2((z*dY.x*sx-l*dY.z)/r*.07958,-dY.y); uv=vec2(clamp(.5+a*.15915,.002,.998),1.-.75*clamp(t/${PE},.004,.996)); return vec4(uv,vec2(2.,-.75/${PE})); }
  float Z=p.z+.004, sg=Z<0.?-1.:1.; vec2 q=vec2(p.x/.185,abs(Z)/.12); float r=max(dot(q,q),1e-3), t=atan(q.x,q.y), ds=(.1575+.0325*cos(2.*t))*sg; float xm=(.1575*t+.01625*sin(2.*t))*sg; wx=vec2((q.y*dX.x/.185-q.x*dX.z*sg/.12)/r*ds,-dX.y); wy=vec2((q.y*dY.x/.185-q.x*dY.z*sg/.12)/r*ds,-dY.y);
  { float k=smoothstep(1.35,1.44,p.y); xm=mix(xm,p.x*sg,k); wx.x=mix(wx.x,dX.x*sg,k); wy.x=mix(wy.x,dY.x*sg,k); } /* no ombro o pano é plano: a estampa não franze em volta do pescoço */
  if(tipoP){ w=vec2(xm,${QY}-p.y); uv=vec2((sg>0.?.25:.75)+clamp(xm,-.247,.247),.25-.25*clamp(w.y/${QH},.012,.988)); return vec4(uv,vec2(1.,-.25/${QH})); }
  float al=${TOPO}-y0; w=vec2(xm,${TOPO}-p.y); uv=vec2((sg>0.?.25:.75)+clamp(xm,-.247,.247),1.-.75*clamp(w.y/al,.004,.996)); return vec4(uv,vec2(1.,-.75/al));
}
/** Trama de perto: relevo em metros e claridade. */
vec2 tramaDe(int tr, vec2 w){
  if(tr==0){ float k=longe(330.); vec2 g=w*vec2(330.,250.); float v=abs(fract(g.x)-.5)*2.; float h=.5+.5*cos(6.283*(g.y+v*.55)); return vec2(h*(.35+.65*v)*.00022,(h-.5)*.16)*k; }
  if(tr==1){ float k=longe(420.); vec2 g=w*420.; float h=.5+.25*(sin(g.x*6.283)*sign(sin(g.y*3.1416)))+.25*sin(g.y*6.283); return vec2(h*.00012,(h-.5)*.1)*k; }
  if(tr==2){ float k=longe(330.), h=.5+.5*sin((w.x+w.y*1.05)*330.*6.283); float n=gR(vec3(w*vec2(900.,60.),3.)); return vec2(h*.0002,(h-.5)*.2+(n-.5)*.22)*k+vec2(0.,(gR(vec3(w*vec2(420.,26.),7.))-.5)*.13)*longe(200.); }
  if(tr==3){ float k=longe(260.); float h=gR(vec3(w*560.,1.)); return vec2(h*.0004,(h-.5)*.16)*k; }
  if(tr==4){ float k=longe(130.); vec2 g=w*vec2(130.,150.); float v=abs(fract(g.x)-.5)*2.; float h=.5+.5*cos(6.283*(g.y+v*.6)); h*=.3+.7*sin(3.1416*fract(g.x)); return vec2(h*.0011,(h-.4)*.34)*k; }
  if(tr==5){ float k=longe(240.); float a=abs(gR(vec3(w*210.,2.))-.5)*2., b=gR(vec3(w*85.,5.)); return vec2(-(1.-smoothstep(.0,.3,a))*.0002*k+b*.00016*longe(90.),-(1.-smoothstep(.0,.22,a))*.16*k); }
  if(tr==6||tr==9){ float k=longe(170.); vec2 g=abs(fract(w*170.)-.5); float h=smoothstep(.42,.5,max(g.x,g.y)); return vec2(h*.00022,h*.12)*k; }
  if(tr==10){ float k=longe(300.); vec2 g=w*300.; float h=.5+.5*sin(g.x*6.283)*sin(g.y*6.283); return vec2(h*.0003,(h-.5)*.3)*k; }
  if(tr==11){ float k=longe(190.); vec2 g=abs(fract(w*190.)-.5); float h=1.-smoothstep(.2,.5,max(g.x,g.y)); return vec2(h*.0002,(h-.5)*.14)*k; }
  return vec2(0.);
}`;
/** O pano inteiro. Sai com c (cor), gRug, gRel e gInc prontos. */
export const PANO_PINTA = `
    int pad=int(vPeca.x+.5); vec3 B=vCB; float y=p.y; bool costas=p.z<0.; bool brc=mem==2||mem==3, prn=mem==4||mem==5; float sd=vPeca.z*17.3; bool daPerna=prn||(vPeca.w>.6&&vPeca.w<1.99), doCasaco=(vPeca.w>1.99&&vPeca.w<2.9)||(vPeca.w>3.5&&vPeca.w<5.5);
    { float cb=fract(vPeca.w); bool ve=vPeca.w<2.&&cb>.49; if(ve) cb-=.5; if(prn&&vPeca.w<2.5&&cb>.01&&y<cb) discard; if(prn&&ve&&y>.54) discard; /* calça debaixo do vestido; a barra entra no cano da bota */ } if(vPeca.w>7.5&&vPeca.w<8.5&&mem==0&&p.z>-.1&&y<1.17) discard; /* a ponta de baixo da alça some nas dobras da capa */ if(vPeca.w>5.5&&vPeca.w<7.5&&mem==0&&y<1.37&&y>.88&&(vPeca.w<6.5||p.z<0.||abs(p.x)>.085)) discard; /* camisa inteira debaixo do poncho: só gola, manga e barra */ if(vPeca.w>6.5&&vPeca.w<7.5&&(mem==0?y>.88&&y<1.464&&(p.z<-.03||abs(p.x)>.115):!prn&&brc&&y>1.1)) discard; /* e debaixo do casaco */
    vec4 pn=uPano[clamp(pad,0,${N - 1})]; float lay=daPerna?pn.y:doCasaco?pn.z:pn.x; vec4 pl=uPanoL[int(lay+.5)]; int tr=int(pl.z+.5); vec2 w, wx, wy; vec4 uu=abrePano(p,mem,pl.x<0.,abs(pl.x),w,wx,wy); vec2 gx=wx*uu.zw, gy=wy*uu.zw; vec4 mp=textureGrad(uPanoMapa,vec3(uu.xy,lay),gx,gy), co=vec4(0.); float lc=uPanoC[int(lay+.5)]; if(lc>-.5) co=textureGrad(uPanoCor,vec3(uu.xy,lc),gx,gy);
    vec2 inc=(mp.rg*255.-127.5)/127.5*${f(INCLINA)}; float sh=mp.b*2.; gInc+=vec2(dot(inc,wx),dot(inc,wy)); vec2 tm=tramaDe(tr,w); gRel+=tm.x;
    c=mix(c,B,mp.a); float m1=fbm(ps*5.+sd), m2=fbm(ps*21.+sd); c*=1.+tm.y;
    if(pl.w>0.){ float qi=smoothstep(1.04,1.42,sh)+smoothstep(.55,.8,m2)*(tr==5?.04:.25); c=mix(c,c*1.5+.022,clamp(qi*pl.w*.5,0.,.5)); }
    if(co.a>.004){ vec3 im=panoLinear(co.rgb/co.a); float fa=co.a*(1.-.3*smoothstep(.56,.74,gR(p*170.))*longe(120.)); c=mix(c,im,fa); }
    gRug=clamp(pl.y+(m2-.5)*(tr==5?.05:.18),.12,1.); /* couro: brilho largo e liso; o ruído na aspereza virava risco claro */
    if(pn.w>.5&&mem==0&&y>1.24){ /* colete: a cava é cortada aqui, com viés */ float ax=abs(p.x), cv=(length(vec2((ax-.212)/.062,(y-1.375)/.125))-1.)*.062; if(ax>.2) cv=-1.; if(cv<0.) discard; float vi=1.-smoothstep(.0075,.0085+gPx*.7,cv); c=mix(c,c*.55,vi); gRel+=vi*.0012; }
    if(mem==0&&y>1.4) c*=1.-.32*smoothstep(.0016+gPx,.0004,abs(p.z+.012))*step(.07,abs(p.x)); /* costura do ombro */
    // uso de cada um: suor, poeira, mancha, remendo
    float su=d1.z, h0=gH(vec3(sd,3.1,7.7)), h1=gH(vec3(sd,9.2,1.3)), h9=gH(vec3(sd,5.5,2.9));
    if(!prn&&tr!=7&&tr!=5&&tr!=12){ float ax=abs(p.x), suor=mem==0?max(gS(length(vec2((ax-.165)/.055,(y-1.31)/.085)),0.,1.),gS(length(vec2(p.x/.07,(y-(costas?1.25:1.36))/(costas?.15:.075))),0.,1.)*.8):brc?gS(1.425-y,.03,.07)*.9:0.; suor=smoothstep(.4,.62,suor+(m2-.5)*.45)*smoothstep(.45,.75,h0+su*.35+d1.y*.5); c*=1.-.3*suor; gRug-=.18*suor; }
    { float ma=smoothstep(.6,.72,fbm(ps*2.3+sd*3.)+su*.05); vec3 tom=h1<.4?vec3(.7,.6,.48):h1<.7?vec3(.55,.42,.3):vec3(.5,.5,.46); c=mix(c,c*tom,ma*min(.85,.22+su*.9)); float go=smoothstep(.74,.8,gR(ps*13.+sd)); c=mix(c,c*.5,go*(.12+su*.5)); }
    { float ch=prn?smoothstep(.5,.86,${f(cx[1])}-y+(m1-.5)*.34):mem==0?smoothstep(.98,.6,y+(m1-.5)*.1)*.4:smoothstep(.4,.53,1.425-y)*.35; vec3 po=mix(vec3(.2,.115,.062),vec3(.17,.145,.11),step(.55,h9)); c=mix(c,po,clamp(ch*(.16+su*.62)*(.5+m2),0.,.8)); float jo=prn?gS(y,.5,.05)*smoothstep(0.,.05,p.z):brc?gS(1.425-y,.3,.045)*smoothstep(0.,-.03,p.z):gS(y,1.02,.06)*smoothstep(.03,.1,p.z)*.5; c=mix(c,po*.55,clamp(jo*(.1+su*.7)*smoothstep(.35,.62,m2),0.,.6)); }
    if(h0>.74-su*.25&&tr!=7&&tr!=12&&tr!=5&&vPeca.w<5.5&&pl.y>.6){ /* remendo costurado à mão */ vec2 ce=prn?vec2((h1-.5)*.12,.37+h9*.1):mem==0?vec2(.07+h1*.07,.38+h9*.1)*vec2(h9>.5?1.:-1.,1.):vec2(.29+h1*.04,-.03); bool deCa=prn?(p.x>0.)==(h1>.5):mem==0?costas==(h9>.4):(p.x>0.)==(h9>.5); if(deCa&&(mem!=0||pl.x>0.)){ vec2 r=w-ce; float g0=(h1-.5)*.5; r=mat2(cos(g0),-sin(g0),sin(g0),cos(g0))*r; vec2 ta=vec2(.028+.014*h9,.03+.016*h1); vec2 e=ta-abs(r); float dm=min(e.x,e.y), aa=gPx*.8+.0004; float de=smoothstep(-aa,aa,dm); vec3 cr=h9<.35?mix(c,vec3(.03,.045,.09),.8):h9<.7?mix(c,vec3(.16,.13,.08),.75):mix(c,vec3(.14,.03,.025),.75); cr*=.85+.3*step(.5,fract((r.x+r.y)*90.))*longe(90.)*step(h1,.5); c=mix(c,cr*(.85+.3*m2),de); c*=1.-.5*smoothstep(aa+.0016,.0,abs(dm)); float pt=smoothstep(.0042+aa,.003,abs(dm))*step(.5,fract((e.x<e.y?r.y:r.x)*120.)); c=mix(c,vec3(.42,.38,.29),pt*.8*longe(60.)); gRel+=smoothstep(-.001,.003,dm)*.0011; } }
    { float cl=smoothstep(.1,.5,dot(c,vec3(.3,.55,.15))); c*=mix(1.,sh,sh<1.?.92-.3*cl:.92); } /* no pano claro a luz volta de dentro da dobra: sombra mais clara */ c*=.94+m1*.12;
    if(mem==0) c*=1.-.24*gS(y,1.36,.055)*smoothstep(.12,.17,abs(p.x)); if(brc) c*=1.-.3*gS(1.425-y,.05,.05)*smoothstep(-.01,-.05,(abs(p.x)-${f(bx[0])})); if(prn) c*=1.-.34*gS(${f(cx[1])}-y,.04,.07)*smoothstep(.0,-.06,(abs(p.x)-${f(cx[0])}));
    if((int(vPeca.w+.5)==3||abs(vPeca.w-7.4)<.05)&&mem==0){ /* regata: cava e decote cortados aqui */ float ax=abs(p.x); float cv=length(vec2((ax-.2)/.088,(y-1.43)/.125)); float dc=costas?length(vec2(ax/.078,(y-1.5)/.075)):length(vec2(ax/.076,(y-1.5)/.105)); float b=min((cv-1.)*.09,(dc-1.)*.075); if(y>1.36&&ax>.2) b=-1.; if(b<0.) discard; float aa=gPx*.7; float vi=1.-smoothstep(.0085,.0085+aa+.001,b); c=mix(c,mix(c,B,mp.a)*.9,vi); c*=1.-.45*smoothstep(aa+.0012,.0,abs(b-.0092))-.3*smoothstep(aa+.002,0.,b); gRel+=vi*.0012; }
    if(podre>.01){ c=mix(c,c*vec3(.42,.37,.3),.5*podre+.34*smoothstep(.38,.7,m1)*podre); c=mix(c,vec3(.045,.042,.022),smoothstep(.6,.78,fbm(ps*4.1+2.))*podre*.5); }
    // rasgo: buraco com fio solto atravessado, mais nas pontas
    float rg=vPeca.y; if(rg>.01){ float t=brc?(1.425-y)/.5:prn?(.925-y)/.82:1.-smoothstep(.93,1.2,y); float rr=fbm(vec3(p.x*11.,p.y*8.,p.z*11.)+sem+vPeca.z*3.)+(gR(p*vec3(150.,46.,150.))-.5)*.12*fino(90.); float lim=1.02-rg*.42-t*rg*.2; if(rr>lim){ float fio=gR(vec3(w.x*14.,w.y*420.,sd)); if(rr>lim+.075||fio<.62||longe(150.)<.2) discard; c=c*1.5+.05; } else { float be=smoothstep(lim-.03,lim,rr); c=mix(c,c*1.7+.05,be*.55*step(.4,gR(vec3(w.x*30.,w.y*300.,1.)))); c*=1.-.3*smoothstep(lim-.06,lim-.02,rr)*(1.-be); gRel-=smoothstep(lim-.05,lim,rr)*.002; } }
    if(fer.w>.5) discard;`;
