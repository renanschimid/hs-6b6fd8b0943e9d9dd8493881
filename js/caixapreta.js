// caixapreta.js (Estaleiro 4, rodada da fundação): duas coisas num arquivo só.
//   1. CAIXA-PRETA: grava cada onda jogada (trilha leve + eventos + contexto) e monta o resumo da sessão pra mandar.
//   2. OFICINA: painel de afinação dentro da pausa. Mexe nos números do jogo DE FORA, em tempo de execução, guardando o padrão pra poder voltar.
// Este arquivo não edita física nem desenho. Ele só LÊ o estado global (P, WV, MAR, SEC, arm, man...) e se inscreve nos ganchos (HK).
// Enquanto o miolo não emite os avisos, os eventos são descobertos olhando o estado a cada quadro (função "olha"). Quando um aviso começar
// a chegar pelo HK, a descoberta por estado daquele evento se desliga sozinha (CX.hk[nome]): não precisa mexer aqui.
// Com o painel fechado e nada mexido, nenhum número do jogo é tocado.
// Pra quem for usar:
//   OFICINA.variante('onda')                              devolve a opção escolhida ('classica', 'nova'...)
//   OFICINA.registra('onda','Onda',{classica:'clássica',nova:'nova'},true)   cria (ou troca) uma chave de variante. A primeira opção é o padrão. O último "true" diz que ela já funciona
//   OFICINA.vol.telas, OFICINA.vol.efeitos, OFICINA.vol.mar   volumes de 0 a 1,5 (1 = a mixagem original)
//   OFICINA.valor('tubo'), OFICINA.mexidos()               valor de um ajuste e a lista do que está fora do padrão
//   HK.on('ajuste',d=>...)                                 d = {id, valor}: avisa toda vez que um ajuste, volume ou variante muda
//   CAIXA.sessao(), CAIXA.resumo(), CAIXA.envia()          a sessão em andamento, o texto curto e o envio
(function(){
'use strict';
if(typeof window==='undefined'||typeof document==='undefined')return;
const VER=1,LS_AJ='haoleOficina',LS_CX='haoleCaixa';
const r1=v=>Math.round(v*10)/10,r2=v=>Math.round(v*100)/100,lim=(v,a,b)=>Math.max(a,Math.min(b,v));
const pt=(v,c)=>Number(v).toFixed(c===undefined?1:c).replace('.',',');
const seg=f=>{try{return f()}catch(e){return undefined}};
const avisa=(n,d)=>{try{if(typeof HK!=='undefined')HK.emit(n,d)}catch(e){}};
let errou=0;
const erro=(onde,e)=>{if(errou<3){errou++;console.error('caixapreta ('+onde+')',e&&e.stack||e)}};

// =====================================================================================================
// 1. OFICINA: os ajustes
// =====================================================================================================
const base={};
const guardado=seg(()=>JSON.parse(localStorage.getItem(LS_AJ)||'null'))||{};
const salvo={aj:Object.assign({},guardado.aj),va:Object.assign({},guardado.va)};
function gravaAj(){try{localStorage.setItem(LS_AJ,JSON.stringify({v:VER,aj:salvo.aj,va:salvo.va}))}catch(e){}}
const vol={telas:1,efeitos:1,mar:1};

// refaz as ondas que ainda estão vindo (não a da vez nem as que já quebram) com o ritmo novo, pelo construtor do próprio jogo e com a mesma semente:
// é a mesma onda, só com outro ritmo de quebra. Sem isto o ajuste só valeria umas 4 ondas depois (elas nascem 34 s antes de chegar).
function refazFila(){
  try{
    if(typeof MAR==='undefined'||!MAR.ondas||typeof Onda!=='function'||typeof marChave!=='function')return 0;
    if(MAR.chave!==marChave())return 0;
    let n=0;
    for(const o of MAR.ondas){
      if(o===MAR.atual)continue;
      if(MAR.t-o.t0>=o.tq-0.6)continue;
      const k=((o.seed-MAR.semente)>>>0)/7919;
      if(k!==Math.floor(k)||k>=MAR.grade.length)continue;
      const vaga=MAR.grade[k];
      if(!vaga)continue;
      Object.assign(o,new Onda(o.id,o.seed,o.t0,vaga.tk,vaga.us));
      o.atualiza(MAR.t);n++;
    }
    return n;
  }catch(e){erro('refazFila',e);return -1}
}

// Cada ajuste: id, nome, dica, faixa (min, max, passo), pad (padrão), f (formato: 'x' vezes, 'n' número, '%' por cento),
// ok() diz se os números do jogo que ele mexe existem, ini() guarda o padrão original, poe(v, fim) aplica, real() devolve os números do jogo como ficaram.
const AJ=[
  {id:'tubo',n:'Folga do tubo',d:'maior: perdoa mais lá dentro',min:0.5,max:2.5,passo:0.05,pad:1,f:'x',
    ok:()=>typeof TUF!=='undefined',
    ini(){base.tubo={tol:TUF.tol,m0:TUF.m0,m1:TUF.m1}},
    poe(v){const b=base.tubo,k=1+(v-1)*0.5;TUF.tol=b.tol*v;TUF.m0=b.m0*k;TUF.m1=b.m1*k},
    real:()=>({'TUF.tol':r2(TUF.tol),'TUF.m0':r2(TUF.m0),'TUF.m1':r2(TUF.m1)})},
  {id:'gesto',n:'Gesto do aéreo',d:'menor: gesto lento já vale',min:3,max:16,passo:0.5,pad:9,f:'n',
    ok:()=>typeof FLK!=='undefined',
    ini(){this.pad=FLK.vel},
    poe(v){FLK.vel=v},
    real:()=>({'FLK.vel':FLK.vel})},
  {id:'freio',n:'Força do freio',d:'maior: segura mais a prancha',min:0.5,max:5,passo:0.1,pad:2.2,f:'n',
    ok:()=>typeof FRE!=='undefined',
    ini(){this.pad=FRE.k},
    poe(v){FRE.k=v},
    real:()=>({'FRE.k':FRE.k})},
  {id:'sens',n:'Sensibilidade do toque',d:'maior: menos dedo pra virar',min:0.5,max:2,passo:0.05,pad:1,f:'x',vivo:true,
    ok:()=>typeof CTRL!=='undefined',
    ini(){},
    le:()=>CTRL.sens,
    poe(v){CTRL.sens=v;rotulosDoJogo()},
    real:()=>({'CTRL.sens':CTRL.sens})},
  {id:'cam',n:'Distância da câmera',d:'maior: mais longe, atleta menor',min:0.55,max:1.4,passo:0.01,pad:1,f:'x',vivo:true,
    ok:()=>typeof CTRL!=='undefined',
    ini(){},
    le:()=>CTRL.cam,
    poe(v){CTRL.cam=v;rotulosDoJogo()},
    real:()=>({'CTRL.cam':CTRL.cam})},
  {id:'quebra',n:'Ritmo da quebra',d:'menor: a onda espera mais por você',min:0.6,max:1.6,passo:0.05,pad:1,f:'x',
    ok:()=>typeof MARES!=='undefined'&&typeof TEMPESTADE!=='undefined',
    ini(){base.quebra={m:MARES.map(q=>q.curl),t:TEMPESTADE.curl}},
    poe(v,fim){const b=base.quebra;MARES.forEach((q,i)=>{q.curl=b.m[i]*v});TEMPESTADE.curl=b.t*v;if(fim)base.quebraRefez=refazFila()},
    real:()=>({'MARES[].curl':MARES.map(q=>r2(q.curl)).join(' '),'TEMPESTADE.curl':r2(TEMPESTADE.curl)})},
  {id:'mar',n:'Freio do mar aberto',d:'maior: sair pra frente custa mais',min:0.5,max:2.5,passo:0.05,pad:1,f:'x',
    ok:()=>typeof MARF!=='undefined',
    ini(){base.mar={k:MARF.k,piso:MARF.piso}},
    poe(v){MARF.k=base.mar.k*v;MARF.piso=base.mar.piso/v},
    real:()=>({'MARF.k':r2(MARF.k),'MARF.piso':Math.round(MARF.piso)})},
  {id:'volMus',n:'Volume: telas',d:'botões, buzina, placa de nota',min:0,max:1.5,passo:0.05,pad:1,f:'%',ok:()=>true,ini(){},poe(v){vol.telas=v},real:()=>({'OFICINA.vol.telas':vol.telas})},
  {id:'volEfe',n:'Volume: efeitos',d:'manobra, queda, avisos',min:0,max:1.5,passo:0.05,pad:1,f:'%',ok:()=>true,ini(){},poe(v){vol.efeitos=v},real:()=>({'OFICINA.vol.efeitos':vol.efeitos})},
  {id:'volMar',n:'Volume: mar',d:'onda, espuma, vento',min:0,max:1.5,passo:0.05,pad:1,f:'%',ok:()=>true,ini(){},poe(v){vol.mar=v},real:()=>({'OFICINA.vol.mar':vol.mar})}
];
const ajDe=id=>AJ.find(a=>a.id===id);
const arruma=(a,v)=>{const c=String(a.passo).split('.')[1],casas=c?c.length:0;return +lim(Math.round(v/a.passo)*a.passo,a.min,a.max).toFixed(casas)};
const valor=id=>{const a=ajDe(id);if(!a)return undefined;if(a.vivo&&a.le)return a.le();return id in salvo.aj?salvo.aj[id]:a.pad};
const fmt=(a,v)=>a.f==='x'?pt(v,2)+'x':a.f==='%'?Math.round(v*100)+'%':pt(v,1);
// o que está fora do padrão agora: {id: valor}
function mexidos(){const o={};for(const a of AJ){if(!a.vale)continue;const v=valor(a.id);if(Math.abs(v-a.pad)>1e-9)o[a.id]=v}return o}
// os números do jogo como estão agora (vai junto na sessão)
function reais(){const o={};for(const a of AJ)if(a.vale)Object.assign(o,seg(()=>a.real())||{});return o}
function muda(id,v,fim){
  const a=ajDe(id);if(!a||!a.vale)return;
  v=arruma(a,v);
  const antes=valor(id);
  if(!a.vivo){if(Math.abs(v-a.pad)<1e-9)delete salvo.aj[id];else salvo.aj[id]=v}
  try{a.poe(v,fim)}catch(e){erro('ajuste '+id,e)}
  if(!a.vivo)gravaAj();
  pintaAj(a);
  if(fim||antes!==v)avisa('ajuste',{id,valor:v});
  if(fim)anotaMudanca(id,v);
}
// o jogo escreve a sensibilidade em 5 nomes; valor fora deles aparece como número
function rotulosDoJogo(){
  try{
    if(typeof ctrlUI==='function')ctrlUI();
    if(typeof pausaRot==='function'&&document.getElementById('bPzSens'))pausaRot();
    rotulosSens();
  }catch(e){}
}
// ----- variantes: chaves com nome. Quem lê é o miolo, por OFICINA.variante(id)
const VA=[];
function registra(id,nome,opcoes,pronta){
  const ops=Object.keys(opcoes||{});if(!ops.length)return;
  const novo={id,nome,ops,rot:opcoes,pad:ops[0],pronta:!!pronta};
  const i=VA.findIndex(q=>q.id===id);if(i>=0)VA[i]=novo;else VA.push(novo);
  if(typeof montaVariantes==='function')seg(montaVariantes);
}
function variante(id){const q=VA.find(x=>x.id===id);if(!q)return undefined;const v=salvo.va[id];return q.pronta&&q.ops.indexOf(v)>=0?v:q.pad}
function mudaVariante(id,v){
  const q=VA.find(x=>x.id===id);if(!q||!q.pronta||q.ops.indexOf(v)<0)return;
  if(v===q.pad)delete salvo.va[id];else salvo.va[id]=v;
  gravaAj();seg(montaVariantes);avisa('ajuste',{id:'variante:'+id,valor:v});anotaMudanca('variante:'+id,v);
}
function variantes(){const o={};for(const q of VA)o[q.id]=variante(q.id);return o}
function tudoPadrao(){
  for(const a of AJ)if(a.vale&&Math.abs(valor(a.id)-a.pad)>1e-9)muda(a.id,a.pad,true);
  for(const q of VA)if(variante(q.id)!==q.pad)mudaVariante(q.id,q.pad);
}
// carga: guarda os padrões e aplica só o que o dono deixou mexido
for(const a of AJ){
  a.vale=!!seg(()=>a.ok());
  if(!a.vale)continue;
  try{a.ini();if(!a.vivo&&a.id in salvo.aj){const v=arruma(a,+salvo.aj[a.id]);if(isFinite(v)&&Math.abs(v-a.pad)>1e-9){salvo.aj[a.id]=v;a.poe(v,false)}else delete salvo.aj[a.id]}}catch(e){erro('carga '+a.id,e)}
}
window.OFICINA={vol,valor,muda,mexidos,reais,variante,variantes,registra,mudaVariante,tudoPadrao,ajustes:AJ,abre:()=>abrePainel('aj'),fecha:()=>fechaPainel(true)};
// as duas chaves de exemplo: ainda não existem no jogo, então ficam desligadas e sem efeito
registra('onda','Onda',{classica:'clássica',nova:'nova'},false);
registra('fisica','Física',{atual:'atual',linha:'linha'},false);

// =====================================================================================================
// 2. CAIXA-PRETA: a gravação
// =====================================================================================================
// trilha: uma linha a cada 0,1 s de relógio. Colunas (CX.cols): t = segundos desde que a vez começou; x, y = posição no mapa da face (P.x, P.y);
// h = altura na parede (0 = lip, 1 = pé); kmh; e = estado (0 remada, 1 em pé, 2 no ar, 3 queda, 4 deslizando no fim); g = comando de curva vezes 100 (-100 a 100, o que o dedo ou a tecla pediu);
// fr = freio pedido vezes 100; d = distância até a quebra em alturas de onda (negativo = atrás dela); th = direção da prancha em graus;
// b = soma de marcas: 1 dedo ou mouse na tela, 2 teclado, 4 controle, 8 dentro do tubo, 16 aéreo armado pelo gesto, 32 no mar aberto, 64 seção armando à frente
const COLS=['t','x','y','h','kmh','e','g','fr','d','th','b'];
const PASSO=0.1,MAX_LETRAS=1500000,MAX_SESSOES=8,CONTINUA_MIN=20,TUBO_MIN=0.25;
const CX={ses:null,O:null,hk:{},tQ:-1e9,tV:0,antP:null,salvar:0};
const carimbo=d=>{const z=n=>String(n).padStart(2,'0');return d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+'-'+z(d.getHours())+z(d.getMinutes())+z(d.getSeconds())};
function aparelho(){
  const u=navigator.userAgent||'';
  const so=/iPhone|iPad|iPod/.test(u)?'iOS':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac OS/.test(u)?'Mac':'outro';
  return{w:innerWidth,h:innerHeight,dpr:r2(window.devicePixelRatio||1),toque:!!seg(()=>matchMedia('(pointer:coarse)').matches),so,app:!!seg(()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone)};
}
function novaSessao(){const d=new Date();return{v:VER,id:'sessao-'+carimbo(d),ini:d.toISOString(),fim:Date.now(),ap:aparelho(),cols:COLS,ondas:[],sem:[],mud:[]}}
function leGuardadas(){const g=seg(()=>JSON.parse(localStorage.getItem(LS_CX)||'null'));return g&&Array.isArray(g.s)?g.s:[]}
// guarda as últimas sessões. Passou do limite: saem as mais antigas; se só a atual não couber, as ondas mais antigas dela perdem a trilha (ficam os eventos e os números)
function guarda(){
  const s=CX.ses;if(!s||!(s.ondas.length+s.sem.length))return;
  s.fim=Date.now();
  let l=leGuardadas().filter(q=>q&&q.id!==s.id);l.push(s);
  while(l.length>MAX_SESSOES)l.shift();
  for(let volta=0;volta<60;volta++){
    let txt=seg(()=>JSON.stringify({v:VER,s:l}))||'';
    if(txt.length>MAX_LETRAS){
      if(l.length>1){l.shift();continue}
      const o=s.ondas.find(q=>q.tr&&q.tr.length);
      if(!o)break;
      o.tr=[];o.trCortada=1;continue;
    }
    try{localStorage.setItem(LS_CX,txt);return}catch(e){if(l.length>1)l.shift();else{const o=s.ondas.find(q=>q.tr&&q.tr.length);if(!o)return;o.tr=[];o.trCortada=1}}
  }
}
// sessão: uma por visita. Se a página recarregou há pouco (celular que dormiu), continua a mesma
{const l=leGuardadas(),u=l[l.length-1];CX.ses=u&&u.v===VER&&Date.now()-(u.fim||0)<CONTINUA_MIN*60000?u:novaSessao();CX.ses.ap=aparelho();CX.ses.cols=COLS;CX.ses.ondas=CX.ses.ondas||[];CX.ses.sem=CX.ses.sem||[];CX.ses.mud=CX.ses.mud||[]}
function anotaMudanca(id,v){const s=CX.ses;if(!s)return;const u=s.mud[s.mud.length-1],reg={h:Date.now(),onda:s.ondas.length,id,v};if(u&&u.id===id&&u.onda===reg.onda)s.mud[s.mud.length-1]=reg;else s.mud.push(reg);if(s.mud.length>200)s.mud.shift();guarda()}

function motivoCurto(w){
  w=String(w||'');
  const m=[['teto do tubo','teto do tubo'],['pegou na base','base do tubo'],['engoliu no tubo','espuma no tubo'],['tubo fechou','tubo fechou'],['crista','crista'],['espuma','espuma'],['seção','seção fechou'],['Girou','girou demais'],['aéreo','pouso do aéreo'],['bico','bico no drop'],['cedo demais','levantou cedo'],['quebrou antes','quebrou antes do drop']];
  for(const q of m)if(w.includes(q[0]))return q[1];
  return w?w.slice(0,28).toLowerCase():'queda';
}
// registra um evento na onda em andamento. Os dados que faltarem são completados lendo o estado
function evento(nome,d){
  const O=CX.O;if(!O)return;
  const e=Object.assign({ev:nome,t:r2(t/TS)},d||{});
  // o mesmo fato pode chegar duas vezes na troca da descoberta por estado pelo aviso do HK (uma vez só, no primeiro de cada tipo): junta em vez de repetir
  for(let i=O.ev.length-1;i>=0&&i>=O.ev.length-6;i--){const u=O.ev[i];if(u.ev===nome&&u.nome===e.nome&&Math.abs(u.t-e.t)<0.04){Object.assign(u,d||{});return u}}
  O.ev.push(e);
  return e;
}
function abre(){
  const sp=seg(()=>curPico()),bd=seg(()=>BD())||{},s=CX.ses;
  CX.O={n:s.ondas.length+s.sem.length+1,hora:Date.now(),pico:sp?sp.id:'',picoN:sp?(sp.nome||sp.id):'Onda padrão',pes:WV.ft,face:Math.round(FACE),mar:WV.mar?WV.mar.id:'',marN:WV.mar?WV.mar.n:'',
    lado:WV.lado,tipo:WV.tipo,prancha:bd.id||'',pranchaN:bd.n||'',semente:WV.onda?WV.onda.seed:0,xDrop:Math.round(P.x),
    jogo:seg(()=>LIVRE.on)?'livre':seg(()=>!!CAR.ctx)?'carreira':'bateria',auto:seg(()=>PC.auto)?1:0,aj:mexidos(),va:variantes(),ev:[],tr:[],
    _P:P,_heat:heat,_n0:heat.scores.length,_nMan:0,_st:P.state,_tA:-9,_tU:t,_vS:0,_vT:0,_vM:0,_fN:0,_fT:0,_ent:{},_tb:null,_fre:0,_marN:0,_frente:false,_sec:null,_ar:0};
}
function tuboVia(){
  const u=man.slice(CX.O._nMan).find(m=>m[0]==='Tubo'||m[0]==='Tubo sem saída');
  if(u&&u[0]==='Tubo')return{ok:true,via:'boca',pts:r2(u[1])};
  if(u)return{ok:false,via:'saiu da linha',pts:r2(u[1])};
  const ly=lipY(P.x),h=(P.y-ly)/Math.max(1,TROUGH-ly),d=P.x-curlX,tz=WV.tubeZ*(0.85+0.03*((seg(()=>BDW())||{}).t||5));
  if(d>=tz*0.9)return{ok:true,via:'boca',curto:1};
  if(h<0.3)return{ok:false,via:'por cima'};
  if(P.y>=TROUGH-FACE*0.02)return{ok:false,via:'por baixo'};
  if(d<-20)return{ok:false,via:'ficou pra trás'};
  return{ok:false,via:'saiu da linha'};
}
// m = valor do medidor da remada na hora em que ficou em pé; q = qualidade do tempo (1 = no meio da faixa certa); d = distância da quebra em alturas de onda
function dadosDrop(q){
  const m=r2(P.rem||0),c=(REM_OK[0]+REM_OK[1])/2;
  return{m,q:q===undefined?r2(lim(1-Math.abs(m-c)/0.4,0,1)):r2(q),como:m<REM_CD?'cedo demais':m<REM_OK[0]?'cedo':m<=REM_OK[1]?'na hora':'tarde',d:r2((P.x-curlX)/FACE)};
}
// olha o estado depois da física e descobre o que aconteceu neste quadro
function olha(){
  const O=CX.O,st=P.state,hk=CX.hk;
  const dT=lim(t-O._tU,0,0.12*TS);O._tU=t;
  // drop: ficou em pé
  if(O._st==='remada'&&st!=='remada'&&P.pe&&!O._drop){
    O._drop=1;
    if(!hk.drop)evento('drop',dadosDrop());
  }
  // aéreo
  if(st==='air'&&O._st!=='air'){O._ar=1;if(!hk.aereoSai)evento('aereoSai',{kmh:Math.round(kmh()),gesto:P.arF===undefined?-1:r2(P.arF)})}
  if(O._st==='air'&&st!=='air'&&!hk.aereoPousa)evento('aereoPousa',{ok:st==='ride',ar:r2(P.arT||P.airT||0),giro:Math.round(Math.abs(P.gir||0)*180/Math.PI)});
  // tubo: um "tubo" vai de arm.tube sair do zero até voltar pro zero (ou até a queda). Menos de TUBO_MIN segundos não conta
  if(!hk.tuboEntra){
    const dentro=st==='ride'&&arm.tube>0;
    if(dentro){
      if(!O._tb)O._tb={t0:r2(t/TS),T:0,dito:0,h0:1,h1:0};
      const b=O._tb,ly=lipY(P.x),h=(P.y-ly)/Math.max(1,TROUGH-ly);
      b.T=arm.tube/TS;b.h0=Math.min(b.h0,h);b.h1=Math.max(b.h1,h);
      if(!b.dito&&b.T>=TUBO_MIN){b.dito=1;O.ev.push({ev:'tuboEntra',t:b.t0,kmh:Math.round(kmh())})}
    }else if(O._tb){
      const b=O._tb;O._tb=null;
      if(b.dito){
        if(st==='wipe')evento('tuboSai',{ok:false,T:r2(b.T),via:'queda',motivo:motivoCurto(P.why),alto:r2(b.h0),baixo:r2(b.h1)});
        else evento('tuboSai',Object.assign({T:r2(b.T),alto:r2(b.h0),baixo:r2(b.h1),kmh:Math.round(kmh())},tuboVia()));
      }
    }
  }
  // manobras novas na lista do jogo
  while(O._nMan<man.length){const m=man[O._nMan++];if(!hk.manobra)evento('manobra',{nome:m[0],pts:r2(m[1])})}
  // queda
  if(st==='wipe'&&O._st!=='wipe'&&!hk.queda)evento('queda',{motivo:motivoCurto(P.why),texto:P.why,tipo:P.wTipo||'',kmh:Math.round(kmh()),d:r2((P.x-curlX)/FACE)});
  // seção que começa a armar deste lado
  if(typeof SEC!=='undefined'&&SEC&&SEC!==O._sec&&SEC.kind!=='oca'){O._sec=SEC;if(!hk.secaoArma)evento('secaoArma',{dx:r2((SEC.x0-P.x)/FACE),tipo:SEC.kind})}
  // mar aberto (saiu pela frente da onda) e freio
  if(st==='ride'){
    if(P.frente&&!O._frente){O._marN++;evento('marAberto',{})}
    else if(!P.frente&&O._frente)evento('marVolta',{});
    O._frente=!!P.frente;
    if((P.freio||0)>0.3)O._fre+=dT;
  }
  // quem está mandando
  const pk=typeof ptr!=='undefined'&&ptr.on,tk=keys.arrowup||keys.arrowdown||keys.arrowleft||keys.arrowright||keys.w||keys.a||keys.s||keys.d,ck=typeof GP!=='undefined'&&GP.on&&(GP.lx||GP.ly||GP.rt>0.1||GP.lt>0.1);
  if(pk)O._ent[document.body.classList.contains('toque')?'toque':'mouse']=1;
  if(tk)O._ent.teclado=1;
  if(ck)O._ent.controle=1;
  // números da onda
  if(st==='ride'||st==='air'){const v=kmh();O._vS+=v*dT;O._vT+=dT;if(v>O._vM)O._vM=v}
  // trilha
  if(t-O._tA>=PASSO*TS){
    O._tA=t;
    const ly=lipY(P.x),h=(P.y-ly)/Math.max(1,TROUGH-ly);
    const b=(pk?1:0)|(tk?2:0)|(ck?4:0)|(P.inTube?8:0)|(P.fk?16:0)|(P.frente?32:0)|(typeof SEC!=='undefined'&&SEC&&SEC.x1>P.x?64:0);
    O.tr.push([r2(t/TS),Math.round(P.x),Math.round(P.y),r2(h),Math.round(kmh()),st==='remada'?0:st==='air'?2:st==='wipe'?3:P.fim?4:1,Math.round((P.g||0)*100),Math.round((P.freio||0)*100),r2((P.x-curlX)/FACE),Math.round(P.th*180/Math.PI),b]);
  }
  O._st=st;
}
function fecha(){
  const O=CX.O;if(!O)return;
  const p=O._P,s=CX.ses;
  if(O._tb&&O._tb.dito)O.ev.push({ev:'tuboSai',t:O.tr.length?O.tr[O.tr.length-1][0]:0,ok:false,T:r2(O._tb.T),via:p.state==='wipe'?'queda':'fim da vez'});
  if(O._st==='air'&&!CX.hk.aereoPousa)O.ev.push({ev:'aereoPousa',t:O.tr.length?O.tr[O.tr.length-1][0]:0,ok:false,ar:r2(p.airT||0),via:'fim da vez'});
  CX.O=null;
  if(!p.pe){
    s.sem.push({n:O.n,hora:O.hora,pico:O.pico,pes:O.pes,motivo:p.perdeWhy||p.why||'desistiu ou saiu',m:r2(p.rem||0)});
    if(s.sem.length>80)s.sem.shift();
  }else{
    let nota=null;
    if(O._nota!==undefined)nota=O._nota;
    else if(heat===O._heat&&heat.scores.length>O._n0)nota=heat.scores[heat.scores.length-1];
    const q=O.ev.find(e=>e.ev==='queda');
    const reg={};for(const k in O)if(k[0]!=='_')reg[k]=O[k];
    reg.nota=nota;reg.fim=p.state==='wipe'||q?'queda':(p.fimWhy||'interrompida');reg.queda=q?q.motivo:null;
    reg.dur=r1(O._vT/TS);reg.vmed=O._vT>0?Math.round(O._vS/O._vT):0;reg.vmax=Math.round(O._vM);
    reg.fps=O._fT>0.5?Math.round(O._fN/O._fT):0;reg.ent=Object.keys(O._ent).join('+')||'nada';reg.freio=r1(O._fre/TS);reg.marAberto=O._marN;
    s.ondas.push(reg);
    avisa('caixaOnda',{onda:reg});
  }
  guarda();
}
// roda uma vez por quadro, depois da física. Abre e fecha a gravação pela troca do "P" (cada vez do jogador nasce com um P novo) e pelo modo do jogo
function quadro(){
  if(typeof mode==='undefined'||typeof P==='undefined'||!P)return;
  const jogando=mode==='play';
  if(CX.O&&(!jogando||P!==CX.O._P))fecha();
  if(jogando&&!CX.O&&P!==CX.antP&&P.state==='remada'){CX.antP=P;abre()}
  if(CX.O&&jogando)olha();
}
// ----- os avisos do jogo (ganchos). Cada aviso que chegar desliga a descoberta por estado daquele evento
function liga(nome,f){if(typeof HK==='undefined')return;HK.on(nome,d=>{CX.hk[nome]=1;try{f(d||{})}catch(e){erro('aviso '+nome,e)}})}
liga('quadro',()=>{CX.tQ=performance.now();quadro()});
liga('drop',d=>evento('drop',dadosDrop(d.q)));
liga('manobra',d=>evento('manobra',{nome:d.nome,pts:r2(d.pts||0)}));
liga('secaoArma',d=>evento('secaoArma',{dx:d.x===undefined?null:r2((d.x-P.x)/FACE),lado:d.lado}));
liga('aereoSai',()=>evento('aereoSai',{kmh:Math.round(kmh()),gesto:P.arF===undefined?-1:r2(P.arF)}));
liga('aereoPousa',d=>evento('aereoPousa',{ok:!!d.ok,ar:r2(d.t||0)}));
liga('tuboEntra',()=>evento('tuboEntra',{kmh:Math.round(kmh())}));
liga('tuboSai',d=>evento('tuboSai',{ok:!!d.ok,T:r2(d.t||0),via:d.ok?'boca':P.state==='wipe'?'queda':'saiu da linha'}));
liga('queda',d=>evento('queda',{motivo:motivoCurto(d.motivo||P.why),texto:d.motivo||P.why,tipo:P.wTipo||''}));
liga('fimDaVez',d=>{if(CX.O&&d.nota!==undefined)CX.O._nota=d.nota});

// ----- resumo curto, pra colar numa mensagem
// conta(lista): "nome 3, outro 1". conta(lista, 1): "nome (3), outro (1)". conta(lista, 2): só os nomes
function conta(l,jeito){const o={};for(const k of l)o[k]=(o[k]||0)+1;return Object.keys(o).sort((a,b)=>o[b]-o[a]).map(k=>jeito===2?k:jeito?k+' ('+o[k]+')':k+' '+o[k]).join(', ')}
function numeros(s){
  s=s||CX.ses;
  const on=s.ondas,ev=n=>on.reduce((l,o)=>l.concat(o.ev.filter(e=>e.ev===n)),[]);
  const tb=ev('tuboSai'),ae=ev('aereoPousa'),sai=ev('aereoSai'),notas=on.map(o=>o.nota).filter(v=>v!==null&&v!==undefined);
  const durT=on.reduce((a,o)=>a+o.dur,0),med=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
  const fp=on.filter(o=>o.fps>0);
  return{ondas:on.length,semOnda:s.sem.length,quedas:on.filter(o=>o.queda).length,motivos:conta(on.filter(o=>o.queda).map(o=>o.queda)),
    drops:conta(ev('drop').map(e=>e.como||'drop')),
    tubos:tb.length,tubosSaida:tb.filter(e=>e.ok).length,tuboMedio:r2(med(tb.map(e=>e.T))),tuboMaior:r2(Math.max(0,...tb.map(e=>e.T))),tuboFim:conta(tb.filter(e=>!e.ok).map(e=>e.via==='queda'?e.motivo||'queda':e.via)),
    aereos:Math.max(sai.length,ae.length),aereosPousados:ae.filter(e=>e.ok).length,aereoMedio:r2(med(ae.map(e=>e.ar).filter(v=>v>0))),
    vmed:durT>0?Math.round(on.reduce((a,o)=>a+o.vmed*o.dur,0)/durT):0,vmax:Math.max(0,...on.map(o=>o.vmax)),durMedia:r1(med(on.map(o=>o.dur))),
    notaMedia:r2(med(notas)),notaMelhor:notas.length?Math.max(...notas):0,manobras:conta(ev('manobra').map(e=>e.nome)),
    marAberto:on.reduce((a,o)=>a+(o.marAberto||0),0),freioOndas:on.filter(o=>o.freio>0.2).length,fps:fp.length?Math.round(med(fp.map(o=>o.fps))):0,
    picos:conta(on.map(o=>o.picoN),1),mares:conta(on.map(o=>o.marN),1),pranchas:conta(on.map(o=>o.pranchaN||o.prancha),2),tamanhos:on.length?Math.min(...on.map(o=>o.pes))+' a '+Math.max(...on.map(o=>o.pes))+' pés':'',
    entrada:conta(on.reduce((l,o)=>l.concat(String(o.ent).split('+')),[]).filter(k=>k!=='nada'),2)};
}
function resumo(s){
  s=s||CX.ses;
  const N=numeros(s),d=new Date(s.ini),z=n=>String(n).padStart(2,'0'),min=Math.max(1,Math.round(((s.fim||Date.now())-d.getTime())/60000)),L=[];
  L.push('HAOLE sessão '+z(d.getDate())+'/'+z(d.getMonth()+1)+' '+z(d.getHours())+'h'+z(d.getMinutes())+' · '+min+' min');
  L.push('Aparelho: '+s.ap.so+' '+s.ap.w+'x'+s.ap.h+(s.ap.toque?' toque':'')+(N.entrada?' · jogou com '+N.entrada:'')+(N.fps?' · '+N.fps+' quadros/s':''));
  if(!N.ondas){L.push('Nenhuma onda surfada ainda'+(N.semOnda?' ('+N.semOnda+' vez(es) sem ficar em pé)':'')+'.')}
  else{
    L.push('Onde: '+N.picos+' · mar '+N.mares+' · '+N.tamanhos+' · '+N.pranchas);
    L.push('Ondas: '+N.ondas+(N.semOnda?' (+'+N.semOnda+' sem ficar em pé)':'')+' · '+pt(N.durMedia)+' s em pé por onda · nota média '+pt(N.notaMedia,2)+', melhor '+pt(N.notaMelhor,2));
    L.push('Drop: '+(N.drops||'nenhum'));
    L.push('Quedas: '+N.quedas+' de '+N.ondas+(N.motivos?' ('+N.motivos+')':''));
    L.push('Tubos: '+N.tubos+(N.tubos?' · saiu pela boca em '+N.tubosSaida+' · média '+pt(N.tuboMedio)+' s, maior '+pt(N.tuboMaior)+' s'+(N.tuboFim?' · perdeu por: '+N.tuboFim:''):''));
    L.push('Aéreos: '+N.aereos+' tentados, '+N.aereosPousados+' pousados'+(N.aereoMedio?' · '+pt(N.aereoMedio)+' s no ar':''));
    L.push('Velocidade: média '+N.vmed+' km/h, máxima '+N.vmax+' · mar aberto '+N.marAberto+'x · freio em '+N.freioOndas+' onda(s)');
    if(N.manobras)L.push('Manobras: '+N.manobras);
  }
  const mx=mexidos(),ids=Object.keys(mx);
  L.push('Ajustes: '+(ids.length?ids.map(i=>{const a=ajDe(i);return a.n.toLowerCase()+' '+fmt(a,mx[i])+' (padrão '+fmt(a,a.pad)+')'}).join(' · '):'tudo no padrão')+(s.mud.length?' · mexeu '+s.mud.length+'x na sessão':''));
  const va=VA.filter(q=>q.pronta);
  if(va.length)L.push('Variantes: '+va.map(q=>q.nome.toLowerCase()+' '+q.rot[variante(q.id)]).join(' · '));
  if(CX.O&&s===CX.ses)L.push('(a onda em andamento entra no próximo envio)');
  L.push('#cx'+VER+' o'+N.ondas+' s'+N.semOnda+' q'+N.quedas+' tb'+N.tubos+'/'+N.tubosSaida+'/'+N.tuboMedio+' ae'+N.aereos+'/'+N.aereosPousados+' v'+N.vmed+'/'+N.vmax+' n'+N.notaMedia+' f'+N.fps+' aj:'+(ids.map(i=>i+'='+mx[i]).join(',')||'-'));
  return L.join('\n');
}
// a trilha completa, com os ajustes e os números do jogo como estão agora
function pacote(){const s=CX.ses;s.fim=Date.now();return Object.assign({},s,{enviado:new Date().toISOString(),ajustes:mexidos(),variantes:variantes(),numerosDoJogo:reais(),resumo:resumo(s),url:location.origin+location.pathname})}
const noPC=()=>/^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname);
// copia pelos dois caminhos, dentro do mesmo toque: o antigo (seleciona e copia) responde na hora; o novo (navigator.clipboard) pode demorar ou ser negado
function copia(txt){
  const velha=copiaVelha(txt);
  if(velha)estado('copia',true);
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      const p=navigator.clipboard.writeText(txt);
      if(velha){p.catch(()=>{});return}
      let fim=false;
      p.then(()=>{fim=true;estado('copia',true)},()=>{fim=true;estado('copia',false)});
      setTimeout(()=>{if(!fim)estado('copia',false)},2000);
      return;
    }
  }catch(e){}
  if(!velha)estado('copia',false);
}
function copiaVelha(txt){
  const foco=document.activeElement;
  try{const a=document.createElement('textarea');a.value=txt;a.setAttribute('readonly','');a.style.cssText='position:fixed;left:-999px;top:0;opacity:0;user-select:text;-webkit-user-select:text';document.body.appendChild(a);a.select();a.setSelectionRange(0,txt.length);const ok=document.execCommand('copy');a.remove();seg(()=>foco&&foco.focus({preventScroll:true}));return!!ok}catch(e){return false}
}
// manda a trilha completa pro servidor do computador (rota POST /sessao). Fora do computador nem tenta. Qualquer falha vira só um recado
function mandaPC(p){
  if(!noPC()){estado('pc',null);return Promise.resolve(null)}
  estado('pc','indo');
  let ctl=null,tm=0;try{ctl=new AbortController();tm=setTimeout(()=>ctl.abort(),5000)}catch(e){}
  return fetch('/sessao?nome='+encodeURIComponent(p.id),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p),signal:ctl?ctl.signal:undefined})
    .then(r=>{clearTimeout(tm);estado('pc',r.ok);return r.ok},()=>{clearTimeout(tm);estado('pc',false);return false});
}
function baixa(){
  try{const p=pacote(),b=new Blob([JSON.stringify(p)],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='haole-'+p.id+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);estado('baixa',true)}catch(e){estado('baixa',false)}
}
function partilha(){
  try{const p=pacote(),f=new File([JSON.stringify(p)],'haole-'+p.id+'.json',{type:'application/json'});
    if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f],title:'Haole: sessão',text:p.resumo}).catch(()=>{});
    else if(navigator.share)navigator.share({title:'Haole: sessão',text:p.resumo}).catch(()=>{})}catch(e){}
}
function envia(){
  if(CX.O&&typeof PAUSA!=='undefined'&&!PAUSA.on)quadro();
  guarda();
  const p=pacote();
  CX.env={copia:'indo',pc:null,baixa:null};
  seg(()=>{const a=document.getElementById('ofTxt');if(a)a.value=p.resumo});
  copia(p.resumo);
  mandaPC(p);
  return p.resumo;
}
window.CAIXA={sessao:()=>CX.ses,onda:()=>CX.O,resumo,numeros,pacote,envia,baixa,quadro,guardadas:leGuardadas,cols:COLS,estado:()=>CX.env,
  limpa(){try{localStorage.removeItem(LS_CX)}catch(e){}CX.O=null;CX.ses=novaSessao()}};
