// Haole Simulator 3D · HUD (8 de 8). O que aparece escrito na tela durante o jogo, e os cartões.
// O que mora aqui: updHud, hudMar, setLabel, o velocímetro (kmh, HV, hudTick), o aviso do meio da tela (popT, pop), o medidor da remada (remadaUI), os cartões (show),
// o botão da tempestade (setStorm, stormBtn), o relógio do "mar agora" no menu e a tela cheia no celular (telaCheia).

// ----- HUD
function updHud(){$('hW').textContent=LIVRE.on?String(heat.wave+1):(heat.wave+1)+'/3';$('hP').textContent=(man?waveRaw():0).toFixed(1);
  const r=heat.riv;$('hR').textContent=(r?best2(r.ondas.slice(0,r.vistas)):heat.rival).toFixed(2);
  // em tela estreita (celular) vai só o apelido ou o sobrenome do rival, pra linha de cima não quebrar em duas
  setLabel($('hR'),r?'Rival: '+(W<900?(r.apelido||String(r.nome||'').split(' ').pop()||r.nomeHud):r.nomeHud):'Rival')}
function hudMar(){const m=mode==='play'?WV.mar:marAtual();for(const id of['hMar','hMarMenu']){const el=$(id);if(el)el.textContent=m.n}}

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

let popT=0;
function pop(a,b){const el=$('pop');el.classList.remove('nota');el.textContent=a;const s=document.createElement('small');s.textContent=b||'';el.appendChild(s);el.style.opacity=1;popT=1.4}

function remadaUI(on,m){if(!PC.auto){PC.anel(on,m);return}const el=$('rem');if(!el)return;el.classList.toggle('on',!!on&&P&&P.state==='remada');
  if(m!==undefined){$('remM').style.left=clamp(m/1.12,0,1)*100+'%';$('remT').textContent=m<0.45?'Rema...':m<REM_OK[0]?'Prepara':m<=REM_OK[1]?'Agora!':'Atrasado!'}}

function show(id){if(id&&id!=='cHeat'&&PC.on)PC.sai();for(const c of document.querySelectorAll('.card'))c.classList.toggle('on',c.id===id);document.body.classList.toggle('jogando',!id);document.body.classList.toggle('inmenu',['cStart','cChar','cHelp','cLivre'].includes(id));if(id){const b=document.querySelector('#'+id+' button');b&&b.focus({preventScroll:true})}if(id==='cStart')hudMar();hkModo()}

function setStorm(on){STORM=!!on;try{localStorage.setItem('haoleStorm',STORM?'1':'0')}catch(e){}stormBtn();hudMar()}
function stormBtn(){const b=$('bStorm');if(b)b.lastChild.textContent=STORM?'Modo tempestade: ligado':'Modo tempestade: desligado';
  document.body.classList.toggle('storm',STORM)}

{const b=$('bStorm');if(b)b.addEventListener('click',()=>setStorm(!STORM))}
stormBtn();
// atualiza o "mar agora" no menu e no HUD de tempos em tempos
setInterval(()=>{if(mode!=='play'&&mode!=='pico')hudMar();const el=$('marMuda');if(el&&!STORM){const s=Math.ceil(marMudaEm()/1000);el.textContent='muda em '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}else if(el)el.textContent='onda perfeita'},1000);

// celular: tela cheia e deitada ao começar a jogar (onde o navegador deixar)
function telaCheia(){if(!matchMedia('(pointer:coarse)').matches)return;try{const d=document.documentElement,p=d.requestFullscreen&&!document.fullscreenElement?d.requestFullscreen():null;
  const trava=()=>{try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch(e){}};if(p&&p.then)p.then(trava).catch(()=>{});else trava()}catch(e){}}
addEventListener('pointerup',e=>{if(e.target&&e.target.closest&&e.target.closest('#bStart,#bLivre,#bLvGo'))telaCheia()},true);
