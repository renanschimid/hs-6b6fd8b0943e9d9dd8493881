// Mapa-múndi dos picos, escolha do pico de casa e o estado salvo da carreira (a lógica das eras/eventos fica em carreira.js).
// Depende de: jogo.js ($, show, startHeat, heat, GP, finishHeat), picos.js (PICOS), mundo.js (MUNDO, mundoProj), carreira.js (CAR).
//
// O que outros módulos podem usar:
//   PICO_ATUAL                 pico (entrada de PICOS) da bateria atual; definido antes de startHeat()
//   Carreira.dados             estado salvo em localStorage['haoleCarreira'] (v3; esquema no fim de carreira.js)
//   Carreira.isUnlocked(id)    pode surfar ali?           Carreira.unlock(ids,motivo)  libera picos (salva)
//   Carreira.setCasa(id)       define o pico de casa e começa a carreira (2025, 10 anos)
//   Carreira.status(id)        'casa'|'livre'|'ct'|'trancado'
//   Carreira.registrarBateria(id,nota,venceu)            Carreira.maisPerto(id,n,filtro)  picos mais próximos
//   Carreira.sortearViagem(casa,n,excluir)               picos da viagem do patrocinador (não libera)
//   Carreira.reset()           apaga a carreira           Carreira.distKm(a,b)         distância (círculo máximo)
//   abrirMapa(modo)            'casa' (escolher casa) ou 'normal'; sem modo decide sozinho
//   surfarAqui(id)             define PICO_ATUAL e começa uma bateria livre (o evento usa CAR.competir)
var PICO_ATUAL=null;

const CARREIRA_KEY='haoleCarreira';
const VIAGEM_PICOS=2;      // quantos picos a viagem libera
const VIAGEM_MIN_KM=150;   // a viagem prefere picos a mais disso de casa

function listaPicos(){return typeof PICOS!=='undefined'&&Array.isArray(PICOS)?PICOS:[]}
function picoPorId(id){return listaPicos().find(p=>p.id===id)||null}
const temCAR=()=>typeof CAR!=='undefined';

const Carreira={
  dados:null,
  padrao(){return Object.assign({v:3,casa:null,liberados:[],fase:'local',baterias:{},vitorias:{},melhores:{},viagens:[],ultimo:null,novidade:null},temCAR()?CAR.padraoV3():{})},
  carregar(){
    let s=null;try{s=JSON.parse(localStorage.getItem(CARREIRA_KEY)||'null')}catch(e){}
    if(s&&typeof s==='object'&&!s.v)s.v=1;
    const d=Object.assign(this.padrao(),s&&typeof s==='object'?s:{});
    // a lista de picos pode mudar entre versões: descarta ids que não existem mais
    if(d.casa&&!picoPorId(d.casa))d.casa=null;
    d.liberados=(Array.isArray(d.liberados)?d.liberados:[]).filter(picoPorId);
    if(d.casa&&!d.liberados.includes(d.casa))d.liberados.unshift(d.casa);
    if(!d.casa){d.liberados=[];d.fase='local';d.temp=null}
    if(d.ultimo&&!picoPorId(d.ultimo))d.ultimo=null;
    this.dados=d;
    if(temCAR()){const v0=s&&s.v;try{CAR.migrar(d)}catch(e){console.warn('carreira: migração',e)}if(v0!==d.v)this.salvar()}
    return d;
  },
  salvar(){try{localStorage.setItem(CARREIRA_KEY,JSON.stringify(this.dados))}catch(e){}},
  reset(){this.dados=this.padrao();this.salvar()},
  temCasa(){return!!(this.dados.casa&&picoPorId(this.dados.casa))},
  casa(){return picoPorId(this.dados.casa)},
  setCasa(id){const p=picoPorId(id);if(!p||!p.casa)return false;
    const d=this.padrao();d.casa=id;d.liberados=[id];d.ultimo=id;this.dados=d;if(temCAR())CAR.novaCarreira(d);this.salvar();return true},
  isUnlocked(id){return this.dados.liberados.includes(id)},
  unlock(ids,motivo){ids=[].concat(ids).filter(id=>picoPorId(id)&&!this.isUnlocked(id));
    this.dados.liberados.push(...ids);if(ids.length&&motivo)this.dados.viagens.push({ids,motivo,quando:Date.now()});this.salvar();return ids},
  unlockSilencioso(ids,motivo){return this.unlock(ids,motivo)},
  status(id){const p=picoPorId(id);if(!p)return'trancado';
    if(id===this.dados.casa)return'casa';if(this.isUnlocked(id))return'livre';return p.wsl?'ct':'trancado'},
  distKm(a,b){const r=Math.PI/180,la1=a.lat*r,la2=b.lat*r,dl=(b.lon-a.lon)*r,dp=la2-la1;
    const h=Math.sin(dp/2)**2+Math.cos(la1)*Math.cos(la2)*Math.sin(dl/2)**2;return 2*6371*Math.asin(Math.min(1,Math.sqrt(h)))},
  // peso<1 favorece alguns picos (ex.: primeiraViagem) sem ignorar a distância
  maisPerto(id,n,filtro,peso){const o=picoPorId(id);if(!o)return[];
    return listaPicos().filter(p=>p.id!==id&&(!filtro||filtro(p))).map(p=>[p,this.distKm(o,p)*(peso?peso(p):1)]).sort((a,b)=>a[1]-b[1]).slice(0,n).map(x=>x[0])},
  registrarBateria(id,nota,venceu){const d=this.dados;if(!picoPorId(id))return;
    d.baterias[id]=(d.baterias[id]||0)+1;if(venceu)d.vitorias[id]=(d.vitorias[id]||0)+1;
    if(!(d.melhores[id]>=nota))d.melhores[id]=+(+nota).toFixed(2);d.ultimo=id;this.salvar()},
  // viagem do patrocinador: os n picos mais perto que não são do CT nem piscina, de preferência a mais de VIAGEM_MIN_KM de casa
  sortearViagem(casaId,n,excluir){const casa=picoPorId(casaId);if(!casa)return[];n=n||VIAGEM_PICOS;excluir=excluir||[];
    const ok=p=>!p.wsl&&!p.piscina&&!this.isUnlocked(p.id)&&!excluir.includes(p.id);
    let alvo=this.maisPerto(casaId,n,p=>ok(p)&&this.distKm(casa,p)>=VIAGEM_MIN_KM,p=>p.primeiraViagem?0.85:1);
    if(alvo.length<n)alvo=alvo.concat(this.maisPerto(casaId,n,p=>ok(p)&&!alvo.includes(p))).slice(0,n);
    if(alvo.length<n)alvo=alvo.concat(this.maisPerto(casaId,n,p=>p.id!==casaId&&!excluir.includes(p.id)&&!p.piscina&&!alvo.includes(p))).slice(0,n);
    return alvo.map(p=>p.id)},
  checarProgresso(){},   // (v1) a progressão agora é de carreira.js
  bateriasEmCasa(){return this.dados.casa?(this.dados.baterias[this.dados.casa]||0):0}
};
Carreira.carregar();
function isUnlocked(id){return Carreira.isUnlocked(id)}
function unlock(ids,motivo){return Carreira.unlock(ids,motivo)}

