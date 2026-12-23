// Haole Simulator 3D · FÍSICA (4 de 8). O que a prancha e o surfista fazem na onda.
// O que mora aqui: os números de ajuste (GRAV, AIR_*, LIP_*, FIS, MARF, FRE, OMB, VIR, REM_*), a prancha ajustada à onda (BDW), o começo e o fim da vez (montaVez, sai),
// as partículas (spray), a queda (DICA_QUEDA, wipe), a remada e o drop (remada, dropar) e o passo de cada quadro (update, fisPasso e os pedaços dele: fisFim, fisPe, fisComando, fisCurva, fisVelocidade, fisMarAberto, fisDrop, fisLip, fisManobras, fisRastro, fisPerigos, fisAr, fisQueda, fisParticulas).

const GRAV=820*KV*KV*1.08;
// ----- aéreo (ver jogo 2D): decolagem precisa de velocidade (AIR_S) e subida (AIR_U) × bd.air, seção em pé (AIR_FACE)
const AIR_S=235,AIR_U=185,AIR_FACE=0.62,AIR_VY=1.05,SPIN_K=11;
const LAND_TOL=0.85,ASSIST=6,AIR_MAXROT=1.12,AIR_ROTCAP=1.5;   // no máximo um 360 pousado; passou disso vai até 540 e cai
// ajuda do giro (vale quando solta o controle no ar; o giro é contado a partir da decolagem, igual pros dois lados):
// soltou antes de AIR_VOLTA (fração de volta, uns 245 graus): a prancha volta pra reto. Soltou depois: a ajuda completa o 360.
// Passou do 360 com folga (AIR_MAXROT): não tem ajuda, não desgira, e cai. AIR_LADO: até quanto além da tolerância ainda pousa de lado (nota suja).
const AIR_VOLTA=0.68,AIR_AJUDA=0.9,AIR_LADO=1.45,AIR_GMAX=1.25;   // AIR_GMAX: o máximo que a ajuda acelera o giro de quem segura (vezes o giro da prancha; antes a ajuda só entrava depois dos 245 graus e chegava a 3,2 vezes nos últimos instantes)
// batida: LIP_VIRA = quanto a prancha precisa estar virando pra baixo ao tocar o lip pra bater em vez de voar (fração da curva máxima da prancha:
// um toque de correção não conta, curva decidida conta); LIP_PIVO = força do empurrão do lip
const LIP_VIRA=0.55,LIP_PIVO=5;
// AIR_U0, AIR_UK: acima dessa velocidade de subida no lip (já contando o puxão pra cima), só essa fração do que passa vira altura:
// o aéreo de onda grande e o da saída do tubo não ficam 1,5 a 2 s no ar. Até uns 6 pés quase não muda.
const AIR_U0=400*KV,AIR_UK=0.75;   // rodada 3A: era 0,4 (e FIS.arK 0,66): o aéreo ficava em 0,8 s em qualquer onda; na referência vai de 0,9 s na pequena a 1,4 s na grande
// AIR_SZ: o salto cresce com a onda (antes parava em 1,05: de 7 pés pra cima o aéreo era igual). AIR_TMAX: teto do tempo de voo em segundos de relógio (nem puxando pra cima na saída do tubo passa disso).
const AIR_SZ=()=>clamp(Math.sqrt(FACE/250),1.08,1.25),AIR_TMAX=1.5;
const spinMax=bd=>SPIN_K+(bd.spin-10)*(bd.spin>10?0.62:1),spinK=bd=>Math.pow(bd.spin/10,1.3);

// ----- mecânica de surfe (números de ajuste num lugar só)
// curva: quanto a prancha perde de embalo girando no máximo (fração da velocidade por segundo de jogo; cresce com o quadrado do giro, então curva aberta quase não custa).
// arK: quanto da velocidade de subida vira salto. arPux: quanto o salto cresce puxando pra cima na saída (entra aos poucos com o comando).
// ys: metros por unidade subindo ou descendo a face, na mesma régua do XS do cenário (a face é mais curta que o comprimento da onda); usado só no velocímetro.
// cristaT, espumaT: folga de reação (segundos de jogo) dentro da zona de perigo antes de cair.
// pouso: fração do embalo que sobra num pouso limpo (o salto ficou menor, então o pouso devolve um pouco mais pra não quebrar o ritmo).
// desce, sobe: força da parede descendo (ganha) e subindo (perde). pushAlto: quanto do empurrão da onda sobra no alto da face (1 = igual em toda a altura; menos que 1 faz a linha alta render menos e obriga a bombear. Testado 0,55: fica mais fiel, mas cai mais e bate menos; ficou em 1 até acertar o resto).
// cruz, rig, folga, altoH (rodada 2, DESLIGADOS: cruz 0 = conta de antes, em que o empurrão da onda sozinho leva qualquer um até o teto da prancha, 48 km/h em 6 pés).
// cruz: cruzeiro sem bombear, como fração da velocidade máxima da prancha naquela onda (testado 0,86 a 0,97: andar reto fica em 42 a 46 e a linha alta em 33 a 36, como na referência, mas o robô cai o dobro, porque fica mais lento que a crista; só ligar junto com um ajuste do ritmo da crista e das zonas de perigo).
// rig: o quanto a prancha volta depressa pro cruzeiro (multiplica o arrasto e o empurrão juntos). folga: até quanto longe da crista o empurrão segue cheio (1 = como o pushK manda). altoH: fração de cima da face em que o pushAlto vale (1 = a face toda).
// drop: multiplica o embalo que o drop dá (na referência o fim do drop é o ponto mais rápido da onda, perto de 50 km/h).
// dropJa (rodada 3A): fração do embalo do drop que ele já tem no instante em que fica em pé (a onda já vinha levando); o resto entra descendo, como antes. Na referência o velocímetro já mostra 49 a 56 km/h no primeiro meio segundo.
const FIS={cruz:0,rig:1,folga:1,altoH:1,pushAlto:1,desce:260,sobe:170,drop:1.9,dropJa:0.5,curva:0.1,arK:0.87,arPux:0.3,pouso:0.8,ys:2.6,cristaT:0.3,espumaT:0.12};

// MARF, água lisa na frente da onda (distância abaixo do pé, em alturas de onda): o freio entra entre d0 e d1 e chega a k (fração da velocidade por segundo de jogo). vem: o quanto a onda, que continua vindo, alcança mais depressa quem parou lá.
// volta, vs: empurrão pra quem aponta de novo pra parede e até que velocidade ele leva (o freio quase some pra quem está voltando). parado: segundos parado lá na frente até a vez acabar.
// Rodada 5. piso, avisa: durante "avisa" segundos lá na frente a prancha não cai abaixo de "piso" (uns 21 km/h), pra dar pra virar e voltar; depois ela morre de vez. leva: nesse tempo a água empurrada pela onda ainda leva ele junto, a essa fração do ritmo da quebra (é ele que é levado; a onda não muda).
const MARF={d0:0.3,d1:1,k:2.4,vem:190,volta:700,vs:350,parado:1.5,piso:265,avisa:3.5,leva:0.8};

