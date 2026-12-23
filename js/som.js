// Haole Simulator 3D · som (agente Búzio, rodada da fundação).
// TODO o som do jogo é feito por código, na hora, com a Web Audio API: ruído filtrado, osciladores e envelopes. Não tem arquivo de áudio nenhum.
// Este arquivo NÃO mexe em física nem em desenho. Ele só LÊ o estado do jogo a cada quadro (P, curlX, FACE, MIR, SEC, mode, PAUSA, heat)
// e se inscreve nos avisos de ganchos.js (HK.on). Enquanto os avisos não são emitidos, os momentos (queda, pouso, saída do tubo...) são
// descobertos comparando o estado deste quadro com o do quadro anterior (função "passo"). Quando o aviso existir, ele toca primeiro e a
// descoberta por estado é ignorada (cada evento tem uma trava de tempo: não toca duas vezes).
//
// Como está organizado:
//   Motor(ctx,cfg,op)  monta o grafo de som num contexto de áudio (o do jogo ou um OfflineAudioContext do medidor em oficina\tmp-som).
//     .passo(E,t,dt)   recebe o estado E (objeto simples, ver "le") no instante t do relógio de áudio: descobre eventos e ajusta os sons contínuos.
//     .evento(n,d,t)   toca um som de momento: 'queda','pouso','drop','cuspe','fecha','papel','carimbo','buzina','placa'.
//   SOM                a parte que liga isso ao jogo: começa no primeiro toque, lê o estado, pausa, volumes.
// Barramentos (volumes): mar (mar de fundo, ronco da quebra, aviso de seção, tubo), efeitos (prancha, trilho, respingo, queda, cuspe), telas (botões, buzina, placa) e o mestre.
// Uso de fora:  SOM.volume('mar',0.5)   SOM.mudo(true)   SOM.toca('buzina',{n:1})   SOM.estado()   tecla M = mudo.
const SOM=(function(){
'use strict';
const clampS=(v,a,b)=>v<a?a:v>b?b:v,sstepS=v=>{v=clampS(v,0,1);return v*v*(3-2*v)};
// ----- ajustes (níveis lineares de cada som antes dos volumes; o medidor em oficina\tmp-som usa estes mesmos números)
const AJ={
  fundo:0.16,fundoResp:0.3,marola:0.07,         // mar de fundo: ruído grave que respira + duas faixas de marola, uma de cada lado
  nvMenu:0.8,nvPico:0.9,                         // quanto do mar de fundo toca no menu e na espera do pico (surfando = 1)
  prancha:0.2,pranchaHz0:1300,pranchaHz1:5200,  // chiado da prancha: volume no máximo de velocidade, e a faixa (Hz) parado e no máximo
  pranchaGrave:1.2,remada:0.07,                  // corpo grave da água correndo embaixo da prancha; braçadas na remada
  trilho:0.6, trilhoIni:0.42,wMax:2.4,           // rasgo do trilho: volume, a partir de que fração do giro máximo ele aparece, giro máximo (rad por s de jogo)
  ronco:0.75,roncoHz:520,roncoDist:1.3,roncoPiso:0.05,roncoPan:0.85,   // ronco da quebra: volume colado nela (onda de 6 pés), corte, distância (em alturas de onda) em que cai à metade, piso de longe, quanto vai pro lado
  secao:1.5,secHz0:650,secHz1:3200,secParede:0.45,secAbre:0.35,secAlc0:5,secAlc1:9,secPan:0.9,   // aviso de seção: volume no fim, de quantos Hz a quantos o chiado sobe, parede que só levanta (não fecha), alcance em alturas de onda, lado
  tuboCorte:1000,oco:0.28,ocoHz:160,eco:0.6,      // tubo: corte dos agudos do som de fora, ronco oco (volume e nota), quanto vai pro eco
  cuspeMin:1.2,                                  // o tubo cospe quando o JOGO diz que cuspiu (P.cu > 0: tubo de 1,3 s ou mais, e fundo) ou, sem isso, depois de tanto tempo (s) lá dentro
  subCorte:230,subSeg:0.45,subT:2.2,subRonco:0.22// queda: corte embaixo d'água, quanto tempo fica no fundo, em quanto tempo volta tudo, ronco de submerso
};
function rng(s){let a=(s>>>0)||1;return function(){a=(a+0x6D2B79F5)>>>0;let x=Math.imul(a^(a>>>15),1|a);x=(x+Math.imul(x^(x>>>7),61|x))^x;return((x^(x>>>14))>>>0)/4294967296}}

function Motor(ctx,cfg,op){
  op=op||{};const sr=ctx.sampleRate,rnd=rng(op.semente||7),aberto=Math.min(19000,sr*0.45);
  const G=v=>{const g=ctx.createGain();g.gain.value=v;return g};
  const F=(tipo,f,q)=>{const b=ctx.createBiquadFilter();b.type=tipo;b.frequency.value=f;b.Q.value=q===undefined?0.7:q;return b};
  // pa: manda um parâmetro pra um valor, com suavização (tau em segundos). Só agenda se o valor mudou (não enche a fila do navegador).
  const pa=(p,v,t,tau)=>{const u=p._v;if(u!==undefined&&Math.abs(v-u)<=0.004*Math.max(Math.abs(u),Math.abs(v),0.002))return;p._v=v;p.setTargetAtTime(v,t,tau)};
  // ----- ruídos (feitos uma vez): branco (chiado) e grave (ronco: ruído integrado, com a emenda do laço amaciada)
  const bBr=(()=>{const n=Math.floor(5*sr),b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=rnd()*2-1;return b})();
  const bGr=(()=>{const n=Math.floor(7*sr),xf=Math.floor(0.08*sr),tmp=new Float32Array(n+xf),k=1-2*Math.PI*38/sr;let y=0,pk=0;
    for(let i=0;i<n+xf;i++){y=y*k+(rnd()*2-1)*0.05;tmp[i]=y}
    for(let i=0;i<xf;i++){const a=i/xf;tmp[i]=tmp[i]*Math.sqrt(a)+tmp[n+i]*Math.sqrt(1-a)}
    for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(tmp[i]));
    const b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=tmp[i]/pk*0.95;return b})();
  const fonte=(buf,off,rate)=>{const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;if(rate)s.playbackRate.value=rate;s.start(0,off||0);return s};
  const lfo=(hz,fase)=>{const o=ctx.createOscillator();o.frequency.value=hz;o.start(0);return o};
  // lado: p de -1 (esquerda) a 1 (direita). Feito com dois ganhos e um misturador (funciona em qualquer navegador).
  const Lado=p0=>{const e=G(1),l=G(0),r=G(0),m=ctx.createChannelMerger(2);e.connect(l);e.connect(r);l.connect(m,0,0);r.connect(m,0,1);
    const a0=(clampS(p0,-1,1)+1)*Math.PI/4;l.gain.value=Math.cos(a0);r.gain.value=Math.sin(a0);
    return{in:e,out:m,poe(p,t,tau){const a=(clampS(p,-1,1)+1)*Math.PI/4;pa(l.gain,Math.cos(a),t,tau);pa(r.gain,Math.sin(a),t,tau)}}};
  // ----- saída: mestre -> compressor (segura os picos) -> teto (curva que nunca passa de 0,86) -> alto-falante
  const teto=ctx.createWaveShaper();{const n=2049,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);c[i]=a<=0.6?x:Math.sign(x)*(0.6+0.3*Math.tanh((a-0.6)/0.3))}teto.curve=c}
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-12;comp.knee.value=8;comp.ratio.value=10;comp.attack.value=0.004;comp.release.value=0.22;
  const mestre=G(0);mestre.connect(comp);comp.connect(teto);teto.connect(ctx.destination);
  const bMar=G(0),bEfe=G(0),bTel=G(0);bMar.connect(mestre);bEfe.connect(mestre);bTel.connect(mestre);
  // abafadores: o som "de fora" (mar e prancha) passa por um corte de agudos que fecha no tubo e embaixo d'água
  const fMar=F('lowpass',aberto,0.5),fEfe=F('lowpass',aberto,0.5);fMar.connect(bMar);fEfe.connect(bEfe);
  // camadas: cada som contínuo sai por um ganho com nome (o medidor usa op.so pra ouvir um de cada vez)
  const cam={};const camada=(nome,dest)=>{const g=G(op.so&&op.so!==nome?0:1);g.connect(dest);cam[nome]=g;return g};
  // ----- eco do tubo: duas linhas de atraso curtas, uma de cada lado, realimentadas
  const eco=G(0);fMar.connect(eco);fEfe.connect(eco);{const sai=camada('eco',bMar);
    for(const q of[[0.083,-0.6],[0.127,0.6]]){const d=ctx.createDelay(0.5),fb=G(0.42),lp=F('lowpass',1700,0.5),ld=Lado(q[1]);d.delayTime.value=q[0];eco.connect(d);d.connect(lp);lp.connect(fb);fb.connect(d);lp.connect(ld.in);ld.out.connect(sai)}}
  // ----- 1. mar de fundo
  const gMarNv=G(0);gMarNv.connect(camada('mar',fMar));
  const gFundo=G(AJ.fundo);fonte(bGr,0).connect(F('lowpass',520,0.5)).connect(F('highpass',70,0.6)).connect(gFundo).connect(gMarNv);
  {const a=G(AJ.fundo*AJ.fundoResp),b=G(AJ.fundo*AJ.fundoResp*0.55);lfo(0.09).connect(a).connect(gFundo.gain);lfo(0.137).connect(b).connect(gFundo.gain)}
  for(const q of[[0.3,0.9,900,0.071,-0.65],[1.7,1.1,1350,0.053,0.65]]){const g=G(AJ.marola),m=G(AJ.marola*0.6),ld=Lado(q[4]);
    fonte(bBr,q[0],q[1]).connect(F('bandpass',q[2],0.6)).connect(g).connect(ld.in);ld.out.connect(gMarNv);lfo(q[3]).connect(m).connect(g.gain)}
  // ----- 2. prancha na água: chiado (sobe e afina com a velocidade), corpo grave, braçadas da remada
  const sPr=camada('prancha',fEfe),gPr=G(0),fPr=F('bandpass',AJ.pranchaHz0,0.7),gPr2=G(0),fPr2=F('bandpass',420,0.8);
  fonte(bBr,0.9).connect(F('highpass',500,0.7)).connect(F('lowpass',9000,0.5)).connect(fPr).connect(gPr).connect(sPr);fonte(bGr,1.1).connect(fPr2).connect(gPr2).connect(sPr);
  const gRem=G(0),gRemL=G(0);fonte(bBr,3.1,0.8).connect(F('bandpass',1100,1)).connect(gRem).connect(sPr);lfo(1.9).connect(gRemL).connect(gRem.gain);
  // ----- 2b. rasgo do trilho: faixa estreita e áspera (o volume treme com um ruído lento), só em curva forte
  const gTr=G(0),fTr=F('bandpass',2400,3.2),gTrA=G(1);fonte(bBr,2.1,1.13).connect(fTr).connect(gTrA).connect(gTr).connect(camada('trilho',fEfe));
  fonte(bGr,2.0,2.5).connect(F('lowpass',22,0.5)).connect(G(2.2)).connect(gTrA.gain);
  // ----- 3. ronco da quebra: grave + espuma, com turbulência, do lado em que a onda quebra
  const gRo=G(0),fRo=F('lowpass',AJ.roncoHz,0.7),gRo2=G(0.2),gRoA=G(1),ldRo=Lado(0);
  fonte(bGr,0.5).connect(fRo).connect(gRoA);fonte(bBr,1.3,0.93).connect(F('bandpass',1150,0.5)).connect(gRo2).connect(gRoA);gRoA.connect(gRo).connect(ldRo.in);ldRo.out.connect(camada('ronco',fMar));
  fonte(bGr,3.3,1.7).connect(F('lowpass',5,0.5)).connect(G(1.1)).connect(gRoA.gain);
  // ----- 3b. aviso de seção: chiado estreito que sobe de tom e treme cada vez mais rápido, do lado em que a seção está
  const gSe=G(0),fSe=F('bandpass',AJ.secHz0,3),gSeA=G(1),gSe2=G(0),ldSe=Lado(0),oSe=lfo(6);
  fonte(bBr,0.2,1.07).connect(fSe).connect(gSeA).connect(gSe).connect(ldSe.in);fonte(bGr,2.4).connect(F('lowpass',320,0.6)).connect(gSe2).connect(ldSe.in);ldSe.out.connect(camada('secao',fMar));
  oSe.connect(G(0.3)).connect(gSeA.gain);
  // ----- 3c. tubo: ronco oco (duas ressonâncias) que entra DEPOIS do abafador
  const gOco=G(0),fOc1=F('bandpass',AJ.ocoHz,5),fOc2=F('bandpass',AJ.ocoHz*2.1,6),gOcA=G(1);{const s=fonte(bGr,1.9,1.2),h=G(0.5);s.connect(fOc1).connect(gOcA);s.connect(fOc2).connect(h).connect(gOcA);gOcA.connect(gOco).connect(camada('tubo',bMar));lfo(0.7).connect(G(0.22)).connect(gOcA.gain)}
  // ----- 3d. submerso: ronco grave depois da queda (direto no barramento, não passa pelo abafador)
  const gSub=G(0);fonte(bGr,4.4,0.7).connect(F('lowpass',150,0.7)).connect(gSub).connect(camada('sub',bEfe));

  // ----- sons de momento
  const sai=(g,o)=>{const dest=o.dest||bEfe;if(o.pan!==undefined){const l=Lado(o.pan);g.connect(l.in);l.out.connect(dest)}else g.connect(dest)};
  const env=(g,t,o)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(o.g,t+o.a);g.gain.setTargetAtTime(0,t+o.a,o.d/3.5)};
  // ruido: estouro de ruído filtrado. o = {grave,tipo,f0,f1,q,g,a (ataque s),d (queda s),pan,dest}
  function ruido(t,o){const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),fim=o.a+o.d*2;s.buffer=o.grave?bGr:bBr;f.type=o.tipo||'bandpass';f.Q.value=o.q||0.7;
    f.frequency.setValueAtTime(o.f0,t);if(o.f1)f.frequency.exponentialRampToValueAtTime(o.f1,t+o.a+o.d);env(g,t,o);s.connect(f);f.connect(g);sai(g,o);s.start(t,rnd()*(s.buffer.duration-fim-0.2));s.stop(t+fim)}
  // tom: oscilador com a nota escorregando de f0 a f1
  function tom(t,o){const s=ctx.createOscillator(),g=ctx.createGain();s.type=o.tipo||'sine';s.frequency.setValueAtTime(o.f0,t);if(o.f1)s.frequency.exponentialRampToValueAtTime(o.f1,t+o.a+o.d);env(g,t,o);s.connect(g);sai(g,o);s.start(t);s.stop(t+o.a+o.d*2)}
  function buzina(t,dur){const g=ctx.createGain(),lp=F('lowpass',2100,0.8),hp=F('highpass',190,0.7);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.15,t+0.04);g.gain.setValueAtTime(0.15,t+dur);g.gain.setTargetAtTime(0,t+dur,0.05);
    for(const hz of[311.1,312.0,370.0,371.3]){const s=ctx.createOscillator();s.type='sawtooth';s.frequency.setValueAtTime(hz*0.93,t);s.frequency.exponentialRampToValueAtTime(hz,t+0.07);s.connect(lp);s.start(t);s.stop(t+dur+0.4)}
    lp.connect(hp);hp.connect(g);g.connect(bTel)}
  const ult={};let tSub=-1;const U={mir:1,tam:1},reg=[];
  function evento(n,d,t){d=d||{};if(t===undefined)t=ctx.currentTime;t+=0.004;
    const trava=n==='papel'||n==='carimbo'?0.05:n==='placa'?1.2:n==='buzina'?3:0.3;if(ult[n]!==undefined&&t-ult[n]<trava&&t>=ult[n])return;ult[n]=t;reg.push(n+'@'+t.toFixed(2));if(reg.length>60)reg.shift();
    const f=d.f===undefined?1:d.f,tam=U.tam;
    if(n==='queda'){   // pancada na água (seca, direto) e começa o tempo de submerso
      tom(t,{f0:120,f1:36,g:0.85,a:0.004,d:0.3});ruido(t,{tipo:'lowpass',f0:900,f1:300,g:0.55,a:0.002,d:0.14});ruido(t,{tipo:'highpass',f0:2500,g:0.18,a:0.003,d:0.2});
      tSub=t;for(let i=0;i<12;i++){const tb=t+0.18+rnd()*1.5,f0=260+rnd()*480,dd=0.05+rnd()*0.05;tom(tb,{f0,f1:f0*(1.5+rnd()*0.5),g:0.035+rnd()*0.05,a:0.006,d:dd})}}
    else if(n==='pouso'){   // respingo: estalo médio, cauda de spray e um soco grave
      ruido(t,{f0:1500,f1:700,q:0.5,g:0.9*f,a:0.004,d:0.32,dest:fEfe});ruido(t,{f0:3200,q:0.6,g:0.22*f,a:0.01,d:0.6,dest:fEfe});tom(t,{f0:95,f1:45,g:0.45*f,a:0.004,d:0.16})}
    else if(n==='drop'){ruido(t,{f0:500,f1:1900,q:0.9,g:0.55,a:0.16,d:0.3,dest:fEfe})}   // sopro curto subindo: ficou em pé
    else if(n==='cuspe'){   // o tubo cospe: jato de ar e spray, vindo do lado da quebra
      ruido(t,{f0:4200,f1:1200,q:0.7,g:1.1*f,a:0.012,d:0.55,pan:-U.mir*0.45});ruido(t,{f0:5000,q:0.6,g:0.2*f,a:0.02,d:0.8,pan:-U.mir*0.3});ruido(t,{grave:1,tipo:'lowpass',f0:380,g:0.9*f,a:0.01,d:0.22,pan:-U.mir*0.45})}
    else if(n==='fecha'){ruido(t,{tipo:'lowpass',f0:1500,f1:450,g:0.5*f,a:0.02,d:0.7,pan:d.pan||0,dest:fMar});ruido(t,{grave:1,tipo:'lowpass',f0:300,g:0.8*f,a:0.03,d:0.6,pan:d.pan||0,dest:fMar})}   // a seção fechou: o lip cai
    else if(n==='papel'){ruido(t,{f0:3400,q:1.2,g:0.65,a:0.003,d:0.05,dest:bTel});ruido(t+0.035,{f0:4600,q:1.5,g:0.3,a:0.003,d:0.04,dest:bTel})}
    else if(n==='carimbo'){tom(t,{f0:170,f1:65,g:0.6,a:0.002,d:0.09,dest:bTel});ruido(t,{tipo:'lowpass',f0:2500,g:0.3,a:0.001,d:0.035,dest:bTel})}
    else if(n==='buzina'){if(d.n===2){buzina(t,0.55);buzina(t+0.85,0.75)}else buzina(t,1.1)}   // um toque longo começa a bateria; dois toques terminam
    else if(n==='placa'){for(const q of[0,0.09]){ruido(t+q,{f0:2200,q:2,g:0.55,a:0.002,d:0.04,dest:bTel});tom(t+q,{tipo:'triangle',f0:620,f1:540,g:0.32,a:0.002,d:0.05,dest:bTel})}
      if(d.nota>=8){tom(t+0.2,{f0:1568,g:0.1,a:0.004,d:0.4,dest:bTel});tom(t+0.2,{f0:2349,g:0.05,a:0.004,d:0.3,dest:bTel})}}}

  // ----- sons contínuos: ajusta tudo a partir do estado E, no instante t
  let ladoSe=0;
  function aplica(E,t){
    const jogo=E.modo==='play',agua=jogo||E.modo==='pico',naAgua=jogo&&E.st==='ride',v=jogo?clampS(E.v,0,1.1):0,face=E.face||250,tam=clampS(face/250,0.45,2.4);U.mir=E.mir<0?-1:1;U.tam=tam;
    let sub=0;if(tSub>=0){const u=t-tSub;if(u>AJ.subT+0.5)tSub=-1;else if(u>=0)sub=u<AJ.subSeg?1:1-clampS((u-AJ.subSeg)/(AJ.subT-AJ.subSeg),0,1)}
    const tb=jogo&&E.tubo?1:0;
    // volumes, mudo, pausa (na pausa o mar e os efeitos calam; os sons das telas continuam)
    pa(mestre.gain,cfg.mudo?0:cfg.vol.mestre,t,0.05);const mundo=E.pausa?0:1;
    pa(bMar.gain,cfg.vol.mar*mundo,t,0.08);pa(bEfe.gain,cfg.vol.efeitos*mundo,t,0.08);pa(bTel.gain,cfg.vol.telas,t,0.05);
    // abafador: tubo fecha em tuboCorte; embaixo d'água fecha em subCorte e abre aos poucos
    let fc=aberto;if(tb)fc=AJ.tuboCorte;if(sub>0)fc=Math.min(fc,AJ.subCorte*Math.pow(aberto/AJ.subCorte,Math.pow(1-sub,1.7)));
    pa(fMar.frequency,fc,t,sub>0?0.04:0.09);pa(fEfe.frequency,fc,t,sub>0?0.04:0.09);
    // mar de fundo
    pa(gMarNv.gain,jogo?1:E.modo==='pico'?AJ.nvPico:AJ.nvMenu,t,0.5);
    // aviso de seção
    let ns=0,ks=0;const S=E.sec;
    if(jogo&&S&&E.st!=='wipe'&&E.x<=S.x1){const dist=Math.max(0,S.x0-E.x)/face,alc=1-sstepS((dist-AJ.secAlc0)/(AJ.secAlc1-AJ.secAlc0));ks=clampS(S.k,0,1);
      ns=AJ.secao*Math.pow(ks,1.5)*alc*(S.close?1:AJ.secParede)*Math.exp(-(S.tq||0)/0.3);ladoSe=U.mir*clampS(0.3+dist/2.2,0,AJ.secPan)}
    // prancha (abre um pouco de espaço quando o aviso de seção está tocando)
    const kp=naAgua?1-AJ.secAbre*Math.min(1,ns/AJ.secao):0;
    pa(gPr.gain,kp*AJ.prancha*(0.06+0.94*Math.pow(Math.min(v,1),1.5)),t,naAgua?0.07:0.03);pa(fPr.frequency,AJ.pranchaHz0+(AJ.pranchaHz1-AJ.pranchaHz0)*Math.min(v,1),t,0.08);
    pa(gPr2.gain,kp*AJ.pranchaGrave*Math.pow(Math.min(v,1),1.1),t,naAgua?0.07:0.03);pa(fPr2.frequency,380+520*Math.min(v,1),t,0.08);
    const rm=jogo&&E.st==='remada'?AJ.remada:0;pa(gRem.gain,rm,t,0.2);pa(gRemL.gain,rm,t,0.2);
    // trilho
    const wn=clampS(Math.abs(E.w||0)/AJ.wMax,0,1),forte=sstepS((wn-AJ.trilhoIni)/(1-AJ.trilhoIni));
    pa(gTr.gain,kp*AJ.trilho*forte*(0.3+0.7*Math.min(v,1)),t,0.05);pa(fTr.frequency,1700+2300*wn+900*Math.min(v,1),t,0.06);
    // ronco da quebra
    const dn=(E.d===undefined?40:E.d/face),prox=dn<=0?1:1/(1+Math.pow(dn/AJ.roncoDist,2));
    let nr=agua?AJ.ronco*Math.pow(tam,0.9)*Math.max(prox,AJ.roncoPiso):0;if(E.st==='espera')nr*=0.4;
    pa(gRo.gain,nr,t,0.12);pa(fRo.frequency,AJ.roncoHz/Math.pow(tam,0.6),t,0.3);pa(gRo2.gain,0.1+0.42*prox,t,0.12);ldRo.poe(-U.mir*clampS(dn/1.4,0,1)*AJ.roncoPan,t,0.12);
    pa(gSe.gain,ns,t,0.06);pa(gSe2.gain,ns*0.3,t,0.06);pa(fSe.frequency,AJ.secHz0*Math.pow(AJ.secHz1/AJ.secHz0,ks),t,0.06);pa(oSe.frequency,6+9*ks,t,0.06);ldSe.poe(ladoSe,t,0.08);
    // tubo
    pa(gOco.gain,tb*AJ.oco*Math.pow(tam,0.6)*(1-sub),t,tb?0.15:0.08);pa(fOc1.frequency,AJ.ocoHz/Math.sqrt(tam),t,0.3);pa(fOc2.frequency,AJ.ocoHz*2.1/Math.sqrt(tam),t,0.3);pa(eco.gain,tb*AJ.eco,t,0.1);
    // submerso
    pa(gSub.gain,AJ.subRonco*sub,t,0.05)}

  // ----- descobre os momentos pela mudança de estado (enquanto os avisos dos ganchos não chegam) e ajusta os contínuos
  const A={ok:false,modo:'',st:'',tubo:false,secX0:0,secTq:-1,nNotas:0,fimBat:false,agua:false};let tAr=0,tTb=0;
  function passo(E,t,dt){
    const jogo=E.modo==='play',agua=jogo||E.modo==='pico';if(!(dt>0)||dt>0.25)dt=1/60;
    U.mir=E.mir<0?-1:1;if(E.st==='air')tAr+=dt;if(E.tubo)tTb+=dt;
    if(A.ok){
      if(jogo&&A.modo==='play'){
        if(E.st==='wipe'&&A.st!=='wipe')evento('queda',null,t);
        else if(E.st==='ride'&&A.st==='air')evento('pouso',{f:clampS(tAr/1.1,0.35,1)},t);
        else if(E.st==='ride'&&A.st==='remada')evento('drop',null,t);
        if(A.tubo&&!E.tubo&&E.st==='ride'&&!E.fim&&(E.cu>0||tTb>=AJ.cuspeMin))evento('cuspe',{f:clampS(tTb/2.4,0.45,1)*(E.cu>0?1:0.7)},t);
        const S=E.sec;if(S&&S.close&&S.tq>0&&A.secTq===0&&A.secX0===S.x0&&E.st!=='wipe'){const dist=Math.max(0,S.x0-E.x)/(E.face||250);if(dist<AJ.secAlc1&&E.x<=S.x1)evento('fecha',{f:1-0.6*sstepS(dist/AJ.secAlc1),pan:U.mir*clampS(0.3+dist/2.2,0,AJ.secPan)},t)}}
      if(agua&&!A.agua&&!E.livre&&E.bat===0&&E.nNotas===0)evento('buzina',{n:1},t);
      if(E.fimBat&&!A.fimBat)evento('buzina',{n:2},t);
      if(E.nNotas>A.nNotas)evento('placa',{nota:E.nota},t)}
    if(E.st!=='air')tAr=0;if(!E.tubo)tTb=0;
    A.ok=true;A.modo=E.modo;A.st=E.st;A.tubo=!!E.tubo;A.secX0=E.sec?E.sec.x0:0;A.secTq=E.sec?E.sec.tq||0:-1;A.nNotas=E.nNotas|0;A.fimBat=!!E.fimBat;A.agua=agua;
    aplica(E,t)}
  return{ctx,passo,aplica,evento,cam,reg,saida:teto}}

