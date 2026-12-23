// Haole Simulator 3D · estado do jogo, entrada (toque, teclado, controle Xbox), física da onda e da prancha,
// mar que muda com o tempo, modo tempestade, manobras, notas dos juízes (regras WSL) e bateria.
// O desenho 3D fica em cenario.js (Three.js). Rivais em rivais.js (RIVAIS), escolha em pickRival() no fim deste arquivo.
//
// A física roda num "mapa" 2D da face da onda: x = ao longo da onda (sentido em que ela quebra),
// y = altura na face (y cresce pra baixo, como no jogo 2D: TROUGH é o pé, lipY(x) é o lip).
// cenario.js transforma (x, y) num ponto da face 3D curvada.
const cv=document.getElementById('c');let ctx=null;   // #c é WebGL (cenario.js); ctx só existe nas prévias 2D do menu
const $=id=>document.getElementById(id);
let W=innerWidth,H=innerHeight;
const TROUGH=440,TAU=Math.PI*2;
// FACE: altura da face (unidades do jogo). 250 ≈ 6 pés. Muda a cada onda conforme o pico e o mar.
let FACE=250;
// Espelho da onda: 1 = direita, -1 = esquerda (a simulação é sempre de direita; o 3D e a entrada são espelhados)
let MIR=1;
// ----- ritmo do jogo
// TS: segundos de jogo por segundo real. KV: escala de todas as velocidades da prancha.
const TS=1.15,KV=0.83,TURN_K=0.8,WAVE_T=22,CURL_V=248;   // WAVE_T e as durações por tipo de pico (len, em waveProfile) são em segundos de jogo: dividir por TS dá o tempo real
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
function resize(){W=innerWidth;H=innerHeight;if(typeof cena3dResize==='function')cena3dResize()}
addEventListener('resize',resize);

const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const ang=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const hash=n=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)};
const lerp=(a,b,k)=>a+(b-a)*k;

// ----- estado
// camX: centro da câmera ao longo da onda (unidades do jogo); serve pra gerar espuma/névoa perto da tela.
let mode='menu',t=0,curlX=0,camX=0,P,parts=[],man,sum,counts,arm,fell,endMsg,endT,ride;
// heat.rival = total final do rival (2 melhores ondas; mapa.js usa esse número). heat.riv = quem é + as 3 notas.
let heat={wave:0,scores:[],rival:0,riv:null};
let best=0;try{best=+localStorage.getItem('mareAltaBest')||0}catch(e){}
const keys={};let ptr={on:false,cx:0,cy:0};

// ----- mar que muda com o tempo
// A cada MAR_PERIODO (tempo real) o mar de cada pico muda de condição. A ordem é sorteada por pico,
// mas é a mesma pra qualquer pessoa no mesmo horário (semente = horário + id do pico).
// tam: × tamanho · wob: ondulação/vento na face · curl: velocidade da crista · hollow: quanto o lip joga (tubo)
// taper: parede longa (>1) ou ombro que cai cedo (<1) · secK: × força das seções que fecham
const MAR_PERIODO=4*60*1000;
const MARES=[
  {id:'mexido',n:'Pequeno e mexido',tam:0.75,wob:1.9,curl:0.97,hollow:0.8,taper:0.85,secK:1.2,peso:2},
  {id:'normal',n:'Normal',tam:1,wob:1,curl:1,hollow:1,taper:1,secK:1,peso:4},
  {id:'classico',n:'Clássico',tam:1.1,wob:0.55,curl:1,hollow:1.15,taper:1.35,secK:0.7,peso:3},
  {id:'grande',n:'Série grande',tam:1.35,wob:1,curl:1.05,hollow:1.1,taper:1.1,secK:1,peso:2},
  {id:'fechando',n:'Fechadeira',tam:1.05,wob:1.2,curl:1.3,hollow:0.95,taper:0.8,secK:1.5,peso:1.5}];
// tempestade: onda perfeita (grande, oca, limpa, parede longa, sem fechar), num dia de sol
const TEMPESTADE={id:'tempestade',n:'Tempestade',tam:1.4,wob:0.3,curl:1,hollow:1.4,taper:2.2,secK:0,peso:0};
let STORM=false;try{STORM=localStorage.getItem('haoleStorm')==='1'}catch(e){}
// ----- jogo livre: modo separado da carreira (qualquer pico, mar e tempestade à escolha, ondas sem fim, sem rival nem bateria).
// LIVRE.on = está no jogo livre. pico = id do pico (null = onda padrão). mar = índice de MARES (-1 = sorteado a cada onda; sort guarda o sorteio).
// A escolha fica em localStorage 'haoleLivre' (chave própria: não toca no save da carreira nem no 'haoleStorm' do menu).
const LIVRE={on:false,pico:null,mar:-1,storm:false,sort:1,antes:null};
try{const s=JSON.parse(localStorage.getItem('haoleLivre')||'null');if(s){LIVRE.pico=typeof s.pico==='string'?s.pico:null;LIVRE.mar=s.mar>=0&&s.mar<MARES.length?s.mar|0:-1;LIVRE.storm=!!s.storm}}catch(e){}
function livreSalva(){try{localStorage.setItem('haoleLivre',JSON.stringify({pico:LIVRE.pico,mar:LIVRE.mar,storm:LIVRE.storm}))}catch(e){}}
function livreSorteia(){let a=Math.random()*MARES.reduce((x,m)=>x+m.peso,0);LIVRE.sort=1;for(let i=0;i<MARES.length;i++){a-=MARES[i].peso;if(a<=0){LIVRE.sort=i;break}}}
function livreMar(){return LIVRE.storm?TEMPESTADE:MARES[LIVRE.mar>=0?LIVRE.mar:LIVRE.sort]}
function strHash(s){let h=7;for(const c of String(s||''))h=(h*31+c.charCodeAt(0))>>>0;return h}
function marIdx(sp,slot){const r=hash(slot*0.913+strHash(sp&&sp.id)%997*0.37+1.7);let a=r*MARES.reduce((x,m)=>x+m.peso,0);
  for(let i=0;i<MARES.length;i++){a-=MARES[i].peso;if(a<=0)return i}return 1}
function marAtual(){if(LIVRE.on)return livreMar();if(STORM)return TEMPESTADE;const slot=Math.floor(Date.now()/MAR_PERIODO);return MARES[marIdx(curPico(),slot)]}
function marMudaEm(){return MAR_PERIODO-Date.now()%MAR_PERIODO}
function setStorm(on){STORM=!!on;try{localStorage.setItem('haoleStorm',STORM?'1':'0')}catch(e){}stormBtn();hudMar()}
function stormBtn(){const b=$('bStorm');if(b)b.lastChild.textContent=STORM?'Modo tempestade: ligado':'Modo tempestade: desligado';
  document.body.classList.toggle('storm',STORM)}

// ----- perfil da onda por pico (PICO_ATUAL vem de picos.js/mapa.js; sem pico = onda padrão de direita)
const SEC_CFG={ // seções: 'close' = trecho que fecha rápido (tem que correr); 'wall' = parede que levanta à frente
  beach:{kind:'close',gap:[4.5,8],len:[240,460],sm:[1.2,1.3]},
  reef:{kind:'close',gap:[8,13],len:[170,300],sm:[1.15,1.25]},
  point:{kind:'wall',gap:[5.5,8.5],len:[360,620],sm:[1.06,1.14]}};
// ----- tela do pico (rodada 3B): o desenho, o toque e o anel ficam em pico.js. PC.on = a tela do pico está sendo desenhada (mode 'pico').
// PC.auto = caminho programático, SEM a tela do pico: startHeat e startLivre já escolhem a onda e o ponto sozinhos (newWave) e endWave abre o cartão de resultado antigo.
// É o que os medidores sem tela (simular.js) e as cenas de foto antigas (t.html) usam. No jogo de verdade pico.js põe PC.auto=false.
const PC={on:false,auto:true};
let WV={ft:6,tipo:'beach',fundo:null,agua:null,pool:false,lado:'Direita',nome:'',curlV:CURL_V,push:1,maxK:1,
  throwK:1,tubeK:1,tubeZ:85,taper:1,wob:6,len:WAVE_T,bonus:1,cap:10,wipeK:0.85,wipeT:1.6,eat:-25,sec:null,hollow:1,mar:MARES[1],storm:false};
