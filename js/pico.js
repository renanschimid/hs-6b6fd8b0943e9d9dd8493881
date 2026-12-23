// Haole Simulator 3D · TELA DO PICO e o drop escolhido (rodada 3B, Pico).
// O surfista fica sentado na prancha vendo as ondas da fila (MAR.ondas, em jogo.js) chegarem do horizonte. O jogador toca NA ONDA, no ponto onde quer entrar;
// a câmera mergulha até ele em 1 s, um anel marca a hora de ficar em pé e, quando a vez acaba, volta tudo pra cá sem tela de resultado.
//
// CAMINHO PROGRAMÁTICO (testes e fotos): PC.auto=true. Aí startHeat, startLivre e newWave escolhem onda e ponto sozinhos, como antes, e endWave abre o cartão antigo.
// Fica ligado sozinho em t.html (a página das cenas de foto) e onde este arquivo não é carregado (simular.js). Uma cena que quer a tela do pico faz PC.auto=false antes de startHeat().
// Pra escolher por código com a tela ligada: PC.escolhe(id, X), a mesma função que o toque chama no fim. PC.toque(px, py) faz a conta inteira a partir de um ponto da tela.
//
// Eixos da tela do pico: o surfista está na origem, X do mundo = (X da régua do MAR - PC.x0) x GM x XS, Z negativo = mar aberto, a câmera fica do lado da praia (Z positivo).
PC.auto=/\/t\.html$/.test(location.pathname);
// ESPERA_MAX: segundos de relógio que o anel pode durar; onda mais longe que isso fica marcada e a câmera só mergulha quando ela chega perto. MERG_T: duração do mergulho.
// ZB: metros entre o surfista sentado e a linha onde a onda quebra (onda de 6 pés). VR: metros por segundo de jogo que ela anda depois de quebrar (no raso ela freia).
// NX, NY: malha de cada linha de onda (leve). NQ: quantas ondas dá pra desenhar. NE: bolas de espuma.
const PCK={ESPERA_MAX:6,MERG_T:1,VOLTA_T:0.75,ZB:29,VR:2,NX:90,NY:12,NQ:6,NE:760,FOV:40,PAN:34};
Object.assign(PC,{x0:0,pan:0,res:null,cur:{on:false,id:0,x:0},mg:null,hm:0,bob:0,fim:0,malhas:null,dicas:0,down:null,nt:0});
try{PC.dicas=+localStorage.getItem('haoleDicaPico')||0}catch(e){}

// ----- medidas da onda vista do pico
// altura da parede em metros (a mesma conta do escalaOnda, sem mexer no estado do jogo)
function pcAltura(o){const k=o.pr.altK>1?Math.pow(o.pr.altK,0.55):1,h0=o.face*GM*VY0,h=h0*k,hv=Math.min(8.6,h<=6.4?h:6.4+(h-6.4)*0.38);return h0*Math.max(1,hv/h0)}
function pcEsc(){return Math.pow(clamp((PC.hm||4.6)/4.6,0.3,2),0.55)}
// onde a linha da onda está (z em metros): vem do horizonte em velocidade constante, chega na bancada (ZB à frente do surfista) e freia no raso
function pcZ(o,tm){const a=(tm===undefined?MAR.t:tm)-o.t0-o.ta,zb=PCK.ZB*pcEsc();return a<0?-zb+a*MAR_MPS:-zb+PCK.VR*a+(MAR_MPS-PCK.VR)*1.2*(1-Math.exp(-a/1.2))}
// a crista no ponto X da régua: h = altura (0 a 1), d = distância até a espuma (negativa = já quebrou), arm = quanto o lip está armando
const _pc={h:0,d:0,arm:0};
function pcCrista(o,X){const s=X>=o.xp?1:-1,x=Math.abs(X-o.xp),l=o.lados[s],F=o.face,u=MAR.t-o.t0,f0=o.frenteLocal(s),f1=o.frenteLocal(-s),fr=f0<0?-300:f0,fo=f1<0?-300:f1,d=Math.max(x-fr,-x-fo);
  let f=lerp(0.92,1,sstep(-60,0,d))*(1-0.42*clamp((d-300)/(1150*o.pr.taper),0,1)),arm=0;
  // seções: na tela do pico os altos da crista aparecem com o dobro da altura, pra dar pra ler de longe onde a onda vai fechar
  for(const q of l.sec)if(x>q.x0&&x<q.x1){const w=(x-q.x0)/(q.x1-q.x0),b=4*w*(1-w);if(d>0)f+=q.alt*2.4*b;if(q.kind!=='oca')arm=Math.max(arm,q.k*Math.sqrt(b)*(q.kind==='close'?1:0.35))}
  if(x>l.L-F*2.2)f*=1-0.4*sstep(l.L-F*2.2,l.L,x);
  f*=1-sstep(l.L-F*0.3,l.L+F*1.8,x);
  f*=lerp(1,0.42-0.2*sstep(4,13,(u-o.tq)/TS),sstep(0,380,-d));
  if(f0<0)arm=Math.max(arm,sstep(o.tq-3.2*TS,o.tq,u)*Math.exp(-x*x/(F*F*1.7)));else if(d>-20)arm=Math.max(arm,1-sstep(0,F*1.1,d));else arm=1;
  _pc.h=f*o.forma();_pc.d=d;_pc.arm=arm;return _pc}

