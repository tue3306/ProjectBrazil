// O que o tempo fez com os planos grandes de fora: laje, asfalto, calçada e folha de zinco. Trecho do efeito único (material.js), para cada um ter história
// sem gastar malha. A malha manda o que o efeito não tem como saber (chao_piso.js e chao_telhado.js):
//   vAux.z = 1 na beira (pé de parede, meio-fio, borda da laje), 0 a um metro dela.
//   laje de cobertura: vMancha.w = 200 + acabamento (1 cimento cru, 2 tinta branca vencida, 3 vermelhão, 4 manta aluminizada), vMancha.z = sorte do prédio, vMancha.x = escorrido da caixa-d'água.
//   rua: vMancha.x = metros até o meio-fio (÷ 25,5), vMancha.z = largura da rua (÷ 25,5); zero onde não há pista reta.
//   zinco: vMancha.w = idade da folha (0 nova, 1 podre), uvO corre com a folha: x de um lado ao outro, y no sentido da água; emenda a cada metro e a cada dois.
import { SUP } from './superficies.js';
const n1 = (n) => `${SUP[n]}.`;
export const FORA_CAB = `
/** Capim, terra e brita com relevo de verdade: raiz escura, falha com terra, trilha pisada, pedrinha, barro rachado. Vale para o chão da célula e para o vizinho que invade a beira dela, por isso não há emenda. a = ruídos largos (27 m, 7 m, 2 m, 50 cm). */
vec3 naturezaF(vec3 c,float cam,vec4 gr,vec2 p,vec4 a,float px,float jac){
  vec3 terraN=mix(vec3(.088,.061,.04),vec3(.17,.122,.076),a.w*.55+a.z*.45); vec2 cel=floor(p/.23), h=sorte2(cel+3.); vec2 o=(cel+.25+.5*sorte2(cel*1.7+8.))*.23; float rp=mix(.012,.036,h.y*h.y), ap=.62+h.y*.9, dp=length((p-o)*vec2(1.,ap))*(.86+.3*a.w), dsb=length((p-o-vec2(.012,.02))*vec2(1.,ap)); float pedra=(1.-smoothstep(rp,rp+px,dp)), sbr=(1.-smoothstep(rp,rp+px+.012,dsb));
  float v=nuvem(p*.0173+.31), dt=abs(v-.5)/(length(vec2(dFdx(v),dFdy(v)))/max(px,1e-4)+1e-4); float trilha=(1.-smoothstep(.2,.52,dt+(a.w-.5)*.5+(a.z-.5)*.3));
  if(cam==${n1('grama')}){
    float lu=dot(c,vec3(.3,.6,.1)); c=mix(c,uVerde>0.?vec3(.66,1.08,.4)*lu*.86:vec3(1.09,.98,.76)*lu*.96,abs(uVerde)*.6*(.7+a.y*.6));
    c*=mix(.5,1.22,smoothstep(.12,.72,gr.a)); c=mix(c,c*vec3(1.08,.97,.8),smoothstep(.46,.66,a.x*.4+a.y*.6)*.7); c=mix(c,c*vec3(.62,.76,.66),smoothstep(.5,.3,a.y*.6+a.z*.4)*.75);
    float falha=smoothstep(.585,.625,a.y*.4+a.z*.4+a.w*.2-(gr.a-.5)*.13); vec3 t=terraN*mix(.78,1.1,gr.g*1.4); t=mix(t*(1.-.5*sbr*step(.72,h.x)),vec3(.15,.13,.11)*(.7+h.y*.6),pedra*step(.86,h.x)); c=mix(c,t,max(falha,trilha*smoothstep(.75,.35,gr.a+(a.w-.5)*.5))*.92);
  } else if(cam==${n1('terra')}){
    /* terra batida: marrom fosco, baixada escura, poeira clara por cima, torrão miúdo, passo de gente e marca de pneu. Relevo largo aqui vira escama de telha */
    vec2 pt=mat2(.8,.6,-.6,.8)*p; float g5=nuvem(pt*.83+.7), lu=dot(c,vec3(.3,.6,.1)); c*=mix(.84,1.12,a.y*.45+a.z*.35+a.w*.2); c=mix(c,c*vec3(.66,.65,.66),smoothstep(.5,.66,a.y*.55+a.x*.45)*.6);
    float po=smoothstep(.44,.68,a.z*.5+a.w*.2+(1.-a.y)*.3); c=mix(c,vec3(1.3,1.,.76)*lu*1.3+.01,po*.5); c*=1.-.5*jac*po; c=mix(c,vec3(.06,.049,.034),smoothstep(.57,.68,g5*.55+a.w*.45)*.45);
    c*=1.+clamp((nuvem(p*1.31)-nuvem(p*1.31+vec2(.017,.023)))*1.3,-.13,.13); c*=mix(.82,1.13,smoothstep(.25,.8,gr.a));
    c=mix(c,c*1.13+.005,trilha*.6); float corre=dot(p,vec2(-.34,.94)), faixa=dot(p,vec2(.94,.34))+2.6*sin(corre*.061)+.7*sin(corre*.173+1.3), pista=floor(faixa/29.); faixa=(fract(faixa/29.)-.5)*29.+(sorte2(vec2(pista+5.,3.)).x-.5)*17.; float firme=smoothstep(.36,.54,a.x)*(.5+.5*a.z), eixo=abs(abs(faixa)-.74), pneu=(1.-smoothstep(.09,.17,eixo+(a.w-.5)*.07))*firme;
    if(pneu>.01){ float gomo=smoothstep(.2,.6,abs(fract(corre*7.5+eixo*2.5)-.5)*2.); c*=1.-pneu*mix(.24,.12+.3*gomo,clamp(1.5-px*28.,0.,1.)); } /* pneu: dois sulcos a um metro e meio, em curva longa, com o gomo da borracha; some onde a terra é mais fofa */
    c*=1.+.1*(1.-smoothstep(.0,.05,abs(eixo-.2)))*firme; /* a terra que o pneu empurrou para o lado */
    float tem=step(.985-.34*smoothstep(.5,.68,a.z*.6+a.y*.4),h.x)*(1.-max(trilha,pneu)*.8), lasca=step(.62,fract(h.x*37.)); c*=1.-.32*sbr*tem; c=mix(c,mix(c*1.3+.004,vec3(.13,.113,.095),lasca)*(.8+a.w*.4),pedra*tem*.85);
    c*=1.-.3*uMolhado*vAux.w; /* molhada escurece de verdade */
  } else if(cam==${n1('brita')}){
    c*=mix(.8,1.16,a.y*.5+a.z*.5); float fundo=smoothstep(.52,.64,a.y*.5+a.z*.35+a.w*.15-(gr.a-.5)*.4); c=mix(c,terraN*.9,max(fundo*.8,trilha*.55*smoothstep(.6,.3,gr.a))); c=mix(c,c*vec3(.66,.66,.7),smoothstep(.56,.4,a.x*.5+a.y*.5)*.35);
  }
  return c;
}
float faixaF(float d,float w,float px){ return 1.-smoothstep(w-px*.5,w+px*.8,abs(d)); }
/** Trinca de meia largura w (m), lida da distância guardada na textura; L é o lado do desenho em metros. */
float trincaF(float d,float L,float n,float w,float px){ return 1.-smoothstep(w,w+px*1.1,d*L/(n*12.)); }
/** Quanto o ponto está dentro de um retângulo sorteado na sua quadra de lado L: x = distância para dentro (negativa fora), yzw = sorte dele. */
vec4 remendoF(vec2 p,float L,float quantos,float s){ vec2 c=floor(p/L); vec2 h=sorte2(c+s), k=sorte2(c*1.7+s*3.1+9.); if(h.x>quantos) return vec4(-9.,h,k.x); vec2 t=mix(vec2(.45),vec2(1.5,1.1),k); if(h.y>.5) t=t.yx; vec2 o=(c+.5)*L+(k.yx-.5)*max(vec2(0.),vec2(L)-t*2.-.3); vec2 d=t-abs(p-o); return vec4(min(d.x,d.y),h.x/quantos,k); }
`;
export const FORA = `
    if(vAux.w>.5 && aO.y>.6 && !secao){
      vec2 p=vMundo.xz; float px=max(length(dFdx(p)),length(dFdy(p))); float E=clamp(vAux.z,0.,1.); vec3 cf=diffuseColor.rgb; vec2 gpx=dFdx(p), gpy=dFdy(p);
      if((vTipo&16)!=0 && camada==${n1('laje')}){
        float cod=vMancha.y<.004?floor(vMancha.w*255.+.5)-200.:0.; bool teto=cod>.5; float s=teto?vMancha.z:0.; vec2 q=p+s*61.;
        float a1=nuvem(q*.043+.13), a2=nuvem(q*.137+.71), a3=nuvem(q*.47+.2), a4=nuvem(q*1.7+.4), a5=nuvem(q*5.3); float g3=a3*.55+a4*.3+a5*.15;
        vec2 qg=mat2(.86,.5,-.5,.86)*q; vec4 gt=textureGrad(uTex,vec3(qg/8.3,${n1('gasto')}),gpx/8.3,gpy/8.3); float casca=gt.a;
        /* junta de concretagem: régua a cada quatro metros, com a argamassa que subiu */
        vec2 passo=vec2(4.1,3.3), jj=abs(fract(q/passo)-.5)*passo; float dj=passo.x*.5-jj.x, dz2=passo.y*.5-jj.y; float dJ=min(dj,dz2)+(a4-.5)*.03; vec2 quadra=floor(q/passo);
        cf*=mix(.86,1.12,sorte2(quadra+3.).x); cf=mix(cf,cf*1.16,faixaF(dJ,.07+.05*a3,px)*.5); cf*=1.-.62*faixaF(dJ,.009,px);
        if(teto){
          float fl=a2*.34+a3*.26+casca*.3+a4*.1+E*.05-.03; float falha=smoothstep(.47,.49,fl);
          if(cod<1.5) cf*=mix(vec3(1.),vec3(.82,.83,.86),smoothstep(.4,.7,a1));
          else if(cod<2.5){ float inteira=1.-falha; vec3 cal=mix(vec3(.33,.32,.285),vec3(.42,.41,.375),a4); cf=mix(cf*.9,cal,inteira*.86); cf*=1.-.4*faixaF(fl-.476,.006,.004); }
          else if(cod<3.5){ float inteira=1.-falha; vec3 verm=mix(vec3(.17,.062,.042),vec3(.235,.105,.07),a4*.6+a1*.4); cf=mix(cf*.92,verm,inteira*.8); }
          else { float tira=q.x+(a3-.5)*.05, u=fract(tira); vec2 ht=sorte2(vec2(floor(tira),floor((q.y+sorte2(vec2(floor(tira),7.)).x*9.)/7.))); float prata=smoothstep(.35,.62,a3*.5+a4*.5+ht.x*.18); vec3 man=mix(vec3(.034,.033,.034),mix(vec3(.2,.205,.21),vec3(.29,.29,.285),ht.y),prata); man*=1.-.55*faixaF(u-.02,.022,px); man=mix(man,vec3(.022),faixaF(u-.09,.05+.05*a4,px)*.7*step(.35,ht.x)); cf=mix(man,cf,smoothstep(.62,.66,a2*.6+a3*.4)); movRug=-.18*prata; }
          vec4 rm=remendoF(q+17.,5.3,.42,s*7.); if(rm.x>-.02){ float dentro=smoothstep(0.,px+.01,rm.x); vec3 novo=rm.y>.55?vec3(.235,.228,.21)*(.85+a5*.3):vec3(.045,.043,.042)*(.8+a4*.5); novo*=1.+.12*sin(length(q-floor(q/5.3)*5.3)*(26.+a4*9.)); cf=mix(cf,novo,dentro*.88); cf*=1.-.45*faixaF(rm.x-.01,.016,px); }
        }
        /* poça que secou: fundo de lodo claro, um anel por chuva */
        float po=a1*.5+a2*.5+(a4-.5)*.035-E*.03; float dentroP=smoothstep(.53,.56,po); float fp=teto?1.:.42; /* no quintal pisado o anel quase some */ cf=mix(cf,cf*vec3(.74,.71,.6)+vec3(.006,.006,.002),dentroP*.75*fp); float anel=faixaF(po-.532,.0035,.004)+.7*faixaF(po-.556,.0025,.004)+.55*faixaF(po-.585,.0022,.004); cf*=1.-.4*fp*min(anel,1.); cf=mix(cf,cf*1.22+.012,faixaF(po-.524,.004,.006)*.6*fp*fp);
        /* limo e fuligem: grossos na beira, onde a água para, e em pinta no meio */
        float li=smoothstep(.62,1.02,E*.62+g3*.62+a2*.12), halo=smoothstep(.3,.95,E*.6+a3*.5); cf*=mix(vec3(1.),vec3(.7,.71,.6),halo*.75); cf=mix(cf,mix(vec3(.03,.036,.022),vec3(.062,.074,.036),a5),li*.9); float pinta=smoothstep(.57,.72,a4*.5+a5*.32+a2*.2)*smoothstep(.42,.6,a2); cf=mix(cf,cf*.42,pinta*.7);
        cf*=1.-.7*trincaF(gt.r,8.3,4.,.006,px)*smoothstep(.36,.52,a3);
        if(teto&&vMancha.x>.01){ float fe=smoothstep(.45,.95,vMancha.x*.95+(g3-.5)*.9); cf=mix(cf,mix(vec3(.105,.045,.018),vec3(.2,.085,.03),a5),fe*.62); }
        diffuseColor.rgb=cf;
      } else if((vTipo&16)!=0 && camada==${n1('asfalto')}){
        float a1=nuvem(p*.037+.17), a2=nuvem(p*.121+.53), a3=nuvem(p*.43+.9), a4=nuvem(p*1.9+.3), a5=nuvem(p*6.1); float tinta=step(.27,max(corBase.r,corBase.g)); /* faixa pintada vem clara do vértice */
        if(tinta>.5){ float gasta=smoothstep(.4,.56,a3*.3+a4*.4+a5*.3+(a2-.5)*.45); vec3 piche=vec3(.062,.062,.064)*(.8+a4*.4); cf=mix(cf*mix(.62,.9,a4),piche,clamp(gasta*.95,0.,1.)); }
        else {
          cf*=mix(vec3(.8,.82,.86),vec3(1.2,1.16,1.08),smoothstep(.36,.64,a1*.6+a2*.4)); cf*=.88+a4*.24;
          float R=vMancha.y<.004?vMancha.z*25.5:0., L=vMancha.x*25.5; if(R>2.4&&R<24.){ float vias=R<4.6?1.:floor(R/3.1+.35); float fx=R/vias, m=(fract(L/fx)-.5)*fx; float roda=exp(-pow((abs(m)-.74)/.24,2.)), oleo=exp(-pow(m/.3,2.)); float so=smoothstep(.3,.65,nuvem(vec2(L*.31,(p.x+p.y)*.021)+.2)); cf*=1.-roda*(.17+.17*so); cf*=1.-oleo*(.1+.4*smoothstep(.55,.72,a3*.4+a4*.6))*.8; movRug=-.12*roda; }
          /* remendo da companhia: retângulo de capa mais nova, com a beira de piche */
          vec4 rm=remendoF(p,8.7,.4,3.); if(rm.x>-.05){ float d=rm.x+(a5-.5)*.03; float dentro=smoothstep(0.,px+.01,d); vec3 novo=mix(vec3(.036,.036,.039),vec3(.088,.085,.078),step(.62,rm.y))*(.82+a4*.4); cf=mix(cf,novo,dentro*.86); cf=mix(cf,vec3(.017,.017,.019),faixaF(d,.035,px)*.8); }
          /* trincas compridas, umas abertas, outras vedadas com piche */
          vec2 pg=mat2(.8,.6,-.6,.8)*p; vec4 g1t=textureGrad(uTex,vec3(pg/9.7,${n1('gasto')}),gpx/9.7,gpy/9.7), g2t=textureGrad(uTex,vec3(pg.yx/4.3+.37,${n1('gasto')}),gpx/4.3,gpy/4.3);
          float ve=trincaF(g1t.r,9.7,4.,.022+.012*a4,px)*smoothstep(.52,.56,a2), ab=trincaF(g1t.r,9.7,4.,.007,px)*smoothstep(.5,.44,a2); cf=mix(cf,vec3(.018,.018,.02),ve*.8); cf*=1.-.68*ab; float cr=smoothstep(.53,.6,a1*.4+a3*.6); float jac=trincaF(g2t.g,4.3,11.,.005,px); cf*=1.-.62*cr*jac; cf*=1.-.12*cr;
          float mo=smoothstep(.6,.74,a2*.45+a3*.55); cf=mix(cf,cf*vec3(.6,.58,.55),mo*.5);
        }
        /* sarjeta: terra e folha moída que a enxurrada largou, com a linha úmida no pé da guia */
        float te=smoothstep(.55,1.05,E*.78+a3*.3+a4*.2-.06), fundo2=smoothstep(.8,1.,E); vec3 barro=mix(vec3(.082,.056,.035),vec3(.15,.108,.068),a4)*(.8+a5*.4); float viz=floor(vMancha.x*255.+.5); if(vMancha.y>.004 && (viz==${n1('terra')}||viz==${n1('grama')}||viz==${n1('areia')}||viz==${n1('brita')})){ float fim=1.-smoothstep(.0,.3,vMancha.y); te*=fim; fundo2*=fim; } /* junto da terra quem manda é o encontro dos dois chãos */
        cf=mix(cf,barro,te*.82*(tinta>.5?.6:1.)); cf*=1.-.4*fundo2*(.5+a3*.5); movRug+=te*.1;
        diffuseColor.rgb=cf;
      } else if((vTipo&16)!=0 && (camada==${n1('calcada')}||camada==${n1('pedra_portuguesa')}||camada==${n1('paralelepipedo')})){
        float a2=nuvem(p*.121+.53), a3=nuvem(p*.43+.9), a4=nuvem(p*1.9+.3), a5=nuvem(p*6.1); vec2 c=floor(p), f=p-c-.5, h=sorte2(c+11.), k=sorte2(c*1.3+5.); float grande=nuvem(p*.031+.4);
        if(camada==${n1('calcada')}){
          float quebra=smoothstep(.52,.62,grande*.6+a2*.4); cf*=mix(.84,1.1,h.y); float bx=.5-max(abs(f.x),abs(f.y));
          if(h.x<.05+.3*quebra){ /* laje partida: três fendas saindo de um ponto e a lasca que afundou */ vec2 o=(k-.5)*.4; vec2 d=f-o; float g=k.x*6.28, m=9.; for(int n=0;n<3;n++){ float an=g+float(n)*2.1+(a3-.5)*.7; vec2 e=vec2(cos(an),sin(an)); float lado=dot(d,e); if(lado>0.) m=min(m,abs(dot(d,vec2(-e.y,e.x))+(a5-.5)*.05)); } float setor=step(0.,dot(d,vec2(cos(g+1.),sin(g+1.)))); cf*=mix(1.,.76,setor); cf*=1.-.8*faixaF(m,.011,px); if(k.y<.34){ float falta=smoothstep(.02,.05,setor*(length(d)-.12)-(1.-setor)); cf=mix(cf,mix(vec3(.075,.052,.033),vec3(.12,.09,.06),a4),falta*.9); } }
          else if(h.x>.955){ cf=mix(cf,vec3(.2,.195,.18)*(.86+a5*.3),smoothstep(0.,px,bx+.02+(a4-.5)*.05)*.9); cf*=1.-.12*faixaF(sin(length(f*9.))*.1,.02,.05); }
          cf*=1.-.16*faixaF(bx,.03+.03*a4,.03);
        } else { float falta=smoothstep(.66,.69,a2*.5+a3*.5); cf=mix(cf,mix(vec3(.085,.06,.04),vec3(.13,.1,.066),a4),falta*.9); cf*=mix(.86,1.08,a2); }
        cf*=mix(vec3(1.),vec3(.7,.66,.56),smoothstep(.46,.66,a2*.6+a3*.4)*.7); /* passo de gente, pneu e chuva: encardido largo */
        float te=smoothstep(.6,1.05,E*.7+a3*.35+a4*.2); cf=mix(cf,mix(vec3(.06,.058,.036),vec3(.11,.088,.056),a4),te*.72); float chicle=smoothstep(.735,.75,nuvem(p*2.9+.77)); cf*=1.-.4*chicle*step(camada,${n1('calcada')}+.5);
        diffuseColor.rgb=cf;
      } else if((vTipo&16)!=0 && vMancha.y<.004 && (camada==${n1('grama')}||camada==${n1('terra')}||camada==${n1('brita')})){
        diffuseColor.rgb=naturezaF(cf,camada,grao,p,vec4(nuvem(p*.037+.17),nuvem(p*.143+.53),nuvem(p*.47+.9),nuvem(p*1.9+.3)),px,trincaF(textureGrad(uTex,vec3(p/3.7,${n1('gasto')}),gpx/3.7,gpy/3.7).g,3.7,11.,.006,px));
      } else if(camada==${n1('zinco')}){
        /* folha ondulada: a onda acende de um lado e apaga do outro, a emenda sombreia, o parafuso chora ferrugem no caminho da água */
        vec2 q=uvO/ESCALA; float desce=sign(((vTipo&4)!=0?nO.x:nO.z)*((vTipo&8)!=0?-1.:1.)+1e-5); float idade=vMancha.w; vec2 fo=vec2(floor(q.x),floor(q.y*.5)), h=sorte2(fo+7.); float u=fract(q.x), v=fract(q.y*.5)*2.; float baixo=desce>0.?2.-v:v; /* metros até a ponta de baixo da folha */
        float a2=nuvem(q*vec2(.13,.09)+.3), a3=nuvem(q*vec2(1.1,.07)+.6), a4=nuvem(q*vec2(3.7,.31)), a5=nuvem(q*vec2(5.,4.)); float onda=sin(q.x*50.265), some=1.-smoothstep(.02,.055,px);
        relevoX=cos(q.x*50.265)*.34*some; cf*=1.+onda*.2*some; cf*=mix(.9,1.08,h.x);
        cf*=1.-.5*faixaF(baixo-1.985,.03,px); cf*=1.-.3*faixaF(u-.02,.016,px); cf=mix(cf,cf*1.35+.01,faixaF(baixo-.02,.012,px)*.5);
        float pe=exp(-baixo*2.2), beiraF=exp(-min(u,1.-u)*14.); float fer=a2*.36+a3*.3+a4*.2+a5*.14+pe*.12+beiraF*.05+(h.y-.5)*.1; float l=.74-idade*.36; float f1=smoothstep(l-.1,l,fer), f2=smoothstep(l,l+.09,fer);
        vec3 fe=mix(vec3(.2,.088,.036),vec3(.098,.04,.02),a4); fe=mix(fe,vec3(.045,.02,.013),smoothstep(l+.1,l+.2,fer)); cf=mix(cf,cf*vec3(.86,.7,.56),f1*.8); cf=mix(cf,fe*(1.+onda*.22*some),f2*.93); movRug+=f2*.25;
        vec2 pr=vec2((fract(q.x*4.)-.5)*.25,0.); float ter=mod(baixo-.14,.93); ter=min(ter,.93-ter); float idp=floor(q.x*4.); float chora=mod(.93+.14-mod(baixo,.93),.93); float tem=step(baixo,1.9); float ps=1.-smoothstep(.011,.011+px,length(vec2(pr.x,ter))); float ch=exp(-pow(pr.x/.018,2.))*exp(-chora*3.4)*step(.45,sorte2(vec2(idp,fo.y)).x); cf=mix(cf,cf*vec3(.62,.4,.26),ch*(.35+.55*idade)*tem); cf=mix(cf,vec3(.05,.035,.028),ps*.85*tem);
        float lodoZ=smoothstep(.55,.75,a2*.6+a3*.4); cf*=mix(vec3(1.),vec3(.72,.7,.6),lodoZ*.55); diffuseColor.rgb=cf;
      }
    }
`;
/** Encontro de dois chãos (capim com brita, terra com calçada, capa velha com asfalto). Em vez de esfumar, o mais alto come o mais baixo pela textura dos dois: beira esfiapada, tufo solto do lado de fora, sombra do capim, terra que escapou e quina quebrada no cimento. */
export const MISTURA = `
        float outra=floor(vMancha.x*255.+.5); vec4 g=textureGrad(uTex,vec3(uvO,outra),gx,gy); int de=int(vMancha.w*255.+.5); vec2 q=vMundo.xz; float f1=nuvem(q*1.3+.2), f2=nuvem(q*4.7+.6);
        float n=clamp(((nuvem(q*.19)*.55+nuvem(q.yx*.71+.5)*.45)-.5)*2.1+.5,0.,1.)+(f1-.5)*.36+(f2-.5)*.3; if(vMancha.z>.5) n=1.-n; n+=(g.a-grao.a)*.2; vec4 rN=vec4(nuvem(q*.037+.17),nuvem(q*.143+.53),nuvem(q*.47+.9),nuvem(q*1.9+.3)); float pxN=max(length(dFdx(q)),length(dFdy(q))), jN=trincaF(textureGrad(uTex,vec3(q/3.7,${n1('gasto')}),dFdx(q)/3.7,dFdy(q)/3.7).g,3.7,11.,.006,pxN); float y=vMancha.y, s=n-1.+y-smoothstep(.16,0.,y)*.5+smoothstep(.84,1.,y)*.5;
        bool gA=camada==${n1('grama')}, gB=outra==${n1('grama')}; float w=smoothstep(-.03,.03,s); float j2=clamp((g.b-.62)/.36,0.,1.); vec3 cb=de>0?uPisoCor[min(de,47)]:corBase; vec3 c1=diffuseColor.rgb, c2=mix(cb*vec3(g.rg,min(g.b,.6))*2.,vec3(.4,.35,.28)*g.r*2.,j2)*(.74+(g1*.6+g2*.4)*.52);
        c1=naturezaF(c1,camada,grao,q,rN,pxN,jN); c2=naturezaF(c2,outra,g,q,rN,pxN,jN);
        if(outra==${n1('asfalto')}){ /* o asfalto que invade leva o mesmo barro de beira que tem do lado de lá: sem isto a divisa vira uma linha reta */ float m3=nuvem(q*.43+.9); c2*=mix(vec3(.8,.82,.86),vec3(1.2,1.16,1.08),smoothstep(.36,.64,rN.x*.6+nuvem(q*.121+.53)*.4)); c2=mix(c2,mix(vec3(.082,.056,.035),vec3(.15,.108,.068),rN.w)*(.8+f2*.4),smoothstep(.55,1.05,.72+m3*.3+rN.w*.2)*.82)*(1.-.4*(.5+m3*.5)); }
        if(de>0){ /* piso de obra comido na beira: quina clara, fenda escura e a terra que se espalhou por cima dele */ float t=smoothstep(.42,.0,-s)*smoothstep(.3,.62,f1*.55+f2*.45); c1=mix(c1,mix(vec3(.075,.056,.038),vec3(.135,.103,.068),g2),t*.7); c1*=1.+.3*smoothstep(.045,.02,abs(s+.055)); c1*=1.-.6*smoothstep(.05,.0,abs(s+.012)); }
        if(gA!=gB){ float f=gB?-s:s; vec3 cg=gB?c2:c1, co=gB?c1:c2; float perto=smoothstep(.34,.03,f); vec3 terraB=mix(vec3(.07,.05,.033),vec3(.125,.092,.06),f2); co=mix(co,terraB,perto*smoothstep(.36,.6,f1*.7+f2*.3)*.62); co=mix(co,cg*mix(.6,1.,f2),smoothstep(.57,.63,f2*.7+f1*.3+perto*.1-.06)*smoothstep(.46,.1,f)); co*=1.-.42*smoothstep(.1,.0,f); cg=mix(cg,cg*vec3(1.16,1.0,.74),smoothstep(-.3,.0,f)*.55); if(gB){ c2=cg; c1=co; } else { c1=cg; c2=co; } }
        diffuseColor.rgb=mix(c1,c2,w); relevoX*=1.-w; relevoY*=1.-w; if(de>0) relevoX+=w*.12*(.5-g.a);
`;
/** Pintura vencida na parede de fora: demão velha de outra cor aparecendo onde a de cima soltou, reboco no fundo da ferida, retoque de tinta que não casou, rolo e sol. Roda antes do tijolo, do mofo e da fuligem. */
export const PAREDE = `
      if(vAux.w>.5 && aO.y<.5 && camada==${n1('reboco')} && !secao){
        vec2 dirP=vec2(nO.z,-nO.x), pw=vec2(dot(vMundo.xz,dirP),vMundo.y); float plP=floor(dot(vMundo.xz,nO.xz)*4.+.5); pw.x+=fract(plP*.317)*23.; vec2 gax=vec2(dot(gx3.xz,dirP),gx3.y), gay=vec2(dot(gy3.xz,dirP),gy3.y); float pxW=max(length(gax),length(gay));
        float hP=(vAux.z*255.-10.)/78.; hP=vAux.z>.03?hP:1.6; float w1=nuvem(pw*vec2(.11,.17)+.3), w2=nuvem(pw*.43+.6), w3=nuvem(pw*1.7+.2), lumP=dot(corBase,vec3(.3,.6,.1)); vec3 cw=diffuseColor.rgb;
        cw*=mix(vec3(1.09,1.03,.93),vec3(.88,.94,1.02),smoothstep(.35,.65,w1)); cw=mix(cw,vec3(lumP)*1.12*mix(vec3(1.),cw/max(lumP,.02),.55),smoothstep(.45,.75,w1*.5+w2*.5)*.5); /* sol comeu a cor em mancha larga */
        cw*=1.+(nuvem(vec2(pw.x*1.9,pw.y*.06))-.5)*.16; /* passada do rolo */
        vec4 rt=remendoF(pw+vec2(3.,.4),3.9,.34,5.); if(rt.x>-.05){ float d=rt.x+(w3-.5)*.09; float dentro=smoothstep(0.,pxW+.012,d); cw=mix(cw,(rt.y>.55?cw*vec3(1.13,1.1,1.06):mix(corBase,vec3(lumP),.35)*vec3(.8,.82,.84))*(.94+w3*.12),dentro*.8); } /* alguém cobriu um risco com o resto da lata */
        vec4 k1=textureGrad(uTex,vec3(pw/2.7,${n1('gasto')}),gax/2.7,gay/2.7), k2=textureGrad(uTex,vec3(pw.yx/.9+.4,${n1('gasto')}),gax.yx/.9,gay.yx/.9);
        float sorteP=sorte2(vec2(plP,3.)).x, fer=k1.a*.52+k2.a*.18+w2*.3+smoothstep(1.1,.0,hP)*.1+smoothstep(2.5,3.,hP)*.05; float l1=mix(.69,.575,sorteP), solta=smoothstep(l1,l1+.012,fer), funda=smoothstep(l1+.055,l1+.07,fer);
        float sV=fract(sorteP*7.3); vec3 velha=sV<.4?vec3(.46,.43,.355):sV<.6?vec3(.235,.285,.225):sV<.8?vec3(.24,.285,.3):vec3(.35,.245,.2); /* demão de antes: cal, verde de hospital, azul desbotado ou rosa velho, sempre mortos */ velha*=mix(.75,1.05,clamp(lumP*1.6,0.,1.))*(.82+w3*.3); vec3 massa=mix(vec3(.24,.215,.18),vec3(.35,.32,.27),w3)*(.8+k2.a*.4);
        cw=mix(cw,velha,solta); cw=mix(cw,massa,funda); cw*=1.-.5*faixaF(fer-l1+.004,.006,.006); cw*=1.+.22*faixaF(fer-l1-.008,.005,.005); cw*=1.-.35*faixaF(fer-l1-.056,.006,.006);
        cw*=1.-.5*trincaF(k1.r,2.7,4.,.0035,pxW)*smoothstep(.5,.6,w1*.6+w2*.4);
        diffuseColor.rgb=cw; movRug+=.1*solta; }
`;
