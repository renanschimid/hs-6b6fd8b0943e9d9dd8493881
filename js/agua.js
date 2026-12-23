// Haole Simulator 3D · shader de água (escrito do zero pro jogo)
// Desenha a face da onda, a cortina do lip e o mar com: cor da água por profundidade (vem dos vértices),
// reflexo do céu que aumenta no ângulo raso (Fresnel), brilho do sol, marola fina procedural,
// espuma com textura de ruído (peso da espuma vem do atributo aFoam) e os pontinhos brancos embaixo do lip.
const AGUA_GLSL_RUIDO=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float rv(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*rv(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return v;}`;
// Opção nova (variante 'onda' = 'nova'): o.nova liga três trechos a mais no shader da face. Sem ela o texto do shader é exatamente o de sempre.
//   aSomb (por vértice): quanto aquele ponto está embaixo do lip, dentro do tubo. Lá não tem céu: a cor escurece e o reflexo do céu some.
//   riscos da parede com tamanho fixo em METROS (na onda grande aparecem mais riscos, menores; antes esticavam junto com a onda). Em 6 pés fica igual ao clássico.
const NOVA_DECL=`varying float vS;
      #define uEscX 1.26`,NOVA_SOMB=`base*=1.-0.87*vS;fr*=1.-0.95*vS;`,NOVA_ESP=`esp*=1.-vS;`;   // NOVA_ESP: as pintas brancas da parede não aparecem lá dentro do tubo
function materialAgua(o){o=o||{};
  return new THREE.ShaderMaterial({
    side:o.lados||THREE.DoubleSide,transparent:!!o.transparente,depthWrite:!o.transparente,
    vertexColors:!o.cor,
    uniforms:{uT:{value:0},uSol:{value:new THREE.Vector3(-0.35,0.75,0.55).normalize()},uSolCor:{value:new THREE.Color(1,0.96,0.88)},
      uCeuA:{value:new THREE.Color('#7fa6c6').convertSRGBToLinear()},uCeuH:{value:new THREE.Color('#b3cde1').convertSRGBToLinear()},
      uCor:{value:o.cor?new THREE.Color(o.cor).convertSRGBToLinear():new THREE.Color(1,1,1)},uNeb:{value:new THREE.Color('#b9c8d2').convertSRGBToLinear()},
      uNebP:{value:new THREE.Vector2(50,300)},uOpac:{value:o.opac||1},uPintas:{value:o.pintas?1:0},uMarola:{value:o.marola||0.35},uEsc:{value:o.esc||1},uMarB:{value:o.marolaB||o.marola||0.35},uEscB:{value:o.escB||o.esc||1},uCort:{value:o.cortina?1:0},uEspec:{value:o.espec===undefined?0.45:o.espec},uOff:{value:new THREE.Vector2()},
      uMarF:{value:o.mar?1:0},uRea:{value:new THREE.Vector4(0,0,0,1)},uEscX:{value:1},uRisco:{value:o.risco===undefined?0.22:o.risco},uRiscoM:{value:o.riscoM===undefined?0.3:o.riscoM}},
    vertexShader:`
      attribute float aFoam,aMar,aAlt;varying float vF,vM,vAlt;varying vec3 vC,vN,vW;varying vec2 vU;${o.nova?'attribute float aSomb;varying float vS;':''}
      void main(){vF=aFoam;vM=aMar;vAlt=aAlt;${o.nova?'vS=aSomb;':''}
        #ifdef USE_COLOR
          vC=color;
        #else
          vC=vec3(1.);
        #endif
        vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`
      uniform vec4 uRea;uniform float uT,uOpac,uPintas,uMarola,uEsc,uMarB,uEscB,uCort,uEspec,uMarF,uRisco,uRiscoM,uEscX;uniform vec2 uOff;varying float vM,vAlt;uniform vec3 uSol,uSolCor,uCeuA,uCeuH,uCor,uNeb;uniform vec2 uNebP;
      varying float vF;varying vec3 vC,vN,vW;varying vec2 vU;${o.nova?NOVA_DECL:''}
      ${AGUA_GLSL_RUIDO}
      vec3 ceu(vec3 r){float k=clamp(r.y*1.6,0.,1.);return mix(uCeuH,uCeuA,k);}
      void main(){
        vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
        // rolo do lip (linhas 0 a 7 da folha da cortina, KR=7 no montaOnda): a normal sai da conta do cilindro, lisa, sem os gomos da malha
        if(uCort>0.5&&vU.y<1.03){float anR=2.-3.15*(vU.y*7.-1.)/6.;N=normalize(mix(vec3(0.,sin(anR),cos(anR)),N,smoothstep(0.9,1.03,vU.y)));}
        // marola: inclina a normal com ruído alongado (cristinhas paralelas à onda), mais fina longe
        // soma de ondinhas (derivada exata): cristas quase paralelas à onda, algumas cruzadas
        // wx: posição ao longo da onda presa na água (não na câmera); q: do raso pra cima da face, andando com a onda
        float wx=vW.x+uOff.x,q=vW.z-vW.y*0.7+uOff.y,sM=max(vM,uMarF);
        vec2 p=vec2(wx,q)*mix(uEsc,uEscB,vM);vec2 g=vec2(0.);
        // rodada 3: no mar (sM) as cristinhas deixam de ser retas e paralelas (liam como persiana): a linha delas serpenteia ao longo da onda
        p.y+=sM*(1.1*sin(wx*0.19+q*0.05)+0.7*sin(wx*0.071-1.3)+0.35*sin(wx*0.53+q*0.11));
        g+=vec2(0.15,1.)*0.9*cos(dot(p,vec2(0.15,1.))*3.1+uT*1.7);
        g+=vec2(-0.25,1.)*0.6*cos(dot(p,vec2(-0.25,1.))*5.3+uT*2.3);
        g+=vec2(0.6,0.8)*0.35*cos(dot(p,vec2(0.6,0.8))*8.7-uT*2.9);
        g+=vec2(-0.7,0.7)*0.25*cos(dot(p,vec2(-0.7,0.7))*12.1+uT*3.4);
        g+=vec2(0.05,1.)*0.2*cos(dot(p,vec2(0.05,1.))*17.+uT*4.1);
        float dd=length(cameraPosition-vW);g*=mix(1.,0.5,sM)/(1.+dd*mix(0.03,0.075,sM));   // e o mar é mais liso que a parede, e alisa mais depressa com a distância (lá longe as cristinhas viravam riscos finos)
        vec3 pert=vec3(-g.x,0.,-g.y)*0.12,V=normalize(cameraPosition-vW);
        // pé da onda: a parede vai virando mar aos poucos (vM). O reflexo do céu e a luz são misturados entre
        // "parede em pé" e "mar deitado", pra não ficar uma linha dura onde a onda encontra a água da frente
        vec3 Nw=normalize(N+mix(uMarola,uMarB,vM)*pert),Ns=normalize(vec3(0.,1.,0.)+uMarB*pert);
        N=normalize(mix(Nw,Ns,vM));
        float fr=mix(0.02+0.98*pow(1.-max(dot(Nw,V),0.),5.),0.02+0.98*pow(1.-max(dot(Ns,V),0.),5.),vM);
        vec3 base=uCor*vC;float longe=1./(1.+dd*0.012);${o.nova?NOVA_SOMB:''}
        // riscos de marola na parede: faixas finas claras e escuras ao longo da onda, que acompanham a curva da face e sobem devagar
        if(sM<0.99&&uCort<0.5){float rk=fbm(vec2(wx*uEscX*0.95+vU.y*2.,${o.nova?'vW.y*12.6':'vU.y*46.'}-uT*0.45));
          base*=1.+uRisco*(smoothstep(0.39,0.61,rk)-0.5)*(1.-sM);}
        // mar entre as ondas (rodada 3): água lisa com FAIXAS LARGAS, de borda mole e torta, onde o céu reflete mais ou menos (antes eram riscos finos e retos, de persiana)
        if(sM>0.01&&uCort<0.5){float bd=smoothstep(0.3,0.7,fbm(vec2(wx*0.06+1.6*sin(q*0.09),q*0.36+0.9*sin(wx*0.045))));
          base*=1.+uRiscoM*0.75*(bd-0.5)*sM;fr*=mix(1.,0.55+0.95*bd,sM);}
        float dif=0.55+0.45*mix(max(dot(Nw,uSol),0.),max(dot(Ns,uSol),0.),vM);
        // luz atravessando a água fina perto do lip (fica turquesa quando o sol está atrás)
        float sss=pow(max(dot(V,-uSol),0.),3.)*0.35+0.08*smoothstep(0.87,1.,vU.y);
        vec3 c=base*dif+base*vec3(0.25,0.75,0.7)*sss;
        c=mix(c,ceu(reflect(-V,N)),clamp(fr,0.,mix(0.7,0.22,uCort)));
        c+=uSolCor*pow(max(dot(reflect(-uSol,N),V),0.),600.)*mix(uEspec,0.45,vM);
        // espuma com textura (peso vF) + pintas embaixo do lip. Cada conta de ruído só roda onde aparece (mar liso e parede sem espuma saem baratos)
        float f=vF,esp=0.;
        if(uCort<0.5){
          if(f>0.09){float ns=fbm(vec2(wx*2.6,vW.z*2.6+vW.y*3.4)+vec2(0.,-uT*0.4));
            float mz=0.2*smoothstep(0.85,1.,vM);   // na água da frente a espuma tem borda macia (na parede fica como era)
            esp=max(smoothstep(0.63-0.55*f-mz,0.67-0.5*f+mz,ns)*smoothstep(0.1,0.32,f)*(0.88+0.12*ns),smoothstep(0.85,1.,f));}
          if(uPintas>0.01&&vU.y>0.5){
            // arm (vem no uv.x da face): quanto o lip está armando ali. 0 = crista calma, azul e limpa. 1 = quebrando.
            float arm=clamp(vU.x,0.,1.),wr=wx*uEscX;
            // pintas de espuma embaixo do lip: manchinhas irregulares, mais densas perto do topo (quase somem na crista calma)
            if(vU.y>0.7){float fp=fbm(vec2(wx*3.2,vW.y*6.5+vW.z*4.)+vec2(0.,-uT*0.25));
              esp=clamp(esp+0.9*uPintas*(0.15+0.85*arm)*smoothstep(0.7,0.97,vU.y)*smoothstep(0.66,0.7,fp)*smoothstep(0.35,0.6,fbm(vec2(wx*0.6,vW.y*1.2))),0.,1.);}
            if(arm>0.01&&vU.y>0.68){
              // renda de espuma perto da crista: tracinhos brancos deitados ao longo da onda. Só existe onde o lip está armando
              float rn=0.6*rv(vec2(wr*1.3+vU.y*3.,vU.y*42.-uT*0.63))+0.4*rv(vec2(wr*3.1-vU.y*5.,vU.y*85.-uT*1.27));
              float dens=smoothstep(0.8,0.99,vU.y)-0.55*rv(vec2(wr*0.3,vU.y*4.+uT*0.05));
              esp=max(esp,smoothstep(0.77-0.2*dens,0.83-0.2*dens,rn)*smoothstep(0.84,0.95,vU.y)*0.42*smoothstep(0.1,0.6,arm));
              // lip embranquecendo: primeiro uma linha branca fina na aresta, depois uma faixa de espuma que engrossa e desce um pouco pela parede
              float lg=mix(0.014,0.115,pow(arm,1.4));
              float bn=0.6*rv(vec2(wr*1.1,uT*0.4))+0.4*rv(vec2(wr*3.7,4.+uT*0.7));
              float y0=1.-lg*(0.65+0.6*bn);                                                          // borda de baixo irregular: a espuma desce mais em uns pontos que em outros
              float gn=fbm(vec2(wr*4.5,vU.y*55.-uT*0.7)),prof=(1.-vU.y)/max(1.-y0,0.004);          // prof: 0 na aresta do lip, 1 na borda de baixo da faixa
              float faixa=smoothstep(1.3,0.4,prof+0.9*(gn-0.5));                                   // cheia em cima; pra baixo vai se desfazendo em fiapos
              float gr=0.72+0.28*smoothstep(0.35,0.65,gn);                                         // espuma com grão, não tinta chapada
              esp=max(esp,faixa*gr*smoothstep(0.,0.1,arm)*mix(0.72,0.96,arm));}}}
        // cortina do lip: só existe onde o lip já está caindo. É um lençol contínuo de água, azulado e meio transparente, com riscos verticais finos;
        // mais branco embaixo, onde bate no mar, e com a barra desfiada. f (aFoam) = presença do lençol ali (some nas pontas);
        // vAlt (aAlt) = quanto a água já caiu (0 no lip, 1 na barra); vU.x = quanto a água deste ponto chega no mar.
        // ro (vU.y da cortina): 0 a 1 = dando a volta no ROLO do lip (0 na crista, 0.3 no alto, 0.6 na frente, 1 por baixo); 1 a 2 = descendo pelo lençol.
        float cort=0.,veuC=0.,cRis=1.,brS=1.;
        if(uCort>0.5){float qa=clamp(vAlt,0.,1.),fx=wx*uEscX,fy=vW.y*uEscX,toca=clamp(vU.x,0.,1.),ro=vU.y,rol=1.-smoothstep(0.97,1.03,ro),sq=clamp(ro-1.,0.,1.);
          // riscos verticais finos: colunas de água mais grossas (claras) e mais finas (escuras), escorrendo pra baixo
          float r1=rv(vec2(fx*13.,fy*0.3+uT*1.7)),r2=rv(vec2(fx*31.,fy*0.55+uT*2.6)),r3=rv(vec2(fx*4.1,fy*0.12+uT*0.7));
          float ris=0.45*r1+0.3*r2+0.25*r3;
          float bar=0.78+0.22*(0.75*rv(vec2(fx*1.1,uT*0.5))+0.25*rv(vec2(fx*3.4,2.+uT*0.9)));   // barra do lençol (rodada 3): ondulada em vãos largos, não em dentes de pente
          float barra=1.-smoothstep(bar-0.2,bar,qa);
          float monte=smoothstep(bar-0.42,bar-0.12,qa)*smoothstep(0.34,0.6,fbm(vec2(fx*1.7,fy*1.7-uT*0.7)))*(1.-rol);   // a barra acaba em MONTES de espuma branca e fofa
          float grosso=smoothstep(0.5,0.78,ris);
          float pe=smoothstep(0.5,0.92,qa)*mix(0.15,1.,toca)*(1.-rol);                         // embaixo, onde bate, fica mais branco
          // sombra da própria água: logo abaixo do rolo o lençol é escuro e fechado (é o teto do tubo visto por fora) e vai clareando pra baixo
          float somb=(1.-smoothstep(0.02,0.5,sq))*(1.-rol);
          // rolo do lip: um cilindro de água. Claro em cima (céu), escurece dando a volta e fica bem escuro por baixo; os riscos acompanham a água que dobra
          float cil=mix(1.12,0.34,smoothstep(0.3,0.98,ro))+0.16*exp(-pow((ro-0.3)/0.12,2.));
          float fRo=0.6*rv(vec2(fx*7.,ro*2.2-uT*1.4))+0.4*rv(vec2(fx*19.,ro*3.6-uT*2.1));     // espuma do rolo: riscos brancos no sentido em que a água dobra
          float espR=clamp(toca*(0.5+0.5*smoothstep(0.3,0.62,fRo))+0.2*smoothstep(0.66,0.82,fRo)*(1.-smoothstep(0.15,0.6,ro)),0.,0.95);   // no rolo o vU.x traz quanto o lip ainda está branco (do aviso de que ia quebrar)
          cRis=mix(1.15*(1.+0.34*(ris-0.5))*(1.-0.74*somb),cil*(1.+0.07*(ris-0.5)),rol);
          brS=mix(1.,mix(1.,0.6,smoothstep(0.4,0.98,ro)),rol);
          veuC=mix(clamp(0.04+0.2*grosso*smoothstep(0.08,0.4,qa)+0.6*pe+0.8*monte,0.,0.95)*(1.-0.6*somb),espR,rol);
          float al0=mix(0.96,0.82,smoothstep(0.05,0.45,sq));                                   // em cima é a água do lip dobrando (inteira); caindo ela afina e fica meio transparente
          float fio=0.55*r1+0.45*r3,fe=smoothstep(fio*0.95-0.08,fio*0.95+0.1,f);                // pontas (boca e lado já quebrado): o lençol se desfaz em fios
          // reação perto do surfista (rodada 5): uRea = x na água, altura, força (0 a 1) e raio em metros. A água ali embranquece em tufos, avisando que ele está encostando
          if(uRea.z>0.01){vec2 dr=vec2(wx-uRea.x,(vW.y-uRea.y)*1.25)/uRea.w;float re=uRea.z*exp(-dot(dr,dr)*1.6)*smoothstep(0.25,0.6,0.5*fbm(vec2(fx*3.2,fy*2.6+uT*2.4))+0.5*ris+0.22*uRea.z);veuC=max(veuC,0.92*re*(1.-0.6*rol));}
          cort=mix(fe*barra*clamp(al0+0.22*(ris-0.5)+0.32*pe+0.3*somb+0.3*monte,0.,0.99),f*0.97,rol);esp=0.;}
        vec3 branco=vec3(0.93,0.96,0.98)*(0.75+0.25*max(dot(N,uSol),0.));${o.nova?NOVA_ESP:''}
        c*=cRis;c=mix(c,branco*brS,veuC);c=mix(c,branco,esp);
        float dist=length(cameraPosition-vW);c=mix(c,uNeb,smoothstep(uNebP.x,uNebP.y,dist));
        float al=mix(uOpac,1.,esp);if(uCort>0.5){al=cort;if(al<0.2)discard;}   // o lençol grava profundidade (o que está atrás dele fica atrás): onde ele é ralo demais, não desenha nada
        gl_FragColor=vec4(c,al);
        #include <encodings_fragment>
      }`})}

// ===== ONDA NOVA (variante 'onda' = 'nova', Maré, frente 1 rodada 1): material do LIP =====
// O lip novo é um SÓLIDO de água (lado de cima = dorso, lado de baixo = teto do tubo) que continua a parede. Este material desenha só o lado de fora de cada superfície
// (como um sólido fechado): pela câmera do jogo aparece o dorso, e o teto só aparece pra quem olha por baixo ou de dentro.
// Atributos por vértice: aL = (u de 0 na raiz a 1 na ponta, metros até a ponta, espessura em metros, metros desde a raiz);
// aK = (crista branca de 0 a 1, ponta batendo na água, tau, presença); uv = (quanto já virou espuma, 0 dorso ou 1 teto).
// Tudo que é textura aqui tem tamanho fixo em METROS (riscos, franja, grão): na onda grande fica miúdo, na pequena fica graúdo.
// ref = material da face (empresta relógio, sol, céu e neblina); rea = material da cortina clássica (empresta o aviso de que o surfista está encostando, uRea).
function materialLip(ref,rea){const U=ref.uniforms;
  return new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:true,vertexColors:true,
    uniforms:{uT:U.uT,uSol:U.uSol,uSolCor:U.uSolCor,uCeuA:U.uCeuA,uCeuH:U.uCeuH,uNeb:U.uNeb,uNebP:U.uNebP,uOff:U.uOff,uLado:{value:1},uRea:rea?rea.uniforms.uRea:{value:new THREE.Vector4(0,0,0,1)}},
    vertexShader:`
      attribute vec4 aL,aK;varying vec4 vL,vK;varying vec3 vC,vN,vW;varying vec2 vU;
      void main(){vL=aL;vK=aK;vC=color;vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`
      uniform float uT,uLado;uniform vec2 uOff,uNebP;uniform vec3 uSol,uSolCor,uCeuA,uCeuH,uNeb;uniform vec4 uRea;
      varying vec4 vL,vK;varying vec3 vC,vN,vW;varying vec2 vU;
      ${AGUA_GLSL_RUIDO}
      vec3 ceu(vec3 r){float k=clamp(r.y*1.6,0.,1.);return mix(uCeuH,uCeuA,k);}
      void main(){
        if(gl_FrontFacing!=(uLado>0.))discard;                                                // sólido fechado: o lado de dentro de cada superfície não é desenhado
        float u=vL.x,dT=vL.y,esp=vL.z,arco=vL.w,bran=vK.x,toca=vK.y,pres=vK.w,esm=vU.x,teto=vU.y;
        if(pres<0.03)discard;
        vec3 N=normalize(vN)*uLado,V=normalize(cameraPosition-vW);
        float wx=vW.x+uOff.x,dist=length(cameraPosition-vW),comp=dT+arco,ua=arco/max(comp,0.05);   // ua: 0 na raiz, 1 na ponta, em metros de lip
        // riscos ao longo da água que dobra e cai: colunas mais grossas (claras) e mais finas (escuras), compridas no sentido da queda
        float r1=rv(vec2(wx*11.,arco*0.5-uT*1.9)),r2=rv(vec2(wx*27.,arco*0.9-uT*2.8)),r3=rv(vec2(wx*3.3,arco*0.2-uT*0.8));
        float ris=0.45*r1+0.3*r2+0.25*r3;
        // franja: a borda de baixo do lip se desfaz em dedos e gotas de 5 a 35 cm (some quando a ponta já bateu na água ou virou espuma, e num lip que mal saiu)
        float fl=min(0.04+0.3*rv(vec2(wx*1.3,uT*0.4))*rv(vec2(wx*3.7,5.+uT*0.7))+0.09*rv(vec2(wx*8.,3.+uT*0.9)),0.25*comp)*(1.-0.85*max(toca,esm))*smoothstep(0.4,1.6,comp);
        float fj=smoothstep(fl*(0.3+0.3*r1),fl*(0.85+0.3*r1),dT);
        if(fl>0.004&&fj<0.4)discard;
        float fino=exp(-esp*5.);                                                              // 1 = película fina (ponta), perto de 0 = laje grossa (raiz de onda grande)
        vec3 c;float al;
        if(teto>0.5){
          // por dentro: sem céu. Escuro, com o verde da luz que atravessa a água fina perto da borda
          c=vC*(0.24+0.12*ris)+vC*vec3(0.5,1.2,1.0)*0.3*exp(-esp*2.2)*smoothstep(0.2,1.,ua);al=1.;
        }else{
          float dif=(0.55+0.45*max(dot(N,uSol),0.))*mix(0.7,1.14,smoothstep(-0.25,0.95,N.y));   // volume do rolo: claro em cima, onde a água dobra, e mais escuro onde ela já cai em pé
          c=vC*dif*(1.+0.4*(ris-0.5));
          c=mix(c,vC*vec3(0.75,1.45,1.3)+vec3(0.01,0.04,0.035),0.5*fino*smoothstep(0.1,0.8,ua));      // onde é fino fica claro e esverdeado
          c+=vC*vec3(0.25,0.75,0.7)*pow(max(dot(V,-uSol),0.),3.)*0.35;
          float fr=0.02+0.98*pow(1.-max(dot(N,V),0.),5.);
          c=mix(c,ceu(reflect(-V,N)),clamp(fr,0.,0.45));                                      // o dorso do rolo reflete o céu: topo redondo e claro
          c+=uSolCor*pow(max(dot(reflect(-uSol,N),V),0.),700.)*0.1;
          al=mix(0.985,0.8,smoothstep(0.28,0.85,ua))-0.1*fino;                                  // em cima é a água inteira; caindo ela afina e deixa ver o vulto de quem está lá dentro
        }
        vec3 branco=vec3(0.93,0.96,0.98)*(0.74+0.26*max(dot(N,uSol),0.));
        // branco da água: crista que vinha armando (riscos de espuma no sentido em que a água dobra), colunas grossas, ponta desfiada e onde bate no mar
        float fRo=0.6*rv(vec2(wx*6.,arco*1.6-uT*1.4))+0.4*rv(vec2(wx*17.,arco*2.8-uT*2.1));
        float veu=bran*(0.25+0.75*smoothstep(0.34,0.66,fRo))*(1.-smoothstep(0.04,0.4,ua))*(1.-teto);
        veu=max(veu,0.15*smoothstep(0.55,0.82,ris)*smoothstep(0.1,0.45,ua)*(1.-teto));
        veu=max(veu,(1.-smoothstep(fl*0.9,fl*1.9+0.02,dT))*0.6*smoothstep(0.3,0.7,r1+0.3*r3)*step(0.004,fl));
        veu=max(veu,toca*(1.-smoothstep(0.03,0.3,1.-ua))*(0.45+0.55*smoothstep(0.34,0.6,fbm(vec2(wx*1.7,arco*1.7-uT*0.7)))));
        // perto do surfista (aviso da física do tubo, o mesmo da cortina clássica): a água embranquece em tufos
        if(uRea.z>0.01){vec2 dr=vec2(wx-uRea.x,(vW.y-uRea.y)*1.25)/uRea.w;float re=uRea.z*exp(-dot(dr,dr)*1.6)*smoothstep(0.25,0.6,0.5*fbm(vec2(wx*3.2,vW.y*2.6+uT*2.4))+0.5*ris+0.22*uRea.z);veu=max(veu,0.92*re);}
        c=mix(c,branco,clamp(veu,0.,0.97));al=mix(al,1.,clamp(veu,0.,1.));
        // depois da quebra: o mesmo corpo vira a frente da massa de espuma, com montes, luz em cima e sombra azulada embaixo
        if(esm>0.01){float n=fbm(vec2(wx*1.25,arco*1.5-uT*0.85)),n2=fbm(vec2(wx*1.25-0.2,arco*1.5-uT*0.85-0.36));
          float luz=clamp(0.6+(n-n2)*2.1+0.3*N.y-0.34*smoothstep(0.45,1.,u)+0.2*(r1-0.5),0.,1.);
          vec3 ce=mix(vec3(0.4,0.52,0.65),vec3(0.9,0.94,0.97),smoothstep(0.08,0.8,luz));
          float m=smoothstep(0.1,0.9,esm*1.5-0.5*n);c=mix(c,ce,m);al=mix(al,1.,m);}
        c=mix(c,uNeb,smoothstep(uNebP.x,uNebP.y,dist));
        al*=smoothstep(0.03,0.5,pres);if(al<0.2)discard;
        gl_FragColor=vec4(c,al);
        #include <encodings_fragment>
      }`})}
