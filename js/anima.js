//# anima.js · a animação: flutuação da prancha (flutuaPrancha), quedas (tombaCorpo, soltaPrancha), molas, eventos de manobra (animaEvento) e animaSurfista.
//# Dono: Tinoco. Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# Roda ao carregar: embrulha a função add do jogo.js pra avisar a animação a cada manobra. Por isso carrega depois do jogo.js.
//# Linhas do cenario.js antigo que vieram pra cá: 1212 a 1407.
// ----- FLUTUAÇÃO (rodada 3): a prancha é um corpo que boia e pesa, não um adesivo na superfície. Ela tem folgas em relação à água, cada uma com mola e amortecimento:
// fh altura (afunda e sobe), fp bico (rabeta afunda, bico levanta), fb borda (balanço de lado) e fg giro (a prancha vira embaixo dos pés antes do corpo).
// O volume da prancha manda (dado f de flutuação): long e fish boiam mais alto e reagem devagar; pranchinha e gun afundam mais e reagem rápido.
// Só desenho: a física do jogo não muda. Medidas do quadro ficam em C3.flut (afunda em cm, bico, borda e giro em graus).
const _qF=new THREE.Quaternion(),_vF=new THREE.Vector3(),_vG=new THREE.Vector3();
function volPrancha(){const b=typeof BD==='function'?BD():null;return clamp(((b&&b.f)||4)-3,0,7)/7}   // 0: gun e step-up; 0,14: pranchinha; 0,7: fish; 1: long
function remS(){return P.state==='remada'||P.state==='espera'}
// ESPERA: quanto ele está sentado esperando (1) ou deitado remando (0). Vale em P.state 'remada' (C3.esperaPose) e num estado 'espera' (sentado se ninguém disser outra coisa)
function esperaK(){return clamp(P.state==='espera'?(C3.esperaPose===undefined?1:C3.esperaPose):P.state==='remada'?(C3.esperaPose||0):0,0,1)}
function posaEspera(k,th){C3.esperaPose=clamp(k||0,0,1);if(th!==undefined)C3.esperaTh=th}   // k: 1 sentado, 0 deitado; th: giro extra da prancha enquanto sentado (3.14 = de frente pro mar)
function flutuaPrancha(A,dt,air,o){const S=C3.surf,p=C3.p,b=typeof BD==='function'?BD():null,L=(b&&b.lm)||1.83,vol=volPrancha(),s=p.s,f=basePrancha(p).f,est=P.state,rem=remS(),sen=esperaK(),ride=est==='ride';
  if(A.fh===undefined||!isFinite(A.fh+A.fp+A.fb+A.fg+A.fhV+A.fpV+A.fbV+A.fgV+A.gl+A.glV+A.fhc+A.fhcV+A.yr+A.ac)){A.fh=A.fp=A.fb=A.fg=A.fhV=A.fpV=A.fbV=A.fgV=A.fhc=A.fhcV=A.gl=A.glV=A.yr=A.ac=A.pivK=A.fo=A.fgAnt=0;A.sP=P.s;A.q0=null}
  // quanto a prancha girou pela física desde o quadro passado, em volta do próprio "pra cima" (é o que o corpo vai seguir com atraso)
  let dy=0;if(A.q0){_vF.set(1,0,0).applyQuaternion(S.quaternion).applyQuaternion(_qF.copy(A.q0).invert());dy=Math.atan2(-_vF.z,_vF.x);if(Math.abs(dy)>0.8)dy=0}else A.q0=new THREE.Quaternion();
  A.q0.copy(S.quaternion);
  if(dt>0.004){A.yr+=(clamp(dy/dt,-9,9)-A.yr)*Math.min(1,dt*16);A.ac+=(clamp((P.s-A.sP)/dt/(500*KV),-3,3)-A.ac)*Math.min(1,dt*7);A.sP=P.s}
  const vel=o.vel,plan=sstep(0.28,0.7,vel);A.fo+=dt*(1+1.8*vel);A.pivK=Math.max(0,(A.pivK||0)-dt/0.45);
  // marola: a água nunca está lisa; a prancha balança de leve o tempo todo (menos quando plana rápido)
  const w=A.fo,oh=Math.sin(w*5.3)+0.6*Math.sin(w*8.9+1.3),op=Math.sin(w*4.1+0.7)+0.5*Math.sin(w*7.7),ob=Math.sin(w*3.7+2)+0.5*Math.sin(w*9.1+0.4),chop=1-0.45*plan;
  let aH=0,aP=0,aB=0,aG=0,wh=lerp(17,9.5,vol),wp=lerp(15,8.5,vol),zh=0.42,zp=0.5,wg=24;
  if(ride||rem){
    // surfando: devagar a rabeta afunda e o bico aparece; em velocidade ela plana mais alta e reta; na cavada e na freada o bico levanta; na curva forte ela afunda com a força
    aH=lerp(-0.075+0.05*vol,0.012+0.022*vol,plan)-0.04*o.forte*(1-0.5*vol)+0.014*chop*oh;
    aP=(0.2*sstep(0.5,0.15,vel)+0.17*o.cav+0.07*o.vira*(1-o.baixo)+clamp(-A.ac*0.22,0,0.2))*(1-0.4*vol)+0.02*chop*op;
    aB=0.03*chop*ob;aG=clamp(A.yr*0.055,-0.4,0.4)*sstep(1.2,3.5,Math.abs(A.yr));
    // deitado remando (e no começo da levantada): a prancha quase some embaixo do corpo e balança a cada braçada
    const dei=rem?1:A.pop<1?1-sstep(0.25,0.9,A.pop):0;
    if(dei>0){const fa=t*6.2;aH=lerp(aH,-0.035-0.03*(1-vol)+0.01*oh+0.008*Math.sin(2*fa),dei);aP=lerp(aP,0.035+0.02*op,dei);aB=lerp(aB,0.05*Math.sin(fa)+0.02*ob,dei);aG=lerp(aG,0.035*Math.sin(fa+0.6),dei);wg=lerp(wg,9,dei)}
    // sentado esperando: a rabeta afunda com o peso, só a frente da prancha aparece apontando pra cima, e tudo balança devagar
    if(sen>0){aH=lerp(aH,-0.31+0.06*vol+0.03*Math.sin(t*1.5)+0.012*Math.sin(t*2.3+1),sen);aP=lerp(aP,0.62-0.14*vol+0.045*Math.sin(t*1.5+1.2),sen);aB=lerp(aB,0.05*Math.sin(t*1.1)+0.02*Math.sin(t*2.7),sen);aG=lerp(aG,0.04*Math.sin(t*0.7),sen);wh=lerp(wh,6,sen);wp=lerp(wp,6,sen);zh=lerp(zh,0.7,sen);zp=lerp(zp,0.7,sen)}}
  else if(air){wh=22;wp=20;zh=zp=0.8}   // no ar não tem água: volta pro lugar
  mola(A,'fh',aH,wh,zh,dt);mola(A,'fp',aP,wp,zp,dt);mola(A,'fb',aB,lerp(16,9,vol),0.5,dt);mola(A,'fg',aG,wg,0.55,dt);
  A.fh=clamp(A.fh,-0.4,0.25);A.fp=clamp(A.fp,-0.3,0.9);A.fb=clamp(A.fb,-0.3,0.3);A.fg=clamp(A.fg,-0.7,0.7);
  // o corpo segue o giro com um atraso curto (gl: quanto o tronco ainda está pra trás) e amortece o sobe e desce nos joelhos (agF)
  A.gl-=dy+(A.fg-(A.fgAnt||0));A.fgAnt=A.fg;mola(A,'gl',0,12,0.8,dt);A.gl=clamp(A.gl,-0.8,0.8);A.glK=ride?0.6*A.gl:air?0.2*A.gl:0;
  mola(A,'fhc',A.fh,8,0.9,dt);A.agF=ride?clamp((A.fh-A.fhc)/(0.43*s),-0.2,0.3):0;
  // aplica: gira em volta do pé de trás (ou do pé da frente, quando a rabeta escorrega), levanta o bico em volta de um ponto atrás do meio, e afunda
  _vG.set(0,1,0).applyQuaternion(S.quaternion);if(sen>0)_vG.lerp(_up,sen).normalize();
  const xg=lerp(-f*1.08,f*1.05,A.pivK),xq=lerp(-0.16*L,-0.25*s,sen);
  _vF.set(xg,0,0).applyQuaternion(S.quaternion);S.position.add(_vF);S.rotateY(A.fg);_vF.set(xg,0,0).applyQuaternion(S.quaternion);S.position.sub(_vF);
  _vF.set(xq,0,0).applyQuaternion(S.quaternion);S.position.add(_vF);S.rotateZ(A.fp);_vF.set(xq,0,0).applyQuaternion(S.quaternion);S.position.sub(_vF);
  S.position.addScaledVector(_vG,A.fh);if(rem)S.rotateX(A.fb);   // (surfando, o balanço de borda entra junto com a inclinação da curva)
  C3.flut={afunda:+(-(A.fh)*100).toFixed(1),bico:+(A.fp*57.3).toFixed(1),borda:+(((ride||air?A.bk*MIR:0)+A.fb)*57.3).toFixed(1),giro:+(A.fg*57.3).toFixed(1),vol:+vol.toFixed(2),vel:+vel.toFixed(2)}}