// ----- textos
const TXT={
  tipo:{reef:'Reef break',beach:'Beach break',point:'Point break'},
  fundo:{coral:'fundo de coral',areia:'fundo de areia',pedra:'fundo de pedra'},
  lado:{direita:'Direita',esquerda:'Esquerda',ambas:'Esquerda e direita (pico)',pico:'Esquerda e direita (pico)'},
  agua:{quente:'Quente: só de bermuda ou lycra',temperada:'Temperada: long john ou 3/2',fria:'Fria: roupa 4/3, bota e às vezes capuz'}
};
function tamanhoTxt(p){const t=p.tamanho;if(!Array.isArray(t))return'';return t[0]===t[1]?t[0]+' pés':t[0]+' a '+t[1]+' pés'}
function localTxt(p){return[p.local,p.pais].filter(Boolean).join(' · ')}

// ----- ícones dos pinos (SVG inline, sem texto vindo de dados)
const ICO={
  casa:'<svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="currentColor"/></svg>',
  livre:'<svg viewBox="0 0 24 24"><path d="M2 15c2.5 0 3-3 6-3s3.5 3 6 3 3.5-3 6-3h2v3c-2.5 0-3 3-6 3s-3.5-3-6-3-3.5 3-6 3H2z" fill="currentColor"/><path d="M4 11c1-4 4-6 8-6 3 0 5 1.5 5 4-2-1.5-5-1-6 1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  trancado:'<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
  cadeado:'<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2.5" fill="currentColor"/><path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="currentColor" stroke-width="3"/></svg>'
};

// ----- estado do mapa
const MP={modo:'normal',sel:null,selT:0,V:{x:0,y:-120,z:1},T:{x:0,y:-120,z:1},vw:0,vh:0,k0:1,pins:{},dirty:true,
  built:false,drag:null,ptrs:new Map(),toastT:0,trocar:0,stickT:0,stickDir:null,pPrev:[]};
const U=1000;                         // unidades do SVG por unidade da projeção
const LAT_N=78,LAT_S=-57;             // recorte vertical do mapa
const pj=(lon,lat)=>{const q=mundoProj(lon,lat);return[q[0]*U,q[1]*U]};
const WORLD={x0:-2736,x1:2736,y0:pj(0,LAT_N)[1],y1:pj(0,LAT_S)[1]};
const SVGNS='http://www.w3.org/2000/svg';

