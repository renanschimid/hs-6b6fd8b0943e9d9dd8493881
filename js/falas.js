// Haole Simulator 3D · personagens do jogo (fichas), busto 3D e caixa de fala. Agente M (design de personagem).
// PROTÓTIPO pro dono opinar: ainda NÃO está ligado na carreira.
// ELENCO REAL (elenco.js): surfistas de verdade também têm ficha e busto, pelo id 'e_'+id do ELENCO (ex.: 'e_gabriel_medina'). A ficha deles tem SÓ FATOS
// e a fala é sempre uma das neutras de ELENCO_FALAS: falar() troca qualquer outro texto por um cumprimento, e quem já morreu não fala.
// Uso:  falar([{quem:'ikaika_pohaku',texto:'...'},{quem:'jett_callahan',texto:'...',lado:'dir'}],aoTerminar)
//   quem: id de PERSONAGENS (os mesmos ids de rivais.js). Sem personagem conhecido, a caixa aparece sem busto (dá pra passar nome:'Narrador').
//   Avança com toque, clique, espaço, Enter ou botão A. Esc ou botão B pula a conversa. aoTerminar é chamado uma vez, no fim.
// Os três personagens são ORIGINAIS do jogo (rivais.js já é uma lista de rivais fictícios): nenhum retrata surfista real, e não há marca nem logo de verdade.
// ch: a personalização no mesmo formato do CH do jogador (personagem.js). É ela que veste o atleta 3D, tanto no busto quanto no boneco da gameplay.
const PERSONAGENS={
  ikaika_pohaku:{id:'ikaika_pohaku',nome:'Ikaika Nāone',apelido:'Pōhaku',pais:'Havaí',origem:'Haleiwa, Havaí',base:'goofy',
    estilo:'Tubo pesado e linha funda. Zero firula.',
    perso:'Orgulhoso e protetor do North Shore. Fala baixo, olha firme e respeita quem respeita o pico.',
    visual:'Pele morena escura, cabelo preto comprido, barba cheia, corpo forte. Bermudão preto dos locais, sem estampa.',
    grito:'#E8261C',pose:'cruzado',
    ch:{genero:'m',skin:5,eye:0,hairS:10,hairC:0,brow:0,beard:5,beardC:0,h:3,body:4,out:1,c1:0,c2:1,board:6,bc:5,fins:1},
    exemplo:['Aqui é Haleiwa, haole. A fila começa lá atrás. Bem lá atrás.','Respeita o pico que o pico te respeita. Remou na minha onda, a conversa é outra.']},
  jett_callahan:{id:'jett_callahan',nome:'Jett Callahan',apelido:'O Herdeiro',pais:'Austrália',origem:'Snapper Rocks, Austrália',base:'regular',
    estilo:'Força e linha. Borda cravada, tudo pensado pra câmera.',
    perso:'Arrogante, herdeiro de uma marca de surfwear. Tem equipe de filmagem desde moleque e nunca pediu desculpa na vida.',
    visual:'Pele clara queimada de sol, cabelo loiro liso, olho azul, sem barba. Lycra rosa de patrocínio e bermuda branca.',
    grito:'#FF2E88',pose:'cintura',
    ch:{genero:'m',skin:2,eye:5,hairS:8,hairC:5,brow:4,beard:0,beardC:5,h:3,body:3,out:3,c1:12,c2:14,board:1,bc:3,fins:0},
    exemplo:['Prancha bonita. Meu pai fabrica umas melhores, mas valeu a tentativa.','Te vejo na final. Quer dizer, eu vou estar lá. Você eu já não sei.']},
  davi_caramujo:{id:'davi_caramujo',nome:'Davi Nascimento',apelido:'Caramujo',pais:'Brasil',origem:'Saquarema, Brasil',base:'goofy',
    estilo:'Tubo e força. Entra fundo e sai quieto.',
    perso:'Calado e teimoso, filho de pescador. Fala pouco, rema muito e jura que vocês dois vão pro tour juntos.',
    visual:'Pele morena, cabelo cacheado castanho queimado de sal, sem barba. Bermuda verde surrada com lateral amarela.',
    grito:'#FFD60A',pose:'prancha',
    ch:{genero:'m',skin:4,eye:1,hairS:12,hairC:1,brow:0,beard:0,beardC:1,h:2,body:3,out:0,c1:5,c2:6,board:1,bc:4,fins:1},
    exemplo:['Itaúna tá quebrando desde as cinco. Tu chegou às oito.','Relaxa. A gente vai pro tour junto. Mas a primeira da série é minha.']}};