// ----- desenho das linhas de onda: uma malha leve por onda, com o mesmo material da parede do jogo
function pcMonta(){const N=PCK.NX*PCK.NY;PC.malhas=[];
  for(let q=0;q<PCK.NQ;q++){const g=grade(PCK.NX,PCK.NY);g.setAttribute('aMar',new THREE.BufferAttribute(new Float32Array(N),1));g.setAttribute('aFoam',new THREE.BufferAttribute(new Float32Array(N),1));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(N*2),2));
    const m=new THREE.Mesh(g,C3.faceMat);m.frustumCulled=false;m.visible=false;C3.S.add(m);PC.malhas.push(m)}
  PC.esp=espumaPontos(PCK.NE);PC.esp.obj.visible=false;C3.S.add(PC.esp.obj)}
// linhas da malha, de trás pra frente: [parte, valor]. c = costas (0 longe, 1 na crista), f = face (1 lip, 0 pé), a = água da frente (metros)
const PC_LIN=[['c',0],['c',0.35],['c',0.75],['f',1],['f',0.95],['f',0.86],['f',0.68],['f',0.46],['f',0.24],['f',0],['a',1.6],['a',7]];
// ox, oz: onde fica a origem do desenho (no mergulho a origem passa pro ponto escolhido). k: 1 = inteiras, 0 = sumidas. pula: onda que já é desenhada pela malha grande do jogo
function pcOndas(ox,oz,k,pula){if(!PC.malhas)pcMonta();const NX=PCK.NX,NY=PCK.NY,sX=GM*XS,cam=C3.cam,col=PC.col||(PC.col=new THREE.Color()),tg=Math.tan(cam.fov*Math.PI/360)*cam.aspect,cx=cam.position.x+ox;let n=0,e=0;
  const E=PC.esp.obj.geometry,ep=E.attributes.position.array,et=E.attributes.aTam.array,ea=E.attributes.aA.array,es=E.attributes.aS.array;
  for(const o of MAR.ondas){if(o===pula||n>=PCK.NQ||k<=0.01)continue;const zw=pcZ(o),z0=zw-oz,D=cam.position.z-z0;if(D<1.5||o.fase==='passou')continue;
    const m=PC.malhas[n++],hT=pcAltura(o)*k*(1-sstep(8,18,zw)),g=m.geometry,pa=g.attributes.position.array,ca=g.attributes.color.array,fa=g.attributes.aFoam.array,am=g.attributes.aMar.array,uv=g.attributes.uv.array;m.visible=true;
    // só o pedaço que cabe na tela (com folga), sem passar das pontas da onda
    const F=o.face,meia=(D*tg*1.12+5)/sX,cX=PC.x0+cx/sX,Xa=Math.max(o.fimEsq-F*2,cX-meia),Xb=Math.min(o.fimDir+F*2,cX+meia),longe=sstep(12,70,-zw),vel=sstep(3,11,(MAR.t-o.t0-o.tq)/TS);
    for(let i=0;i<NX;i++){const X=lerp(Xa,Math.max(Xa+1,Xb),i/(NX-1)),c=pcCrista(o,X),h=Math.max(0.012,c.h*hT),fo=sstep(30,-110,c.d),arm=c.arm*sstep(0.02,0.2,c.h)*(1-0.6*fo),nv=Math.max(sstep(-120,-1300,c.d),vel*fo),gr=0.5+0.5*Math.sin(X*0.093-t*1.1)*Math.sin(X*0.057+t*0.7),x3=(X-PC.x0)*sX-ox,mt=0.5+0.5*Math.sin(X*0.031+t*1.5)*Math.sin(X*0.0137-t*0.8+1.3),thr=arm*(1-fo)*0.7;
      perfil(h,thr,1,_o2);const zL=_o2.z;
      for(let j=0;j<NY;j++){const q=PC_LIN[j],v=q[1],p=j*NX+i,a=p*3;let y,z,f=0,cm=0;
        if(q[0]==='c'){const w=1-v;y=h*(1-Math.pow(w,1.6))+fo*h*0.25*mt*v;z=zL-h*(2.6+2*longe)*w;f=fo*(0.6-0.2*nv)*v+0.8*arm*sstep(0.5,1,v);cm=w*w}
        else if(q[0]==='f'){perfil(h,thr,v,_o);y=_o.y+fo*h*(0.34*mt+0.2*gr*(1-nv))*sstep(0.2,1,v);z=_o.z+fo*h*0.5*Math.sin(Math.PI*v)*(0.6+0.6*mt);f=fo*lerp(0.86+0.14*v,0.36+0.3*v+0.16*gr,nv);cm=0.7*Math.pow(1-v,3)}
        else{y=(pula?0.05:-0.02)-0.012*v;z=v*(0.35+0.65*fo)+0.05*h;f=fo*(v<3?0.6-0.22*nv:0)*(0.5+0.5*mt);cm=v<3?0.9:1}
        pa[a]=x3;pa[a+1]=y;pa[a+2]=z+z0;corAgua(q[0]==='f'?v:q[0]==='c'?0.55:0.05,0,0,col);col.multiplyScalar(1-0.16*longe);col.lerp(C3.marCor,cm);
        ca[a]=col.r;ca[a+1]=col.g;ca[a+2]=col.b;fa[p]=clamp(f,0,1);am[p]=Math.max(cm,fo*0.96);uv[p*2]=arm;uv[p*2+1]=q[0]==='f'?v*0.999:0.3}
      }
    for(const w of['position','color','aFoam','aMar','uv'])g.attributes[w].needsUpdate=true;g.computeVertexNormals();
    // espuma em montes em cima da parte que já quebrou: bolas presas em lugares fixos da onda, maiores perto da frente da quebra
    if(MAR.t-o.t0>o.tq&&zw<9){const P0=42,a=Math.max(Xa,o.frenteEsq()-10),b=Math.min(Xb,o.frenteDir()+10);
      for(let i=Math.ceil(a/P0);i*P0<=b&&e<PCK.NE;i++){const r=hash(i*1.7+o.id*3.1),r2=hash(i*2.9+o.id),X=(i+r*0.8)*P0,c=pcCrista(o,X);if(c.d>-8)continue;const pt=sstep(-520,-20,c.d),h=Math.max(0.1,c.h*hT),b2=Math.sin(t*(2.2+r)+i*2.4);
        ep[e*3]=(X-PC.x0)*sX-ox;ep[e*3+1]=h*(0.4+0.45*r2)+h*(0.08+0.12*pt)*b2*b2;ep[e*3+2]=z0+h*(0.1+0.45*r);et[e]=hT*(0.17+0.2*r2+0.14*pt)*(1-0.25*vel);ea[e]=(0.6+0.35*pt)*sstep(-8,-50,c.d)*(1-0.6*sstep(-600,-2600,c.d))*k;es[e]=r;e++}}}
  for(let i=n;i<PC.malhas.length;i++)PC.malhas[i].visible=false;
  E.setDrawRange(0,e);PC.esp.obj.visible=e>0;for(const w of['position','aTam','aA','aS'])E.attributes[w].needsUpdate=true;
  const U=PC.esp.obj.material.uniforms;U.uT.value=t;U.uEsc.value=C3.R.getDrawingBufferSize(_posV).y/(2*Math.tan(cam.fov*Math.PI/360))}