function ringPath(d,close){let x=0,y=0,s='';for(let i=0;i<d.length;i+=2){x+=d[i];y+=d[i+1];const q=pj(x/MUNDO.prec,y/MUNDO.prec);s+=(i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)}return s+(close?'Z':'')}
function buildMap(){
  if(MP.built)return;MP.built=true;
  const svg=$('mapSvg');
  let land='';for(const r of MUNDO.terra)land+=ringPath(r,true);
  let bor='';for(const r of MUNDO.fronteiras)bor+=ringPath(r,false);
  // contorno do "globo" (borda do Natural Earth) e paralelos/meridianos
  let sph='';for(let la=-90;la<=90;la+=3){const q=pj(-180,la);sph+=(la===-90?'M':'L')+q[0].toFixed(1)+' '+q[1].toFixed(1)}
  for(let la=90;la>=-90;la-=3){const q=pj(180,la);sph+='L'+q[0].toFixed(1)+' '+q[1].toFixed(1)}sph+='Z';
  let gr='';for(let lo=-180;lo<=180;lo+=30){for(let la=-80;la<=80;la+=4){const q=pj(lo,la);gr+=(la===-80?'M':'L')+q[0].toFixed(0)+' '+q[1].toFixed(0)}}
  for(let la=-60;la<=75;la+=15){for(let lo=-180;lo<=180;lo+=6){const q=pj(lo,la);gr+=(lo===-180?'M':'L')+q[0].toFixed(0)+' '+q[1].toFixed(0)}}
  const eq=(()=>{let s='';for(let lo=-180;lo<=180;lo+=6){const q=pj(lo,0);s+=(lo===-180?'M':'L')+q[0].toFixed(0)+' '+q[1].toFixed(0)}return s})();
  const tr=(()=>{let s='';for(const la of[23.44,-23.44])for(let lo=-180;lo<=180;lo+=6){const q=pj(lo,la);s+=(lo===-180?'M':'L')+q[0].toFixed(0)+' '+q[1].toFixed(0)}return s})();
  const oc=[['OCEANO PACÍFICO',-140,8,-4],['OCEANO PACÍFICO',168,-32,3],['OCEANO ATLÂNTICO',-36,24,-6],['ATLÂNTICO SUL',-14,-36,4],['OCEANO ÍNDICO',78,-24,-3]];
  svg.innerHTML='<defs>'+
    '<pattern id="mDots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.6" fill="#0D0D0F" opacity=".22"/><circle cx="13" cy="13" r="1.6" fill="#0D0D0F" opacity=".22"/></pattern>'+
    '<linearGradient id="mSea" x1="0" y1="'+WORLD.y0+'" x2="0" y2="'+WORLD.y1+'" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#0E6BA8"/><stop offset=".55" stop-color="#0c5a8f"/><stop offset="1" stop-color="#0B2A4A"/></linearGradient>'+
    '<linearGradient id="mLand" x1="0" y1="'+WORLD.y0+'" x2="0" y2="'+WORLD.y1+'" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#F7F4EC"/><stop offset=".5" stop-color="#EDE6D6"/><stop offset="1" stop-color="#ddd4c0"/></linearGradient>'+
    '</defs>'+
    '<path class="mSph" d="'+sph+'"/><path class="mSphD" d="'+sph+'"/>'+
    '<path class="mGrat" d="'+gr+'"/><path class="mTrop" d="'+tr+'"/><path class="mEq" d="'+eq+'"/>'+
    oc.map(([t,lo,la,r])=>{const q=pj(lo,la);return'<text class="mOcean" x="'+q[0].toFixed(0)+'" y="'+q[1].toFixed(0)+'" transform="rotate('+r+' '+q[0].toFixed(0)+' '+q[1].toFixed(0)+')">'+t+'</text>'}).join('')+
    '<path id="mLandSh" class="mLandSh" d="'+land+'"/><path class="mLand" d="'+land+'"/><path class="mBor" d="'+bor+'"/>'+
    '<path class="mSphO" d="'+sph+'"/>';
  buildPins();
  const vp=$('mapVp');
  vp.addEventListener('pointerdown',onDown);vp.addEventListener('pointermove',onMove);
  for(const ev of['pointerup','pointercancel','pointerleave'])vp.addEventListener(ev,onUp);
  vp.addEventListener('wheel',e=>{e.preventDefault();const r=vp.getBoundingClientRect();zoomAt(Math.exp(-e.deltaY*0.0016),e.clientX-r.left,e.clientY-r.top,true)},{passive:false});
  addEventListener('resize',()=>{MP.fitDone=false;MP.dirty=true});
}
function buildPins(){
  const box=$('mapPins');box.innerHTML='';MP.pins={};
  for(const p of listaPicos()){
    const b=document.createElement('button');b.className='pin';b.type='button';b.dataset.id=p.id;
    b.innerHTML='<span class="pinIco"></span><span class="pinLock">'+ICO.cadeado+'</span><span class="pinLbl"></span><span class="pinEvt"></span>';
    b.querySelector('.pinLbl').textContent=p.nome;
    b.addEventListener('focus',()=>selectPico(p.id,true));
    // mouse/toque (detail>0): 1º toque seleciona, 2º vai pro botão de ação. Controle/teclado (click() sem detail): A no pino já selecionado vai pro botão.
    b.addEventListener('click',e=>{const ptr=e.detail>0;if(MP.sel!==p.id||(ptr&&performance.now()-MP.selT<350))selectPico(p.id,true);else focusAcao()});
    box.appendChild(b);
    const a=pj(p.lon,p.lat);MP.pins[p.id]={el:b,p,ax:a[0],ay:a[1],sx:0,sy:0}
  }
  refreshPins();
}
// visual/estado de cada pino conforme o modo e a carreira
function refreshPins(){
  for(const id in MP.pins){const o=MP.pins[id],p=o.p,b=o.el;
    const st=Carreira.temCasa()?Carreira.status(id):'trancado';
    const pode=MP.modo==='casa'?!!p.casa:true;
    b.disabled=!pode;
    // evento da temporada: 'alvo' = o próximo (objetivo atual), 'evt' = mais tarde na temporada
    const ev=MP.modo==='casa'||!temCAR()||!Carreira.temCasa()?null:CAR.eventoNoPico(id);
    const evMais=!ev&&MP.modo!=='casa'&&temCAR()&&Carreira.temCasa()&&CAR.eventosNoPico(id).some(e=>e.estado!=='feito');
    b.className='pin st-'+(MP.modo==='casa'?(p.casa?'opcao':'off'):st)+(p.wsl?' ct':'')+(id===MP.sel?' sel':'')+(ev?' alvo':evMais?' evt':'');
    b.querySelector('.pinEvt').textContent=ev?'▶ '+(ev.rodadas.length>1?ev.rodadas[ev.rodada]:'Evento'):'';
    const ico=b.querySelector('.pinIco');
    if(MP.modo==='casa')ico.innerHTML=p.casa?ICO.casa:ICO.livre;
    else if(p.wsl&&st!=='casa')ico.textContent=String(p.wsl.ordem||'CT');
    else ico.innerHTML=ICO[st==='ct'?'trancado':st];
    b.setAttribute('aria-label',p.nome+', '+localTxt(p)+(MP.modo==='casa'?'':' ('+({casa:'sua casa',livre:'liberado',ct:'etapa do CT, trancado',trancado:'trancado'})[st]+')')+(ev?', próximo evento: '+ev.nome:''));
  }
  MP.dirty=true;
}

