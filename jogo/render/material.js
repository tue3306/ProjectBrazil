// O material único do jogo. Toda malha usa a mesma geometria padrão (ver pecas.js) e daqui sai: textura, relevo, sangue, chuva, poça,
// recorte do que tampa o jogador, escuridão do que ele não vê, luz que para na parede e penumbra dentro de casa.
// Os uniformes em U valem para tudo ao mesmo tempo.
import * as T from '/assets/three/three.module.js';
import { SUPERFICIES, SUP } from './superficies.js';
import { folhaDoMundo } from './estampas.js';
import { FORA_CAB, FORA, MISTURA, PAREDE } from './material_fora.js';
export const COBREM = 5, VIZINHOS = 8;   // prédios abertos por tapar a pessoa (2, cena.js) ou o cômodo (3, recorte.js); prédios colados neles que ficam inteiros
export const LUZES = 10;   // lâmpadas ao mesmo tempo na tela (número fixo: não recompila)
const neutra = new T.DataArrayTexture(new Uint8Array(SUPERFICIES.length * 4).fill(128), 1, 1, SUPERFICIES.length); neutra.needsUpdate = true;
const tudoVisto = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); tudoVisto.needsUpdate = true;
const semSombra = new T.DataTexture(new Float32Array([1e4, 1, 1e5, 1]), 1, 1, T.RGBAFormat, T.FloatType); semSombra.needsUpdate = true;
/** Há um veículo alto entre a câmera e o jogador? Carros escreve, Figuras lê. */
export const ATRAS = { tem: false };
export const U = {
  uTex: { value: neutra },                       // rgb = grão (0,5 é neutro; azul > 0,6 = cor própria da argamassa), a = altura para o relevo
  uEstampa: { value: folhaDoMundo },             // rótulos e impressos, um por camada (estampas.js)
  uNuvem: { value: new T.Vector3(0, 0, 0) },       // sombra de nuvem no chão: x e z do deslocamento, força
  uTempo: { value: 0 }, uVento: { value: new T.Vector3(1, 0, 0.2) },
  uMolhado: { value: 0 },                        // 0 seco, 1 encharcado (só o que tem aux.w = exposto e está sob o céu)
  uChuva: { value: 0 },                          // 0 a 1: pingos agora (ondinhas nas poças)
  uJogador: { value: new T.Vector3() },
  uCamera: { value: new T.Vector3(0, 0, 1) },    // direção horizontal do jogador para a câmera
  uInclina: { value: 1.19 },                     // quanto a vista anda no chão por metro de altura (1 / tangente da inclinação)
  uPorao: { value: 0 },                          // 0 a 1: o cômodo fica debaixo da terra (porão, túnel)
  uDentro: { value: 0 },                         // 0 a 1: o jogador está dentro de prédio
  uPredio: { value: new T.Vector4() },           // x0, z0, x1, z1 do prédio onde ele está
  uComodo: { value: new T.Vector4() },           // x0, z0, x1, z1 do cômodo: tudo que o tampa é cortado a 1 m
  uPiso: { value: 0 },                           // altura do piso em que ele está
  uCobre: { value: Array.from({ length: COBREM }, () => new T.Vector4()) }, uCobreQ: { value: new Array(COBREM).fill(0) }, uCobreY: { value: new Array(COBREM).fill(0) },   // casas que tapam a pessoa ou o cômodo: contorno, quanto do telhado já saiu, altura da base
  uDono: { value: 0 }, uPredioTopo: { value: 0 }, uCobreDono: { value: new Array(COBREM).fill(0) }, uCobreTopo: { value: new Array(COBREM).fill(0) },   // número do prédio (o mesmo que está em cada vértice dele) e altura da última laje
  uViz: { value: Array.from({ length: VIZINHOS }, () => new T.Vector4()) }, uVizY: { value: new Array(VIZINHOS).fill(-1e4) },   // prédios colados nos abertos: contorno e altura da última laje
  uRecorte: { value: 3.4 },                      // raio do furo no que tampa o jogador, em metros; 0 desliga
  uVisao: { value: tudoVisto },                  // r = vejo agora, g = já vi, b = quanto céu chega ali, a = exposto à chuva
  uVisaoCanto: { value: new T.Vector2(-1e5, -1e5) }, uVisaoTam: { value: 1e6 },
  uSombraNaoVisto: { value: 0.16 }, uSangueCor: { value: new T.Color('#4a0606') },
  uNoiteM: { value: 0 },                         // 0 dia, 1 noite: a beira cortada das paredes não pode brilhar no escuro
  uChaoLuz: { value: 0.03 },                     // piso de luz: nada na tela fica preto puro, a forma sempre se adivinha (docs/ARTE.md, valores)
  uDentroLuz: { value: 0.24 },                   // quanto da luz do céu sobra num canto sem janela
  uCeu: { value: new T.Color(0.3, 0.36, 0.4) }, uChaoCor: { value: new T.Color(0.12, 0.09, 0.07) },   // o que as coisas lisas espelham: céu e chão
  uPisoCor: { value: Array.from({ length: 48 }, () => new T.Vector3(0.1, 0.08, 0.06)) },   // cor de cada piso do mundo, para o vizinho que invade a borda de asfalto e cimento (chao.js preenche)
  uVerde: { value: 0 },                          // -1 capim queimado de agosto, 1 verde das águas (só muda o que é capim)
  uSeco: { value: 0 },                           // 0 a 1: poeira ocre da seca nas coisas expostas
  uLuzTex: { value: semSombra },                 // uma linha por lâmpada: r = até onde a luz chega em cada ângulo (m), g = força naquele ângulo, b = a que distância ela atravessa vidro ou cobogó, a = quanto passa dali em diante
  uLuzInfo: { value: Array.from({ length: LUZES }, () => new T.Vector4(0, 0, -1e4, 1e4)) },   // x, z, altura mínima e máxima que ela alcança (máxima > 900: luz de poste, a mínima vira a altura do que faz sombra)
};
const n1 = (n) => `${SUP[n]}.`;
const CAB_V = `
#ifdef TEX_MUNDO
attribute vec4 sup; attribute vec4 mancha; varying vec4 vMancha;
#else
attribute float sup; attribute vec2 iMede; /* árvore: altura e meia largura do modelo; zero em todo o resto */
#endif
attribute vec4 aux; attribute vec4 iEstado; flat varying float vSup; flat varying vec2 vSeg; flat varying int vTipo; varying vec4 vAux; varying vec3 vPosO; varying vec3 vNorO; varying vec3 vMundo; varying vec3 vNorM; varying vec4 vEstado; uniform float uTempo; uniform vec3 uVento; uniform vec3 uJogador, uCamera; uniform float uRecorte, uPorao; uniform vec4 uPredio;
float baixouM=0.;
/** Árvore e mato inteiros, nunca aos pedaços. x: a encosta onde ele está foi aberta para mostrar o jogador (some junto com ela); y: a árvore tampa o jogador (recolhe até sobrar o toco). */
vec2 recolhe(vec3 b,vec2 mede){ if(uRecorte<.01) return vec2(0.); if(uPorao>.5 && b.y-uJogador.y>2.) return vec2(1.,0.); float f=dot(b.xz-uJogador.xz,uCamera.xz); vec2 pj=(viewMatrix*vec4(uJogador+vec3(0.,1.,0.),1.)).xy; vec2 r=vec2(step(4.6,b.y-uJogador.y)*step(3.,f)*(1.-smoothstep(uRecorte*2.3,uRecorte*2.3+.4,length(((viewMatrix*vec4(b+vec3(0.,mede.x*.5,0.),1.)).xy-pj)*vec2(.8,1.)))),0.); if(mede.x>1.2){ vec2 a=(viewMatrix*vec4(b+vec3(0.,1.05,0.),1.)).xy, t=(viewMatrix*vec4(b+vec3(0.,mede.x,0.),1.)).xy; r.y=smoothstep(-.1,.6,f)*(1.-smoothstep(uRecorte*.35,uRecorte*.75,length(vec2(max(0.,abs(pj.x-a.x)-mede.y*.62),max(0.,max(a.y-pj.y,pj.y-t.y)))))); } return r; }
/** Quanto o morro na frente da câmera se abaixa para não tampar o jogador. */
float rebaixa(vec3 p){ vec3 d=p-uJogador; float f=dot(d.xz,uCamera.xz), l=abs(dot(d.xz,vec2(uCamera.z,-uCamera.x))); return max(0.,p.y-uJogador.y-.08-max(0.,f-.6)*.6)*(1.-smoothstep(2.,4.2,l))*smoothstep(.35,1.1,f)*(1.-smoothstep(11.,15.,f))*smoothstep(.9,1.8,p.y-uJogador.y) /* desnível de meia altura não esconde ninguém: sem isto a beirada de toda escada de buraco murchava em volta do jogador */*step(.01,uRecorte)*(1.-uPorao); }`;
export const RUIDOS = `
float ruido3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 a=vec4(0.,57.,21.,78.)+dot(i,vec3(1.,57.,21.)); vec4 h0=fract(sin(a)*43758.5453), h1=fract(sin(a+1.)*43758.5453); vec4 m=mix(h0,h1,f.x); vec2 n=mix(m.xz,m.yw,f.y); return mix(n.x,n.y,f.z); }
float pontilhado(vec2 p){ return fract(52.9829189*fract(dot(floor(p),vec2(0.06711056,0.00583715)))); }
vec2 sorte2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec2 ondinhas(vec2 p,float t){ vec2 s=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?2.3:3.7)+float(k)*7.3; vec2 c=floor(q); vec2 h=sorte2(c); float f=fract(t*(.9+h.x*.7)+h.y); vec2 d=q-c-.25-h*.5; float r=length(d); float o=sin((r-f*.55)*34.)*smoothstep(.09,.0,abs(r-f*.55))*(1.-f); s+=d/max(r,.01)*o; } return s; }`;
const CAB_F = `flat varying float vSup; flat varying vec2 vSeg; flat varying int vTipo; varying vec4 vAux; varying vec3 vPosO; varying vec3 vNorO; varying vec3 vMundo; varying vec3 vNorM; varying vec4 vEstado;
#ifdef TEX_MUNDO
varying vec4 vMancha;
#endif
uniform highp sampler2DArray uTex; uniform highp sampler2DArray uEstampa; uniform highp sampler2D uLuzTex; uniform float uTempo, uMolhado, uChuva, uDentro, uPiso, uRecorte, uVisaoTam, uSombraNaoVisto, uInclina, uDentroLuz, uSeco, uVerde, uNoiteM, uChaoLuz; uniform vec3 uNuvem; uniform vec3 uJogador, uCamera, uSangueCor;
#ifdef TEX_MUNDO
uniform vec3 uPisoCor[48];
#endif
 uniform vec4 uPredio, uComodo, uLuzInfo[${LUZES}]; uniform sampler2D uVisao; uniform vec2 uVisaoCanto;
${RUIDOS}
vec4 mascara=vec4(1.); float juntaM=0.; uniform vec3 uCeu, uChaoCor;
/** Cor da terra cortada e do que fica debaixo do mundo. pos.js usa a mesma. */
#define TERRA_CORTE(n) mix(vec3(.082,.058,.041),vec3(.0125,.0135,.0185),n)
float nuvem(vec2 p){ return textureLod(uTex,vec3(p,${n1('agua')}),0.).a; }
#ifdef TEX_MUNDO
/** Renda de espuma: linhas finas onde duas nuvens se encontram. */
float renda(vec2 q,float t){ float a=nuvem(q*.33+t*.004)-nuvem(q.yx*.27-t*.005+.4), b=nuvem(q*.81-t*.003)-nuvem(q.yx*.67+.2); return max(1.-smoothstep(.0,.085,abs(a)),(1.-smoothstep(.0,.06,abs(b)))*.7); }
#endif
#ifdef TEX_MUNDO${FORA_CAB}#endif
/** O que uma coisa lisa espelha: céu mais claro perto do horizonte, casas e árvores em massa escura, chão. Muda com o lugar, senão a face plana espelha uma cor só. */
vec3 emVolta(vec3 d,vec3 p){ vec2 q=p.xz*.045+d.xz*.55/(abs(d.y)+.3); float casa=.1+.3*nuvem(q*.21+.3), galho=nuvem(q*.62)*.65+nuvem(q*1.9+.4)*.35; float ceu=smoothstep(casa-.03,casa+.05,d.y); vec3 c=mix(uCeu*.16,uCeu*mix(2.4,.5,smoothstep(casa,.75,d.y))*mix(.18,1.5,smoothstep(.4,.62,galho)),ceu); return mix(uChaoCor*mix(.55,1.1,galho),c,smoothstep(-.1,.03,d.y)); }
/** 1 quando o ponto p, a h metros do piso, fica entre a câmera e o cômodo do jogador */
float tampaComodo(vec2 p,float h){ vec2 d=-uCamera.xz; d+=vec2(d.x<0.?-1e-4:1e-4,d.y<0.?-1e-4:1e-4); vec2 a=(uComodo.xy+.14-p)/d, b=(uComodo.zw-.14-p)/d; vec2 m=min(a,b), n=max(a,b); float e=max(m.x,m.y), s=min(n.x,n.y); return (s>max(e,0.) && e<h*uInclina && e>-.001)?1.:0.; }
uniform vec4 uCobre[${COBREM}]; uniform float uCobreQ[${COBREM}]; uniform float uCobreY[${COBREM}]; uniform float uPorao;
uniform highp int uDono, uCobreDono[${COBREM}]; uniform vec4 uViz[${VIZINHOS}]; uniform float uVizY[${VIZINHOS}], uCobreTopo[${COBREM}], uPredioTopo;
#ifdef SEGMENTO
#define FOLGA .3
#else
#define FOLGA 2.6
#endif
float foraDe(vec2 p,vec4 r){ vec2 f=max(r.xy-p,p-r.zw); return max(max(f.x,f.y),0.); }
/** O ponto é do prédio r ou do que está pendurado nele (até 75 cm), e não do vizinho colado. Porta, janela, sacada e aparelho contam pelo lugar da peça inteira. topo: altura da última laje de r. */
bool dele(vec4 r,float topo){ float y=vMundo.y;
  #ifdef SEGMENTO
  vec2 p=vSeg;
  #elif defined(TEX_MUNDO)
  vec2 p=vMundo.xz;
  #else
  vec2 p=(vTipo&256)==0 && foraDe(vSeg,r)<.75 ? vSeg : vMundo.xz;
  #endif
  float d=foraDe(p,r); if(d>.75) return false; for(int i=0;i<${VIZINHOS};i++){ if(uVizY[i]<-9000.) break; if(y<uVizY[i]+FOLGA && foraDe(p,uViz[i])<=(y>topo+2.6?.75:d)) return false; } return true; }
/** Quanto já abriu o prédio encostado neste ponto (0: nenhum). */
float encosta(vec2 p,float ate){ float q=0.; if(uDentro>.01){ float f=foraDe(p,uPredio); if(f>.0005 && f<ate) q=uDentro; } if(uRecorte>0.) for(int i=0;i<${COBREM};i++) if(uCobreQ[i]>.01){ float f=foraDe(p,uCobre[i]); if(f>.0005 && f<ate) q=max(q,uCobreQ[i]); } return q; }
float tampado=0.; bool empena=false; /* tampado: miolo do prédio vizinho aberto, que vira corte liso; empena: a parede do vizinho que ficava encostada na casa aberta */
bool secao=false, terraCorte=false; /* terraCorte: o morro entre a câmera e a pessoa, visto por dentro: vira corte de terra liso, como em maquete */

#define rasante(cor,dir) { float ng=dot(nonPerturbedNormal,dir), nb=dot(normal,dir); cor*=smoothstep(-.03,.14,ng)*clamp((ng+.12)/max(nb,.01),0.,1.); }
float sombraLuz(int i){ vec4 f=uLuzInfo[i]; vec2 d=vMundo.xz+vNorM.xz*.05-f.xy; float r=length(d); bool alta=f.w>900.; float y=1.; if(alta){ if(vMundo.y>f.z) y=2.*smoothstep(.1,.45,mascara.b); /* casa acima do pé do poste, na ladeira: a luz da rua não entra pelo telhado */ else y=mix(.02,1.,mascara.b); } else y=smoothstep(f.z-.12,f.z,vMundo.y)*(1.-smoothstep(f.w,f.w+.12,vMundo.y)); if(y<=0.) return 0.; if(secao) y=2.; float a=atan(d.y,d.x)*.15915494+1.; float l=(float(i)+.5)/${LUZES}.; float s=0.; float q=.0035; for(int k=-1;k<2;k++){ vec4 v=textureLod(uLuzTex,vec2(a+float(k)*q,l),0.); float livre=y>1.5?1.:1.-smoothstep(v.r+.09,v.r+.24+r*.03,r); s+=livre*v.g*(r>v.b?v.a:1.); } return min(y,1.)*s/3.; }`;
const RECORTE = `
  #ifdef COM_RECORTE
  { float pxM=abs(dFdx(vViewPosition.x))+1e-4; /* metros por ponto da tela: a beira do corte é uma linha lisa, com um ponto e meio de transição */ float h=vMundo.y-uPiso; float some=0.; vec3 d=vMundo-uJogador; float frente=dot(d.xz,uCamera.xz);
    #ifdef TEX_MUNDO
    int dn=vTipo>>10; bool abre=dn==0||dn==uDono; for(int i=0;i<${COBREM};i++) if(dn==uCobreDono[i] && uCobreQ[i]>.01) abre=true; /* parede de prédio que não é o da pessoa nem está na frente dela não abre */
    #endif
    if(uDentro>.01){
      #ifdef TEX_MUNDO
      bool meu=h>2.86 && (dn!=0 ? dn==uDono : dele(uPredio,uPredioTopo));
      #else
      bool meu=h>2.86 && dele(uPredio,uPredioTopo);
      #endif
      if(meu) some=1.;
      else if(h>1.02){
        #ifdef TEX_MUNDO
        some=!abre ? 0. : (vTipo&2)!=0 ? tampaComodo(vSeg,max(h,3.)) : tampaComodo(vMundo.xz,h);
        #elif defined(SEGMENTO)
        some=tampaComodo(vSeg,max(h,3.));
        #else
        some=tampaComodo(vMundo.xz,h); if(h<3.) some=0.;
        #endif
      }
      some*=uDentro;
    }
    #ifdef TEX_MUNDO
    if((vTipo&128)!=0){ some=uPorao>.5 && (h>2.4 || (!gl_FrontFacing && h>1.02 && foraDe(vMundo.xz,uPredio)<=0.)) ? 1. : 0.; /* debaixo da terra, o morro de cima não existe na tela, nem as costas do arrimo que cerca o buraco da escada */ // morro alto na frente (boca de túnel, corte de estrada): abre uma janela larga nele
      if(some<.5 && uRecorte>0. && h>5. && frente>3.){ vec2 pj=(viewMatrix*vec4(uJogador+vec3(0.,1.,0.),1.)).xy, pf=(viewMatrix*vec4(vMundo,1.)).xy; some=1.-smoothstep(-pxM,pxM,length((pf-pj)*vec2(.8,1.))-uRecorte*2.3); }
    } else
    #endif
    if(uRecorte>0. && h>1.05 && (vTipo&256)==0){
      /* casa que tapa a pessoa: sai o telhado inteiro e o que há acima do primeiro andar, nunca um buraco redondo */
      bool naCasaF=false; float hb=h; /* altura contada do piso da própria casa, que pode estar num terreno mais alto */ for(int i=0;i<${COBREM};i++){ if(uCobreQ[i]<.01) continue;
        #ifdef TEX_MUNDO
        bool da=dn!=0 ? dn==uCobreDono[i] : dele(uCobre[i],uCobreTopo[i]);
        #else
        bool da=dele(uCobre[i],uCobreTopo[i]);
        #endif
        if(da){ naCasaF=true; hb=min(hb,h-uCobreY[i]); if(h-uCobreY[i]>2.86) some=max(some,uCobreQ[i]); } }
      { /* o trecho inteiro baixa até um metro, reto, e sobe de novo quando a pessoa passa: muro, parede, e a porta, a janela ou a estante que está ali */ vec2 ds=vSeg-uJogador.xz; float fs=dot(ds,uCamera.xz), ls=abs(ds.x*uCamera.z-ds.y*uCamera.x), longe=3.1*uInclina, k=smoothstep(.1,.4,fs)*(1.-smoothstep(longe,longe+.6,fs))*(1.-smoothstep(1.5,2.1,ls))*(1.-smoothstep(.55,.8,ls-fs*.8)) /* só o que está na frente: o muro do lado e o de trás ficam inteiros */;
        #ifdef TEX_MUNDO
        bool deParede=(vTipo&2)!=0;
        #else
        bool deParede=hb<3.2;
        #endif
        #ifdef TEX_MUNDO
        if(!abre) k=0.;
        #endif
        if(deParede && k>.02 && hb>mix(3.1,1.03,k)) some=1.;
        #ifndef TEX_MUNDO
        deParede=false;
        #else
        if(!abre) deParede=true; /* nem buraco redondo no telhado de quem não está na frente */
        #endif
      if(!deParede && frente>.4 && !naCasaF){ vec3 pj=(viewMatrix*vec4(uJogador+vec3(0.,1.,0.),1.)).xyz, pf=(viewMatrix*vec4(vMundo,1.)).xyz; if(pf.z>pj.z+.5){ float r=length((pf.xy-pj.xy)*vec2(1.,.82)); some=max(some,1.-smoothstep(-pxM,pxM,r-uRecorte)); } } } }
    #ifdef TEX_MUNDO
    if(uPorao>.5 && (vTipo&512)!=0 && h>1.9){ vec2 fora=max(uPredio.xy-vMundo.xz,vMundo.xz-uPredio.zw); if(max(fora.x,fora.y)>.3 || (dn!=0 && dn!=uDono)) some=1.; } /* debaixo da terra não se vê a casa da rua nem o porão do vizinho: sem isto sobrava sala vazia com parede em dente de serra */
    #endif
    #ifdef TEX_MUNDO
    if(!abre && h>2.86 && vAux.w<.5 && (gl_FrontFacing || (vTipo&2)==0)) some=max(some,encosta(vMundo.xz,.084)); /* ponta de laje e de divisória do vizinho dentro da grossura da parede: a empena fica lisa */
  #endif
  #if !defined(TEX_MUNDO) && !defined(SEGMENTO)
    if(uRecorte>0.) for(int i=0;i<${COBREM};i++) if(uCobreQ[i]>.01 && foraDe(vSeg,uCobre[i])<=0.){ vec4 v=textureLod(uVisao,(vSeg-uVisaoCanto)/uVisaoTam,0.); some=max(some,uCobreQ[i]*(1.-smoothstep(.5,.75,v.a))*(1.-smoothstep(.4,.6,v.r))); } /* móvel de cômodo do vizinho que a pessoa não vê: sai junto com o telhado */
  #endif
    if(some>.25+pontilhado(gl_FragCoord.xy)*.5) discard; }
  #endif`;
