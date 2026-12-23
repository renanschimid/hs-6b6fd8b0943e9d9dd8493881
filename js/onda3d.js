//# onda3d.js · a onda e a água em 3D: cores da água por pico (AGUA), texturas do mar, grade da malha, forma da onda (hFace, perfil, faceMundo), montaOnda e o mar que mexe (mexeMar).
//# Dono: Maré. Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# Carrega depois de cena.js. Nada aqui olha pra roupa, cabelo ou pose do atleta.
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
function faceMundo(x,h,zx,out){const x0=janIni(),x1=camX+3200,hm=hFace(x,x0,x1),thr=throwAt(x)*(x-curlX<-40?0:1),hu=h*GM*(h<0?VY:VYf()*afunda(x));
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