addEventListener('pagehide',()=>seg(guarda));
document.addEventListener('visibilitychange',()=>{if(document.hidden)seg(guarda)});

// =====================================================================================================
// 3. A interface: dois botões na pausa e o cartão "Oficina" (ajustes) / "Sessão" (envio)
// =====================================================================================================
const cria=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const CSS=`
#cOficina{z-index:12;background:rgba(8,24,42,.84);padding-top:10px;padding-bottom:10px}
#cOficina .box{max-width:900px;width:100%;transform:none;padding:12px 14px;display:flex;flex-direction:column;gap:8px;max-height:calc(var(--vh,1vh)*100 - 20px);overflow:hidden}
#cOficina .box::before{content:none}
#cOficina h2{margin:0 0 0 -2px;font-size:28px;white-space:nowrap}
#cOficina h3{margin:0;font:800 12px/1.2 var(--info);letter-spacing:.06em;text-transform:uppercase}
#cOficina button{width:auto;margin:0;min-height:44px;padding:6px 14px;font-size:13px;letter-spacing:.02em;box-shadow:3px 3px 0 var(--nk);touch-action:manipulation}
#cOficina button:focus{transform:none}
#cOficina button:focus::after{content:none}
#cOficina button:disabled{opacity:.38;box-shadow:none;cursor:default;transform:none!important}
.ofTopo{display:flex;align-items:center;gap:10px}
.ofTopo i{flex:1 1 0;font:400 14px/1.1 var(--tag);font-style:normal;color:var(--vm);transform:rotate(-2deg);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:2px 4px}
.ofRol{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;min-height:0;padding:0 8px 6px 2px}
.ofGrade{display:grid;grid-template-columns:minmax(0,1fr);gap:0 26px}
.ofA{display:grid;grid-template-columns:minmax(112px,168px) 44px minmax(56px,1fr) 60px 44px 44px;align-items:center;gap:6px;padding:4px 0;border-top:2px dashed rgba(13,13,15,.3)}
.ofA b{display:block;font:800 13.5px/1.15 var(--info)}
.ofA small{display:block;margin-top:1px;font:600 11.5px/1.15 var(--info);color:#55534e}
.ofV{font:800 14px/1 var(--info);text-align:center;font-variant-numeric:tabular-nums;padding:5px 1px;border:2px solid transparent;border-radius:2px;white-space:nowrap}
.ofA.mex .ofV{background:var(--am);border-color:var(--nk)}
#cOficina .ofA button{padding:0;min-width:44px;font-size:22px;line-height:1}
#cOficina .ofA button.ofR{font-size:19px}
.ofA input[type=range]{-webkit-appearance:none;appearance:none;display:block;width:100%;height:44px;margin:0;padding:0;border:0;background:linear-gradient(var(--vm),var(--vm)) calc(13px + (100% - 26px)*var(--pd,.5)) 50%/3px 24px no-repeat;touch-action:pan-y;cursor:pointer;outline-offset:-3px}
.ofA input[type=range]:focus-visible{outline:3px solid var(--foc)}
.ofA input[type=range]::-webkit-slider-runnable-track{height:8px;background:var(--nk);border-radius:1px}
.ofA input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:26px;height:34px;margin-top:-13px;background:var(--am);border:3px solid var(--nk);border-radius:2px;box-shadow:2px 2px 0 var(--nk)}
.ofA input[type=range]::-moz-range-track{height:8px;background:var(--nk);border-radius:1px}
.ofA input[type=range]::-moz-range-thumb{width:20px;height:28px;background:var(--am);border:3px solid var(--nk);border-radius:2px;box-shadow:2px 2px 0 var(--nk)}
.ofVar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:9px 0 2px;border-top:2px dashed rgba(13,13,15,.3)}
#cOficina .ofVar button{font-size:12.5px;text-transform:none;letter-spacing:.01em}
#cOficina .ofVar button.lig{background:var(--am)}
.ofNota{margin:6px 0 0;font:600 11.5px/1.3 var(--info);color:#55534e}
#ofEst{margin:0;font:800 13px/1.35 var(--info)}
#ofEst span{display:block}
#ofEst .bom::before{content:'✔ ';color:#1d7a2c}
#ofEst .mau::before{content:'✖ ';color:var(--vm)}
#ofEst .ind::before{content:'… '}
#ofTxt{display:block;width:100%;flex:1 1 auto;min-height:84px;height:232px;resize:none;margin:0;padding:6px 10px;font:400 12px/1.32 var(--zine);color:var(--nk);background:var(--pp);border:3px solid var(--nk);border-radius:2px;user-select:text;-webkit-user-select:text;touch-action:pan-y;overscroll-behavior:contain}
.ofBts{display:flex;flex-wrap:wrap;gap:10px}
.ofBts button{flex:1 1 auto}
#ofLin button{font-size:13px;letter-spacing:.02em;margin-top:8px}
@media (max-height:520px){#cOficina h2{font-size:24px}#ofLin button{min-height:44px;padding-top:6px;padding-bottom:6px}}
@media (max-height:420px){#cPausa .box.pz{padding-top:9px;padding-bottom:12px}#cPausa .pz h2{font-size:28px;margin-bottom:2px}#cPausa .pz h3{margin-top:9px}#cPausa .pz button{margin-top:8px;min-height:44px;padding-top:6px;padding-bottom:6px}}
`;
let card=null,telaAj=null,telaEnv=null,bVolta=null,bVoltaE=null,caixaVar=null;
const LIN={};
function pintaAj(a){
  const l=LIN[a.id];if(!l)return;
  const v=valor(a.id),fora=Math.abs(v-a.pad)>1e-9;
  if(document.activeElement!==l.r||+l.r.value!==v)l.r.value=v;
  l.v.textContent=fmt(a,v);l.lin.classList.toggle('mex',fora);l.z.disabled=!fora;
  l.r.setAttribute('aria-valuetext',fmt(a,v));
}
function montaVariantes(){
  if(!caixaVar)return;
  caixaVar.textContent='';
  caixaVar.appendChild(cria('h3','','Variantes'));
  for(const q of VA){
    const v=variante(q.id),b=cria('button','alt'+(v!==q.pad?' lig':''),q.nome+': '+q.rot[v]+(q.pronta?'':' (a outra ainda não existe)'));
    b.disabled=!q.pronta;b.dataset.var=q.id;
    b.addEventListener('click',()=>{const i=q.ops.indexOf(variante(q.id));mudaVariante(q.id,q.ops[(i+1)%q.ops.length]);const n=caixaVar.querySelector('[data-var="'+q.id+'"]');if(n)n.focus({preventScroll:true})});
    caixaVar.appendChild(b);
  }
}
const ENV_TXT={copia:{indo:['ind','Copiando o resumo...'],true:['bom','Resumo copiado. É só colar na conversa.'],false:['mau','Não deu pra copiar sozinho: toque no texto, selecione tudo e copie.']},
  pc:{indo:['ind','Mandando a trilha completa pro computador...'],true:['bom','Trilha completa guardada no computador.'],false:['mau','O servidor do computador ainda não guarda a trilha: use "Baixar trilha".']},
  baixa:{true:['bom','Arquivo da trilha baixado.'],false:['mau','Não deu pra baixar o arquivo neste aparelho.']}};
