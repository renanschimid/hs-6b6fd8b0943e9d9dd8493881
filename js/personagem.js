// Dados de personalização (pele, olhos, cabelo, roupas, pranchas) e desenho da prancha.
// ----- personagem
const OUT='#14222e';
const SKINS=[['#f7dfcf','Muito clara'],['#efc8a8','Clara'],['#e0ac85','Clara média'],['#c98d5f','Média'],['#ad7046','Morena'],['#8d5636','Morena escura'],['#6e3f25','Escura'],['#4b2918','Muito escura']];
const EYES=[['#3b2416','Castanho escuro'],['#6b4226','Castanho'],['#a26d2b','Mel'],['#7f6a3c','Avelã'],['#4f7a3a','Verde'],['#4b7bb5','Azul'],['#7d8a93','Cinza'],['#16100c','Preto']];
const HAIRC=[['#16110e','Preto'],['#3a2516','Castanho escuro'],['#5e3b22','Castanho'],['#8a5e3a','Castanho claro'],['#a8834f','Loiro escuro'],['#d6b26a','Loiro'],['#ece0b8','Platinado'],['#a0482a','Ruivo'],['#c46a33','Acobreado'],['#9a9894','Grisalho'],['#e9e7e2','Branco']];
const HAIRS=['Careca','Raspado','Fade crespo','Crespo curto','Black power médio','Twists','Tranças nagô','Dreads médios','Liso curto','Liso médio','Liso longo','Ondulado médio','Cacheado médio','Cacheado longo','Coque','Black power grande','Dreads longos','Box braids','Topete','Médio pra trás','Rabo de cavalo','Coque afro'];
// opções do atleta 3D, na ordem em que aparecem no menu: [nome, índice em HAIRS]. O save guarda o índice de HAIRS: os antigos (0 a 14) não mudam de lugar, os novos entram no fim
const CABELOS3D=[['Careca',0],['Raspado',1],['Crespo curto',3],['Fade crespo',2],['Black power médio',4],['Black power grande',15],['Coque afro',21],['Twists',5],['Tranças nagô',6],['Box braids',17],['Dreads médios',7],['Dreads longos',16],['Cacheado médio',12],['Cacheado longo',13],['Liso curto',8],['Topete',18],['Médio pra trás',19],['Liso médio',9],['Ondulado médio',11],['Liso longo',10],['Rabo de cavalo',20],['Coque',14]];
const BARBAS3D=[['Sem barba',0],['Por fazer',1],['Bigode',2],['Bigode grande',7],['Cavanhaque',3],['Cavanhaque longo',11],['Âncora',8],['Costeletas',9],['Contorno fino',10],['Barba curta',4],['Barba cheia',5],['Barba longa',6]];
const BEARDS=['Nenhuma','Por fazer','Bigode','Cavanhaque','Barba curta','Barba cheia','Barba longa','Bigode grande','Âncora','Costeletas','Contorno fino','Cavanhaque longo'];
// mechas no cabelo (CH.mecha): cor que entra em riscos e nas pontas, como cabelo queimado de sol e sal. Olhar (CH.olhar): 1 = pálpebra caída, olho de cansado.
const MECHAS=[['Sem mechas',null],['Queimado de sol','#b98a4a'],['Loiro','#e2c36b'],['Platinado','#ece0b8']];
const OLHARES=['Normal','Cansado'];
const HEIGHTS=[['Bem baixo',0.86],['Baixo',0.93],['Médio',1],['Alto',1.07],['Bem alto',1.14]];
const BODIES=[['Bem magro',0.72,0.78,0],['Magro',0.86,0.9,0],['Médio',1,1,0],['Definido',1.08,1.12,0],['Forte',1.28,1.32,0],['Gordinho',1.12,1.25,0.6],['Gordo',1.22,1.42,1]];
const OUTFITS=['Bermuda clássica','Bermuda anos 90','Bermuda moderna','Lycra + bermuda','Long john completo','Long john manga curta','Long john só em cima','Bermuda sol nascente (tributo)','Boardshort Wavee x Skeleton','Wavee: OG T-shirt','Wavee: Giz T-shirt','Wavee: Wavee crew T-shirt','Wavee: Waveetrip T-shirt'];
// camisetas da Wavee (modelos 9 a 12): [arquivo da estampa em modelos/wavee-tee-<nome>.png, cor do tecido]. Todas vão com a boardshort.
const WV_TEE={9:['og','#f9f7fa'],10:['giz','#f9f7fb'],11:['crew','#5d5846'],12:['trip','#f8f6fa']};
// [fração da perna coberta, folga, cobre tronco, fração do braço coberta]
const COVER=[[0.5,1,0,0],[0.545,5,0,0],[0.36,0,0,0],[0.5,1,1,0.16],[0.97,0,1,0.96],[0.97,0,1,0.4],[0.5,1,1,0.96],[0.6,4,0,0],[0.53,3,0,0],[0.53,3,1,0.42],[0.53,3,1,0.42],[0.53,3,1,0.42],[0.53,3,1,0.42]];
const CLOTH=[['#16181d','Preto'],['#3b4450','Grafite'],['#1d2f5e','Marinho'],['#2f6fd6','Azul'],['#1fa3a3','Turquesa'],['#2e8b57','Verde'],['#f2c230','Amarelo'],['#ff8a2a','Laranja'],['#ff5a4e','Coral'],['#c62f3a','Vermelho'],['#ff6fae','Rosa'],['#7a4cc2','Roxo'],['#f4f1ea','Branco'],['#9cff3a','Neon verde'],['#ff3df0','Neon rosa'],['#d8c8a2','Bege']];
// ----- pranchas (Haole 3D)
// Atributos de 1 a 10: v velocidade, m manobra, e estabilidade, f flutuação (onda fraca/pequena), a aéreo, t tubo.
// ideal: faixa de onda (pés de face) em que a prancha rende 100%; fora dela perde um pouco.
// forma: desenho (long, short, fish, twin, pin, egg); len/w/feet: medidas do desenho 2D do menu; lm/wm: medidas reais (metros).
// A ordem dos 3 primeiros não muda (saves antigos guardam o índice).
const BOARDS=[
  {id:'long',n:'Longboard',d:'Flutua muito e é estável. Ganha Hang ten andando reto.',forma:'long',v:4,m:2,e:9,f:10,a:1,t:3,ideal:[2,6],len:41,w:8.6,feet:17,lm:2.74,wm:0.58},
  {id:'short',n:'Pranchinha',d:'Rápida e manobrável. A mais completa.',forma:'short',v:8,m:8,e:5,f:4,a:7,t:6,ideal:[3,8],len:29,w:7.4,feet:13,lm:1.83,wm:0.48},
  {id:'fish',n:'Fish',d:'Larga e solta. Anda em onda fraca e gira fácil no ar.',forma:'fish',v:7,m:7,e:5,f:8,a:8,t:4,ideal:[2,5],len:25,w:9.4,feet:11,lm:1.65,wm:0.54},
  {id:'twin',n:'Twin fin',d:'Retrô, muito solta e estilosa. Escorrega na batida forte.',forma:'twin',v:8,m:9,e:3,f:7,a:7,t:3,ideal:[2,5],len:26,w:9,feet:11,lm:1.78,wm:0.52},
  {id:'hibrida',n:'Híbrida',d:'Perdoa erro e anda em onda mexida. Pouca potência.',forma:'egg',v:6,m:6,e:7,f:8,a:5,t:4,ideal:[2,5],len:29,w:9.2,feet:13,lm:1.83,wm:0.53},
  {id:'fun',n:'Funboard',d:'Estável e fácil. Curvas longas, manobra pesada.',forma:'egg',v:5,m:4,e:8,f:9,a:2,t:4,ideal:[2,6],len:34,w:9.4,feet:15,lm:2.29,wm:0.56},
  {id:'stepup',n:'Step-up',d:'Firme e veloz em onda grande e tubular.',forma:'pin',v:9,m:6,e:7,f:3,a:4,t:9,ideal:[6,12],len:32,w:7,feet:14,lm:1.98,wm:0.47},
  {id:'gun',n:'Gun',d:'Pra onda gigante. Muito estável, quase não manobra.',forma:'pin',v:10,m:2,e:10,f:3,a:1,t:7,ideal:[10,30],len:41,w:7.4,feet:17,lm:2.74,wm:0.5}];