// ----- vista (pan/zoom)
function measure(){const r=$('mapVp').getBoundingClientRect();MP.vw=r.width;MP.vh=r.height;
  const top=$('mapTop').getBoundingClientRect().height+8;MP.topH=top;
  const fw=MP.vw-16,fh=MP.vh-top-10;MP.k0=Math.min(fw/(WORLD.x1-WORLD.x0),fh/(WORLD.y1-WORLD.y0));
  MP.panelW=$('mapPanel').classList.contains('on')?$('mapPanel').getBoundingClientRect().width+12:0;
  MP.small=Math.min(MP.vw,MP.vh)<480}
function fitView(){measure();const k=MP.k0;const cy=(WORLD.y0+WORLD.y1)/2-((MP.topH+MP.vh-10)/2-MP.vh/2)/k;
  MP.home={x:0,y:cy,z:1};Object.assign(MP.V,MP.home);Object.assign(MP.T,MP.home);MP.fitDone=true;MP.dirty=true}
// centraliza um pino na área livre com o zoom z
function centrar(id,z){const o=MP.pins[id];if(!o)return;measure();MP.T.z=z;const k=kOf(MP.T);
  MP.T.x=o.ax-((MP.vw-MP.panelW)/2-MP.vw/2)/k;MP.T.y=o.ay-((MP.topH+MP.vh)/2-MP.vh/2)/k;clampV(MP.T);MP.dirty=true}
// mundo inteiro na área livre (fora do painel)
function fitLivre(){measure();const fw=MP.vw-MP.panelW-16,fh=MP.vh-MP.topH-10;
  const k=Math.min(fw/(WORLD.x1-WORLD.x0),fh/(WORLD.y1-WORLD.y0));const T=MP.T;T.z=k/MP.k0;
  T.x=0-((8+fw/2)-MP.vw/2)/k;T.y=(WORLD.y0+WORLD.y1)/2-((MP.topH+MP.vh-10)/2-MP.vh/2)/k;MP.dirty=true}
function clampV(v){v.z=Math.max(0.6,Math.min(7,v.z));v.x=Math.max(WORLD.x0,Math.min(WORLD.x1,v.x));v.y=Math.max(WORLD.y0,Math.min(WORLD.y1,v.y));return v}
function kOf(v){return MP.k0*v.z}
function toScreen(x,y,v){v=v||MP.V;const k=kOf(v);return[(x-v.x)*k+MP.vw/2,(y-v.y)*k+MP.vh/2]}
function zoomAt(f,sx,sy,now){const v=now?MP.V:MP.T;const k=kOf(v),wx=v.x+(sx-MP.vw/2)/k,wy=v.y+(sy-MP.vh/2)/k;
  v.z*=f;clampV(v);const k2=kOf(v);v.x=wx-(sx-MP.vw/2)/k2;v.y=wy-(sy-MP.vh/2)/k2;clampV(v);
  if(now)Object.assign(MP.T,MP.V);MP.dirty=true}
function zoomBtn(f){const cx=(MP.vw-MP.panelW)/2;zoomAt(f,cx,(MP.topH+MP.vh)/2,false)}
// garante que o pino fique na área livre (fora do painel e da barra de cima)
function ensureVisible(id){const o=MP.pins[id];if(!o)return;measure();
  const m=MP.small?40:60,x0=m,x1=MP.vw-MP.panelW-m,y0=MP.topH+m*0.6,y1=MP.vh-m*0.8;
  const T=MP.T,k=kOf(T);const[sx,sy]=toScreen(o.ax,o.ay,T);
  if(sx<x0||sx>x1)T.x=o.ax-((x0+x1)/2-MP.vw/2)/k;
  if(sy<y0||sy>y1)T.y=o.ay-((y0+y1)/2-MP.vh/2)/k;
  MP.dirty=true}
function onDown(e){if(e.target.closest('.pin,button,#mapPanel'))return;
  MP.ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});$('mapVp').setPointerCapture?.(e.pointerId);
  MP.drag={moved:0,d0:pinchD()};Object.assign(MP.T,MP.V)}
function pinchD(){const a=[...MP.ptrs.values()];return a.length>=2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0}
function onMove(e){const q=MP.ptrs.get(e.pointerId);if(!q||!MP.drag)return;
  const dx=e.clientX-q.x,dy=e.clientY-q.y;q.x=e.clientX;q.y=e.clientY;
  if(MP.ptrs.size>=2){const d=pinchD();if(MP.drag.d0>0&&d>0){const r=$('mapVp').getBoundingClientRect(),a=[...MP.ptrs.values()];
      zoomAt(d/MP.drag.d0,(a[0].x+a[1].x)/2-r.left,(a[0].y+a[1].y)/2-r.top,true)}MP.drag.d0=d;MP.drag.moved+=99;return}
  const k=kOf(MP.V);MP.V.x-=dx/k;MP.V.y-=dy/k;clampV(MP.V);Object.assign(MP.T,MP.V);MP.drag.moved+=Math.abs(dx)+Math.abs(dy);MP.dirty=true}
function onUp(e){if(!MP.ptrs.has(e.pointerId))return;MP.ptrs.delete(e.pointerId);
  if(MP.drag&&MP.ptrs.size===0){if(MP.drag.moved<6&&e.type==='pointerup')deselect();MP.drag=null}
  else if(MP.drag)MP.drag.d0=pinchD()}

