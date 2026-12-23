//# pico3d.js · a tela do pico em 3D: as ondas e o rolo de espuma (ROLO, montaRolo, picoOndas). Trabalha junto com pico.js.
//# Dono: Juiz. Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# Linhas do cenario.js antigo que vieram pra cá: 1633 a 1716.
// ===== TELA DO PICO: as ondas e a ESPUMA (rodada 5) =====
// Substitui a pcOndas de pico.js (mesmos argumentos). Cada onda são duas malhas leves: a parede de água (o material da face do jogo) e o ROLO de espuma, só onde ela já quebrou.
// O rolo é um monte macio: lombadas arredondadas que incham e murcham, luz de cima feita com o relevo do ruído, borda da frente roída e fervendo, e atrás uma renda que vai abrindo.
// Ele é mais baixo do que a onda era e nunca passa da altura em que o surfista está boiando: quando chega nele, passa por baixo e levanta.
const ROLO={NX:120,NV:11,
  // corte do rolo, de trás pra frente: z (em alturas do rolo; negativo = pro mar), y (0 a 1) e quanto é renda (1) ou espuma cheia (0)
  Z:[-9,-6,-3.6,-1.9,-1.0,-0.35,0.15,0.55,0.85,1.12,1.5],Y:[0.02,0.03,0.06,0.3,0.68,0.95,1,0.84,0.52,0.16,0.02],R:[1,0.85,0.6,0.22,0.05,0,0,0,0,0.12,0.7]};