// ====================================================================== ligação com o jogo
const PADRAO={mestre:0.5,mar:0.8,efeitos:0.8,telas:0.7};
const cfg={vol:Object.assign({},PADRAO),mudo:false};
try{const s=JSON.parse(localStorage.getItem('haoleSom')||'null');if(s){for(const k in PADRAO)if(typeof s[k]==='number')cfg.vol[k]=clampS(s[k],0,1);cfg.mudo=!!s.mudo}}catch(e){}
function salva(){try{localStorage.setItem('haoleSom',JSON.stringify(Object.assign({mudo:cfg.mudo},cfg.vol)))}catch(e){}}
let ctx=null,M=null,falhas=0,tHK=-1e9,tAnt=0,nq=0,elHeat=null,oculto=typeof document!=='undefined'&&!!document.hidden;const perf={ms:0,n:0,max:0};
const E={modo:'menu',pausa:false,st:'',v:0,w:0,x:0,d:1e4,face:250,mir:1,tubo:false,cu:0,fim:0,sec:null,_s:{k:0,tq:0,close:false,x0:0,x1:0},nNotas:0,nota:0,bat:0,livre:false,fimBat:false};
// le: copia do jogo só o que o som precisa (nenhum objeto novo por quadro). Os nomes são os globais de jogo.js; se um deles sumir numa divisão de arquivo, o som daquele item cala, sem erro.
function le(){
  E.modo=typeof mode==='string'?mode:'menu';E.pausa=typeof PAUSA!=='undefined'&&!!PAUSA.on;
  const p=typeof P!=='undefined'&&P?P:null,kv=typeof KV==='number'?KV:0.83;
  E.st=p?p.state||'':'';E.v=p?(p.state==='air'?Math.hypot(p.vx||0,p.vy||0):p.s||0)/(580*kv):0;E.w=p?p.w||0:0;E.x=p?p.x||0:0;
  E.d=p&&typeof curlX==='number'?p.x-curlX:1e4;E.face=typeof FACE==='number'&&FACE>0?FACE:250;E.mir=typeof MIR==='number'&&MIR<0?-1:1;
  E.tubo=!!(p&&p.inTube&&p.state==='ride');E.cu=p?p.cu||0:0;E.fim=p?p.fim||0:0;
  const s=typeof SEC!=='undefined'?SEC:null;if(s){const q=E._s;q.k=s.k||0;q.tq=s.tq||0;q.close=s.kind==='close';q.x0=s.x0;q.x1=s.x1;E.sec=q}else E.sec=null;
  const h=typeof heat!=='undefined'?heat:null;E.nNotas=h&&h.scores?h.scores.length:0;E.nota=E.nNotas?h.scores[E.nNotas-1]:0;E.bat=h?h.wave|0:0;E.livre=typeof LIVRE!=='undefined'&&!!LIVRE.on;
  if((nq++&7)===0){const c=elHeat||(elHeat=document.getElementById('cHeat'));E.fimBat=!!(c&&c.classList.contains('on'));
    const o=typeof OFICINA!=='undefined'?OFICINA:window.OFICINA,vo=o&&o.vol;   // painel de ajustes da oficina (se existir): OFICINA.vol = {mar,efeitos,telas} em fração da mixagem original (1 = 100%), e mudo
    if(vo){for(const k in PADRAO)if(typeof vo[k]==='number')cfg.vol[k]=clampS(PADRAO[k]*vo[k],0,1);if(typeof vo.mudo==='boolean')cfg.mudo=vo.mudo}}}