// SEC: a seção DESTE lado da onda que está armando agora (null se nenhuma); é um dos objetos da lista fixa da onda (WV.secs). secNext: só um gancho de teste das cenas antigas (ver update).
let SEC=null,secNext=1e9;
// ----- ritmo da onda (rodada 3A)
// A frente da quebra (curlX) não é mais empurrada quadro a quadro: ela é LIDA do relógio da onda (bloco MAR, mais abaixo). Cada onda nasce com uma tabela "tempo x posição" da frente,
// calculada só com coisas da própria onda. Com surfista rápido, lento ou sem ninguém, a frente está no mesmo lugar na mesma hora.
// CURL_INI: a quebra nasce no pico andando a essa fração do ritmo e chega ao ritmo cheio depois de CURL_INI_T segundos de caminho;
// CURL_SEC = teto do quanto a frente corre a mais varrendo uma seção que já fechou; CURL_FIM = quanto ela corre a mais no fim do ombro (últimos 4 s de caminho). WV.cv = velocidade da frente agora, WV.ck = WV.cv / WV.curlV.
const CURL_INI=0.8,CURL_INI_T=1.7,CURL_SEC=1.28,CURL_FIM=0.22;
// Empurrão da onda: cheio até PUSH_D0 alturas de onda à frente da crista, cai de forma contínua até PUSH_MIN em PUSH_D1 alturas (ir pro ombro custa velocidade).
const PUSH_D0=1.1,PUSH_D1=4.2,PUSH_MIN=0.22;
function pushK(d){return 1-(1-PUSH_MIN)*sstepJ((d/FACE-PUSH_D0)/(PUSH_D1-PUSH_D0))}
// Zona do tubo: comprimento do trecho à frente da crista em que o lip joga. Cresce com o quanto a onda é oca (onda cheia: curto; Pipeline e tempestade: comprido).
// Dentro do tubo a onda empurra menos no fundo (TUBO_PUSH) e cheio na boca: quem entra devagar ou fundo demais vai ficando pra trás e é engolido;
// pra sair tem que trazer velocidade ou bombear (descer e subir lá dentro). Perto da boca o tubo cospe (embalo de saída).
// TUBO_Z1: acima de "oca normal" (1,0) a zona cresce mais depressa, pra onda de bancada oca (Pipeline) ter tubo comprido já em mar normal.
const TUBO_Z0=4,TUBO_Z1=11,TUBO_ZMAX=4.1,TUBO_PUSH=0.58;
function tuboZk(hollow){return clamp(1+TUBO_Z0*(hollow-0.8)+TUBO_Z1*Math.max(0,hollow-1),1,TUBO_ZMAX)}
// Rodada 2: tuboFmax = teto da zona do tubo em ALTURAS DE ONDA (a tela mostra só 1,2 altura à frente do surfista no computador e 1,6 no celular deitado).
// TUBO_ALC: até onde o lip joga, em zonas; WV.tubeR guarda esse alcance em unidades.
// Rodada 3A: SAÍRAM as duas regras que olhavam pro jogador: a crista correr mais com alguém no tubo (CURL_TUBO) e a prancha andar junto com a crista lá dentro (TUBO_DV0, TUBO_DV1, TUBO_ACEL, TUBO_FREIA, TUBO_SOLTA).
// A duração do tubo sai só da onda: a zona onde o lip joga anda com a frente da quebra (relógio da onda) e, lá no fundo, a parede empurra menos (TUBO_PUSH em onda cheia ou normal, TUBO_PUSH_OCA em onda oca).
// Quem entra fundo anda pouco mais rápido que a quebra e ganha velocidade conforme chega na boca, onde a parede volta a empurrar cheio; quem entra devagar ou fundo demais é engolido.
// TUBO_ARR: arrasto a mais no fundo do tubo de onda oca (a bola de espuma segura a rabeta), some na boca. TUBO_TETO: quanto o teto de velocidade sobe na saída (antes 22%).
// TUBO_CUSPE: embalo extra na saída pela boca (unidades), só depois de um tubo de TUBO_CUSPE_T0 segundos de relógio ou mais (cheio com TUBO_CUSPE_T1). TUBO_CUSPE_D: e só pra quem esteve fundo (a menos dessa fração da zona, contada da crista).
// TUB (ajustes do tubo de onda oca, todos da onda): push = quanto a parede empurra no fundo do tubo; arr = arrasto a mais no fundo (a espuma segura a rabeta; some na boca);
// ocaLen = comprimento das seções ocas em alturas de onda; ocaSm = quanto a frente da quebra corre a mais numa seção oca (a parede quebra depressa: é ali que o tubo é longo e tem que sair com velocidade).
// ocaZmax = teto da zona crescida, em alturas de onda (a tela mostra uns 1,4 à frente do surfista).
// ocaZ = quanto a zona do tubo cresce enquanto a quebra varre uma seção oca (o lip joga mais longe ali: WV.tubeZ e WV.tubeR mudam aos poucos, pelo relógio da onda).
const TUB={push:0.58,arr:0.1,ocaLen:[2.5,4],ocaSm:1.18,ocaZ:0.35,ocaZmax:1.3};
const TUBO_ALC=1.3,TUBO_CUSPE=125,TUBO_CUSPE_T0=1.3,TUBO_CUSPE_T1=2.4,TUBO_TETO=0.12,TUBO_CUSPE_D=0.6;
function tuboFmax(hollow){return clamp(0.85+(hollow-1),0.6,1.15)}
// tuboOca: o quanto a onda é oca (0 em onda cheia ou normal, onde o tubo é um instante; 1 em onda oca como Pipeline, Teahupoo e tempestade). Só escolhe quanto a parede empurra e segura no fundo do tubo (TUB.push, TUB.arr)
function tuboOca(){return sstepJ(((WV.hollow||1)-0.97)/0.2)}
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
// SEC_CAI: quanto tempo depois de armar toda o lip da seção cai. SEC_PEGA: quanto tempo no alto embaixo dela até cair (os dois em segundos de jogo)
const SEC_CAI=0.4,SEC_PEGA=0.25;
// Onde a seção fica: sorteado no NASCIMENTO da onda (ladoDaOnda, bloco MAR), em lugares fixos ao longo dela. SEC_ARMA: segundos de jogo que ela leva armando (o lip embranquece e engrossa) antes de o lip cair.
// SEC_GAP: segundos de caminho da frente somados ao intervalo do tipo de pico entre uma seção e a próxima (antes esse tempo era o de a seção nascer e armar na frente do surfista).
const SEC_ARMA=2.5,SEC_GAP=3;
// ----- rodada 4
// FLK, aéreo por gesto: um arrasto rápido no sentido de SUBIR arma o aéreo e a prancha segue sozinha até passar do lip, mesmo com o dedo solto.
// jan: janela (s) em que a velocidade do dedo é medida. dist: distância mínima do arrasto e vel, velF: velocidade mínima e a do gesto mais forte, tudo em "cursos do dedo" (o curso é a distância que dá a curva máxima; por segundo no caso da velocidade).
// val: por quanto tempo (s) o gesto feito um pouco cedo ainda vale. meio: até que altura da parede arma (0 = lip, 1 = pé). smin: velocidade mínima da prancha. rampa: ângulo da subida. max: desiste depois desse tempo (s). duplo: intervalo (ms) do toque duplo no teclado e no controle.
// Rodada 5: T0, T1, T2 = segundos entre armar e sair do lip com a prancha perto do lip, em "meio" da parede e no pé (o gesto leva a prancha até o lip nesse tempo; não espera mais ela subir com a própria velocidade).
// segS, segA: sem gesto só decola quem está no teclado ou no controle SEGURANDO pra cima, com pelo menos essa fração da velocidade máxima e com a prancha empinada (seno do ângulo). No toque, sem gesto não voa.
const FLK={T0:0.11,T1:0.21,T2:0.6,segS:0.74,segA:0.8,jan:0.16,dist:0.5,vel:9,velF:20,val:0.4,meio:0.52,smin:150,rampa:-1.2,max:1.5,duplo:270};
// MARF, água lisa na frente da onda (distância abaixo do pé, em alturas de onda): o freio entra entre d0 e d1 e chega a k (fração da velocidade por segundo de jogo). vem: o quanto a onda, que continua vindo, alcança mais depressa quem parou lá.
// volta, vs: empurrão pra quem aponta de novo pra parede e até que velocidade ele leva (o freio quase some pra quem está voltando). parado: segundos parado lá na frente até a vez acabar.
// Rodada 5. piso, avisa: durante "avisa" segundos lá na frente a prancha não cai abaixo de "piso" (uns 21 km/h), pra dar pra virar e voltar; depois ela morre de vez. leva: nesse tempo a água empurrada pela onda ainda leva ele junto, a essa fração do ritmo da quebra (é ele que é levado; a onda não muda).
const MARF={d0:0.3,d1:1,k:2.4,vem:190,volta:700,vs:350,parado:1.5,piso:265,avisa:3.5,leva:0.8};
// TUF, linha certa dentro do tubo de verdade (onda oca). Alturas na parede de 0 (lip) a 1 (pé). meio: centro da faixa. m0, m1: meia largura no tubo apertado e no grande e redondo. bd: quanto cada ponto de tubo da prancha alarga. bal: quanto a faixa encolhe pra quem fica subindo e descendo.
// manso: em pico que não é de tubo (nota de tubo 3 ou menos) num dia oco, quantas vezes mais tempo de entrada e de folga ele tem (quem só passa manobrando perto da crista não cai numa armadilha).
// ini: segundos dentro do tubo antes de valer. tol: folga de reação (s). cTeto, cBase: daqui pra cima é o lip e daqui pra baixo é o pé da onda (encostou: a folga some depressa). boca: fração da zona em que ainda vale (perto da boca ele já saiu). oca: só vale em onda com esse tanto de oca. seg: quem anda na metade de cima da faixa segura a prancha (freia até essa fração da velocidade por segundo) e fica mais tempo coberto; na metade de baixo ela corre pra boca.
const TUF={meio:0.65,m0:0.15,m1:0.24,bd:0.006,bal:0.3,ini:0.45,tol:0.45,cTeto:0.33,cBase:0.97,boca:0.93,oca:0.35,seg:1.1,manso:2.6};
// ----- rodada 5
// FRE, freio (dedo arrastado na horizontal contra o sentido da onda, seta de trás, analógico pra trás ou LT). k: fração da velocidade que ele tira por segundo de jogo. min: não freia abaixo disso.
// morto: começo do curso do dedo que não conta; vert: quanto o arrasto vertical aumenta essa parte morta (curva forte com o dedo meio torto não freia). P.freio (0 a 1) é o quanto está freando agora.
const FRE={k:2.2,min:160,morto:0.3,vert:0.4,sobe:4.5,solta:11};
// OMB, ombro: de d0 a d1 alturas de onda à frente da quebra a parede vai morrendo: a prancha perde o que passa de v (fração k por segundo) e descer rende menos (desce).
const OMB={d0:1.7,d1:3.4,v:165,k:1.5,desce:0.55};
// VIR, virada de topo de quem chega no lip sem gesto: t = duração máxima, perde = fração do embalo que fica no lip.
const VIR={t:0.55,perde:0.03};
const rr=(a,b,r)=>a+(b-a)*(r===undefined?Math.random():r);
// ESC: escala da onda acima de 6 pés. eF = expoente da altura da face de 6 a ft2 pés; eF2 = dali pra cima (onda gigante cresce mais);
// eS = expoente da velocidade da prancha (maxK); sMax = teto dele; eC = expoente da velocidade da crista; gE = expoente da força da gravidade (gk no update)
const ESC={ft2:12,eF:0.25,eF2:0.6,eS:0.42,sMax:1.32,eC:0.24,gE:2};
function curPico(){return typeof PICO_ATUAL!=='undefined'&&PICO_ATUAL||null}
// rnd: sorteio da onda (vem da semente dela, pra mesma semente dar sempre a mesma onda). tk: tamanho dentro da série (0,9 a 1,1). us: sorteio do tamanho base da série (0 a 1; todas as ondas da série usam o mesmo).
function waveProfile(rnd,tk,us){
  rnd=rnd||Math.random;tk=tk||1;const uS=us===undefined?rnd():us;
  const sp=curPico(),pool=!!(sp&&sp.piscina),R=()=>pool?0.5:rnd(),mar=pool?MARES[2]:marAtual(),storm=mar===TEMPESTADE;
  const q=Object.assign({tipo:'beach',lado:'direita',fundo:null,agua:null,tamanho:[6,6],forca:3,tubo:3,velocidade:3},sp||{});
  const tz=Array.isArray(q.tamanho)?q.tamanho:[6,6],lo=+tz[0]||6,hi=+(tz[1]||tz[0])||lo;
  // tamanho: sorteado dentro da faixa (séries grandes são mais raras), × mar; tempestade = parte de cima da faixa
  let ft0=pool?(lo+hi)/2:lo+(hi-lo)*(storm?0.7+0.3*uS:Math.pow(uS,1.35));
  let ft=Math.max(2,Math.round(ft0*mar.tam*(pool?1:tk)));
  // tempestade: onda perfeita, na parte de cima da faixa do pico (sem passar de 15 pés, salvo pico de onda gigante)
  if(storm)ft=Math.round(clamp((lo+(hi-lo)*(0.6+0.3*uS))*tk,Math.max(6,lo),sp&&sp.ondaGrande?hi:Math.max(8,Math.min(15,hi))));
  // ladoPico: 1 = o pico só dá direita, -1 = só esquerda, 0 = os dois ombros valem. O lado que o surfista surfa (MIR) é decidido na escolha do ponto do drop (MAR.escolher), não aqui.
  const ladoPico=q.lado==='esquerda'?-1:q.lado==='ambas'?0:1,mir=ladoPico||1;
  const tipo=['reef','beach','point'].includes(q.tipo)?q.tipo:'beach';
  // face × 1,35: o tamanho do pico é medido pelas costas da onda, como os surfistas falam (a face é maior)
  const tubo=storm?5:clamp(+q.tubo||3,1,5),forca=clamp(+q.forca||3,1,5),vel=clamp(+q.velocidade||3,1,5);
  // Escala da onda grande (ESC): até 6 pés a face cresce como antes (318 unidades em 6 pés). Acima disso ela cresce bem mais devagar em unidades,
  // porque a prancha não pode andar muito mais rápido (teto perto de 55 km/h de média) e mesmo assim tem que subir a parede em menos de 1 s.
  // faceAnt = altura que a conta antiga dava; altK = faceAnt/face (se o cenário quiser desenhar a onda grande mais alta sem mexer na física).
  const faceAnt=clamp(250*Math.pow(ft*1.35/6,0.8),120,900),f6=250*Math.pow(1.35,0.8);
  const face=ft<=6?faceAnt:ft<=ESC.ft2?f6*Math.pow(ft/6,ESC.eF):f6*Math.pow(ESC.ft2/6,ESC.eF)*Math.pow(ft/ESC.ft2,ESC.eF2);
  const throwK=(0.55+0.15*tubo)*mar.hollow,szK=clamp(Math.pow(ft/6,ft>6?ESC.eS:0.12),0.9,ESC.sMax),cvK=clamp(Math.pow(ft/6,ft>6?ESC.eC:0.12),0.9,1.35);   // onda grande é um pouco mais rápida
  return{ft,mir,ladoPico,face,faceAnt,altK:faceAnt/face,tipo,fundo:sp?q.fundo:null,agua:sp?q.agua:null,pool,nome:sp?(sp.nome||''):'',lado:mir<0?'Esquerda':'Direita',
    curlV:CURL_V*(0.82+0.06*vel)*cvK*(tipo==='reef'?1.03:1)*mar.curl,
    push:0.7+0.1*forca,maxK:szK,throwK,tubeK:0.7+0.1*tubo,tubeZ:Math.min(85*throwK*Math.sqrt(face/250)*tuboZk(mar.hollow*(0.75+0.08*tubo)),face*tuboFmax(mar.hollow*(0.75+0.08*tubo))),tubeMax:3.5+(tubo-3)*0.5,
    taper:(sp?{point:1.9,reef:0.85,beach:0.8}[tipo]:1)*mar.taper,
    wob:(pool?1.5:tipo==='beach'&&sp?8:6)*mar.wob,
    len:(sp?{point:30,reef:22,beach:20}[tipo]:WAVE_T)*(storm?1.25:1),   // onda de uns 18 a 20 s de relógio (point é mais longa)
    bonus:clamp(0.62+0.065*ft,0.75,1.15),cap:waveCap(ft),
    wipeK:tipo==='reef'&&sp?0.35:0.4,wipeT:tipo==='reef'&&sp?2.1:1.6,eat:tipo==='reef'&&sp?-18:tipo==='point'?-28:-25,
    sec:sp&&!pool&&mar.secK>0?SEC_CFG[tipo]:null,secK:clamp(ft/6,0.5,1.1)*(0.6+0.1*forca)*mar.secK,R,
    hollow:mar.hollow*(0.75+0.08*tubo),mar,storm,forca,tubo};
}
// altura do lip ao longo da onda (y, pra cima é menor). d = distância até a crista (curl).
// Rodada 3A: a crista já mostra, desde o começo, os altos das seções fixas da onda (WV.secs, cada uma com a sua altura "alt"), e o ombro abaixa no fim da onda (WV.L).
function lipY(x){const d=x-curlX;let f=d<0?0.92:d<300?1:1-0.42*clamp((d-300)/(1150*WV.taper),0,1);
  const ss=WV.secs;if(ss&&d>0)for(let i=0;i<ss.length;i++){const q=ss[i];if(x>q.x0&&x<q.x1){const u=(x-q.x0)/(q.x1-q.x0);f+=q.alt*4*u*(1-u);break}}
  if(WV.L&&x>WV.L-WV.fimR)f*=1-0.4*sstepJ((x-(WV.L-WV.fimR))/WV.fimR);
  if(SEC&&d>0){const rp=Math.max(80,FACE*0.8);if(x>SEC.x0-rp&&x<SEC.x1+rp){const w=sstepJ((x-SEC.x0+rp)/rp)*sstepJ((SEC.x1+rp-x)/rp);f+=Math.min(0.22,(1-f)*SEC.k)*w}}
  return TROUGH-FACE*f+WV.wob*Math.sin(x*0.011+t*1.4)}
