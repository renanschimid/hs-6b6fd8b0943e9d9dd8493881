// Haole Simulator 3D · TUBO (5 de 8). Tudo do tubo num lugar só.
// O que mora aqui: a zona onde o lip joga e o quanto a parede empurra lá dentro (TUBO_*, TUB, tuboZk, tuboFmax, tuboOca: são números DA ONDA, o mar.js usa),
// e a linha certa dentro do tubo de onda oca (TUF, tuboLinha). E a contagem do tubo: tuboDentro (está no tubo?) e tuboConta (entrou, saiu, quanto vale), chamadas pelo passo da fisica.js.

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

// TUF, linha certa dentro do tubo de verdade (onda oca). Alturas na parede de 0 (lip) a 1 (pé). meio: centro da faixa. m0, m1: meia largura no tubo apertado e no grande e redondo. bd: quanto cada ponto de tubo da prancha alarga. bal: quanto a faixa encolhe pra quem fica subindo e descendo.
// manso: em pico que não é de tubo (nota de tubo 3 ou menos) num dia oco, quantas vezes mais tempo de entrada e de folga ele tem (quem só passa manobrando perto da crista não cai numa armadilha).
// ini: segundos dentro do tubo antes de valer. tol: folga de reação (s). cTeto, cBase: daqui pra cima é o lip e daqui pra baixo é o pé da onda (encostou: a folga some depressa). boca: fração da zona em que ainda vale (perto da boca ele já saiu). oca: só vale em onda com esse tanto de oca. seg: quem anda na metade de cima da faixa segura a prancha (freia até essa fração da velocidade por segundo) e fica mais tempo coberto; na metade de baixo ela corre pra boca.
const TUF={meio:0.65,m0:0.15,m1:0.24,bd:0.006,bal:0.3,ini:0.45,tol:0.45,cTeto:0.33,cBase:0.97,boca:0.93,oca:0.35,seg:1.1,manso:2.6};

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

// ----- a contagem do tubo (saiu de dentro da update; o texto é o de sempre). d = distância até a quebra, tz = comprimento da zona do tubo pra esta prancha, ly = altura do lip
// tuboDentro: está no tubo agora? (debaixo do lip que joga, na parede, ou por baixo de uma seção que fechou)
function tuboDentro(d,tz,ly){
    const peT=TROUGH-FACE*0.02;   // rodada 5: tubo só na parede (na água lisa, abaixo do pé, não conta)
    const tuboSec=!!(SEC&&SEC.kind==='close'&&SEC.k>0.8&&P.x>SEC.x0+40&&P.x<SEC.x1-40&&P.y>ly+FACE*0.3&&P.y<peT);P.tuboSec=tuboSec&&!(d>-20&&d<tz);
    const inTube=(d>-20&&d<tz&&P.y>ly+FACE*0.3&&P.y<peT&&throwAt(P.x)>0.25)||tuboSec;
    return inTube;
}
// tuboConta: soma o tempo lá dentro; quando sai, decide se valeu e quanto, e dá o cuspe na saída boa
function tuboConta(dt,d,tz,ly,bd,inTube){
    if(inTube){if(!HKE.tubo){HKE.tubo=1;hkAvisa('tuboEntra',{secao:P.tuboSec})}P.tbMin=Math.min(arm.tube>0?P.tbMin:9,d/tz);arm.tube+=dt;arm.tbF=0;arm.tbS=P.tuboSec}else{if(P.inTube&&!P.tuboSec&&d>=tz*0.97&&P.y>ly+FACE*0.3){const kc=sstepJ((arm.tube/TS-TUBO_CUSPE_T0)/(TUBO_CUSPE_T1-TUBO_CUSPE_T0))*sstepJ((TUBO_CUSPE_D-P.tbMin)/0.25);if(kc>0.05){P.cu=TUBO_CUSPE*kc*Math.pow(Math.max(1,WV.maxK),0.35);P.cur=P.cu/0.23;P.tb=Math.max(P.tb||0,TUBO_TETO);spray(P.x,P.y,18,260,Math.PI)}}if(arm.tube>0){
      // rodada 5: tubo vale quando ele SAI, pela boca (ou passa por baixo da seção). Saiu por cima ou por baixo: tem 0,35 s pra voltar; não voltou, só vale (menos da metade) se durou 2 s ou mais
      arm.tbF=(arm.tbF||0)+dt;const saiu=P.y<TROUGH+FACE*0.1&&(d>=tz*0.9||arm.tbS);if(saiu||arm.tbF>0.35){const T=Math.min(arm.tube/TS,WV.tubeMax);
        if(saiu?T>0.6&&(P.tbMin<0.8||arm.tbS):T>2)add(saiu?'Tubo':'Tubo sem saída',(0.35+1.5*Math.max(0,T-0.3))*(saiu?1:0.45)*WV.tubeK*(0.85+0.03*bd.t));arm.tube=0;if(HKE.tubo){HKE.tubo=0;hkAvisa('tuboSai',{ok:!!saiu,t:T})}}}}
    P.inTube=inTube;P.tuboT=arm.tube/TS;P.flo=arm.float>0?arm.float/TS:0;P.cut=arm.cut?(t-arm.cut.t)/TS:0;   // campos pra animação: segundos de tubo, de floater e de rasgada em andamento
}