// quilhas: somam nos atributos
const FINS=[
  {n:'Triquilha',d:'Equilíbrio entre velocidade, controle e manobra.',dv:0,dm:0,de:0,dt:0},
  {n:'Quadriquilha',d:'Mais velocidade e segurança no tubo, menos solta.',dv:0.7,dm:-0.5,de:0.3,dt:1},
  {n:'Biquilha',d:'Bem solta e rápida em onda pequena, menos firme.',dv:0.4,dm:1,de:-1.5,dt:-1,df:0.5},
  {n:'Monoquilha',d:'Clássica: muito estável, curvas lentas e bonitas.',dv:-0.4,dm:-2,de:2,dt:0}];
const cl10=x=>Math.max(1,Math.min(10,x));
// física derivada dos atributos (escala do jogo 2D: Pranchinha ≈ max 576, turn 4.5, spin 10)
function fisicaPrancha(b,fn){
  const v=cl10(b.v+(fn.dv||0)),m=cl10(b.m+(fn.dm||0)),e=cl10(b.e+(fn.de||0)),f=cl10(b.f+(fn.df||0)),a=b.a,t=cl10(b.t+(fn.dt||0));
  return Object.assign({},b,{v,m,e,f,a,t,fin:fn.n,
    max:455+20*v,turn:2.9+0.38*m,spin:3+a,acc:0.8+0.03*f,drag:0.26-0.009*f,air:1.6-0.09*a,wTol:5.9+0.3*e})}