// ----- quedas em coordenadas do mundo (rodada 5). Tudo é relativo ao ponto do surfista (C3.surf). a: metros pro lado que a onda corre; y: pra cima; z: pra praia.
// tombaCorpo: põe o QUADRIL nesse ponto e gira o corpo em volta dele (não em volta dos pés). rx: cambalhota pra praia; ry e rz: torção e tombo de lado. Guarda C3.quedaC (onde ele está no mundo) pra espuma e pra janela
const _qA=new THREE.Quaternion(),_qB=new THREE.Quaternion(),_eA=new THREE.Euler(),_vA=new THREE.Vector3(),_vB=new THREE.Vector3();
function tombaCorpo(a,y,z,rx,ry,rz,s){const S=C3.surf,co=C3.corpo;_qA.copy(S.quaternion).invert();
  _vA.set(MIR*a,y,z);(C3.quedaC||(C3.quedaC=new THREE.Vector3())).copy(S.position).add(_vA);
  _vB.set(1,0,0).applyQuaternion(S.quaternion);const yaw=Math.atan2(-_vB.z,_vB.x);   // mantém pra onde ele estava virado e gira em cima disso
  _qB.setFromEuler(_eA.set(rx,0,rz*MIR,'XYZ')).multiply(_qF.setFromAxisAngle(_up,yaw+ry));co.quaternion.copy(_qA).multiply(_qB);
  _vB.set(0,0.78*s,0).applyQuaternion(co.quaternion);co.position.copy(_vA.applyQuaternion(_qA)).sub(_vB)}
// soltaPrancha: a prancha solta. rola: giro em volta do próprio comprimento; gira: pro lado; bico: quanto o bico levanta
function soltaPrancha(a,y,z,rola,gira,bico){const S=C3.surf,pr=C3.prancha;_qA.copy(S.quaternion).invert();_vB.set(1,0,0).applyQuaternion(S.quaternion);const yaw=Math.atan2(-_vB.z,_vB.x);
  _qB.setFromAxisAngle(_up,yaw+gira*MIR).multiply(_qF.setFromEuler(_eA.set(rola,0,bico,'ZXY')));pr.quaternion.copy(_qA).multiply(_qB);pr.position.copy(_vA.set(MIR*a,y,z).applyQuaternion(_qA))}
