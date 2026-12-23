//# efeitos.js · os efeitos: nuvens de espuma (espumaPontos), gotas (pontos), leque de spray (montaLeque), reflexo do surfista, partículas (particulas), esteira da prancha (rastroEspuma, marcaManobra).
//# Donos: Maré (espuma e água branca) e Cena (spray, reflexo, chuva). Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# Linhas do cenario.js antigo que vieram pra cá: 191 a 219, 1459 a 1623.
// espuma volumosa: "nuvens" brancas com borda de ruído, sombreadas por baixo, que crescem e somem
function espumaPontos(n){const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('aTam',new THREE.BufferAttribute(new Float32Array(n),1));
  g.setAttribute('aA',new THREE.BufferAttribute(new Float32Array(n),1));g.setAttribute('aS',new THREE.BufferAttribute(new Float32Array(n),1));g.setDrawRange(0,0);
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uEsc:{value:500},uT:{value:0},uNeb:{value:new THREE.Color('#b9c8d2').convertSRGBToLinear()},uJan:{value:new THREE.Vector4(0,0,0,0)},uJanR:{value:1}},
    // uJan (rodada 5): janela em volta do surfista. xyz = onde ele está (visto da câmera), w = força. As nuvens que ficam ENTRE ele e a câmera ficam ralas ali: a espuma nunca tampa o tombo
    vertexShader:`attribute float aTam,aA,aS;uniform float uEsc,uJanR;uniform vec4 uJan;varying float vA,vS,vD,vY,vR;
      void main(){vA=aA;vS=aS;vY=position.y;vR=aTam*0.5;vec4 mv=modelViewMatrix*vec4(position,1.);vD=-mv.z;
        if(uJan.w>0.){float pr=-uJan.z/max(-mv.z,0.3),dj=length(mv.xy*pr-uJan.xy);vA*=1.-uJan.w*smoothstep(-0.5,0.3,mv.z-uJan.z)*(1.-smoothstep(uJanR,uJanR*2.1,dj-aTam*pr*0.42));}
        gl_PointSize=min(aTam*uEsc/max(-mv.z,0.3),900.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float uT;uniform vec3 uNeb;varying float vA,vS,vD,vY,vR;
      ${AGUA_GLSL_RUIDO}
      void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);
        float n=fbm(p*1.9+vec2(vS*17.3,vS*31.7)+vec2(0.,uT*0.35));
        float a=smoothstep(1.,0.45,r+(n-0.5)*0.75)*smoothstep(-0.05,0.3*vR,vY-p.y*vR);   // o pé da nuvem some antes de encostar na água (senão a água corta a nuvem numa linha reta)
        if(a<0.02)discard;
        // luz (rodada 5): cada nuvem é um monte com claro em cima e sombra azulada embaixo e do lado, com o relevo do próprio ruído. Antes era quase tudo branco puro e a massa virava uma parede sem forma
        float luz=clamp(0.62-p.y*0.34-p.x*0.12+(n-0.5)*0.72,0.,1.);
        vec3 c=mix(vec3(0.42,0.54,0.66),vec3(0.9,0.94,0.97),smoothstep(0.08,0.78,luz));
        c=mix(c,uNeb,smoothstep(50.,300.,vD));
        gl_FragColor=vec4(c,a*vA);
        #include <encodings_fragment>
      }`});
  const o=new THREE.Points(g,m);o.frustumCulled=false;return{obj:o,n}}
let _gota=null;
function gota(){if(_gota)return _gota;const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.45,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,32,32);return _gota=new THREE.CanvasTexture(c)}
function pontos(n,cor,tam,op){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setDrawRange(0,0);
  const m=new THREE.PointsMaterial({color:cor,size:tam,transparent:true,opacity:op,depthWrite:false,map:gota(),alphaTest:0.02});return{obj:new THREE.Points(g,m),n}}
