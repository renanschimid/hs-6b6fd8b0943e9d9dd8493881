// Tela de criação, menu principal, navegação com controle e o loop principal.
// ----- tela de criação
const TABS={
  'Corpo':[['genero','Categoria','chip',GENEROS,GENEROS.map(g=>g[1])],['skin','Tom de pele','sw',SKINS],['h','Altura','chip',HEIGHTS]],
  'Rosto':[['eye','Cor dos olhos','sw',EYES],['brow','Sobrancelha','sw',HAIRC],['beard','Barba','chip',BARBAS3D.map(x=>[x[0]]),BARBAS3D.map(x=>x[1])],['beardC','Cor da barba','sw',HAIRC]],
  'Cabelo':[['hairS','Estilo','chip',CABELOS3D.map(x=>[x[0]]),CABELOS3D.map(x=>x[1])],['hairC','Cor','sw',HAIRC]],
  'Roupa':[['out','Modelo','chip',OUTFITS.map(n=>[n])],['c1','Cor principal','sw',CLOTH],['c2','Cor do detalhe','sw',CLOTH]],
  'Prancha':[['board','Modelo','board',BOARDS],['fins','Quilhas','chip',FINS.map(f=>[f.n])],['bc','Pintura','paint',BOARDC]]};
let tab='Corpo';
function renderChar(){
  const tb=$('chTabs');tb.innerHTML='';
  for(const k of Object.keys(TABS)){const b=document.createElement('button');b.className='tab opt';b.textContent=k;b.setAttribute('aria-pressed',k===tab);b.addEventListener('click',()=>{tab=k;renderChar();focusFirst()});tb.appendChild(b)}
  const pn=$('chPanel');pn.innerHTML='';
  for(const[key,label,type,vals,valor]of TABS[tab]){   // valor: lista de valores salvos (senão salva o índice)
    const h=document.createElement('h3');h.textContent=label;pn.appendChild(h);
    const row=document.createElement('div');row.className='opts '+type;
    vals.forEach((v,i)=>{const b=document.createElement('button');b.className='opt';b.setAttribute('aria-pressed',CH[key]===(valor?valor[i]:i));
      if(type==='sw'){b.style.background=v[0];b.title=v[1];b.setAttribute('aria-label',v[1])}
      else if(type==='paint'){b.style.background='linear-gradient(90deg,'+v[1]+' 0 30%,'+v[0]+' 30% 70%,'+v[2]+' 70%)';b.setAttribute('aria-label','Pintura '+(i+1))}
      else if(type==='board'){b.innerHTML='<b></b><small></small>'+[['Velocidade','v'],['Manobra','m'],['Estabilidade','e'],['Flutuação','f'],['Aéreo','a'],['Tubo','t']].map(([s,k])=>'<span class="st"><span>'+s+'</span><i style="width:calc((100% - 92px)*'+(v[k]/10)+')"></i></span>').join('')+'<span class="st"><span>Onda ideal</span>'+v.ideal[0]+' a '+v.ideal[1]+' pés</span>';b.querySelector('b').textContent=v.n;b.querySelector('small').textContent=v.d}
      else b.textContent=v[0];
      b.addEventListener('click',()=>{CH[key]=valor?valor[i]:i;saveChar();if(key==='genero'&&typeof CAR!=='undefined'&&CAR.checarCategoria)CAR.checarCategoria();renderChar();const n=row.children[i]||row.children[0];$('chPanel').querySelectorAll('.opts')[[...pn.querySelectorAll('.opts')].indexOf(row)]&&0;setTimeout(()=>{const r=[...$('chPanel').querySelectorAll('.opts')].find(x=>x.dataset.k===key);r&&r.children[i].focus({preventScroll:true})},0)});
      row.appendChild(b)});
    row.dataset.k=key;
    const sel=TABS[tab].find(x=>x[0]===key);const nm=document.createElement('p');nm.className='muted cur';const cv0=vals[CH[key]];nm.textContent=type==='sw'?cv0[1]:'';if(nm.textContent)h.appendChild(Object.assign(document.createElement('span'),{textContent:' · '+cv0[1],className:'cur'}));
    pn.appendChild(row);
  }
}
function focusFirst(){const b=$('chPanel').querySelector('.opt');b&&b.focus({preventScroll:true})}
function randomChar(){const r=n=>Math.floor(Math.random()*n);
  CH.skin=r(SKINS.length);CH.eye=r(EYES.length);CH.hairS=r(HAIRS.length);CH.hairC=r(7);CH.brow=CH.hairC;CH.beardC=CH.hairC;CH.beard=Math.random()<0.5?0:r(BEARDS.length);
  CH.h=r(HEIGHTS.length);CH.body=r(BODIES.length);CH.out=r(OUTFITS.length);CH.c1=r(CLOTH.length);CH.c2=r(CLOTH.length);CH.board=r(BOARDS.length);CH.fins=r(FINS.length);CH.bc=r(BOARDC.length);saveChar();renderChar()}