// ----- animação do surfista: molas (o corpo antecipa, passa um pouco do ponto e volta) + eventos
// (levantar da remada, cavada, batida, aéreo com pegada na borda, aterrissagem, vaca com o corpo rolando)
function mola(A,k,alvo,f,z,dt){const v=k+'V';A[v]=(A[v]||0)+(f*f*(alvo-A[k])-2*z*f*A[v])*dt;A[k]+=A[v]*dt}
function animaEvento(nome){const A=C3.an;if(!A)return;
  // batida, rasgada: o tronco torce de vez, e logo depois os braços abrem largo e o de trás sobe por um instante
  if(/Batida|Rasgada|Cutback/.test(nome)){A.snap=1;A.snapD=(P.tr*MIR>0?-1:1);A.twV+=A.snapD*(A.sen>0.5?3:9);A.abre=1;A.sobeE=1;if(/Rasgada|Cutback/.test(nome))A.rasT=1;
    {const sg=(A.yr||0)>=0?1:-1,bat=/Batida/.test(nome);A.fgV=(A.fgV||0)+sg*(bat?9:6.5);A.pivK=bat?1:0;A.fpV=(A.fpV||0)+(bat?2.2:1.3);if(bat)A.fhV=(A.fhV||0)+0.9}}   // a prancha gira de vez embaixo dos pés: na batida a rabeta escorrega (pivô no pé da frente); na rasgada o pivô é a rabeta
  else if(/Floater/.test(nome))A.abre=1   // o floater não tem tranco: só abre os braços quando o ponto sai
  else if(/Cavada/.test(nome)){A.agV+=3;A.alcV+=4}}