// ----- leque de spray das batidas, rasgadas e pousos: 3 folhas em leque (fios e véu de água branca) que abrem da rabeta pra trás e pra cima e somem em menos de meio segundo
function montaLeque(){const NA=25,NR=9;C3.leq=[];
  for(let q=0;q<3;q++){const g=new THREE.BufferGeometry(),uu=new Float32Array(NA*NR*2),ix=[];
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(NA*NR*3),3));
    for(let j=0;j<NR;j++)for(let i=0;i<NA;i++){uu[(j*NA+i)*2]=i/(NA-1)*2-1;uu[(j*NA+i)*2+1]=j/(NR-1);if(i<NA-1&&j<NR-1){const a=j*NA+i;ix.push(a,a+1,a+NA,a+1,a+NA+1,a+NA)}}
    g.setAttribute('uv',new THREE.BufferAttribute(uu,2));g.setIndex(ix);
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uK:{value:1},uS:{value:q*3.7}},
      vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform float uK,uS;varying vec2 vU;
        ${AGUA_GLSL_RUIDO}
        void main(){float a=vU.x,r=vU.y;
          float bd=0.72+0.28*rv(vec2(a*4.+uS,1.3)),rq=r/bd;                                            // borda de fora recortada: cada fio chega numa distância
          float fio=0.6*rv(vec2(a*10.+uS*7.+r*1.5,r*3.6-uK*1.5))+0.4*rv(vec2(a*25.+uS*3.-r*2.,r*6.5-uK*2.5));   // fios: finos no ângulo, compridos no raio
          float lado=1.-smoothstep(0.6,1.,abs(a)),fora=1.-smoothstep(0.8,1.,rq);
          float veu=0.85*(1.-smoothstep(0.4,1.,rq)),fios=smoothstep(0.42,0.62,fio);
          float pg=smoothstep(0.5,0.7,rv(vec2(a*46.+uS,r*34.-uK*9.)));                                         // pingos: a ponta de cada fio se desfaz em gotas
          float al=(veu+0.75*fios)*fora*lado*smoothstep(0.,0.06,r)*mix(1.,pg,smoothstep(0.55,0.95,rq));
          al*=smoothstep(uK*1.15-0.25,uK*1.15+0.05,0.55*fio+0.45*(1.-rq*0.8));                       // some se desfazendo: abrem buracos entre os fios, de fora pra dentro
          al*=1.-smoothstep(0.75,1.,uK);
          if(al<0.02)discard;gl_FragColor=vec4(0.95,0.975,1.,min(0.95,al));}`}));
    m.frustumCulled=false;m.renderOrder=1;C3.S.add(m);C3.leq.push({m,l:0,L:1,NA,NR})}}
// reflexo do surfista na água lisa à frente da onda (rodada 3). Não é um espelho de verdade (isso custaria desenhar o atleta duas vezes, pesado no celular):
// é um vulto escuro e ondulado, deitado na água (só quando ele está no pé da onda ou no liso: lá de cima o reflexo cairia longe dele e pareceria uma coisa boiando), no lugar exato onde o espelho apareceria pra câmera (cada altura do corpo cai num ponto entre ele e a câmera), com a prancha clara junto dos pés.
function reflexoSurfista(){if(!C3.surf||!C3.cam)return;
  if(!C3.refl){const NR=9,g=new THREE.BufferGeometry(),uu=new Float32Array(NR*4),ix=[];g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(NR*6),3));
    for(let k=0;k<NR;k++){uu[k*4]=0;uu[k*4+1]=k/(NR-1);uu[k*4+2]=1;uu[k*4+3]=k/(NR-1);if(k<NR-1){const a=k*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}}
    g.setAttribute('uv',new THREE.BufferAttribute(uu,2));g.setIndex(ix);
    C3.refl=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{uT:{value:0},uA:{value:0}},
      vertexShader:'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`uniform float uT,uA;varying vec2 vU;varying vec3 vW;
        void main(){float x=vU.x*2.-1.,v=vU.y;                                        // v: 0 = pés (lado da onda), 1 = cabeça (lado da câmera)
          float wob=0.16*sin(vW.z*8.+uT*3.1)*(0.3+v)+0.07*sin(vW.z*21.-uT*4.3);       // a marola entorta o vulto
          float larg=mix(0.62,0.34,smoothstep(0.,0.3,v))*(0.82+0.18*sin(v*8.+1.));    // largo embaixo (prancha e pernas abertas), fino em cima
          float a=(1.-smoothstep(larg*0.5,larg,abs(x+wob)))*smoothstep(0.,0.05,v)*(1.-smoothstep(0.8,1.,v))*(0.8+0.2*sin(vW.z*29.+uT*5.));
          a*=uA;if(a<0.02)discard;
          gl_FragColor=vec4(mix(vec3(0.5,0.58,0.65),vec3(0.07,0.12,0.19),smoothstep(0.02,0.14,v)),a*mix(0.7,1.,smoothstep(0.02,0.14,v)));}`}));
    C3.refl.frustumCulled=false;C3.refl.renderOrder=-2;C3.S.add(C3.refl);C3.refl.NR=NR}
  const M=C3.refl,S=C3.surf.position,C=C3.cam.position,ok=P.state==='ride'||P.state==='air'||P.state==='remada',H=P.state==='remada'?0.45:1.35,hmR=FACE*GM*VY;
  const zr=y=>S.z+(C.z-S.z)*y/(y+C.y),y0=Math.max(0.02,S.y),a0=ok?sstep(0.02*hmR,0.02*hmR+0.5,zr(y0))*(1-sstep(0.2*hmR,0.5*hmR,S.y))*(P.state==='remada'?0.6:1):0;   // só existe onde o reflexo cai na água lisa (na parede da onda não há espelho)
  M.visible=a0>0.02;if(!M.visible)return;
  const pa=M.geometry.attributes.position.array,NR=M.NR;
  for(let k=0;k<NR;k++){const y=y0+H*k/(NR-1),f=y/(y+C.y),X=S.x+(C.x-S.x)*f,Z=S.z+(C.z-S.z)*f;pa[k*6]=X-0.5;pa[k*6+1]=0.012;pa[k*6+2]=Z;pa[k*6+3]=X+0.5;pa[k*6+4]=0.012;pa[k*6+5]=Z}
  M.geometry.attributes.position.needsUpdate=true;M.material.uniforms.uA.value=0.46*a0;M.material.uniforms.uT.value=t}
function particulas(dt){
  // borrifos da física
  const pa=C3.pts.obj.geometry.attributes.position.array;let n=0;
  const hW=FACE*GM*VY,eL=Math.pow(clamp(hW/4.6,0.3,2.2),0.75);C3.pts.obj.material.size=clamp(0.07+0.014*hW,0.08,0.2);
  // pouso do aéreo (rodada 5; antes era um anel de nuvens em volta dele, que lia como rosca de fumaça): respingo BAIXO e rápido, jogado pra trás e pros lados da prancha.
  // pou = força do pouso, de 0 (pulinho: quase nada) a 1 (salto grande); sai do tempo de voo.
  const pousou=C3.estA==='air'&&P.state==='ride',pou=pousou?sstep(0.3,1.25,P.arT||0):0;
  if(pousou&&C3.plu){const eA=Math.pow(clamp(hW/4.6,0.42,1.6),0.6),S=C3.surf.position,cs=Math.cos(P.th),sn=Math.sin(P.th),sx=P.x,NP=Math.round(5+75*pou);
    for(let i=0;i<NP&&C3.plu.length<2380;i++){const ld=i%2?1:-1,ab=0.25+0.75*Math.random(),v=eA*(1.4+3.6*pou)*(0.35+0.65*Math.random()),rb=(Math.random()-0.35)*0.7;   // ld: um respingo pra cada borda da prancha, aberto em V pra trás
      C3.plu.push({sx,x:-MIR*cs*rb,y:S.y+0.04+sn*rb*0.6,z:S.z+0.06+ld*0.12,vx:-MIR*cs*v*(1.05-0.55*ab)-MIR*sn*ld*v*ab*0.5,vy:v*(0.28+0.4*Math.random())+0.35+cs*ld*v*ab*0.22,vz:0.3*v*ab*(ld>0?1:0.25),l:0.16+0.24*Math.random()*(0.6+0.6*pou)})}
    if(pou>0.15&&C3.bol)for(let i=0;i<3+7*pou;i++){const ld=i%2?1:-1,rb=0.15+0.65*Math.random();   // e um pouco de água branca colada na borda, que some em um quarto de segundo
      C3.bol.push({sx,x:-MIR*cs*rb,y:S.y+0.02+sn*rb*0.6,z:S.z+0.1+0.14*ld,vx:-MIR*cs*(0.8+1.4*Math.random())*eA,vy:0.25+0.5*Math.random()*pou,vz:0.25*ld+0.2,t0:(0.16+0.2*Math.random()*pou)*eA,l:0.2+0.16*Math.random(),L:0,s:Math.random(),g:2.4,a:0.55+0.25*pou,f:0.2});C3.bol[C3.bol.length-1].L=C3.bol[C3.bol.length-1].l}}
  // queda (rodada 5): a explosão de espuma nasce em volta DELE, forte e localizada (uns 2 a 3 m), em vez de cobrir a tela
  if(P.state==='wipe'&&C3.bol&&C3.surf){const w=C3.an?C3.an.wt:0,tp=C3.an&&C3.an.wTipo||2,novo=C3.estA!=='wipe',S=C3.quedaC||C3.surf.position,eA=Math.pow(clamp(hW/4.6,0.42,1.5),0.6),zF=tp===5?hW*0.56:-0.25;   // zF: na base do tubo a explosão nasce onde a cortina bate, na frente do lençol
    const bola=(r,sobe,tam,vida,al)=>{const a=Math.random()*6.2832,q=r*Math.sqrt(Math.random());if(C3.bol.length>=1050)return;
      C3.bol.push({sx:camX+MIR*S.x/(GM*XS),x:Math.cos(a)*q,y:Math.max(0.08,S.y-0.45+0.3*Math.random()),z:S.z+Math.sin(a)*q*0.7+zF,vx:Math.cos(a)*(0.6+1.1*Math.random())*eA,vy:sobe*(0.4+0.6*Math.random())*eA,vz:Math.sin(a)*0.7*eA,t0:tam*(0.7+0.6*Math.random())*eA,l:vida*(0.7+0.6*Math.random()),L:0,s:Math.random(),g:4.2,a:al,f:0.35});C3.bol[C3.bol.length-1].L=C3.bol[C3.bol.length-1].l};
    const pinga=(n,v)=>{for(let i=0;i<n&&C3.plu.length<2380;i++){const a=(Math.random()-0.5)*2.4,q=v*(0.35+0.65*Math.random())*eA;C3.plu.push({sx:camX+MIR*S.x/(GM*XS),x:(Math.random()-0.5)*0.8,y:Math.max(0.05,S.y-0.4),z:S.z+0.35+zF,vx:Math.sin(a)*q,vy:Math.cos(a)*q,vz:(Math.random()-0.2)*q*0.5,l:0.35+0.4*Math.random()})}};
    if(novo)C3.qBum=tp===3?0.3:tp===5?0.1:tp===4||tp===6?0.38:0.05;   // a hora em que o corpo bate na água, em cada queda
    if(w>=C3.qBum){C3.qBum=9;const f=tp===5?1.6:tp===4||tp===6?1.45:1;for(let i=0;i<20*f;i++)bola(0.75*f,(1.2+3.4*i/(20*f))*f,0.62,0.6,0.92);pinga(48*f,4.8*f);
      // e uma folha de água que abre pra cima no ponto da batida (a mesma do leque das manobras)
      if(C3.leq){const q=C3.leq.reduce((a,b)=>a.l<b.l?a:b);q.l=q.L=0.6;q.sx=camX+MIR*S.x/(GM*XS);q.y=0.05+Math.max(0,S.y-0.6);q.z=S.z+(tp===5?zF:-0.1);q.a=0;q.R=2.1*eA*f;q.m.material.uniforms.uS.value=Math.random()*50}}
    else if(C3.qBum===9&&w<0.95&&Math.random()<dt*22)bola(0.8,0.9,0.34,0.5,0.7)}
  C3.estA=P.state;
  // rodada 3: água em volta da prancha. (a) borrifo fino da borda que enterra na curva: névoa de pingos miúdos jogada pra fora da curva e pra trás, mais forte quanto mais fechada e rápida a curva
  if(P.state==='ride'&&C3.plu&&C3.plu.length<2300&&C3.surf){const w=Math.abs(P.tr||0),vk=typeof kmh==='function'?kmh():30,f=clamp((w-0.9)/1.6,0,1)*clamp((vk-14)/16,0,1);
    if(f>0.02){const S=C3.surf.position,nb=Math.min(7,Math.floor(f*6*Math.min(2,dt*60)+Math.random())),sx=camX+MIR*S.x/(GM*XS),sg=P.tr>0?1:-1,cs=Math.cos(P.th),sn=Math.sin(P.th);
      for(let i=0;i<nb;i++){const v1=eL*(0.7+1.3*Math.random())*(0.6+0.6*f),v2=eL*(0.4+0.9*Math.random()),rb=0.15+0.55*Math.random();   // v1: pra fora da curva, v2: pra trás. Pingos lentos e de vida curta: a névoa fica colada na borda, não vira uma nuvem solta atrás dele
        C3.plu.push({sx,x:-MIR*cs*rb-MIR*sn*sg*0.18,y:S.y+0.05+sn*rb*0.5,z:S.z+0.05-sn*rb*0.3,vx:MIR*sn*sg*v1-MIR*cs*v2,vy:Math.abs(cs)*0.5*v1+0.6+0.9*Math.random()*eL,vz:-cs*sg*0.3*v1+0.25*v2,l:0.13+0.17*Math.random()})}}}
  // (b) parado ou lento: espuma leve em volta da prancha (a prancha pesa na água e mexe a superfície). Some assim que ele pega velocidade
  if((P.state==='ride'||P.state==='remada')&&C3.bol&&C3.bol.length<850&&C3.surf){const vk=typeof kmh==='function'?kmh():30,f=P.state==='remada'?0.22:clamp((17-vk)/7,0,1);
    if(f>0&&Math.random()<f*16*Math.min(0.05,dt)){const S=C3.surf.position,a=Math.random()*6.2832,r=0.4+0.45*Math.random(),e2=Math.pow(clamp(hW/4.6,0.5,1.2),0.5);
      C3.bol.push({sx:camX+MIR*(S.x+Math.cos(a)*r*1.25)/(GM*XS),x:0,y:Math.max(0.04,S.y+0.03),z:S.z+Math.sin(a)*r*0.55+0.06,vx:Math.cos(a)*0.12,vy:0,vz:0.12,t0:(0.11+0.1*Math.random())*e2,l:0.5+0.4*Math.random(),L:0,s:Math.random(),g:0,a:0.26,f:0.4});C3.bol[C3.bol.length-1].L=C3.bol[C3.bol.length-1].l}}
  // rodada 5: aéreo armado (P.fk): um risco curto de spray sai da rabeta enquanto ele sobe pro lip
  if(P.state==='ride'&&P.fk&&C3.plu&&C3.plu.length<2300&&C3.surf){const S=C3.surf.position,cs=Math.cos(P.th),sn=Math.sin(P.th),f=0.6+0.4*(P.fk.f||0),nb=Math.min(18,Math.round(11*f*Math.min(2,dt*60)));
    for(let i=0;i<nb;i++){const v=eL*(2.2+2.6*Math.random())*f,ab=(Math.random()-0.5)*0.5;C3.plu.push({sx:P.x,x:-MIR*cs*0.62,y:S.y+sn*0.5+0.06,z:S.z+0.1,vx:-MIR*(cs+sn*ab)*v,vy:(sn+Math.abs(cs)*ab+0.12)*v,vz:0.35+0.3*Math.random(),l:0.13+0.17*Math.random()})}}
  // dentro do tubo, perto de cair (P.tuboFaixa.risco): o lençol embranquece e se rasga em volta da cabeça (teto) ou dos pés (base). Quem desenha é o shader da cortina (uRea)
  if(C3.cortMat){const q=P.state==='ride'?P.tuboFaixa:null,S=C3.surf.position,al=q&&q.fora?0.25+0.75*q.risco:0;C3.reaK=(C3.reaK||0)+(al-(C3.reaK||0))*Math.min(1,dt*(al>(C3.reaK||0)?12:6));
    if(q&&q.fora)C3.reaL=q.fora;C3.cortMat.uniforms.uRea.value.set(S.x+MIR*camX*GM*XS,S.y+((C3.reaL||1)<0?1.25:0.1),C3.reaK,(0.75+0.5*C3.reaK)*clamp(hW/4.6,0.7,1.3))}
  reflexoSurfista();
  let novos=0;for(const p of parts)if(!p._v)novos++;const raj=novos>=20;   // rajada = batida, rasgada ou pouso (muitos pingos de uma vez); senão é o spray contínuo da curva
  let lqA=0;if(raj){let mx=0,my=0;for(const p of parts)if(!p._v){mx+=p.vx;my+=p.vy}lqA=-MIR*(Math.cos(P.th)>=0?1:-1)*(0.5+0.25*clamp(Math.abs(Math.atan2(mx*XS,Math.max(1,-my)*VY)),0,1))}   // eixo do leque: pra cima e pra trás do surfista (de onde ele veio)
  // Quarta volta: o corpo do leque é uma FOLHA em leque (montaLeque), cheia de água branca em fios e véu, com 2 a 3 pranchas de largura. Nasce no meio dos pingos da rajada (a rabeta).
  C3.leqT=(C3.leqT||0)+dt;
  if(raj&&pousou){for(const p of parts)if(!p._v&&Math.random()>pou*0.8){p._v=1;p.l=0}}   // pouso fraco: quase nenhum pingo da física
  if(raj&&C3.leq&&C3.leqT>0.14&&(!pousou||pou>0.35)&&P.state!=='wipe'){let sx=0,sy=0,sz=0,c=0;for(const p of parts)if(!p._v){sx+=p.x;sy+=p.y;sz+=p.z||0;c++}
    const F=C3.leq.reduce((a,b)=>a.l<b.l?a:b);faceMundo(sx/c,TROUGH-sy/c,sz/c,_b);C3.leqT=0;
    F.l=F.L=0.55;F.sx=sx/c;F.y=_b.y;F.z=_b.z+0.06;F.a=lqA;F.R=clamp(3.7*Math.pow(clamp(hW/4.6,0.35,1.4),0.8)*(typeof kmh==='function'?clamp(kmh()/40,0.75,1.2):1),1.2,4.8)*(pousou?0.2+0.3*pou:1);F.m.material.uniforms.uS.value=Math.random()*50}
  if(C3.leq)for(const F of C3.leq){F.l-=dt;const on=F.l>0&&F.sx!==undefined;F.m.visible=on;if(!on)continue;
    const tt=F.L-F.l,g=1-Math.exp(-tt/0.11),ca=Math.cos(F.a),sa=Math.sin(F.a),la=F.m.geometry.attributes.position.array,X0=MIR*(F.sx-camX)*GM*XS;
    for(let j=0;j<F.NR;j++){const rj=j/(F.NR-1),rad=F.R*g*rj;
      for(let i=0;i<F.NA;i++){const a=i/(F.NA-1)*2-1,an=F.a+a*0.95*(0.65+0.35*g),o=(j*F.NA+i)*3,bx=a*0.5*(1-0.5*rj);
        la[o]=X0+Math.sin(an)*rad+ca*bx;la[o+1]=Math.max(0.02,F.y+Math.cos(an)*rad-sa*bx-3.5*tt*tt*rj);la[o+2]=F.z+rad*0.1+0.15*rad*a*a}}   // abre num plano em pé ao longo da onda, um pouco à frente da parede (pra trás ele entraria na água) e curvo nas pontas; a borda de fora pesa e cai
    F.m.geometry.attributes.position.needsUpdate=true;F.m.material.uniforms.uK.value=tt/F.L}
  for(const p of parts){if(n>=C3.pts.n)break;if(p.l<=0)continue;faceMundo(p.x,TROUGH-p.y,p.z||0,_a);pa.set([_a.x,_a.y,_a.z],n*3);n++;
    // leque de spray das batidas, rasgadas e pousos: parte dos pingos da rajada vira também uma nuvem branca que voa junto, cresce e some logo
    // Em vez de uma nuvem redonda, um LEQUE (4 nuvens pequenas por pingo, das lentas e maiores perto da prancha às rápidas e miúdas na borda): saem do ponto do borrifo (a rabeta), abertas num plano em pé ao longo da onda
    // (uns 40 graus pra cada lado de um eixo inclinado pro lado do jato), sobem e vão pra trás da crista. As mais rápidas desenham a borda do leque.
    // Terceira volta: o leque agora é de FIOS. Cada pingo da rajada solta 5 pinguinhos brancos na mesma direção, cada um mais rápido que o outro (desenham um risco que abre e some em menos de meio segundo),
    // e só uma nuvem branca pequena na base (o véu), que some rápido. Antes eram 4 nuvens grandes por pingo, que liam como bolas de fumaça cinza.
    if(!p._v){p._v=1;if(raj&&!pousou&&Math.random()<0.85){const fa=lqA+(Math.random()-0.5)*1.3,sf=Math.sin(fa),cf=Math.cos(fa),v0=eL*(2.2+2.2*Math.random());
      if(C3.plu)for(let j=2;j<5&&C3.plu.length<2390;j+=2){const vv=v0*(0.45+0.3*j);C3.plu.push({sx:p.x,x:0,y:_a.y,z:_a.z+0.05,vx:sf*vv,vy:cf*vv,vz:-vv*0.22,l:0.2+0.07*j+0.1*Math.random()})}}}}   // só os pingos rápidos, que soltam da borda do leque (o corpo do leque é a folha de montaLeque)
  C3.pts.obj.geometry.setDrawRange(0,n);C3.pts.obj.geometry.attributes.position.needsUpdate=true;
  // névoa do 3D
  const na=C3.nevP.obj.geometry.attributes.position.array;let m=0;
  for(const q of C3.nev){q.l-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vy-=0.8*dt;if(m<C3.nevP.n&&q.l>0){na.set([MIR*(q.sx-camX)*GM*XS+q.x,q.y,q.z],m*3);m++}}
  C3.nev=C3.nev.filter(q=>q.l>0);
  const pl=C3.pluP.obj.geometry.attributes.position.array,ll=C3.pluL.geometry.attributes.position.array;let u=0;
  for(const q of C3.plu){q.l-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vy-=2.2*dt;if(u<C3.pluP.n&&q.l>0){const X=MIR*(q.sx-camX)*GM*XS+q.x;pl.set([X,q.y,q.z],u*3);ll.set([X,q.y,q.z,X-q.vx*0.07,q.y-q.vy*0.07-0.05,q.z-q.vz*0.07],u*6);u++}}
  C3.plu=C3.plu.filter(q=>q.l>0);C3.pluP.obj.geometry.setDrawRange(0,u);C3.pluL.geometry.setDrawRange(0,u*2);C3.pluL.geometry.attributes.position.needsUpdate=true;C3.pluP.obj.geometry.attributes.position.needsUpdate=true;
  if(C3.bol){const g=C3.bolP.obj.geometry,bp=g.attributes.position.array,bt=g.attributes.aTam.array,ba=g.attributes.aA.array,bs=g.attributes.aS.array;let b=0;
    for(const q of C3.bol){q.l-=dt;q.x+=q.vx*dt;q.y=Math.max(0.05,q.y+q.vy*dt);q.z+=q.vz*dt;q.vy-=q.g*dt;q.vz*=1-0.6*dt;
      if(b<C3.bolP.n&&q.l>0){const k=1-q.l/q.L;bp[b*3]=MIR*(q.sx-camX)*GM*XS+q.x;bp[b*3+1]=q.y;bp[b*3+2]=q.z;bt[b]=q.t0*(1+k*0.9);
        ba[b]=Math.min(1,k/0.12)*Math.min(1,q.l/(q.f||0.6))*0.95*(q.a===undefined?1:q.a);bs[b]=q.s;b++}}
    C3.bol=C3.bol.filter(q=>q.l>0);g.setDrawRange(0,b);for(const a of['position','aTam','aA','aS'])g.attributes[a].needsUpdate=true;
    const u=C3.bolP.obj.material.uniforms;u.uT.value=t;
    // a janela abre na queda (e de leve quando a espuma já está passando por ele): acompanha o corpo, não o ponto da física
    {const qd=P.state==='wipe'?(C3.an&&C3.an.wTipo===5?(C3.an.wt<0.5?0.1:0.7):C3.an&&C3.an.wTipo===4?0.55:1):P.state==='ride'&&P.x<curlX+40?0.6:0;C3.janK=(C3.janK||0)+(qd-(C3.janK||0))*Math.min(1,dt*9);
      C3.cam.updateMatrixWorld();_c.copy(C3.surf.position);if(P.state==='wipe'&&C3.quedaC)_c.copy(C3.quedaC);else _c.y+=0.7;_c.applyMatrix4(C3.cam.matrixWorldInverse);u.uJan.value.set(_c.x,_c.y,_c.z,C3.janK);u.uJanR.value=1.15}u.uEsc.value=C3.R.getDrawingBufferSize(_posV).y/(2*Math.tan(C3.cam.fov*Math.PI/360))}
  C3.nevP.obj.geometry.setDrawRange(0,m);C3.nevP.obj.geometry.attributes.position.needsUpdate=true;
  // chuva (tempestade)
  C3.chuva.obj.visible=false;
  if(false){const ra=C3.chuva.obj.geometry.attributes.position.array,v=C3.chuvaV,cp=C3.cam.position;
    for(let i=0;i<1800;i++){v[i*3+1]-=22*dt;v[i*3]+=-3*dt;if(v[i*3+1]<-1)v[i*3+1]+=31;if(v[i*3]<-30)v[i*3]+=60;
      const x=cp.x+v[i*3],y=v[i*3+1],z=cp.z-15+v[i*3+2];ra.set([x,y,z,x+0.08,y+0.55,z],i*6)}
    C3.chuva.obj.geometry.setDrawRange(0,3600);C3.chuva.obj.geometry.attributes.position.needsUpdate=true;
    // raio de vez em quando
    if(C3.raio<=0&&Math.random()<dt*0.12)C3.raio=0.35;
    if(C3.raio>0){C3.raio-=dt;const f=C3.raio>0.25||(C3.raio>0.1&&C3.raio<0.16)?1:0;C3.hemi.intensity=0.55+f*1.6}else C3.hemi.intensity=0.55}
  // rastro
  const ra=C3.rastro.geometry.attributes.position.array;let r=0;
  for(const q of P.trail||[]){faceMundo(q.x,TROUGH-q.y,2,_a);ra.set([_a.x,_a.y,_a.z],r*3);r++}
  C3.rastro.geometry.setDrawRange(0,r);C3.rastro.geometry.attributes.position.needsUpdate=true;C3.rastro.visible=false;
}
// esteira da prancha (rodada 3): os pontos ficam presos NA ÁGUA. A onda passa por baixo deles, então cada ponto SOBE a face (y diminui),
// mais rápido quanto mais alto está: a fita estica e é levada pra cima com a parede. Some em uns 2,4 s, ou antes se chegar no lip ou ficar atrás da quebra.
// Logo atrás da prancha a fita tem um sulco (um V escuro com as bordas brancas) que fecha em meio segundo: quem desenha é o shader de C3.wkM (uVida = duração em segundos).
function rastroEspuma(dt){const W=C3.wk,ok=P.state==='ride'&&(!C3.an||C3.an.pop>=0.6),VIDA=6.5;
  if(ok){const cs=Math.cos(P.th),sn=Math.sin(P.th),bx=P.x-cs*16,by=P.y-sn*16,u=W[W.length-1];
    if(!u||C3.wkCorte||Math.hypot(bx-u.x,(by-u.y)*0.45)>9)W.push({n:C3.wkN=(C3.wkN||0)+1,x:bx,y:by,l:1,c:C3.wkCorte||!u?1:0,w:0.14+Math.min(0.2,Math.abs(P.tr||0)*0.045)+0.07*clamp(P.s/(500*KV),0,1)});C3.wkCorte=0}else C3.wkCorte=1;
  for(const q of W){const H=Math.max(1,TROUGH-lipY(q.x)),v=(TROUGH-q.y)/H;q.H=H;   // v: 0 no pé da onda, 1 no lip (negativo na água lisa da frente, que também vem vindo pra onda)
    const id=(1-q.l)*VIDA;q.y-=H*(0.1+0.22*clamp(v,0,1))*(1-0.93*sstep(0.9,2.4,id))*dt;   // o rastro sobe com a água; depois que a espuma some, o caminho assenta na parede e fica legível
    q.l-=dt/VIDA*(1+(id<2.4?0:5)*sstep(0.9,1,v)+(q.x<curlX-30?8:0))}
  while(W.length&&(W[0].l<=0||W.length>340||W[0].x<camX-900))W.shift();   // (atrás de camX-900 a onda nem é desenhada)
  // leve: passada a fase de espuma, o caminho fica com um ponto em cada três (menos os marcados e os cortes)
  for(let i=W.length-2;i>0;i--){const q=W[i];if(q.fino||(1-q.l)*VIDA<2.4)continue;q.fino=1;if(!q.c&&!q.m&&!W[i+1].c&&q.n%3)W.splice(i,1)}
  const g=C3.wkM.geometry,pa=g.attributes.position.array,ua=g.attributes.uv.array;C3.wkM.material.uniforms.uVida.value=VIDA;
  for(let i=0;i<W.length;i++){const q=W[i],a=W[Math.max(0,i-1)],b=W[Math.min(W.length-1,i+1)];
    const dx=(b.x-a.x)*GM*XS,dh=-(b.y-a.y)*GM*VY,L=Math.hypot(dx,dh)||1,ag=Math.max(0,1-q.l),teto=q.H*0.97;
    const hw=(q.c||(W[i+1]&&W[i+1].c))?0:q.w*(0.75+1.0*Math.min(1,ag*2.7))*Math.min(1,(W.length-1-i)/3+0.3),ox=-dh/L*hw/(GM*XS),oh=dx/L*hw/(GM*VY);
    faceMundo(q.x+ox,Math.min(teto,TROUGH-q.y+oh),4,_a);pa[i*6]=_a.x;pa[i*6+1]=_a.y;pa[i*6+2]=_a.z;faceMundo(q.x-ox,Math.min(teto,TROUGH-q.y-oh),4,_a);pa[i*6+3]=_a.x;pa[i*6+4]=_a.y;pa[i*6+5]=_a.z;
    ua[i*4]=-1;ua[i*4+1]=ag;ua[i*4+2]=1;ua[i*4+3]=ag}
  g.setDrawRange(0,Math.max(0,(W.length-1)*6));g.attributes.position.needsUpdate=true;g.attributes.uv.needsUpdate=true;
  // marcador de cada manobra pontuada: um pingo claro com um aro fino, preso no ponto do caminho onde ela aconteceu (quem marca é marcaManobra, chamada por add)
  if(!C3.mk){const N=16,h=new THREE.BufferGeometry();h.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));h.setAttribute('aA',new THREE.BufferAttribute(new Float32Array(N),1));
    C3.mk=new THREE.Points(h,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTam:{value:12}},
      vertexShader:'attribute float aA;uniform float uTam;varying float vA;void main(){vA=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=uTam;}',
      fragmentShader:'varying float vA;void main(){float r=length(gl_PointCoord*2.-1.);float a=(1.-smoothstep(0.3,0.44,r))+0.6*smoothstep(0.62,0.74,r)*(1.-smoothstep(0.86,1.,r));if(a*vA<0.02)discard;gl_FragColor=vec4(1.,0.97,0.86,a*vA);}'}));
    C3.mk.frustumCulled=false;C3.mk.renderOrder=-1;C3.S.add(C3.mk)}
  {const mp=C3.mk.geometry.attributes.position.array,ma=C3.mk.geometry.attributes.aA.array;let m=0;
    for(const q of W)if(q.m&&m<16){const id=(1-q.l)*VIDA;faceMundo(q.x,Math.min(q.H*0.97,TROUGH-q.y),7,_a);mp[m*3]=_a.x;mp[m*3+1]=_a.y;mp[m*3+2]=_a.z;ma[m]=0.8*sstep(0.25,0.7,id)*(1-sstep(0.62,0.95,1-q.l));m++}
    C3.mk.geometry.setDrawRange(0,m);C3.mk.visible=m>0&&C3.wkM.visible;C3.mk.geometry.attributes.position.needsUpdate=C3.mk.geometry.attributes.aA.needsUpdate=true;C3.mk.material.uniforms.uTam.value=C3.R.getDrawingBufferSize(_posV).y*0.021}}
function marcaManobra(){const W=C3.wk;if(!W||!W.length)return;const u=W[W.length-1];if(W.slice(-14).some(q=>q.m))return;u.m=1}