// quanto o lip está jogando pra frente em x (0 = ombro em pé, 1 = cortina cheia, tubo)
const sstepJ=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
function throwAt(x){const d=x-curlX,z=WV.tubeR||WV.tubeZ*TUBO_ALC;let k=d<-40?0:d<0?1+d/40:d<z?(1-Math.pow(d/(WV.tubeZ*2.2),1.6))*(1-sstepJ((d-WV.tubeZ*1.05)/(z-WV.tubeZ*1.05))):0;
  if(SEC&&SEC.kind==='close'&&x>SEC.x0&&x<SEC.x1){const rq=Math.min(Math.max(70,FACE*0.7),(SEC.x1-SEC.x0)*0.3);k=Math.max(k,0.8*SEC.k*sstepJ((x-SEC.x0)/rq)*sstepJ((SEC.x1-x)/rq))}return clamp(k,0,1)*WV.hollow}

// =====================================================================================================================
// MAR: a fila de ondas do pico e a onda com relógio próprio (rodada 3A, Quilha). INTERFACE PRA ETAPA 3B E PRO DESENHO.
// =====================================================================================================================
// Ideia: a onda é um objeto que nasce no horizonte com TUDO sorteado no nascimento a partir de uma semente (tamanho, ponto de pico, comprimento
// de cada ombro, lista de seções, tabela "tempo x posição" da frente da quebra). Dali em diante ela só obedece ao próprio relógio: vem até a bancada,
// cresce, começa a quebrar no pico, a quebra abre pros DOIS lados e segue até o fim de cada ombro, com surfista ou sem. Ninguém empurra nem segura a onda.
//
// Relógio: MAR.t, em segundos de JOGO (dividir por TS dá segundos de relógio). Anda em update() (jogando) e num relógio próprio na tela de resultado.
// Régua ao longo da bancada: X em unidades do jogo, visto da praia (a câmera): X cresce pra DIREITA da tela. É o lado que o jogo chama de 'Direita' (MIR = 1).
//
// MAR.ondas            lista das ondas vivas, da mais velha pra mais nova (2 a 4 a caminho mais a que está quebrando).
// MAR.atual            a onda que o jogador escolheu (ou null). MAR.lado: 1 = ele está no ombro da direita da tela, -1 = no da esquerda.
// MAR.itv              intervalo entre ondas neste pico, em segundos de jogo (perto de 15 s de relógio em pico grande, 9 a 10 no pequeno).
// MAR.escolher(id,X)   o jogador escolheu a onda "id" e o ponto X da bancada. Devolve {ok:true, lado, x, espera} (espera = segundos de relógio até a hora certa do toque)
//                      ou {ok:false, motivo:'espuma' | 'sem onda'} (tocou onde já quebrou, ou onde a onda não existe mais: mostrar o sinal de proibido).
//                      Se deu certo: P vai pro ponto em estado 'remada', MIR vira o lado, o medidor (P.rem) passa a seguir o relógio DESSA onda. Não mexe na onda.
// MAR.proxima()        (modo de hoje, sem a tela do pico) acha a próxima onda que ainda dá tempo de remar e CORTA o relógio do mar até a hora de começar a remada. Devolve a onda.
// MAR.reinicia(sem)    recomeça o mar deste pico (newWave chama sozinho quando muda o pico, o mar ou a tempestade). "sem" = semente (opcional). MAR.fixa = semente fixa pra testes.
// MAR.tick(dt)         avança o relógio (dt em segundos de jogo). Quem desenha não precisa chamar.
//
// Cada onda (objeto Onda):
//   id, seed           número de ordem e semente.
//   t0                 hora do nascimento (em MAR.t). ta, tq: segundos de jogo, contados do nascimento, em que ela CHEGA na bancada (hora certa do drop) e em que COMEÇA a quebrar no pico.
//   tam                tamanho em pés (varia um pouco dentro da série). face: altura da face em unidades. pr: o perfil completo (o que vira WV quando ela é escolhida).
//   xp                 ponto de pico na régua X (muda de onda pra onda).
//   dist               metros que faltam pra ela chegar na bancada (negativo depois que passou). chega: o mesmo em segundos de relógio.
//   fase               'longe' (faixa escura no horizonte) | 'chegando' (últimos 12 s, já levantando) | 'quebrando' | 'espuma' (os dois ombros já fecharam) | 'passou' (sai da lista).
//   forma(t)           altura da onda de 0 a 1 na hora t (cresce ao chegar na bancada; não depende de ninguém remar).
//   frenteDir(t), frenteEsq(t)   posição X da frente da quebra de cada lado na hora t (t opcional = agora). Antes de quebrar as duas valem xp. Entre as duas é espuma.
//   fimDir, fimEsq     X onde acaba cada ombro (a onda vira espuma inteira quando as frentes chegam lá).
//   secoes             lista fixa das seções, na régua X: {lado, x0, x1, tipo ('close' fecha, 'wall' parede que levanta), alt (o quanto a crista é mais alta ali, fração da face),
//                      ta (segundo de jogo, contado do nascimento, em que começa a armar), k (0 a 1, quanto já armou), tq (segundos desde que armou toda; o lip cai com SEC_CAI)}.
//   frenteLocal(lado,t)  a mesma frente, medida do pico pra fora no lado pedido (é o curlX da física). -1 = ainda não quebrou.
//
// A física continua de um lado só: x = distância do pico no lado escolhido, curlX = frente da quebra desse lado (lida do relógio), SEC = a seção desse lado que está armando.
// Pro desenho, na onda atual: WV.onda (o objeto), WV.secs (seções do lado dele, em x da física: x0, x1, k, tq, alt, kind), WV.L (x onde o ombro acaba), WV.cv (velocidade da frente agora),
// WV.form (altura 0 a 1), WV.len (segundo de "t" em que a frente chega ao fim do ombro). O outro ombro fica em x negativo: a frente dele está em -MAR.atual.frenteLocal(-MAR.lado).
// MAR_TA: segundos de jogo do horizonte até a bancada. MAR_TQ: quanto antes de chegar ela começa a quebrar no pico. REM_C: valor do medidor na hora em que ela chega. MAR_DX: passo da tabela da frente.
// MAR_MPS: metros por segundo de jogo que a onda anda em direção à praia (só pra 'dist'). PONTO_D0 + PONTO_DF x face: ponto padrão do drop, à frente da quebra (unidades). FIM_T: segundos de relógio deslizando no fim da vez.
const MAR_TA=34,MAR_TQ=0.7,REM_C=0.71,MAR_DX=20,MAR_MPS=5.5,MAR_XP=700,PONTO_D0=170,PONTO_DF=0.4,FIM_T=1.1;
function rngDe(s){let a=(s>>>0)||1;return function(){a=(a+0x6D2B79F5)>>>0;let x=Math.imul(a^(a>>>15),1|a);x=(x+Math.imul(x^(x>>>7),61|x))^x;return((x^(x>>>14))>>>0)/4294967296}}
// um ombro da onda: comprimento, seções fixas e a tabela da frente da quebra. frac = fração do comprimento cheio; princ = ombro bom (o outro, em pico de um lado só, é curto e fecha depressa)
function ladoDaOnda(pr,R,frac,princ){
  const V=pr.curlV*(princ?1:1.3),F=pr.face,w0=40+F*0.3,L0=w0+V*(MAR_TQ*CURL_INI+pr.len*frac*rr(0.92,1.08,R())),n=Math.ceil((L0-w0)/MAR_DX)+1,L=w0+(n-1)*MAR_DX,sec=[],c=pr.sec;
  if(c&&princ){let x=w0+V*rr(3.2,6,R());
    for(let g=0;g<40;g++){const x0=x,x1=x0+rr(c.len[0],c.len[1],R());if(x1>L-V*5)break;   // nada de seção nos últimos 5 s do ombro
      sec.push({x0,x1,kind:c.kind,sm:Math.min(CURL_SEC,1+(rr(c.sm[0],c.sm[1],R())-1)*pr.secK),alt:rr(0.03,0.07,R()),lead:rr(0.3,1.3,R()),k:0,tq:0,ta:0});
      x=x1+V*(SEC_GAP+rr(c.gap[0],c.gap[1],R()))}}
  // onda oca (Pipeline, Teahupoo, tempestade): trechos fixos em que a parede quebra mais depressa e o lip joga por mais tempo (kind 'oca'). Ficam nos vãos entre as seções que fecham (ou ao longo do ombro todo, na tempestade).
  // Não fecham em ninguém e não viram SEC: são só da forma e do ritmo da onda. É neles que o tubo dura: quem está no bolsão quando a quebra entra no trecho fica coberto enquanto mantiver a velocidade dela.
  const ocaK=sstepJ(((pr.hollow||1)-0.97)/0.2);
  if(ocaK>0.3&&princ){const fx=sec.map(q=>[q.x0-1.5*F,q.x1+1.5*F]);let x=w0+V*rr(2.5,4.5,R());
    for(let g=0;g<40;g++){const len=F*rr(TUB.ocaLen[0],TUB.ocaLen[1],R()),x0=x,x1=x0+len;if(x1>L-V*4)break;
      if(!fx.some(a=>x0<a[1]&&x1>a[0]))sec.push({x0,x1,kind:'oca',sm:1+(TUB.ocaSm-1)*ocaK,alt:rr(0.04,0.08,R()),lead:0,k:0,tq:0,ta:1e9});
      x=x1+V*rr(2.5,5,R())}
    sec.sort((a,b)=>a.x0-b.x0)}
  // ritmo da frente em cada ponto do ombro (lei da própria onda): sai devagar do pico, corre um pouco mais nas seções (que já fecharam quando ela chega) e no fim do ombro
  const rs=F*0.6,fx=x=>{let f=lerp(CURL_INI,1,sstepJ((x-w0)/(V*CURL_INI_T)));for(const q of sec)if(x>q.x0-rs&&x<q.x1+rs)f*=1+(q.sm-1)*sstepJ((x-q.x0+rs)/rs)*sstepJ((q.x1+rs-x)/rs);return f*(1+CURL_FIM*sstepJ((x-(L-4*V))/(4*V)))};
  const T=new Float64Array(n);for(let i=1;i<n;i++)T[i]=T[i-1]+MAR_DX/(V*fx(w0+(i-0.5)*MAR_DX));
  const lado={V,w0,L,sec,T,n,tFim:T[n-1]};
  // cada seção começa a armar numa hora fixa: o lip dela cai "lead" segundos antes de a frente da quebra chegar
  for(const q of sec)if(q.kind!=='oca'){const i=Math.min(n-2,Math.floor((q.x0-w0)/MAR_DX));q.ta=(MAR_TA-MAR_TQ)+T[i]+(T[i+1]-T[i])*((q.x0-w0)/MAR_DX-i)-SEC_ARMA-SEC_CAI-q.lead}
  return lado}