// ----- rodada 5
// FRE, freio (dedo arrastado na horizontal contra o sentido da onda, seta de trás, analógico pra trás ou LT). k: fração da velocidade que ele tira por segundo de jogo. min: não freia abaixo disso.
// morto: começo do curso do dedo que não conta; vert: quanto o arrasto vertical aumenta essa parte morta (curva forte com o dedo meio torto não freia). P.freio (0 a 1) é o quanto está freando agora.
const FRE={k:2.2,min:160,morto:0.3,vert:0.4,sobe:4.5,solta:11};
// OMB, ombro: de d0 a d1 alturas de onda à frente da quebra a parede vai morrendo: a prancha perde o que passa de v (fração k por segundo) e descer rende menos (desce).
const OMB={d0:1.7,d1:3.4,v:165,k:1.5,desce:0.55};
// VIR, virada de topo de quem chega no lip sem gesto: t = duração máxima, perde = fração do embalo que fica no lip.
const VIR={t:0.55,perde:0.03};

// ----- prancha em uso, ajustada à onda atual
// fora da faixa ideal: onda pequena demais = perde velocidade (menos se flutua muito); grande demais = vira menos e perde controle
function BDW(){const b=BD(),ft=WV.ft||6,lo=b.ideal[0],hi=b.ideal[1];
  const peq=Math.max(0,lo-ft),gra=Math.max(0,ft-hi)/(WV.altK||1);   // a onda grande ficou menor em unidades (ESC): o quanto ela passa da prancha encolhe junto
  const fK=1+(b.f-5)*0.035*(ft<=5?1:0.3);   // flutuação: onda pequena/fraca rende mais
  return Object.assign({},b,{max:b.max*(1-0.035*peq*(1-b.f/14))*(1-0.02*gra),turn:b.turn*(1-0.045*gra),acc:b.acc*fK,
    drag:b.drag*(1+0.04*peq),wTol:b.wTol*(1-0.03*gra)})}

// começa a vez do jogador na onda "o", no lado "s", a "x" unidades do pico. Só arruma o estado DELE (P, pontuação, câmera); a onda segue igual
function montaVez(o,s,x,rem0){const l=o.lados[s];
  WV=Object.assign({},o.pr);WV.onda=o;WV.mir=s;WV.lado=s<0?'Esquerda':'Direita';WV.tubeZ0=WV.tubeZ;WV.tubeR=WV.tubeZ*TUBO_ALC;WV.secs=l.sec;WV.L=l.L;WV.fimR=o.face*2.2;WV.rem0=rem0;FACE=o.pr.face;MIR=s;
  t=0;camX=x;parts=[];man=[];sum=0;counts={};fell=false;endT=0;SEC=null;secNext=1e9;
  arm={bottom:null,lip:null,cut:null,tube:0,float:0};
  ride={time:0,spd:0,stall:0,last:-9,combos:0,pw:[],crit:0};
  P={x,y:TROUGH-FACE*0.32,th:1.0,s:120*KV,state:'remada',rem:0,vx:0,vy:0,spin:0,arc:0,rel:0,top:0,tr:0,wt:0,why:'',trail:[],h:0,fim:0,wTipo:'',arT:0,tuboT:0,flo:0,cut:0};
  GP.sa=undefined;GP.rotBuf=0;
  marAplica();P.rem=(MAR.t-o.t0-rem0)/REM_T;
  mode='play';updHud();hudMar();remadaUI(true);
  if(typeof cena3dNovaOnda==='function')cena3dNovaOnda();
  pop('Onda de '+WV.ft+' pés',[WV.nome,WV.lado,WV.mar.n].filter(Boolean).join(' · '));popT=2.4;
  HKE.tubo=0;hkModo();hkAvisa('ondaNova',{onda:o,lado:s,x})}
// a vez acabou sem queda: ele desliza (ver update) e a onda segue
function sai(why){if(P.fim||P.state!=='ride')return;P.fim=1e-4;P.fimWhy=why;P.inTube=false;hkTuboFim()}

// partículas: x, y da face + z (pra frente da face, em unidades do jogo)
function spray(x,y,n,pw,dir,z){
  for(let i=0;i<n;i++){const a=dir+(Math.random()-0.5)*1.4;const v=pw*(0.4+Math.random()*0.8);
    parts.push({x,y,z:z||0,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60*Math.random(),vz:(Math.random()*0.8+0.2)*v*0.6,l:0.5+Math.random()*0.6,m:1.1,r:1.5+Math.random()*3})}
}

// o que dava pra fazer em cada queda (aparece pequeno junto do motivo)
const DICA_QUEDA={'teto do tubo':'Desça um pouco: a linha é no meio da parede','pegou na base':'Suba um pouco: embaixo é onde o lip explode','engoliu no tubo':'Ande mais perto da boca: ficou fundo demais','crista caiu':'Desça ou ande pra frente antes de ela chegar','espuma te':'Ficou pra trás: fique na parede, à frente da espuma','tubo fechou':'Faltou velocidade pra sair pela boca','seção fechou':'Passe por baixo (tubo) ou saia antes de ela cair',
  'Caiu do aéreo':'Pouse com a prancha apontada pra onde vai','Girou demais':'Solte o giro antes de completar a volta','cedo demais':'Espere o anel mandar: a onda ainda não te levava','Enterrou o bico':'No drop atrasado, vire assim que ficar em pé','quebrou antes':'Entre mais longe da espuma ou levante antes'};
function wipe(why){if(P.state==='wipe')return;if(WV.tipo==='reef'&&!WV.pool)why+={coral:' no coral',pedra:' nas pedras'}[WV.fundo]||'';rumble(450,1);if(P.state==='air')P.arT=P.airT;P.wTipo=why.includes('teto do tubo')||why.includes('pegou na base')?'tubo':why.includes('crista')?'crista':why.includes('espuma')?'espuma':why.includes('tubo')?'tubo':why.includes('seção')?'secao':why.includes('Girou')?'giro':why.includes('aéreo')?'aereo':why.includes('bico')?'bico':'queda';P.state='wipe';P.wt=0;P.why=why;fell=true;const dq=Object.keys(DICA_QUEDA).find(k=>why.includes(k));pop('Vaca!',why+(dq?'. '+DICA_QUEDA[dq]:''));popT=2.6;spray(P.x,P.y,40,220,-Math.PI/2);hkTuboFim();hkAvisa('queda',{motivo:why,tipo:P.wTipo})}