const PERS_ORDEM=['ikaika_pohaku','jett_callahan','davi_caramujo'];
const FALA={on:false,fila:[],i:0,n:0,t0:0,ult:0,cb:null,foco:null,quadro:0,pad:null,rodando:false,p:null,pintou:false,vel:42};
const PERS={on:false,fotos:{},pronto:false,tent:0,aba:'historia',reais:['john_john_florence','stephanie_gilmore','gabriel_medina'],pais:'Brasil',fichas:{}};
const TEM_ELENCO=typeof ELENCO!=='undefined'&&typeof elencoFicha==='function';
// ficha de quem fala ou aparece: personagem inventado (PERSONAGENS) ou surfista real do elenco ('e_'+id), este só com fatos
function persDe(id){if(PERSONAGENS[id])return PERSONAGENS[id];if(!TEM_ELENCO||!id)return null;const k=String(id).replace(/^e_/,'');
  if(!(k in PERS.fichas))PERS.fichas[k]=elencoFicha(k);return PERS.fichas[k]}
const flEl=id=>document.getElementById(id);
// como a ficha vira o boneco: lê os nomes das opções direto das tabelas de personagem.js
function persDesc(p){const c=p.ch,n=(T,i)=>T[i]?(Array.isArray(T[i])?T[i][1]:T[i]):'';
  return 'pele '+n(SKINS,c.skin).toLowerCase()+', cabelo '+HAIRS[c.hairS].toLowerCase()+' '+n(HAIRC,c.hairC).toLowerCase()+(c.beard>0?', com barba':', sem barba')+', olho '+n(EYES,c.eye).toLowerCase()+
    '. '+OUTFITS[c.out]+' ('+n(CLOTH,c.c1).toLowerCase()+' e '+n(CLOTH,c.c2).toLowerCase()+'). '+BOARDS[c.board].n+' '+FINS[c.fins].n.toLowerCase()+'.'}
// desenha o personagem num quadro: o busto (padrão) ou o corpo inteiro na prancha ({modo:'corpo'})
function persBusto(pcv,id,o){const p=persDe(id);if(!p||typeof bustoDesenha!=='function')return false;
  const ok=bustoDesenha(pcv,p.ch,Object.assign({pose:p.pose,cor:p.grito},o||{}));
  // o boneco em cima da prancha é regular (pé esquerdo na frente); quem é goofy sai espelhado, com o pé direito na frente
  if(ok&&o&&o.modo==='corpo'&&p.base==='goofy'){const c=document.createElement('canvas');c.width=pcv.width;c.height=pcv.height;c.getContext('2d').drawImage(pcv,0,0);
    const x=pcv.getContext('2d');x.save();x.setTransform(-1,0,0,1,pcv.width,0);x.clearRect(0,0,pcv.width,pcv.height);x.drawImage(c,0,0);x.restore()}
  return ok}

// ----- caixa de fala
function falar(lista,aoTerminar){const el=flEl('fala');
  lista=(lista||[]).filter(f=>f&&f.texto).map(f=>{const p=persDe(f.quem);if(!p||!p.real)return f;if(p.falecido)return null;
    return ELENCO_NEUTRAS.has(f.texto)?f:Object.assign({},f,{texto:ELENCO_FALAS.cumprimento[0]})}).filter(Boolean);
  if(!el||!lista.length){if(aoTerminar)aoTerminar();return}
  FALA.fila=lista;FALA.i=0;FALA.cb=aoTerminar||null;
  if(!FALA.on){FALA.foco=document.activeElement;FALA.on=true;el.classList.add('on');document.body.classList.add('mFala');try{el.focus({preventScroll:true})}catch(e){}}
  falaMostra();falaLiga()}
function falaMostra(){const f=FALA.fila[FALA.i],p=persDe(f.quem)||null,el=flEl('fala');
  FALA.p=p;FALA.n=0;FALA.t0=performance.now();FALA.quadro=0;FALA.pintou=false;
  el.style.setProperty('--fc',p?p.grito:'#EDE6D6');el.classList.toggle('dir',f.lado==='dir');el.classList.toggle('semBusto',!p);el.classList.remove('fim');
  const nm=p?(p.apelido||p.nome):(f.nome||'');flEl('flNome').textContent=nm;flEl('flQuem').textContent=p?(p.real?p.pais:(p.apelido?p.nome+' · ':'')+p.origem):'';
  flEl('flNomeW').style.display=nm?'':'none';flEl('flConta').textContent=FALA.fila.length>1?(FALA.i+1)+'/'+FALA.fila.length:'';
  const c=flEl('flCv');c.getContext('2d').clearRect(0,0,c.width,c.height);falaTexto()}