function Onda(id,seed,t0,tk,us){
  const R=rngDe(seed),pr=waveProfile(R,tk,us),lp=pr.ladoPico,melhor=lp||(R()<0.5?1:-1);
  this.id=id;this.seed=seed;this.t0=t0;this.pr=pr;this.tam=pr.ft;this.face=pr.face;this.ta=MAR_TA;this.tq=MAR_TA-MAR_TQ;
  this.xp=pr.pool?0:Math.round((R()-0.5)*2*MAR_XP);
  this.lados={};for(const s of[1,-1])this.lados[s]=ladoDaOnda(pr,R,lp===0?(s===melhor?1:rr(0.7,1,R())):(s===lp?1:rr(0.16,0.26,R())),lp===0||s===lp);
  this.fimDir=this.xp+this.lados[1].L;this.fimEsq=this.xp-this.lados[-1].L;
  this.tFim=this.tq+Math.max(this.lados[1].tFim,this.lados[-1].tFim);
  this.secoes=[];for(const s of[1,-1])for(const q of this.lados[s].sec)this.secoes.push({lado:s,x0:this.xp+s*(s>0?q.x0:q.x1),x1:this.xp+s*(s>0?q.x1:q.x0),tipo:q.kind,alt:q.alt,ta:q.ta,k:0,tq:0,_q:q});
  this.fase='longe';this.dist=MAR_TA*MAR_MPS;this.chega=MAR_TA/TS}
Onda.prototype.frenteLocal=function(s,tm){const l=this.lados[s],u=(tm===undefined?MAR.t:tm)-this.t0-this.tq;if(u<0)return -1;
  if(u>=l.tFim)return l.L+(u-l.tFim)*l.V*(1+CURL_FIM);
  let a=0,b=l.n-1;while(b-a>1){const m=(a+b)>>1;if(l.T[m]<=u)a=m;else b=m}
  return l.w0+(a+(u-l.T[a])/(l.T[b]-l.T[a]))*MAR_DX};
Onda.prototype.frenteDir=function(tm){return this.xp+Math.max(0,this.frenteLocal(1,tm))};
Onda.prototype.frenteEsq=function(tm){return this.xp-Math.max(0,this.frenteLocal(-1,tm))};
// altura da onda pelo relógio dela: baixa no horizonte, cresce ao chegar na bancada e está inteira logo depois de chegar. A curva é a que o medidor da remada desenhava, só que agora quem manda é o tempo.
Onda.prototype.forma=function(tm){const u=(tm===undefined?MAR.t:tm)-this.t0,m=REM_C+(u-this.ta)/REM_T;
  // rodada 3B: ao longe ela já é uma linha que se vê (10% da altura no horizonte, uns 34% seis segundos antes de chegar), porque agora o jogador escolhe a onda de longe
  const c=clamp(0.14+0.95*Math.pow(Math.max(0,m),1.45),lerp(0.1,0.5,Math.pow(clamp(u/this.ta,0,1),2.2)),1);return m>REM_C?Math.max(c,Math.min(1,0.14+0.95*Math.pow(REM_C,1.45)+(m-REM_C)*REM_T*0.9)):c};
Onda.prototype.atualiza=function(tm){const u=tm-this.t0;this.dist=(this.ta-u)*MAR_MPS;this.chega=(this.ta-u)/TS;
  this.fase=u<this.ta-12*TS?'longe':u<this.tq?'chegando':u<this.tFim?'quebrando':u<this.tFim+5?'espuma':'passou';
  for(const q of this.secoes){q.k=clamp((u-q.ta)/SEC_ARMA,0,1);q.tq=Math.max(0,u-q.ta-SEC_ARMA)}};
function marChave(){const sp=curPico(),m=sp&&sp.piscina?MARES[2]:marAtual();return[sp?sp.id:'',sp?sp.tipo:'',sp?sp.lado:'',sp?String(sp.tamanho):'',sp?sp.forca:'',sp?sp.tubo:'',sp?sp.velocidade:'',m.id].join('|')}
const MAR={t:0,ondas:[],atual:null,lado:1,chave:null,semente:0,fixa:0,k:0,a0:0,itv:14*TS,grade:[],n:0,pool:false,_rg:null,
  // folga (rodada 3B): segundos de jogo a mais até a primeira onda chegar, pra tela do pico começar com calma
  reinicia(sem,folga){const sp=curPico(),m=sp&&sp.piscina?MARES[2]:marAtual(),tz=sp&&Array.isArray(sp.tamanho)?sp.tamanho:[6,6],ftm=((+tz[0]||6)+(+(tz[1]||tz[0])||6))/2*m.tam;
    this.chave=marChave();this.semente=(sem||this.fixa||Math.floor(Math.random()*2147483646)+1)>>>0;this.t=0;this.ondas=[];this.atual=null;this.k=0;this.grade=[];this._us=undefined;this._rg=rngDe(this.semente^0x9e3779b9);
    this.pool=!!(sp&&sp.piscina);this.itv=(this.pool?7:clamp(4.5+0.6*ftm,6,10))*TS;this.a0=REM_C*REM_T+(folga||0);this._nasce()},
  // grade do mar: as ondas chegam de MAR.itv em MAR.itv segundos, em séries de 3 a 6 (a do meio é a maior), com 1 a 3 vagas vazias entre as séries (calmaria). O tamanho base muda aos poucos de uma série pra outra. Devolve a vaga k: {tk: tamanho relativo dentro da série, us: sorteio do tamanho base da série} ou 0 (vaga vazia)
  _vaga(k){while(this.grade.length<=k){const R=this._rg,n=3+Math.floor(R()*4),us=this._us=this._us===undefined?R():clamp(this._us+(R()-0.5)*0.7,0,1);for(let i=0;i<n;i++)this.grade.push({us,tk:this.pool?1:0.86+0.24*Math.sin(Math.PI*(i+0.5)/n)+(R()-0.5)*0.06});
      const c=R(),v=this.pool?0:c<0.58?0:c<0.92?1:2;for(let i=0;i<v;i++)this.grade.push(0)}return this.grade[k]},
  horaDe(k){return this.a0+k*this.itv},
  _nasce(){while(this.horaDe(this.k)-MAR_TA<=this.t){const v=this._vaga(this.k);if(v)this.ondas.push(new Onda(++this.n,(this.semente+this.k*7919)>>>0,this.horaDe(this.k)-MAR_TA,v.tk,v.us));this.k++}},
  _limpa(){for(let i=this.ondas.length-1;i>=0;i--){const o=this.ondas[i];o.atualiza(this.t);if(o.fase==='passou'&&o!==this.atual)this.ondas.splice(i,1)}},
  tick(dt){this.t+=dt;this._nasce();this._limpa();if(this.atual)marAplica()},
  proxima(){const pd=REM_C*REM_T;let o=null;
    for(let g=0;g<60&&!o;g++){for(const q of this.ondas){const a=q.t0+q.ta;if(a>=this.t+pd-1e-6&&(!o||a<o.t0+o.ta))o=q}
      if(!o){this.t=Math.max(this.t,this.horaDe(this.k)-MAR_TA);this._nasce()}}
    this.t=o.t0+o.ta-pd;this._nasce();this._limpa();return o},
  // avalia(id,X): a mesma conta do escolher, sem escolher nada (a tela do pico usa pra mostrar se o ponto serve). Devolve também rem0 (começo do medidor) e min (o ponto mais perto do pico que ainda vale)
  avalia(id,X){const o=this.ondas.find(q=>q.id===id);if(!o||o.fase==='espuma'||o.fase==='passou')return{ok:false,motivo:'sem onda'};
    const s=X>=o.xp?1:-1,x=Math.abs(X-o.xp),l=o.lados[s],u=this.t-o.t0,pd=REM_C*REM_T;
    // rem0: segundo (relógio da onda) em que o medidor vale 0. Onda ainda longe: a remada começa pd segundos antes de ela chegar. Onda que já está ali: a espera mínima é de 0,48 medidor (1,5 s de relógio)
    const rem0=Math.max(o.ta-pd,u-0.23*REM_T),uD=rem0+pd,fr=o.frenteLocal(s,o.t0+uD);
    if(x>=l.L-o.face*0.5)return{ok:false,motivo:'sem onda'};
    const min=Math.max(fr,l.w0)+20;if(x<min)return{ok:false,motivo:'espuma',lado:s,min};
    return{ok:true,o,rem0,lado:s,x,min,espera:(uD-u)/TS}},
  // ponto(id,X): o toque do jogador vira o ponto do drop. O que ele escolhe é a DISTÂNCIA da espuma que está vendo; até a hora de ficar em pé a frente da quebra ainda anda (adv), então
  // no ombro o ponto fica onde ele tocou e perto da espuma ele rema junto com ela, sem passar pra dentro. Quanto mais colado tocou, mais colado dropa. null = ali já é espuma ou não tem onda
  ponto(id,X){const o=this.ondas.find(q=>q.id===id);if(!o)return null;const s=X>=o.xp?1:-1,l=o.lados[s],x=Math.abs(X-o.xp),f0=o.frenteLocal(s),f=Math.max(f0,l.w0),r=this.avalia(id,X);
    if(f0>=0&&x<f0+12)return null;if(!r.ok&&r.motivo!=='espuma')return null;
    const g=o.face*0.8,fr=r.min-20,d=g*Math.log(1+Math.exp((x-fr)/g))+l.V*0.28,X2=o.xp+s*(fr+Math.max(24,d));return this.avalia(id,X2).ok?X2:null},
  escolher(id,X){const r=this.avalia(id,X);if(!r.ok)return r;this.atual=r.o;this.lado=r.lado;montaVez(r.o,r.lado,r.x,r.rem0);return{ok:true,lado:r.lado,x:r.x,espera:r.espera}}};