// ----- desenho por quadro
function mapaTick(dt){
  if(!MP.fitDone)fitView();
  const V=MP.V,T=MP.T,a=1-Math.exp(-dt*9);
  if(Math.abs(V.x-T.x)>0.3||Math.abs(V.y-T.y)>0.3||Math.abs(V.z-T.z)>0.002){
    V.x+=(T.x-V.x)*a;V.y+=(T.y-V.y)*a;V.z*=Math.pow(T.z/V.z,a);MP.dirty=true}
  else if(V.x!==T.x||V.y!==T.y||V.z!==T.z){Object.assign(V,T);MP.dirty=true}
  mapaPad(dt);
  if(MP.toastT>0){MP.toastT-=dt;if(MP.toastT<=0)$('mapToast').classList.remove('on')}
  if(MP.dirty){MP.dirty=false;render()}
}
function render(){
  measure();const V=MP.V,k=kOf(V),w=MP.vw/k,h=MP.vh/k;
  const svg=$('mapSvg');svg.setAttribute('viewBox',(V.x-w/2).toFixed(2)+' '+(V.y-h/2).toFixed(2)+' '+w.toFixed(2)+' '+h.toFixed(2));
  $('mLandSh').setAttribute('transform','translate('+(3/k).toFixed(2)+' '+(4/k).toFixed(2)+')');
  svg.style.setProperty('--k',k);
  // pinos: posição real + afastamento pra não se sobreporem (com linha até o ponto real)
  const R=MP.small?13:15,ids=Object.keys(MP.pins),P=ids.map(id=>{const o=MP.pins[id];const s=toScreen(o.ax,o.ay);return{o,ax:s[0],ay:s[1],x:s[0],y:s[1]}});
  const vis=P.filter(q=>q.ax>-80&&q.ax<MP.vw+80&&q.ay>-80&&q.ay<MP.vh+80);
  // raio efetivo: o pino selecionado fica maior (scale 1.3); os "apagados" do modo casa, menores
  for(const q of vis){const e=q.o.el;q.r=R*(e.classList.contains('sel')?1.32:e.classList.contains('st-off')?0.75:1)}
  for(let it=0;it<90;it++){
    for(let i=0;i<vis.length;i++)for(let j=i+1;j<vis.length;j++){const A=vis[i],B=vis[j];let dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy);const mn=A.r+B.r+4;
      if(d<mn){if(d<0.01){const g=(i*2.4+j*1.3);dx=Math.cos(g);dy=Math.sin(g);d=1}const push=(mn-d)/d*0.5;A.x-=dx*push;A.y-=dy*push;B.x+=dx*push;B.y+=dy*push}}
    if(it<75)for(const q of vis){q.x+=(q.ax-q.x)*0.025;q.y+=(q.ay-q.y)*0.025}
  }
  let lines='';
  for(const q of P){const b=q.o.el;q.o.sx=q.x;q.o.sy=q.y;
    b.style.setProperty('--x',(q.x-R).toFixed(1)+'px');b.style.setProperty('--y',(q.y-R).toFixed(1)+'px');
    b.classList.toggle('flip',q.x>MP.vw-MP.panelW-150);
    const dd=Math.hypot(q.x-q.ax,q.y-q.ay);
    if(vis.includes(q)){lines+='<circle cx="'+q.ax.toFixed(1)+'" cy="'+q.ay.toFixed(1)+'" r="3.2" class="'+(q.o.el.disabled?'off':'')+'"/>';
      if(dd>R*0.7)lines+='<line x1="'+q.ax.toFixed(1)+'" y1="'+q.ay.toFixed(1)+'" x2="'+q.x.toFixed(1)+'" y2="'+q.y.toFixed(1)+'"/>'}}
  // o nome da casa fica sempre visível, menos quando outro pino selecionado está perto (evita nomes encavalados)
  const hm=MP.pins[Carreira.dados.casa],sl=MP.sel&&MP.pins[MP.sel];
  if(hm)hm.el.classList.toggle('nolbl',!!(sl&&sl!==hm&&Math.hypot(sl.sx-hm.sx,sl.sy-hm.sy)<170));
  const ov=$('mapLines');ov.setAttribute('viewBox','0 0 '+MP.vw+' '+MP.vh);ov.innerHTML=lines;
  $('mapPins').style.setProperty('--r',R*2+'px');
  const mc=$('mapCard');mc.style.setProperty('--top',MP.topH+'px');mc.style.setProperty('--pw',MP.panelW+'px');
}