// liga ou desliga o que é só da onda surfada (malha grande, lençol, spray, rastro)
function pcVis(on){if(!C3.ok)return;for(const q of[C3.faceM,C3.cortM,C3.sprM,C3.pts.obj,C3.nevP.obj,C3.pluP.obj,C3.bolP.obj,C3.wkM])q.visible=on;
  if(!on){if(C3.refl)C3.refl.visible=false;if(C3.faixa)C3.faixa.visible=false;for(const L of C3.leq||[])L.m.visible=false}
  else{for(const m of PC.malhas||[])m.visible=false;if(PC.esp)PC.esp.obj.visible=false;C3.mar.position.y=-0.6}}
const pcSuave=v=>{v=clamp(v,0,1);return v*v*v*(v*(v*6-15)+10)};
// água embaixo do surfista sentado: quando uma onda (ou a espuma dela) passa, ele sobe e desce
function pcBoia(dt){let y=0;for(const o of MAR.ondas){const r=-pcZ(o),h=pcAltura(o);if(r>1||r<-3.6*h)continue;const c=pcCrista(o,PC.x0).h*h,v=r>-0.62*h?clamp((1-r)/(0.62*h+1),0,1):1-Math.pow(clamp((-r-0.62*h)/(2.6*h),0,1),1.2);y=Math.max(y,c*v)}
  PC.bob+=(y-PC.bob)*Math.min(1,dt*6);return PC.bob}