// o texto inteiro já ocupa o lugar dele (a parte que falta fica invisível): a caixa não muda de tamanho enquanto as letras aparecem
function falaTexto(){const f=FALA.fila[FALA.i];if(!f)return;flEl('flA').textContent=f.texto.slice(0,FALA.n);flEl('flB').textContent=f.texto.slice(FALA.n);flEl('fala').classList.toggle('fim',FALA.n>=f.texto.length)}
function falaAvanca(){if(!FALA.on)return;const n=performance.now();if(n-FALA.ult<110)return;FALA.ult=n;
  const f=FALA.fila[FALA.i];if(FALA.n<f.texto.length){FALA.n=f.texto.length;falaTexto();return}   // primeiro toque: mostra o texto todo
  if(++FALA.i<FALA.fila.length){falaMostra();return}falaFecha()}
function falaPula(){if(FALA.on)falaFecha()}
function falaFecha(){const cb=FALA.cb,a=FALA.foco;FALA.on=false;FALA.cb=null;FALA.fila=[];FALA.foco=null;FALA.p=null;
  flEl('fala').classList.remove('on');document.body.classList.remove('mFala');
  if(a&&a.focus&&document.contains(a))try{a.focus({preventScroll:true})}catch(e){}
  if(cb)try{cb()}catch(e){console.warn('falar: aoTerminar',e)}}
function falaLiga(){if(FALA.rodando)return;FALA.rodando=true;requestAnimationFrame(falaTick)}
function falaTick(now){if(!FALA.on&&!PERS.on){FALA.rodando=false;FALA.pad=null;return}
  requestAnimationFrame(falaTick);falaPad();
  if(PERS.on&&!PERS.pronto&&!FALA.on&&now-PERS.tent>250){PERS.tent=now;persFotos()}
  if(!FALA.on)return;
  const f=FALA.fila[FALA.i],falta=FALA.n<f.texto.length;
  if(falta){const n=Math.min(f.texto.length,Math.floor((now-FALA.t0)/1000*FALA.vel));if(n>FALA.n){FALA.n=n;falaTexto()}}
  // busto: 12 quadros por segundo, como os rabiscos do guia de marca. Mexe a cabeça enquanto o texto aparece
  if(FALA.p&&now-FALA.quadro>83){FALA.quadro=now;const c=flEl('flCv'),r=c.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2),W=Math.round(r.width*d),H=Math.round(r.height*d);
    if(W>8&&H>8){if(c.width!==W||c.height!==H){c.width=W;c.height=H;FALA.pintou=false}
      if(persBusto(c,FALA.p.id,{t:now/1000,fala:falta?1:0}))FALA.pintou=true;
      else if(!FALA.pintou){const ft=PERS.fotos[FALA.p.id];if(ft){c.getContext('2d').drawImage(ft,0,0,W,H);FALA.pintou=true}}}}}   // sem 3D na hora (jogando, sem placa): usa a foto guardada, se houver
// controle: A avança (ou aperta o botão em foco na tela de teste), B pula ou volta, direcional troca o foco
function falaPad(){let g=null;try{for(const p of navigator.getGamepads?navigator.getGamepads():[])if(p&&p.connected){g=p;break}}catch(e){}
  if(!g){FALA.pad=null;return}
  const b=i=>!!(g.buttons[i]&&g.buttons[i].pressed),ax=g.axes[0]||0,ay=g.axes[1]||0,ag=[b(0),b(1),b(14)||b(12)||ax<-0.6||ay<-0.6,b(15)||b(13)||ax>0.6||ay>0.6],an=FALA.pad||ag;FALA.pad=ag;
  const ap=i=>ag[i]&&!an[i];
  if(FALA.on){if(ap(0))falaAvanca();else if(ap(1))falaPula()}
  else if(PERS.on){if(ap(0)){const a=document.activeElement;if(a&&a.tagName==='BUTTON'&&flEl('pers').contains(a))a.click()}else if(ap(1))persFecha();else if(ap(2))persFoco(-1);else if(ap(3))persFoco(1)}}