// passa pro resto do jogo (curlX, SEC, WV) o estado da onda escolhida, lido do relógio dela
function marAplica(){const o=MAR.atual,s=MAR.lado,l=o.lados[s],u=MAR.t-o.t0,f=o.frenteLocal(s);
  curlX=f<0?-300:f;WV.cv=f<0?0:(o.frenteLocal(s,MAR.t+0.05)-f)/0.05;WV.ck=WV.cv/WV.curlV;WV.form=o.forma();
  let cur=null;for(const q of l.sec){q.k=clamp((u-q.ta)/SEC_ARMA,0,1);q.tq=Math.max(0,u-q.ta-SEC_ARMA);if(!cur&&q.k>0&&curlX<=q.x1)cur=q}
  SEC=cur;{let oc=0;for(const q of l.sec)if(q.kind==='oca'&&curlX>q.x0-FACE&&curlX<q.x1)oc=Math.max(oc,sstepJ((curlX-q.x0+FACE)/FACE)*sstepJ((q.x1-curlX)/(FACE*0.5)));WV.ocaK=oc;WV.tubeZ=Math.min(WV.tubeZ0*(1+TUB.ocaZ*oc),Math.max(WV.tubeZ0,FACE*TUB.ocaZmax));WV.tubeR=WV.tubeZ*TUBO_ALC}WV.len=t+(o.tq+l.tFim-u)}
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
  pop('Onda de '+WV.ft+' pés',[WV.nome,WV.lado,WV.mar.n].filter(Boolean).join(' · '));popT=2.4}
// a vez acabou sem queda: ele desliza (ver update) e a onda segue
function sai(why){if(P.fim||P.state!=='ride')return;P.fim=1e-4;P.fimWhy=why;P.inTube=false}
// próxima vez do jogador: no jogo abre a tela do pico (pico.js); no caminho programático (PC.auto) escolhe a onda sozinho
function proximaVez(){if(PC.auto)newWave();else PC.entra()}
// CAMINHO PROGRAMÁTICO (testes e fotos; o jogo não usa mais): pega sozinho a próxima onda da fila, no ombro bom do pico (sorteia o lado quando os dois valem; na piscina alterna),
// num ponto padrão à frente de onde a quebra vai estar quando a onda chegar. Quem quiser escolher onda e ponto por código chama MAR.escolher(id, X) direto.
function newWave(){
  if(MAR.chave!==marChave())MAR.reinicia();
  const o=MAR.proxima(),lp=o.pr.ladoPico,s=lp||(o.pr.pool?(heat.wave%2?-1:1):(Math.random()<0.5?-1:1)),l=o.lados[s];
  const x=Math.max(l.w0,o.frenteLocal(s,o.t0+o.ta))+PONTO_D0+PONTO_DF*o.face;
  const r=MAR.escolher(o.id,o.xp+s*x);if(!r.ok){MAR.atual=o;MAR.lado=s;montaVez(o,s,x,o.ta-REM_C*REM_T)}
}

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

// ----- prancha em uso, ajustada à onda atual
// fora da faixa ideal: onda pequena demais = perde velocidade (menos se flutua muito); grande demais = vira menos e perde controle
function BDW(){const b=BD(),ft=WV.ft||6,lo=b.ideal[0],hi=b.ideal[1];
  const peq=Math.max(0,lo-ft),gra=Math.max(0,ft-hi)/(WV.altK||1);   // a onda grande ficou menor em unidades (ESC): o quanto ela passa da prancha encolhe junto
  const fK=1+(b.f-5)*0.035*(ft<=5?1:0.3);   // flutuação: onda pequena/fraca rende mais
  return Object.assign({},b,{max:b.max*(1-0.035*peq*(1-b.f/14))*(1-0.02*gra),turn:b.turn*(1-0.045*gra),acc:b.acc*fK,
    drag:b.drag*(1+0.04*peq),wTol:b.wTol*(1-0.03*gra)})}

// ----- manobras
// pts = valor da manobra (0–10) antes de zona crítica, repetição e tamanho da onda.
// Repetir a mesma manobra vale menos (×0.55 a cada vez); perto da crista (zona crítica) vale ×1.25.
function add(name,pts,note,dc){
  const n=counts[name]||0;counts[name]=n+1;
  const d=dc===undefined?P.x-curlX:dc,dF=d/FACE,crit=dF<1.6?lerp(1.25,1,clamp((dF-0.8)/0.8,0,1)):lerp(1,0.35,clamp((dF-1.6)/2,0,1));   // rodada 5: vale mais no bolso e cada vez menos longe da quebra
  const v=pts*Math.pow(0.55,n)*crit*WV.bonus;sum+=v;man.push([name,v]);
  // fluidez: manobra emendada na anterior (até 2.5 s) conta como combinação
  if(t-ride.last<2.5)ride.combos++;ride.last=t;if(crit>1.05)ride.crit++;
  ride.pw.push(clamp(P.s/(BDW().max*KV),0,1.2));
  rumble(140,0.45);pop(name,'+'+v.toFixed(1)+(crit>1.05?' na zona crítica':crit<0.7?' longe da quebra':'')+(note?' · '+note:''));updHud();
}
// nota "crua" da onda: a melhor manobra pesa mais, depois a 2ª e a 3ª; variedade ajuda; onda pequena tem teto
function waveRaw(){
  if(!man.length)return 0;
  const v=man.map(m=>m[1]).sort((a,b)=>b-a);
  let r=v[0]+0.45*(v[1]||0)+0.2*(v[2]||0);for(let i=3;i<v.length;i++)r+=0.06*v[i];
  r+=Math.min(0.45,0.15*(Object.keys(counts).length-1));
  return softCap(r,WV.cap||10);
}
// critérios do julgamento WSL (0–10 cada): velocidade, potência, fluidez, variedade e dificuldade/comprometimento
function criterios(){
  const bd=BDW(),n=man.length,tm=Math.max(1,ride.time);
  const vel=clamp(ride.spd/tm/(bd.max*KV)*12.5,0,10);
  const pot=n?clamp(ride.pw.reduce((a,b)=>a+b,0)/n*11,0,10):0;
  const flu=n?clamp(10*(1-ride.stall/tm)*(0.55+0.45*Math.min(1,ride.combos/Math.max(1,n-1))),0,10):0;
  const vari=clamp(Object.keys(counts).length*2.2,0,10);
  const dif=n?clamp(ride.crit/n*6+Math.min(4,WV.ft/2.5),0,10):0;
  return{vel,pot,flu,vari,dif}}
// rodada 5: só ficar em pé na onda vale até 1 ponto (linhaBase); as manobras somam em cima. Queda corta a nota pra menos da metade (WV.wipeK)
function linhaBase(){return 0.25+0.75*clamp(ride.time/TS/13,0,1)}
function notaBase(){let base=waveRaw();if(!man.length){const b=ride.time>TS?linhaBase():0;return fell?b*WV.wipeK:b}
  const c=criterios(),k=0.82+0.036*((c.vel+c.pot+c.flu)/3);   // velocidade, potência e fluidez ajustam ±18%
  base=softCap(base*k+linhaBase()*0.6,WV.cap||10);if(fell)base*=WV.wipeK;return clamp(base,0,10)}
function softCap(r,cap){const k=cap*0.75;return r<k?r:k+(cap-k)*(1-Math.exp(-(r-k)/(cap-k)))}
const waveCap=ft=>clamp(4.5+ft*0.9,6,10);
let popT=0;
function pop(a,b){const el=$('pop');el.classList.remove('nota');el.textContent=a;const s=document.createElement('small');s.textContent=b||'';el.appendChild(s);el.style.opacity=1;popT=1.4}

// partículas: x, y da face + z (pra frente da face, em unidades do jogo)
function spray(x,y,n,pw,dir,z){
  for(let i=0;i<n;i++){const a=dir+(Math.random()-0.5)*1.4;const v=pw*(0.4+Math.random()*0.8);
    parts.push({x,y,z:z||0,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60*Math.random(),vz:(Math.random()*0.8+0.2)*v*0.6,l:0.5+Math.random()*0.6,m:1.1,r:1.5+Math.random()*3})}
}

// o que dava pra fazer em cada queda (aparece pequeno junto do motivo)
const DICA_QUEDA={'teto do tubo':'Desça um pouco: a linha é no meio da parede','pegou na base':'Suba um pouco: embaixo é onde o lip explode','engoliu no tubo':'Ande mais perto da boca: ficou fundo demais','crista caiu':'Desça ou ande pra frente antes de ela chegar','espuma te':'Ficou pra trás: fique na parede, à frente da espuma','tubo fechou':'Faltou velocidade pra sair pela boca','seção fechou':'Passe por baixo (tubo) ou saia antes de ela cair',
  'Caiu do aéreo':'Pouse com a prancha apontada pra onde vai','Girou demais':'Solte o giro antes de completar a volta','cedo demais':'Espere o anel mandar: a onda ainda não te levava','Enterrou o bico':'No drop atrasado, vire assim que ficar em pé','quebrou antes':'Entre mais longe da espuma ou levante antes'};
function wipe(why){if(P.state==='wipe')return;if(WV.tipo==='reef'&&!WV.pool)why+={coral:' no coral',pedra:' nas pedras'}[WV.fundo]||'';rumble(450,1);if(P.state==='air')P.arT=P.airT;P.wTipo=why.includes('teto do tubo')||why.includes('pegou na base')?'tubo':why.includes('crista')?'crista':why.includes('espuma')?'espuma':why.includes('tubo')?'tubo':why.includes('seção')?'secao':why.includes('Girou')?'giro':why.includes('aéreo')?'aereo':why.includes('bico')?'bico':'queda';P.state='wipe';P.wt=0;P.why=why;fell=true;const dq=Object.keys(DICA_QUEDA).find(k=>why.includes(k));pop('Vaca!',why+(dq?'. '+DICA_QUEDA[dq]:''));popT=2.6;spray(P.x,P.y,40,220,-Math.PI/2)}

// ----- remada e drop: o medidor anda; aperte/toque na faixa verde pra dropar no tempo certo
// cedo = remada fraca (sai devagar); na faixa = drop limpo e rápido; tarde = drop atrasado, no alto e perto do lip
// REM_MIN: antes disso a onda ainda não levanta ninguém, o toque não vale (o medidor mostra "Rema..."). TARDE_RISCO: a partir de quanto atraso (0 a 1) o drop pode enterrar o bico
// Rodada 3B, os 4 resultados do toque: CEDO DEMAIS (abaixo de REM_CD: fica em pé numa onda que ainda não levanta e cai em CEDO_T segundos; abaixo de REM_MIN a onda nem leva e passa por baixo),
// CEDO (até REM_OK[0]: sai devagar), NA HORA (faixa REM_OK) e TARDE (acima dela: sai do alto, íngreme, pode enterrar o bico; acima de REM_FIM a onda passou). REM_PREP: começo da fase "prepara" do anel; antes dela o toque não conta.
const REM_T=3.6,REM_OK=[0.62,0.8],DROP_T=0.6,REM_MIN=0.4,REM_FIM=1.12,TARDE_RISCO=0.25,REM_CD=0.52,REM_PREP=0.2,CEDO_T=0.9,TURB_D=[0.25,0.55],TURB_T=1.4,TURB_A=1.0;   // TURB: drop colado na espuma (distâncias em alturas de onda, duração em segundos, quanto segura a prancha)

let remTap=false;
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
  sp*=FIS.drop;P.state='ride';const sJa=Math.min(sp*KV,Math.max(P.s,lerp(P.s,sp*KV,FIS.dropJa)));P.dp=Math.max(0,sp*KV-sJa);P.dpr=P.dp/DROP_T;P.s=sJa;P.y=y;P.th=th;P.t0=t;remadaUI(false);if(nome){pop(nome,'');popT=1.1}rumble(120,0.4)}