const COR = `
  vec3 nO=normalize(vNorO), aO=abs(nO); vec3 gx3=dFdx(vPosO), gy3=dFdy(vPosO); vec2 uvO, gx, gy;
  if(aO.y>.6){ uvO=vPosO.xz; gx=gx3.xz; gy=gy3.xz; } else if(aO.x>aO.z){ uvO=vPosO.zy; gx=gx3.zy; gy=gy3.zy; } else { uvO=vPosO.xy; gx=gx3.xy; gy=gy3.xy; }
  #ifdef TEX_MUNDO
  if((vTipo&4)!=0){ uvO=uvO.yx; gx=gx.yx; gy=gy.yx; } if((vTipo&8)!=0){ uvO.y=-uvO.y; gx.y=-gx.y; gy.y=-gy.y; }
  #endif
  uvO*=ESCALA; gx*=ESCALA; gy*=ESCALA; float camada=floor(vSup+.5), movel=0., cartaM=0.; if(camada>299.5){ /* cartão de folha: vAux.yz é o lugar no desenho recortado (modelos/_folhagem.js) */ camada-=300.; cartaM=1.; uvO=vAux.yz; gx=dFdx(uvO); gy=dFdy(uvO); } else if(camada>199.5){ camada-=200.; movel=1.; } /* móvel e objeto do mundo, com o acabamento de acabamento.js */
  #ifdef USE_COLOR
  { /* impresso: a cor do vértice é a posição na folha */ vec2 pf=vColor.xy, fx=dFdx(pf), fy=dFdy(pf); if(camada>99.5){ camada-=100.; vec3 t=textureGrad(uEstampa,vec3(pf,floor(vColor.z+.5)),fx,fy).rgb; diffuseColor.rgb=t*t*(t*.305306011+.682171111)+t*.012522878; } }
  #endif
  #ifdef TEX_MUNDO
  float troca=0.; vec2 uvS=uvO, gxS=gx, gyS=gy; if((vTipo&64)!=0){ vec2 pt=aO.y>.6?vMundo.xz:vec2(vMundo.x-vMundo.z,vMundo.y); troca=smoothstep(.44,.56,nuvem(pt*.057)*.6+nuvem(pt.yx*.131+.3)*.4); if(troca>.01){ uvS=vec2(uvO.y,-uvO.x)*.83+.37; gxS=vec2(gx.y,-gx.x)*.83; gyS=vec2(gy.y,-gy.x)*.83; } if(troca>=.99){ uvO=uvS; gx=gxS; gy=gyS; } }
  #endif
  #if defined(TEX_MUNDO) && defined(DOUBLE_SIDED) && defined(OPAQUE) && defined(COM_RECORTE)
  { int dn=vTipo>>10; if(!gl_FrontFacing && (vTipo&2)!=0 && dn!=0 && (dn!=uDono || uDentro<.01)){ empena=encosta(vMundo.xz,.2)>.01; for(int i=0;i<${COBREM};i++) if(dn==uCobreDono[i] && uCobreQ[i]>.5) empena=false; } if(empena){ camada=${n1('chapisco')}; diffuseColor.rgb=mix(vec3(.2,.185,.16),vec3(.27,.255,.23),nuvem(uvO*.23)); } }
  #endif
  vec4 grao=textureGrad(uTex,vec3(uvO,camada),gx,gy); if(cartaM>.5 && grao.a<.5-.15*smoothstep(1.5,6.,max(length(gx),length(gy))*256.)) discard; /* de longe a folha fina não pode sumir */
  float relevoX=textureGrad(uTex,vec3(uvO+gx,camada),gx,gy).a-grao.a, relevoY=textureGrad(uTex,vec3(uvO+gy,camada),gx,gy).a-grao.a;
  #ifdef TEX_MUNDO
  if(troca>.01 && troca<.99){ vec4 g2=textureGrad(uTex,vec3(uvS,camada),gxS,gyS); float bx=textureGrad(uTex,vec3(uvS+gxS,camada),gxS,gyS).a-g2.a, by=textureGrad(uTex,vec3(uvS+gyS,camada),gxS,gyS).a-g2.a; grao=mix(grao,g2,troca); relevoX=mix(relevoX,bx,troca); relevoY=mix(relevoY,by,troca); }
  #endif
  float aguaM=0., aguaE=.62; vec2 ondaAgua=vec2(0.);
  #if defined(TEX_MUNDO) && defined(DOUBLE_SIDED) && defined(OPAQUE)
  secao=!gl_FrontFacing && !empena && (vTipo&128)==0 && camada!=${n1('telha')} && camada!=${n1('zinco')} && camada!=${n1('ceramica')} && camada!=${n1('metal_enferrujado')};
  #endif
  #if defined(TEX_MUNDO) && defined(DOUBLE_SIDED) && defined(OPAQUE)
  terraCorte=!gl_FrontFacing && (vTipo&128)!=0;
  if(!gl_FrontFacing && !secao && !empena) diffuseColor.rgb*=.55;
  #endif
  #ifdef COM_VENTO
  #ifdef COM_SOLO
  float rasteiro=1.;
  #else
  float rasteiro=camada==${n1('palha')}?1.:0.;
  #endif
  diffuseColor.rgb*=mix(.58,1.2-.22*rasteiro,smoothstep(-.35,.95,vNorM.y))*mix(vec3(.92,.98,1.08),mix(vec3(1.1,1.04,.84),vec3(1.,1.,.95),rasteiro),smoothstep(.1,.95,vNorM.y)); // copa com volume: miolo frio e fundo, topo quente. Capim do chão não ganha o topo quente: ficava amarelo aceso
  #endif
  vec3 corBase=diffuseColor.rgb;
  { float junta=clamp((grao.b-.62)/.36,0.,1.); if(cartaM>.5){ junta=0.; relevoX=relevoY=0.; } juntaM=junta; relevoX=clamp(relevoX,-.3,.3); relevoY=clamp(relevoY,-.3,.3); vec3 propria=mix(vec3(.4,.35,.28),vec3(.42,.145,.07),clamp((grao.g-.66)/.2,0.,1.))*grao.r*2.2; diffuseColor.rgb=mix(corBase*vec3(grao.rg,min(grao.b,.6))*2.,propria*mix(.55,1.,clamp(dot(corBase,vec3(.8)),0.,1.)),junta); }
  float latM=0., latRug=.3, vidM=0., movRug=0.;
  #ifndef TEX_MUNDO
  if(camada==${n1('lataria')}){ /* lata pintada de carro velho. vAux.z: o quanto o ponto está perto de beira, emenda ou quina (é dali que a ferrugem nasce); vEstado.w: 2 + nível de ferrugem (0 a 15; 16 = queimado) + sorte do carro */
    latM=1.; float E=max(vEstado.w-2.,0.), nivel=vEstado.w<2.?mix(.4,.8,movel):min(floor(E)/15.,1.), fogo=step(15.5,E); vec3 p=vPosO+(movel>.5?vec3(sorte2(floor(vSeg*4.)),.3).xzy*31.:fract(E)*vec3(37.,13.,61.)); float borda=max(vAux.z,movel*smoothstep(.06,.24,1.-length(vNorO))), lado=1.-smoothstep(.45,.85,aO.y);
    const mat3 GIRA=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64); vec3 pg=GIRA*p; float r1=ruido3(pg*2.1); pg=GIRA*pg+(r1-.5)*.25; float r2=ruido3(pg*5.7+3.); pg=GIRA*pg+(r2-.5)*.09; float r3=ruido3(pg*14.+7.); pg=GIRA*pg+(r3-.5)*.05; float r4=ruido3(pg*37.); /* gira e entorta a cada escala: sem isto a mancha sai em quadradinhos */ float f=clamp((r1*.36+r2*.34+r3*.2+r4*.1-.5)*2.1+.5,0.,1.);
    float baixo=smoothstep(.62,.2,vPosO.y)*lado, a=mix(nivel*(.1+.58*borda*borda+.3*baixo+.14*(1.-lado)),.62+.3*r1,fogo); float m=smoothstep(1.-a,1.-a+.045,f), anel=smoothstep(.93-a,1.-a,f)*(1.-m)*step(.05,a);
    vec3 tin=diffuseColor.rgb; float lum=dot(tin,vec3(.3,.6,.1)), sol=smoothstep(.6,.96,nO.y)*smoothstep(.36,.66,r1*.6+r2*.4)*(.25+nivel*.75);
    tin=mix(tin*mix(.62,.92,r1),mix(vec3(lum),tin,.74)*.95+.006,sol*.55); /* verniz vencido: capô e teto desbotam */ lum=dot(tin,vec3(.3,.6,.1)); tin=mix(vec3(lum)*vec3(1.04,1.,.93),tin,.84)*.92; if(lum>.2) tin*=(.2+(lum-.2)*.5)/lum; tin*=1.-.3*smoothstep(.7,1.,borda); /* branco de rua é encardido; na emenda junta sujeira */
    float fio=ruido3(vec3(p.x*13.,p.y*.8,p.z*13.)), corre=lado*smoothstep(.56,.8,fio)*smoothstep(.15,.75,borda*.7+r1*.45)*(.15+.75*nivel); tin*=mix(vec3(1.),vec3(.5,.31,.19),corre*.85);
    tin=mix(tin,tin*.5+vec3(.03,.025,.02),anel*.75);
    vec3 fe=mix(vec3(.03,.013,.008),vec3(.19,.062,.02),smoothstep(.25,.75,r3*.6+r4*.4)); fe=mix(fe,vec3(.33,.125,.035),smoothstep(.1,0.,f-1.+a)*.6); tin=mix(tin,fe,m*.97);
    if(fogo>.5) tin=mix(mix(mix(vec3(.016,.014,.013),fe*.8,m),vec3(.03,.026,.024),smoothstep(.55,.8,r2)*.5),vec3(.27,.25,.225),smoothstep(.42,.7,r1*.62+r2*.28+r3*.1)*(.12+.5*(1.-lado)));
    float po=clamp(vEstado.z*2.4,0.,1.), poeira=max(lado*smoothstep(.98,.16,vPosO.y+(r2-.5)*.4)*(.18+.62*po),(1.-lado)*(.05+.42*po)*smoothstep(.25,.7,r1*.7+r2*.3)); tin=mix(tin,vec3(.235,.17,.108)*(.75+r3*.5),poeira*.85);
    diffuseColor.rgb=tin; latRug=mix(mix(.19,.5,sol*.8),.93,max(max(m,fogo),max(poeira,anel))); relevoX=relevoX*(1.-m)-clamp(dFdx(m),-.3,.3)*.3; relevoY=relevoY*(1.-m)-clamp(dFdy(m),-.3,.3)*.3; }
  if(movel>.5 && latM<.5){ /* nada é de uma cor só: tom que muda devagar, quina gasta e clara, pó em cima, pé encardido de rodo e de sapato */
    float quina=smoothstep(.07,.26,1.-length(vNorO)); vec3 ps=vPosO+vec3(sorte2(floor(vSeg*4.)),.7).xzy*23.; float r1=ruido3(ps*1.9), r2=ruido3(ps*vec3(8.,5.,8.)); float cima=smoothstep(.85,.98,nO.y), pe=(1.-smoothstep(.01,.2+.22*r1,vPosO.y))*(1.-cima);
    vec3 cm=diffuseColor.rgb*mix(.74,1.12,r1*.65+r2*.35); cm=mix(cm,cm*1.6+.02,quina*smoothstep(.2,.65,r2)); cm=mix(cm,cm*vec3(.42,.35,.27),pe*.8); cm=mix(cm,vec3(.2,.172,.138)*(.7+.5*r2),cima*.3*smoothstep(.35,.75,r1)); diffuseColor.rgb=cm; movRug=(r1-.5)*.26+(r2-.5)*.12+cima*.08+pe*.15-quina*.08; }
  if(camada==${n1('vidro')}){ /* vidro escuro: por dentro se adivinha, por fora espelha. Película de pó e marca de chuva seca */
    float claroV=dot(corBase,vec3(.33)); if(claroV<.09){ vidM=1.; vec3 p=vPosO; float r1=ruido3(p*2.7+vSeg.x), r2=ruido3(vec3(p.x*9.,p.y*1.6,p.z*9.)); float film=clamp(smoothstep(.35,.9,r1)*(.2+vEstado.z*1.6)+smoothstep(.6,.85,r2)*.14,0.,.5); diffuseColor.rgb=mix(vec3(.010,.013,.014),vec3(.2,.165,.12),film*.75); diffuseColor.a=mix(.58,.8,film); latRug=mix(.07,.5,film); } }
  #endif
  float sujo=0., queima=0.; { vec2 p=vMundo.xz+(secao?vec2(0.):vNorM.xz*.34); vec2 uvV=(p-uVisaoCanto)/uVisaoTam; mascara=(uvV.x<0.||uvV.y<0.||uvV.x>1.||uvV.y>1.)?vec4(0.,1.,1.,1.):texture2D(uVisao,uvV); float alto=smoothstep(uPiso+2.35,uPiso+3.3,vMundo.y);
    #ifdef TEX_MUNDO
    if((vTipo>>10)!=0 && (vTipo&16)!=0 && vAux.w>.5) alto=max(alto,smoothstep(.3,.6,vMundo.y-uPiso)); /* laje do vizinho pouco acima da pessoa está ao sol: não é quarto escuro */
    #endif

    #if defined(COM_RECORTE) && defined(COM_VISAO)
    /* prédio vizinho aberto porque tapava a pessoa: o que ela não vê lá dentro fica tampado, liso, só com o risco das paredes */
    bool deCima=false; /* o piso do andar de cima não se vê lá de baixo: a máscara é do andar da pessoa */
    #ifdef TEX_MUNDO
    deCima=(vTipo&16)!=0 && vMundo.y>uPiso+1.8;
    #endif
    if(uRecorte>0. && !secao && (deCima || mascara.a<.8)){ float q=0.; for(int i=0;i<${COBREM};i++){ if(uCobreQ[i]<.01) continue;
      #ifdef TEX_MUNDO
      if((vTipo>>10)==uCobreDono[i] && vAux.w<.5) q=max(q,uCobreQ[i]); /* laje e parede de fora continuam à vista */
      #else
      if(foraDe(vMundo.xz,uCobre[i])<=0.) q=max(q,uCobreQ[i]);
      #endif
      } tampado=deCima?q:q*(1.-smoothstep(.5,.75,mascara.a))*(1.-smoothstep(.5,.85,mascara.r)); }
    #endif
    mascara=vec4(max(mascara.r,alto*.62),max(mascara.g,alto),max(mascara.b,alto),max(mascara.a,alto)); }
  #ifdef TEX_MUNDO
  if(!secao){
    vec2 pm2=aO.y>.6?vMundo.xz:vec2(vMundo.x+vMundo.z,vMundo.y); float g1=nuvem(pm2*.021+.37), g2=nuvem(pm2*.083); diffuseColor.rgb*=.74+(g1*.6+g2*.4)*.52;
    if((vTipo&16)!=0){ // chão: mistura com a superfície vizinha pelo peso do vértice
      if(camada==${n1('agua')}){ vec2 q=vMundo.xz; float t=uTempo; vec2 v=vec2(nuvem(q*.05+vec2(t*.006,t*.004)),nuvem(q*.11-vec2(t*.009,-t*.005))); vec2 e=vec2(.004,0.); vec2 g=vec2(nuvem(q*.11+e-vec2(t*.009,-t*.005))-v.y,nuvem(q*.11+e.yx-vec2(t*.009,-t*.005))-v.y)*9.; ondaAgua=g*mix(.35,.8,vMancha.y); float espuma=smoothstep(.62,.95,vMancha.x+(nuvem(q*.6+t*.01)-.5)*.8+vMancha.y*sin(t*.9+vMancha.x*5.+v.x*7.)*.16); diffuseColor.rgb=corBase*(.75+v.x*.5)+vec3(.02,.03,.03)*smoothstep(.55,.9,v.y); if(vMancha.y>.5){ aguaE=.4; /* mar: raso esverdeado, fundo escuro, onda que chega deitada na praia, quebra e deixa renda de espuma atrás */
        float d=vMancha.w*24., n=nuvem(q*.041+t*.003), raso=exp(-d*.13)*(.75+n*.5); diffuseColor.rgb=mix(vec3(.011,.034,.045),vec3(.082,.128,.098),raso)*(.78+v.x*.45);
        float fase=d*.85+t*.8+(n-.5)*2.6+(nuvem(q*.0055+.3)-.5)*10., c=.5+.5*sin(fase), forca=smoothstep(24.,9.,d), crista=pow(c,5.)*forca, re=renda(q,t), atras=exp(-mod(fase-1.57,6.2832)*.8);
        vec2 d1=dFdx(q), d2=dFdy(q); float det=d1.x*d2.y-d1.y*d2.x; vec2 gd=abs(det)>1e-9?vec2(dFdx(d)*d2.y-dFdy(d)*d1.y,dFdy(d)*d1.x-dFdx(d)*d2.x)/det:vec2(0.); gd/=max(1.,length(gd)); ondaAgua-=gd*cos(fase)*c*.55*forca;
        diffuseColor.rgb+=vec3(.022,.05,.042)*crista; float quebra=crista*smoothstep(15.,5.,d)*smoothstep(-.2,1.2,d); espuma=max(espuma,smoothstep(.42,.8,quebra+(re-.5)*.55)); espuma=max(espuma,atras*re*smoothstep(13.,2.,d)*.75); espuma=max(espuma,re*smoothstep(1.6,0.,d)*.8); } diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.09,.085,.06),vec3(.5,.51,.48),vMancha.y),espuma*mix(.35,.85,vMancha.y)); aguaM=1.-espuma*.7; relevoX=relevoY=0.; }
      else if(vMancha.y>.004){${MISTURA}      }
    } else if((vTipo&32)!=0){
${PAREDE}      if(vMancha.z>.01){ float n=nuvem(uvO*.31+.2)*.62+nuvem(uvO*1.1)*.28+grao.a*.1; float lim=1.02-vMancha.z*.62; float d=smoothstep(lim,lim+.018,n), beira=smoothstep(lim-.03,lim,n)*(1.-d); vec4 t=textureGrad(uTex,vec3(uvO,${n1('tijolo')}),gx,gy); float j=clamp((t.b-.62)/.36,0.,1.); vec3 nu=mix(vec3(.4,.125,.055)*t.r*2.,vec3(.36,.31,.25)*t.r*2.,j)*.86; diffuseColor.rgb=mix(diffuseColor.rgb*(1.+beira*.35),nu*mix(.6,1.,smoothstep(lim+.018,lim+.07,n)),d); relevoX=mix(relevoX,textureGrad(uTex,vec3(uvO+gx,${n1('tijolo')}),gx,gy).a-t.a,d); relevoY=mix(relevoY,textureGrad(uTex,vec3(uvO+gy,${n1('tijolo')}),gx,gy).a-t.a,d); }
      float altP=(vAux.z*255.-10.)/78., sabeP=step(.03,vAux.z); /* altura acima do piso, que a parede manda no lugar do brilho */
      if(vMancha.w>.01 && sabeP>.5 && aO.y<.5 && !empena){ /* um risco só por trecho de 3,7 m, sorteado entre nove, com tamanho, lugar e cor próprios */
        vec2 dir=vec2(nO.z,-nO.x); float ur=dot(vMundo.xz,dir), pl=floor(dot(vMundo.xz,nO.xz)*4.+.5), andar=floor((vMundo.y-altP)/3.+.5), cu=ur/3.7+fract(pl*.317), c=floor(cu); vec2 s=sorte2(vec2(c+3.,pl+andar*17.)), s2=sorte2(vec2(c*1.7+41.,pl*2.3+andar));
        if(s.x<vMancha.w*.8){ float S=mix(1.,1.85,s2.x*s2.x), x0=mix(.1,3.6-S,s2.y), y0=mix(.55,1.05,fract(s.y*13.7)); vec2 t=vec2((fract(cu)*3.7-x0)/S,1.-(altP-y0)/S); if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){ float q=floor(s.y*8.999); vec2 e=vec2(mod(q,3.),floor(q/3.)); vec2 g1t=vec2(dot(gx3.xz,dir),-gx3.y)/S/3., g2t=vec2(dot(gy3.xz,dir),-gy3.y)/S/3.;
          float ti=textureGrad(uTex,vec3((e+t)/3.,${n1('pichacao')}),g1t,g2t).a; float tc=sorte2(vec2(floor(ur/11.)+pl,andar+5.)).x; vec3 cor=tc<.62?vec3(.014,.014,.017):tc<.76?vec3(.17,.02,.016):tc<.88?vec3(.022,.045,.12):vec3(.36,.36,.33); diffuseColor.rgb=mix(diffuseColor.rgb,cor,smoothstep(.22,.62,ti)*mix(.62,.86,s2.y)); } } }
      if(aO.y<.5){ float e=nuvem(vec2(uvO.x*1.35,uvO.y*.045+.3)); diffuseColor.rgb*=1.-smoothstep(.52,.86,e)*.42*vAux.w; }
      if(vMancha.x>.01){ /* mofo nasce onde a água fica: pé da parede, linha da laje, quina e debaixo da janela. Mancha grande de borda macia, com auréola úmida em volta e escorrido para baixo */
        float h=altP, perfil=sabeP>.5?max(exp(-max(h,0.)*1.7),smoothstep(1.7,2.95,h)*.95):.6; float q=vMancha.x*1.42*mix(.3,1.,perfil);
        float n=clamp((nuvem(uvO*.29+.6)*.6+nuvem(uvO*.77+.2)*.28+nuvem(uvO*2.6+.4)*.12-.5)*2.1+.5,0.,1.); float umid=smoothstep(.86-q,1.2-q,n), m=smoothstep(1.-q,1.42-q,n);
        if(aO.y<.5){ float fio=nuvem(vec2(uvO.x*1.45+.3,uvO.y*.05+.1))*.75+nuvem(vec2(uvO.x*4.1,uvO.y*.11))*.25; float desce=smoothstep(.52,.74,fio)*smoothstep(.1,.5,q+vMancha.x*.22)*(.35+.65*perfil); m=max(m,desce*.62); umid=max(umid,desce); }
        vec4 t=textureGrad(uTex,vec3(uvO,${n1('mofo')}),gx,gy); diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.73,.6),umid); vec3 bolor=mix(vec3(.085,.098,.062),vec3(.034,.04,.031),smoothstep(.25,.95,m))*t.rgb*2.; diffuseColor.rgb=mix(diffuseColor.rgb,bolor+diffuseColor.rgb*.1,m*.8); sujo=m; }
      if(vMancha.y>.01){ float n=nuvem(uvO*.36)*.6+nuvem(uvO*1.3+.4)*.4; queima=smoothstep(.95-vMancha.y*1.1,1.25-vMancha.y*1.1,n); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.022,.02,.019)+diffuseColor.rgb*.13,vec3(.105,.1,.095),smoothstep(.52,.72,g2*.6+n*.4)*.5),queima*.94); } /* fuligem com cinza por cima: parede queimada não é buraco preto */
    }
${FORA}
    if(abs(uVerde)>.02 && camada==38.){ float lu=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb,uVerde>0.?vec3(.62,1.12,.34)*lu*.82:vec3(1.1,.98,.74)*lu,abs(uVerde)*.42*(.7+g1*.6)); }
    if((vTipo&16)!=0 && aguaM==0.) { float ar=camada==${n1('areia')}?1.:0.; diffuseColor.rgb*=mix(mix(vec3(1.1,1.,.87),vec3(.92,.99,1.04),smoothstep(.34,.66,g1)),mix(vec3(1.03,1.,.95),vec3(.96,.985,1.),smoothstep(.34,.66,g1)),ar)*(1.-.16*smoothstep(.5,.7,g2)); // chão nunca é de uma cor só: manchas quentes e frias de vários metros
      if(ar>.5){ /* areia: ondinha de vento onde ninguém pisa, covinha de pé onde todo mundo passa, grão que brilha */ vec2 q=vMundo.xz; float z1=smoothstep(.46,.6,nuvem(q*.043+.2)), torto=nuvem(q*.13)*9.; float ri=sin((q.x*.86+q.y*.5)*13.+torto), pe=smoothstep(.5,.72,nuvem(q*.62))-.6*smoothstep(.5,.72,nuvem(q*.62+vec2(.012,.009))); float seca=1.-smoothstep(.0,.35,vMancha.y);
        diffuseColor.rgb*=1.+(ri*.045*z1-pe*.2*(1.-z1)+(grao.a-.5)*.3)*mix(.35,1.,seca); relevoX+=(dFdx(ri)*z1*.12-dFdx(pe)*(1.-z1)*.5)*seca; relevoY+=(dFdy(ri)*z1*.12-dFdy(pe)*(1.-z1)*.5)*seca; } }
    if(uSeco>.001) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.2,.11)*(.4+dot(diffuseColor.rgb,vec3(.9))),uSeco*vAux.w*(aO.y>.6?.24:.1)*smoothstep(.3,.7,g2));
  } else { diffuseColor.rgb=mix(vec3(.2,.185,.165),corBase,.5); mascara.r=max(mascara.r,mix(.72,.3,uNoiteM)); mascara.b=max(mascara.b,.55); }
  #endif
  float sangueM=0.; if(vEstado.x>.003){ float q=ruido3(vPosO*7.)*.55+ruido3(vPosO*19.)*.3+ruido3(vPosO*47.)*.15; float l=.86-vEstado.x*.74; sangueM=smoothstep(l,l+.05,q); float miolo=smoothstep(l+.05,l+.22,q); diffuseColor.rgb=mix(diffuseColor.rgb,mix(uSangueCor*.42,uSangueCor*(.8+q*.7),miolo),sangueM*.95); }
  if(vEstado.z>.003){ float s=ruido3(vPosO*4.+3.)*.6+ruido3(vPosO*13.)*.4; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.38,.28),smoothstep(.75-vEstado.z*.7,1.15-vEstado.z*.7,s)); }
  float expostoM=vAux.w*smoothstep(.55,.95,mascara.a); float molhaM=max(uMolhado*expostoM,vEstado.y); float pocaM=0.;
  if(molhaM>.001 && !secao && aguaM==0.){ float cima=smoothstep(.86,.985,vNorM.y); if(uMolhado*expostoM>.05 && cima>0.){ float n=nuvem(vMundo.xz*.041+.11)*.5+nuvem(vMundo.zx*.127)*.33+nuvem(vMundo.xz*.37+.6)*.17; n=clamp((n-.5)*1.5+.5,0.,1.); float l=.99-uMolhado*.4; pocaM=cima*vAux.w*smoothstep(l,l+.045,n+(.5-grao.a)*.09); if(camada==${n1('areia')}) pocaM=0.; else if(camada==${n1('grama')}) pocaM*=.35; /* areia bebe a água; no capim só brilha entre as folhas */ }
    diffuseColor.rgb*=1.-mix(.2,.34,step(.5,vNorM.y))*molhaM*(1.-vAux.y*.6*(1.-cartaM)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.55+vec3(.006,.01,.014),pocaM); }
  #ifdef TEX_MUNDO
  { /* laje e calçada claras são encardidas: acima do joelho a claridade cresce menos; de noite, menos ainda, para o chão branco não virar dia */ float cl=dot(diffuseColor.rgb,vec3(.25,.6,.15)), joelho=mix(.2,.12,uNoiteM); if(cl>joelho) diffuseColor.rgb*=(joelho+(cl-joelho)*mix(.55,.36,uNoiteM))/cl; }
  #endif`;