// Enquanto a fala ou a tela de teste estão abertas, o menu de baixo não pode receber nada: o jogo aperta o botão do menu sozinho
// quando alguém usa espaço, Enter ou o botão A (jogo.js), então esses cliques são barrados aqui, antes de chegarem no botão.
document.addEventListener('click',e=>{if(!FALA.on&&!PERS.on)return;
  if(FALA.on){e.stopImmediatePropagation();e.preventDefault();if(e.isTrusted)falaAvanca();return}
  if(!(e.target&&e.target.closest&&e.target.closest('#pers'))){e.stopImmediatePropagation();e.preventDefault()}},true);
addEventListener('keydown',e=>{if(!FALA.on&&!PERS.on)return;const k=e.key;
  if(FALA.on){e.stopImmediatePropagation();if(k===' '||k==='Enter'||k==='ArrowRight'){e.preventDefault();if(!e.repeat)falaAvanca()}else if(k==='Escape'){e.preventDefault();falaPula()}return}
  e.stopImmediatePropagation();
  if(k==='Escape'){e.preventDefault();persFecha()}else if(k.indexOf('Arrow')===0){e.preventDefault();persFoco(k==='ArrowLeft'||k==='ArrowUp'?-1:1)}},true);

// ----- tela de teste "Personagens": aba "História" (as 3 fichas inventadas) e aba "Elenco real" (3 exemplos de surfistas de verdade, só com fatos,
// mais a lista de todos os nomes por país: tocar num nome põe a ficha dele no primeiro cartão). Cada ficha tem o busto de fala e o boneco da gameplay.
function persEl(pai,tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;pai.appendChild(e);return e}
function persCartao(L,id){const p=persDe(id);if(!p)return;const add=persEl,a=add(L,'article','psCard'+(p.real?' real':''));a.style.setProperty('--fc',p.grito);
  const ft=add(a,'div','psFoto');
  for(const[modo,w,h,leg]of[['busto',344,400,'fala'],['corpo',500,400,'gameplay']]){const q=add(ft,'div','psQ '+modo),c=add(q,'canvas');c.width=w;c.height=h;c.dataset.id=id;c.dataset.modo=modo;add(q,'span','psLeg',leg)}
  const inf=add(a,'div','psInfo');
  if(p.real){add(inf,'h3','',p.nome);add(inf,'p','psNome',[p.pais,p.apelidoReal?'conhecido como '+p.apelidoReal:'',p.falecido?'em memória':''].filter(Boolean).join(' · '));
    for(const[r,t]of p.linhas.concat([['No jogo',persDesc(p)+(p.visual==='aprox'?' Aparência aproximada pelas opções do boneco.':' Boneco padrão: aparência ainda não revisada.')]])){const l=add(inf,'p','psLin');add(l,'b','',r+': ');l.appendChild(document.createTextNode(t))}
    if(!p.falecido)add(inf,'button','alt','Ver o cumprimento').addEventListener('click',()=>falar(p.exemplo.map(t=>({quem:id,texto:t}))));return}
  add(inf,'h3','',p.apelido||p.nome);add(inf,'p','psNome',p.nome+' · '+p.origem+' · '+p.base);
  for(const[r,t]of[['Surfe',p.estilo],['Jeito',p.perso],['Visual',p.visual],['No jogo',persDesc(p)]]){const l=add(inf,'p','psLin');add(l,'b','',r+': ');l.appendChild(document.createTextNode(t))}
  add(inf,'button','alt','Ouvir a fala').addEventListener('click',()=>falar(p.exemplo.map(t=>({quem:id,texto:t}))))}
// lista do elenco inteiro por país (só nomes): o país escolhido abre os nomes dele
function persListaReal(L){const add=persEl,box=add(L,'section','psTodos'),porPais={};
  for(const e of ELENCO){const k=elencoPais(e);(porPais[k]=porPais[k]||[]).push(e)}
  const paises=Object.keys(porPais).sort((a,b)=>porPais[b].length-porPais[a].length);if(!porPais[PERS.pais])PERS.pais=paises[0];
  add(box,'h4','','Elenco real: '+ELENCO.length+' surfistas de '+paises.length+' países. Toque num nome pra ver a ficha.');
  const chips=add(box,'div','psPaises');
  for(const k of paises){const b=add(chips,'button','psChip'+(k===PERS.pais?' on':''),(k==='EUA (Havaí)'?'Havaí':k)+' '+porPais[k].length);b.type='button';b.addEventListener('click',()=>{PERS.pais=k;persPinta('psChip')})}
  const nomes=add(box,'div','psNomes');
  for(const e of porPais[PERS.pais].slice().sort((a,b)=>b.nivel-a.nivel||a.nome.localeCompare(b.nome))){const b=add(nomes,'button','psNomeB'+(PERS.reais.indexOf(e.id)>=0?' on':''),e.nome+(e.falecido?' †':''));b.type='button';b.dataset.id=e.id;
    b.addEventListener('click',()=>{PERS.reais=[e.id].concat(PERS.reais.filter(x=>x!==e.id)).slice(0,3);persPinta('psNomeB',e.id);flEl('psLista').scrollTop=0})}
  add(box,'p','psAviso','Uso pessoal. Só fatos públicos conferidos (campo vazio = não confirmado). Sem frase, história nem personalidade inventada. † em memória: aparece só na ficha, não entra em bateria.')}