function remadaUI(on,m){if(!PC.auto){PC.anel(on,m);return}const el=$('rem');if(!el)return;el.classList.toggle('on',!!on&&P&&P.state==='remada');
  if(m!==undefined){$('remM').style.left=clamp(m/1.12,0,1)*100+'%';$('remT').textContent=m<0.45?'Rema...':m<REM_OK[0]?'Prepara':m<=REM_OK[1]?'Agora!':'Atrasado!'}}
function tocarDrop(){if(mode==='play'&&P&&P.state==='remada')remTap=true}
addEventListener('keydown',e=>{if(!e.repeat&&[' ','enter','arrowdown','s'].includes(e.key.toLowerCase()))tocarDrop()});
cv.addEventListener('pointerdown',tocarDrop);

// ----- a linha certa do tubo (rodada 4). Só em onda oca de verdade e só depois de TUF.ini segundos lá dentro: na onda normal o tubo é um instante e nada muda.
// P.tuboFaixa (pro desenho e pro HUD; null fora do tubo): topo, base = limites da faixa segura; pos = onde ele está (tudo de 0 = lip a 1 = pé da onda);
// fora: -1 alto demais, 1 baixo demais, 0 na linha; risco: de 0 a 1, quanto da folga já gastou (1 = cai); vale: já está valendo.
function tuboLinha(dt,d,tz,ly,sn,bd,inTube){const oca=tuboOca(),zona=d>-20&&d<tz*TUF.boca&&throwAt(P.x)>0.25;
  if(oca<TUF.oca||!(zona||inTube&&!P.tuboSec)){P.tuS=0;P.tuR=0;P.bal=0;P.tuboFaixa=null;return}
  if(!inTube&&(WV.tubo||3)<=3)P.tuS=0;   // pico que não é de tubo: quem sai por cima saiu, não conta como teto
  if(inTube&&!P.tuboSec)P.tuS=(P.tuS||0)+dt;
  if(!(P.tuS>0)){P.tuboFaixa=null;return}
  P.bal=(P.bal||0)+(Math.abs(sn)-(P.bal||0))*Math.min(1,dt*2.2);
  const h=(P.y-ly)/Math.max(1,TROUGH-ly),rd=0.5*clamp(((WV.hollow||1)-1)/0.5,0,1)+0.5*clamp((FACE-300)/140,0,1);
  const m=(lerp(TUF.m0,TUF.m1,rd)+(bd.t-5)*TUF.bd)*(1-TUF.bal*sstepJ((P.bal-0.3)/0.45)),topo=TUF.meio-m,base=TUF.meio+m,mans=lerp(TUF.manso,1,clamp((WV.tubo||3)-3,0,1)),
    toca=mans<1.5&&(h<TUF.cTeto||h>TUF.cBase),vale=zona&&P.tuS>(toca?0.15:TUF.ini*mans)*TS;   // toca: encostou mesmo no lip ou no pé (rodada 5): vale quase na hora e derruba depressa; só um raspão curto passa
  const fora=h<topo?-1:h>base?1:0,e=fora<0?topo-h:fora>0?h-base:0,volta=fora<0?sn>0.3:sn<-0.3;
  if(vale&&fora)P.tuR=(P.tuR||0)+dt*((1+clamp(e/0.12,0,2))*(volta?0.5:1)+(toca?1.6:0));else P.tuR=Math.max(0,(P.tuR||0)-dt*2);
  const risco=clamp(P.tuR/(TUF.tol*mans*TS),0,1),q=P.tuboFaixa||(P.tuboFaixa={});q.topo=topo;q.base=base;q.pos=h;q.fora=fora;q.risco=risco;q.vale=vale;
  if(risco>=1)wipe(fora<0?'Bateu no teto do tubo':'O lip te pegou na base')}

// ----- física
function update(dt){
  t+=dt;
  // Rodada 3A: o mar anda sozinho. MAR.tick avança o relógio de todas as ondas e lê dele a frente da quebra deste lado (curlX), a altura (WV.form) e o quanto cada seção fixa já armou (SEC).
  // Nada aqui olha pro surfista: nem onde ele está, nem a velocidade, nem se está no tubo.
  MAR.tick(dt);
  // gancho de teste (só as cenas antigas 'secao' e 'D-quebra' usam, pondo secNext=t): a onda ganha uma seção de teste a 3,2 alturas à frente da QUEBRA. No jogo secNext nunca é tocado.
  if(secNext<=t&&MAR.atual){secNext=1e9;const c=WV.sec||SEC_CFG.beach,x0=curlX+FACE*3.2,o=MAR.atual;o.lados[MAR.lado].sec.push({x0,x1:x0+rr(c.len[0],c.len[1]),kind:c.kind,sm:1,alt:0,lead:0,k:0,tq:0,ta:MAR.t-o.t0,teste:1})}
  if(popT>0){popT-=dt;if(popT<=0)$('pop').style.opacity=0}
  const d=P.x-curlX,bd=BDW();
  if(P.state==='remada'){remada(dt);camX+=(P.x-camX)*Math.min(1,dt*4);hudTick();return}
  if(P.state==='ride'&&P.fim){
    // a vez dele acabou (a onda fechou, ele saiu pela frente ou ficou no ombro morto): é a onda que segue. Ele desliza em pé perdendo velocidade por FIM_T segundos e só então vem o resultado.
    P.fim+=dt;P.w=0;P.tr=0;P.inTube=false;P.th+=ang(P.th,Math.cos(P.th)>=0?0.12:Math.PI-0.12)*Math.min(1,dt*3);P.s=Math.max(30*KV,P.s-(40+0.9*P.s)*dt);
    P.x+=Math.cos(P.th)*P.s*dt;P.y=Math.min(P.y+Math.sin(P.th)*P.s*dt+40*dt,TROUGH+FACE*0.2);P.trail.push({x:P.x,y:P.y});if(P.trail.length>40)P.trail.shift();
    if(P.fim>FIM_T*TS)endWave(P.fimWhy);
  }else if(P.state==='ride'){
    GP.rotBuf=0;
    let g=giroIn(dt);const ly=lipY(P.x),hF=(P.y-ly)/Math.max(1,TROUGH-ly);
    // aéreo armado pelo gesto: a prancha sobe sozinha até passar do lip (rampa) e não morre no caminho
    if(flArma(hF,g,dt)){g=0;P.w=0;P.s=Math.max(P.s,190*KV);const gi=ang(P.th,FLK.rampa);P.th+=Math.sign(gi)*Math.min(Math.abs(gi),lerp(11,6,clamp(P.fk.h0,0,1))*dt)}
    // virada de topo: chegou no lip sem gesto; a prancha dá a volta e desce de novo (quem já está virando pra baixo por conta própria faz a batida normal)
    else if(P.vt>0){P.vt-=dt;if(Math.abs(g)>0.45&&g*P.vd>0&&arm.lip)arm.lip.auto=0;if(Math.sin(P.th)>0.5)P.vt=0;else g=P.vd}
    // dentro do tubo de verdade, sem comando, a prancha assenta na linha (quem segura uma linha estável passa)
    else if(P.inTube&&P.tuS>0&&Math.abs(g)<0.12&&Math.cos(P.th)>0.3)P.th+=ang(P.th,clamp((TUF.meio-hF)*1.2,-0.22,0.22))*Math.min(1,dt*3);
    {const u=P.fk||P.tarde||P.cedo>0?0:freioPede();P.freio=(P.freio||0)+(u-(P.freio||0))*Math.min(1,dt*(u>(P.freio||0)?FRE.sobe:FRE.solta))}
    const omb=sstepJ((d/FACE-OMB.d0)/(OMB.d1-OMB.d0)),fre=P.freio;   // omb: 0 no bolso, 1 no ombro morto
    const fMar=sstepJ(((P.y-TROUGH)/FACE-MARF.d0)/(MARF.d1-MARF.d0));   // 0 na parede e no pé dela, 1 na água lisa lá na frente
    // a prancha entra e sai da curva com um pouquinho de peso (não trava nem para seca)
    P.w=(P.w||0)+(g*bd.turn*TURN_K-(P.w||0))*Math.min(1,dt*16);P.th+=P.w*dt;P.tr=P.w;
    // ângulo da curva atual (aparece ao lado do velocímetro): soma enquanto gira pro mesmo lado
    if(Math.abs(P.w)>0.6){const sg=Math.sign(P.w);if(sg!==P.gs||(P.gt||0)>0.45){P.gs=sg;P.ga=0}P.ga+=Math.abs(P.w)*dt;P.gt=0}else P.gt=(P.gt||0)+dt/TS;
    const sn=Math.sin(P.th),cs=Math.cos(P.th);if(Math.abs(cs)>0.35)P.ls=cs>0?1:-1;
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
    // Água lisa na frente da onda (rodada 4): saiu do alcance da onda, a prancha freia forte e aos poucos, sem ir embora, e continua virando. A onda segue vindo: alcança quem parou,
    // e apontar de volta pra parede devolve a velocidade. A vez só acaba se a onda passar por ele ou se ele ficar parado lá.
    if(P.y>TROUGH){const off=(P.y-TROUGH)/FACE,fl=clamp(off/0.3,0,1);P.s-=((50+0.3*P.s)*fl+MARF.k*fMar*P.s)*(sn<-0.2?0.3:1)*dt;P.y-=(150+MARF.vem*fMar)*KV*dt;P.frente=off>0.35;if(P.frente)P.foiMar=1;
      if(P.foiMar&&sn<-0.2)P.s=Math.max(P.s,Math.min(MARF.vs*KV,P.s+MARF.volta*KV*dt));
      P.marT=off>0.12?(P.marT||0)+dt/TS:P.marT||0;if(cs>-0.4)P.x+=Math.max(0,WV.curlV*MARF.leva-cs*P.s)*fl*(1-sstepJ((P.marT-MARF.avisa)/1))*dt;P.s=Math.max(P.s,lerp(MARF.piso,40,sstepJ((P.marT-MARF.avisa)/1.5))*KV);arm.flat=off>0.12&&P.s<70*KV?(arm.flat||0)+dt/TS:Math.max(0,(arm.flat||0)-dt);
      if(off>0.12&&d<-FACE*0.45)sai('A onda passou por você');else if(arm.flat>MARF.parado)sai('Parou na frente da onda')}
    else{P.marT=Math.max(0,(P.marT||0)-dt*2);if(P.foiMar&&(P.s>MARF.vs*KV||P.y<TROUGH-FACE*0.35))P.foiMar=0;if(P.foiMar)P.s=Math.min(MARF.vs*KV,P.s+MARF.volta*KV*dt);P.frente=false;arm.flat=Math.max(0,(arm.flat||0)-dt*2)}
    // drop bem atrasado: a parede está em pé demais. Quem chega no pé da onda ainda apontando reto pra baixo enterra o bico; qualquer virada antes disso salva
    if(P.tarde){if(sn<0.6||t-(P.t0||0)>1.8)P.tarde=0;else if(P.tarde>TARDE_RISCO&&sn>0.9&&P.y>TROUGH-FACE*0.1)wipe('Enterrou o bico no drop')}
    // drop cedo demais: a onda ainda não levantava ninguém; ele fica em pé, a prancha para e ele cai
    if(P.cedo>0){P.cedo-=dt;P.s=Math.max(40*KV,P.s-60*KV*dt);if(P.cedo<=0){wipe('Levantou cedo demais');return}}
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
      }
      else if(P.fk&&steep>0.35)P.y=ly+6;
      else if(sn<-0.22){   // chegou no lip sem gesto: virada de topo, volta pra parede
        P.y=ly+6;if(!(P.vt>0)){P.vt=VIR.t;P.vd=cs>=-0.6?1:-1;P.s*=1-VIR.perde;arm.lip=arm.lip||{t:t,s:P.s,mx:-sn};arm.lip.hit=1;arm.lip.st=-sn;arm.lip.top=0;arm.lip.auto=1;spray(P.x,P.y,12,170,-Math.PI/2)}
        P.th+=P.vd*3.5*dt}
      else{P.y=ly+6;P.s-=60*KV*dt;P.th+=ang(P.th,cs>=0?0.2:Math.PI-0.2)*4*dt}
    }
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
    // tubo: perto da crista, na parte de baixo da face, debaixo do lip que joga. Prancha com tubo alto segura mais.
    const tz=WV.tubeZ*(0.85+0.03*bd.t);
    const peT=TROUGH-FACE*0.02;   // rodada 5: tubo só na parede (na água lisa, abaixo do pé, não conta)
    const tuboSec=!!(SEC&&SEC.kind==='close'&&SEC.k>0.8&&P.x>SEC.x0+40&&P.x<SEC.x1-40&&P.y>ly+FACE*0.3&&P.y<peT);P.tuboSec=tuboSec&&!(d>-20&&d<tz);
    const inTube=(d>-20&&d<tz&&P.y>ly+FACE*0.3&&P.y<peT&&throwAt(P.x)>0.25)||tuboSec;
    if(inTube){P.tbMin=Math.min(arm.tube>0?P.tbMin:9,d/tz);arm.tube+=dt;arm.tbF=0;arm.tbS=P.tuboSec}else{if(P.inTube&&!P.tuboSec&&d>=tz*0.97&&P.y>ly+FACE*0.3){const kc=sstepJ((arm.tube/TS-TUBO_CUSPE_T0)/(TUBO_CUSPE_T1-TUBO_CUSPE_T0))*sstepJ((TUBO_CUSPE_D-P.tbMin)/0.25);if(kc>0.05){P.cu=TUBO_CUSPE*kc*Math.pow(Math.max(1,WV.maxK),0.35);P.cur=P.cu/0.23;P.tb=Math.max(P.tb||0,TUBO_TETO);spray(P.x,P.y,18,260,Math.PI)}}if(arm.tube>0){
      // rodada 5: tubo vale quando ele SAI, pela boca (ou passa por baixo da seção). Saiu por cima ou por baixo: tem 0,35 s pra voltar; não voltou, só vale (menos da metade) se durou 2 s ou mais
      arm.tbF=(arm.tbF||0)+dt;const saiu=P.y<TROUGH+FACE*0.1&&(d>=tz*0.9||arm.tbS);if(saiu||arm.tbF>0.35){const T=Math.min(arm.tube/TS,WV.tubeMax);
        if(saiu?T>0.6&&(P.tbMin<0.8||arm.tbS):T>2)add(saiu?'Tubo':'Tubo sem saída',(0.35+1.5*Math.max(0,T-0.3))*(saiu?1:0.45)*WV.tubeK*(0.85+0.03*bd.t));arm.tube=0}}}
    P.inTube=inTube;P.tuboT=arm.tube/TS;P.flo=arm.float>0?arm.float/TS:0;P.cut=arm.cut?(t-arm.cut.t)/TS:0;   // campos pra animação: segundos de tubo, de floater e de rasgada em andamento
    tuboLinha(dt,d,tz,ly,sn,bd,inTube);if(P.state!=='ride')return;
    if(Math.abs(P.tr)>1.5&&P.s>170*KV)spray(P.x-cs*14,P.y-sn*14,Math.min(6,Math.abs(P.tr)*P.s/(260*KV))|0,P.s*0.5,P.th+Math.PI+(P.tr>0?-1.3:1.3));
    P.trail.push({x:P.x-cs*22,y:P.y-sn*22});if(P.trail.length>40)P.trail.shift();
    // estatística da onda (velocidade média e tempo "parado" pra fluidez)
    ride.time+=dt;ride.spd+=P.s*dt;if(P.s<bd.max*KV*0.42)ride.stall+=dt;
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
  }else if(P.state==='air'){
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
    }
  }else if(P.state==='wipe'){
    P.wt+=dt;P.y=Math.min(P.y+120*KV*dt,TROUGH+20);P.x+=40*KV*dt;P.th+=8*dt;
    if(P.wt>(PC.auto?WV.wipeT:Math.min(WV.wipeT,1.05*TS))){if(PC.auto||P.pe)endWave(P.why);else PC.perdeu(P.why)}   // rodada 3B: em 1,05 s já está de volta no pico
  }
  // fim da onda: a frente da quebra chegou ao fim do ombro deste lado (WV.len sai do relógio da onda). Ele desliza e a onda segue; no ar, espera pousar.
  if(t>=WV.len&&mode==='play'){if(P.state==='ride')sai('A onda fechou');else if(P.state==='remada'){if(PC.auto)endWave('A onda passou');else PC.perdeu('A onda passou')}}
  // partículas (a névoa do lip é gerada no 3D)
  for(const p of parts){p.l-=dt;p.vy+=(p.mist?10:500)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=(p.vz||0)*dt}
  parts=parts.filter(p=>p.l>0);if(parts.length>700)parts.splice(0,parts.length-700);
  camX+=(P.x-camX)*Math.min(1,dt*4);
  hudTick();
}