function estado(k,v){
  if(!CX.env)CX.env={};
  CX.env[k]=v;
  const e=document.getElementById('ofEst');if(!e)return;
  e.textContent='';
  for(const q of['copia','pc','baixa']){const x=CX.env[q];if(x===null||x===undefined)continue;const m=ENV_TXT[q][String(x)];if(m)e.appendChild(cria('span',m[0],m[1]))}
  if(!noPC()&&CX.env.copia!==undefined)e.appendChild(cria('span','','A trilha completa (pra equipe medir onda por onda) vai no arquivo: "Baixar trilha" ou "Compartilhar".'));
}
function monta(){
  if(card||!document.body)return;
  const st=cria('style');st.id='ofCss';st.textContent=CSS;document.head.appendChild(st);
  card=cria('div','card');card.id='cOficina';
  const box=cria('div','box');card.appendChild(box);
  // ----- tela dos ajustes
  telaAj=cria('div');telaAj.style.cssText='display:flex;flex-direction:column;gap:8px;min-height:0';
  const topo=cria('div','ofTopo');
  topo.appendChild(cria('h2','','Oficina'));
  topo.appendChild(cria('i','','vale na hora. vai junto na sessão'));
  const bPad=cria('button','alt','Tudo no padrão');bPad.id='bOfPad';bPad.addEventListener('click',tudoPadrao);
  bVolta=cria('button','main','Voltar');bVolta.id='bOfVolta';bVolta.addEventListener('click',()=>fechaPainel(true));
  topo.appendChild(bVolta);topo.appendChild(bPad);
  telaAj.appendChild(topo);
  const rol=cria('div','ofRol'),grade=cria('div','ofGrade');rol.id='ofRol';
  for(const a of AJ){
    if(!a.vale)continue;
    const lin=cria('div','ofA'),nm=cria('div');
    nm.appendChild(cria('b','',a.n));nm.appendChild(cria('small','',a.d));
    const me=cria('button','alt','−'),r=cria('input'),v=cria('span','ofV'),ma=cria('button','alt','+'),z=cria('button','alt ofR','↺');
    r.type='range';r.min=a.min;r.max=a.max;r.step=a.passo;r.setAttribute('aria-label',a.n);r.style.setProperty('--pd',String((a.pad-a.min)/(a.max-a.min)));
    me.setAttribute('aria-label',a.n+': menos');ma.setAttribute('aria-label',a.n+': mais');z.setAttribute('aria-label',a.n+': voltar ao padrão');z.title='Voltar ao padrão ('+fmt(a,a.pad)+')';
    // com o dedo, a barra só anda se for pega pelo botão amarelo: tocar no trilho pra rolar a lista não muda nada. E se o toque virar rolagem (pointercancel), volta o valor de antes
    const L={lin,r,v,z,v0:undefined,ign:false};
    r.addEventListener('pointerdown',e=>{const b=r.getBoundingClientRect(),k=(valor(a.id)-a.min)/(a.max-a.min),xt=b.left+13+(b.width-26)*k;L.v0=valor(a.id);L.ign=e.pointerType==='touch'&&Math.abs(e.clientX-xt)>30});
    r.addEventListener('pointercancel',()=>{if(L.v0!==undefined&&valor(a.id)!==L.v0)muda(a.id,L.v0,true);L.ign=false});
    r.addEventListener('pointerup',()=>{setTimeout(()=>{L.ign=false},0)});
    r.addEventListener('input',()=>{if(L.ign){r.value=L.v0;return}muda(a.id,+r.value,false)});
    r.addEventListener('change',()=>{if(L.ign){r.value=L.v0;return}muda(a.id,+r.value,true)});
    me.addEventListener('click',()=>muda(a.id,valor(a.id)-a.passo,true));
    ma.addEventListener('click',()=>muda(a.id,valor(a.id)+a.passo,true));
    z.addEventListener('click',()=>{muda(a.id,a.pad,true);me.focus({preventScroll:true})});
    lin.append(nm,me,r,v,ma,z);grade.appendChild(lin);
    LIN[a.id]=L;
  }
  rol.appendChild(grade);
  caixaVar=cria('div','ofVar');rol.appendChild(caixaVar);
  rol.appendChild(cria('p','ofNota','O risco vermelho em cada barra é o padrão. "Ritmo da quebra" vale a partir da próxima onda que chegar. Os volumes valem pro som do jogo (100% é a mixagem original).'));
  telaAj.appendChild(rol);box.appendChild(telaAj);
  // ----- tela do envio
  telaEnv=cria('div');telaEnv.style.cssText='display:none;flex-direction:column;gap:8px;min-height:0';
  const topo2=cria('div','ofTopo');
  topo2.appendChild(cria('h2','','Sessão'));
  topo2.appendChild(cria('i','','cole isto na conversa'));
  bVoltaE=cria('button','main','Voltar');bVoltaE.id='bOfVoltaE';bVoltaE.addEventListener('click',()=>fechaPainel(true));
  topo2.appendChild(bVoltaE);
  telaEnv.appendChild(topo2);
  const est=cria('p');est.id='ofEst';telaEnv.appendChild(est);
  const ta=cria('textarea');ta.id='ofTxt';ta.readOnly=true;ta.setAttribute('aria-label','Resumo da sessão');ta.addEventListener('focus',()=>seg(()=>ta.select()));telaEnv.appendChild(ta);
  const bts=cria('div','ofBts');
  const bC=cria('button','alt','Copiar de novo');bC.id='bOfCopia';bC.addEventListener('click',()=>{CX.env.copia='indo';copia(ta.value)});
  const bB=cria('button','alt','Baixar trilha (.json)');bB.id='bOfBaixa';bB.addEventListener('click',baixa);
  bts.append(bC,bB);
  if(navigator.share){const bS=cria('button','alt','Compartilhar');bS.id='bOfShare';bS.addEventListener('click',partilha);bts.appendChild(bS)}
  telaEnv.appendChild(bts);box.appendChild(telaEnv);
  // teclado dentro do cartão: o teclado da pausa (menu.js) não pode engolir as setas da barra nem as teclas do texto
  window.addEventListener('keydown',e=>{
    if(!card.classList.contains('on'))return;
    const a=e.target,k=e.key;
    if(a&&a.id==='ofTxt'&&k!=='Escape'){e.stopPropagation();return}
    if(a&&a.tagName==='INPUT'&&a.type==='range'&&card.contains(a)&&/^(Arrow|Home|End|Page)/.test(k))e.stopPropagation();
  },true);
  const primeiro=document.querySelector('.card');
  if(primeiro&&primeiro.parentNode)primeiro.parentNode.insertBefore(card,primeiro);else document.body.appendChild(card);
  montaVariantes();
  for(const a of AJ)if(a.vale)pintaAj(a);
  // ----- os dois botões na pausa
  const pz=document.getElementById('pzMenu');
  if(pz&&!document.getElementById('ofLin')){
    const lin=cria('div','pzLin');lin.id='ofLin';
    const b1=cria('button','alt','Oficina');b1.id='bPzOf';b1.addEventListener('click',()=>abrePainel('aj'));
    const b2=cria('button','alt','Enviar sessão');b2.id='bPzEnv';b2.addEventListener('click',()=>{abrePainel('env');envia()});
    lin.append(b1,b2);pz.appendChild(lin);
  }
}
// abre por cima da pausa. PAUSA.tela = 'oficina' faz o Esc e o B do controle (menu.js) voltarem pro cartão da pausa em vez de fechar a pausa
function abrePainel(q){
  monta();if(!card)return;
  for(const a of AJ)if(a.vale)pintaAj(a);
  telaAj.style.display=q==='env'?'none':'flex';telaEnv.style.display=q==='env'?'flex':'none';
  if(q==='env')estado('copia',CX.env?CX.env.copia:undefined);
  card.classList.add('on');
  if(typeof PAUSA!=='undefined'&&PAUSA.on)PAUSA.tela='oficina';
  const b=q==='env'?bVoltaE:bVolta;seg(()=>b.focus({preventScroll:true}));
  const r=document.getElementById('ofRol');if(r)r.scrollTop=0;
}
function fechaPainel(volta){
  if(!card||!card.classList.contains('on'))return;
  card.classList.remove('on');
  if(volta&&typeof PAUSA!=='undefined'&&PAUSA.on&&typeof pausaTela==='function'){seg(()=>{if(typeof pausaRot==='function')pausaRot();rotulosSens();pausaTela('menu')})}
}
function rotulosSens(){if(typeof SENS!=='undefined'&&typeof CTRL!=='undefined'&&SENS.indexOf(CTRL.sens)<0){const tx='Sensibilidade: '+pt(CTRL.sens,2)+'x';for(const i of['bSens','bSensM','bPzSens']){const e=document.getElementById(i);if(e)e.textContent=tx}}}
// vigia: roda todo quadro de tela. Mede os quadros por segundo, fecha o cartão se a pausa fechou por outro caminho e,
// enquanto o aviso 'quadro' não chega pelo HK, é ele que chama a gravação
function vigia(agora){
  try{
    const dR=(agora-CX.tV)/1000;CX.tV=agora;
    const pausado=typeof PAUSA!=='undefined'&&PAUSA.on;
    if(CX.O&&!pausado&&dR>0&&dR<0.25&&!document.hidden){CX.O._fN++;CX.O._fT+=dR}
    if(agora-CX.tQ>300){if(!pausado)quadro()}
    else if(CX.O&&(typeof mode==='undefined'||mode!=='play'||P!==CX.O._P))fecha();
    if(card&&card.classList.contains('on')&&typeof PAUSA!=='undefined'&&(!PAUSA.on||PAUSA.tela!=='oficina'))fechaPainel(false);
  }catch(e){erro('vigia',e)}
  requestAnimationFrame(vigia);
}
try{monta()}catch(e){erro('monta',e)}
// o jogo liga a sensibilidade e a câmera nos próprios botões: quando ele mexe, o painel acompanha
for(const i of['bSens','bSensM','bPzSens','bCam','bPzCam','bInv','bPzInv']){const e=document.getElementById(i);if(e)e.addEventListener('click',()=>{rotulosSens();for(const k of['sens','cam']){const a=ajDe(k);if(a&&a.vale)pintaAj(a)}})}
rotulosSens();
if(typeof requestAnimationFrame==='function')requestAnimationFrame(vigia);
})();