// pinturas da prancha: [cor do casco (forte e chapada, deck e bordas), cor do detalhe discreto (filete e sinal), cor das quilhas]. O fundo sai claro, puxado da cor do casco.
// As 8 primeiras não mudam de lugar (saves antigos guardam o índice): cada uma ficou com a cor forte que já tinha. As novas entram no fim.
const BOARDC=[['#e5463a','#fff4e0','#1b2733'],['#2a66d0','#fff2c4','#ffb547'],['#1b1d22','#ff5a4e','#ff5a4e'],['#f03fd0','#ffe1ec','#2540b8'],['#2e8b57','#f1ffe8','#f2c230'],['#ff8a2a','#16181d','#16181d'],['#b98952','#2b1a12','#2b1a12'],['#7a4cc2','#c9f3ff','#9cff3a'],
  ['#f4f1e8','#16181d','#16181d'],['#f2c230','#fffaf0','#1d2f5e'],['#1fa3a3','#fffaf0','#ff5a4e']];
// adesivo no bico da prancha (CH.ades): 0 nenhum, 1 Wavee (marca amiga, entra com o logo de verdade)
const ADESIVOS=['Sem adesivo','Wavee'];
// o que vai na cabeça (CH.gorro): 0 nada, 1 e 2 os gorrinhos de crochê da Wavee
const GORROS=['Nada','Gorrin de crochê azul','Gorrin de crochê espiral'];
// categoria de competição (baterias separadas como no CT real): CH.genero 'm' | 'f'
const GENEROS=[['Masculino','m'],['Feminino','f']];
const DEF={genero:'m',skin:3,eye:1,hairS:12,hairC:0,brow:0,beard:0,beardC:0,h:2,body:2,out:3,c1:4,c2:8,board:1,bc:0,fins:0,ades:0,gorro:0,mecha:0,olhar:0};
let CH=Object.assign({},DEF);
try{const s=JSON.parse(localStorage.getItem('mareAltaChar')||'null');if(s)Object.assign(CH,s)}catch(e){}
if(CH.genero!=='f')CH.genero='m';   // saves antigos (sem categoria) = masculino
// categoria dos rivais (campo genero de rivais.js) usada pelo pickRival de jogo.js; carreira.js tem catJog()/G() próprios
function catRival(){return CH.genero==='f'?'fem':'masc'}
function saveChar(){try{localStorage.setItem('mareAltaChar',JSON.stringify(CH))}catch(e){}}
if(!(CH.ades>=0&&CH.ades<ADESIVOS.length))CH.ades=0;if(!(CH.gorro>=0&&CH.gorro<GORROS.length))CH.gorro=0;if(!(CH.mecha>=0&&CH.mecha<MECHAS.length))CH.mecha=0;if(!(CH.olhar>=0&&CH.olhar<OLHARES.length))CH.olhar=0;if(!(CH.board>=0&&CH.board<BOARDS.length))CH.board=1;if(!(CH.fins>=0&&CH.fins<FINS.length))CH.fins=0;
const BD=()=>fisicaPrancha(BOARDS[CH.board]||BOARDS[1],FINS[CH.fins|0]||FINS[0]);
function shade(h,a){const n=parseInt(h.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const m=a<0?0:255,k=Math.abs(a);r=Math.round(r+(m-r)*k);g=Math.round(g+(m-g)*k);b=Math.round(b+(m-b)*k);return'rgb('+r+','+g+','+b+')'}

function limb(pts,w,col){ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].x,pts[i].y);ctx.strokeStyle=OUT;ctx.lineWidth=w+3.5;ctx.stroke();ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}
function part(pts,fr){const L=[];let tot=0;for(let i=1;i<pts.length;i++)tot+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);let need=tot*fr;const out=[pts[0]];for(let i=1;i<pts.length&&need>0;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b.x-a.x,b.y-a.y);if(l<=need){out.push(b);need-=l}else{const k=need/l;out.push({x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k});need=0}}return out}
function ik(h,f,l1,l2,dir){const dx=f.x-h.x,dy=f.y-h.y;let d=Math.hypot(dx,dy);d=Math.min(d,l1+l2-0.5);const a=Math.atan2(dy,dx);const c=Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1));return{x:h.x+Math.cos(a-dir*c)*l1,y:h.y+Math.sin(a-dir*c)*l1}}

