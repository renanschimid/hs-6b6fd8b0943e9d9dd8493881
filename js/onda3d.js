//# onda3d.js · a onda e a água em 3D: cores da água por pico (AGUA), texturas do mar, grade da malha, forma da onda (hFace, perfil, faceMundo), montaOnda e o mar que mexe (mexeMar).
//# Dono: Maré. Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# Carrega depois de cena.js. Nada aqui olha pra roupa, cabelo ou pose do atleta.
//# Frente 1, rodada 1 (Maré, 23/12/2026): a ONDA NOVA (perfil vivo) mora no fim deste arquivo, atrás da variante 'onda' = 'nova' do painel Oficina. O caminho clássico só ganhou duas linhas de desvio (em faceMundo e em montaOnda).
//# Linhas do cenario.js antigo que vieram pra cá: 10 a 21, 156 a 174, 186 a 190, 225 a 368, 1624 a 1629.
// cores da água por pico (agua): stops da face (do pé ao lip), mar, espuma
const AGUA={
  padrao:{face:['#234b76','#2b5884','#30608d','#30659c','#8fb6d8'],mar:'#2a4c7e',fundo:'#4a7fa8'},
  quente:{face:['#0f3f6a','#165283','#1f6699','#2f80b2','#a6d6ea'],mar:'#24598a',fundo:'#4f93b6'},
  temperada:{face:['#122f56','#193f6c','#204e84','#2d6098','#8fb2d2'],mar:'#294876',fundo:'#44749c'},
  fria:{face:['#0b3543','#185865','#2d8783','#69b5a2','#cbebdd'],mar:'#184556',fundo:'#3d6a80'},
  tempestade:{face:['#0c2a30','#164650','#2a6b6a','#5b9a8f','#a9d2c4'],mar:'#14323a',fundo:'#22383f'},
  // rodada 3: uma água por tipo de pico (escolhida em cena3dNovaOnda pelo fundo e pelo tipo do pico; viva:1 = quase sem a lavagem cinza)
  recife:{face:['#0b5560','#10707a','#178b90','#27a8a4','#a8e8dc'],mar:'#1c7f88',viva:1},      // recife raso de coral: verde-água, turquesa
  aberto:{face:['#0c2650','#123462','#174378','#20558e','#88acd4'],mar:'#19386a',viva:1},      // fundo de pedra, mar aberto: azul fundo, marinho
  praia:{face:['#284f46','#356655','#467d65','#5f9877','#c6dcc0'],mar:'#41705f',viva:1},       // beach break de areia: esverdeado, mais turvo e leitoso
  areiaAzul:{face:['#124e6c','#196582','#237d96','#3a97a8','#a8dce2'],mar:'#276e88',viva:1}};  // point de areia: azul esverdeado claro
// marola: relevo fininho com cristas paralelas à onda (normal map que se repete)
function texMarola(){const N=256,h=new Float32Array(N*N),ond=[];
  for(let i=0;i<14;i++)ond.push([Math.round(-6+Math.random()*12),Math.round(18+Math.random()*52),Math.random()*6.28,1/(18+i*3)]);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let v=0;for(const[kx,ky,f,a]of ond)v+=a*Math.sin((kx*x+ky*y)/N*6.2832+f);h[y*N+x]=v}
  const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d'),im=g.createImageData(N,N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=h[y*N+(x+1)%N]-h[y*N+(x+N-1)%N],dy=h[((y+1)%N)*N+x]-h[((y+N-1)%N)*N+x],k=9;
    let nx=-dx*k,ny=-dy*k,nz=1;const l=Math.hypot(nx,ny,nz);const o=(y*N+x)*4;im.data[o]=(nx/l*0.5+0.5)*255;im.data[o+1]=(ny/l*0.5+0.5)*255;im.data[o+2]=(nz/l*0.5+0.5)*255;im.data[o+3]=255}
  g.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
// espuma: pontinhos e riscos brancos que ficam mais densos perto do lip (topo da textura = lip)
function texEspuma(){const W=512,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,W,H);
  for(let i=0;i<6000;i++){const y=Math.pow(Math.random(),2.2)*H*0.42,px=Math.random()*W,a=(1-y/(H*0.42));
    x.fillStyle='rgba(255,255,255,'+(0.25+0.75*a*Math.random())+')';const r=0.6+Math.random()*1.6*a;x.beginPath();x.ellipse(px,y,r*2.2,r,0,0,7);x.fill()}
  for(let i=0;i<260;i++){const y=Math.random()*H*0.15,px=Math.random()*W;x.strokeStyle='rgba(255,255,255,.5)';x.lineWidth=1+Math.random()*2;x.beginPath();x.moveTo(px,y);x.quadraticCurveTo(px+8,y+4,px+18+Math.random()*20,y+Math.random()*6);x.stroke()}
  const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.ClampToEdgeWrapping;return t}
// mar: linhas suaves de ondulação (swell) chegando
function texMar(){const c=document.createElement('canvas');c.width=64;c.height=256;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,64,256);
  for(let y=0;y<256;y+=4){const v=0.86+0.14*Math.sin(y/256*Math.PI*6)+0.05*Math.sin(y*0.9);x.fillStyle='rgba(225,235,245,'+((1-v)*0.5).toFixed(3)+')';x.fillRect(0,y,64,4)}
  for(let i=0;i<10;i++){const y=Math.random()*256;x.fillStyle='rgba(255,255,255,.14)';x.fillRect(0,y,64,1.5)}
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(30,22);return t}
function grade(nx,ny){const g=new THREE.BufferGeometry(),n=nx*ny;
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*3),3));
  const idx=[];for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;idx.push(a,c,b,b,c,d)}
  g.setIndex(idx);return g}
function cena3dNovaOnda(){cena3dInit();if(!C3.ok)return;escalaOnda();
  const chA=WV.storm||WV.pool?null:WV.fundo==='coral'?'recife':WV.fundo==='pedra'?'aberto':WV.fundo==='areia'?(WV.tipo==='beach'?'praia':'areiaAzul'):null;   // rodada 3: a cor sai do fundo e do tipo do pico (picos.js)
  const pal=AGUA[chA]||AGUA[WV.agua]||AGUA.padrao,dsat=pal.viva?(WV.agua==='fria'?0.2:0.1):0.24,esc=pal.viva&&WV.agua==='fria'?0.8:0.9;const fosco=c=>{const k=new THREE.Color(c).convertSRGBToLinear(),l=0.3*k.r+0.6*k.g+0.1*k.b;return k.lerp(new THREE.Color(l,l,l*1.08),dsat).multiplyScalar(esc)};   // azul mais fechado, menos saturado (água fria: mais escura e cinzenta)
  C3.pal=pal.face.map(fosco);C3.marCor=fosco(pal.mar).multiplyScalar(1.85).lerp(new THREE.Color(0.25,0.36,0.5),pal.viva?0.2:0.4);C3.aguaCh=chA||WV.agua||'padrao';
  C3.marMat.uniforms.uCor.value.copy(C3.marCor);pintaCeu(false);
  C3.hemi.intensity=0.85;C3.sol.intensity=1.5;C3.sol.color.set(0xfff1dc);
  C3.morros.visible=false;C3.nev.length=0;if(C3.plu)C3.plu.length=0;if(C3.wk)C3.wk.length=0;if(C3.bol)C3.bol=[];C3.camPos.set(MIR*2,FACE*GM*VY*1.03+0.3,2.6+3.7*FACE*GM*VY);C3.tubeK=0}