function quadro(){
  if(!M||ctx.state!=='running')return;const a=performance.now();
  try{const t=ctx.currentTime;le();M.passo(E,t,t-tAnt);tAnt=t}catch(e){if(++falhas===1)console.warn('som.js: erro no quadro',e);if(falhas>3){try{ctx.suspend()}catch(x){}M=null}}
  const ms=performance.now()-a;perf.ms+=ms;perf.n++;if(ms>perf.max)perf.max=ms}
// o áudio só pode nascer dentro de um toque, clique ou tecla (regra do iPhone e dos navegadores)
function acorda(){
  if(falhas>3)return;
  try{if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC){falhas=9;return}ctx=new AC();M=Motor(ctx,cfg);tAnt=ctx.currentTime}
    if(ctx.state!=='running'&&!oculto){const p=ctx.resume();if(p&&p.catch)p.catch(()=>{})}}catch(e){falhas=9;M=null;console.warn('som.js: sem áudio',e)}}
if(typeof window!=='undefined'&&typeof document!=='undefined'){
  for(const ev of['pointerdown','pointerup','touchend','click','keydown'])window.addEventListener(ev,acorda,{capture:true,passive:true});
  // aba escondida: o áudio para de verdade; voltou: retoma
  document.addEventListener('visibilitychange',()=>{oculto=document.hidden;if(!ctx)return;try{const p=oculto?ctx.suspend():ctx.resume();if(p&&p.catch)p.catch(()=>{})}catch(e){}});
  // botões: toque de papel; botão principal (class "main"): carimbo
  document.addEventListener('click',e=>{if(!M)return;const b=e.target&&e.target.closest&&e.target.closest('button,[role=button]');if(b)toca(b.classList.contains('main')?'carimbo':'papel')},true);
  window.addEventListener('keydown',e=>{if(e.key&&e.key.toLowerCase()==='m'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target&&/^(INPUT|TEXTAREA)$/.test(e.target.tagName)))mudo()});
  // quadro: usa o aviso 'quadro' dos ganchos quando ele existir; senão (ou na pausa, quando o jogo não avisa) anda por conta própria
  const laco=()=>{if(performance.now()-tHK>250)quadro();requestAnimationFrame(laco)};if(typeof requestAnimationFrame==='function')requestAnimationFrame(laco);
  if(typeof HK!=='undefined'&&HK&&HK.on){
    HK.on('quadro',()=>{tHK=performance.now();quadro()});
    HK.on('queda',()=>toca('queda'));HK.on('drop',()=>toca('drop'));
    HK.on('aereoPousa',d=>{if(!d||d.ok!==false)toca('pouso',{f:clampS(((d&&d.t)||0.6)/1.1,0.35,1)})});
    HK.on('tuboSai',d=>{if(d&&d.ok&&(d.t||0)>=AJ.cuspeMin)toca('cuspe',{f:clampS(d.t/2.4,0.4,1)})});
    HK.on('fimDaVez',d=>toca('placa',{nota:d&&d.nota}));HK.on('fimDaBateria',()=>toca('buzina',{n:2}))}}
function toca(n,d){if(M&&ctx.state==='running'){try{M.evento(n,d)}catch(e){if(++falhas===1)console.warn('som.js: erro no evento '+n,e)}}}
function volume(nome,valor){if(!(nome in PADRAO))return undefined;if(valor===undefined)return cfg.vol[nome];cfg.vol[nome]=clampS(+valor||0,0,1);salva();return cfg.vol[nome]}
function mudo(b){cfg.mudo=b===undefined?!cfg.mudo:!!b;salva();return cfg.mudo}
return{volume,mudo,toca,AJ,PADRAO,
  estado(){return{ligado:!!M,ctx:ctx?ctx.state:'nenhum',falhas,vol:Object.assign({},cfg.vol),mudo:cfg.mudo,quadroPeloGancho:performance.now()-tHK<250,msPorQuadro:perf.n?perf.ms/perf.n:0,msMax:perf.max,quadros:perf.n,eventos:M?M.reg.slice():[]}},
  _acorda:acorda,_motor:Motor,_m(){return M},_zeraMedida(){perf.ms=0;perf.n=0;perf.max=0}}})();
if(typeof window!=='undefined')window.SOM=SOM;