PC.desenha=function(dt){
  {const L=MAR.ondas.filter(o=>o.chega<16&&pcZ(o)<4),a=L.length?Math.max(...L.map(pcAltura)):0;if(a)PC.hm=PC.hm?PC.hm+(a-PC.hm)*Math.min(1,dt*0.25):a}
  const E=pcEsc(),cam=C3.cam,asp=clamp(cam.aspect/1.6,0.7,1.2);pcVis(false);C3.mar.position.y=-0.14;
  posaEspera(1,-(Math.PI/2+TH_REMADA)+0.45);poseSurfista();C3.surf.position.y+=pcBoia(dt)+0.02;
  if(Math.abs(cam.fov-PCK.FOV)>0.01){cam.fov=PCK.FOV;cam.updateProjectionMatrix()}
  // câmera atrás e acima dele, olhando pro mar: horizonte a um terço da tela, ondas no meio, ele embaixo
  const px=PC.pan;cam.position.set(px-0.6*E,(6.9+0.1*Math.sin(t*0.5))*E,16.5*E/Math.min(1,asp));cam.lookAt(px-0.6*E,cam.position.y-Math.tan(0.115)*30,cam.position.z-30);
  C3.camPos.copy(cam.position);
  PC.mistura(dt);cam.updateMatrixWorld();
  pcOndas(0,0,1,null);mexeMar();
  C3.sol.target.position.copy(C3.surf.position);C3.sol.position.copy(C3.surf.position).add(_c.set(-20,50,45));
  _a.copy(C3.surf.position).project(cam);C3.tela={x:(_a.x+1)/2*innerWidth,y:(1-_a.y)/2*innerHeight};
  pcMira()};
// mistura a câmera de onde ela estava (p0, q0, fov0) com a de agora; no mergulho leva também o surfista de onde ele estava sentado até o ponto escolhido
const _pq=new THREE.Quaternion(),_pv=new THREE.Vector3();
PC.mistura=function(dt){const M=PC.mg;if(!M)return;M.k+=dt/M.T;const e=pcSuave(M.k),cam=C3.cam;
  if(M.k>=1){PC.mg=null;if(!PC.on)pcVis(true);return}
  _pv.copy(cam.position);cam.position.lerpVectors(M.p0,_pv,e);_pq.copy(cam.quaternion);cam.quaternion.copy(M.q0).slerp(_pq,e);cam.fov=lerp(M.f0,cam.fov,e);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  if(M.off){const y=C3.surf.position.y;C3.surf.position.addScaledVector(M.off,1-e);C3.surf.position.y=y}
  if(M.fila)pcOndas(M.ox,M.oz,1-sstep(0.35,0.95,M.k),MAR.atual)};

// ----- entrar, escolher, voltar
function pcCls(on){document.body.classList.toggle('nopico',!!on)}
PC.entra=function(ini){
  if(MAR.chave!==marChave())MAR.reinicia(0,3.2*TS);
  mode='pico';PC.on=true;PC.mg=null;PC.res=null;PC.pan=0;PC.bob=0;PC.fim=0;PC.cur.id=0;PC.vazio=0;MAR.atual=null;remTap=false;MIR=1;camX=PC.x0;curlX=-300;SEC=null;parts=[];
  const o=MAR.ondas[0];if(o){WV=Object.assign({},o.pr);FACE=o.pr.face}
  P={x:PC.x0,y:TROUGH+1,th:0,s:0,state:'espera',rem:0,vx:0,vy:0,spin:0,arc:0,rel:0,top:0,tr:0,wt:0,why:'',trail:[],h:0,fim:0,wTipo:'',arT:0,tuboT:0,flo:0,cut:0};
  arm={bottom:null,lip:null,cut:null,tube:0,float:0};
  if(typeof cena3dNovaOnda==='function')cena3dNovaOnda();PC.hm=0;
  pcCls(true);pcAnelFim();updHud();hudMar();pcNotas();pcDica();if(typeof hkModo==='function')hkModo()};
// a vez acabou de verdade (ele ficou em pé): nota no canto e de volta pro pico, com a mesma onda ainda lá
PC.fimDaVez=function(why){const n=judge(),nota=sum<0.01?0:mediaWSL(n);
  heat.scores.push(+nota.toFixed(2));if(heat.riv)heat.riv.vistas=Math.min(3,heat.scores.length);save();
  const fim=!LIVRE.on&&heat.scores.length>=3;heat.wave=fim?2:heat.scores.length;const dq=fell?Object.keys(DICA_QUEDA).find(k=>why.includes(k)):null;
  if(typeof HK!=='undefined')HK.emit('fimDaVez',{nota:+nota.toFixed(2),motivo:why,notas:n,caiu:fell});   // antes de voltar pro pico: P, man e ride ainda são os da onda
  pcVolta();pop(nota.toFixed(2),why+(dq?'. '+DICA_QUEDA[dq]:''));$('pop').classList.add('nota');popT=2.2*TS;pcDica();
  if(fim)PC.fim=1.7*TS};