// ----- HUD
function updHud(){$('hW').textContent=LIVRE.on?String(heat.wave+1):(heat.wave+1)+'/3';$('hP').textContent=(man?waveRaw():0).toFixed(1);
  const r=heat.riv;$('hR').textContent=(r?best2(r.ondas.slice(0,r.vistas)):heat.rival).toFixed(2);
  // em tela estreita (celular) vai só o apelido ou o sobrenome do rival, pra linha de cima não quebrar em duas
  setLabel($('hR'),r?'Rival: '+(W<900?(r.apelido||String(r.nome||'').split(' ').pop()||r.nomeHud):r.nomeHud):'Rival')}
function hudMar(){const m=mode==='play'?WV.mar:marAtual();for(const id of['hMar','hMarMenu']){const el=$(id);if(el)el.textContent=m.n}}
const best2=a=>[...a].sort((x,y)=>y-x).slice(0,2).reduce((x,y)=>x+y,0);
function setLabel(el,txt){const pa=el&&el.parentNode;if(!pa)return;
  let lb=null;for(const n of pa.childNodes){if(n===el)continue;if(n.nodeType===3&&n.nodeValue.trim()){lb=n;break}if(n.nodeType===1&&!n.id&&!n.contains(el)){lb=n;break}}
  if(!lb){pa.insertBefore(document.createTextNode(txt+' '),el);return}
  if(lb.nodeType===3)lb.nodeValue=txt+' ';else lb.textContent=txt}
let lastSec=-1;
// km/h de verdade: ao longo da onda o mundo 3D é esticado (XS de cenario.js), na altura não
// km/h do velocímetro: mesma escala em qualquer direção (calibrada pelo comprimento da onda)
// velocidade de verdade no mundo 3D: ao longo da onda cada unidade vale XS, subindo ou descendo a face vale FIS.ys (menos). Antes contava tudo como XS e marcava a mais em quem sobe e desce
function kmh(){const k=TS*(typeof GM!=='undefined'?GM:1/130)*3.6,xs=typeof XS!=='undefined'?XS:3,ar=P.state==='air',vx=ar?P.vx:Math.cos(P.th)*P.s,vy=ar?P.vy:Math.sin(P.th)*P.s;return Math.hypot(vx*xs,vy*FIS.ys)*k}
const HV={k:0,t:0,d:0};
function hudTick(){const s=Math.max(0,Math.ceil((WV.len-t)/TS));if(s!==lastSec){lastSec=s;$('hT').textContent=s}$('spdI').style.width=clamp(P.s/(580*KV)*100,0,100)+'%';
  const v=$('hVel');if(!v)return;const k=kmh(),n=performance.now(),e=Math.max(0.004,(n-HV.t)/1000);v.textContent=Math.round(k);
  HV.d+=(clamp((k-HV.k)/e,-60,60)-HV.d)*Math.min(1,e*8);HV.k=k;HV.t=n;
  const c=$('vc');c.classList.toggle('sobe',HV.d>3.5);c.classList.toggle('cai',HV.d<-3.5);
  const fr=!!P.frente,ha=$('hAng');ha.textContent=fr?'na frente da onda':P.state==='ride'&&(P.gt||0)<0.7&&(P.ga||0)>0.4?Math.round(P.ga*57.3)+'°':'';
  if(fr!==HV.fr){HV.fr=fr;ha.classList.toggle('av',fr)}   // o aviso "na frente da onda" vai em amarelo (o ângulo da curva continua claro)
  const ar=P.state==='air',tb=P.state==='ride'&&!!P.inTube&&arm.tube>0.15;$('vx').classList.toggle('on',ar||tb);
  if(ar||tb){$('hAr').textContent=(ar?P.airT||0:arm.tube/TS).toFixed(1)+'s';const tf=P.tuboFaixa,av=!ar&&tf&&tf.vale?tf.fora:0;$('hArL').textContent=ar?'ar':av<0?'desce':av>0?'sobe':'tubo';if(av!==HV.tv){HV.tv=av;$('vx').classList.toggle('av',!!av)}}
  // seção que vai fechar ainda fora da tela: setinha na borda da frente da tela, na altura da crista (quem calcula é camera(), em cenario.js)
  const sf=typeof C3!=='undefined'&&mode==='play'?C3.secFora:null,sx=$('sx');
  if(sx){if(!!sf!==HV.sx){HV.sx=!!sf;sx.classList.toggle('on',HV.sx)}
    if(sf){const e=MIR<0;if(e!==HV.se){HV.se=e;sx.classList.toggle('esq',e)}const y=Math.round(clamp(sf.y*H-16,104,H*0.7));if(y!==HV.sy){HV.sy=y;sx.style.top=y+'px'}}}}

// ----- julgamento (regras WSL): 5 juízes, sai a maior e a menor, nota = média das 3 do meio
// Cada juiz tem um "olho" próprio na bateria (viés de até ±0.2) e varia até ±0.3 por onda.
let VIES=[0,0,0,0,0];
function novosJuizes(){VIES=[0,1,2,3,4].map(()=>(Math.random()-0.5)*0.4)}
function judge(){const base=notaBase();
  return VIES.map(b=>Math.round(clamp(base+b+(Math.random()-0.5)*0.6,0,10)*10)/10)}