const VISAO = `
  #ifdef COM_VISAO
  { float c=dot(outgoingLight,vec3(.3,.55,.15)); /* fora da vista: perde um pouco de cor e de luz. De dia nunca mais de um quarto; de noite recua mais */ vec3 apagado=mix(vec3(c),outgoingLight,mix(.7,.55,uNoiteM))*vec3(.94,.985,1.05)*uSombraNaoVisto; outgoingLight=mix(apagado*mix(mix(.96,.84,uNoiteM),1.,mascara.g),outgoingLight,mascara.r);
    /* piso de luz com forma: topo mais claro, um lado mais que o outro */ outgoingLight+=diffuseColor.rgb*vec3(.58,.78,1.05)*uChaoLuz*(.34+.5*max(0.,vNorM.y)+.24*abs(vNorM.x))*mix(.8,1.,mascara.g);
    /* dentro de casa, telhado e copa em volta recuam para a sala mandar na tela */ if(uDentro>.01){ vec2 fora=max(uPredio.xy-vMundo.xz,vMundo.xz-uPredio.zw); outgoingLight*=1.-uDentro*.38*smoothstep(-.1,1.2,max(fora.x,fora.y))*smoothstep(1.6,3.,vMundo.y-uPiso); } }
  #endif
  if(tampado>.001) outgoingLight=mix(outgoingLight,mix(vec3(.0215,.0225,.025),vec3(.0095,.0105,.0145),uNoiteM),tampado);
  if(terraCorte){ vec2 q=(mat3(viewMatrix)*vMundo).xy; float e=nuvem(q*vec2(.021,.034))*.62+nuvem(q*.17)*.38; outgoingLight=TERRA_CORTE(uNoiteM)*mix(.8,1.2,smoothstep(.3,.7,e)); }`;