// ----- forma da onda
// alturaLip(x): altura da face em metros (do pé até o lip) · borda: some nas pontas da grade
// VYf: altura visual da onda agora (ela cresce enquanto se forma, na remada)
const VYf=()=>VY*(WV.form===undefined?1:WV.form);
// Onda grande: a física encolheu a face de 9 pés pra cima (WV.altK = altura antiga / altura nova). O desenho devolve uma parte disso,
// pra onda grande impressionar. Acima de 6,4 m de parede o ganho cai pra 38% e para em 8,6 m: passando disso a câmera recua tanto que o surfista
// vira um pontinho (com 9 m ele tinha 6% da altura da tela). Fica assim: 12 pés = 6,6 m, 15 pés = 7,0 m, 20 pés = 7,7 m, Nazaré de 31 pés = 8,4 m (rodada 2 da Maré; antes 6,8, 8,0, 9,0 e 9,9).
function escalaOnda(){const k=typeof WV!=='undefined'&&WV&&WV.altK>1?Math.pow(WV.altK,0.55):1,h0=FACE*GM*VY0,h=h0*k,hv=Math.min(8.6,h<=6.4?h:6.4+(h-6.4)*0.38);VY=VY0*Math.max(1,hv/h0);return VY}
// afunda(x): no trecho que vai quebrar (seção armando), a linha da crista desce um pouco, como a água sendo puxada antes de o lip jogar. Só no desenho: a parede inteira encolhe junto ali.
function afunda(x){if(typeof SEC==='undefined'||!SEC||x<=SEC.x0||x>=SEC.x1)return 1;return 1-(SEC.kind==='close'?0.07:0.03)*clamp(SEC.k,0,1)*Math.pow(Math.sin(Math.PI*(x-SEC.x0)/(SEC.x1-SEC.x0)),0.7)}
// dOnda(x) (rodada 3B): distância até a frente da quebra MAIS PERTO, contando os dois lados do pico. Positiva = parede que ainda não quebrou (de um lado ou do outro), negativa = espuma.
// A física só conhece o lado dele (x - curlX); aqui o desenho mostra também o outro ombro, que começa em x negativo. C3.outra = frente do outro lado (lida uma vez por quadro).
function dOnda(x){const d=x-curlX;return C3.outra===undefined?d:Math.max(d,-x-C3.outra)}
// fimOnda(x): a onda acaba de verdade: depois do fim de cada ombro ela desce até o nível do mar. O começo da descida fica adiante de onde ele ainda pode estar surfando
function fimOnda(x){const o=WV.onda;if(!o||!WV.L)return 1;const a=o.lados[-MAR.lado],F=FACE;return(1-sstep(WV.L+F*2.2,WV.L+F*5.5,x))*(1-sstep(a.L,a.L+F*2.5,-x))}
function hFace(x,x0,x1){const d=dOnda(x);let h=(TROUGH-lipY(x))*GM*VYf()*afunda(x)*fimOnda(x);
  if(d>0&&x<0)h*=1-0.42*clamp((d-300)/(1150*WV.taper),0,1);   // o outro ombro também abaixa com a distância
  h*=lerp(1,0.42,sstep(0,380,-d));                    // atrás da crista a onda já quebrou: espuma baixa
  h*=sstep(x0,x0+260,x)*sstep(x1,x1-700,x);return Math.max(h,0.02)}
// perfil (y, z) da face num x: v = 0 no pé, 1 no lip. Lip que joga (thr) deixa o topo vertical/pra frente (onda oca).
function perfil(hm,thr,v,o){const s=lerp(0.72,0.34,clamp(thr,0,1)),c=s*(0.22+0.45*Math.min(thr,1.4));
  // pé côncavo (rampa que fica em pé subindo) e topo que verticaliza/joga quando o lip quebra
  o.y=hm*v;o.z=-hm*(s*(0.55*v+0.45*Math.pow(v,0.55))*1.05-c*Math.pow(v,3.2));return o}
const _o={y:0,z:0},_o2={y:0,z:0};
// ponto da face pra coordenadas da física: x, altura acima do pé (unidades do jogo), z extra (unid.) → mundo
// janIni: começo da janela da onda (atrás dele). Enquanto ele rema e a onda ainda está longe, a tela mostra mais mar pros lados, então a janela abre (rodada 3B)
function janIni(){return camX-900+Math.min(0,C3.ondaZ||0)*80}
function faceMundo(x,h,zx,out){if(C3.nova&&faceMundoNova(x,h,zx,out))return out;   // variante 'onda' = 'nova': só onde tem lip por cima (no ombro a conta é esta mesma, de sempre)
  const x0=janIni(),x1=camX+3200,hm=hFace(x,x0,x1),thr=throwAt(x)*(x-curlX<-40?0:1),hu=h*GM*(h<0?VY:VYf()*afunda(x));
  if(hu<0){out.set(MIR*(x-camX)*GM*XS,0,-hu*1.6+(zx||0)*GM);return out}   // no flat, na frente da onda
  if(hu<=hm){perfil(hm,thr,clamp(hu/hm,0,1),_o);out.set(MIR*(x-camX)*GM*XS,_o.y,_o.z+(zx||0)*GM)}
  else{perfil(hm,thr,1,_o);out.set(MIR*(x-camX)*GM*XS,hu,_o.z+(zx||0)*GM+(hu-hm)*0.35)}
  return out}

function corAgua(v,fo,thr,out){const p=C3.pal,k=Math.min(clamp(v,0,1)*(p.length-1),p.length-1.9),i=Math.min(p.length-2,Math.floor(k)),f=k-i;
  out.copy(p[i]).lerp(p[i+1],f);
  if(v>0.91)out.lerp(p[p.length-1],(v-0.91)/0.09*0.2*(0.4+0.6*Math.min(1,thr)));   // lip claro, quase transparente
  C3._f=clamp(fo,0,1);return out}