function mediaWSL(n){const s=[...n].sort((a,b)=>a-b);return(s[1]+s[2]+s[3])/3}
// as melhores ondas da sessão, da maior pra menor, sem as zeradas (menos de 0,3). É esta a lista que o quadro "Melhores" deve desenhar
function melhoresOndas(n){return heat.scores.filter(x=>x>=0.3).sort((a,b)=>b-a).slice(0,n||5)}
function endWave(why){
  if(mode!=='play')return;
  if(ride.time>TS)sum=Math.max(sum,0.02);   // ficou em pé: a onda tem nota, mesmo sem manobra (quem dá nota zero olha "sum")
  if(!PC.auto){PC.fimDaVez(why);return}   // no jogo não existe tela entre as ondas: a nota vai pro canto e ele volta pro pico. O cartão abaixo só aparece no caminho programático
  mode='result';
  const n=judge(),zero=sum<0.01,note=zero?0:mediaWSL(n);
  heat.scores.push(+note.toFixed(2));if(heat.riv)heat.riv.vistas=Math.min(3,heat.scores.length);save();updHud();
  $('wTitle').textContent='Onda '+heat.scores.length;
  $('wWhy').textContent=why;
  const wl=$('wList');wl.innerHTML='';
  if(!man.length){const r=document.createElement('p');r.className='muted';r.textContent='Nenhuma manobra pontuada.';wl.appendChild(r)}
  for(const[a,b]of man){const r=document.createElement('div');r.className='row';const s=document.createElement('span');s.textContent=a;const v=document.createElement('b');v.textContent='+'+b.toFixed(1);r.append(s,v);wl.appendChild(r)}
  const wc=$('wCrit');if(wc)wc.innerHTML='';   // os critérios ficam numa caixa própria (no celular deitado ela vai pra coluna da nota)
  if(man.length){const c=criterios(),cr=document.createElement('div');cr.className='crit';
    cr.innerHTML=[['Velocidade',c.vel],['Potência',c.pot],['Fluidez',c.flu],['Variedade',c.vari],['Dificuldade',c.dif]]
      .map(([k,v])=>'<span><small>'+k+'</small><i style="--w:'+(v*10).toFixed(0)+'%"></i><b>'+v.toFixed(1)+'</b></span>').join('');(wc||wl).appendChild(cr)}
  // a maior e a menor nota saem (riscadas)
  const ord=n.map((x,i)=>[x,i]).sort((a,b)=>a[0]-b[0]),fora=new Set([ord[0][1],ord[4][1]]);
  $('wNotes').innerHTML=n.map((x,i)=>'<span class="'+(fora.has(i)?'fora':'')+'"><small>Juiz '+(i+1)+'</small>'+(zero?0:x).toFixed(1)+'</span>').join('');
  $('wNote').textContent=note.toFixed(2);
  $('bNext').lastChild.textContent=!LIVRE.on&&heat.scores.length>=3?'Ver resultado':'Próxima onda';
  show('cWave');
}
function finishHeat(){
  const top=[...heat.scores].sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0);
  const win=top>heat.rival;
  $('hTitle').textContent=win?'Você venceu a bateria!':'O rival levou essa';
  $('hList').innerHTML='';
  heat.scores.forEach((s,i)=>{const r=document.createElement('div');r.className='row';const a=document.createElement('span');a.textContent='Onda '+(i+1);const b=document.createElement('b');b.textContent=s.toFixed(2);r.append(a,b);$('hList').appendChild(r)});
  $('hYou').textContent=top.toFixed(2);$('hRiv').textContent=heat.rival.toFixed(2);
  const rv=heat.riv;setLabel($('hRiv'),rv?'Rival: '+rv.nomeHud:'Rival');
  let rw=$('hRivW');const rr0=$('hRiv').closest('.row')||$('hRiv').parentNode;
  if(!rw&&rr0){rw=document.createElement('div');rw.id='hRivW';rw.className='row muted';rw.append(document.createElement('span'),document.createElement('b'));rr0.after(rw)}
  if(rw){rw.style.display=rv?'':'none';if(rv){rw.firstChild.textContent=(rv.pais?rv.pais+' · ':'')+'ondas do rival';
    rw.lastChild.textContent=rv.ondas.map(x=>x.toFixed(2)).join(' · ');rw.title=rv.estilo||''}}
  if(top>best){best=top;try{localStorage.setItem('mareAltaBest',best)}catch(e){}}
  $('hBest').textContent='Seu recorde: '+best.toFixed(2);
  heat={wave:0,scores:[],rival:0,riv:null};save();
  show('cHeat');
}
function show(id){if(id&&id!=='cHeat'&&PC.on)PC.sai();for(const c of document.querySelectorAll('.card'))c.classList.toggle('on',c.id===id);document.body.classList.toggle('jogando',!id);document.body.classList.toggle('inmenu',['cStart','cChar','cHelp','cLivre'].includes(id));if(id){const b=document.querySelector('#'+id+' button');b&&b.focus({preventScroll:true})}if(id==='cStart')hudMar()}
// jogo livre: liga ou desliga o modo (a classe 'livre' no body esconde o rival no HUD e mostra o botão de trocar de pico no resultado)
function livreLiga(on){LIVRE.on=!!on;document.body.classList.toggle('livre',LIVRE.on)}
// começa a surfar no jogo livre: sem rival, sem bateria, onda atrás de onda. Não chama nada da carreira.
function startLivre(){const p=LIVRE.pico&&typeof PICOS!=='undefined'?PICOS.find(q=>q.id===LIVRE.pico)||null:null;
  if(!LIVRE.on)LIVRE.antes=curPico();
  livreLiga(true);PICO_ATUAL=p;window.PICO_ATUAL=p;if(typeof hudPico==='function')hudPico();
  heat={wave:0,scores:[],rival:0,riv:null};novosJuizes();livreSorteia();show(null);proximaVez()}
// sai do jogo livre (volta pro menu): devolve o pico que a carreira estava usando
function livreSai(){if(!LIVRE.on)return;livreLiga(false);PICO_ATUAL=LIVRE.antes;window.PICO_ATUAL=LIVRE.antes;LIVRE.antes=null;heat={wave:0,scores:[],rival:0,riv:null};if(typeof hudPico==='function')hudPico();updHud()}
function startHeat(){livreLiga(false);const rv=pickRival();heat={wave:0,scores:[],rival:rv.total,riv:rv};novosJuizes();save();show(null);proximaVez()}
// ----- rival da bateria (RIVAIS vem de rivais.js)
function spotNivel(sp){if(!sp)return 3;const f=+sp.forca||3,tb=+sp.tubo||3,v=+sp.velocidade||3;
  let n=(f+tb+v)/3+(sp.wsl?1:0)-0.5;
  try{const fs=Carreira.dados.fase;n+=fs==='local'?-1.5:fs==='viagem'?-0.5:0}catch(e){}
  return clamp(Math.round(n),1,5)}
function rivalNome(r){const p=String(r.nome||'Rival').split(' ');return r.apelido&&p.length>1?p[0]+' “'+r.apelido+'” '+p.slice(1).join(' '):r.apelido&&!r.nome?r.apelido:(r.nome||'Rival')}
let lastRival=null;
function pickRival(){
  const sp=curPico(),alvo=spotNivel(sp),L0=typeof RIVAIS!=='undefined'&&Array.isArray(RIVAIS)?RIVAIS.filter(r=>r&&r.nome):[];
  const cat=typeof catRival==='function'?catRival():null,Lc=cat?L0.filter(r=>r.genero===cat):L0,L=Lc.length?Lc:L0;
  const reg=id=>{try{const q=PICOS.find(p=>p.id===id);return q&&q.regiao}catch(e){return null}};
  let r=null;
  if(L.length){
    const w=L.map(x=>{const dn=Math.abs((+x.nivel||3)-alvo);let k=dn===0?1:dn===1?0.35:0.04;
      if(sp){if(x.pais&&x.pais===sp.pais)k*=4;else if(x.casa&&reg(x.casa)&&reg(x.casa)===sp.regiao)k*=2}
      if(x===lastRival&&L.length>1)k*=0.05;if(sp&&x.casa===sp.id)k*=1.5;return k});
    let a=Math.random()*w.reduce((x,y)=>x+y,0);r=L[L.length-1];for(let i=0;i<L.length;i++){a-=w[i];if(a<=0){r=L[i];break}}
  }
  lastRival=r;
  const nv=r?clamp(+r.nivel||3,1,5):alvo;
  const tz=sp&&Array.isArray(sp.tamanho)?sp.tamanho:[6,6],ft=((+tz[0]||6)+(+(tz[1]||tz[0])||6))/2*0.85,cap=waveCap(ft);
  const mean=[0,3.3,4.3,5.2,6.1,7.0][nv],gs=()=>{let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(TAU*v)};
  const ondas=[0,1,2].map(()=>{const x=Math.random()<0.15?0.4+Math.random()*2.4:clamp(mean+gs()*1.1,0.5,10);return Math.round(softCap(x,cap)*100)/100});
  return{nome:r?r.nome:'Rival',apelido:r&&r.apelido||'',pais:r&&r.pais||'',estilo:r&&r.estilo||'',nivel:nv,
    nomeHud:r?rivalNome(r):'Rival',ondas,vistas:0,total:+best2(ondas).toFixed(2)}}
$('bStart').addEventListener('click',()=>{if(heat.rival&&heat.scores.length<3&&heat.scores.length>0){heat.wave=heat.scores.length;show(null);proximaVez()}else startHeat()});
$('bNext').addEventListener('click',()=>{if(LIVRE.on){heat.wave=heat.scores.length;livreSorteia();show(null);newWave()}else if(heat.scores.length>=3){finishHeat()}else{heat.wave=heat.scores.length;show(null);newWave()}});
$('bAgain').addEventListener('click',startHeat);
{const b=$('bStorm');if(b)b.addEventListener('click',()=>setStorm(!STORM))}
stormBtn();
// atualiza o "mar agora" no menu e no HUD de tempos em tempos
setInterval(()=>{if(mode!=='play'&&mode!=='pico')hudMar();const el=$('marMuda');if(el&&!STORM){const s=Math.ceil(marMudaEm()/1000);el.textContent='muda em '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}else if(el)el.textContent='onda perfeita'},1000);
function save(){}
// Rodada 3A: a onda não congela quando a vez do jogador acaba. Na tela de resultado (mode 'result') o laço do menu não chama update, então este relógio próprio segue tocando o mar:
// a mesma onda continua quebrando até virar espuma inteira e passar, e as próximas continuam vindo.
(function(){let a=0;const f=n=>{const dt=a?Math.min(0.05,(n-a)/1000):0;a=n;if(mode==='result'&&(MAR.atual||PC.on)&&dt>0)MAR.tick(dt*TS);requestAnimationFrame(f)};if(typeof requestAnimationFrame==='function')requestAnimationFrame(f)})();
$('best').textContent=best?'Seu recorde: '+best.toFixed(2):'';

// ----- ajustes do controle (cartão "Como jogar")
const SENS=[0.5,0.75,1,1.4,2];
// no botão do menu o texto da sensibilidade é curto, pra caber no celular deitado; em "Como jogar" vai o texto inteiro
function ctrlUI(){const a=$('bInv'),b=$('bSens'),k=$('bCam');if(k)k.textContent='Câmera: '+(CTRL.cam<0.9?'perto (atleta maior)':'longe');if(a)a.textContent='Deslizar pra baixo: '+(CTRL.inv?'sobe a onda':'desce a onda');
  const ns=SENS.indexOf(CTRL.sens),nv=['muito baixa','baixa','média','alta','muito alta'][ns<0?2:ns],tx='Sensibilidade do toque: '+nv;if(b)b.textContent=tx;const bm=$('bSensM');if(bm){bm.textContent='Sensibilidade: '+nv;bm.title=tx;bm.setAttribute('aria-label',tx)}try{localStorage.setItem('haoleCtrl2',JSON.stringify(CTRL))}catch(e){}}
{const a=$('bInv'),b=$('bSens');if(a)a.addEventListener('click',()=>{CTRL.inv=!CTRL.inv;ctrlUI()});
  {const k=$('bCam');if(k)k.addEventListener('click',()=>{CTRL.cam=CTRL.cam<0.9?1:0.62;ctrlUI()})}
  const giraSens=()=>{const i=SENS.indexOf(CTRL.sens);CTRL.sens=SENS[((i<0?2:i)+1)%SENS.length];ctrlUI()};if(b)b.addEventListener('click',giraSens);{const bm=$('bSensM');if(bm)bm.addEventListener('click',giraSens)}ctrlUI()}
// celular: tela cheia e deitada ao começar a jogar (onde o navegador deixar)
function telaCheia(){if(!matchMedia('(pointer:coarse)').matches)return;try{const d=document.documentElement,p=d.requestFullscreen&&!document.fullscreenElement?d.requestFullscreen():null;
  const trava=()=>{try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch(e){}};if(p&&p.then)p.then(trava).catch(()=>{});else trava()}catch(e){}}
addEventListener('pointerup',e=>{if(e.target&&e.target.closest&&e.target.closest('#bStart,#bLivre,#bLvGo'))telaCheia()},true);