// ----- remada e drop: o medidor anda; aperte/toque na faixa verde pra dropar no tempo certo
// cedo = remada fraca (sai devagar); na faixa = drop limpo e rápido; tarde = drop atrasado, no alto e perto do lip
// REM_MIN: antes disso a onda ainda não levanta ninguém, o toque não vale (o medidor mostra "Rema..."). TARDE_RISCO: a partir de quanto atraso (0 a 1) o drop pode enterrar o bico
// Rodada 3B, os 4 resultados do toque: CEDO DEMAIS (abaixo de REM_CD: fica em pé numa onda que ainda não levanta e cai em CEDO_T segundos; abaixo de REM_MIN a onda nem leva e passa por baixo),
// CEDO (até REM_OK[0]: sai devagar), NA HORA (faixa REM_OK) e TARDE (acima dela: sai do alto, íngreme, pode enterrar o bico; acima de REM_FIM a onda passou). REM_PREP: começo da fase "prepara" do anel; antes dela o toque não conta.
const REM_T=3.6,REM_OK=[0.62,0.8],DROP_T=0.6,REM_MIN=0.4,REM_FIM=1.12,TARDE_RISCO=0.25,REM_CD=0.52,REM_PREP=0.2,CEDO_T=0.9,TURB_D=[0.25,0.55],TURB_T=1.4,TURB_A=1.0;   // TURB: drop colado na espuma (distâncias em alturas de onda, duração em segundos, quanto segura a prancha)

// Rodada 3A: o medidor é o RELÓGIO DA ONDA (m = 0 quando ela está a REM_C x REM_T segundos de chegar, REM_C na hora em que chega no ponto do surfista). Ele não faz a onda crescer nem andar:
// a altura (WV.form) e a quebra saem do relógio da onda, com ou sem ninguém remando. O surfista fica no ponto que escolheu e a onda vem até ele. O toque só decide a qualidade da largada.
function remada(dt){const o=MAR.atual,m=o?(MAR.t-o.t0-WV.rem0)/REM_T:(P.rem||0)+dt/REM_T;P.rem=m;P.th=1.3;P.s=(110+45*sstepJ((m-0.4)/0.5))*KV;   // nas últimas braçadas a onda já vai levando: a velocidade sobe aos poucos
  // a ondulação chega por trás e levanta o surfista: no tempo certo ele está no alto de uma parede em pé
  P.y=TROUGH-FACE*lerp(0.2,0.86,Math.pow(clamp(m/1.05,0,1),1.25));
  remadaUI(true,Math.max(0,m));
  if(PC.auto){if(remTap&&m<REM_MIN)remTap=false}
  else{P.vezT=(P.vezT||0)+dt/TS;
    if(P.perde){P.perde-=dt/TS;remTap=false;if(P.perde<=0)PC.perdeu(P.perdeWhy);return}
    if(remTap&&(m<REM_PREP||P.vezT<0.45)){remTap=false;PC.calma()}
    if(remTap&&m<REM_MIN){remTap=false;P.perde=0.8;P.perdeWhy='Levantou antes da hora: a onda passou por baixo';PC.julga('Cedo demais','ruim');return}
    if(!remTap&&m>=REM_FIM){P.perde=0.55;P.perdeWhy='A onda passou sem você';PC.julga('Passou','ruim');return}}
  // a onda não espera: se a espuma chegou no ponto dele antes de ele ficar em pé, ela passa por cima (antes a quebra era segurada até o drop)
  if(curlX>P.x+20){remTap=false;remadaUI(false);P.state='ride';if(!PC.auto)PC.julga('Quebrou antes','ruim');wipe('A onda quebrou antes do seu drop');return}
  if(remTap||m>=REM_FIM){remTap=false;dropar(m)}}
function dropar(m){const c=(REM_OK[0]+REM_OK[1])/2,hw=(REM_OK[1]-REM_OK[0])/2,err=Math.abs(m-c);
  // o drop: sai de onde a onda te levantou e desce a parede ganhando velocidade
  // A velocidade e o ângulo de saída mudam aos poucos com o erro de tempo (sem degrau entre uma faixa e outra):
  // cedo = a onda ainda está deitada: sai devagar e de lado, e quanto mais cedo, mais devagar (a espuma chega e leva);
  // na faixa = desce a parede com embalo; tarde = já no alto, perto do lip: drop quase na vertical, e bem atrasado pode enterrar o bico se não virar logo
  let nome,sp,y=P.y,th=1.2,tarde=0;
  if(err<=hw*0.45){nome='Drop perfeito';sp=265}
  else if(err<=hw){const k=(err-hw*0.45)/(hw*0.55);nome='Bom drop';sp=lerp(250,222,k);th=lerp(1.18,1.1,k)}
  else if(m<REM_OK[0]){const k=clamp((m-REM_MIN)/(REM_OK[0]-REM_MIN),0,1);nome='Remou cedo';sp=lerp(125,205,k);th=lerp(0.6,1.0,k)}
  else{tarde=clamp((m-REM_OK[1])/(REM_FIM-REM_OK[1]),0,1);nome='Drop atrasado';sp=lerp(220,200,tarde);th=lerp(1.28,1.5,tarde)}
  P.tarde=tarde;P.pe=1;P.cedo=0;if(m<REM_CD){nome='Cedo demais';P.cedo=CEDO_T*TS}
  if(!PC.auto){const q=m<REM_CD?['Cedo demais','ruim']:m<REM_OK[0]?['Cedo','meio']:m<=REM_OK[1]?[err<=hw*0.45?'Na hora! Perfeito':'Na hora!','bom']:['Tarde','meio'];nome='';PC.julga(q[0],q[1])}
  // a velocidade do drop não entra de uma vez: P.dp é o embalo que falta, e ele entra aos poucos enquanto desce (DROP_T segundos de jogo)
  // ponto colado na espuma: a água ali é turbulenta e o lip já está caindo; a prancha sai presa (turb: de 1 a 0) e só quem dropa longe da espuma sai com o embalo inteiro
  {const k=1-sstepJ((P.x-curlX-FACE*TURB_D[0])/(FACE*(TURB_D[1]-TURB_D[0])));P.turb=k;P.turbT=TURB_T*TS;sp*=1-0.5*k}
  sp*=FIS.drop;P.state='ride';const sJa=Math.min(sp*KV,Math.max(P.s,lerp(P.s,sp*KV,FIS.dropJa)));P.dp=Math.max(0,sp*KV-sJa);P.dpr=P.dp/DROP_T;P.s=sJa;P.y=y;P.th=th;P.t0=t;remadaUI(false);if(nome){pop(nome,'');popT=1.1}rumble(120,0.4);
  hkAvisa('drop',{q:clamp(1-Math.max(0,err-hw*0.45)/((m<c?c-REM_MIN:REM_FIM-c)-hw*0.45),0,1),m,tarde,cedoDemais:P.cedo>0})}