// pé da onda: quanto da cor do mar a parede já tem quando chega no pé (ela clareia e se funde no mar, sem linha)
const PE_MAR=0.82;
function montaOnda(){
  if(ondaNovaOn())return montaOndaNova();if(C3.nova)nvDesliga();   // variante 'onda' (painel Oficina): 'nova' desenha o perfil vivo (fim deste arquivo); 'clássica' segue daqui pra baixo, sem mudança
  escalaOnda();if(!C3.leq)montaLeque();
  {const o=WV.onda,f=o&&o===MAR.atual?o.frenteLocal(-MAR.lado):undefined;C3.outra=f===undefined?undefined:f<0?-300:f}
  // ondaZ (rodada 3B): enquanto ele rema, a onda ainda vem vindo do mar por trás dele (negativo = metros que faltam). Só desenho: a folha inteira é empurrada pra trás e chega junto com a hora do toque
  {const m=P.rem||0;C3.ondaZ=P.state==='remada'?(P.perde&&m>REM_C?(C3.ondaZ||0)+(C3.dtA||0.016)*5:Math.min(0,(m-REM_C)*REM_T*MAR_MPS)):0;
    for(const q of[C3.faceM,C3.cortM,C3.sprM,C3.bolP.obj,C3.pluP.obj,C3.pluL,C3.nevP.obj])q.position.z=C3.ondaZ}
  const NX=C3.NX,NB=C3.NB,NF=C3.NF,NP=C3.NP,NY=C3.NY,NC=C3.NC,KR=7,x0=janIni(),x1=camX+3200;
  const pa=C3.face.attributes.position.array,ca=C3.face.attributes.color.array,pc=C3.cort.attributes.position.array,cc=C3.cort.attributes.color.array;
  const col=C3.col||(C3.col=new THREE.Color()),branco=C3.branco||(C3.branco=new THREE.Color(0xf4fbff).convertSRGBToLinear()),uv=C3.face.attributes.uv.array,fa=C3.face.attributes.aFoam.array,am=C3.face.attributes.aMar.array,fc=C3.cort.attributes.aFoam.array;
  // nasc: a espuma, a cortina e o lip jogando nascem aos poucos (uns 0,8 s), não de uma vez no drop: a cortina cresce de cima pra baixo
  // e a espuma desce da crista pela parede (vF). nascS: a franja de spray já vem com a onda crescendo
  const fm=WV.form===undefined?1:WV.form,dtN=Math.min(0.05,C3.dtA||0.016);C3.nasc=Math.min(sstep(0.62,0.99,fm),(C3.nasc||0)+dtN/0.8);
  const nasc=C3.nasc,nascS=sstep(0.25,0.7,fm),zT=WV.tubeZ*2.2,ft=C3.pluP.obj.material,hW=FACE*GM*VY,sx3=C3.surf?C3.surf.position.x:0;
  ft.size=clamp(0.05+0.03*hW,0.08,0.32);
  // lip da cortina alisado ao longo da onda (tc): as laterais da cortina encurtam e afinam aos poucos, em vez de acabar num corte reto em pé
  const tb=C3.thB||(C3.thB=new Float32Array(NX)),tc=C3.thC||(C3.thC=new Float32Array(NX));
  // tb: quanto o lip JÁ está caindo em cada ponto (é só isso que desenha o lençol de água). No pico: lençol inteiro na zona do tubo e uma franja curta na boca.
  // Na seção que fecha: o lençol só vem quando ela armou de vez (uma franja a partir de 82% e o resto desce em 0,45 s depois dos 100%). Antes disso o aviso é só o lip embranquecendo.
  const tzC=WV.tubeZ,hol=Math.min(1.3,WV.hollow===undefined?1:WV.hollow),secC=typeof SEC!=='undefined'&&SEC&&SEC.kind==='close'?sstep(0.02,0.45,SEC.tq||0):0;
  // BOCA DO TUBO (rodada 2): o comprimento do lençol à frente do pico sai do throwAt do PICO (sem a seção), dividido pelo quanto a onda é oca: q = 1 no pico e 0 no fim da cauda.
  // Lençol inteiro (até o pé) só onde q passa de BQ1; dali ele encurta em diagonal até virar franja e some em BQ0: ali é a boca, e depois dela a parede fica limpa.
  // Com o throwAt de hoje (cauda de 2,2 tubeZ, expoente 1,6) isso dá lençol inteiro até 0,72 tubeZ e fim da franja em 1,05 tubeZ. Se a física mudar o throwAt, a boca acompanha.
  const BQ0=0.69,BQ1=0.84,tq=C3.thQ||(C3.thQ=new Float32Array(NX)),to=C3.thO||(C3.thO=new Float32Array(NX)),hN=Math.max(0.2,WV.hollow===undefined?1:WV.hollow),sec0=typeof SEC!=='undefined'?SEC:null;
  for(let i=0;i<NX;i++){const x=x0+(x1-x0)*i/(NX-1),d=x-curlX;if(sec0)SEC=null;const q=throwAt(x)/hN;if(sec0)SEC=sec0;tq[i]=q;to[i]=0;
    let c=d<-200?0:d<0?Math.pow(sstep(-200,0,d),1.4):sstep(BQ0,BQ1,q);   // atrás do pico o lençol encurta em curva (ponta arredondada, some na espuma); à frente, a boca
    if(secC>0&&x>SEC.x0&&x<SEC.x1){const rq=Math.min(Math.max(70,FACE*0.7),(SEC.x1-SEC.x0)*0.3);c=Math.max(c,secC*sstep(0,rq,x-SEC.x0)*sstep(0,rq,SEC.x1-x))}
    // o outro ombro (rodada 5): a mesma conta, espelhada na frente de quebra do outro lado (C3.outra). tO: quanto o lip joga ali
    if(C3.outra>-250){const dO=-x-C3.outra;if(dO>-200&&dO>d&&x<curlX-60){if(sec0)SEC=null;const jo=throwAt(curlX+dO),q2=jo/hN;if(sec0)SEC=sec0;const pt=sstep(60,260,curlX-x);tq[i]=Math.max(q,q2*pt);to[i]=jo*pt;c=Math.max(c,(dO<0?Math.pow(sstep(-200,0,dO),1.4):sstep(BQ0,BQ1,q2))*pt)}}
    tb[i]=c*hol*nasc}
  for(let i=0;i<NX;i++){let s=0;for(let q=-4;q<=4;q++)s+=tb[clamp(i+q,0,NX-1)]*(5-Math.abs(q));tc[i]=Math.max(tb[i],s/25)}
  for(let i=0;i<NX;i++){
    const x=x0+(x1-x0)*i/(NX-1),X=MIR*(x-camX)*GM*XS,d=dOnda(x),hm=hFace(x,x0,x1),thr0=Math.max(throwAt(x),to[i]),thr=(d<-40?0:thr0)*nasc,fim=1-sstep(x0,x0+260,x)*sstep(x1,x1-700,x)*sstep(0,0.35,fimOnda(x));
    // seção que vai fechar: sk = aviso cedo (crista penteando), sa = quanto já armou neste ponto (cresce do meio pras pontas)
    const emS=typeof SEC!=='undefined'&&SEC&&x>SEC.x0-40&&x<SEC.x1+40,sk=emS?Math.min(1,SEC.k*4.5)*clamp((x-SEC.x0+40)/60,0,1)*clamp((SEC.x1+40-x)/60,0,1):0;
    const sino=emS?Math.pow(Math.max(0,Math.sin(Math.PI*clamp((x-SEC.x0)/(SEC.x1-SEC.x0),0,1))),0.7):1,sa=emS?SEC.k*sino:0,soSec=emS?sstep(tzC*1.2,tzC*1.6,d):0;
    // arm: quanto o lip está armando neste ponto (0 = crista calma, azul e limpa; 1 = quebrando). É ele que embranquece e engrossa a crista:
    // na seção começa no meio e cresce pros lados; à frente do pico vai crescendo conforme a quebra chega
    const armS=emS?clamp(SEC.k*1.2-0.4*(1-sino),0,1)*clamp((x-SEC.x0+40)/60,0,1)*clamp((SEC.x1+40-x)/60,0,1)*(SEC.kind==='close'?1:0.35):0;
    const arm=Math.max(armS,(d<=0?1:Math.max(Math.pow(sstep(0.12,0.7,tq[i]),1.5),x<curlX?0.8*sstep(260,0,d):0))*nasc)*(1-fim),armF=arm*(1-0.85*sstep(0.02,0.3,tc[i]));   // armF: onde o lençol já cai, o branco do lip virou a água que cai (a faixa branca da parede some atrás dele)
    const foB=sstep(20,-110,d),vF=1-1.3*nasc*nasc,fo=foB*nasc,rug=0.012*Math.sin(x*0.07+t*3)+0.008*Math.sin(x*0.13-t*2.3),esp=fo*0.3*hm*(0.5+0.5*Math.sin(x*0.045+t*1.6)*Math.sin(x*0.019-t*0.9+1.3));   // rodada 3: relevo da espuma em MONTES largos e lentos (era um dente a cada 70 cm, tremendo)
    perfil(hm,thr,1,_o2);const zL=_o2.z;
    let j=0;   // o uv.x da folha leva o arm (quanto o lip está armando): o shader usa pra pintar o lip de branco
    // costas da onda: do mar lá atrás até o lip
    for(let k=0;k<NB;k++,j++){const w=1-k/(NB-1),o=(j*NX+i)*3;
      pa[o]=X;pa[o+1]=hm*(1-Math.pow(w,1.6))+esp*0.3;pa[o+2]=zL-hm*2.4*w-0.3*w;uv[(j*NX+i)*2]=arm;uv[(j*NX+i)*2+1]=0.5;
      corAgua(0.4+0.35*(1-w),fo*0.8+0.9*arm*sstep(0.3,0,w),0,col);{const m=Math.max(fim,w*w);col.lerp(C3.marCor,m);am[o/3]=m}ca[o]=col.r;ca[o+1]=col.g;ca[o+2]=col.b;fa[o/3]=C3._f}
    // face: do lip até o pé
    for(let k=0;k<NF;k++,j++){const v=1-k/(NF-1),o=(j*NX+i)*3;perfil(hm,thr,v,_o);
      const n=rug*(0.3+v)+(fo>0?esp*Math.sin(v*9+x*0.05)*0.6*sstep(vF,vF+0.3,v):0);   // o relevo da espuma só aparece onde a espuma já desceu
      pa[o]=X+n*0.3;pa[o+1]=_o.y+n;pa[o+2]=_o.z+n*0.5;uv[(j*NX+i)*2]=armF;uv[(j*NX+i)*2+1]=v*0.999;
      corAgua(v,foB*sstep(vF,vF+0.3,v)*(0.82+0.18*v),thr,col);{const m=Math.max(fim,PE_MAR*Math.pow(sstep(0.2,0,v),1.4));col.lerp(C3.marCor,m);am[o/3]=m}ca[o]=col.r;ca[o+1]=col.g;ca[o+2]=col.b;fa[o/3]=C3._f}
    // cortina: na seção os fios são mais compridos no meio e curtos nas pontas (não um pente reto). toca: a cortina deste ponto já chega na água
    const thC=tc[i],lat=sstep(0.02,0.3,thC),Rr=hm*0.4*Math.min(thr,1.2),Lz=hm*0.54*Math.min(Math.max(thr,thC*0.8),1.3),shC=lerp(1,0.3+0.7*sino,soSec),wm=Math.min(1,Math.sqrt(thC)*1.05)*shC,cFr=Math.min(1,1.08*Math.pow(thC,1.2))*shC,qd=clamp((cFr+0.14*wm)/(1.14*wm*wm+1e-4),0,3),toca=sstep(0.8,0.98,cFr);   // cFr: fração da altura que o lençol desce ali (franja curta nas pontas, até o pé no meio)
    const zCai=zL+Lz*wm*(1+0.18*wm),lCai=Math.max(1.3,0.42*hm),latB=d<0?sstep(-150,-10,d):1;   // latB: atrás do pico o lençol vai rareando em fios até sumir na espuma (sem beirada reta)   // onde a cortina cai na água da frente: ali fica uma faixa de espuma
    const irr=0.35+0.65*Math.pow(0.5+0.5*Math.sin(x*0.083+t*1.7)*Math.sin(x*0.031-t*1.1+2),1.3);   // a espuma do respingo é irregular ao longo da onda, não uma placa
    // água da frente: do pé até a praia (com espuma que sobra atrás da crista)
    for(let k=0;k<NP;k++,j++){const w=Math.pow((k+1)/NP,2),o=(j*NX+i)*3,z=w*(48-Math.min(0,C3.ondaZ||0));   // linhas mais juntas perto do pé (a mistura de cor e a espuma da cortina ficam ali)
      pa[o]=X;pa[o+1]=-0.02-0.012*w;pa[o+2]=z+0.05*hm;uv[(j*NX+i)*2]=arm;uv[(j*NX+i)*2+1]=0.001;
      corAgua(0.05*(1-w),Math.min(1,fo*nasc*1.15)*Math.max(0,1-w*7)+(d>0?toca*0.45*irr*Math.pow(Math.max(0,1-Math.abs(z+0.05*hm-zCai)/lCai),1.6):0),0,col);{const m=Math.max(PE_MAR+(1-PE_MAR)*sstep(0,0.1,w),fim);col.lerp(C3.marCor,m);am[o/3]=m}ca[o]=col.r;ca[o+1]=col.g;ca[o+2]=col.b;fa[o/3]=C3._f}
    // cortina: o lip jogando pra frente e pra baixo (só perto da crista e nas seções que fecham)
    const aa=C3.cort.attributes.aAlt.array,uc=C3.cort.attributes.uv.array;   // uv.x da cortina: quanto a água deste ponto já chega no mar (lá embaixo ela fica mais branca)
    // As 8 primeiras linhas da folha (k de 0 a KR) dão a volta no ROLO do lip: saem da crista, sobem, dobram pra frente e voltam por baixo. As outras são o lençol, que cai da borda de baixo do rolo.
    // O rolo já existe pequeno e branco quando o lip está quase quebrando (armR) e engrossa e fica azul (água dobrando) quando o lençol cai (lat).
    const armR=sstep(0.5,1,arm)*sstep(-140,-40,d),rr=Math.min(hm*(0.03*armR*(1-lat)+0.074*sstep(0.02,0.5,thC)*sstep(-45,30,d)),hm*(0.03*armR+0.6*cFr))*(0.8+0.28*Math.sin(x*0.043+t*1.3)*Math.sin(x*0.017-t*0.7)+0.12*Math.sin(x*0.11+t*2.1)),fR=Math.max(lat,armR)*sstep(0.002,0.012,rr/Math.max(hm,0.05)),brR=arm*(1-0.9*lat);   // rolo fino demais não é desenhado (atrás do pico ele virava um risco escuro)
    const zc=zL+0.6*rr+0.1*Lz*wm,yc=hm-0.35*rr,zE=zc+0.41*rr,yE=yc-0.91*rr,zFim=Math.max(zE,zL+Lz*wm*(1+0.18*wm)),yFim=Math.min(yE,hm*Math.max(0,1+0.14*wm-1.14*wm*wm*qd));
    for(let k=0;k<NC;k++){const o=(k*NX+i)*3,u2=(k*NX+i)*2;
      if(k<=KR){const an=lerp(2.0,-1.15,(k-1)/(KR-1));pc[o]=X;pc[o+1]=k?yc+rr*Math.sin(an):hm;pc[o+2]=k?zc+rr*Math.cos(an):zL;aa[o/3]=0;
        corAgua(0.74,0,thr,col);fc[o/3]=fR;uc[u2]=brR;uc[u2+1]=k/KR}
      else{const s=(k-KR)/(NC-1-KR),w=s*wm,y=lerp(yE,yFim,0.12*s+0.88*s*s);
        pc[o]=X+0.04*hm*Math.sin(x*0.09+t*4)*w;pc[o+1]=y;pc[o+2]=lerp(zE,zFim,s*(1+0.18*s)/1.18);aa[o/3]=lerp(s,1-y/hm,toca);
        corAgua(0.86-0.3*w,0,thr,col);fc[o/3]=lat*latB;uc[u2]=toca;uc[u2+1]=1+s}
      cc[o]=col.r;cc[o+1]=col.g;cc[o+2]=col.b}
    // explosão de espuma: onde o lip bate (logo atrás da crista) e a espuma que rola atrás. Só nasce depois que a espuma branca da parede já apareceu, e vem rala e vai enchendo (nasc): assim não surgem bolas soltas
    if(C3.bol&&C3.bol.length<870&&(P.state!=='wipe'||(i&1))&&d<15&&d>-760&&nasc>0.5){const imp=d>-240,r=Math.random(),cn=0.3+0.7*nasc;
      if(Math.random()<(imp?(d>-120?0.5:0.32):0.1)*(WV.storm?1.2:1)*(0.55+0.45*nasc)){const hb=(imp?Math.max(hm,0.6):hm)*cn;
        C3.bol.push(imp?{sx:x,x:(Math.random()-0.5)*0.3,y:hb*(0.28+0.55*(1-nasc)+0.72*r*(0.4+0.6*nasc)),z:zL+hb*(0.25+0.45*Math.random()+(d>-120?0.55:0)),vx:(Math.random()-0.5)*0.4,vy:hb*(0.45+0.8*Math.random()),vz:hb*(0.15+0.35*Math.random()),
            t0:hb*(0.2+0.2*Math.random()),l:0.8+0.8*Math.random(),L:0,s:Math.random(),g:hb*1.6,a:sstep(0.5,0.95,nasc)}
          :{sx:x,x:(Math.random()-0.5)*0.4,y:hb*(0.55+0.5*r),z:zL+hb*(0.1+0.7*Math.random()),vx:(Math.random()-0.5)*0.3,vy:hb*0.25*Math.random(),vz:hb*0.3*Math.random(),
            t0:hb*(0.32+0.24*Math.random()),l:1.4+1.2*Math.random(),L:0,s:Math.random(),g:hb*0.6,a:sstep(0.5,0.95,nasc)});C3.bol[C3.bol.length-1].L=C3.bol[C3.bol.length-1].l}}
    // cerca de spray: na crista calma é só um fiozinho discreto; onde o lip está armando (arm) os tufos crescem e ficam fortes
    if(C3.spr){const ps=C3.spr.attributes.position.array,ai=C3.spr.attributes.aI.array,al=(0.04+0.11*hm)*(0.95+1.15*arm),it=clamp(nascS*(d>-30?1:0)*(0.4*(1-fim)+1.0*arm),0,1.5),vt=0.25+0.75*(1-Math.min(1,arm));   // rodada 3: penacho na crista INTEIRA. Na crista calma é um véu ralo de riscos soprado pra trás pelo vento (vt); onde o lip arma ele fica em pé, alto e forte
      ps[i*6]=X;ps[i*6+1]=hm-0.03+0.6*rr;ps[i*6+2]=zL+0.6*rr;ps[i*6+3]=X;ps[i*6+4]=hm+al*(1-0.25*vt)+0.6*rr;ps[i*6+5]=zL+0.6*rr-al*vt;ai[i*2]=it;ai[i*2+1]=it}
    // spray da crista: o vento joga o topo do lip pra trás em fiapos brancos (mais na frente da crista)
    if(d>-30&&C3.plu&&C3.plu.length<2350&&Math.random()<(0.016+0.05*Math.pow(Math.max(0,Math.sin(x*0.021+t*0.9)*Math.sin(x*0.047-t*0.6)),1.5)+1.1*Math.pow(arm,1.5))*Math.min(2,(C3.dtA||0.016)*60)*(1-fim)*nascS){
      const v0=Math.sqrt(1.1*Math.max(hm,0.3));   // sobem no máximo uns 25% da altura da onda
      C3.plu.push({sx:x,x:(Math.random()-0.5)*0.12,y:hm+0.02+0.65*rr,z:zL+0.04+0.6*rr,vx:(Math.random()-0.5)*0.25,vy:v0*(0.35+0.65*Math.random()),vz:-(0.3+0.8*Math.random())*v0*0.45,l:0.22+Math.random()*0.3})}
    // névoa e espuma: na crista quebrando e no lip que joga
    if(nasc>0.5&&C3.nev.length<1300&&Math.random()<(d<0&&d>-500?(P.state==='wipe'?0.1:0.5)*nasc:0)){
      const tp=d<0?2:1;C3.nev.push({sx:x,x:(Math.random()-0.5)*0.2,y:(d<0?hm*(0.6+Math.random()*0.5):hm)+0.05,z:zL+(Math.random()-0.2)*Rr,
        vx:(Math.random()-0.5)*0.6,vy:0.2+Math.random()*(tp*0.7),vz:0.6+Math.random()*1.6,l:0.7+Math.random()*1.0})}
  }
  C3.face.attributes.uv.needsUpdate=true;C3.face.attributes.aFoam.needsUpdate=true;C3.face.attributes.aMar.needsUpdate=true;C3.cort.attributes.aFoam.needsUpdate=true;C3.cort.attributes.aAlt.needsUpdate=true;C3.cort.attributes.uv.needsUpdate=true;
  if(C3.spr){C3.spr.attributes.position.needsUpdate=true;C3.spr.attributes.aI.needsUpdate=true}
  for(const g of[C3.face,C3.cort]){g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()}
}