// não chegou a ficar em pé (levantou cedo demais, deixou passar, desistiu, a espuma chegou antes): não conta como onda
PC.perdeu=function(why){if(typeof HK!=='undefined')HK.emit('vezPerdida',{motivo:why||''});pcVolta();if(!why){popT=0;$('pop').style.opacity=0;pcDica()}else{pop('Sem onda',why);$('pop').classList.remove('nota');popT=1.9*TS;pcDica()}};
PC.desiste=function(){if(typeof PAUSA!=='undefined'&&PAUSA.on)return;if(mode==='play'&&!PC.auto&&P&&P.state==='remada'&&!P.perde&&P.rem<REM_OK[0])PC.perdeu('')};
function pcVolta(){const o=MAR.atual,cam=C3.cam,M=C3.ok?{k:0,T:PCK.VOLTA_T,p0:cam.position.clone(),q0:cam.quaternion.clone(),f0:cam.fov}:null,X=o?o.xp+MAR.lado*camX:0;
  PC.entra();
  // a câmera sai de onde estava (na régua do pico) e recua até a vista de cima; se ele surfou pra longe, sai do lado de lá, sem atravessar o mar inteiro
  if(M&&o){M.p0.x+=clamp((X-PC.x0)*GM*XS,-26,26);M.p0.z+=pcZ(o);PC.mg=M}}
// escolhe a onda e o ponto e começa o mergulho. Devolve o que MAR.escolher devolve
PC.escolhe=function(id,X){const o=MAR.ondas.find(q=>q.id===id);if(!o)return{ok:false,motivo:'sem onda'};
  const cam=C3.cam,M=C3.ok?{k:0,T:PCK.MERG_T,p0:cam.position.clone(),q0:cam.quaternion.clone(),f0:cam.fov,fila:1}:null,sy=C3.surf?C3.surf.position.clone():null;
  remTap=false;const r=MAR.escolher(id,X);if(!r.ok)return r;
  PC.on=false;PC.res=null;P.vezT=0;pcCls(false);pcVis(true);$('pop').classList.remove('nota');
  if(M){const Zo=Math.min(0,(P.rem-REM_C)*REM_T*MAR_MPS);M.ox=(X-PC.x0)*GM*XS;M.oz=pcZ(o)-Zo;M.p0.x-=M.ox;M.p0.z-=M.oz;M.off=new THREE.Vector3((sy?sy.x:0)-M.ox,0,-M.oz);PC.mg=M;C3.wk.length=0}
  PC.anelM0=P.rem;PC.dicas++;try{localStorage.setItem('haoleDicaPico',PC.dicas)}catch(e){}
  rumble(80,0.3);return r};
PC.sai=function(){PC.on=false;PC.mg=null;PC.res=null;PC.fim=0;mode='result';pcCls(false);pcVis(true);pcAnelFim();if(typeof posaEspera==='function')posaEspera(0,0);if(P){P.state='ride';P.y=TROUGH-60}$('pop').style.opacity=0;popT=0};
// sair no meio (cartão de pausa, em menu.js): vale no pico e surfando. A sessão ou a bateria é descartada. Jogo livre volta pra escolha de pico; bateria com pico volta pro mapa; sem pico, pro menu.
// Em bateria de evento da carreira quem avisa que ela será descartada é o cartão de pausa. O evento continua na mesma fase: dá pra tentar de novo pelo mapa.
PC.sair=function(){const livre=LIVRE.on;PC.sai();if(livre){abrirLivre();return}
  if(typeof CAR!=='undefined')CAR.ctx=null;heat={wave:0,scores:[],rival:0,riv:null};save();if(PICO_ATUAL&&typeof abrirMapa==='function')abrirMapa();else toMenu()};
// pollPad (jogo.js) chama isto no botão Start do controle. Quem cuida do Start agora é a pausa (pausaPad, em menu.js), então aqui não faz nada
PC.pedeSair=function(){};

// ----- relógio da tela do pico (o laço do menu.js chama com segundos de jogo)
PC.tick=function(dt){pcTick(dt);if(typeof HK!=='undefined')HK.emit('quadro',{dt,modo:mode});if(typeof hkModo==='function')hkModo()};
function pcTick(dt){t+=dt;MAR.tick(dt);P.x=camX=PC.x0;
  if(popT>0){popT-=dt;if(popT<=0){$('pop').style.opacity=0;pcDica()}}
  if(PC.fim>0){PC.fim-=dt;if(PC.fim<=0){PC.fim=0;mode='result';pcCls(false);finishHeat()}return}
  if(PC.res){const o=MAR.ondas.find(q=>q.id===PC.res.id);if(!o)PC.res=null;
    else if(o.chega<=PCK.ESPERA_MAX){const x=PC.res.x,r=PC.escolhe(o.id,x);if(!r.ok){PC.res=null;pcNao(innerWidth/2,innerHeight*0.45)}return}}
  pcCursor(dt)};