// ----- física
// update: o passo do quadro (fisPasso, o corpo de sempre) e, no fim, os avisos 'quadro' e 'modo'
function update(dt){fisPasso(dt);hkAvisa('quadro',{dt,modo:mode});hkModo()}
function fisPasso(dt){
  t+=dt;
  // Rodada 3A: o mar anda sozinho. MAR.tick avança o relógio de todas as ondas e lê dele a frente da quebra deste lado (curlX), a altura (WV.form) e o quanto cada seção fixa já armou (SEC).
  // Nada aqui olha pro surfista: nem onde ele está, nem a velocidade, nem se está no tubo.
  MAR.tick(dt);
  // gancho de teste (só as cenas antigas 'secao' e 'D-quebra' usam, pondo secNext=t): a onda ganha uma seção de teste a 3,2 alturas à frente da QUEBRA. No jogo secNext nunca é tocado.
  if(secNext<=t&&MAR.atual){secNext=1e9;const c=WV.sec||SEC_CFG.beach,x0=curlX+FACE*3.2,o=MAR.atual;o.lados[MAR.lado].sec.push({x0,x1:x0+rr(c.len[0],c.len[1]),kind:c.kind,sm:1,alt:0,lead:0,k:0,tq:0,ta:MAR.t-o.t0,teste:1})}
  if(popT>0){popT-=dt;if(popT<=0)$('pop').style.opacity=0}
  const d=P.x-curlX,bd=BDW();
  if(P.state==='remada'){remada(dt);camX+=(P.x-camX)*Math.min(1,dt*4);hudTick();return}
  if(P.state==='ride'&&P.fim)fisFim(dt);
  else if(P.state==='ride'){if(fisPe(dt,d,bd))return}
  else if(P.state==='air')fisAr(dt,bd);
  else if(P.state==='wipe')fisQueda(dt);
  // fim da onda: a frente da quebra chegou ao fim do ombro deste lado (WV.len sai do relógio da onda). Ele desliza e a onda segue; no ar, espera pousar.
  if(t>=WV.len&&mode==='play'){if(P.state==='ride')sai('A onda fechou');else if(P.state==='remada'){if(PC.auto)endWave('A onda passou');else PC.perdeu('A onda passou')}}
  fisParticulas(dt);
  camX+=(P.x-camX)*Math.min(1,dt*4);
  hudTick();
}
// ----- os pedaços do passo (antes era tudo uma função só). Cada um é o trecho de sempre, com o mesmo texto; o que era variável do passo chega como parâmetro:
// dt = tempo do quadro (segundos de jogo) · d = distância até a quebra no começo do quadro · bd = a prancha ajustada à onda (BDW) · ly = altura do lip onde ele estava no começo do quadro
// hF = altura dele na parede (0 lip, 1 pé) · g = comando de giro · sn, cs = seno e cosseno do rumo depois da curva · omb, fre, fMar = quanto de ombro, de freio e de água lisa · tetoN = teto de velocidade
// fim da vez sem queda: ele desliza em pé perdendo velocidade e só então vem o resultado
function fisFim(dt){
    // a vez dele acabou (a onda fechou, ele saiu pela frente ou ficou no ombro morto): é a onda que segue. Ele desliza em pé perdendo velocidade por FIM_T segundos e só então vem o resultado.
    P.fim+=dt;P.w=0;P.tr=0;P.inTube=false;P.th+=ang(P.th,Math.cos(P.th)>=0?0.12:Math.PI-0.12)*Math.min(1,dt*3);P.s=Math.max(30*KV,P.s-(40+0.9*P.s)*dt);
    P.x+=Math.cos(P.th)*P.s*dt;P.y=Math.min(P.y+Math.sin(P.th)*P.s*dt+40*dt,TROUGH+FACE*0.2);P.trail.push({x:P.x,y:P.y});if(P.trail.length>40)P.trail.shift();
    if(P.fim>FIM_T*TS)endWave(P.fimWhy);
}
// em pé na onda: a ordem dos pedaços é a ordem das contas de sempre. Devolve true quando o quadro tem que parar ali (caiu no meio)
function fisPe(dt,d,bd){
    GP.rotBuf=0;
    let g=giroIn(dt);const ly=lipY(P.x),hF=(P.y-ly)/Math.max(1,TROUGH-ly);
    g=fisComando(dt,g,hF);
    const omb=sstepJ((d/FACE-OMB.d0)/(OMB.d1-OMB.d0)),fre=P.freio;   // omb: 0 no bolso, 1 no ombro morto
    const fMar=sstepJ(((P.y-TROUGH)/FACE-MARF.d0)/(MARF.d1-MARF.d0));   // 0 na parede e no pé dela, 1 na água lisa lá na frente
    fisCurva(dt,g,bd);
    const sn=Math.sin(P.th),cs=Math.cos(P.th);if(Math.abs(cs)>0.35)P.ls=cs>0?1:-1;
    const tetoN=fisVelocidade(dt,d,bd,ly,hF,sn,cs,omb,fre,fMar);
    fisMarAberto(dt,d,sn,cs,fMar);
    if(fisDrop(dt,sn))return true;
    fisLip(dt,d,bd,ly,sn,cs,tetoN);
    fisManobras(dt,d,bd,ly);
    // tubo: perto da crista, na parte de baixo da face, debaixo do lip que joga. Prancha com tubo alto segura mais.
    const tz=WV.tubeZ*(0.85+0.03*bd.t);
    const inTube=tuboDentro(d,tz,ly);
    tuboConta(dt,d,tz,ly,bd,inTube);
    tuboLinha(dt,d,tz,ly,sn,bd,inTube);if(P.state!=='ride')return true;
    fisRastro(dt,bd,sn,cs);
    fisPerigos(dt,d,bd,ly,sn);
    return false;
}
// o comando vira intenção: aéreo armado pelo gesto, virada de topo, linha do tubo e freio. Devolve o giro que vale
function fisComando(dt,g,hF){
    // aéreo armado pelo gesto: a prancha sobe sozinha até passar do lip (rampa) e não morre no caminho
    if(flArma(hF,g,dt)){g=0;P.w=0;P.s=Math.max(P.s,190*KV);const gi=ang(P.th,FLK.rampa);P.th+=Math.sign(gi)*Math.min(Math.abs(gi),lerp(11,6,clamp(P.fk.h0,0,1))*dt)}
    // virada de topo: chegou no lip sem gesto; a prancha dá a volta e desce de novo (quem já está virando pra baixo por conta própria faz a batida normal)
    else if(P.vt>0){P.vt-=dt;if(Math.abs(g)>0.45&&g*P.vd>0&&arm.lip)arm.lip.auto=0;if(Math.sin(P.th)>0.5)P.vt=0;else g=P.vd}
    // dentro do tubo de verdade, sem comando, a prancha assenta na linha (quem segura uma linha estável passa)
    else if(P.inTube&&P.tuS>0&&Math.abs(g)<0.12&&Math.cos(P.th)>0.3)P.th+=ang(P.th,clamp((TUF.meio-hF)*1.2,-0.22,0.22))*Math.min(1,dt*3);
    {const u=P.fk||P.tarde||P.cedo>0?0:freioPede();P.freio=(P.freio||0)+(u-(P.freio||0))*Math.min(1,dt*(u>(P.freio||0)?FRE.sobe:FRE.solta))}
    return g;
}
// a curva: a prancha gira com um pouco de peso
function fisCurva(dt,g,bd){
    // a prancha entra e sai da curva com um pouquinho de peso (não trava nem para seca)
    P.w=(P.w||0)+(g*bd.turn*TURN_K-(P.w||0))*Math.min(1,dt*16);P.th+=P.w*dt;P.tr=P.w;
    // ângulo da curva atual (aparece ao lado do velocímetro): soma enquanto gira pro mesmo lado
    if(Math.abs(P.w)>0.6){const sg=Math.sign(P.w);if(sg!==P.gs||(P.gt||0)>0.45){P.gs=sg;P.ga=0}P.ga+=Math.abs(P.w)*dt;P.gt=0}else P.gt=(P.gt||0)+dt/TS;
}
// as forças: arrasto, parede, empurrão da onda, tubo, ombro, freio, curva; depois anda. Devolve o teto de velocidade do quadro
function fisVelocidade(dt,d,bd,ly,hF,sn,cs,omb,fre,fMar){
    // velocidade: soma as forças e aplica com um pouco de inércia, pra ganhar e perder embalo de forma suave
    const gk=Math.pow(Math.max(1,WV.maxK),ESC.gE);   // onda grande: mais força da gravidade e menos arrasto, pra subir a parede no mesmo ritmo
    const cz=FIS.cruz>0,arr=bd.drag/Math.max(1,WV.maxK)*(cz?FIS.rig:1),vCr=bd.max*KV*Math.max(1,WV.maxK)*FIS.cruz*lerp(1,WV.push,0.25),fE=cz?vCr*arr/(80*KV+110*KV*WV.push*gk):1;   // com FIS.cruz ligado, vCr é a velocidade em que o empurrão da onda e o arrasto empatam na linha baixa perto da crista (cruzeiro sem bombear); desligado (0), vale a conta de antes
    let ac=-arr*P.s;if(P.turbT>0){P.turbT-=dt;ac-=TURB_A*(P.turb||0)*P.s}const naFace=P.y<TROUGH-2;
    if(naFace)ac+=(sn>0?FIS.desce*bd.acc*WV.push*gk*(1-OMB.desce*omb):FIS.sobe)*KV*sn;                 // desce ganhando, sobe perdendo (sem tranco)
    const oca=tuboOca(),boca=P.inTube?sstepJ(d/(WV.tubeZ*(0.85+0.03*bd.t))):1,pk=(1-0.6*fre)*Math.min(1,pushK(d)*FIS.folga)*lerp(lerp(TUBO_PUSH,TUB.push,oca),1,boca)*lerp(FIS.pushAlto,1,sstepJ((P.y-ly)/Math.max(1,(TROUGH-ly)*FIS.altoH)));
    ac+=fE*80*KV*(1-fMar)*Math.max(0,(pk-PUSH_MIN)/(1-PUSH_MIN));if(naFace&&P.y>lipY(P.x)+8)ac+=fE*110*KV*WV.push*gk*pk;   // a onda empurra, e empurra menos longe da crista (no ombro a prancha perde embalo e a onda alcança) e no fundo do tubo
    if(P.inTube&&!P.tuboSec)ac-=TUB.arr*oca*(1-boca)*P.s;   // fundo do tubo de onda oca: a espuma segura um pouco (some na boca). É da onda: depende só de onde ele está em relação à quebra
    if(P.inTube&&P.tuboFaixa)ac-=TUF.seg*clamp((WV.tubo||3)-3,0,1)*clamp((TUF.meio-hF)/Math.max(0.05,TUF.meio-P.tuboFaixa.topo),0,1)*P.s;   // linha alta dentro do tubo: segura e deixa a cortina passar por ele
    if(omb>0)ac-=OMB.k*omb*Math.max(0,P.s-OMB.v*KV);
    if(fre>0.02)ac-=FRE.k*fre*Math.max(0,P.s-FRE.min*KV);
    if(P.tuboFaixa&&P.tuboFaixa.risco>0)ac-=((WV.tubo||3)>3?1.1:0.15)*P.tuboFaixa.risco*P.s;   // raspou no teto ou na base: freia na hora, antes de derrubar
    if(GP.rt>0.1&&naFace)ac+=150*KV*GP.rt;
    P.tb=Math.max(P.inTube?0.22*(1-oca):0,(P.tb||0)-dt*0.055);if(P.inTube)ac+=75*KV*sstepJ((boca-0.45)/0.5);if(P.cu>0){const a=Math.min(P.cu,P.cur*dt);P.s+=a;P.cu-=a}     // perto da boca a parede volta a empurrar (embalo de saída) e o teto sobe por um tempo. Saída boa de tubo fundo: o cuspe entra em 0,2 s
    {const wr=Math.min(1.2,Math.abs(P.w)/(bd.turn*TURN_K));ac-=FIS.curva*wr*wr*P.s*(1.3-0.06*bd.e)}   // curva custa embalo de forma contínua: quanto mais fechada e mais rápida, mais perde (prancha estável perde menos)
    P.ac=(P.ac||0)+(ac-(P.ac||0))*Math.min(1,dt*5);P.s+=P.ac*dt;
    if(P.dp>0){const a=Math.min(P.dp,P.dpr*dt*clamp(sn/0.9,0.25,1.1));P.s+=a;P.dp-=a}   // embalo do drop entrando aos poucos (mais rápido apontando pra baixo)
    const tetoN=bd.max*KV*WV.maxK*(1+(P.tb||0));
    P.s=clamp(P.s,40*KV,tetoN);
    P.x+=cs*P.s*dt;P.y+=sn*P.s*dt;
    // aéreo armado: completa a subida que falta pra chegar no lip na hora marcada (entra em 0,05 s pra não dar tranco)
    if(P.fk){const falta=(P.y-lipY(P.x)+2)/Math.max(0.03,P.fk.T-P.fk.t);P.y-=Math.max(0,falta+sn*P.s)*clamp(P.fk.t/0.05,0.2,1)*dt}
    return tetoN;
}
// a água lisa na frente da onda
function fisMarAberto(dt,d,sn,cs,fMar){
    // Água lisa na frente da onda (rodada 4): saiu do alcance da onda, a prancha freia forte e aos poucos, sem ir embora, e continua virando. A onda segue vindo: alcança quem parou,
    // e apontar de volta pra parede devolve a velocidade. A vez só acaba se a onda passar por ele ou se ele ficar parado lá.
    if(P.y>TROUGH){const off=(P.y-TROUGH)/FACE,fl=clamp(off/0.3,0,1);P.s-=((50+0.3*P.s)*fl+MARF.k*fMar*P.s)*(sn<-0.2?0.3:1)*dt;P.y-=(150+MARF.vem*fMar)*KV*dt;P.frente=off>0.35;if(P.frente)P.foiMar=1;
      if(P.foiMar&&sn<-0.2)P.s=Math.max(P.s,Math.min(MARF.vs*KV,P.s+MARF.volta*KV*dt));
      P.marT=off>0.12?(P.marT||0)+dt/TS:P.marT||0;if(cs>-0.4)P.x+=Math.max(0,WV.curlV*MARF.leva-cs*P.s)*fl*(1-sstepJ((P.marT-MARF.avisa)/1))*dt;P.s=Math.max(P.s,lerp(MARF.piso,40,sstepJ((P.marT-MARF.avisa)/1.5))*KV);arm.flat=off>0.12&&P.s<70*KV?(arm.flat||0)+dt/TS:Math.max(0,(arm.flat||0)-dt);
      if(off>0.12&&d<-FACE*0.45)sai('A onda passou por você');else if(arm.flat>MARF.parado)sai('Parou na frente da onda')}
    else{P.marT=Math.max(0,(P.marT||0)-dt*2);if(P.foiMar&&(P.s>MARF.vs*KV||P.y<TROUGH-FACE*0.35))P.foiMar=0;if(P.foiMar)P.s=Math.min(MARF.vs*KV,P.s+MARF.volta*KV*dt);P.frente=false;arm.flat=Math.max(0,(arm.flat||0)-dt*2)}
}
// drop atrasado (enterra o bico) e drop cedo demais (para e cai). Devolve true se caiu por cedo demais
function fisDrop(dt,sn){
    // drop bem atrasado: a parede está em pé demais. Quem chega no pé da onda ainda apontando reto pra baixo enterra o bico; qualquer virada antes disso salva
    if(P.tarde){if(sn<0.6||t-(P.t0||0)>1.8)P.tarde=0;else if(P.tarde>TARDE_RISCO&&sn>0.9&&P.y>TROUGH-FACE*0.1)wipe('Enterrou o bico no drop')}
    // drop cedo demais: a onda ainda não levantava ninguém; ele fica em pé, a prancha para e ele cai
    if(P.cedo>0){P.cedo-=dt;P.s=Math.max(40*KV,P.s-60*KV*dt);if(P.cedo<=0){wipe('Levantou cedo demais');return true}}
    return false;
}
// o lip: batida, saída pro aéreo, virada de topo ou floater
function fisLip(dt,d,bd,ly,sn,cs,tetoN){
    // lip: quem chega no topo já virando pra baixo BATE no lip e volta (batida); quem chega reto ou puxando pra cima sai pro aéreo,
    // em qualquer velocidade; quem chega de lado segura no lip (floater)
    if(P.y<ly+6&&sn<0){
      const u=-P.s*sn,steep=(TROUGH-ly)/FACE,wv=LIP_VIRA*bd.turn*TURN_K,vira=!P.fk&&(P.w>wv||(P.ls<0&&P.w<-wv));   // vira: já está girando com o comando de descer (ou, se vinha andando pro lado da espuma, girando pra qualquer lado). Girar pra cima andando pra frente é puxar o aéreo
      if(vira){const dw=P.w>0?1:-1,falta=(((dw>0?0.9:Math.PI-0.9)-P.th)*dw%TAU+TAU)%TAU;   // o lip empurra o bico de volta pra baixo, no sentido em que a prancha já gira
        P.y=ly+6;P.s-=30*KV*dt;if(falta<Math.PI*1.2)P.th+=dw*Math.min(falta,1.2)*LIP_PIVO*dt;
        if(arm.lip?!arm.lip.hit:P.s>170*KV){arm.lip=arm.lip||{t:t,s:P.s};arm.lip.hit=1;arm.lip.st=-sn;arm.lip.top=0;spray(P.x,P.y,16,230,-Math.PI/2)}}   // tocou o lip: marca a batida e solta um leque de spray
      else if(steep>0.35&&sn<-0.22&&(P.fk||!ptr.on&&!(P.vt>0)&&(P.g||0)<-0.4&&sn<-FLK.segA&&P.s>FLK.segS*tetoN)){   // rodada 5: só voa com gesto (ou toque duplo); sem gesto, só no teclado e no controle, segurando pra cima e chegando rápido e empinado
        P.state='air';P.th0=P.th;P.vx=Math.abs(ang(P.th,-Math.PI/2))<0.95?Math.max(cs*P.s*0.85,WV.curlV*1.05):cs*P.s*0.85;   // no ar ele acompanha a onda, não fica pra trás da crista
        const us=Math.max(u,150*KV),pux=1+FIS.arPux*(P.fk?P.fk.f:sstepJ((-(P.g||0)-0.2)/0.6));P.vy=-Math.min(0.5*GRAV*AIR_TMAX*TS,Math.max(P.fk?0.5*GRAV*TS*(0.84+0.1*P.fk.f):0,(us>AIR_U0?AIR_U0+(us-AIR_U0)*AIR_UK:us)*FIS.arK*pux*AIR_SZ()*clamp(1.75-0.8*bd.air,0.55,1.1)));P.ac=0;P.top=P.y;P.tr=0;P.lipD=d;   // puxando pra cima na saída, o aéreo sai maior
        P.arc=Math.atan2(P.vy,P.vx);P.rel=ang(P.arc,P.th);P.rb=P.rel;P.gir=0;P.alvo=null;P.forc=0;P.vai=0;P.spin=0;P.trava=Math.abs(P.g||0)>0.2?Math.sign(P.g):0;P.w=0;P.airT=0;P.tuS=0;P.tuR=0;P.tuboFaixa=null;P.fkA=!!(P.fk&&P.fk.dedo&&ptr.on);if(P.fkA){P.trava=0;ptr.y0=ptr.cy}P.arF=P.fk?P.fk.f:-1;P.fk=null;FL.p=null;ptr.x0=ptr.cx;   // arF: força do gesto (0 a 1) ou -1 se saiu sem gesto
        GP.rotBuf=0;GP.rotT=9;
        spray(P.x,P.y,30,200,-Math.PI/2);
        hkAvisa('aereoSai',{gesto:P.arF});
      }
      else if(P.fk&&steep>0.35)P.y=ly+6;
      else if(sn<-0.22){   // chegou no lip sem gesto: virada de topo, volta pra parede
        P.y=ly+6;if(!(P.vt>0)){P.vt=VIR.t;P.vd=cs>=-0.6?1:-1;P.s*=1-VIR.perde;arm.lip=arm.lip||{t:t,s:P.s,mx:-sn};arm.lip.hit=1;arm.lip.st=-sn;arm.lip.top=0;arm.lip.auto=1;spray(P.x,P.y,12,170,-Math.PI/2)}
        P.th+=P.vd*3.5*dt}
      else{P.y=ly+6;P.s-=60*KV*dt;P.th+=ang(P.th,cs>=0?0.2:Math.PI-0.2)*4*dt}
    }
}
// conta as manobras: cavada, batida, rasgada, floater, hang ten
function fisManobras(dt,d,bd,ly){
    // detecção de manobras
    const now=t,sn2=Math.sin(P.th),cs2=Math.cos(P.th);
    if(P.y>TROUGH-FACE*0.3&&sn2>0.35&&P.s>200*KV)arm.bottom={t:now,s:P.s,mx:Math.max(sn2,arm.bottom&&now-arm.bottom.t<0.5?arm.bottom.mx:0)};
    // rodada 5: só conta curva de verdade (desceu e subiu bem apontado). Correção de linha não é manobra
    if(arm.bottom&&sn2<-0.62){if(now-arm.bottom.t<1.6&&arm.bottom.mx>0.6)add('Cavada',0.15+0.5*Math.min(1.1,arm.bottom.s/(450*KV)));arm.bottom=null}
    // batida: subiu até perto do lip e virou pra baixo. Bater mesmo no lip vale cheio; virar um pouco antes (até 28% da face) vale menos
    if(P.y<ly+FACE*0.28&&sn2<-0.25&&P.s>170*KV&&!arm.lip)arm.lip={t:now,s:P.s,st:-sn2,top:1,mx:-sn2};
    // "vertical" é medido na hora em que toca o lip (ou no ponto mais alto, se virou antes de tocar)
    if(arm.lip){const al=(P.y-ly)/FACE;arm.lip.mx=Math.max(arm.lip.mx||0,-sn2);if(!arm.lip.hit&&al<arm.lip.top&&sn2<0){arm.lip.top=al;arm.lip.st=-sn2}
      if(sn2>0.3&&now-arm.lip.t<1.2){const auto=arm.lip.auto,vert=arm.lip.st>0.92,alt=1-0.35*clamp((arm.lip.top-0.06)/0.2,0,1);
        if(auto){if(arm.lip.mx>0.6)add('Virada de topo',0.35)}
        else if(arm.lip.mx>0.62)add(vert?'Batida vertical':'Batida',((vert?1.1:0.7)+1.0*Math.min(1.1,arm.lip.s/(450*KV))+0.6*arm.lip.st)*alt);
        spray(P.x,P.y,vert?60:45,vert?340:300,-Math.PI/2-(cs2>0?0.6:-0.6));arm.lip=null}
      else if(now-arm.lip.t>1.4)arm.lip=null}
    if(cs2<-0.45&&P.s>150*KV&&!arm.cut)arm.cut={t:now};
    if(arm.cut&&cs2>0.45){if(now-arm.cut.t<3.2)add('Rasgada',0.9+1.4*Math.min(1.1,P.s/(450*KV)));spray(P.x,P.y,30,240,cs2>0?Math.PI:0);arm.cut=null}
    // floater: andar por cima do lip numa seção que está quebrando
    if(P.y<=ly+9&&cs2>0.5&&(d<240||(SEC&&P.x>SEC.x0&&P.x<SEC.x1&&SEC.k>0.6))){arm.float+=dt;if(arm.float>0.7){add('Floater',1.4+0.5*Math.min(1,P.s/(400*KV)));arm.float=-9}}
    else if(arm.float>0)arm.float=0;else if(arm.float<0&&P.y>ly+30)arm.float=0;
    if(bd.id==='long'&&Math.abs(P.tr)<0.5&&P.s>200*KV&&P.y<TROUGH-10){arm.hang=(arm.hang||0)+dt;if(arm.hang>2.2){add('Hang ten',1.7);arm.hang=0}}else arm.hang=0;
}
// rastro na água e a estatística da onda (velocidade média, tempo parado)
function fisRastro(dt,bd,sn,cs){
    if(Math.abs(P.tr)>1.5&&P.s>170*KV)spray(P.x-cs*14,P.y-sn*14,Math.min(6,Math.abs(P.tr)*P.s/(260*KV))|0,P.s*0.5,P.th+Math.PI+(P.tr>0?-1.3:1.3));
    P.trail.push({x:P.x-cs*22,y:P.y-sn*22});if(P.trail.length>40)P.trail.shift();
    // estatística da onda (velocidade média e tempo "parado" pra fluidez)
    ride.time+=dt;ride.spd+=P.s*dt;if(P.s<bd.max*KV*0.42)ride.stall+=dt;
}
// perigos: a seção que fecha, a espuma e a crista
function fisPerigos(dt,d,bd,ly,sn){
    // perigos: a espuma engole; o lip cai em cima (tubo bom = mais margem)
    const marg=(bd.t-5)*3+(bd.e-5)*1.5;
    // seção que fecha: depois que o lip dela cai (SEC_CAI s depois de armar toda), quem está na parte de cima da face embaixo dela leva o lip na cabeça.
    // Por baixo é tubo; em cima do lip (floater) ou no ar passa; quem já vem descendo com o lip, ou sobe reto pra bater nele, também passa.
    if(SEC&&SEC.kind==='close'&&(SEC.tq||0)>SEC_CAI&&P.x>SEC.x0+40&&P.x<SEC.x1-40&&P.y>ly+12&&P.y<=ly+FACE*0.3&&sn<0.35&&sn>-0.6)P.secT=(P.secT||0)+dt;else P.secT=Math.max(0,(P.secT||0)-dt*2);
    if(P.secT>SEC_PEGA)wipe('A seção fechou em você');
    // espuma e crista: a queda não é na hora. Conta o tempo dentro da zona de perigo (mais depressa quanto mais pra trás) e só cai se a pessoa ficar lá; saindo, o contador volta
    const ze=WV.eat-marg,zc=30-marg*0.6;
    if(d<ze&&P.y<TROUGH+FACE*0.12)P.espT=(P.espT||0)+dt*(1+clamp((ze-d)/30,0,4));else P.espT=Math.max(0,(P.espT||0)-dt*3);   // no mar aberto, longe da onda, a espuma ainda não chegou
    if(d<zc&&P.y<ly+FACE*0.3&&sn<0.25)P.criT=(P.criT||0)+dt*(P.vt>0?0.4:1)*(1+clamp((zc-d)/35,0,4));else P.criT=Math.max(0,(P.criT||0)-dt*3);   // quem já virou pra baixo está descendo junto com o lip: escapa
    if(P.espT>FIS.espumaT)wipe(P.tuS>0?'A espuma te engoliu no tubo':P.inTube||arm.tube>0.3?'O tubo fechou em você':'A espuma te engoliu');
    else if(P.criT>FIS.cristaT)wipe('A crista caiu em você');
    if(d>1500&&P.s<70*KV)sai('Você saiu da onda');
}
// no ar: o voo, o giro e o pouso
function fisAr(dt,bd){
    P.airT=(P.airT||0)+dt/TS;if(P.trail.length)P.trail.shift();P.vy+=GRAV*dt;P.x+=P.vx*dt;P.y+=P.vy*dt;P.top=Math.min(P.top,P.y);
    const va=Math.atan2(P.vy,P.vx);
    P.arc+=ang(P.arc,va)*Math.min(1,dt*6);
    // P.gir: giro feito desde a decolagem. P.rb: diferença entre a prancha e a trajetória na saída. Ela se ajusta sozinha no voo:
    // sobra só um pouco pro lado de pousar mais chapado (bico menos enterrado, até uns 17 graus), o resto some. Girando, some tudo (o giro fica igual pros dois lados)
    const sp=airSpin(dt,bd),rbA=(P.vx>=0?clamp(P.rb,-0.3,0):clamp(P.rb,0,0.3))*clamp(1-Math.abs(P.gir),0,1);
    // tR: tempo de voo que falta (queda livre até a altura do lip). vg: giro por segundo desta prancha.
    // P.alvo: decidido no instante de soltar o giro (0 = volta pra reto, uma volta = completa o 360). A ajuda acelera o que for preciso pra chegar lá antes do pouso.
    // P.forc: segurando o giro numa prancha lenta que não chega nem a meia volta até pousar, a prancha vai e volta pra reto sozinha (a tempo de pousar).
    const tR=Math.max(dt,(-P.vy+Math.sqrt(Math.max(0,P.vy*P.vy+2*GRAV*(lipY(P.x)+6-P.y))))/GRAV),vg=spinMax(bd)*0.66;
    if(P.forc){sp.d=0;sp.active=false}
    P.gir=clamp(P.gir+sp.d,-AIR_ROTCAP*TAU,AIR_ROTCAP*TAU);P.rb+=(rbA-P.rb)*Math.min(1,dt*4);
    const ga=Math.abs(P.gir);
    // Segurando o giro, decide com o tempo de voo que falta (sempre igual pra mesma situação, sem sorte na borda):
    // dá tempo de fechar o 360 girando no máximo AIR_GMAX vezes o giro da prancha: a ajuda distribui o que falta pelo voo inteiro (fecha junto com o pouso), sem arrancada no fim;
    // não dá tempo (salto curto ou prancha lenta): a prancha gira até onde ainda consegue voltar e volta pra reto sozinha (pousa aéreo reto, nota menor), em vez de cair no meio do giro.
    if(sp.active){P.alvo=null;if(ga<TAU){if(P.vai||ga+vg*AIR_GMAX*0.97*tR>=TAU*0.97){P.vai=1;const falta=TAU-ga;P.gir+=Math.sign(P.gir)*Math.min(falta,Math.max(0,Math.min(falta/Math.max(dt,tR*0.97),vg*AIR_GMAX)*dt-Math.abs(sp.d)))}
      else if(vg*AIR_AJUDA*tR*0.75<=ga){P.alvo=0;P.forc=1}}}
    else{
      if(P.alvo==null&&ga<=AIR_MAXROT*TAU)P.alvo=ga<AIR_VOLTA*TAU?0:Math.sign(P.gir)*TAU;
      if(P.alvo!=null){const df=P.alvo-P.gir,ad=Math.abs(df);P.gir+=Math.sign(df)*Math.min(ad,Math.max(Math.min(ad*Math.min(1,dt*ASSIST*spinK(bd)),vg*AIR_AJUDA*dt),ad*dt/Math.max(dt,tR*0.75)))}}
    P.rel=P.rb+P.gir;P.spin=P.gir;P.th=P.arc+P.rel;
    const ly=lipY(P.x);ride.time+=dt;ride.spd+=Math.hypot(P.vx,P.vy)*dt;
    if(P.y>=ly+6&&P.vy>0){
      // o pouso é julgado pelo ângulo entre a prancha e o voo (P.rel), igual pros dois lados do giro
      if(P.alvo!=null&&P.gir!==P.alvo){P.gir=P.alvo;P.rel=P.rb+P.gir;P.spin=P.gir}
      const mis=ang(0,P.rel),am=Math.abs(mis),tol=LAND_TOL*Math.pow(bd.wTol/7.4,0.9),turns=Math.abs(P.gir)/TAU;
      // pousa limpo dentro da tolerância; um pouco além dela pousa de lado (derrapa, perde embalo, nota suja); mais que isso cai
      // pulinho curto (menos de 0,35 s) que volta com o bico ainda pra cima não derruba: assenta de lado no lip
      let lado=am>=tol,thP=lado?va+Math.sign(mis)*tol*0.8:va+mis;const pulo=P.airT<0.35&&Math.sin(thP)<=-0.2;if(pulo){lado=true;thP=Math.cos(thP)>=0?-0.15:Math.PI+0.15}
      if(turns>AIR_MAXROT)wipe('Girou demais e caiu de costas');
      else if(am<tol*AIR_LADO&&Math.sin(thP)>-0.2){
        const rots=Math.round(turns),q=lado?0:1-am/tol;
        P.state='ride';P.arT=P.airT;P.w=0;P.ac=0;P.y=ly+8;P.th=thP;P.s=clamp(Math.hypot(P.vx,P.vy)*(lado?0.5:FIS.pouso+0.15*q),(lado?150:200)*KV,(bd.max-40)*KV);
        const h=ly-P.top;
        add(rots>0?'Aéreo 360':'Aéreo',(rots>0?3.9+h/60:1.2+h/70)*(lado?0.45:0.72+0.28*q),lado?'pousou de lado':q<0.4?'aterrissagem suja':'',P.lipD);
        spray(P.x,P.y,25,200,-Math.PI/2);arm.lip=null;arm.bottom=null;GP.rotBuf=0;if(ptr.on)ptr.x0=ptr.cx;
      }else wipe('Caiu do aéreo');
      hkAvisa('aereoPousa',{ok:P.state==='ride',t:P.airT,voltas:turns,deLado:lado});
    }
}
// a vaca: afunda um pouco e a vez acaba
function fisQueda(dt){
    P.wt+=dt;P.y=Math.min(P.y+120*KV*dt,TROUGH+20);P.x+=40*KV*dt;P.th+=8*dt;
    if(P.wt>(PC.auto?WV.wipeT:Math.min(WV.wipeT,1.05*TS))){if(PC.auto||P.pe)endWave(P.why);else PC.perdeu(P.why)}   // rodada 3B: em 1,05 s já está de volta no pico
}
// as partículas de água
function fisParticulas(dt){
  // partículas (a névoa do lip é gerada no 3D)
  for(const p of parts){p.l-=dt;p.vy+=(p.mist?10:500)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=(p.vz||0)*dt}
  parts=parts.filter(p=>p.l>0);if(parts.length>700)parts.splice(0,parts.length-700);
}