function mexeMar(){const ox=MIR*camX*GM*XS;for(const m of[C3.marMat,C3.faceMat,C3.cortMat,C3.wkM.material,C3.sprM.material]){m.uniforms.uT.value=t;m.uniforms.uOff.value.set(ox,t*3.2)}
  C3.ceuMat.uniforms.uT.value=t;
  const ex=clamp(4.6/Math.max(0.5,FACE*GM*VY),0.45,2.6);C3.faceMat.uniforms.uEscX.value=C3.cortMat.uniforms.uEscX.value=C3.sprM.material.uniforms.uEscX.value=ex;   // as texturas acompanham o tamanho da onda (em onda pequena a câmera chega perto)
  const a=C3.mar.geometry.attributes.position.array,b=C3.marBase;
  for(let i=0;i<a.length;i+=3){a[i+1]=0.08*Math.sin((b[i]+ox)*0.15+t*1.3)+0.06*Math.sin(b[i+2]*0.21-t*1.7)}
  C3.mar.geometry.attributes.position.needsUpdate=true;C3.mar.geometry.computeVertexNormals()}

// =====================================================================================================================
// ONDA NOVA · o PERFIL VIVO (Maré, frente 1, rodada 1 · 23/12/2026). Tudo daqui pra baixo só roda com a variante 'onda' = 'nova' (painel Oficina, na pausa).
// Com a variante em 'clássica' nada disto é chamado e o jogo desenha o que sempre desenhou.
// A ideia (estudos em oficina\conhecimento\forma-da-onda.md e fisica-da-quebra.md): a onda tem um CORTE de verdade, que muda ao longo da crista.
//   ombro  : a rampa de sempre (perfil). O faceMundo ali é idêntico ao clássico.
//   lip    : sai do alto da parede, sobe até a crista e cai até o pé numa parábola de queda livre (é um jato de água). Tem espessura: é um sólido, com dorso (por cima) e teto (por baixo).
//   parede : embaixo do lip ela recua e fica oca (curva de Bézier que chega no ponto de saída do lip com a mesma direção). O vão entre a parede e o lip é o tubo, e por dentro é escuro.
//   espuma : atrás da frente da quebra o mesmo corpo vira a frente arredondada da massa de espuma.
// tau = fase do lip em cada ponto da crista: 0 = ainda não saiu, 1 = a ponta tocou o pé. Ele sai dos mesmos números que o montaOnda clássico usa (throwAt, frente da quebra, seção),
// então o lip novo toca o pé onde o lençol clássico tocava. Só o desenho lê o tamanho: a boca (o trecho em que o lip ainda está no ar) é mais comprida na onda grande,
// porque o lip leva 0,6 x raiz(altura em metros) segundos pra cair (0,47 s em 2 pés, 0,8 s em 6, 1,1 s em 11, 1,5 s em 20). O relógio da física não muda.
// Contrato com a física: faceMundo(x,h) continua levando h de 0 (pé) a FACE (lip da física). Onde tem lip por cima, essa mesma faixa é ESPREMIDA na parede oca, que termina mais baixo
// (até 77% da altura no rolo fechado): quem a física põe "no lip" aparece no alto da parede, já embaixo do teto. tetoMundo(x) devolve onde está o teto (ninguém usa ainda; é pra física do tubo).
const NV={ND:13,NT:11,f:{tau:0,s:0},q:{},z:new Float32Array(16),y:new Float32Array(16),a:new Float32Array(16),e:new Float32Array(16),nz:new Float32Array(16),ny:new Float32Array(16),pd:new Float32Array(16),pt:new Float32Array(16)};
for(let r=0;r<NV.ND;r++)NV.pd[r]=Math.sqrt(Math.max(0,1-Math.pow(r/(NV.ND-1),6)));for(let r=0;r<NV.NT;r++)NV.pt[r]=Math.sqrt(Math.max(0,1-Math.pow(1-r/(NV.NT-1),6)));   // a ponta do lip é arredondada: a espessura fecha em zero
function ondaNovaOn(){return typeof OFICINA!=='undefined'&&OFICINA.variante('onda')==='nova'}
// a chave "Onda: clássica ou nova" do painel passa a existir de verdade (caixapreta.js carrega por último e registra a chave como "ainda não existe"; aqui ela é registrada de novo, pronta)
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('load',function(){try{if(typeof OFICINA!=='undefined')OFICINA.registra('onda','Onda',{classica:'clássica',nova:'nova'},true)}catch(e){}});
function nvDesliga(){C3.nova=false;if(C3.lipM)C3.lipM.visible=false;if(C3.faceM&&C3.faceMat)C3.faceM.material=C3.faceMat;if(C3.cortM&&C3.faceM)C3.cortM.visible=C3.faceM.visible}
// malha do lip: uma grade só, NX colunas ao longo da crista e ND + NT linhas dando a volta no lip (dorso da raiz até a ponta, teto da ponta até a raiz). Onde não tem lip as linhas colapsam num ponto.
// É filha da malha da face: anda, some e aparece junto com ela (tela do pico, onda chegando na remada).
function nvMonta(){const NX=C3.NX,NL=NV.ND+NV.NT,g=grade(NX,NL),n=NX*NL;
  g.setAttribute('aL',new THREE.BufferAttribute(new Float32Array(n*4),4));g.setAttribute('aK',new THREE.BufferAttribute(new Float32Array(n*4),4));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*3),3));
  C3.lip=g;C3.lipMat=materialLip(C3.faceMat,C3.cortMat);C3.lipM=new THREE.Mesh(g,C3.lipMat);C3.lipM.frustumCulled=false;C3.lipM.renderOrder=-0.5;C3.faceM.add(C3.lipM);
  // a face ganha um atributo (aSomb: quanto cada ponto está embaixo do lip) e um segundo material, igual ao de sempre mais a sombra de dentro do tubo. Os dois materiais dividem os mesmos uniforms
  C3.face.setAttribute('aSomb',new THREE.BufferAttribute(new Float32Array(NX*C3.NY),1));C3.faceMatN=materialAgua({pintas:true,marola:0.85,marolaB:0.75,escB:1.4,espec:0.03,nova:true});for(const k in C3.faceMat.uniforms)C3.faceMatN.uniforms[k]=C3.faceMat.uniforms[k]}   // renderOrder: depois do rastro e do borrifo, antes das nuvens de espuma (como a cortina clássica)