// onda que ainda dá pra escolher: não passou do surfista, não acabou e já dá pra ver
function pcServe(o){return o.fase!=='espuma'&&o.fase!=='passou'&&pcZ(o)<-5*pcEsc()&&C3.cam.position.z-pcZ(o)<215}
// o ponto do drop que sai do toque (null = não dá): a conta é da onda, em MAR.ponto (jogo.js)
function pcPonto(o,X){return MAR.ponto(o.id,X)}
PC.vai=function(o,X){const x=o&&pcServe(o)?pcPonto(o,X):null;if(x===null)return{ok:false};
  if(o.chega>PCK.ESPERA_MAX){PC.res={id:o.id,x};PC.cur.on=false;rumble(50,0.2);pcDica();return{ok:true,guardada:true,x}}
  return PC.escolhe(o.id,x)};
// ponto da tela -> (onda, X): cruza o raio do toque com o plano em pé de cada linha de onda e fica com a mais perto do dedo
PC.acha=function(px,py){const cam=C3.cam;cam.updateMatrixWorld();const d=_pv.set(px/innerWidth*2-1,1-py/innerHeight*2,0.5).unproject(cam).sub(cam.position).normalize(),c=cam.position,fol=matchMedia('(pointer:coarse)').matches?30:20;let m=null,bm=fol;
  for(const o of[...MAR.ondas].sort((a,b)=>pcZ(b)-pcZ(a))){if(!pcServe(o))continue;const h=pcAltura(o),z=pcZ(o)-0.3*h*o.forma(),k=(z-c.z)/d.z;if(!(k>0))continue;
    const X=PC.x0+(c.x+d.x*k)/(GM*XS),y=c.y+d.y*k;if(X<o.fimEsq||X>o.fimDir)continue;const H=pcCrista(o,X).h*h;if(H<0.05)continue;
    const ppm=innerHeight/(2*k*Math.tan(cam.fov*Math.PI/360)),dy=(y>H?y-H:y<0?-y:0)*ppm;if(dy<bm-0.01){bm=dy;m={o,X};if(dy===0)break}}
  return m};
PC.toque=function(px,py){if(mode!=='pico'||PC.fim||PC.mg&&PC.mg.k<0.5)return{ok:false};PC.cur.on=false;const a=PC.acha(px,py),r=a?PC.vai(a.o,a.X):{ok:false};if(!r.ok)pcNao(px,py);return r};

// ----- entrada: toque e mouse (soltar sem arrastar = escolher; arrastar = olhar pros lados), teclado e controle
cv.addEventListener('pointerdown',e=>{if(mode==='pico')PC.down={x:e.clientX,y:e.clientY,p:PC.pan,m:0};else if(mode==='play'&&P&&P.state==='remada')PC.desl={y:e.clientY};});
cv.addEventListener('pointermove',e=>{const D=PC.down;if(D&&mode==='pico'){const dx=e.clientX-D.x;D.m=Math.max(D.m,Math.hypot(dx,e.clientY-D.y));if(D.m>14&&!PC.fim){const lz=2*(C3.cam.position.z+PCK.ZB*pcEsc())*Math.tan(PCK.FOV*Math.PI/360)*C3.cam.aspect;PC.pan=clamp(D.p-dx/innerWidth*lz,-PCK.PAN,PCK.PAN)}}
  if(PC.desl&&mode==='play'&&P.state==='remada'&&P.rem<REM_PREP&&e.clientY-PC.desl.y>70){PC.desl=null;PC.desiste()}});
cv.addEventListener('pointerup',e=>{const D=PC.down;PC.down=null;PC.desl=null;if(D&&mode==='pico'&&D.m<=14)PC.toque(e.clientX,e.clientY)});
cv.addEventListener('pointercancel',()=>{PC.down=null;PC.desl=null});
addEventListener('keydown',e=>{if(PC.auto||e.repeat)return;const k=e.key.toLowerCase();
  if(mode==='pico'){if(k===' '||k==='enter'){e.preventDefault();PC.confirma()}}});   // Esc e P abrem a pausa (menu.js)