if(typeof add==='function'&&!add._anim){const _add=add;add=function(n){try{animaEvento(n);marcaManobra()}catch(e){}return _add.apply(this,arguments)};add._anim=1}
const _qP=new THREE.Quaternion(),_qI=new THREE.Quaternion();
// Ideia geral (pelo que se vê em vídeo de surfe e de jogo): ele NÃO fica agachado o tempo todo. Fica alto na linha e subindo a parede,
// agacha fundo descendo, na cavada, no giro do topo e nos pousos; o corpo deita junto com a prancha nas curvas; os braços nunca param
// nem ficam iguais (abrem largo depois de cada curva e caem); e as molas são rápidas (de uma pose a outra em 0,15 a 0,3 s).
function animaSurfista(air){const p=C3.p;if(!p)return;const dt=Math.min(0.05,C3.dtA||0.016),s=p.s;
  const A=C3.an||(C3.an={ag:0.3,inc:0,br:0.1,tw:0,bk:0,alc:0,pega:0,pop:1,est:'',snap:0,airT:0,wt:0,agV:0,incV:0,twV:0,bkV:0,alcV:0,peso:0,bE:0,bD:0,uE:0,uD:0,tras:0,olhar:0.7,ux:0,uz:0,kup:1,abre:0,sobeE:0,pouso:0,qP:0,jd:0,agD:0,flo:0,rk:0,sai:0,comT:2,tubT:0,cor:0.5});
  if(A.flo===undefined){A.flo=0;A.rk=0;A.sai=0;A.comT=2;A.tubT=0;A.cor=0.5;A.jd=0;A.agD=0}
  if(A.fim===undefined)A.fim=0;A.pern=0;if(A.dobra===undefined){A.dobra=0;A.dobraV=0}A.dbA=0;
  if(A.sen===undefined){A.sen=A.senV=A.ant=A.antV=A.abT=A.abTV=0;A.subT=0}
  for(const k of['ag','inc','tw','bk','alc','peso','uE','uD','tras','olhar','ux','uz','kup','jd','agD','sen','ant','abT'])if(!isFinite(A[k])||(A[k+'V']!==undefined&&!isFinite(A[k+'V']))){A[k]=k==='ag'?0.3:k==='kup'?1:0;A[k+'V']=0}   // segurança
  if(A.est!==P.state){
    if((A.est==='remada'||A.est==='espera')&&P.state==='ride'){A.pop=0;A.fpV=(A.fpV||0)+1.6}   // levanta da remada (o peso vai pra rabeta e o bico sobe um instante)
    if(A.est==='air'&&P.state==='ride'){A.pouso=1;A.abre=1;A.pega=0;A.agV+=4;if(A.airT>0.95)A.comT=-0.45;
      {const v=volPrancha(),k=0.55+0.45*Math.min(1,A.airT/0.8);A.fhV=(A.fhV||0)-lerp(4.2,2.4,v)*k;A.fpV=(A.fpV||0)+2.4*k}}   // POUSO: a prancha afunda com o peso e volta (a rabeta primeiro, o bico levanta um instante)   // pouso: afunda nos joelhos com os braços em T
    if(P.state==='wipe'){A.wt=0;const y=P.why||'';A.wAlt=C3.surf.position.y;
      C3.quedaC=null;{const q=P.wTipo||'';A.wTipo=q==='teto'||/teto/i.test(y)?4:q==='base'||/na base/i.test(y)?5:q==='espuma'||q==='tubo'||q==='secao'||/espuma/i.test(y)?1:q==='aereo'||q==='giro'||/a[eé]reo|costas/i.test(y)?3:q==='crista'?6:2}A.wSem=(t*7.3)%6.28}   // 5 quedas: 1 espuma (tomba e rola), 2 tombo (crista, bico), 3 pouso ruim, 4 teto do tubo (o lip arranca pra frente), 5 base do tubo (afunda na explosão), 6 crista (vai por cima com o lip, de lado)
    A.est=P.state}
  // relógios dos gestos curtos. A levantada dura 0,5 s (como na referência); perto do fim dela os braços abrem
  const pop0=A.pop;A.pop=Math.min(1,A.pop+dt/0.5);if(pop0<0.78&&A.pop>=0.78)A.abre=1;
  A.snap=Math.max(0,A.snap-dt*3);A.abre=Math.max(0,A.abre-dt/0.42);A.sobeE=Math.max(0,(A.sobeE||0)-dt/0.34);A.pouso=Math.max(0,A.pouso-dt/0.3);A.airT=air?A.airT+dt:0;
  const tr=P.trA||P.tr||0,tub=P.inTube?1:0,q=clamp(tr*MIR,-6,6),aq=Math.abs(q);   // q>0: curva pro lado do peito; q<0: pro lado das costas
  // intenção: o surfista olha e gira os ombros pra onde quer ir ANTES da prancha virar
  const quer=P.state==='ride'?clamp((P.g||0)*1.1,-1.3,1.3)*MIR:0;
  const ly=lipY(P.x),alt=clamp((TROUGH-P.y)/Math.max(1,TROUGH-ly),0,1),sn=Math.sin(P.th),vel=clamp(P.s/(500*KV),0,1);   // alt: 0 no pé, 1 no lip
  const topo=sstep(0.6,0.92,alt),baixo=sstep(0.62,0.3,alt),vira=sstep(0.7,3,aq),forte=sstep(2.4,4.6,aq);
  const sobeK=sstep(0.3,0.8,-sn)*(1-vira),desK=sstep(0.3,0.8,sn)*(1-0.5*topo);
  // GIRO DO TOPO. lado: pra que lado do corpo a prancha vai virar lá em cima (+1 pro peito, -1 pras costas). qd>0: está virando pra baixo; qd<0: ainda está virando pra cima (fim da cavada)
  // desceK: virando pra baixo no alto da parede (é o giro da batida e da rasgada). saiK: saindo da cavada, já no alto e ainda subindo. passa: o bico já aponta pra baixo e ele ainda vira (os ombros param de puxar, senão ele fica de costas pra onde vai)
  const naOnda=P.state==='ride'&&!tub&&A.pop>=1,lado=(P.ls||1)*MIR,qd=q*lado,passa=sstep(0.25,0.8,sn)*sstep(0.7,3,qd),desceK=naOnda?sstep(0.7,3,qd)*(1-baixo):0,saiK=naOnda?Math.max(sobeK,sstep(0.7,3,-qd)*Math.max(1-baixo,sstep(0.6,0.85,-sn))):0;
  // ANTECIPAÇÃO: subindo, quando faltam uns 0,3 s pra chegar na linha do giro (80% da altura da parede), os ombros, a cabeça e o braço de trás giram ANTES da prancha
  const tG=sn<-0.05?(P.y-(TROUGH-0.8*Math.max(1,TROUGH-ly)))/(-sn*Math.max(1,P.s)*TS):9,antA=naOnda?sstep(0.3,0.6,-sn)*sstep(0.38,0.14,tG)*sstep(0.35,0.55,alt)*(1-0.3*sstep(0.7,3,-qd)):0;
  mola(A,'ant',antA,antA>A.ant?20:9,0.85,dt);A.subT=saiK>0.5?A.subT+dt:Math.max(0,A.subT-dt*3);
  const ant=clamp(A.ant,0,1);
  const agua=vel*(Math.sin(t*13.1)*0.5+Math.sin(t*8.3+1)*0.5),r1=Math.sin(t*3.4),r2=Math.sin(t*2.6+2);   // a água treme embaixo; os braços respiram, cada um no seu tempo
  // fim de curva: guarda o pico do giro; quando ele para de virar, os braços abrem largo por uns 0,4 s
  A.qP=Math.max(aq,(A.qP||0)-dt*6);A.qT=aq>1.5?(A.qT||0)+dt:Math.max(0,(A.qT||0)-dt*2);if(aq<0.9&&A.qP>2&&A.qT>0.16){A.abre=1;A.qP=0}   // (toque curto de correção não conta)
  // alvos. Agachamento: alto na linha (0,14), mais alto ainda subindo, fundo descendo e em toda curva
  // VIDA na linha reta: bombeia de leve com os joelhos (ciclo de uns 1,4 s) e, a cada meio segundo ou um, dá uma correção curta de braço, de ombro ou de peso
  const cs=Math.cos(P.th),reta=P.state==='ride'?(1-vira)*(1-sobeK)*(1-desK):0,bomba=reta*(0.4+0.6*vel)*(0.15*Math.sin(t*4.5)+0.05*Math.sin(t*7.1+2));
  A.cor-=dt;if(A.cor<=0){A.cor=0.4+0.6*Math.random();if(P.state==='ride'&&!tub){const r=Math.random(),m=0.55+0.45*reta;
    if(r<0.4)A.uEV+=(3+3*Math.random())*m;else if(r<0.75)A.uDV+=(2.5+3*Math.random())*m*(Math.random()<0.3?-0.6:1);else{A.twV+=(Math.random()-0.5)*6*m;A.pesoV=(A.pesoV||0)+(Math.random()-0.5)*0.6}}}
  A.dE=0.5+0.5*Math.sin(t*2.7+1);A.dD=0.5+0.5*Math.sin(t*3.3);
  // FLOATER: andando em cima do lip, perto da espuma ou da seção (a física só avisa 0,7 s depois; aqui a pose entra em 0,1 s)
  const noLip=P.state==='ride'&&!tub&&P.y<=ly+12&&cs>0.45&&(P.x-curlX<260||(typeof SEC!=='undefined'&&SEC&&P.x>SEC.x0&&P.x<SEC.x1));
  A.floT=noLip?(A.floT||0)+dt:0;A.flo+=((A.floT>0.1?1:0)-A.flo)*Math.min(1,dt*9);
  // RASGADA: virando forte com a prancha apontada de volta pra espuma (e um resto de 0,3 s quando o ponto sai)
  A.rasT=Math.max(0,(A.rasT||0)-dt/0.3);A.rk+=((P.state==='ride'?Math.max(sstep(0.1,-0.4,cs)*sstep(0.6,1.8,aq),A.rasT*0.8):0)-A.rk)*Math.min(1,dt*14);
  // TUBO: conta o tempo lá dentro. Na saída ele se estica e levanta os braços; depois de tubo longo (ou de aéreo grande, ver o pouso) comemora com um braço pra cima por meio segundo
  if(tub&&P.state==='ride')A.tubT+=dt;else{if(A.tubT>0.45&&P.state==='ride'){A.sai=1;if(A.tubT>1.4)A.comT=-0.55}A.tubT=0}
  A.sai=Math.max(0,A.sai-dt/0.8);A.comT=P.state==='ride'?Math.min(2,A.comT+dt):2;const com=sstep(0,0.1,A.comT)*sstep(0.6,0.45,A.comT)*(1-vira);
  let jd=0,agD=0,ag=0.19+Math.max(0.54*vira,0.42*desK)+0.1*vira*baixo*vel-0.06*sobeK+0.22*A.snap+agua*0.05+0.02*r1+bomba,
      inc=clamp(q*0.07+quer*0.07,-0.4,0.4),tw=clamp(0.35-(quer*0.5+q*0.07)*(1-0.8*passa)-lado*(1.15*ant+0.5*desceK)*(1-passa),lerp(-0.8,-0.15,passa),1)+(A.snapD||0)*A.snap*lerp(0.6,0.3,desceK)*(1-0.7*passa)+0.16*reta*Math.sin(t*2.3+0.7),bk=clamp(tr*0.2,-0.95,0.95)*(0.55+0.45*vel),
      uE=0.16+0.26*r1+1.2*bomba+0.7*sobeK,uD=0.2+0.2*r2-0.8*bomba+0.45*sobeK,tras=0,alc=clamp(0.08+0.1*Math.sin(t*1.9+0.5)+Math.abs(quer)*0.3,0,0.5),pega=0,kup=1;
  if(A.abre>0){uE=Math.max(uE,1.0);uD=Math.max(uD,0.72)}
  if(A.sobeE>0)uE=Math.max(uE,1.8);
  // cavada (curva na parte de baixo): braço de trás baixo e pra trás, perto da água; o da frente aponta pra onde vai e, na cavada forte, sobe.
  // giro do topo (virando pra baixo lá em cima): braço de trás reto pro céu, o da frente esticado apontando pra onde vai
  {const cav=vira*baixo,tp=desceK;tras=cav;uE=lerp(uE,-0.1,cav);uD=lerp(uD,0.7+0.8*forte,cav);alc=Math.max(alc,0.8*cav*(1-forte));
    uE=lerp(uE,1.9,tp);uD=lerp(uD,0.6,tp);
    // cavada de verdade. Medido em vídeo (John John, J-Bay): as pernas inclinam 40 a 60 graus, o que o boneco já fazia, e o TRONCO dobra até 80 a 100 graus da vertical, com a mão de dentro na água.
    // Então as pernas ficam como estavam e entra a dobra do tronco (A.dobra, por mola, pra não dar tranco na saída)
    A.dbA=cav;kup=lerp(kup,0.75,cav)}
  if(A.rk>0.02){const k=A.rk;ag=lerp(ag,0.95,k);jd=0.3*k;agD=k;uE=lerp(uE,1.6,k);uD=lerp(uD,-0.1,k);tras*=1-k;alc*=1-k;kup=lerp(kup,0.6,k)}   // rasgada: fundo, mão da frente na água, braço de trás pra cima e pra fora (o joelho de trás não cai mais pro bico: ele senta na rabeta, ver senA)
  // SAÍDA DA CAVADA: as pernas esticam e os braços abrem em T por uns 0,25 s (depois soltam um pouco). Perto do topo o braço de trás engatilha (cotovelo dobrado, punho perto da cabeça)
  let abT=saiK*(1-ant)*(1-vira*baixo*sstep(0.85,0.6,-sn))*lerp(1,0.45,sstep(0.26,0.5,A.subT));
  if(abT>0.02){uE=lerp(uE,1,abT);uD=lerp(uD,1,abT)}
  if(ant>0.02){uE=lerp(uE,1.25,ant);uD=lerp(uD,0.9,ant)}
  // GIRO DO TOPO: ele SENTA na rabeta (quadril baixo e pra trás, perna da frente quase reta empurrando, tronco deitado pra trás). Vale também na rasgada de volta pra espuma
  let senA=Math.max(desceK*sstep(-1.05,-0.5,sn)*sstep(0.65,0.25,sn),A.rk);
  if(senA>0.02){ag=lerp(ag,0.9,senA);kup=lerp(kup,0.9,senA)}
  if(A.flo>0.02){const k=A.flo;ag=lerp(ag,0.4+agua*0.1+0.05*Math.sin(t*9.3),k);uE=lerp(uE,0.66+0.14*Math.sin(t*8.1),k);uD=lerp(uD,0.5-0.14*Math.sin(t*6.7+1),k);tras*=1-k;alc=lerp(alc,0.15,k)}   // floater: leve em cima da espuma, braços abertos e baixos, quicando
  if(tub){ag=0.27+0.3*vira+agua*0.03+0.04*Math.sin(t*3.9);uE=-0.2+0.06*r1;uD=0.02+0.06*r2;tras=0;alc=0.25;kup=1}   // tubo: quase em pé, braços baixos
  if(A.sai>0&&!tub){const k=sstep(1,0.8,A.sai)*sstep(0,0.3,A.sai);ag=lerp(ag,0.04,k);uE=lerp(uE,1.5,k);uD=lerp(uD,1.2,k);tras*=1-k}   // saída do tubo: estica e levanta os braços
  if(com>0){ag=lerp(ag,0.12,com);uD=lerp(uD,1.95,com);uE=lerp(uE,0.3,com);tras*=1-com}   // comemoração curta: braço da frente pra cima
  // FIM DE ONDA: a onda passou (ou ele ficou sem força): em pé, reto e relaxado, braços soltos, só deslizando. Liga por C3.fimPose (0 a 1), por P.fim, ou sozinho quando ele está quase parado
  A.fim+=((P.state==='ride'&&A.pop>=1&&!tub?Math.max(C3.fimPose||0,P.fim?1:0,sstep(0.42,0.22,vel)*(1-vira)):0)-A.fim)*Math.min(1,dt*3.5);
  if(A.fim>0.02){const k=A.fim;ag=lerp(ag,0.05+0.02*r1,k);uE=lerp(uE,-0.24+0.06*r1,k);uD=lerp(uD,-0.18+0.06*r2,k);tras*=1-k;alc*=1-k;tw=lerp(tw,0.3,k);inc*=1-k}
  if(A.pouso>0){ag=Math.max(ag,0.98);uE=1.05;uD=0.55;alc=0.7;tras=0;abT=0;senA=0}   // pouso: fundo nos joelhos, braço de trás aberto e o da frente apontando baixo (não um T)
  let peso=0.05*vel-0.1*topo-0.02*aq+0.04*reta*Math.sin(t*1.7+1),olhar=clamp(0.75-(quer*0.8+lado*(1.1*ant+0.5*desceK))*(1-passa)+0.35*passa+0.16*reta*Math.sin(t*1.3),-0.5,1.4);
  if(A.rk>0.02)peso-=0.11*A.rk;   // rasgada: deita pra trás, o quadril vai pra rabeta
  if(air){const k=A.airT,dy=Math.max(0,ly+6-P.y),falta=(-P.vy+Math.sqrt(Math.max(0,P.vy*P.vy+2*GRAV*dy)))/GRAV/TS,tot=k+falta,fr=k/Math.max(0.05,tot),gde=sstep(0.42,0.7,tot);
    // aéreo: sai esticando, vira uma bola com a mão de trás na borda e o braço da frente aberto, gira encolhido,
    // abre no último terço (pernas esticam procurando a água, braços pra cima) e dobra os joelhos de novo em cima do pouso
    bk=0;inc=0;tras=0;alc=0;peso=0;olhar=0.9;tw=0.45-clamp((P.rel||0)*MIR,-1,1)*0.7;
    if(falta<0.12){ag=0.62;uE=1.05;uD=0.95;kup=1}
    else if(k<0.07){ag=0.35;uE=0.5;uD=0.7;kup=0.6}
    else if(fr<0.62){ag=lerp(0.8,1.2,gde);pega=gde>0.3?1:0;uE=0.3;uD=1.0;kup=0.4}
    else{ag=0.3;uE=1.85;uD=1.25;kup=0.95}}
  else{const BP=basePrancha(p);ag=ag*BP.ag+BP.ag0}   // no long ele surfa mais em pé
  if(A.pop<1&&P.state==='ride'){const lv=sstep(0.62,1,A.pop);ag=Math.max(ag,lerp(0.95,0.5,lv));uE=Math.max(uE,lerp(0.2,1.0,lv));uD=Math.max(uD,lerp(0.3,0.9,lv))}   // sai da levantada curvado e abrindo os braços
  mola(A,'ag',ag,air?22:19,air?0.75:0.62,dt);mola(A,'inc',inc,14,0.6,dt);mola(A,'tw',tw,16+6*ant,0.6,dt);mola(A,'bk',bk,17,0.7,dt);mola(A,'alc',alc,12,0.7,dt);
  mola(A,'uE',uE,15,0.52,dt);mola(A,'uD',uD,13,0.5,dt);mola(A,'tras',tras,14,0.7,dt);mola(A,'kup',kup,12,0.8,dt);mola(A,'dobra',tub||air||P.state!=='ride'?0:A.dbA,10,0.85,dt);mola(A,'jd',jd,14,0.8,dt);mola(A,'agD',agD,14,0.75,dt);
  {const k=naOnda&&!air?(1-A.flo)*(1-A.fim)*(1-com):0;mola(A,'sen',senA*k,19,0.8,dt);mola(A,'abT',abT*k,15,0.7,dt);A.lado=lado}
  A.pega+=(pega-A.pega)*Math.min(1,dt*(pega>A.pega?12:16));
  mola(A,'peso',peso,9,0.6,dt);mola(A,'olhar',olhar,12,0.8,dt);A.bE=A.uE;A.bD=A.uD;A.br=(A.uE+A.uD)/2;C3.eq=A;C3.olhar=A.olhar;
  // "pra cima" do mundo visto da prancha, medido ANTES de deitar na curva: na parede em pé o corpo joga o peso pra ficar de pé,
  // mas a inclinação da curva vai inteira pro corpo (ele deita junto com a prancha)
  flutuaPrancha(A,dt,air,{vel,vira,forte,baixo,cav:vira*baixo});
  _t2.set(0,1,0).applyQuaternion(_qI.copy(C3.surf.quaternion).invert());
  // a prancha (e o surfista junto) deita na borda durante a curva; sobe um pouco pra borda de dentro enterrar sem afundar a prancha toda
  // (na parede em pé a prancha já está inclinada: a soma das duas inclinações para em uns 66 graus, senão ele fica de cabeça pra baixo no topo)
  if(P.state!=='remada'&&P.state!=='wipe'){const f0=Math.atan2(_t2.z,_t2.y),L=1.15,a=clamp(A.bk*MIR+(A.fb||0),Math.min(0,f0-L),Math.max(0,f0+L));A.bkE=a;
    _t3.set(0,1,0).applyQuaternion(C3.surf.quaternion);C3.surf.rotateX(a);C3.surf.position.addScaledVector(_t3,(0.055+0.085*volPrancha())*Math.abs(Math.sin(a)))}   // prancha de pouco volume enterra mais a borda de dentro; a de muito volume sobe mais
  _t2.set(0,1,0).applyQuaternion(_qI.copy(C3.surf.quaternion).invert());const upx=_t2.x,upz=_t2.z;A.uy=_t2.y;   // "pra cima" do mundo visto da prancha JÁ deitada na curva: é por ele que posaSurfista endireita o corpo
  C3.prancha.position.set(0,0,0);C3.prancha.rotation.set(0,0,0);C3.corpo.position.set(0,0,0);C3.corpo.rotation.set(0,0,0);
  if(remS()){const r=Math.sin(t*7);A.fa=t*6.2;A.ux=A.uz=A.uxV=A.uzV=0;if(p.xb){posaRemada(A.fa,0,null,esperaK());return}
    posaSurfista(0,0,0.35+0.5*r);_M.makeBasis(V3(0,0,-1),V3(1,0,0),V3(0,-1,0));C3.corpo.quaternion.setFromRotationMatrix(_M);C3.corpo.position.set(-0.78*s,0.2,0);return}
  if(P.state==='wipe'){A.wt+=dt;const w=A.wt,tp=A.wTipo||2,sm=A.wSem||0;A.ux=A.uz=A.uxV=A.uzV=0;A.tras=0;A.jd=A.agD=0;A.sen=A.abT=A.ant=0;A.pop=1;
    const sP=C3.surf.position;
    if(tp===1||tp>=4){   // quedas da rodada 5, contadas em coordenadas do MUNDO a partir do ponto da física: a = pro lado que a onda corre, y = pra cima, z = pra praia (tombaCorpo e soltaPrancha fazem a conversão)
      const hm=FACE*GM*VY,eH=clamp(hm/4.6,0.5,1.35);
      if(tp===1){   // a espuma pega por trás: empurrão, mergulha de cabeça e rola dentro da espuma, sumindo e voltando; a prancha espirra pra frente
        const e=sstep(0,0.22,w),rol=sstep(0.12,0.3,w)*(w-0.12),giro=1.15*e+7.6*rol;
        A.uE=lerp(0.9,1.5+0.7*Math.sin(w*14+sm),e);A.uD=lerp(0.8,1.2+0.8*Math.sin(w*17+sm*2),e);A.pern=e*(0.6+0.4*Math.sin(w*12+sm));
        posaSurfista(0.35+0.35*e+0.2*Math.sin(w*11+sm),0.25*Math.sin(w*9),0,0.6*Math.sin(w*7+sm),0,0);
        tombaCorpo(0.5*e+0.7*w,Math.max(0.34,0.95*(1-e)+0.55*e+0.4*Math.abs(Math.sin(w*5.4+0.6))*e-0.35*sstep(0.85,1.15,w)),0.15+1.1*e+1.3*w,giro,0.35*Math.sin(w*4+sm)*e,0.5*Math.sin(w*6+sm)*e,s);
        soltaPrancha(1.1*e+1.5*w,0.15+(1.5*Math.sin(Math.PI*clamp(w/0.62,0,1))+0.12*Math.sin(w*9))*eH,0.6*e+1.9*Math.min(w,0.9),5.2*Math.min(w,0.62),1.9*Math.min(w,0.8),0);return}
      if(tp===4||tp===6){const cr=tp===6?1:0;   // bateu no teto: o lip pega no peito e arranca ele da prancha pra frente; atravessa o lençol, vai por cima junto com a água e bate de costas lá embaixo. A prancha segue sozinha um instante e vira
        const cai=clamp(w/0.42,0,1),h0=Math.max(0.7,(A.wAlt||0)-sP.y+0.95),af=sstep(0.55,0.95,w);
        A.uE=lerp(1.2,2.2,cai)+0.3*Math.sin(w*15);A.uD=lerp(1.2,1.9,cai)+0.3*Math.sin(w*13+1);A.pern=cai;posaSurfista(0.2+0.25*cai,0,0,0.4*Math.sin(w*6),0,0);
        tombaCorpo(0.3*cai+0.5*w,Math.max(0.12-sP.y+0.12,lerp(h0+0.3*Math.sin(Math.PI*cai),0.25-sP.y,cai*cai))-0.7*af+0.35*Math.sin(Math.PI*clamp((w-0.45)/0.5,0,1)),hm*0.95*Math.pow(cai,0.8)+0.6*w,(cr?0.4:-0.5)*cai+(cr?3.1:4.4)*Math.pow(cai,1.3)+(cr?3:1.6)*Math.max(0,w-0.42),(0.5+1.4*cr)*cai,(0.4-1.5*cr)*cai,s);
        cr?soltaPrancha(-0.9*w,Math.max(0.15-sP.y,0.2+0.9*Math.sin(Math.PI*cai)-(h0-0.4)*sstep(0.3,0.75,w)),hm*0.75*sstep(0.12,0.75,w)+0.8*w,4.4*Math.min(w,0.75),2.2*w,0.3):soltaPrancha(1.6*Math.min(w,0.7),0.1+0.35*Math.sin(Math.PI*cai),0.1+0.5*w,-2.6*sstep(0.1,0.6,w),0.8*w,0);return}
      // base: a cortina cai em cima, as pernas somem, ele afunda no meio da explosão; a prancha, presa no fundo, sobe em pé com o bico pra cima
      const af=sstep(0.02,0.34,w),vol=sstep(0.55,0.95,w);
      A.uE=lerp(0.6,2.3,af);A.uD=lerp(0.6,2.1,af);A.pern=0.6*af;posaSurfista(0.45+0.45*af*(1-vol),0.1,0,0.5*Math.sin(w*8),0,0);
      tombaCorpo(-0.3*af,0.95-1.15*af+0.62*vol,0.15*af+0.5*w,0.9*af+2.2*Math.max(0,w-0.5),0.4*af,0.5*Math.sin(w*5)*af,s);
      soltaPrancha(0.25+0.5*w,0.05+0.95*sstep(0.12,0.5,w)*(1-0.55*sstep(0.75,1.1,w)),0.35*w,0,0.7*w,1.35*sstep(0.08,0.42,w)-0.9*sstep(0.75,1.1,w));return}
    if(tp===3){   // pouso ruim: cai de costas com os braços bem abertos, afunda até sobrar cabeça e braço; a prancha espirra pra frente
      const e=sstep(0,0.42,w),af=sstep(0.42,0.78,w),fim=sstep(1.0,1.5,w),pv=sstep(0,0.8,w);
      A.uE=lerp(1.1,1.9,af);A.uD=lerp(1.0,0.4,af);posaSurfista(0.25+0.3*af,0,0,0.1,0,0);
      C3.corpo.rotation.set(-1.25*e+0.15*af,0.3*e,0.2*e);C3.corpo.position.set(-0.15*e,0.14*Math.sin(Math.PI*e)+0.08*e-0.62*af-0.7*fim,0.25*e);   // (antes ele subia 0,4 e ficava pendurado no ar acima da água)
      C3.prancha.position.set(0.5*e+1.3*pv,0.55*Math.sin(Math.PI*pv)-0.25*fim,0.5*pv);C3.prancha.rotation.set(1.6*pv,0.6*pv,0.9*Math.sin(Math.PI*pv));return}
    // tombo de verdade: cai de lado meio sentado com um braço pra cima, a prancha escorrega solta; depois a espuma joga o corpo pra cima feito boneco de pano e ele some
    {const e=sstep(0.05,0.6,w),jg=sstep(0.75,1.45,w),some=sstep(1.3,1.65,w),pe=sstep(0.15,1.2,w);
      A.uE=jg>0?1+0.95*Math.sin(w*23+sm):lerp(0.6,1.75,e);A.uD=jg>0?0.9+0.95*Math.sin(w*31+sm*2):lerp(0.6,1.35,e);A.pern=e*(1-0.5*jg);   // braços e pernas abertos
      posaSurfista(jg>0?0.35+0.3*Math.sin(w*17+sm):0.3+0.45*e,0.2*e,0,0.5*Math.sin(w*6+sm),0,0);
      C3.corpo.rotation.set(1.25*e+4.2*jg,0.5*e+1.3*jg,-0.5*e*Math.cos(sm)-1.6*jg);
      C3.corpo.position.set(-0.2*e+0.5*jg,0.15*Math.sin(Math.PI*e)-0.2*e+0.95*Math.sin(Math.PI*jg)-1.1*some,0.25*e+0.5*jg);
      C3.prancha.position.set(-1.9*pe,0.3*Math.sin(Math.PI*pe)-0.2*some,0.9*pe);C3.prancha.rotation.set(Math.PI*sstep(0.3,0.8,pe),2.4*pe,0.5*Math.sin(Math.PI*pe));return}}
  A.ux=upx;A.uz=upz;A.uxV=A.uzV=0;   // sem mola aqui: numa curva rápida a prancha gira e um "pra cima" atrasado deitava o corpo de novo
  if(A.pop<1&&p.xb){   // levantando com o atleta 3D: empurra, puxa os pés, agacha em bola, sobe curvado (ver posaRemada)
    const Jp=posaSurfista(clamp(A.ag,0,0.95),A.inc,0,A.tw,clamp(A.alc,0,1),0,true);posaRemada(A.fa||0,A.pop,Jp);return}
  if(A.pop<1){const e=A.pop*A.pop*(3-2*A.pop);   // boneco simples (sem o modelo 3D): do peito na prancha até agachado em pé
    posaSurfista(clamp(1-0.6*e,0,1),0,0.6*(1-e)+0.15,0,0,0);
    _M.makeBasis(V3(0,0,-1),V3(1,0,0),V3(0,-1,0));_qP.setFromRotationMatrix(_M);_qI.identity();C3.corpo.quaternion.copy(_qP).slerp(_qI,e);
    C3.corpo.position.set(-0.78*s*(1-e),0.2*(1-e),0);return}
  posaSurfista(clamp(A.ag+(A.agF||0),0,air?1.2:1.05),A.inc,0,A.tw+(A.glK||0)*(1-0.8*clamp(A.ant,0,1)),clamp(A.alc,0,1),A.pega);   // na antecipação os ombros vão na frente: o atraso do tronco (glK) não vale
}