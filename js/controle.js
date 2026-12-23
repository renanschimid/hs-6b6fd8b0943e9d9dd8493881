// Haole Simulator 3D · CONTROLE (3 de 8). Dedo, teclado e controle Xbox: o que a pessoa pediu. Quem decide o que a prancha faz com isso é a fisica.js.
// O que mora aqui: o gesto do aéreo (FLK, FL, flVel, flDedo, flDuplo, flArma), o giro (CTRL, giroIn), o freio pedido (freioPede), o controle Xbox (GP, pollPad, rumble),
// o giro no ar (airSpin), o toque do drop (remTap, tocarDrop) e os ajustes do cartão "Como jogar" (SENS, ctrlUI).
// Os avisos de tecla e de toque ficam na mesma ordem em que eram registrados no jogo.js (primeiro o da entrada, depois o do drop).

// ----- rodada 4
// FLK, aéreo por gesto: um arrasto rápido no sentido de SUBIR arma o aéreo e a prancha segue sozinha até passar do lip, mesmo com o dedo solto.
// jan: janela (s) em que a velocidade do dedo é medida. dist: distância mínima do arrasto e vel, velF: velocidade mínima e a do gesto mais forte, tudo em "cursos do dedo" (o curso é a distância que dá a curva máxima; por segundo no caso da velocidade).
// val: por quanto tempo (s) o gesto feito um pouco cedo ainda vale. meio: até que altura da parede arma (0 = lip, 1 = pé). smin: velocidade mínima da prancha. rampa: ângulo da subida. max: desiste depois desse tempo (s). duplo: intervalo (ms) do toque duplo no teclado e no controle.
// Rodada 5: T0, T1, T2 = segundos entre armar e sair do lip com a prancha perto do lip, em "meio" da parede e no pé (o gesto leva a prancha até o lip nesse tempo; não espera mais ela subir com a própria velocidade).
// segS, segA: sem gesto só decola quem está no teclado ou no controle SEGURANDO pra cima, com pelo menos essa fração da velocidade máxima e com a prancha empinada (seno do ângulo). No toque, sem gesto não voa.
const FLK={T0:0.11,T1:0.21,T2:0.6,segS:0.74,segA:0.8,jan:0.16,dist:0.5,vel:9,velF:20,val:0.4,meio:0.52,smin:150,rampa:-1.2,max:1.5,duplo:270};

