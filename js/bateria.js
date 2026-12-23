// Haole Simulator 3D · BATERIA (7 de 8). A ordem das vezes: bateria contra o rival e jogo livre.
// O que mora aqui: o jogo livre (LIVRE, livreSalva, livreSorteia, livreMar, livreLiga, startLivre, livreSai), a próxima vez (proximaVez, newWave), o fim da vez (endWave),
// o fim da bateria (finishHeat), o começo (startHeat), o rival (spotNivel, rivalNome, pickRival), best2, melhoresOndas, save e os botões Começar, Próxima onda e De novo.

// ----- jogo livre: modo separado da carreira (qualquer pico, mar e tempestade à escolha, ondas sem fim, sem rival nem bateria).
// LIVRE.on = está no jogo livre. pico = id do pico (null = onda padrão). mar = índice de MARES (-1 = sorteado a cada onda; sort guarda o sorteio).
// A escolha fica em localStorage 'haoleLivre' (chave própria: não toca no save da carreira nem no 'haoleStorm' do menu).
const LIVRE={on:false,pico:null,mar:-1,storm:false,sort:1,antes:null};
try{const s=JSON.parse(localStorage.getItem('haoleLivre')||'null');if(s){LIVRE.pico=typeof s.pico==='string'?s.pico:null;LIVRE.mar=s.mar>=0&&s.mar<MARES.length?s.mar|0:-1;LIVRE.storm=!!s.storm}}catch(e){}
function livreSalva(){try{localStorage.setItem('haoleLivre',JSON.stringify({pico:LIVRE.pico,mar:LIVRE.mar,storm:LIVRE.storm}))}catch(e){}}
function livreSorteia(){let a=Math.random()*MARES.reduce((x,m)=>x+m.peso,0);LIVRE.sort=1;for(let i=0;i<MARES.length;i++){a-=MARES[i].peso;if(a<=0){LIVRE.sort=i;break}}}
function livreMar(){return LIVRE.storm?TEMPESTADE:MARES[LIVRE.mar>=0?LIVRE.mar:LIVRE.sort]}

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

const best2=a=>[...a].sort((x,y)=>y-x).slice(0,2).reduce((x,y)=>x+y,0);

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
  hkAvisa('fimDaVez',{nota:+note.toFixed(2),motivo:why,notas:n,caiu:fell});hkModo();
}
function finishHeat(){
  const top=[...heat.scores].sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0);
  const win=top>heat.rival;
  const res={venceu:win,top,rival:heat.rival,scores:heat.scores.slice(),riv:heat.riv,pico:curPico()};   // só pro aviso 'fimDaBateria' (o heat é zerado logo abaixo)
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
  hkModo();hkAvisa('fimDaBateria',{res});
}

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

function save(){}

$('best').textContent=best?'Seu recorde: '+best.toFixed(2):'';