const pcLista=()=>MAR.ondas.filter(pcServe).sort((a,b)=>pcZ(b)-pcZ(a));
// marcador do teclado e do controle: anda ao longo da onda; cima e baixo trocam de onda
function pcCursor(dt){const C=PC.cur,L=pcLista(),ex=(K('arrowright','d')?1:0)-(K('arrowleft','a')?1:0)||GP.lx,ey=(K('arrowdown','s')?1:0)-(K('arrowup','w')?1:0)||(Math.abs(GP.ly)>0.5?Math.sign(GP.ly):0);
  if(PC.fim||!(ex||ey||C.on))return;
  if(ex||ey){if(!C.on){C.on=true;C.ey=ey;C.id=0;PC.res=null}}
  if(!L.length){C.id=0;return}
  let i=L.findIndex(o=>o.id===C.id);if(i<0){i=0;C.id=L[0].id;pcPadrao(L[0])}
  if(ey&&ey!==C.ey){i=clamp(i-ey,0,L.length-1);if(L[i].id!==C.id){C.id=L[i].id;pcPadrao(L[i])}}C.ey=ey;
  const o=L[i];C.v=ex?Math.min(1,(C.v||0)+dt*2.5):0;C.x=clamp(C.x+ex*(260+620*C.v)*dt,o.fimEsq,o.fimDir);
  // perto da borda da tela a vista acompanha
  if(ex){const zm=(C3.cam.position.z-pcZ(o))*Math.tan(PCK.FOV*Math.PI/360)*C3.cam.aspect*0.8,xm=(C.x-PC.x0)*GM*XS;PC.pan=clamp(PC.pan,xm-zm,xm+zm);PC.pan=clamp(PC.pan,-PCK.PAN,PCK.PAN);C.x=PC.x0+clamp(xm,PC.pan-zm*1.1,PC.pan+zm*1.1)/(GM*XS)}}
// ponto de partida do marcador: no ombro bom, um pouco à frente da espuma
function pcPadrao(o){const s=o.pr.ladoPico||(PC.cur.x<o.xp?-1:1),r=MAR.avalia(o.id,o.xp+s*30);PC.cur.x=o.xp+s*((r.min||o.lados[s].w0+20)+o.face*0.55)}
PC.confirma=function(){if(typeof PAUSA!=='undefined'&&PAUSA.on)return;if(mode!=='pico'||PC.fim||PC.mg&&PC.mg.k<0.5)return;const C=PC.cur,o=C.on?MAR.ondas.find(q=>q.id===C.id):null;
  if(!o){const L=pcLista();C.on=true;PC.res=null;C.id=L.length?L[0].id:0;if(L.length)pcPadrao(L[0]);return}   // primeira vez: só mostra o marcador
  const m=PC.miraXY,r=PC.vai(o,C.x);if(!r.ok&&m)pcNao(m.x,m.y)};

// ----- avisos na tela
// marcador (teclado, controle) ou onda já escolhida que ainda está longe: um alvo fino em cima da crista
function pcMira(){const el=$('pcMira'),C=PC.cur,q=PC.res||(C.on&&C.id?C:null),o=q&&MAR.ondas.find(w=>w.id===q.id);PC.miraXY=null;
  if(!o||PC.fim||!pcServe(o)){if(PC.mOn){PC.mOn=0;el.classList.remove('on')}return}
  const H=pcCrista(o,q.x).h*pcAltura(o);_a.set((q.x-PC.x0)*GM*XS,H*0.7,pcZ(o)-0.2*H).project(C3.cam);const x=(_a.x+1)/2*innerWidth,y=(1-_a.y)/2*innerHeight;PC.miraXY={x,y};
  if(!PC.mOn){PC.mOn=1;el.classList.add('on')}el.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';
  const mau=!PC.res&&pcPonto(o,q.x)===null;if(mau!==PC.mMau){PC.mMau=mau;el.classList.toggle('mau',mau)}
  const tx=PC.res?'Vem nessa · '+Math.max(0,Math.ceil(o.chega))+' s':'';if(tx!==PC.mTx){PC.mTx=tx;$('pcMiraT').textContent=tx}}
let _naoT=0;
function pcNao(x,y){const e=$('pcNao');e.style.left=x+'px';e.style.top=y+'px';e.classList.remove('on');void e.offsetWidth;e.classList.add('on');clearTimeout(_naoT);_naoT=setTimeout(()=>e.classList.remove('on'),720);rumble(60,0.2)}
function pcDica(){$('pcDica').classList.toggle('on',PC.dicas<4&&!PC.res&&!PC.fim&&popT<=0)}
// melhores ondas da sessão (jogo livre) ou as ondas desta bateria
function pcNotas(){const a=heat.scores,L=LIVRE.on?(typeof melhoresOndas==='function'?melhoresOndas(5):a.filter(x=>x>=0.3).sort((x,y)=>y-x).slice(0,5)):a,e=$('pcNotas');e.classList.toggle('on',L.length>0);e.innerHTML='';if(!L.length)return;
  const i=document.createElement('i');i.textContent=LIVRE.on?'Melhores':'Suas ondas';e.appendChild(i);const mx=Math.max(...L);for(const x of L){const b=document.createElement('b');b.textContent=x.toFixed(1);if(x===mx)b.className='m';e.appendChild(b)}}
