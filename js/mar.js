// Haole Simulator 3D · MAR (2 de 8). A onda e a fila de ondas. NADA AQUI OLHA PRO SURFISTA: a onda nasce com tudo sorteado e só obedece ao próprio relógio.
// O que mora aqui: as condições do mar (MARES, TEMPESTADE, STORM, marAtual), o perfil da onda por pico (SEC_CFG, WV, SEC, waveProfile, ESC), o ritmo da quebra (CURL_*),
// o empurrão da onda (PUSH_*, pushK), as seções (SEC_*), a forma (lipY, throwAt), a fila (ladoDaOnda, Onda, MAR), marAplica (passa a onda escolhida pro resto) e o relógio do mar na tela de resultado.
// Usa de outros pedaços, só na hora de rodar: tuboZk, tuboFmax, TUB, TUBO_ALC (tubo.js), REM_T (fisica.js), waveCap (nota.js), LIVRE e livreMar (bateria.js), montaVez (fisica.js, chamada por MAR.escolher).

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

function strHash(s){let h=7;for(const c of String(s||''))h=(h*31+c.charCodeAt(0))>>>0;return h}
function marIdx(sp,slot){const r=hash(slot*0.913+strHash(sp&&sp.id)%997*0.37+1.7);let a=r*MARES.reduce((x,m)=>x+m.peso,0);
  for(let i=0;i<MARES.length;i++){a-=MARES[i].peso;if(a<=0)return i}return 1}
function marAtual(){if(LIVRE.on)return livreMar();if(STORM)return TEMPESTADE;const slot=Math.floor(Date.now()/MAR_PERIODO);return MARES[marIdx(curPico(),slot)]}
function marMudaEm(){return MAR_PERIODO-Date.now()%MAR_PERIODO}

// ----- perfil da onda por pico (PICO_ATUAL vem de picos.js/mapa.js; sem pico = onda padrão de direita)
const SEC_CFG={ // seções: 'close' = trecho que fecha rápido (tem que correr); 'wall' = parede que levanta à frente
  beach:{kind:'close',gap:[4.5,8],len:[240,460],sm:[1.2,1.3]},
  reef:{kind:'close',gap:[8,13],len:[170,300],sm:[1.15,1.25]},
  point:{kind:'wall',gap:[5.5,8.5],len:[360,620],sm:[1.06,1.14]}};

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

// SEC_CAI: quanto tempo depois de armar toda o lip da seção cai. SEC_PEGA: quanto tempo no alto embaixo dela até cair (os dois em segundos de jogo)
const SEC_CAI=0.4,SEC_PEGA=0.25;
// Onde a seção fica: sorteado no NASCIMENTO da onda (ladoDaOnda, bloco MAR), em lugares fixos ao longo dela. SEC_ARMA: segundos de jogo que ela leva armando (o lip embranquece e engrossa) antes de o lip cair.
// SEC_GAP: segundos de caminho da frente somados ao intervalo do tipo de pico entre uma seção e a próxima (antes esse tempo era o de a seção nascer e armar na frente do surfista).
const SEC_ARMA=2.5,SEC_GAP=3;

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
  let cur=null,arma=null;for(const q of l.sec){const k0=q.k;q.k=clamp((u-q.ta)/SEC_ARMA,0,1);q.tq=Math.max(0,u-q.ta-SEC_ARMA);if(!cur&&q.k>0&&curlX<=q.x1)cur=q;if(!k0&&q.k>0)(arma||(arma=[])).push(q)}
  SEC=cur;{let oc=0;for(const q of l.sec)if(q.kind==='oca'&&curlX>q.x0-FACE&&curlX<q.x1)oc=Math.max(oc,sstepJ((curlX-q.x0+FACE)/FACE)*sstepJ((q.x1-curlX)/(FACE*0.5)));WV.ocaK=oc;WV.tubeZ=Math.min(WV.tubeZ0*(1+TUB.ocaZ*oc),Math.max(WV.tubeZ0,FACE*TUB.ocaZmax));WV.tubeR=WV.tubeZ*TUBO_ALC}WV.len=t+(o.tq+l.tFim-u);
  if(arma)for(const q of arma)hkAvisa('secaoArma',{x:q.x0,lado:s,tipo:q.kind,sec:q})}

// Rodada 3A: a onda não congela quando a vez do jogador acaba. Na tela de resultado (mode 'result') o laço do menu não chama update, então este relógio próprio segue tocando o mar:
// a mesma onda continua quebrando até virar espuma inteira e passar, e as próximas continuam vindo.
(function(){let a=0;const f=n=>{const dt=a?Math.min(0.05,(n-a)/1000):0;a=n;if(mode==='result'&&(MAR.atual||PC.on)&&dt>0)MAR.tick(dt*TS);requestAnimationFrame(f)};if(typeof requestAnimationFrame==='function')requestAnimationFrame(f)})();
