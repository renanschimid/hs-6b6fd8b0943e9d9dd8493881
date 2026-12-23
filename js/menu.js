// Tela de criação, menu principal, navegação com controle e o loop principal.
// ----- tela de criação
const TABS={
  'Corpo':[['genero','Categoria','chip',GENEROS,GENEROS.map(g=>g[1])],['skin','Tom de pele','sw',SKINS],['h','Altura','chip',HEIGHTS]],
  'Rosto':[['eye','Cor dos olhos','sw',EYES],['olhar','Olhar','chip',OLHARES.map(n=>[n])],['brow','Sobrancelha','sw',HAIRC],['beard','Barba','chip',BARBAS3D.map(x=>[x[0]]),BARBAS3D.map(x=>x[1])],['beardC','Cor da barba','sw',HAIRC]],
  'Cabelo':[['hairS','Estilo','chip',CABELOS3D.map(x=>[x[0]]),CABELOS3D.map(x=>x[1])],['hairC','Cor','sw',HAIRC],['mecha','Mechas','chip',MECHAS.map(m=>[m[0]])]],
  'Roupa':[['out','Modelo','chip',OUTFITS.map(n=>[n])],['c1','Cor principal','sw',CLOTH],['c2','Cor do detalhe','sw',CLOTH],['gorro','Na cabeça','chip',GORROS.map(n=>[n])]],
  'Prancha':[['board','Modelo','board',BOARDS],['fins','Quilhas','chip',FINS.map(f=>[f.n])],['bc','Pintura','paint',BOARDC],['ades','Adesivo','chip',ADESIVOS.map(n=>[n])]]};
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
// enquanto o atleta 3D, a pele e os cabelos não chegam, o quadro mostra só "Carregando" (classe 'carregando'); o boneco 2D antigo ficou pra quem não tem 3D (sem placa, erro, ou RET.max ms de espera)
const RET={ok:false,max:20000};
function retCarregou(){if(RET.ok)return true;const n=performance.now(),e=C3.retEsp;if(!e)return false;if(n-e<8000){for(const k in _txA){const im=_txA[k].image;if(!im||!im.width)return false}if(!C3.cabelos||Object.keys(C3.cabelos).length<6)return false}return RET.ok=true}
function drawPreview(pcv){const cx=pcv.parentNode,tem3d=typeof retrato3d==='function'&&!C3.semRetrato&&!C3.falhou&&!C3.semPlaca;
  if(tem3d&&retrato3d(pcv)){cx.classList.toggle('carregando',!retCarregou());return}
  if(tem3d&&(RET.ok||performance.now()<RET.max)){if(!RET.ok)cx.classList.add('carregando');return}
  cx.classList.remove('carregando');const pctx=pcv.getContext('2d');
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
const PAUSA={on:false,tela:'menu',t:0,pad:[],suja:false};   // o cartão de pausa (funções mais abaixo)
let LV_VOLTA=false;   // true = a personalização foi aberta pelo jogo livre e volta pra ele
function lvPico(){return LIVRE.pico&&typeof PICOS!=='undefined'?PICOS.find(p=>p.id===LIVRE.pico)||null:null}
// curta: a linha dos botões da lista, sem o tipo de fundo (que aparece no resumo ao lado), pra caber numa linha só no celular
function lvDesc(p,curta){if(!p)return curta?'direita · 6 pés':'Beach break · direita · 6 pés';const z=Array.isArray(p.tamanho)?p.tamanho:[6,6];return(curta?'':(LV_TIPO[p.tipo]||'Beach break')+' · ')+(LV_LADO[p.lado]||'direita')+' · '+z[0]+' a '+(z[1]||z[0])+' pés'}
function renderLivre(){
  const L=$('lvLista');L.innerHTML='';
  const tit=x=>{const h=document.createElement('h3');h.textContent=x;L.appendChild(h)};
  const add=p=>{const b=document.createElement('button');b.className='opt';b.dataset.id=p?p.id:'';
    const n=document.createElement('b');n.textContent=p?p.nome:'Onda padrão';const s=document.createElement('small');s.textContent=lvDesc(p,true);b.append(n,s);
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
function toMenu(){if(PAUSA.on){pausaTela('menu');return}   // "Como jogar" aberto pela pausa volta pra pausa
  if(typeof livreSai==='function')livreSai();LV_VOLTA=false;$('mName').textContent=BD().n+' ('+BD().fin+') · '+OUTFITS[CH.out]+' · '+HAIRS[CH.hairS];if(typeof menuCasa==='function')menuCasa();show('cStart')}
$('bDone').addEventListener('click',()=>{if(LV_VOLTA){LV_VOLTA=false;abrirLivre()}else toMenu()});
$('bHelp').addEventListener('click',()=>{ajudaTxt();show('cHelp')});
$('bInv').addEventListener('click',ajudaTxt);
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

// "Como jogar": as frases que dependem do ajuste de inverter
function ajudaTxt(){const sobe=CTRL.inv?'baixo':'cima',desce=CTRL.inv?'cima':'baixo';for(const e of document.querySelectorAll('.jSobe'))e.textContent=sobe;for(const e of document.querySelectorAll('.jDesce'))e.textContent=desce}
ajudaTxt();

// ----- pausa: botão no canto, Esc, P ou Start. O modo do jogo (mode) não muda: o laço só deixa de andar o relógio (update, PC.tick) e de desenhar, então tudo volta exatamente de onde parou.
function pausaPode(){return!PAUSA.on&&!PC.fim&&(mode==='play'||mode==='pico')&&!document.querySelector('.card.on')&&!(typeof FALA!=='undefined'&&FALA.on)}
// larga dedo, teclas e gestos pela metade: nada do que foi apertado antes ou durante a pausa vale na volta
function pausaSolta(){ptr.on=false;for(const k in keys)keys[k]=false;FL.h.length=0;FL.p=null;remTap=false;PC.down=PC.desl=null}
function pausaAbre(){if(!pausaPode())return;PAUSA.on=true;PAUSA.t=performance.now();pausaSolta();document.body.classList.add('pausado');pausaRot();pausaTela('menu')}
function pausaFecha(){if(!PAUSA.on)return;PAUSA.on=false;pausaSolta();$('cPausa').classList.remove('on');$('cHelp').classList.remove('on');document.body.classList.remove('pausado');const a=document.activeElement;if(a&&a.blur)a.blur();last=_tPrev=performance.now()}
// menu = o cartão; sair = aviso de que a bateria da carreira se perde; ajuda = "Como jogar" por cima (não passa por show(), que tiraria o jogador do pico)
function pausaTela(q){PAUSA.tela=q;if(q==='ajuda')ajudaTxt();$('cHelp').classList.toggle('on',q==='ajuda');$('cPausa').classList.toggle('on',q!=='ajuda');$('pzMenu').hidden=q!=='menu';$('pzSair').hidden=q!=='sair';
  const b=$(q==='ajuda'?'bHelpBack':q==='sair'?'bPzFica':'bPzVai');b.focus({preventScroll:true})}
function pausaRot(){$('bPzSens').textContent=$('bSensM').textContent;$('bPzInv').textContent=$('bInv').textContent;$('bPzCam').textContent='Câmera: '+(CTRL.cam<0.9?'perto':'longe');
  $('bPzSair').textContent=LIVRE.on?'Sair do pico':typeof PICO_ATUAL!=='undefined'&&PICO_ATUAL?'Sair pro mapa':'Sair pro menu'}
function pausaSair(certeza){if(!certeza&&typeof CAR!=='undefined'&&CAR.ctx&&!LIVRE.on){const n=heat.scores.length;$('pzTxt').textContent='A bateria será descartada'+(n?(n===1?' e a onda que você já pegou não conta':' e as '+n+' ondas que você já pegou não contam'):'')+'. Pra competir, você começa ela de novo pelo mapa.';pausaTela('sair');return}
  pausaFecha();PC.sair()}
function pausaVolta(){if(PAUSA.tela==='menu')pausaFecha();else pausaTela('menu')}
$('bPausa').addEventListener('pointerup',e=>{e.preventDefault();pausaAbre()});   // pointerup e não click: com o outro dedo na tela o celular não manda click
$('bPausa').addEventListener('click',pausaAbre);
$('cPausa').addEventListener('click',e=>{if(e.isTrusted&&e.detail&&performance.now()-PAUSA.t<350){e.stopPropagation();e.preventDefault()}},true);   // o click do mesmo toque que abriu a pausa não aperta nada no cartão
$('bPzVai').addEventListener('click',pausaFecha);
$('bPzFica').addEventListener('click',pausaFecha);
$('bPzAj').addEventListener('click',()=>pausaTela('ajuda'));
$('bPzSair').addEventListener('click',()=>pausaSair(false));
$('bPzLarga').addEventListener('click',()=>pausaSair(true));
for(const[a,b]of[['bPzSens','bSens'],['bPzInv','bInv'],['bPzCam','bCam']])$(a).addEventListener('click',()=>{$(b).click();pausaRot()});
document.addEventListener('keydown',e=>{const k=e.key.toLowerCase();
  if(!PAUSA.on){if((k==='escape'||k==='p')&&!e.repeat&&pausaPode()){e.preventDefault();e.stopPropagation();pausaAbre()}return}
  e.stopPropagation();const d={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[k];
  if(d){e.preventDefault();navPad(...d)}
  else if(k==='enter'||k===' '){e.preventDefault();if(e.repeat)return;const c=document.querySelector('.card.on'),a=document.activeElement;if(a&&a.tagName==='BUTTON'&&c.contains(a))a.click();else pausaFecha()}
  else if(k==='escape'&&!e.repeat){e.preventDefault();pausaVolta()}else if(k==='p'&&!e.repeat)pausaFecha()},true);
// controle: Start pausa (com o cartão aberto, o pollPad de jogo.js já aperta "Continuar" no Start) e B volta. era, tela: como a pausa estava antes do pollPad deste quadro
function pausaPad(era,tela){const g=GP.on?GP.pad:null,s=[9,1].map(i=>!!(g&&g.buttons[i]&&g.buttons[i].pressed)),a=PAUSA.pad;PAUSA.pad=s;
  if(s[0]&&!a[0]&&!era)pausaAbre();else if(s[1]&&!a[1]&&era&&PAUSA.on&&PAUSA.tela===tela)pausaVolta()}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!PC.auto)pausaAbre()});   // saiu do app ou trocou de aba: pausa sozinho
addEventListener('resize',()=>{PAUSA.suja=true});

// ----- dicas no celular: uma de cada vez, na hora em que servem, só nas DIC.max primeiras vezes de cada uma (guardado em 'haoleDicas'). As do pico ficam em pico.js (pcDica).
const DIC={n:{},max:3,on:'',t:0,folga:0,vez:null,ja:{},dedo:matchMedia('(pointer:coarse)')};try{DIC.n=JSON.parse(localStorage.getItem('haoleDicas')||'{}')||{}}catch(e){}
function dicaQual(){const jaVirou=(DIC.n.virar||0)>=2;
  if(P.state==='remada')return P.perde?null:['anel','Toque quando chegar no verde'];
  if(P.state!=='ride'||P.fim)return null;const d=P.x-curlX,v=(t-(P.t0||0))/TS;
  if(P.frente)return['frente','Vire de volta pra onda'];
  if(P.inTube&&arm.tube>0.15*TS)return['tubo','No tubo: arrastos curtos, no meio da parede'];
  if(!jaVirou||!DIC.ja.virar&&(DIC.n.virar||0)<DIC.max)return v>1?['virar','Deslize pra '+(CTRL.inv?'baixo':'cima')+': sobe. Pra '+(CTRL.inv?'cima':'baixo')+': desce']:null;
  if(v>3&&P.y<TROUGH-FACE*0.35&&P.s>AIR_S*KV&&Math.sin(P.th)<-0.1)return['aereo','Arrasto rápido pra '+(CTRL.inv?'baixo':'cima')+' e solte: aéreo'];
  if(v>3&&d>FACE*2.2)return['freio','Longe da espuma: arraste pra trás pra frear'];return null}
function dicaTick(dt){const e=$('dica');if(mode!=='play'||PC.auto||!P||!DIC.dedo.matches){if(DIC.on){DIC.on='';e.classList.remove('on')}return}
  if(DIC.vez!==P){DIC.vez=P;DIC.ja={}}
  const q=dicaQual(),urg=q&&(q[0]==='frente'||q[0]==='tubo');DIC.t-=dt;DIC.folga-=dt;
  if(DIC.on&&(DIC.t<=0||P.state==='wipe'||DIC.on==='anel'&&P.state!=='remada'||urg&&q[0]!==DIC.on)){DIC.on='';DIC.folga=2;e.classList.remove('on')}
  if(DIC.on||!q||DIC.folga>0&&!urg||DIC.ja[q[0]]||(DIC.n[q[0]]||0)>=DIC.max)return;
  DIC.on=q[0];DIC.ja[q[0]]=1;DIC.t=q[0]==='anel'?6:2.6;DIC.n[q[0]]=(DIC.n[q[0]]||0)+1;try{localStorage.setItem('haoleDicas',JSON.stringify(DIC.n))}catch(x){}
  e.textContent=q[1];e.classList.add('on')}

// ----- loop
let last=performance.now();
function loop(now){
  const dt=Math.min(0.033,(now-last)/1000);last=now;const era=PAUSA.on,tela=PAUSA.tela;pollPad();pausaPad(era,tela);
  if(PAUSA.on){if(PAUSA.suja){PAUSA.suja=false;_tPrev=performance.now()-1;draw()}requestAnimationFrame(loop);return}   // parado de verdade: o mar, o surfista e a imagem. Só redesenha se a tela mudar de tamanho
  PAUSA.suja=false;if(mode==='play')update(dt*TS);else if(mode==='pico')PC.tick(dt*TS);else{t+=dt*0.5;curlX+=0}
  if(!P){P={x:300,y:TROUGH-60,th:0.3,s:0,state:'ride',tr:0,vx:0,vy:0};camX=0;curlX=-200}
  dicaTick(dt);draw();if($('cChar').classList.contains('on'))drawPreview(pcv);if($('cStart').classList.contains('on'))drawPreview(mcv);if(typeof mapaTick==='function'&&$('cMapa').classList.contains('on'))mapaTick(dt);if(typeof carreiraTick==='function')carreiraTick(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