function montaRolo(){const N=ROLO.NX*ROLO.NV,g=new THREE.BufferGeometry(),ix=[],uu=new Float32Array(N*2),rr=new Float32Array(N);
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));g.setAttribute('aX',new THREE.BufferAttribute(new Float32Array(N*2),2));
  for(let j=0;j<ROLO.NV;j++)for(let i=0;i<ROLO.NX;i++){const k=j*ROLO.NX+i;uu[k*2]=i;uu[k*2+1]=j/(ROLO.NV-1);rr[k]=ROLO.R[j];if(j<ROLO.NV-1&&i<ROLO.NX-1)ix.push(k,k+1,k+ROLO.NX,k+1,k+ROLO.NX+1,k+ROLO.NX)}
  g.setAttribute('uv',new THREE.BufferAttribute(uu,2));g.setAttribute('aR',new THREE.BufferAttribute(rr,1));g.setIndex(ix);
  if(!C3.roloMat)C3.roloMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uT:{value:0},uNeb:{value:new THREE.Color('#b9c8d2').convertSRGBToLinear()}},
    // aX.x: metros ao longo da onda (presos na onda); aX.y: presença da espuma ali (0 na ponta, 1 no meio)
    vertexShader:'attribute vec2 aX;attribute float aR;varying vec2 vX;varying float vR,vV,vD;void main(){vX=aX;vR=aR;vV=uv.y;vec4 m=modelViewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader:`uniform float uT;uniform vec3 uNeb;varying vec2 vX;varying float vR,vV,vD;
      ${AGUA_GLSL_RUIDO}
      float f3(vec2 p){return 0.55*rv(p)+0.3*rv(p*2.1+vec2(3.1,7.7))+0.15*rv(p*4.3+vec2(9.2,1.3));}
      void main(){float v=vV*7.;                                                     // v: metros (mais ou menos) de trás pra frente do rolo
        vec2 q=vec2(vX.x*0.85,v*1.35-uT*0.9);                                        // a espuma rola: o desenho anda da crista pra frente
        float n=f3(q),n2=f3(q+vec2(-0.16,-0.3));                                     // n2: o mesmo relevo visto um passo pro lado da luz
        float grao=rv(vec2(vX.x*5.5,v*5.-uT*1.6));
        float luz=clamp(0.66+(n-n2)*1.9+0.22*smoothstep(1.,0.5,vV)-0.42*smoothstep(0.66,0.95,vV)*(1.-0.5*n)+0.26*(grao-0.5),0.,1.);
        vec3 c=mix(vec3(0.34,0.47,0.6),vec3(0.86,0.91,0.95),smoothstep(0.08,0.85,luz));
        float pr=clamp(vX.y,0.,1.);
        float cheia=smoothstep(0.,0.34,pr-0.62*(1.-0.7*n-0.3*grao)*(1.-0.6*smoothstep(0.7,1.,pr)));                             // as pontas do rolo se desfazem em tufos, sem corte reto
        float bq=0.9+0.12*(f3(vec2(vX.x*0.75,uT*0.55))-0.5)*2.+0.05*(grao-0.5);      // borda da frente: línguas que avançam e recuam
        float fr=1.-smoothstep(bq-0.05,bq+0.03,vV);
        float rd=rv(vec2(vX.x*1.5+0.7*n,v*2.3)),rd2=rv(vec2(vX.x*3.4,v*4.6+3.)),fio=1.-abs(2.*(0.62*rd+0.38*rd2)-1.)*2.2;
        float renda=smoothstep(mix(0.05,0.62,vR),mix(0.3,0.86,vR),fio)*(1.-smoothstep(0.75,1.,vR)*step(vV,0.5));
        float a=cheia*fr*mix(1.,renda*0.62,smoothstep(0.08,0.45,vR));
        if(a<0.015)discard;
        c=mix(c,uNeb,smoothstep(50.,300.,vD));gl_FragColor=vec4(c,a);
        #include <encodings_fragment>
      }`});
  const m=new THREE.Mesh(g,C3.roloMat);m.frustumCulled=false;m.visible=false;C3.S.add(m);return m}
// lombadas do rolo: cumes redondos com vales estreitos (|seno|), em dois tamanhos, cada um no seu ritmo
function lomba(X){const a=Math.abs(Math.sin(X*0.0125+Math.sin(t*0.35+X*0.003)*0.7)),b=Math.abs(Math.sin(X*0.031-t*0.55));return 0.58+0.3*a+0.16*b}
// a linha de espuma velha não é reta: ela serpenteia (zRolo, em metros) e vai abrindo falhas (velha: 0 a 1)
function zRolo(X,id,dd,esc){return esc*sstep(60,800,dd)*(1.25*Math.sin(X*0.0046+id*1.7+t*0.05)+0.65*Math.sin(X*0.0127+id*2.9-t*0.09))}
function picoOndas(ox,oz,k,pula){if(!PC.malhas)pcMonta();const NX=PCK.NX,NY=PCK.NY,sX=GM*XS,cam=C3.cam,col=PC.col||(PC.col=new THREE.Color()),tg=Math.tan(cam.fov*Math.PI/360)*cam.aspect,cx=cam.position.x+ox;
  while(PC.malhas.length<PCK.NQ*2)PC.malhas.push(montaRolo());   // as 6 últimas são os rolos (ficam na mesma lista pra pcVis esconder tudo junto)
  C3.roloMat.uniforms.uT.value=t;let n=0,e=0;for(const m of PC.malhas)m.visible=false;
  const E=PC.esp.obj.geometry,ep=E.attributes.position.array,et=E.attributes.aTam.array,ea=E.attributes.aA.array,es=E.attributes.aS.array;PC.esp.obj.renderOrder=3;if(C3.mk&&PC.on)C3.mk.visible=false;
  const S=C3.surf.position,noPico=!pula&&PC.on,uJ=PC.esp.obj.material.uniforms;let sobe=0,esp=0;
  const poe=(x,y,z,tam,al,sd)=>{if(e>=PCK.NE)return;ep[e*3]=x;ep[e*3+1]=y;ep[e*3+2]=z;et[e]=tam;ea[e]=al;es[e]=sd;e++};
  // de longe pra perto: assim as bolas e os rolos transparentes de trás são pintados antes
  const L=MAR.ondas.filter(o=>o!==pula&&o.fase!=='passou'&&k>0.01&&cam.position.z-(pcZ(o)-oz)>=1.5).sort((a,b)=>pcZ(b)-pcZ(a)).slice(0,PCK.NQ).reverse();
  for(const o of L){const zw=pcZ(o),z0=zw-oz,D=cam.position.z-z0,ro=PC.malhas[PCK.NQ+n],m=PC.malhas[n++],hT=pcAltura(o)*k*(1-sstep(8,18,zw)),g=m.geometry,pa=g.attributes.position.array,ca=g.attributes.color.array,fa=g.attributes.aFoam.array,am=g.attributes.aMar.array,uv=g.attributes.uv.array;m.visible=true;
    const F=o.face,meia=(D*tg*1.12+5)/sX,cX=PC.x0+cx/sX,Xa=Math.max(o.fimEsq-F*2,cX-meia),Xb=Math.min(o.fimDir+F*2,cX+meia),longe=sstep(12,70,-zw),u=MAR.t-o.t0,quebrou=u>o.tq,esc=clamp(pcAltura(o)/4.6,0.35,1.5);
    // parede de água. Onde já quebrou ela é só uma lombada baixa (a espuma de cima é do rolo)
    for(let i=0;i<NX;i++){const X=lerp(Xa,Math.max(Xa+1,Xb),i/(NX-1)),c=pcCrista(o,X),fo=sstep(20,-90,c.d),h=Math.max(0.012,c.h*hT)*(1-0.8*fo),zR=fo>0?fo*zRolo(X,o.id,-c.d,esc):0,arm=c.arm*sstep(0.02,0.2,c.h)*(1-fo),x3=(X-PC.x0)*sX-ox,thr=arm*0.7;
      perfil(h,thr,1,_o2);const zL=_o2.z;
      for(let j=0;j<NY;j++){const q=PC_LIN[j],v=q[1],p=j*NX+i,a=p*3;let y,z,f=0,cm=0;
        if(q[0]==='c'){const w=1-v;y=h*(1-Math.pow(w,1.6));z=zL-h*(2.6+2*longe)*w;f=0.8*arm*sstep(0.5,1,v);cm=w*w}
        else if(q[0]==='f'){perfil(h,thr,v,_o);y=_o.y;z=_o.z;cm=0.7*Math.pow(1-v,3)}
        else{y=(pula?0.05:-0.02)-0.012*v;z=v*(0.35+0.65*fo)+0.05*h;cm=v<3?0.9:1}
        pa[a]=x3;pa[a+1]=y;pa[a+2]=z+z0+zR;corAgua(q[0]==='f'?v:q[0]==='c'?0.55:0.05,0,0,col);col.multiplyScalar(1-0.3*longe-0.1*(q[0]==='f'?1:0)*(1-fo));cm=Math.max(cm,fo*0.55);col.lerp(C3.marCor,cm);   // longe ela é uma LINHA ESCURA que cresce
        ca[a]=col.r;ca[a+1]=col.g;ca[a+2]=col.b;fa[p]=clamp(f,0,1);am[p]=cm;uv[p*2]=arm;uv[p*2+1]=q[0]==='f'?v*0.999:0.3}
      // crista penteando: antes de quebrar (e no lip logo à frente da espuma) o topo solta um véu de spray, que mostra de longe onde ela vai abrir
      if(arm>0.22&&c.d>0&&(i+o.id)%2===0){const r=hash(i*1.3+o.id),pz=(t*0.9+r*5)%1;poe(x3,h*(1+0.02+0.1*pz*arm),z0+zL-h*0.18*pz,hT*(0.05+0.09*arm)*(0.7+0.6*r),0.5*(arm-0.15)*Math.sin(Math.PI*pz),r)}}
    for(const w of['position','color','aFoam','aMar','uv'])g.attributes[w].needsUpdate=true;g.computeVertexNormals();m.renderOrder=0;
    if(!quebrou)continue;
    // rolo de espuma
    const e0=o.frenteEsq(),d0=o.frenteDir(),Ra=Math.max(Xa,e0-12),Rb=Math.min(Xb,d0+12);if(Rb-Ra<8)continue;
    const G=ro.geometry,rp=G.attributes.position.array,rx=G.attributes.aX.array,RX=ROLO.NX,idade=(u-o.tq)/TS;ro.visible=true;ro.renderOrder=1+n*0.01;
    for(let i=0;i<RX;i++){const X=lerp(Ra,Rb,i/(RX-1)),c=pcCrista(o,X),dd=-c.d,ch=sstep(-14,75,dd),novo=1-sstep(40,420,dd),x3=(X-PC.x0)*sX-ox;   // novo: perto da frente da quebra o rolo é alto e cheio; pra trás baixa e abre
      const velha=sstep(4,13,idade)*(1-novo),fal=0.5+0.5*Math.sin(X*0.0071+o.id*4.1+t*0.06)*Math.sin(X*0.0193-o.id*1.3),zR=z0+zRolo(X,o.id,dd,esc);let H=hT*c.h*lerp(0.8,1.0,novo)*lomba(X)*ch*(1-0.3*sstep(5,14,idade))*(1-0.45*velha*fal);const cau=lerp(0.35,1,sstep(60,900,dd))*lerp(1,1.5,sstep(3,12,idade));
      const av=0.5+0.5*Math.sin(X*0.021+t*0.8)*Math.sin(X*0.0083-t*0.5),pres=sstep(-12,70,dd)*sstep(0.02,0.1,c.h)*k*(1-sstep(10,18,zw))*(1-0.42*velha*sstep(0.55,0.95,fal));
      for(let j=0;j<ROLO.NV;j++){const a=(j*RX+i),b=a*3,za=ROLO.Z[j],hz=Math.max(H,0.25*esc);
        rp[b]=x3+0.1*H*Math.sin(j*1.7+X*0.05);rp[b+1]=Math.max(0.03,H*ROLO.Y[j]+(j>2&&j<9?0.06*H*Math.sin(X*0.11+j*2.1+t*2.2):0));rp[b+2]=zR+hz*za*(za<-1?cau:za>0?0.75+0.55*av:1);
        rx[a*2]=X*sX;rx[a*2+1]=pres}
      // nuvens pequenas na crista do rolo: tiram a silhueta de "papel recortado"
      if(H>0.12){const r=hash(i*2.7+o.id*1.9),b2=Math.sin(t*(1.6+r)+i*2.4),big=novo*sstep(0.15,0.6,ch);
        if(i%2===0||big>0.3)poe(x3+(r-0.5)*0.5*H,H*(0.72+0.2*r+0.1*b2),zR+H*(0.02+0.35*r),H*(0.4+0.3*r)+0.5*H*big*r,(0.5+0.35*big)*pres,r);
        if(big>0.25&&dd>0&&dd<200)poe(x3+(r-0.5)*H,H*(0.35+0.8*r+0.2*b2*b2),zR+H*(0.5+0.4*r),H*(0.45+0.35*r),0.8*pres*big,1-r)}}
    G.attributes.position.needsUpdate=true;G.attributes.aX.needsUpdate=true;
    // o surfista sentado: o rolo passa por baixo e levanta ele até perto da crista da espuma
    if(noPico&&zw>-6&&zw<16){const c=pcCrista(o,PC.x0),pe=sstep(-14,75,-c.d),H=hT*c.h*pe*0.8*(1-0.3*sstep(5,14,idade)),r=(0-zw-zRolo(PC.x0,o.id,-c.d,esc))/Math.max(H,0.25*esc);let y=0;for(let j=0;j<ROLO.NV-1;j++){const a=ROLO.Z[j],b=ROLO.Z[j+1];if(r>=a&&r<=b)y=lerp(ROLO.Y[j],ROLO.Y[j+1],(r-a)/(b-a))}
      sobe=Math.max(sobe,H*y);esp=Math.max(esp,pe)}}
  if(noPico){PC.sobe=(PC.sobe||0)+(sobe-(PC.sobe||0))*Math.min(1,(C3.dtA||0.016)*5);PC.espB=(PC.espB||0)+(esp-(PC.espB||0))*Math.min(1,(C3.dtA||0.016)*4);S.y+=(PC.sobe-PC.bob)*PC.espB}   // PC.bob é a subida que pico.js já somou, feita pra onda inteira; na espuma vale a altura do rolo
  E.setDrawRange(0,e);PC.esp.obj.visible=e>0;for(const w of['position','aTam','aA','aS'])E.attributes[w].needsUpdate=true;
  uJ.uT.value=t;uJ.uEsc.value=C3.R.getDrawingBufferSize(_posV).y/(2*Math.tan(cam.fov*Math.PI/360));
  if(noPico){cam.updateMatrixWorld();_c.copy(S);_c.y+=0.7;_c.applyMatrix4(cam.matrixWorldInverse);uJ.uJan.value.set(_c.x,_c.y,_c.z,0.92);uJ.uJanR.value=0.9}else uJ.uJan.value.w=0}