const pcv=$('chCv'),mcv=$('mCv');
function drawPreview(pcv){if(typeof retrato3d==='function'&&!C3.semRetrato&&retrato3d(pcv))return;const pctx=pcv.getContext('2d');
  const r=pcv.getBoundingClientRect();if(!r.width)return;
  const d=Math.min(window.devicePixelRatio||1,2);if(pcv.width!==Math.round(r.width*d)||pcv.height!==Math.round(r.height*d)){pcv.width=Math.round(r.width*d);pcv.height=Math.round(r.height*d)}
  const old=ctx;ctx=pctx;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,pcv.width,pcv.height);
  const sc=Math.min(pcv.width/(BD().len*2+30),pcv.height/112);
  ctx.setTransform(sc,0,0,sc,pcv.width/2,pcv.height*0.9);
  ctx.fillStyle='rgba(6,50,79,.18)';ctx.beginPath();ctx.ellipse(0,6,BD().len+6,5,0,0,7);ctx.fill();
  const bob=Math.sin(t*2)*1.2;ctx.translate(0,bob);
  drawBoard();
  const b=BD();rider(3+Math.sin(t*2)*1.5,0.05,0,false,[{x:-b.feet-1,y:-1},{x:b.feet,y:-1}]);
  ctx=old;
}
// ----- jogo livre (tela #cLivre): qualquer pico, mar e tempestade à escolha. O estado e as regras ficam em LIVRE (jogo.js).
const LV_TIPO={reef:'Reef break',beach:'Beach break',point:'Point break'},LV_LADO={direita:'direita',esquerda:'esquerda',ambas:'direita e esquerda'};
let LV_VOLTA=false;   // true = a personalização foi aberta pelo jogo livre e volta pra ele
function lvPico(){return LIVRE.pico&&typeof PICOS!=='undefined'?PICOS.find(p=>p.id===LIVRE.pico)||null:null}
function lvDesc(p){if(!p)return'Beach break · direita · 6 pés';const z=Array.isArray(p.tamanho)?p.tamanho:[6,6];return(LV_TIPO[p.tipo]||'Beach break')+' · '+(LV_LADO[p.lado]||'direita')+' · '+z[0]+' a '+(z[1]||z[0])+' pés'}
function renderLivre(){
  const L=$('lvLista');L.innerHTML='';
  const tit=x=>{const h=document.createElement('h3');h.textContent=x;L.appendChild(h)};
  const add=p=>{const b=document.createElement('button');b.className='opt';b.dataset.id=p?p.id:'';
    const n=document.createElement('b');n.textContent=p?p.nome:'Onda padrão';const s=document.createElement('small');s.textContent=lvDesc(p);b.append(n,s);
    b.addEventListener('click',()=>{LIVRE.pico=p?p.id:null;livreSalva();lvAtualiza()});L.appendChild(b)};
  tit('Sem pico');add(null);
  // todos os picos do jogo, liberados, agrupados por país (Brasil primeiro, o resto em ordem alfabética)
  const g=new Map();for(const p of(typeof PICOS!=='undefined'?PICOS:[])){if(!g.has(p.pais))g.set(p.pais,[]);g.get(p.pais).push(p)}
  const ord=[...g.keys()].sort((a,b)=>(b==='Brasil')-(a==='Brasil')||String(a).localeCompare(String(b),'pt'));
  for(const k of ord){tit(k);for(const p of g.get(k))add(p)}
  const M=$('lvMar');M.innerHTML='';
  [['Sorteado',-1]].concat(MARES.map((m,i)=>[m.n,i])).forEach(([n,i])=>{const b=document.createElement('button');b.className='opt';b.textContent=n;b.dataset.i=i;
    b.addEventListener('click',()=>{LIVRE.mar=i;livreSalva();lvAtualiza()});M.appendChild(b)});
  lvAtualiza()}