// normais do lip, só nas colunas que têm lip (i0 a i1): produto das duas direções da grade (ao longo do lip e ao longo da crista). O dorso e o teto não se misturam na ponta.
function nvNormais(g,NX,NL,ND,i0,i1){const p=g.attributes.position.array,n=g.attributes.normal.array;
  for(let r=0;r<NL;r++){const ra=r===0||r===ND?r:r-1,rb=r===ND-1||r===NL-1?r:r+1;
    for(let i=i0;i<=i1;i++){const A=(ra*NX+i)*3,B=(rb*NX+i)*3,C=(r*NX+(i>0?i-1:i))*3,D=(r*NX+(i<NX-1?i+1:i))*3,ux=p[B]-p[A],uy=p[B+1]-p[A+1],uz=p[B+2]-p[A+2],vx=p[D]-p[C],vy=p[D+1]-p[C+1],vz=p[D+2]-p[C+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1,o=(r*NX+i)*3;n[o]=nx/l;n[o+1]=ny/l;n[o+2]=nz/l}}
  g.attributes.normal.needsUpdate=true}
// números da onda inteira, uma vez por quadro. o = ocura (0,12 amêndoa rente à parede, 0,5 redondo tipo Pipeline, 1 laje); e0 = espessura do lip na raiz, em alturas de onda;
// T = segundos que o lip leva da saída ao toque; L = comprimento da boca ao longo da crista, em unidades do jogo (T x velocidade da frente da quebra);
// B, C, D = pontos da Bézier da parede oca cheia (o pé é a origem), em alturas de onda; D é de onde o lip sai.
function nvOnda(){const W=C3.nvW||(C3.nvW={}),hol=WV.hollow===undefined?1:WV.hollow,o=clamp(0.35+0.75*(hol-1),0.12,1),e0=0.06+0.16*Math.pow(clamp((o-0.15)/0.85,0,1),1.6);
  W.o=o;W.e0=e0;W.yA=1-e0;W.zH=lerp(-0.34,-0.50,o);W.yH=0.85*W.yA;W.lanceF=lerp(0.30,1.10,o);
  const rH=W.yA-W.yH,bH=2*rH+2*Math.sqrt(rH*W.yA),dl=Math.hypot(W.lanceF,bH),m1=0.5*Math.abs(W.zH)+0.15,m2=0.34;
  W.Bz=-m1;W.Cz=W.zH-m2*W.lanceF/dl;W.Cy=W.yH-m2*bH/dl;W.Dz=W.zH;W.Dy=W.yH;
  W.T=0.6*Math.sqrt(0.3048*Math.max(1.5,WV.ft||6));W.L=Math.max(40,(WV.curlV||248)*TS*W.T);return W}
// o lip de UM ponto da crista, em metros (y = altura acima do pé, z = pra praia, pé em z = 0). hm = altura da face ali; zL = z do topo da rampa clássica; tau, s (quanto a parede já é a oca) e viv (1 = água, 0 = já é espuma).
// Teto (lado de baixo): z = zc + lance x t, y = yc + b x t - k x t x t, com t de 0 (raiz) a tau (ponta). É a trajetória de uma gota em queda livre: sobe até a crista e toca y = 0 em t = 1.
function nvLip(hm,zL,tau,s,viv,W,q){const yc=lerp(1,W.yH,s),r=Math.max(0,W.yA-yc),b=2*r+2*Math.sqrt(r*W.yA);
  q.tau=tau;q.hm=hm;q.zc=lerp(zL,W.zH*hm,s);q.yc=yc*hm;q.lance=W.lanceF*sstep(0,0.45,tau)*lerp(0.55,1,viv)*hm;q.b=b*hm;q.k=(yc+b)*hm;q.esp=W.e0*sstep(0,0.15,tau)*lerp(0.4,1,s)*hm;
  q.yP=Math.max(0,q.yc+q.b*tau-q.k*tau*tau);q.zP=q.zc+q.lance*tau;return q}
// tau e s (quanto a parede é oca) num x qualquer, lidos da última onda montada. false = fora da janela desenhada
function nvCol(x){const a=C3.nvTau;if(!a)return false;const n=C3.NX-1,f=(x-C3.nvX0)/(C3.nvX1-C3.nvX0)*n;if(!(f>=0&&f<=n))return false;
  const i=Math.min(n-1,f|0),u=f-i,F=NV.f;F.tau=a[i]+(a[i+1]-a[i])*u;F.s=C3.nvS[i]+(C3.nvS[i+1]-C3.nvS[i])*u;return true}
// faceMundo da onda nova. Devolve false onde a conta clássica vale (ombro, água lisa da frente, espuma): aí quem responde é o faceMundo de sempre.
function faceMundoNova(x,h,zx,out){if(!nvCol(x)||NV.f.s<0.003)return false;
  const hu=h*GM*(h<0?VY:VYf()*afunda(x));if(hu<0)return false;
  const W=C3.nvW,s=NV.f.s,hm=hFace(x,janIni(),camX+3200),thr=throwAt(x)*(x-curlX<-40?0:1),X=MIR*(x-camX)*GM*XS,yT=lerp(1,W.Dy,s);
  if(hu<=hm){const alvo=hu/hm*yT,c3=3*W.Cy,dd=W.Dy-c3;let v=hu/hm,lo=0,hi=1;   // acha o ponto da parede que está nessa altura (a altura cresce sempre com v: Newton com cerca)
    for(let n=0;n<7;n++){const g=(1-s)*v+s*v*v*(c3+dd*v)-alvo;if(g>0)hi=v;else lo=v;if(Math.abs(g)<1e-5)break;const dg=(1-s)+s*3*v*(2*W.Cy+dd*v);let nv=dg>1e-5?v-g/dg:-1;if(!(nv>lo&&nv<hi))nv=(lo+hi)/2;v=nv}
    perfil(hm,thr,v,_o);const u=1-v,zb=3*u*u*v*W.Bz+3*u*v*v*W.Cz+v*v*v*W.Dz;out.set(X,alvo*hm,lerp(_o.z,zb*hm,s)+(zx||0)*GM)}
  else{perfil(hm,thr,1,_o);out.set(X,yT*hm+(hu-hm),lerp(_o.z,W.Dz*hm,s)+(zx||0)*GM+(hu-hm)*0.35)}
  return true}
// tetoMundo(x): onde está o lado de baixo do lip naquele ponto da onda. null = ali não tem lip (ou a variante 'onda' está em 'clássica', que não tem teto desenhado).
// Tudo em METROS, no sistema do faceMundo: y = altura acima do pé da onda, z = pra praia (o pé fica em z = 0). Campos:
//   tau (0 = lip saindo, 1 = a ponta tocou o pé) · hm (altura da face ali) · zc, yc (de onde o lip sai da parede) · lance, b, k (teto: z = zc + lance x t, y = yc + b x t - k x t x t, t de 0 a tau)
//   zP, yP (a ponta do lip agora) · zToque (onde a ponta vai tocar a água, em t = 1) · esp (espessura do lip na raiz) · espuma (0 = água, 1 = aquele trecho já virou a bola de espuma)
//   tetoEm(z): altura do teto em cima daquele z (Infinity se o lip não chega até lá) · cortinaEm(y): z da cortina naquela altura (null se o lip ainda não desceu até ali)
// Sugestão do estudo pra física do tubo: dentro = tau > 0,55 e o surfista entre a parede e a cortina; bateu no teto = cabeça acima de tetoEm(z dele); bola de espuma = espuma > 0,3.
// O objeto devolvido é reaproveitado a cada chamada (copie o que for guardar). Vale pro último quadro desenhado.
const _teto={tau:0,hm:0,zc:0,yc:0,lance:0,b:0,k:0,zP:0,yP:0,zToque:0,esp:0,espuma:0,
  tetoEm(z){if(this.lance<1e-6)return Infinity;const t=(z-this.zc)/this.lance;return t<0||t>this.tau?Infinity:this.yc+this.b*t-this.k*t*t},
  cortinaEm(y){const q=this.b*this.b-4*this.k*(y-this.yc);if(q<0||this.k<1e-6)return null;const t=(this.b+Math.sqrt(q))/(2*this.k);return t>this.tau+1e-6?null:this.zc+this.lance*t}};
function tetoMundo(x){if(!C3.nova||!nvCol(x)||NV.f.tau<0.03)return null;
  const d=dOnda(x),hm=hFace(x,janIni(),camX+3200),thr=(d<-40?0:throwAt(x))*(C3.nasc||0),viv=sstep(-100,0,d);perfil(hm,thr,1,_o2);
  const q=nvLip(hm,_o2.z,NV.f.tau,NV.f.s,viv,C3.nvW,NV.q),T=_teto;T.tau=q.tau;T.hm=hm;T.zc=q.zc;T.yc=q.yc;T.lance=q.lance;T.b=q.b;T.k=q.k;T.zP=q.zP;T.yP=q.yP;T.zToque=q.zc+q.lance;T.esp=q.esp;T.espuma=1-viv;return T}

function montaOndaNova(){
  escalaOnda();if(!C3.leq)montaLeque();if(!C3.lipM)nvMonta();
  C3.nova=true;C3.cortM.visible=false;C3.faceM.material=C3.faceMatN;   // o lençol clássico (peça solta, pendurada na crista) não é desenhado
  {const o=WV.onda,f=o&&o===MAR.atual?o.frenteLocal(-MAR.lado):undefined;C3.outra=f===undefined?undefined:f<0?-300:f}
  {const m=P.rem||0;C3.ondaZ=P.state==='remada'?(P.perde&&m>REM_C?(C3.ondaZ||0)+(C3.dtA||0.016)*5:Math.min(0,(m-REM_C)*REM_T*MAR_MPS)):0;
    for(const q of[C3.faceM,C3.cortM,C3.sprM,C3.bolP.obj,C3.pluP.obj,C3.pluL,C3.nevP.obj])q.position.z=C3.ondaZ}
  const NX=C3.NX,NB=C3.NB,NF=C3.NF,NP=C3.NP,ND=NV.ND,NT=NV.NT,x0=janIni(),x1=camX+3200,W=nvOnda();
  const pa=C3.face.attributes.position.array,ca=C3.face.attributes.color.array,uv=C3.face.attributes.uv.array,fa=C3.face.attributes.aFoam.array,am=C3.face.attributes.aMar.array,sb=C3.face.attributes.aSomb.array;
  const lp=C3.lip.attributes.position.array,lc=C3.lip.attributes.color.array,lL=C3.lip.attributes.aL.array,lK=C3.lip.attributes.aK.array,lU=C3.lip.attributes.uv.array;
  const col=C3.col||(C3.col=new THREE.Color());
  const fm=WV.form===undefined?1:WV.form,dtN=Math.min(0.05,C3.dtA||0.016);C3.nasc=Math.min(sstep(0.62,0.99,fm),(C3.nasc||0)+dtN/0.8);
  const nasc=C3.nasc,nascS=sstep(0.25,0.7,fm),ft=C3.pluP.obj.material,hW=FACE*GM*VY;ft.size=clamp(0.05+0.03*hW,0.08,0.32);
  // ----- 1. a fase do lip (tau) ao longo da crista
  // semente: onde o lençol clássico já chegava no pé, tau = 1 (mesma conta: throwAt do pico sem a seção, dividido pelo quanto a onda é oca; BQ0 e BQ1 são os da boca clássica).
  // Atrás da frente da quebra o lip fica (tau = 1) e vira espuma. Na seção que fecha, o lip começa a sair antes, pra tocar o pé na mesma hora em que o lençol clássico tocava (0,45 s depois de armar).
  const tA=C3.nvTau||(C3.nvTau=new Float32Array(NX)),sA=C3.nvS||(C3.nvS=new Float32Array(NX)),sd=C3.nvSd||(C3.nvSd=new Float32Array(NX)),tq=C3.thQ||(C3.thQ=new Float32Array(NX)),to=C3.thO||(C3.thO=new Float32Array(NX));
  const BQ0=0.69,BQ1=0.84,hol=WV.hollow===undefined?1:WV.hollow,hN=Math.max(0.2,hol),kH=1.05*Math.max(1,Math.min(1.3,hol)),sec0=typeof SEC!=='undefined'?SEC:null,tzC=WV.tubeZ;
  const tSec=sec0&&sec0.kind==='close'?clamp(1-(((1-clamp(sec0.k,0,1))*SEC_ARMA+0.45-(sec0.tq||0))/TS)/W.T,0,1):0;
  C3.nvX0=x0;C3.nvX1=x1;
  for(let i=0;i<NX;i++){const x=x0+(x1-x0)*i/(NX-1),d1=x-curlX,d=dOnda(x);if(sec0)SEC=null;const q=throwAt(x)/hN;if(sec0)SEC=sec0;tq[i]=q;to[i]=0;let c=d1>=0?sstep(BQ0,BQ1,q):0;
    if(C3.outra>-250){const dO=-x-C3.outra;if(dO>-200&&dO>d1&&x<curlX-60){if(sec0)SEC=null;const jo=throwAt(curlX+dO),q2=jo/hN;if(sec0)SEC=sec0;const pt=sstep(60,260,curlX-x);tq[i]=Math.max(q,q2*pt);to[i]=jo*pt;if(dO>=0)c=Math.max(c,sstep(BQ0,BQ1,q2)*pt)}}
    if(tSec>0&&x>sec0.x0&&x<sec0.x1){const rq=Math.min(Math.max(70,FACE*0.7),(sec0.x1-sec0.x0)*0.3);c=Math.max(c,tSec*sstep(0,rq,x-sec0.x0)*sstep(0,rq,sec0.x1-x)/kH)}
    sd[i]=(d<0?1:Math.min(1,c*kH))*nasc}
  // a boca: à frente de onde o lip toca, ele ainda está no ar. tau cai em linha reta com a distância (distância ao longo da crista = tempo), até zero em L
  {const dec=(x1-x0)/(NX-1)/W.L;let r=0;for(let i=0;i<NX;i++){r=Math.max(sd[i],r-dec);tA[i]=r}r=0;for(let i=NX-1;i>=0;i--){r=Math.max(sd[i],r-dec);if(r>tA[i])tA[i]=r}
    for(let i=0;i<NX;i++)sd[i]=(tA[Math.max(0,i-1)]+2*tA[i]+tA[Math.min(NX-1,i+1)])/4;tA.set(sd)}
  // ----- 2. coluna por coluna: o corpo da onda (costas, parede, água da frente) e o lip
  const Q=NV.q,zs=NV.z,ys=NV.y,ar=NV.a,es=NV.e,nzA=NV.nz,nyA=NV.ny,pdA=NV.pd,ptA=NV.pt,NL=ND+NT;let iL0=NX,iL1=-1;
  for(let i=0;i<NX;i++){
    const x=x0+(x1-x0)*i/(NX-1),X=MIR*(x-camX)*GM*XS,d=dOnda(x),hm=hFace(x,x0,x1),thr0=Math.max(throwAt(x),to[i]),thr=(d<-40?0:thr0)*nasc,fim=1-sstep(x0,x0+260,x)*sstep(x1,x1-700,x)*sstep(0,0.35,fimOnda(x));
    const emS=sec0&&x>sec0.x0-40&&x<sec0.x1+40,sino=emS?Math.pow(Math.max(0,Math.sin(Math.PI*clamp((x-sec0.x0)/(sec0.x1-sec0.x0),0,1))),0.7):1;
    const armS=emS?clamp(sec0.k*1.2-0.4*(1-sino),0,1)*clamp((x-sec0.x0+40)/60,0,1)*clamp((sec0.x1+40-x)/60,0,1)*(sec0.kind==='close'?1:0.35):0;
    const arm=Math.max(armS,(d<=0?1:Math.max(Math.pow(sstep(0.12,0.7,tq[i]),1.5),x<curlX?0.8*sstep(260,0,d):0))*nasc)*(1-fim);
    const tau=tA[i],viv=sstep(-100,0,d),s=sstep(0,0.8,tau)*viv;sA[i]=s;   // s: a parede vai ficando oca ao longo da boca inteira (se fosse depressa, ela dobrava numa quina)
    const armF=arm*(1-sstep(0.04,0.25,tau));   // onde o lip já saiu, o branco da crista foi com ele (a parede embaixo fica limpa)
    const foB=sstep(20,-110,d),vF=1-1.3*nasc*nasc,fo=foB*nasc,rug=0.012*Math.sin(x*0.07+t*3)+0.008*Math.sin(x*0.13-t*2.3),esp=fo*0.3*hm*(0.5+0.5*Math.sin(x*0.045+t*1.6)*Math.sin(x*0.019-t*0.9+1.3));
    perfil(hm,thr,1,_o2);const zL=_o2.z;nvLip(hm,zL,tau,s,viv,W,Q);
    const zc=Q.zc,yc=Q.yc,lance=Q.lance,b=Q.b,k=Q.k,yP=Q.yP,zP=Q.zP,cob=sstep(0.12,0.5,tau)*viv,toca=sstep(0.88,1,tau)*viv;   // cob: quanto o lip já cobre a parede (sombra lá dentro)
    // o lip primeiro (o corpo precisa saber onde fica a raiz do dorso). Linhas 0 a ND-1: dorso, da raiz até a ponta
    let yTopo=yc,zTopo=zc,comp=0,zR=zc,yR=yc;
    if(tau<1e-4){for(let r=0;r<NL;r++){const o=(r*NX+i)*3;lp[o]=X;lp[o+1]=yc;lp[o+2]=zc}}   // sem lip aqui: as linhas colapsam no topo da parede (nenhuma conta a mais)
    else{if(i<iL0)iL0=i;iL1=i;
    for(let r=0;r<ND;r++){const u=r/(ND-1),tt=tau*u,zt=zc+lance*tt,yt=Math.max(0,yc+b*tt-k*tt*tt);let gz=lance,gy=b-2*k*tt;const gl=Math.hypot(gz,gy);if(gl>1e-6){gz/=gl;gy/=gl}else{gz=1;gy=0}
      zs[r]=zt;ys[r]=yt;nzA[r]=-gy;nyA[r]=gz;es[r]=Q.esp*lerp(1,0.35,tt)*pdA[r];if(r)comp+=Math.hypot(zt-zs[r-1],yt-ys[r-1]);ar[r]=comp}
    const pres=1-fim,bran=arm*(1-0.85*sstep(0.1,0.5,tau)),esm=(1-viv)*nasc,onda=0.02*hm*Math.sin(x*0.06+t*3.1)*viv;corAgua(0.6,0,thr,col);
    for(let r=0;r<ND;r++){const u=r/(ND-1),o=(r*NX+i)*3,o4=(r*NX+i)*4,o2=(r*NX+i)*2,zd=zs[r]+nzA[r]*es[r]+onda*u*u,yd=Math.max(0.004,ys[r]+nyA[r]*es[r]);
      lp[o]=X;lp[o+1]=yd;lp[o+2]=zd;lc[o]=col.r;lc[o+1]=col.g;lc[o+2]=col.b;lL[o4]=u;lL[o4+1]=comp-ar[r];lL[o4+2]=es[r];lL[o4+3]=ar[r];lK[o4]=bran;lK[o4+1]=toca;lK[o4+2]=tau;lK[o4+3]=pres;lU[o2]=esm;lU[o2+1]=0;
      if(yd>yTopo){yTopo=yd;zTopo=zd}}
    zR=zs[0]+nzA[0]*es[0];yR=Math.max(0.004,ys[0]+nyA[0]*es[0]);
    // linhas ND a ND+NT-1: teto, da ponta de volta até a raiz (que é o topo da parede)
    for(let r=0;r<NT;r++){const u=1-r/(NT-1),tt=tau*u,rr=(ND+r)*NX+i,o=rr*3,o4=rr*4,o2=rr*2,fa2=u*(ND-1),ia=Math.min(ND-2,fa2|0),a2=lerp(ar[ia],ar[ia+1],fa2-ia);
      lp[o]=X;lp[o+1]=Math.max(0,yc+b*tt-k*tt*tt);lp[o+2]=zc+lance*tt+onda*u*u;lc[o]=col.r;lc[o+1]=col.g;lc[o+2]=col.b;
      lL[o4]=u;lL[o4+1]=comp-a2;lL[o4+2]=Q.esp*lerp(1,0.35,tt)*ptA[r];lL[o4+3]=a2;lK[o4]=0;lK[o4+1]=toca;lK[o4+2]=tau;lK[o4+3]=pres;lU[o2]=esm;lU[o2+1]=1}}
    let j=0;
    // costas da onda: do mar lá atrás até a raiz do dorso do lip
    for(let kk=0;kk<NB;kk++,j++){const w=1-kk/(NB-1),o=(j*NX+i)*3;
      pa[o]=X;pa[o+1]=yR*(1-Math.pow(w,1.6))+esp*0.3;pa[o+2]=zR-hm*2.4*w-0.3*w;uv[(j*NX+i)*2]=arm;uv[(j*NX+i)*2+1]=0.5;
      corAgua(0.4+0.35*(1-w),fo*0.8+0.9*arm*sstep(0.3,0,w),0,col);{const m=Math.max(fim,w*w);col.lerp(C3.marCor,m);am[o/3]=m}ca[o]=col.r;ca[o+1]=col.g;ca[o+2]=col.b;fa[o/3]=C3._f;sb[o/3]=kk===NB-1?0.9*cob*sstep(0.3,0.6,tau):0}   // a última linha é a raiz do lip: por dentro dele é escuro
    // parede: do ponto de onde o lip sai até o pé. Mistura da rampa clássica com a parede oca (s); embaixo do lip fica na sombra
    for(let kk=0;kk<NF;kk++,j++){const v=1-kk/(NF-1),o=(j*NX+i)*3;perfil(hm,thr,v,_o);const u=1-v,yb=v*v*(3*W.Cy*u+W.Dy*v)*hm,zb=(3*u*u*v*W.Bz+3*u*v*v*W.Cz+v*v*v*W.Dz)*hm,y=lerp(_o.y,yb,s),z=lerp(_o.z,zb,s);
      const n=rug*(0.3+v)+(fo>0?esp*Math.sin(v*9+x*0.05)*0.6*sstep(vF,vF+0.3,v):0);
      pa[o]=X+n*0.3;pa[o+1]=y+n;pa[o+2]=z+n*0.5;uv[(j*NX+i)*2]=armF;uv[(j*NX+i)*2+1]=lerp(v,yb/Math.max(yc,0.01),s)*0.999;   // uv.y = fração da altura (a textura da parede não estica onde a curva é a oca)
      corAgua(v,foB*sstep(vF,vF+0.3,v)*(0.82+0.18*v),thr,col);{const m=Math.max(fim,PE_MAR*Math.pow(sstep(0.2,0,v),1.4));col.lerp(C3.marCor,m);am[o/3]=m}
      sb[o/3]=cob*sstep(yP-0.32*hm,yP+0.06*hm,y);
      ca[o]=col.r;ca[o+1]=col.g;ca[o+2]=col.b;fa[o/3]=C3._f}
    // água da frente: do pé até a praia. Onde a ponta do lip bate fica uma faixa de espuma; entre o pé e a cortina (o chão do tubo) é sombra
    const lCai=Math.max(1.3,0.42*hm),irr=0.35+0.65*Math.pow(0.5+0.5*Math.sin(x*0.083+t*1.7)*Math.sin(x*0.031-t*1.1+2),1.3);
    for(let kk=0;kk<NP;kk++,j++){const w=Math.pow((kk+1)/NP,2),o=(j*NX+i)*3,z=w*(48-Math.min(0,C3.ondaZ||0));
      pa[o]=X;pa[o+1]=-0.02-0.012*w;pa[o+2]=z+0.05*hm;uv[(j*NX+i)*2]=arm;uv[(j*NX+i)*2+1]=0.001;
      corAgua(0.05*(1-w),Math.min(1,fo*nasc*1.15)*Math.max(0,1-w*7)+(d>0?toca*0.45*irr*Math.pow(Math.max(0,1-Math.abs(z+0.05*hm-zP)/lCai),1.6):0),0,col);{const m=Math.max(PE_MAR+(1-PE_MAR)*sstep(0,0.1,w),fim);col.lerp(C3.marCor,m);am[o/3]=m}
      sb[o/3]=cob*sstep(0.45,0.9,tau)*(1-sstep(zP-0.25*hm,zP+0.05*hm,z+0.05*hm));
      ca[o]=col.r;ca[o+1]=col.g;ca[o+2]=col.b;fa[o/3]=C3._f}
    // espuma, spray e névoa: as mesmas contas da onda clássica (a espuma com corpo fica pra próxima rodada), presas na crista nova
    const Rr=hm*0.4*Math.min(thr,1.2);
    if(C3.bol&&C3.bol.length<870&&(P.state!=='wipe'||(i&1))&&d<15&&d>-760&&nasc>0.5){const imp=d>-240,r=Math.random(),cn=0.3+0.7*nasc;
      if(Math.random()<(imp?(d>-120?0.5:0.32):0.1)*(WV.storm?1.2:1)*(0.55+0.45*nasc)){const hb=(imp?Math.max(hm,0.6):hm)*cn;
        C3.bol.push(imp?{sx:x,x:(Math.random()-0.5)*0.3,y:hb*(0.28+0.55*(1-nasc)+0.72*r*(0.4+0.6*nasc)),z:zL+hb*(0.25+0.45*Math.random()+(d>-120?0.55:0)),vx:(Math.random()-0.5)*0.4,vy:hb*(0.45+0.8*Math.random()),vz:hb*(0.15+0.35*Math.random()),
            t0:hb*(0.2+0.2*Math.random()),l:0.8+0.8*Math.random(),L:0,s:Math.random(),g:hb*1.6,a:sstep(0.5,0.95,nasc)}
          :{sx:x,x:(Math.random()-0.5)*0.4,y:hb*(0.55+0.5*r),z:zL+hb*(0.1+0.7*Math.random()),vx:(Math.random()-0.5)*0.3,vy:hb*0.25*Math.random(),vz:hb*0.3*Math.random(),
            t0:hb*(0.32+0.24*Math.random()),l:1.4+1.2*Math.random(),L:0,s:Math.random(),g:hb*0.6,a:sstep(0.5,0.95,nasc)});C3.bol[C3.bol.length-1].L=C3.bol[C3.bol.length-1].l}}
    if(C3.spr){const ps=C3.spr.attributes.position.array,ai=C3.spr.attributes.aI.array,al=(0.04+0.11*hm)*(0.95+1.15*arm),it=clamp(nascS*(d>-30?1:0)*(0.4*(1-fim)+1.0*arm),0,1.5),vt=0.25+0.75*(1-Math.min(1,arm));
      ps[i*6]=X;ps[i*6+1]=yTopo-0.03;ps[i*6+2]=zTopo;ps[i*6+3]=X;ps[i*6+4]=yTopo+al*(1-0.25*vt);ps[i*6+5]=zTopo-al*vt;ai[i*2]=it;ai[i*2+1]=it}
    if(d>-30&&C3.plu&&C3.plu.length<2350&&Math.random()<(0.016+0.05*Math.pow(Math.max(0,Math.sin(x*0.021+t*0.9)*Math.sin(x*0.047-t*0.6)),1.5)+1.1*Math.pow(arm,1.5))*Math.min(2,(C3.dtA||0.016)*60)*(1-fim)*nascS){
      const v0=Math.sqrt(1.1*Math.max(hm,0.3));
      C3.plu.push({sx:x,x:(Math.random()-0.5)*0.12,y:yTopo+0.02,z:zTopo+0.04,vx:(Math.random()-0.5)*0.25,vy:v0*(0.35+0.65*Math.random()),vz:-(0.3+0.8*Math.random())*v0*0.45,l:0.22+Math.random()*0.3})}
    if(nasc>0.5&&C3.nev.length<1300&&Math.random()<(d<0&&d>-500?(P.state==='wipe'?0.1:0.5)*nasc:0)){
      const tp=d<0?2:1;C3.nev.push({sx:x,x:(Math.random()-0.5)*0.2,y:(d<0?hm*(0.6+Math.random()*0.5):hm)+0.05,z:zL+(Math.random()-0.2)*Rr,
        vx:(Math.random()-0.5)*0.6,vy:0.2+Math.random()*(tp*0.7),vz:0.6+Math.random()*1.6,l:0.7+Math.random()*1.0})}
  }
  C3.face.attributes.uv.needsUpdate=true;C3.face.attributes.aFoam.needsUpdate=true;C3.face.attributes.aMar.needsUpdate=true;C3.face.attributes.aSomb.needsUpdate=true;
  if(C3.spr){C3.spr.attributes.position.needsUpdate=true;C3.spr.attributes.aI.needsUpdate=true}
  {const g=C3.face;g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere()}
  {const g=C3.lip;for(const a of['position','color','aL','aK','uv'])g.attributes[a].needsUpdate=true;if(iL1>=iL0)nvNormais(g,NX,NL,ND,Math.max(0,iL0-1),Math.min(NX-1,iL1+1));C3.lipM.visible=iL1>=iL0;C3.lipMat.uniforms.uLado.value=MIR}
}