function drawBoard(){
  const b=BD(),L=b.len,w=b.w,[deck,c1,c2]=BOARDC[CH.bc]||BOARDC[0];
  ctx.beginPath();
  const fm=b.forma;
  if(fm==='long'||fm==='egg'){const r=fm==='long'?18:L*0.45;ctx.moveTo(L,0);ctx.bezierCurveTo(L,-w*0.9,L-r*0.55,-w,L-r,-w);ctx.lineTo(-L+10,-w*0.95);ctx.quadraticCurveTo(-L,-w*0.9,-L,0);ctx.quadraticCurveTo(-L,w*0.9,-L+10,w*0.95);ctx.lineTo(L-r,w);ctx.bezierCurveTo(L-r*0.55,w,L,w*0.9,L,0)}
  else if(fm==='short'){ctx.moveTo(L,0);ctx.quadraticCurveTo(L*0.5,-w,-L*0.4,-w*0.95);ctx.quadraticCurveTo(-L*0.95,-w*0.85,-L,-w*0.4);ctx.lineTo(-L,w*0.4);ctx.quadraticCurveTo(-L*0.95,w*0.85,-L*0.4,w*0.95);ctx.quadraticCurveTo(L*0.5,w,L,0)}
  else if(fm==='pin'){ctx.moveTo(L,0);ctx.quadraticCurveTo(L*0.45,-w*1.05,-L*0.2,-w*0.95);ctx.quadraticCurveTo(-L*0.8,-w*0.7,-L,0);ctx.quadraticCurveTo(-L*0.8,w*0.7,-L*0.2,w*0.95);ctx.quadraticCurveTo(L*0.45,w*1.05,L,0)}
  else{ctx.moveTo(L,0);ctx.quadraticCurveTo(L*0.7,-w,-L*0.3,-w);ctx.quadraticCurveTo(-L*0.9,-w,-L,-w*0.75);ctx.lineTo(-L*0.72,0);ctx.lineTo(-L,w*0.75);ctx.quadraticCurveTo(-L*0.9,w,-L*0.3,w);ctx.quadraticCurveTo(L*0.7,w,L,0)}
  ctx.closePath();ctx.fillStyle=deck;ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle=OUT;ctx.stroke();
  ctx.save();ctx.clip();
  ctx.fillStyle='rgba(0,0,0,.13)';ctx.fillRect(-L-4,w*0.35,2*L+8,8);
  ctx.fillStyle='rgba(255,255,255,.35)';ctx.fillRect(-L,-w*0.75,2*L,1.6);
  ctx.restore();
  ctx.strokeStyle='rgba(20,34,46,.45)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-L+1,0);ctx.lineTo(L-1,0);ctx.stroke();
}

// cabelo: desenhado no referencial da cabeça (centro 0,0, olhando pra +x)