// (re)desenha a aba atual. foco: classe do botão que deve ficar em foco depois (e o id do surfista, se for um nome)
function persPinta(foco,fid){const L=flEl('psLista');if(!L)return;L.textContent='';PERS.pronto=false;const real=PERS.aba==='real'&&TEM_ELENCO;
  for(const id of real?PERS.reais.map(x=>'e_'+x):PERS_ORDEM)persCartao(L,id);
  if(real)persListaReal(L);
  const tp=flEl('pers').querySelector('.psTopo p');if(tp)tp.textContent=real?'Esboço 2: surfistas reais, só com fatos públicos. Aparência aproximada pelas opções do boneco, sem marca nem foto.':'Esboço 1: três rivais da carreira com busto de fala e boneco da gameplay. Todos inventados.';
  flEl('bPersTodos').textContent=real?'Ver os cumprimentos':'Ouvir os três';
  for(const b of document.querySelectorAll('#psAbas button'))b.classList.toggle('on',b.dataset.aba===(real?'real':'historia'));
  if(foco){const b=[...L.querySelectorAll('.'+foco)].find(x=>fid?x.dataset.id===fid:x.classList.contains('on'));if(b)b.focus({preventScroll:true})}}
function persAba(a){PERS.aba=a;persPinta()}
function persMonta(){const L=flEl('psLista');if(!L)return;
  if(TEM_ELENCO&&!flEl('psAbas')){const st=document.createElement('style');   // o estilo das abas e da lista fica aqui pra não mexer no index.html
    st.textContent='#psAbas{display:flex;gap:8px;flex:none}#psAbas button{width:auto;margin:0;min-height:38px;padding:5px 16px;font:800 13px/1 var(--info);letter-spacing:.06em;text-transform:uppercase;background:var(--es);color:var(--nk);border:3px solid var(--nk);box-shadow:3px 3px 0 var(--nk);cursor:pointer}#psAbas button.on{background:var(--am)}'+
      '.psCard.real h3{font-size:clamp(18px,2.1vw,26px)}.psTodos{grid-column:1/-1;background:var(--es);border:3px solid var(--nk);box-shadow:5px 5px 0 var(--nk);padding:10px 12px}.psTodos h4{margin:0 0 8px;font:800 14px/1.2 var(--info)}'+
      '.psPaises,.psNomes{display:flex;flex-wrap:wrap;gap:6px}.psNomes{margin-top:10px}.psChip,.psNomeB{width:auto;margin:0;min-height:34px;padding:4px 10px;font:600 13px/1 var(--info);background:var(--pp);color:var(--nk);border:2px solid var(--nk);cursor:pointer;box-shadow:none}'+
      '.psChip.on{background:var(--nk);color:var(--pp)}.psNomeB{background:#fff}.psNomeB.on{background:var(--am)}.psAviso{margin:10px 0 0;font:400 12.5px/1.3 var(--zine)}';
    document.head.appendChild(st);
    const ab=document.createElement('div');ab.id='psAbas';L.parentNode.insertBefore(ab,L);
    for(const[a,t]of[['historia','História (inventados)'],['real','Elenco real']]){const b=persEl(ab,'button','',t);b.type='button';b.dataset.aba=a;b.addEventListener('click',()=>persAba(a))}}
  if(!L.children.length)persPinta()}
// tira as fotos das fichas uma vez (cada personagem remonta o atleta 3D, então não dá pra animar os três ao mesmo tempo)
function persFotos(){let falta=0;
  for(const c of document.querySelectorAll('#psLista canvas')){if(c.dataset.ok)continue;
    if(persBusto(c,c.dataset.id,{modo:c.dataset.modo,t:0.6})){c.dataset.ok='1';if(c.dataset.modo==='busto')PERS.fotos[c.dataset.id]=c}else{falta++;break}}
  if(!falta)PERS.pronto=true;return PERS.pronto}