// Luz rasante: o relevo só pode acender um pouco além do que a face lisa acenderia.
// As dez lâmpadas passam por um laço de verdade (o three abriria dez cópias do código): o efeito compila bem mais rápido e a lâmpada apagada não custa nada.
const LACO = T.ShaderChunk.lights_fragment_begin.replace(/(#if \( NUM_POINT_LIGHTS > 0 \)[\s\S]*?)#pragma unroll_loop_start([\s\S]*?)#pragma unroll_loop_end/, (_, antes, meio) => antes + meio.replace(/#if defined\( USE_SHADOWMAP \)[\s\S]*?#endif/, ''));
const LUZ = LACO.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight ); if( directLight.visible ){ directLight.color*=sombraLuz( i ); if(uLuzInfo[ i ].w>900.) directLight.color*=mix(.12,1.,smoothstep(.8,4.6,length(pointLight.position-geometryPosition))); if(!secao) rasante(directLight.color,directLight.direction); directLight.visible=dot(directLight.color,vec3(1.))>.0004; } if( directLight.visible ){')
  .replace(/(getPointLightInfo[\s\S]*?RE_Direct\([^;]*\);)/, '$1 }')
  .replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color*=mix(.2,1.,smoothstep(.9,6.,length(spotLight.position-geometryPosition)));')   // lanterna: o clarão aos pés não estoura, o facho manda longe
  .replace(/(getSpotLightInfo\([\s\S]*?RE_Direct\( directLight, geometryPosition, )geometryNormal/, '$1(secao?geometryNormal:normalize(mix(nonPerturbedNormal,geometryNormal,clamp(dot(nonPerturbedNormal,directLight.direction)*.55,.045,1.))))')   // lanterna deitada no chão: quanto mais rasante o facho, menos o relevo pesa; sem isto o asfalto vira couro enrugado
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=smoothstep(.1,.45,mascara.b); /* sol não atravessa laje nem morro */ if(uNuvem.z>.004) directLight.color*=1.-uNuvem.z*smoothstep(.5,.66,nuvem((vMundo.xz-uNuvem.xy)*.005)); if(!secao) rasante(directLight.color,directLight.direction);');
const guardados = new Map();
/** Opções: recorte (padrão true), visao (true), vento (false: folhas balançam), mundo (false: textura pela posição do mundo, para terreno e prédio),
    escala (0.5 repetições por metro), transparente, dupla, segmento (false: porta e janela, cortadas junto com a parede), opaco (0..1 do transparente),
    desloca (0: puxa para a frente, para mancha no chão), solo (false: miudeza que desce junto com o morro rebaixado). Mesma opção devolve o mesmo material.
    iEstado.w = 0,5 apaga o brilho próprio da peça (lâmpada sem energia); qualquer outro valor deixa aceso. */
export function material(op = {}) {
  const o = { recorte: true, visao: true, vento: false, mundo: false, escala: 0.5, transparente: false, dupla: false, segmento: false, opaco: 1, desloca: 0, solo: false, ...op }; const chave = JSON.stringify(o); if (guardados.has(chave)) return guardados.get(chave);
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, transparent: o.transparente, opacity: o.opaco, depthWrite: !o.transparente, side: o.dupla ? T.DoubleSide : T.FrontSide, forceSinglePass: true, polygonOffset: !!o.desloca, polygonOffsetFactor: -o.desloca, polygonOffsetUnits: -o.desloca });
  if (o.mundo) m.shadowSide = T.DoubleSide;
  m.defines = { ...m.defines, ESCALA: o.escala.toFixed(4) }; if (o.recorte) m.defines.COM_RECORTE = ''; if (o.visao) m.defines.COM_VISAO = ''; if (o.vento) m.defines.COM_VENTO = ''; if (o.mundo) m.defines.TEX_MUNDO = ''; if (o.segmento) m.defines.SEGMENTO = ''; if (o.solo) m.defines.COM_SOLO = '';
  // Só o que muda o código do efeito entra na chave: opacidade, lado e deslocamento não pedem outra compilação.
  const { opaco, desloca, transparente, dupla, ...doCodigo } = o, chaveDoCodigo = JSON.stringify(doCodigo); m.customProgramCacheKey = () => chaveDoCodigo;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${CAB_V}`).replace('#include <project_vertex>', `
      vAux=aux; vEstado=iEstado; vPosO=position; vNorO=normal; vec4 pm=vec4(transformed,1.); vec3 nm=normal;
      #ifdef USE_INSTANCING
      pm=instanceMatrix*pm; nm=mat3(instanceMatrix)*nm;
      #endif
      pm=modelMatrix*pm; nm=mat3(modelMatrix)*nm; nm=dot(nm,nm)>1e-10?normalize(nm):vec3(0.,1.,0.); if(!(dot(vNorO,vNorO)>1e-6)) vNorO=vec3(0.,1.,0.);
      #ifdef TEX_MUNDO
      if(abs(sup.x-${n1('agua')})<.5){ float o=(sin(uTempo*.83+pm.x*.31+pm.z*.19)*.6+sin(uTempo*1.37-pm.x*.13+pm.z*.43)*.4)*mix(.012,.075,mancha.y); pm.y+=o; transformed.y+=o; }
      if((int(sup.w+.5)&128)!=0){ float b=rebaixa(pm.xyz); pm.y-=b; transformed.y-=b; baixouM=b; }
      #endif
      #if defined(COM_SOLO) && defined(USE_INSTANCING)
      { float b=rebaixa((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz); pm.y-=b; transformed.y-=b/length(instanceMatrix[1].xyz); baixouM=b; }
      #endif
      #if !defined(TEX_MUNDO) && defined(USE_INSTANCING)
      if(uPorao>.5){ /* porta, janela e móvel da casa de cima e do porão do vizinho somem com as paredes deles */ vec3 b0=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vec2 fora=max(uPredio.xy-b0.xz,b0.xz-uPredio.zw); if(b0.y-uJogador.y>(max(fora.x,fora.y)>.3?1.9:2.7)){ pm.xyz=b0; transformed=vec3(0.); } }
      #ifndef COM_SOLO
      if(iMede.x>0.)
      #endif
      { vec3 b0=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vec2 rc=recolhe(b0,iMede*length(instanceMatrix[1].xyz)); if(rc.x+rc.y>.001){ vec3 q=pm.xyz-b0; if(q.y>1.05){ q.y=mix(q.y,1.05,rc.y); q.xz*=mix(1.,min(1.,
        #ifdef COM_VENTO
        .02
        #else
        .3
        #endif
        /max(length(q.xz),.01)),rc.y); } pm.xyz=b0+q*(1.-rc.x); transformed=(inverse(modelMatrix*instanceMatrix)*pm).xyz; } }
      #endif
      #ifdef COM_VENTO
      { float a=clamp(position.y*.22,0.,1.4)*uVento.z; float f=uTempo*1.7+pm.x*.35+pm.z*.27; pm.xz+=uVento.xy*(sin(f)*.5+sin(f*2.3+1.7)*.25+.35)*a*.32; transformed=(inverse(modelMatrix
      #ifdef USE_INSTANCING
      *instanceMatrix
      #endif
      )*pm).xyz; }
      #endif
      vMundo=pm.xyz; vNorM=nm;
      #ifdef TEX_MUNDO
      vPosO=pm.xyz; vNorO=nm; vSup=sup.x; vSeg=modelMatrix[3].xz+vec2(mod(sup.y,128.),sup.z)*.5; vTipo=int(sup.w+.5)+(sup.y>127.5?512:0); vMancha=mancha;
      #ifdef USE_COLOR_ALPHA
      { int dn=int(color.a*65535.+.5); if(dn<65535) vTipo|=dn<<10; vColor.a=1.; } /* número do prédio, na casa da transparência que a parede não usa */
      #endif
      #else
      #ifdef USE_COLOR
      if(sup>99.5 && sup<199.5) vColor.rgb=color; /* impresso: posição na folha, a cor da instância não mexe */
      #endif
      vSup=sup; vTipo=iMede.x>0.?257:1;
      #ifdef USE_INSTANCING
      vSeg=(modelMatrix*instanceMatrix[3]).xz;
      #else
      vSeg=modelMatrix[3].xz;
      #endif
      #endif
      #include <project_vertex>`);
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n if(!(dot(objectNormal,objectNormal)>1e-6)) objectNormal=vec3(0.,1.,0.);').replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\n worldPosition.y+=baixouM;\n#endif\n#include <shadowmap_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${CAB_F}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${RECORTE}`).replace('#include <color_fragment>', `#include <color_fragment>\n${COR}`)
      .replace('#include <roughnessmap_fragment>', `float lisoP=smoothstep(.45,1.,pocaM);
      #ifdef COM_VENTO
      float roughnessFactor=mix(vAux.x,.62,molhaM*.6);
      #else
      float roughnessFactor=mix(mix(vAux.x,.34,molhaM*.72),.06+uChuva*.16,lisoP);
      #endif
       roughnessFactor=clamp(roughnessFactor+movRug*(1.-molhaM),.06,1.); if(latM+vidM>.5) roughnessFactor=mix(latRug,.16,molhaM*.8); roughnessFactor=mix(roughnessFactor,.96,juntaM*(1.-pocaM)); roughnessFactor=mix(roughnessFactor,.2,sangueM*.8); roughnessFactor=mix(roughnessFactor,1.,max(queima,sujo*.7)*(1.-pocaM)); { vec3 dn=max(abs(dFdx(vNorM)),abs(dFdy(vNorM))); roughnessFactor=clamp(roughnessFactor+min(.5,(dn.x+dn.y+dn.z)*.45),0.,1.); }`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=vAux.y*(1.-sangueM)*(1.-queima)*(1.-cartaM);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 cimaV=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;
          #if defined(COM_VENTO) && defined(DOUBLE_SIDED)
          normal=normalize(normal*faceDirection*.7+cimaV*.45); nonPerturbedNormal=normal;
          #endif
          if(secao) normal=cimaV; else { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); float f=.03*(1.-smoothstep(0.,.35,pocaM))*(1.-molhaM*.45);
          #ifdef TEX_MUNDO
          f*=.63;
          #endif
           vec3 g=sign(det)*(relevoX*r1+relevoY*r2)*f; vec3 nr=abs(det)*normal-g; if(dot(nr,nr)>1e-22 && dot(nr,nr)<1e9) normal=normalize(nr);
          if(aguaM>0.){ vec3 np=normalize(vec3(ondaAgua.x,1.,ondaAgua.y)); if(uChuva>.01){ vec2 o=ondinhas(vMundo.xz,uTempo)*uChuva*.22; np=normalize(np+vec3(o.x,0.,o.y)); } normal=(viewMatrix*vec4(np,0.)).xyz; } else if(pocaM>.01){ vec3 np=vec3(0.,1.,0.); if(uChuva>.01){ vec2 o=ondinhas(vMundo.xz,uTempo)*uChuva*.22; np=normalize(vec3(o.x,1.,o.y)); } normal=normalize(mix(normal,(viewMatrix*vec4(np,0.)).xyz,pocaM*.95)); } } }`)
      .replace('#include <lights_fragment_begin>', `if(latM+vidM>.5){ material.specularColor=vec3(latM>.5?mix(.062,.03,smoothstep(.35,.85,latRug)):.1); material.specularColorBlended=material.specularColor; }\n${LUZ}`)
      .replace('#include <lights_fragment_maps>', `{ float ceu=mix(uDentroLuz*mix(.45,1.,smoothstep(0.,.2,mascara.b)),1.,(1.-pow(1.-mascara.b,2.1))*mix(.5,1.,smoothstep(0.,.25,mascara.b))); /* sem janela nenhuma (porão, fundo de túnel) fica escuro de verdade */ irradiance*=ceu; /* olho acostumado ao escuro: num raio de seis metros sempre dá para distinguir as formas, esteja a pessoa olhando para lá ou não */ { vec3 dj=vMundo-uJogador; float escuro=1.-(1.-uNoiteM)*mascara.b; irradiance+=vec3(.72,.8,.95)*mix(1.1,.92,uNoiteM)*escuro*mix(.62,1.,mascara.r)*exp(-dot(dj,dj)*.024); } vec3 cimaV=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; vec3 rr=reflect(-geometryViewDir,normal); float lisoA=smoothstep(.62,.3,material.roughness); vec3 volta=mix(uChaoCor,uCeu,smoothstep(-.25,.5,dot(rr,cimaV))); if(lisoA>.01) volta=mix(volta,emVolta((vec4(rr,0.)*viewMatrix).xyz,vMundo),lisoA); radiance+=volta*ceu*mix(1.,.45,uDentro)*(1.+latM*1.2+vidM*1.5); }\n#include <lights_fragment_maps>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { float aceso=(vEstado.w>.4 && vEstado.w<.6)?.0:1.; if(vEstado.w>.7 && vEstado.w<.8){ aceso=.55+.45*sin(uTempo*23.+vSeg.x)*sin(uTempo*7.7+vSeg.y*3.)+.2*sin(uTempo*61.); } float brilhoM=latM+cartaM>.5?0.:vAux.z;
 #ifdef TEX_MUNDO
 if((vTipo&48)!=0) brilhoM=0.;
 #endif
 totalEmissiveRadiance+=diffuseColor.rgb*brilhoM*aceso; if(vEstado.w>.19 && vEstado.w<.36) totalEmissiveRadiance+=vec3(1.,.56,.2)*(vEstado.w-.2)*(7.5+2.5*nuvem(vSeg*3.1)); }`)
      .replace('#include <opaque_fragment>', `${VISAO}\n#include <opaque_fragment>
      #ifndef OPAQUE
      if(vidM>.5){ float A=clamp(diffuseColor.a+dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.5)),0.,.97); gl_FragColor=vec4(outgoingLight/A,A); }
      #endif
      #ifdef OPAQUE
      { float espelho=aguaM>0.?aguaM*aguaE:max(pocaM*.92,smoothstep(.9,.99,vNorM.y)*max(molhaM*.22*(1.-vAux.x*.5),smoothstep(.34,.12,vAux.x)*.3*(1.-uMolhado*expostoM))*(1.-queima)*(1.-sujo)); gl_FragColor.a=1.-espelho; }
      #endif`);
    m.userData.shader = s;
  };
  guardados.set(chave, m); return m;
}