// ----- anel de espera: o ponteiro anda até a faixa; as fases são espera, prepara e agora
const ANEL={g:270,on:false,fase:'',tim:0};
PC.anel=function(on,m){const e=$('anel');on=!!on&&P&&P.state==='remada';document.body.classList.toggle('remando',on);
  posaEspera(on?1-pcSuave((P.vezT||0)/0.7):0);   // ele deita na prancha e começa a remar
 
  if(!on){if(ANEL.on){ANEL.on=false;e.classList.remove('on');$('bDesiste').classList.remove('on')}return}
  if(ANEL.res&&P.vezT<0.05){ANEL.res=0;e.classList.remove('res','bom','meio','ruim')}
  if(ANEL.res)return;
  const m0=Math.min(PC.anelM0===undefined?0:PC.anelM0,REM_PREP),mm=P.rem,ang2=v=>clamp((v-m0)/(1.0-m0),0,1)*ANEL.g;
  if(!ANEL.on||ANEL.m0!==m0){ANEL.on=true;ANEL.m0=m0;e.classList.add('on');$('bDesiste').classList.add('on');const c=2*Math.PI*52,a=ang2(REM_OK[0]),b=ang2(REM_OK[1]);$('anZ').style.strokeDasharray=(b-a)/360*c+' '+c;$('anZ').style.transform='rotate('+(135+a)+'deg)'}
  $('anP').style.transform='rotate('+(135+ang2(mm)).toFixed(1)+'deg)';
  const f=mm<REM_PREP?'espera':mm<REM_OK[0]?'prepara':mm<=REM_OK[1]?'agora':'tarde';
  if(f!==ANEL.fase){ANEL.fase=f;e.dataset.fase=f;$('anT').textContent={espera:'Espera a onda',prepara:'Prepara',agora:'Agora!',tarde:'Vai, vai!'}[f];ANEL.seg=-1;if(f==='agora')rumble(60,0.5)}
  if(f==='espera'&&MAR.atual){const q=Math.max(0,Math.ceil(MAR.atual.chega));if(q!==ANEL.seg){ANEL.seg=q;$('anT').textContent='Espera · '+q+' s'}}
  if(mm>=REM_OK[0])$('bDesiste').classList.remove('on')
  };
// o anel anda junto com o surfista na tela e nunca fica menor que ele
PC.anelPos=function(){if(!ANEL.on&&!ANEL.res)return;const s=C3.tela;if(!s||!C3.surf)return;const d=C3.cam.position.distanceTo(C3.surf.position),pm=innerHeight/(2*d*Math.tan(C3.cam.fov*Math.PI/360)),D=clamp(Math.max(innerHeight*0.32,pm*3),110,innerHeight*0.62),y=clamp(s.y-pm*0.25,D/2+36,innerHeight-D/2-34);
  const e=$('anel');e.style.opacity=PC.mg&&!ANEL.res?sstep(0.4,0.75,PC.mg.k):1;e.style.width=e.style.height=D.toFixed(0)+'px';e.style.transform='translate('+(s.x-D/2).toFixed(1)+'px,'+(y-D/2).toFixed(1)+'px)'};
PC.julga=function(tx,cl){const e=$('anel');ANEL.res=1;ANEL.on=false;ANEL.fase='';e.classList.remove('bom','meio','ruim');e.classList.add('on','res',cl);$('anT').textContent='';const j=$('pcJul');j.textContent=tx;j.className='on '+cl;$('bDesiste').classList.remove('on');PC.ultimo=tx;clearTimeout(ANEL.tim);ANEL.tim=setTimeout(pcAnelFim,900)};
PC.calma=function(){const e=$('anel');e.classList.remove('calma');void e.offsetWidth;e.classList.add('calma')};
function pcAnelFim(){document.body.classList.remove('remando');ANEL.on=false;ANEL.res=0;ANEL.fase='';clearTimeout(ANEL.tim);$('pcJul').className='';$('anel').classList.remove('on','res','bom','meio','ruim','calma');$('bDesiste').classList.remove('on')}
$('bDesiste').addEventListener('click',e=>{e.currentTarget.blur();PC.desiste()});
$('bPcSair').addEventListener('click',e=>{e.currentTarget.blur();if(mode==='pico'&&!PC.fim)PC.sair()});   // botão antigo, escondido: a saída agora fica na pausa. Continua aqui porque a cena P-bateria sai por ele