function persFoco(d){const bs=[...flEl('pers').querySelectorAll('button')].filter(b=>b.offsetParent),i=bs.indexOf(document.activeElement),b=bs[(i<0?0:i+d+bs.length)%bs.length];if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'})}}
function persAbre(){const el=flEl('pers');if(!el)return;persMonta();PERS.on=true;el.classList.add('on');document.body.classList.add('mPers');flEl('bPersTodos').focus({preventScroll:true});falaLiga()}
function persFecha(){PERS.on=false;flEl('pers').classList.remove('on');document.body.classList.remove('mPers');const b=flEl('bPers');if(b)b.focus({preventScroll:true})}
// conversa de exemplo com os três, alternando o lado do busto
function persCena(){if(PERS.aba==='real'&&TEM_ELENCO){falar(PERS.reais.map((id,i)=>({quem:'e_'+id,texto:ELENCO_FALAS[['cumprimento','boa','final'][i%3]][0],lado:i%2?'dir':''})));return}
  falar([{quem:'ikaika_pohaku',texto:PERSONAGENS.ikaika_pohaku.exemplo[0]},{quem:'jett_callahan',texto:PERSONAGENS.jett_callahan.exemplo[0],lado:'dir'},
  {quem:'davi_caramujo',texto:PERSONAGENS.davi_caramujo.exemplo[0]},{quem:'jett_callahan',texto:PERSONAGENS.jett_callahan.exemplo[1],lado:'dir'},{quem:'ikaika_pohaku',texto:PERSONAGENS.ikaika_pohaku.exemplo[1]},
  {quem:'davi_caramujo',texto:PERSONAGENS.davi_caramujo.exemplo[1]}])}
// botão discreto no menu principal (criado aqui pra não mexer no menu.js): fica no fim do cartão, então o controle também chega nele
(function(){const c=flEl('cStart');if(!c||!flEl('pers')||!flEl('fala'))return;
  const b=document.createElement('button');b.id='bPers';b.type='button';b.textContent='Personagens (teste)';b.addEventListener('click',persAbre);c.appendChild(b);
  flEl('bPersVolta').addEventListener('click',persFecha);flEl('bPersTodos').addEventListener('click',persCena)})();

// ----- folha de apresentação: os 3 personagens lado a lado num canvas (busto de fala, ficha e boneco da gameplay). Devolve o canvas.
function persQuebra(x,txt,larg){const out=[];let l='';for(const w of String(txt).split(' ')){const t=l?l+' '+w:w;if(l&&x.measureText(t).width>larg){out.push(l);l=w}else l=t}if(l)out.push(l);return out}
async function persFolha(cfg){cfg=cfg||{};const real=!!cfg.real&&TEM_ELENCO,ordem=cfg.ids||(real?PERS.reais.map(x=>'e_'+x):PERS_ORDEM),TIT=real?'ELENCO REAL':'PERSONAGENS';
  try{await Promise.all(["400 60px Anton","400 30px 'Permanent Marker'","400 22px 'Special Elite'","800 18px Archivo","600 18px Archivo"].map(f=>document.fonts.load(f,'PŌHAKU Nāone ção')))}catch(e){}
  for(let i=0;i<120&&!(typeof bustoPronto==='function'&&bustoPronto());i++)await new Promise(r=>setTimeout(r,250));
  const W=1800,HM=1900,fo=document.createElement('canvas');fo.width=W;fo.height=HM;const x=fo.getContext('2d'),NK='#0D0D0F',PP='#EDE6D6',ES='#F7F4EC';
  const pontos=(x0,y0,w,h,cor,passo,r)=>{x.fillStyle=cor;for(let j=0,yy=y0+passo/2;yy<y0+h;yy+=passo,j++)for(let xx=x0+passo/2+(j%2?passo/2:0);xx<x0+w;xx+=passo){x.beginPath();x.arc(xx,yy,r,0,7);x.fill()}};
  const fita=(cx,cy,ang,w)=>{x.save();x.translate(cx,cy);x.rotate(ang);x.fillStyle='rgba(237,230,214,.86)';x.fillRect(-w/2,-17,w,34);x.strokeStyle='rgba(13,13,15,.22)';x.lineWidth=2;x.setLineDash([3,4]);x.beginPath();x.moveTo(-w/2,-17);x.lineTo(-w/2,17);x.moveTo(w/2,-17);x.lineTo(w/2,17);x.stroke();x.restore()};
  x.fillStyle=PP;x.fillRect(0,0,W,HM);pontos(0,0,W,HM,'rgba(13,13,15,.12)',9,1.1);
  // título, no estilo do logo: letra gorda inclinada com sombra sólida, e a tarja de máquina de escrever
  x.save();x.translate(48,118);x.transform(1,0,-0.19,1,0,0);x.font="400 112px Anton,Impact,sans-serif";x.lineJoin='round';x.fillStyle=NK;x.strokeStyle=NK;x.lineWidth=12;x.strokeText(TIT,9,9);x.fillText(TIT,9,9);
  x.strokeText(TIT,0,0);x.fillStyle='#FFD60A';x.fillText(TIT,0,0);x.restore();
  x.save();x.translate(690,84);x.rotate(-0.02);x.fillStyle=NK;x.fillRect(0,-34,760,48);x.fillStyle=PP;x.font="400 26px 'Special Elite','Courier New',monospace";x.fillText(real?'ESBOÇO 2 · SURFISTAS REAIS · SÓ FATOS PÚBLICOS':'ESBOÇO 1 · BUSTO DE FALA + BONECO DA GAMEPLAY',18,0);x.restore();
  x.save();x.translate(1490,72);x.rotate(0.07);x.fillStyle='#E8261C';x.font="400 34px 'Permanent Marker',cursive";x.fillText(real?'gente de verdade!':'todos inventados!',0,0);x.restore();
  const tmpB=document.createElement('canvas');tmpB.width=473;tmpB.height=550;const tmpC=document.createElement('canvas');tmpC.width=540;tmpC.height=330;
  const cw=560,erros=[],fimY=[];
  for(let i=0;i<ordem.length;i++){const id=ordem[i],p=persDe(id),cx=38+i*582,ang=[-0.022,0.014,-0.012][i%3];
    // foto: painel na cor do personagem com retícula, colado torto com fita; o busto estoura pra fora por cima
    x.save();x.translate(cx+cw/2,410);x.rotate(ang);x.fillStyle=NK;x.fillRect(-252,-192,520,404);x.fillStyle=p.grito;x.fillRect(-260,-200,520,404);pontos(-260,-200,520,404,'rgba(13,13,15,.2)',16,3.2);x.strokeStyle=NK;x.lineWidth=6;x.strokeRect(-260,-200,520,404);x.restore();
    fita(cx+cw/2+(i%2?-150:140),212,ang+(i%2?-0.1:0.12),150);
    let ok=false;for(let k=0;k<60&&!(ok=persBusto(tmpB,id,{t:0.6,traco:5}));k++)await new Promise(r=>setTimeout(r,250));
    if(ok)x.drawImage(tmpB,cx+cw/2-236,66);else erros.push('busto '+id);
    // etiqueta do lugar
    x.save();x.translate(cx+38,238);x.rotate(-0.09);x.font="400 30px Anton,Impact,sans-serif";const lw=x.measureText(p.pais.toUpperCase()).width;x.fillStyle=NK;x.fillRect(-8,-30,lw+36,46);x.fillStyle=ES;x.fillRect(-12,-34,lw+36,46);x.strokeStyle=NK;x.lineWidth=4;x.strokeRect(-12,-34,lw+36,46);x.fillStyle=NK;x.fillText(p.pais.toUpperCase(),6,2);x.restore();
    // nome: tarja preta por cima do corte do busto
    x.save();x.translate(cx+cw/2,640);x.rotate(-ang*0.8);x.fillStyle=NK;x.fillRect(-270,-40,540,74);x.fillStyle=PP;x.font="400 58px Anton,Impact,sans-serif";const nm=(p.apelido||p.nome).toUpperCase();for(let fs=58;fs>30&&x.measureText(nm).width>(real?350:420);){fs-=2;x.font="400 "+fs+"px Anton,Impact,sans-serif"}x.fillText(nm,-252,20);
    const nw=x.measureText(nm).width;x.font="400 21px 'Special Elite','Courier New',monospace";const sob=506-nw-18,l1=real?p.pais:p.nome,l2=real?(p.base?'base '+p.base:''):p.origem,ow=Math.max(x.measureText(l1).width,x.measureText(l2).width);if(ow>sob)x.font="400 "+Math.floor(21*sob/ow)+"px 'Special Elite','Courier New',monospace";
    x.fillText(l1,-252+nw+18,-2);x.fillStyle=p.grito==='#E8261C'?'#FF6A5E':p.grito;x.fillText(l2,-252+nw+18,22);x.restore();
    // fala de exemplo: bilhete colado
    let y=706;x.font="400 22px 'Special Elite','Courier New',monospace";const fl=persQuebra(x,'"'+p.exemplo[0]+'"'+(real?' (fala neutra, igual pra todos)':''),cw-60);
    x.save();x.translate(cx+cw/2,y+fl.length*15+12);x.rotate(ang*0.5);x.fillStyle=NK;x.fillRect(-cw/2+16,-fl.length*15-12,cw-20,fl.length*30+26);x.fillStyle=ES;x.fillRect(-cw/2+10,-fl.length*15-18,cw-20,fl.length*30+26);x.strokeStyle=NK;x.lineWidth=4;x.strokeRect(-cw/2+10,-fl.length*15-18,cw-20,fl.length*30+26);
    x.fillStyle=NK;fl.forEach((l,k)=>x.fillText(l,-cw/2+28,-fl.length*15+12+k*30));x.restore();y+=fl.length*30+52;
    // ficha
    for(const[r,t]of real?p.linhas.map(l=>[l[0].toUpperCase(),l[1]]):[['ORIGEM',p.origem+' · base '+p.base],['SURFE',p.estilo],['JEITO',p.perso],['VISUAL',p.visual]]){
      x.font="800 17px Archivo,system-ui,sans-serif";x.fillStyle=NK;const rw=x.measureText(r).width;x.fillRect(cx+8,y-17,rw+14,23);x.fillStyle=PP;x.fillText(r,cx+15,y);
      x.font="400 21px 'Special Elite','Courier New',monospace";x.fillStyle=NK;const ls=persQuebra(x,t,cw-20);ls.forEach((l,k)=>x.fillText(l,cx+10,y+31+k*27));y+=31+ls.length*27+12}
    fimY[i]=y}
  // boneco da gameplay: o mesmo atleta, em cima da prancha, num quadro de mar (todos na mesma altura, abaixo da ficha mais comprida)
  const by=Math.max.apply(null,fimY)+78,bh=250;let H=by+bh+40;
  for(let i=0;i<ordem.length;i++){const id=ordem[i],p=persDe(id),cx=38+i*582,ang=[-0.022,0.014,-0.012][i%3];
    x.save();x.translate(cx+cw/2,by+bh/2);x.rotate(-ang*0.6);x.fillStyle=NK;x.fillRect(-262,-bh/2+8,540,bh);const gr=x.createLinearGradient(0,-bh/2,0,bh/2);gr.addColorStop(0,'#19B5B0');gr.addColorStop(1,'#0E6BA8');x.fillStyle=gr;x.fillRect(-270,-bh/2,540,bh);
    pontos(-270,-bh/2,540,bh,'rgba(11,42,74,.16)',14,2.4);x.strokeStyle=NK;x.lineWidth=6;x.strokeRect(-270,-bh/2,540,bh);x.restore();
    let ok=false;for(let k=0;k<40&&!(ok=persBusto(tmpC,id,{modo:'corpo',t:0.6,traco:4,cor:'#F7F4EC'}));k++)await new Promise(r=>setTimeout(r,250));
    if(ok)x.drawImage(tmpC,cx+cw/2-270,by-70);else erros.push('corpo '+id);
    x.save();x.translate(cx+20,by+6);x.rotate(-0.03);x.font="800 17px Archivo,system-ui,sans-serif";const gw=x.measureText('BONECO DA GAMEPLAY').width;x.fillStyle=NK;x.fillRect(-8,-20,gw+16,28);x.fillStyle='#FFD60A';x.fillText('BONECO DA GAMEPLAY',0,0);x.restore();
    x.font="600 17px Archivo,system-ui,sans-serif";x.fillStyle=NK;const nl=persQuebra(x,'No jogo: '+persDesc(p)+(real?' Aparência aproximada, sem marca nem logo.':''),cw-16);nl.forEach((l,k)=>x.fillText(l,cx+8,by+bh+34+k*23));H=Math.max(H,by+bh+34+nl.length*23+44)}
  x.font="400 19px 'Special Elite','Courier New',monospace";x.fillStyle='#8C8A84';x.fillText(real?'Haole Simulator 3D · uso pessoal · surfistas reais: só fatos públicos, aparência aproximada pelas opções do boneco, falas neutras e iguais pra todos.':'Haole Simulator 3D · o busto e o boneco são o mesmo atleta 3D do jogo, com a personalização de cada personagem.',40,H-18);
  const fim=document.createElement('canvas');fim.width=W;fim.height=H;fim.getContext('2d').drawImage(fo,0,0);fim.erros=erros;return fim}