// ----- painel de informações
function bars(n){n=Math.max(0,Math.min(5,Math.round(+n||0)));let s='';for(let i=0;i<5;i++)s+='<i class="'+(i<n?'on':'')+'"></i>';return s}
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function selectPico(id,fromPin){
  const p=picoPorId(id);if(!p)return;MP.sel=id;MP.selT=performance.now();
  for(const k in MP.pins)MP.pins[k].el.classList.toggle('sel',k===id);
  const pn=$('mapPanel'),c=$('mapInfo');c.innerHTML='';
  const st=Carreira.temCasa()?Carreira.status(id):null;
  const tag=el('div','mpTag '+(MP.modo==='casa'?'st-opcao':'st-'+st));
  tag.textContent=MP.modo==='casa'?(p.casa?'Pode ser sua casa':'Ainda não'):({casa:'Sua casa',livre:'Liberado',ct:'Etapa do CT',trancado:'Trancado'})[st];
  if(p.wsl)tag.append(el('span','mpCt','CT #'+(p.wsl.ordem||'?')));
  c.append(tag,el('h2','',p.nome),el('p','mpLocal',localTxt(p)));
  const evAt=MP.modo!=='casa'&&temCAR()&&Carreira.temCasa()?CAR.eventoNoPico(id):null;
  const evs=MP.modo!=='casa'&&temCAR()&&Carreira.temCasa()?CAR.eventosNoPico(id):[];
  for(const ev of evs.slice(0,2)){const w=el('div','mpEvt'+(ev===evAt?' agora':ev.estado==='feito'?' feito':''));
    w.append(el('span','mpEvtK',ev===evAt?'Evento: agora':ev.estado==='feito'?'Evento: feito':'Evento: mais tarde na temporada'),el('b','',ev.nome));
    const pr=el('div','mpEvtR');ev.rodadas.forEach((r,i)=>pr.append(el('i',i<ev.rodada||(ev.estado==='feito'&&ev.col===1)?'ok':ev===evAt&&i===ev.rodada?'agora':'',r)));
    if(ev.rodadas.length>1)w.append(pr);
    if(ev.estado==='feito'&&ev.col)w.append(el('span','mpEvtRes',ev.col===1?(typeof G==='function'?G('Campeão','Campeã'):'Campeão'):ev.col+'º lugar'+(ev.pts?' · '+ev.pts+' pts':'')));
    c.append(w)}
  const chips=el('div','mpChips');
  for(const t of[TXT.tipo[p.tipo]||p.tipo,TXT.fundo[p.fundo]?TXT.fundo[p.fundo][0].toUpperCase()+TXT.fundo[p.fundo].slice(1):p.fundo,TXT.lado[p.lado]||p.lado,p.piscina?'Piscina de ondas':null].filter(Boolean))chips.append(el('span','',t));
  c.append(chips);
  const g=el('div','mpGrid');
  const row=(k,v)=>{const r=el('div','mpRow');r.append(el('span','',k));const b=el('b');if(typeof v==='string')b.textContent=v;else b.append(v);r.append(b);g.append(r)};
  if(tamanhoTxt(p))row('Tamanho',tamanhoTxt(p));
  for(const[k,n]of[['Força',p.forca],['Tubo',p.tubo],['Velocidade',p.velocidade]]){const s=el('span','mpBar');s.innerHTML=bars(n);row(k,s)}
  if(p.agua)row('Água',TXT.agua[p.agua]||p.agua);
  c.append(g);
  if(p.wsl){const w=el('div','mpWsl');w.append(el('b','','Etapa '+(p.wsl.ordem||'?')+' do CT da WSL'),el('span','',[p.wsl.evento,p.wsl.datas].filter(Boolean).join(' · ')));c.append(w)}
  if(p.descricao)c.append(el('p','mpDesc',p.descricao));
  if(p.dica){const d=el('p','mpDica');d.append(el('b','','Dica: '),document.createTextNode(p.dica));c.append(d)}
  const bt=Carreira.dados.baterias[id]||0,me=Carreira.dados.melhores[id];
  if(MP.modo!=='casa'&&bt)c.append(el('p','muted',bt+(bt>1?' baterias':' bateria')+' aqui'+(me!=null?' · melhor soma '+(+me).toFixed(2):'')));
  // botões de ação: evento (competir) · treino livre · simular etapa
  const a=$('bPicoAcao'),nota=$('mapNota'),bl=$('bPicoLivre'),bs=$('bPicoSim');nota.textContent='';
  if(bl)bl.style.display='none';if(bs)bs.style.display='none';
  const ob=MP.modo!=='casa'&&temCAR()&&Carreira.temCasa()?CAR.objetivo():null,obP=ob&&ob.pico?picoPorId(ob.pico):null;
  if(MP.modo==='casa'){a.disabled=!p.casa;a.lastChild.textContent='Escolher como casa';
    nota.textContent=p.casa?'Sua carreira começa aqui, em 2025, aos 10 anos: é o pico onde você nasceu e cresceu.':'Esse pico não dá pra ser casa. Escolha um com o ícone de casinha.'}
  else if(evAt){a.disabled=false;a.lastChild.textContent=evAt.rodadas.length>1?'Competir: '+evAt.rodadas[evAt.rodada]:'Surfar a '+evAt.rodadas[0].toLowerCase();
    nota.textContent='Objetivo: '+ob.titulo+'.';
    if(bl&&Carreira.isUnlocked(id))bl.style.display='';
    if(bs&&CAR.podeSimular(evAt))bs.style.display=''}
  else if(Carreira.isUnlocked(id)){a.disabled=false;a.lastChild.textContent='Treino livre aqui';
    nota.textContent=obP?'Treino livre (vale pros desafios do Véio). Próximo evento: '+obP.nome+'.':''}
  else{a.disabled=true;a.lastChild.textContent='Trancado';
    const era=Carreira.dados.era;
    nota.textContent=p.wsl?(era==='tour'?'Etapa do Tour.':'Entre no Tour (top 8 da Série de Acesso) pra competir aqui.'):era==='grom'?'Pódio no Estadual: o patrocinador banca uma viagem pros picos perto de você.':'Os circuitos e as viagens do patrocinador vão te trazer aqui.'}
  pn.classList.add('on');pn.scrollTop=0;
  ensureVisible(id);
}
function deselect(){MP.sel=null;$('mapPanel').classList.remove('on');for(const k in MP.pins)MP.pins[k].el.classList.remove('sel');MP.dirty=true}
function focusAcao(){const a=$('bPicoAcao');if(!a.disabled)a.focus({preventScroll:true})}
function focusPin(id){const o=MP.pins[id];if(o&&!o.el.disabled){o.el.focus({preventScroll:true});selectPico(id,true);return true}return false}