// ----- entrada
addEventListener('keydown',e=>{if(!e.repeat&&(e.key==='ArrowUp'||e.key.toLowerCase()==='w'))flDuplo(e.timeStamp);keys[e.key.toLowerCase()]=true;if(e.key===' '||e.key==='Enter'){const b=document.querySelector('.card.on button');if(b){e.preventDefault();b.click()}}if(e.key.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});
// toque/mouse: guardamos a posição na tela; a direção é medida a partir do surfista projetado (cenario.js: surfistaNaTela)
cv.addEventListener('pointerdown',e=>{ptr.on=true;ptr.cx=e.clientX;ptr.cy=e.clientY;ptr.y0=e.clientY;ptr.x0=e.clientX;flDedo(e,true);if(e.pointerType==='touch')document.body.classList.add('toque');cv.setPointerCapture?.(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(ptr.on||e.pointerType==='mouse'&&e.buttons){ptr.cx=e.clientX;ptr.cy=e.clientY;flDedo(e)}});
for(const ev of['pointerup','pointercancel'])cv.addEventListener(ev,e=>{if(ev==='pointerup'&&ptr.on&&e)flDedo(e);ptr.on=false});
// ----- gesto do aéreo (rodada 4). FL.h: posições recentes do dedo {t (s), x, y}. FL.p: gesto feito e ainda não usado {f: força de 0 a 1, t: hora}. Quem usa é flArma, no update.
const FL={h:[],p:null,up:-1e9,pad:false};
// curso do dedo pra medir o gesto: o mesmo da curva, com a sensibilidade pesando um pouco menos (senão na baixa o gesto não caberia na tela)
function flCurso(){return Math.max(64,H<500?H*0.32:160+(H-500)*0.16)/Math.pow(CTRL.sens,0.7)}
// velocidade do dedo no sentido de subir, nos últimos "jan" segundos, em cursos por segundo (0 se o arrasto foi curto demais ou de lado)
function flVel(jan,dmin){const h=FL.h,n=h.length;if(n<2)return 0;const b=h[n-1],R=flCurso(),sg=CTRL.inv?1:-1;let m=0;
  for(let i=n-2;i>=0;i--){let a=h[i],dt=b.t-a.t,fim=false;
    if(dt>jan){const q=h[i+1],vao=q.t-a.t,k=vao>0.05?0:clamp((b.t-jan-a.t)/Math.max(1e-4,vao),0,1);a={x:lerp(a.x,q.x,k),y:lerp(a.y,q.y,k)};dt=jan;fim=true}   // dedo parado não manda evento: vão grande quer dizer que ele estava parado ali
    const c0=ptr.y0===undefined?a.y:ptr.y0,ya=(a.y-c0)*sg,yb=(b.y-c0)*sg,dy=yb-ya-0.75*Math.max(0,Math.min(yb,0)-ya);   // rodada 5: a parte do arrasto que só desfaz a curva pro outro lado conta 1/4 (voltar o dedo depressa não é gesto)
    if(dy>=dmin*R&&dy>Math.abs(b.x-a.x)*0.8)m=Math.max(m,dy/R/Math.max(0.035,dt));if(fim)break}
  return m}
function flDedo(e,ini){const h=FL.h,tm=(e.timeStamp||performance.now())/1000;if(ini)h.length=0;h.push({t:tm,x:e.clientX,y:e.clientY});while(h.length>40)h.shift();
  if(ini||mode!=='play'||!P||P.state!=='ride')return;const v=flVel(FLK.jan,FLK.dist);if(v<FLK.vel)return;
  const f=clamp((v-FLK.vel)/(FLK.velF-FLK.vel),0,1);if(P.fk)P.fk.f=Math.max(P.fk.f,f);else FL.p={f:FL.p?Math.max(FL.p.f,f):f,t:t,dedo:true}}
// teclado e controle: dois toques rápidos pra subir valem como um gesto médio
function flDuplo(ms){const q=ms===undefined?performance.now():ms;if(q-FL.up<FLK.duplo&&mode==='play'&&P&&P.state==='ride')FL.p={f:0.5,t:t};FL.up=q}
// decide se o gesto arma o aéreo. h: altura na parede (0 = lip). g: comando de agora (virar pra baixo depois do gesto cancela: vira batida)
function flArma(h,g,dt){if(FL.p&&(t<FL.p.t||t-FL.p.t>FLK.val*TS))FL.p=null;
  if(P.fk){P.fk.t+=dt;if(g>0.3||P.fk.t>FLK.max*TS||P.tuS>0)P.fk=null}
  // rodada 5: arma na hora, em qualquer altura da parede (P.fk aparece no mesmo quadro: é o sinal de "armado"). T = tempo até o lip; de baixo demora mais porque ele sobe de verdade
  else if(FL.p&&!(P.tuS>0)&&P.y<TROUGH+FACE*0.05&&P.s>FLK.smin*KV&&Math.cos(P.th)>-0.2){P.fk={f:FL.p.f,t:0,dedo:FL.p.dedo,h0:h,T:TS*(h<FLK.meio?lerp(FLK.T0,FLK.T1,clamp(h/FLK.meio,0,1)):lerp(FLK.T1,FLK.T2,clamp((h-FLK.meio)/(1-FLK.meio),0,1)))};FL.p=null;P.vt=0;rumble(50,0.3)}
  return P.fk}
function ptrRel(){const s=typeof surfistaNaTela==='function'?surfistaNaTela():{x:W/2,y:H/2};return{dx:(ptr.cx-s.x)*MIR,dy:ptr.cy-s.y}}
const K=(...k)=>k.some(x=>keys[x]);
// ----- controle de giro (como nos jogos de surf de celular): deslizar o dedo pra cima/baixo em qualquer lugar gira a prancha;
// quanto mais longe do ponto onde o dedo encostou, mais rápido gira. Teclado: ↑/W e ↓/S. Controle: analógico pra cima/baixo.
// inv: no toque, deslizar pra BAIXO faz a prancha subir a onda (padrão). Teclado e controle não invertem.
const CTRL={inv:true,sens:1,cam:1};try{Object.assign(CTRL,JSON.parse(localStorage.getItem('haoleCtrl2')||'{}'))}catch(e){}
let kHold=0,_giU=9;
function giroIn(dt){let g=0;const U=K('arrowup','w'),D=K('arrowdown','s');
  if(U!==D){kHold=Math.min(1,kHold+dt/0.2);g=(D?1:-1)*(0.45+0.4*kHold)}
  else{kHold=0;
    if(Math.abs(GP.ly)>0.01)g=GP.ly;
    else if(ptr.on&&ptr.y0!==undefined){const R=Math.max(64,H*0.32)/CTRL.sens,dy=ptr.cy-ptr.y0;   // curso do dedo pra curva máxima (o dobro de antes: metade da sensibilidade)
      if(dy>R)ptr.y0=ptr.cy-R;else if(dy<-R)ptr.y0=ptr.cy+R;      // passou do fim de curso: o centro vem junto (inverter responde na hora)
      g=clamp((ptr.cy-ptr.y0)/R,-1,1);g=Math.sign(g)*Math.pow(Math.abs(g),1.2);if(CTRL.inv)g=-g}}
  if(P)P.g=g;
  if(Math.abs(g-_giU)>0.02){_giU=g;const el=$('giI');if(el)el.style.top=(50+g*50)+'%'}
  return g}
// freio (rodada 5): devolve quanto a pessoa está pedindo de freio, de 0 a 1. "Pra trás" é sempre o lado da espuma na tela (esquerda na onda de direita, direita na de esquerda)
function freioPede(){if(MIR>0?K('arrowleft','a'):K('arrowright','d'))return 1;
  let u=GP.lt||0;const tras=-GP.lx*MIR;if(tras>0.3&&tras>Math.abs(GP.ly)*0.8)u=Math.max(u,clamp((tras-0.3)/0.6,0,1));
  if(ptr.on&&ptr.x0!==undefined&&ptr.y0!==undefined){const R=Math.max(64,H*0.32)/CTRL.sens;let fx=(ptr.cx-ptr.x0)*MIR/R;
    if(fx>0.1){fx=0.1;ptr.x0=ptr.cx-fx*R*MIR}else if(fx<-1.1){fx=-1.1;ptr.x0=ptr.cx-fx*R*MIR}   // o centro acompanha o dedo: arrastar de volta solta na hora
    u=Math.max(u,clamp((-fx-FRE.morto-FRE.vert*Math.abs(ptr.cy-ptr.y0)/R)/0.6,0,1))}
  return u}
// ----- controle Xbox (Gamepad API, layout padrão)
const GP={on:false,lx:0,ly:0,rt:0,lb:false,rb:false,prev:[],sa:undefined,dRot:0,rotBuf:0,rotT:9};
// Giro do analógico esquerdo pro aéreo: uma volta no L ≈ um 360 (histerese na borda, ignora tremidas e saltos)
const STICK_IN=0.6,STICK_OUT=0.4,STICK_STEP=0.05,STICK_JUMP=1.3;
function trackStickRotation(ax,ay){
  GP.dRot=0;const mag=Math.hypot(ax,ay);
  if(mag<(GP.sa===undefined?STICK_IN:STICK_OUT)){GP.sa=undefined;return}
  const a=Math.atan2(ay,ax);
  if(GP.sa===undefined){GP.sa=a;return}
  const d=ang(GP.sa,a);
  if(Math.abs(d)>STICK_JUMP){GP.sa=a;return}
  if(Math.abs(d)<STICK_STEP)return;
  GP.dRot=d;GP.sa=a;GP.rotT=0;
  GP.rotBuf=clamp(GP.rotBuf+d,-TAU*1.25,TAU*1.25);
}
function pollPad(){
  let g=null;try{for(const p of navigator.getGamepads?navigator.getGamepads():[])if(p&&p.connected){g=p;break}}catch(e){}
  GP.on=!!g;$('pad').classList.toggle('on',GP.on);document.body.classList.toggle('haspad',GP.on);
  if(!g){GP.lx=GP.ly=GP.rt=GP.lt=0;GP.lb=GP.rb=false;GP.sa=undefined;GP.dRot=0;return}
  const b=i=>!!(g.buttons[i]&&g.buttons[i].pressed),dz=v=>Math.abs(v)<0.28?0:v;
  let lx=dz(g.axes[0]||0),ly=dz(g.axes[1]||0);
  if(b(14))lx=-1;if(b(15))lx=1;if(b(12))ly=-1;if(b(13))ly=1;
  trackStickRotation(MIR*(g.axes[0]||0),g.axes[1]||0);
  {const u=ly<-0.6;if(u&&!FL.pad)flDuplo();FL.pad=u||FL.pad&&ly<-0.3}
  GP.lx=lx;GP.ly=ly;GP.rt=g.buttons[7]?g.buttons[7].value:0;GP.lt=g.buttons[6]?g.buttons[6].value:0;GP.lb=b(4);GP.rb=b(5);
  const down=[b(0),b(9),b(12),b(13),b(14),b(15),b(4),b(5),b(1)];
  if(down[0]&&!GP.prev[0]){if(mode==='pico')PC.confirma();else tocarDrop()}
  if(down[8]&&!GP.prev[8]&&mode==='play'&&!PC.auto)PC.desiste();
  if(down[1]&&!GP.prev[1]&&mode==='pico')PC.pedeSair();
  const card=document.querySelector('.card.on');
  down.forEach((d,i)=>{if(!d||GP.prev[i]||!card)return;
    if(i<2){const ae=document.activeElement;const btn=i===0&&ae&&ae.tagName==='BUTTON'&&card.contains(ae)?ae:card.querySelector('.main');(btn||card.querySelector('button')).click()}
    else if(i<6)navPad([0,0,-1,1][i-2],[-1,1,0,0][i-2]);
    else if(i<8&&card.id==='cChar'){const k=Object.keys(TABS);tab=k[(k.indexOf(tab)+(i===7?1:-1)+k.length)%k.length];renderChar();focusFirst()}
    else if(i===8&&card.id==='cChar'&&typeof LV_VOLTA!=='undefined'&&LV_VOLTA){LV_VOLTA=false;abrirLivre()}
    else if(i===8&&(card.id==='cChar'||card.id==='cHelp'||card.id==='cLivre'))toMenu();});
  GP.prev=down;GP.pad=g;
}
function rumble(ms,str){try{const a=GP.pad&&GP.pad.vibrationActuator;if(a&&a.playEffect)a.playEffect('dual-rumble',{duration:ms,strongMagnitude:str,weakMagnitude:str*0.6})}catch(e){}}
addEventListener('gamepadconnected',()=>pollPad());addEventListener('gamepaddisconnected',()=>pollPad());

function inputTarget(){
  const L=K('arrowleft','a'),R=K('arrowright','d'),U=K('arrowup','w'),D=K('arrowdown','s');
  if(L||R||U||D){const dx=R?MIR:L?-MIR:(Math.cos(P.th)>=0?1:-1);const dy=U?-1:D?1:0;return Math.atan2(dy*0.95,dx)}
  if(GP.lx||GP.ly)return Math.atan2(GP.ly,GP.lx*MIR);
  if(ptr.on){const r=ptrRel();if(r.dx*r.dx+r.dy*r.dy>900)return Math.atan2(r.dy,r.dx)}
  return null;
}
// giro "segurando": → / D / RB / toque à direita do surfista = horário; ← / A / LB / toque à esquerda = anti-horário
function spinInput(){
  if(K('arrowright','d'))return MIR;if(K('arrowleft','a'))return -MIR;
  if(GP.rb)return MIR;if(GP.lb)return -MIR;
  if(ptr.on){const r=ptrRel();if(Math.abs(r.dx)>55)return r.dx>0?1:-1}
  return 0;
}
function airSpin(dt,bd){
  // no ar o mesmo controle gira a prancha. A direção que já vinha apertada na decolagem não conta:
  // só gira se soltar e apertar de novo (ou inverter), pra sair aéreo reto sem querer girar.
  // saiu pelo gesto: enquanto o dedo ainda está terminando o arrasto, o centro anda junto (o próprio gesto não gira a prancha); parou, dali em diante arrastar gira
  if(P.fkA){if(ptr.on&&P.airT<0.25&&performance.now()/1000-FL.h[FL.h.length-1].t<0.05&&flVel(0.05,0.05)>2.5){ptr.y0=ptr.cy;ptr.x0=ptr.cx}else P.fkA=false}
  let g=giroIn(dt);if(P.trava){if(Math.abs(g)>0.2&&Math.sign(g)===P.trava)g=0;else P.trava=0}
  if(ptr.on&&ptr.x0!==undefined){const R=Math.max(64,H*0.32)/CTRL.sens,gx=(ptr.cx-ptr.x0)*MIR/R;if(Math.abs(gx)>0.35&&Math.abs(gx)*R>Math.abs(ptr.cy-ptr.y0))g=clamp(gx*1.2,-1,1)}   // dedo de lado também gira, pro lado em que ele foi
  if(GP.rb)g=1;else if(GP.lb)g=-1;
  return{d:g*spinMax(bd)*0.66*dt,active:Math.abs(g)>0.15}}   // giro mais lento: um 360 pede um aéreo de verdade


let remTap=false;

function tocarDrop(){if(mode==='play'&&P&&P.state==='remada')remTap=true}
addEventListener('keydown',e=>{if(!e.repeat&&[' ','enter','arrowdown','s'].includes(e.key.toLowerCase()))tocarDrop()});
cv.addEventListener('pointerdown',tocarDrop);

// ----- ajustes do controle (cartão "Como jogar")
const SENS=[0.5,0.75,1,1.4,2];
// no botão do menu o texto da sensibilidade é curto, pra caber no celular deitado; em "Como jogar" vai o texto inteiro
function ctrlUI(){const a=$('bInv'),b=$('bSens'),k=$('bCam');if(k)k.textContent='Câmera: '+(CTRL.cam<0.9?'perto (atleta maior)':'longe');if(a)a.textContent='Deslizar pra baixo: '+(CTRL.inv?'sobe a onda':'desce a onda');
  const ns=SENS.indexOf(CTRL.sens),nv=['muito baixa','baixa','média','alta','muito alta'][ns<0?2:ns],tx='Sensibilidade do toque: '+nv;if(b)b.textContent=tx;const bm=$('bSensM');if(bm){bm.textContent='Sensibilidade: '+nv;bm.title=tx;bm.setAttribute('aria-label',tx)}try{localStorage.setItem('haoleCtrl2',JSON.stringify(CTRL))}catch(e){}}
{const a=$('bInv'),b=$('bSens');if(a)a.addEventListener('click',()=>{CTRL.inv=!CTRL.inv;ctrlUI()});
  {const k=$('bCam');if(k)k.addEventListener('click',()=>{CTRL.cam=CTRL.cam<0.9?1:0.62;ctrlUI()})}
  const giraSens=()=>{const i=SENS.indexOf(CTRL.sens);CTRL.sens=SENS[((i<0?2:i)+1)%SENS.length];ctrlUI()};if(b)b.addEventListener('click',giraSens);{const bm=$('bSensM');if(bm)bm.addEventListener('click',giraSens)}ctrlUI()}
