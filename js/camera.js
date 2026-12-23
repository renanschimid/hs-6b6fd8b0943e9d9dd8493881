//# camera.js · a câmera do jogo (camera) e a posição do surfista na tela (surfistaNaTela).
//# Dono: Cena. Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# Linhas do cenario.js antigo que vieram pra cá: 1408 a 1458, 1630 a 1632.
function camera(dt){
  if(C3.camFix){C3.cam.position.copy(C3.camFix.p);C3.cam.lookAt(C3.camFix.l);return}   // só pra testes
  const S=C3.surf.position,hm=FACE*GM*VY,tk=0;C3.tubeK+=(tk-C3.tubeK)*Math.min(1,dt*2.5);const k=C3.tubeK;
  // câmera de frente pra onda, na altura da crista e de longe, com lente fechada: a onda ocupa uns 40% da altura da tela
  // e o surfista fica pequeno em onda grande e grande em onda pequena. No tubo ela entra junto.
  const hl=clamp((TROUGH-lipY(P.x))*GM*VYf(),hm*0.45,hm*1.1);C3.hc=C3.hc===undefined||isNaN(C3.hc)?hm:C3.hc+(hl-C3.hc)*Math.min(1,dt*1.4);const hc=C3.hc;
  const ar=P.state==='air'?Math.max(0,S.y-hm):0,asp=Math.max(0.6,Math.min(1,C3.cam.aspect/1.6));
  // ----- enquadramento (estado próprio da câmera, zerado a cada onda nova):
  // rem = espera e remada vistas de bem longe (surfista pequeno), e a câmera aproxima no drop;
  // sec = existe uma seção pra fechar à frente: a câmera adianta mais e recua um pouco pra ela aparecer cedo.
  // Os dois andam por uma mola sem balanço (chegam suave, sem tranco e sem tremer).
  const E=C3.camE&&C3.camE.wv===WV?C3.camE:(C3.camE={wv:WV,rem:P.state==='remada'?1:0,remV:0,sec:0,secV:0,tub:0,tubV:0,sob:0,sobV:0,des:0,desV:0,vac:0,vacV:0});
  const mole=(q,alvo,w)=>{const v=q+'V';E[v]+=((alvo-E[q])*w*w-2*w*E[v])*dt;E[q]+=E[v]*dt};
  mole('rem',P.state==='remada'?clamp((0.92-(P.rem||0))/0.38,0,1):0,4.4);
  mole('sec',typeof SEC!=='undefined'&&SEC&&P.state!=='remada'&&P.state!=='wipe'&&SEC.x1>P.x?1:0,6.5);
  mole('tub',P.state==='ride'&&P.inTube?1:0,3.2);mole('vac',P.state==='wipe'?1:0,5);   // vac (rodada 5): na queda a câmera abre um pouco, pra caber o tombo, a prancha solta e a onda indo embora
  const rem=clamp(E.rem,0,1),sec=clamp(E.sec,0,1),tub=clamp(E.tub,0,1);
  // rodada 3 (Maré): câmera uns 22% mais perto em qualquer onda (era 2.25+3.15*hm). O surfista passa a ocupar perto de 32% da altura da tela em 2 pés, 15% em 6 pés e 10% em 20 pés,
  // e a onda inteira (do pé ao lip) continua cabendo. Pra não perder a leitura, ela ABRE quando há o que ler: 20% com seção à frente (era 10%) e 20% dentro do tubo (tub), onde também adianta mais pra boca aparecer.
  const base=(1.75+2.36*hm)/asp*(typeof CTRL!=='undefined'&&CTRL.cam?CTRL.cam:1),longe=base*(0.42*rem+0.2*Math.max(sec,tub)+0.34*clamp(E.vac,0,1))*(1-k);
  _a.set(S.x+MIR*lerp(hm*0.25-0.1,2.8+hm*0.3,k),lerp(hc*1.03+0.3+ar*0.22,S.y+0.35+hm*0.18,k),lerp(base+Math.max(0,S.z)*1.25+ar*0.5,S.z+0.35+hm*0.12,k));   // se ele vai pro mar aberto, a câmera recua junto (rodada 5: um pouco mais do que ele anda, pra ele não crescer na tela)
  {const zv=C3.camPos.z;C3.camPos.lerp(_a,Math.min(1,dt*2.2));if(_a.z>zv)C3.camPos.z=zv+(_a.z-zv)*Math.min(1,dt*4.5)}   // recuar é mais rápido que aproximar
  _b.set(S.x+MIR*lerp(0,-3.5,k),lerp(hc*0.4+ar*0.3,S.y+0.25+hm*0.12,k),lerp(-hm*0.3+Math.max(0,S.z-1)*0.5,S.z,k));C3.camLook.lerp(_b,Math.min(1,dt*5));
  const fv=lerp(30,52,k);if(Math.abs(C3.cam.fov-fv)>0.05){C3.cam.fov=fv;C3.cam.updateProjectionMatrix()}
  // a câmera olha ADIANTE do surfista, no sentido em que a onda corre (MIR cuida da onda de esquerda): ele fica a uns 40% da largura
  // da tela, com mais onda à frente (com seção à frente, uns 33%). O quanto adianta é uma fração da meia largura do que a tela mostra.
  const meia=(C3.camPos.z+longe-S.z)*Math.tan(fv*Math.PI/360)*C3.cam.aspect,adi=MIR*meia*lerp(lerp(0.2,0.34,sec),0.4,tub)*(1-k);
  C3.cam.position.set(C3.camPos.x+adi,C3.camPos.y,C3.camPos.z+longe);C3.cam.lookAt(_c.set(C3.camLook.x+adi,C3.camLook.y,C3.camLook.z));
  // rodada 5: o surfista NUNCA sai do quadro na vertical. Mede onde a cabeça e a prancha cairiam na tela (-1 a 1) sem correção: passando da folga, a câmera sobe (sob) ou olha mais pra baixo (des), em metros.
  // A correção entra por mola, sem tranco; se a mola atrasar e ele for encostar na borda, um limite duro garante o quadro. Na volta a mola solta devagar.
  {const vv=C3.cam.position,dx=_c.x-vv.x,dy=_c.y-vv.y,dz=_c.z-vv.z,dl=Math.hypot(dx,dy,dz),tg=Math.tan(fv*Math.PI/360),noAr=P.state==='air',qC=P.state==='wipe'&&C3.an&&C3.an.est==='wipe'?C3.quedaC:null,zS=qC?qC.z:S.z,cab=qC?qC.y+0.7:S.y+(P.state==='remada'?0.9:noAr?1.45:1.6),pes=qC?Math.max(0,qC.y-0.6):S.y-0.25;
    const fz=-dz/dl,fy=dy/dl,na=y=>{const ry=y-vv.y,rz=vv.z-zS,pr=rz*fz+ry*fy;return[(ry*fz-rz*fy)/(pr*tg),pr*tg]};   // altura na tela e metros por unidade de tela
    // antecipa: soma o quanto ele vai andar em 0,13 s, pra câmera já sair junto com o salto (sem isso ela chegava tarde e dava um tranco no limite)
    {const v=dt>0.004&&E.yS!==undefined&&!qC?clamp((S.y-E.yS)/dt,-14,14):0;E.yS=S.y;E.yV=(E.yV||0)+(v-(E.yV||0))*Math.min(1,dt*14)}
    const c=na(cab+Math.max(0,E.yV)*0.13),p2=na(pes+Math.min(0,E.yV)*0.05),c0=na(cab),p0=na(pes),jt=(v,a)=>{const e=v-a;return e<=-0.2?0:e>=0.2?e:(e+0.2)*(e+0.2)/0.8};   // joelho macio: começa a corrigir um pouco antes da folga
    const s1=jt(c[0],0.78)*c[1],s2=jt(-p2[0],0.66)*p2[1],w1=s1>E.sob?11:6,w2=s2>E.des?11:4.2;mole('sob',s1,w1);mole('des',s2,w2);
    const m1=(c0[0]-0.96)*c0[1],m2=(-p0[0]-0.95)*p0[1];if(E.sob<m1){E.sob=m1;E.sobV=Math.max(E.sobV,0)}if(E.des<m2){E.des=m2;E.desV=Math.max(E.desV,0)}
    const a=Math.max(0,E.sob)*(1-k),b=Math.max(0,E.des)*(1-k);
    if(a+b>0.001){vv.y+=a-0.35*b;vv.y=Math.max(1.1,vv.y);C3.cam.lookAt(_c.set(_c.x,_c.y+a-b*(0.35+0.65*dl/Math.max(1,vv.z-zS)),_c.z))}}
  // faixa de espuma em primeiro plano: fica no mar (correndo devagar pra praia) e some quando a câmera aproxima no drop
  if(C3.faixa){const fa=sstep(0.3,0.9,rem)*(1-k),F=C3.faixa;F.visible=fa>0.01;
    if(F.visible){const zc=C3.cam.position.z;if(!C3.faixaE||C3.faixaE.wv!==WV)C3.faixaE={wv:WV,z:zc*0.47,l:zc*0.26};const Q=C3.faixaE;Q.z+=0.35*dt;
      F.position.set(C3.cam.position.x,0.03,Q.z);F.scale.set(Math.max(60,zc*5),1,Q.l);F.material.uniforms.uA.value=fa;F.material.uniforms.uT.value=t;F.material.uniforms.uX.value=MIR*camX*GM*XS}}
  // aviso pro HUD (hudTick em jogo.js desenha a setinha): seção que vai fechar ainda FORA da tela, à frente do surfista.
  // Guarda a altura da crista na tela (0 = topo, 1 = base). Liga com folga e desliga com folga, pra não piscar na borda.
  {const q=typeof SEC!=='undefined'&&SEC&&SEC.kind==='close'&&P.state!=='remada'&&P.state!=='wipe'&&SEC.x0>P.x?SEC:null;let f=null;
    if(q){C3.cam.updateMatrixWorld();faceMundo(q.x0,TROUGH-lipY(q.x0),0,_c).project(C3.cam);if(_c.x*MIR>(C3.secFora?0.9:0.97))f={y:(1-_c.y)/2,k:q.k}}
    C3.secFora=f}
  // a "câmera do sol" acompanha o surfista (sombra nítida só perto dele)
  C3.sol.target.position.copy(S);C3.sol.position.copy(S).add(_c.set(-20,50,45));
}
// posição do surfista na tela (pra direção do toque)
function surfistaNaTela(){return C3.tela||{x:innerWidth/2,y:innerHeight/2}}