// ----- abrir o mapa
function mapaHeader(){
  const casa=Carreira.casa();
  if(MP.modo==='casa'){$('mapTitle').textContent='Onde você cresceu?';$('mapSub').textContent='Escolha seu pico de casa: onde você nasceu e aprendeu a surfar.';}
  else{$('mapTitle').textContent='Mapa dos picos';
    const d=Carreira.dados;let s='Casa: '+(casa?casa.nome:'?');
    if(temCAR()&&d.era&&d.era!=='fim')s+=' · '+d.ano+' · '+(d.ano-2015)+' anos · '+((ERAS.find(e=>e.id===d.era)||{}).nome||'');
    $('mapSub').textContent=s}
  if(temCAR())CAR.mapaObjetivo();
  $('bMapTroca').style.display=MP.modo==='casa'?'none':'';MP.trocar=0;$('bMapTroca').textContent='Trocar casa';
  $('mapCard').classList.toggle('modoCasa',MP.modo==='casa');
}
function abrirMapa(modo){
  Carreira.carregar();
  $('mapToast').classList.remove('on');MP.toastT=0;
  // fim de temporada / escolha final pendente: resolve isso antes do mapa (guia o jogador)
  if(!modo&&temCAR()&&Carreira.temCasa()&&CAR.pendencia())return;
  MP.modo=modo||(Carreira.temCasa()?'normal':'casa');
  buildMap();refreshPins();mapaHeader();
  show('cMapa');document.body.classList.add('inmenu');
  MP.fitDone=false;fitView();
  let alvo;
  if(MP.modo==='casa'){const op=listaPicos().filter(p=>p.casa);alvo=(op.find(p=>/brasil/i.test(p.pais||''))||op[0]||{}).id}
  else alvo=(temCAR()&&CAR.objetivo().pico)||Carreira.dados.ultimo||Carreira.dados.casa;
  if(!alvo||!focusPin(alvo)){deselect();$('bMapBack').focus({preventScroll:true})}
  // começa com um zoom leve na região do pico em foco
  measure();
  if(MP.modo==='casa'){fitLivre()}
  else if(alvo&&MP.pins[alvo])centrar(alvo,MP.small?2.2:2);
  const nv=Carreira.dados.novidade;
  if(MP.modo==='normal'&&nv){
    if(nv.tipo==='migrou')toast('Carreira nova!','Agora tem eras, campeonatos e objetivos. Seus picos liberados continuam.');
    else if(nv.ids){const nomes=nv.ids.map(id=>(picoPorId(id)||{}).nome).filter(Boolean);
      toast(nv.motivo||'Viagem do patrocinador!',nomes.length?'Liberou: '+nomes.join(', '):'Novos picos liberados')}
    Carreira.dados.novidade=null;Carreira.salvar()}
}
function toast(a,b){const t=$('mapToast');t.innerHTML='';t.append(el('b','',a),el('span','',b||''));t.classList.add('on');MP.toastT=5}
function surfarAqui(id){
  const p=picoPorId(id);if(!p||!Carreira.isUnlocked(id))return false;
  if(temCAR())CAR.ctx=null;
  PICO_ATUAL=p;window.PICO_ATUAL=p;Carreira.dados.ultimo=id;Carreira.salvar();
  hudPico();startHeat();return true;
}
function hudPico(){const w=$('hSpotW');if(!w)return;w.style.display=PICO_ATUAL?'':'none';$('hSpot').textContent=PICO_ATUAL?PICO_ATUAL.nome:''}
function acaoPico(){
  const id=MP.sel;if(!id)return;
  if(MP.modo==='casa'){if(Carreira.setCasa(id)){const p=picoPorId(id);MP.modo='normal';refreshPins();mapaHeader();focusPin(id);centrar(id,MP.small?2.2:2);
    if(temCAR())CAR.prologo();else toast('Bem-vindo a '+p.nome+'!','Esse é seu pico de casa. Bora surfar?')}}
  else if(temCAR()&&CAR.eventoNoPico(id))CAR.competir(id);
  else surfarAqui(id);
}
function mapaVoltar(){
  const ae=document.activeElement;
  if(ae&&$('mapPanel').contains(ae)&&MP.sel&&focusPin(MP.sel))return;
  toMenu();
}
function trocarCasa(){
  if(!MP.trocar){MP.trocar=1;$('bMapTroca').textContent='Apaga o progresso. De novo pra confirmar';return}
  Carreira.reset();abrirMapa('casa');
}