// acerta o que está marcado (pico, mar, tempestade) e o resumo, sem refazer a lista (não perde a rolagem nem o foco)
function lvAtualiza(){const p=lvPico(),id=p?p.id:'';if(!p)LIVRE.pico=null;
  for(const b of $('lvLista').querySelectorAll('.opt'))b.setAttribute('aria-pressed',b.dataset.id===id);
  for(const b of $('lvMar').querySelectorAll('.opt'))b.setAttribute('aria-pressed',+b.dataset.i===LIVRE.mar);
  const pool=!!(p&&p.piscina);$('lvMar').classList.toggle('off',LIVRE.storm||pool);
  const s=$('bLvStorm');s.textContent='Tempestade: '+(LIVRE.storm?'ligada':'desligada');s.setAttribute('aria-pressed',LIVRE.storm);s.classList.toggle('lig',LIVRE.storm);
  $('lvNome').textContent=p?p.nome:'Onda padrão';
  $('lvPais').textContent=p?[p.local,p.pais].filter(Boolean).join(' · '):'A onda de 6 pés do treino';$('lvInfo').textContent=lvDesc(p);
  $('lvNota').textContent=pool?'Piscina: a onda é sempre igual.':LIVRE.storm?'Onda perfeita: grande, oca, limpa, sem fechar.':LIVRE.mar<0?'Mar sorteado a cada sessão.':''}
function abrirLivre(){renderLivre();show('cLivre');const b=$('lvLista').querySelector('.opt[aria-pressed=true]')||$('bLvGo');b.focus({preventScroll:true});b.scrollIntoView({block:'center'})}
$('bLivre').addEventListener('click',abrirLivre);
$('bLvStorm').addEventListener('click',()=>{LIVRE.storm=!LIVRE.storm;livreSalva();lvAtualiza()});
$('bLvGo').addEventListener('click',()=>startLivre());
$('bLvChar').addEventListener('click',()=>{LV_VOLTA=true;renderChar();show('cChar');focusFirst()});
$('bLvBack').addEventListener('click',()=>toMenu());
$('bWaveLivre').addEventListener('click',abrirLivre);
$('bChar').addEventListener('click',()=>{renderChar();show('cChar');focusFirst()});
$('bRand').addEventListener('click',randomChar);
function toMenu(){if(typeof livreSai==='function')livreSai();LV_VOLTA=false;$('mName').textContent=BD().n+' ('+BD().fin+') · '+OUTFITS[CH.out]+' · '+HAIRS[CH.hairS];if(typeof menuCasa==='function')menuCasa();show('cStart')}
$('bDone').addEventListener('click',()=>{if(LV_VOLTA){LV_VOLTA=false;abrirLivre()}else toMenu()});
$('bHelp').addEventListener('click',()=>show('cHelp'));
$('bHelpBack').addEventListener('click',toMenu);
$('bMenu').addEventListener('click',toMenu);
toMenu();
// navegação com o controle (direcional)
function navPad(dx,dy){
  const card=document.querySelector('.card.on');if(!card)return;
  if(card.id==='cMapa'&&typeof mapaNav==='function'){mapaNav(dx,dy);return}   // mapa: navega entre os pinos (mapa.js)
  const els=[...card.querySelectorAll('button')].filter(e=>e.offsetParent&&!e.disabled);
  const cur=document.activeElement&&card.contains(document.activeElement)?document.activeElement:null;
  if(!cur){els[0]&&els[0].focus();return}
  const a=cur.getBoundingClientRect(),ax=a.left+a.width/2,ay=a.top+a.height/2;let best=null,bs=1e9;
  for(const e of els){if(e===cur)continue;const b=e.getBoundingClientRect(),bx=b.left+b.width/2,by=b.top+b.height/2,vx=bx-ax,vy=by-ay;
    const along=vx*dx+vy*dy;if(along<=4)continue;const off=Math.abs(vx*dy-vy*dx);const sc=along+off*2.5;if(sc<bs){bs=sc;best=e}}
  if(best){best.focus();best.scrollIntoView({block:'nearest'})}
}

// ----- loop
let last=performance.now();
function loop(now){
  const dt=Math.min(0.033,(now-last)/1000);last=now;pollPad();
  if(mode==='play')update(dt*TS);else if(mode==='pico')PC.tick(dt*TS);else{t+=dt*0.5;curlX+=0}
  if(!P){P={x:300,y:TROUGH-60,th:0.3,s:0,state:'ride',tr:0,vx:0,vy:0};camX=0;curlX=-200}
  draw();if($('cChar').classList.contains('on'))drawPreview(pcv);if($('cStart').classList.contains('on'))drawPreview(mcv);if(typeof mapaTick==='function'&&$('cMapa').classList.contains('on'))mapaTick(dt);if(typeof carreiraTick==='function')carreiraTick(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