// ----- navegação (direcional, analógico, teclado)
function mapaNav(dx,dy){
  const card=$('cMapa'),cur=document.activeElement&&card.contains(document.activeElement)?document.activeElement:null;
  const pins=Object.values(MP.pins).filter(o=>!o.el.disabled);
  const isPin=cur&&cur.classList.contains('pin');
  const pick=(cands,ax,ay)=>{let best=null,bs=1e9;for(const c of cands){const vx=c.x-ax,vy=c.y-ay,al=vx*dx+vy*dy;if(al<=4)continue;const off=Math.abs(vx*dy-vy*dx);const s=al+off*2.2;if(s<bs){bs=s;best=c}}return best};
  const pinC=pins.map(o=>({e:o.el,x:o.sx,y:o.sy,id:o.p.id}));
  const btnC=[...card.querySelectorAll('button:not(.pin)')].filter(e=>e.offsetParent&&!e.disabled).map(e=>{const r=e.getBoundingClientRect(),v=$('mapVp').getBoundingClientRect();return{e,x:r.left-v.left+r.width/2,y:r.top-v.top+r.height/2}});
  if(!cur){if(MP.sel&&focusPin(MP.sel))return;pinC[0]&&focusPin(pinC[0].id);return}
  let ax,ay;if(isPin){const o=MP.pins[cur.dataset.id];ax=o.sx;ay=o.sy}else{const c=btnC.find(c=>c.e===cur);if(c){ax=c.x;ay=c.y}else{ax=MP.vw/2;ay=MP.vh/2}}
  let b=pick(isPin?pinC:btnC,ax,ay);
  if(!b&&isPin){ // sem pino nessa direção: → vai pro botão do painel, ↑ pra barra de cima
    const ac=$('bPicoAcao');
    if(dx>0&&$('mapPanel').classList.contains('on')&&!ac.disabled){ac.focus({preventScroll:true});return}
    if(dy<0){let bb=null,bd=1e9;for(const c of btnC){if($('mapTop').contains(c.e)){const d=Math.abs(c.x-ax);if(d<bd){bd=d;bb=c}}}b=bb}
  }
  else if(!b)b=pick(pinC,ax,ay);
  if(!b&&!isPin&&MP.sel){focusPin(MP.sel);return}
  if(!b)return;
  if(b.id)focusPin(b.id);else b.e.focus({preventScroll:true});
}
// controle: B volta, analógico esquerdo navega, analógico direito arrasta o mapa, LB/RB zoom, LT/RT rolam o painel
function mapaPad(dt){
  const g=typeof GP!=='undefined'&&GP.on?GP.pad:null;
  if(!g){MP.pPrev=[];return}
  const bp=i=>!!(g.buttons[i]&&g.buttons[i].pressed);
  const now=[bp(1),bp(4),bp(5),bp(6),bp(7)];const ed=i=>now[i]&&!MP.pPrev[i];
  if(ed(0))mapaVoltar();
  if(ed(1))zoomBtn(1/1.6);if(ed(2))zoomBtn(1.6);
  MP.pPrev=now;
  // LT/RT rolam o texto do painel
  const tv=i=>g.buttons[i]?g.buttons[i].value||(g.buttons[i].pressed?1:0):0,sc=tv(7)-tv(6);
  if(Math.abs(sc)>0.1)$('mapInfo').scrollTop+=sc*700*dt;
  const ax=g.axes[0]||0,ay=g.axes[1]||0,m=Math.hypot(ax,ay);
  if(m>0.6){const dir=Math.abs(ax)>Math.abs(ay)?(ax>0?'r':'l'):(ay>0?'d':'u');
    if(dir!==MP.stickDir){MP.stickDir=dir;MP.stickT=0.38;step(dir)}else{MP.stickT-=dt;if(MP.stickT<=0){MP.stickT=0.17;step(dir)}}}
  else if(m<0.35)MP.stickDir=null;
  const rx=g.axes[2]||0,ry=g.axes[3]||0;
  if(Math.hypot(rx,ry)>0.25){const k=kOf(MP.T);MP.T.x+=rx*650*dt/k;MP.T.y+=ry*650*dt/k;clampV(MP.T);MP.V.x=MP.T.x;MP.V.y=MP.T.y;MP.dirty=true}
  function step(d){mapaNav(d==='r'?1:d==='l'?-1:0,d==='d'?1:d==='u'?-1:0)}
}
document.addEventListener('keydown',e=>{
  if(!$('cMapa').classList.contains('on'))return;
  const k=e.key,ae=document.activeElement;
  const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(dirs[k]){e.preventDefault();e.stopPropagation();mapaNav(...dirs[k]);return}
  if(k==='Enter'||k===' '){e.preventDefault();e.stopPropagation();if(ae&&ae.tagName==='BUTTON'&&$('cMapa').contains(ae))ae.click();else if(MP.sel)focusPin(MP.sel);return}
  if(k==='Escape'||k==='Backspace'){e.preventDefault();e.stopPropagation();mapaVoltar();return}
  if(k==='+'||k==='='){zoomBtn(1.5)}else if(k==='-'||k==='_'){zoomBtn(1/1.5)}
});

// ----- ligações com o resto do jogo
$('bPicoAcao').addEventListener('click',acaoPico);
$('bMapBack').addEventListener('click',()=>toMenu());
$('bZoomIn').addEventListener('click',()=>zoomBtn(1.6));
$('bZoomOut').addEventListener('click',()=>zoomBtn(1/1.6));
$('bMapTroca').addEventListener('click',trocarCasa);
$('bHeatMapa').addEventListener('click',()=>abrirMapa());
$('bPicoLivre')&&$('bPicoLivre').addEventListener('click',()=>{if(MP.sel)surfarAqui(MP.sel)});
$('bPicoSim')&&$('bPicoSim').addEventListener('click',()=>{if(!temCAR())return;const ev=CAR.simularEvento();if(ev)CAR.resultadoEvento(ev)});
// "Nova bateria" no cartão de resultado: num evento vira "Próxima bateria"/"Ver resultado" (captura: jogo.js não roda)
$('bAgain').parentNode.addEventListener('click',e=>{if(e.target.closest('#bAgain')&&temCAR()&&CAR.acaoBateria()){e.stopPropagation();e.preventDefault()}},true);
// "Jogar" do menu principal abre o mapa (captura: impede o início direto da bateria em jogo.js)
$('bStart').parentNode.addEventListener('click',e=>{if(e.target.closest('#bStart')){e.stopPropagation();e.preventDefault();abrirMapa()}},true);
// fim de bateria: conta pra carreira e mostra o progresso no cartão de resultado
if(typeof finishHeat==='function'){
  const _finishHeat=finishHeat;
  finishHeat=function(){
    const sc=(heat&&heat.scores||[]).slice(),riv=heat?heat.rival:0;
    const top=[...sc].sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0);
    const r=_finishHeat.apply(this,arguments);
    try{if(PICO_ATUAL&&sc.length>=3)Carreira.registrarBateria(PICO_ATUAL.id,top,top>riv)}catch(e){}
    try{if(temCAR()&&sc.length>=3)CAR.fimBateria({scores:sc,top,rival:riv,venceu:top>riv,pico:PICO_ATUAL&&PICO_ATUAL.id})}catch(e){console.warn('carreira: fim da bateria',e)}
    heatCarreira();return r};
}
function heatCarreira(){const h=$('hCar');if(!h)return;h.textContent='';h.className='hCar';
  if(!PICO_ATUAL||!Carreira.dados.casa)return;
  if(temCAR()){CAR.cartaoBateria(h);return}
  h.textContent=PICO_ATUAL.nome+' · '+(Carreira.dados.baterias[PICO_ATUAL.id]||0)+' baterias aqui';
}
// texto do pico de casa no menu principal
function menuCasa(){const e=$('mHome');if(!e)return;Carreira.carregar();const c=Carreira.casa();
  e.textContent=c?'Casa: '+c.nome+' · '+localTxt(c):'Comece escolhendo seu pico de casa no mapa.';
  if(temCAR())CAR.menuObjetivo()}
