//# prancha3d.js · a prancha em 3D: modelos (SHAPES), casco, pintura, adesivo, quilhas, montaPrancha e a vitrine da tela de escolha.
//# Dono: Shaper (forma e casco). Pintura e adesivos são personalização: falar com o Tinoco antes de mudar. Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar.
//# Carrega depois de cena.js (usa C3). Roda ao carregar: começa a buscar modelos/wavee-logo.png (WVL).
//# Linhas do cenario.js antigo que vieram pra cá: 369 a 486.
// ----- PRANCHA (Shaper, rodada 3): tudo que constrói e pinta a prancha mora aqui (casco, contorno, pintura, quilhas e brilho).
// Eixos: bico em +X, deck em +Y (o meio do deck fica em y=0.085, onde os pés pisam), largura em Z. Medidas em metros.
// SHAPES dá o contorno e as curvas de cada modelo, como numa prancha de verdade:
//   pl: onde fica o ponto mais largo (-1 rabeta, +1 bico). bn e bq: curva do bico (bq perto de 1 = pontudo, 0.5 = redondo).
//   rt: largura da ponta da rabeta em fração da largura (0 = fecha em ponta, "pin"). rn e rq: curva da rabeta. rc: raio do canto da rabeta reta.
//   V: fundura do recorte em "V" da rabeta de andorinha. T: espessura. rb e rr: quanto o bico e a rabeta levantam (rocker).
//   fil: 1 = filete fino contornando a borda. marca: sinal pequeno e genérico perto do bico (nada de marca de verdade). pad: 0 = sem antiderrapante.
const SHAPES={
  long:   {pl:0.00,bn:4.2,bq:0.50,rt:0.30,rn:2.6,rq:0.70,rc:0.06, V:0,   T:0.074,rb:0.20,rr:0.070,fil:1,marca:'',pad:0},
  short:  {pl:0.04,bn:2.3,bq:1.08,rt:0.34,rn:2.3,rq:0.80,rc:0.035,V:0,   T:0.058,rb:0.21,rr:0.062,fil:0,marca:'losango'},
  fish:   {pl:0.10,bn:2.6,bq:0.82,rt:0.58,rn:2.2,rq:0.80,rc:0,    V:0.20,T:0.062,rb:0.14,rr:0.036,fil:1,marca:'circulo'},
  twin:   {pl:0.05,bn:2.4,bq:0.92,rt:0.48,rn:2.3,rq:0.80,rc:0,    V:0.12,T:0.060,rb:0.16,rr:0.042,fil:0,marca:'pontos'},
  hibrida:{pl:0.06,bn:2.7,bq:0.86,rt:0.00,rn:2.7,rq:0.56,rc:0,    V:0,   T:0.064,rb:0.17,rr:0.050,fil:0,marca:'barras'},
  fun:    {pl:0.05,bn:2.9,bq:0.76,rt:0.36,rn:2.4,rq:0.75,rc:0.045,V:0,   T:0.070,rb:0.19,rr:0.055,fil:1,marca:''},
  stepup: {pl:0.06,bn:2.1,bq:1.10,rt:0.00,rn:2.5,rq:0.85,rc:0,    V:0,   T:0.062,rb:0.23,rr:0.068,fil:0,marca:'seta'},
  gun:    {pl:0.12,bn:1.9,bq:1.12,rt:0.00,rn:2.1,rq:0.95,rc:0,    V:0,   T:0.072,rb:0.29,rr:0.085,fil:1,marca:'seta'}};
// as contas de forma de uma prancha, usadas pela malha, pela pintura e pelas quilhas (u: -1 rabeta, +1 bico; zr: -1 a +1 de borda a borda)
function perfilPrancha(b){
  const sp=SHAPES[b.id]||SHAPES.short,hl=b.lm/2,hw=b.wm/2,NA=20,EZ=0.6,zr=[],sn=[];
  for(let k=0;k<=NA;k++){const a=k/NA*Math.PI*2,c=Math.cos(a),s=Math.sin(a);zr.push(Math.abs(c)<1e-6?0:Math.sign(c)*Math.pow(Math.abs(c),EZ));sn.push(Math.abs(s)<1e-6?0:s)}
  // meia largura (m)
  const larg=u=>{let f;
    if(u>=sp.pl){const t=Math.min(1,(u-sp.pl)/(1-sp.pl));f=Math.pow(Math.max(0,1-Math.pow(t,sp.bn)),sp.bq)}
    else{const t=Math.min(1,(sp.pl-u)/(1+sp.pl));f=sp.rt+(1-sp.rt)*Math.pow(Math.max(0,1-Math.pow(t,sp.rn)),sp.rq);
      const d=(u+1)*hl;if(sp.rc&&d<sp.rc){const q=1-d/sp.rc;f*=0.7+0.3*Math.sqrt(Math.max(0,1-q*q))}}
    return Math.max(0.003,hw*f)};
  // espessura: mais grossa um pouco atrás do meio, afinando pro bico e pra rabeta
  const esp=u=>{const t=u>-0.05?(u+0.05)/1.05:(-0.05-u)/0.95,m=u>0?0.13:0.22;return sp.T*(m+(1-m)*Math.pow(Math.max(0,1-Math.pow(t,2.6)),0.7))};
  // linha da borda (rocker): bico bem levantado, rabeta um pouco
  const yb=u=>0.085-0.6*sp.T+(u>0?sp.rb*Math.pow(u,2.5):sp.rr*Math.pow(-u,2.2));
  // rabeta de andorinha: o meio recua em "V" (as pontas ficam na borda)
  const ent=(u,z)=>{if(!sp.V)return 0;const d=(u+1)*hl,q=d/(2*sp.V);return q>=1?0:sp.V*(1-Math.abs(z))*Math.pow(1-q,1.5)};
  // altura do deck e do fundo num ponto (sn: seno da volta no casco, >0 deck)
  const alt=(u,s)=>yb(u)+(s>0?0.6*esp(u)*Math.pow(s,0.85):s<0?-0.4*esp(u)*Math.pow(-s,0.6):0);
  // altura do fundo a uma distância z (m) do meio
  const fundo=(u,z)=>{const w=larg(u),c=Math.pow(clamp(Math.abs(z)/w,0,1),1/EZ);return alt(u,-Math.sqrt(Math.max(0,1-c*c)))};
  return{sp,hl,hw,NA,zr,sn,larg,esp,yb,ent,alt,fundo}}
// malha do casco: anéis ao longo do comprimento (mais juntos nas pontas), com as duas pontas fechadas por uma parede
function geoPrancha(pf){
  const{hl,NA,zr,sn}=pf,NS=60,pos=[],uvs=[],idx=[];
  const anel=(u,chato,vfix)=>{const w=pf.larg(u);for(let k=0;k<=NA;k++){pos.push(u*hl+pf.ent(u,zr[k]),chato?pf.yb(u):pf.alt(u,sn[k]),w*zr[k]);uvs.push((u+1)/2,vfix?0:k/NA)}};
  for(let i=0;i<=NS;i++){const tt=-1+2*i/NS;anel(Math.sign(tt)*(1-Math.pow(1-Math.abs(tt),1.7)),0,0)}
  for(let i=0;i<NS;i++)for(let k=0;k<NA;k++){const a=i*(NA+1)+k,b2=a+NA+1;idx.push(a,a+1,b2,a+1,b2+1,b2)}
  for(const u of[-1,1]){const a0=pos.length/3;anel(u,0,1);anel(u,1,1);for(let k=0;k<NA;k++){const a=a0+k,b2=a+NA+1;idx.push(a,a+1,b2,a+1,b2+1,b2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(idx);g.computeVertexNormals();return g}
// pintura numa textura: U corre no comprimento, V dá a volta no casco (a metade de cima é o deck).
// Uma cor forte e chapada no deck e nas bordas (a 1ª cor da pintura escolhida), fundo claro com a mesma cor dobrando a borda,
// longarina fina no meio dos dois lados, detalhe discreto na 2ª cor e um antiderrapante pequeno e escuro na rabeta.
// adesivo da Wavee no bico: o desenho do logo (traço claro em fundo preto) é lido uma vez; quando chega, a prancha é refeita
const WVL={d:null,w:0,h:0};{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);
  WVL.d=x.getImageData(0,0,im.width,im.height).data;WVL.w=im.width;WVL.h=im.height;C3.surfKey=''};im.src='modelos/wavee-logo.png'}
function texPrancha(pf,pint){
  const{sp,hl,NA}=pf,TW=1536,TH=768,cvp=document.createElement('canvas');cvp.width=TW;cvp.height=TH;
  const xp=cvp.getContext('2d'),im=xp.createImageData(TW,TH),D=im.data;
  const rgb=h=>{const n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255]},mix=(a,c,k)=>[a[0]+(c[0]-a[0])*k,a[1]+(c[1]-a[1])*k,a[2]+(c[2]-a[2])*k];
  const cH=rgb(pint[0]),cD=rgb(pint[1]),lum=(0.3*cH[0]+0.59*cH[1]+0.11*cH[2])/255,esc=lum<0.3;
  const cF=mix(cH,rgb('#f6f3ea'),lum>0.8?0.35:0.9),cLd=esc?mix(cH,rgb('#d9c9a6'),0.5):mix(cH,rgb('#22160c'),0.5),cLf=rgb('#a58258');
  const cPad=rgb(esc?'#4d525a':'#24272c'),cSul=rgb(esc?'#70757e':'#474c54'),cKick=rgb(esc?'#5b6069':'#33373d');
  const lz=[],ls=[];for(let py=0;py<TH;py++){const kf=(py+0.5)/TH*NA,k0=Math.min(NA-1,Math.floor(kf)),fr=kf-k0;lz.push(pf.zr[k0]+(pf.zr[k0+1]-pf.zr[k0])*fr);ls.push(pf.sn[k0]+(pf.sn[k0+1]-pf.sn[k0])*fr)}
  const p0=sp.V?sp.V+0.02:0.05,pL=0.24,temPad=sp.pad!==0,mk=sp.marca;
  // adesivo: atravessado no deck, perto do bico, do tamanho que a largura da prancha deixa; tinta clara em prancha escura e preta em prancha clara
  const adOn=CH.ades===1&&!!WVL.d,adX=hl*0.67,adW=adOn?Math.min(0.34,pf.larg(0.67)*1.75):0,adL=adOn?adW*WVL.h/WVL.w:0,cAd=rgb(esc?'#f1efe8':'#0d0d0f');
  // o traço do logo é fino: olha os vizinhos pra engrossar, senão some de longe
  const adM=(da,db)=>{const X=(db+0.5)*WVL.w|0,Y=(0.5-da)*WVL.h|0;let m=0;for(let j=-2;j<=2;j+=2)for(let i=-2;i<=2;i+=2){const xx=X+i,yy=Y+j;if(xx>=0&&yy>=0&&xx<WVL.w&&yy<WVL.h)m=Math.max(m,WVL.d[(yy*WVL.w+xx)*4])}return m};
  // sinal pequeno perto do bico: dx ao longo da prancha, a pro lado, r tamanho (m)
  const marca=(dx,a,r)=>mk==='losango'?Math.abs(dx)/(1.6*r)+a/r<1:mk==='circulo'?(h=>h<r*1.15&&h>r*0.72)(Math.hypot(dx,a)):mk==='pontos'?Math.hypot(dx,a-r*1.5)<r*0.5
    :mk==='barras'?a<r*1.5&&(Math.abs(dx)<r*0.22||Math.abs(dx-r)<r*0.22):mk==='seta'?a<r*1.4&&dx+a>0&&dx+a<r*0.6:false;
  for(let px=0;px<TW;px++){const u=(px+0.5)/TW*2-1,w=pf.larg(u),x=u*hl;
    for(let py=0;py<TH;py++){const zr=lz[py],s=ls[py],z=zr*w,az=Math.abs(z),borda=w-az,xr=x+pf.ent(u,zr),dr=xr+hl;let c=cH;
      if(s<0&&borda>0.024){c=cF;
        if(az<0.006&&Math.abs(u)<0.975)c=cLf;
        else if(mk&&marca(xr-hl*0.3,az,0.055))c=cH}
      else if(s>0){
        if(az<0.006&&Math.abs(u)<0.975)c=cLd;
        if(sp.fil&&w>0.07&&borda>0.03&&borda<0.041)c=cD;
        if(mk&&marca(xr-hl*0.52,az,0.03))c=cD;
        if(temPad){const hp=Math.min(0.12,w-0.035),dp=dr-p0;
          if(dp>0&&az<hp&&dp<pL-0.05*Math.pow(az/0.12,2))c=Math.abs(az-0.047)<0.004||(dp>0.045&&dp<0.052)?cSul:dp<0.045?cKick:cPad}
        if(adOn){const da=(xr-adX)/adL,db=z/adW;if(da>-0.5&&da<0.5&&db>-0.5&&db<0.5&&adM(da,db)>110)c=cAd}}
      const o=(py*TW+px)*4;D[o]=c[0];D[o+1]=c[1];D[o+2]=c[2];D[o+3]=255}}
  xp.putImageData(im,0,0);
  // pintada maior e reduzida, pra borda dos desenhos não ficar serrilhada
  const cvq=document.createElement('canvas');cvq.width=1024;cvq.height=512;{const xq=cvq.getContext('2d');xq.imageSmoothingQuality='high';xq.drawImage(cvp,0,0,1024,512)}
  const t=new THREE.CanvasTexture(cvq);t.flipY=false;t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return t}
// vitrine da tela de escolha de prancha: a prancha em pé, meio de lado, girando devagar, sem o atleta.
// Quem chama é o retrato3d, que desenha e depois devolve o atleta e deita a prancha de novo. C3.vitrine=0 desliga (as cenas de teste usam).
function vitrinePrancha(cam,n){const L=BD().lm,pr=C3.prancha,S=C3.surf,dist=Math.max(4.4,(L+0.62)/2/Math.tan(25*Math.PI/360));
  C3.corpo.visible=false;if(C3.retGiro===undefined)S.rotation.y=(n/1000*0.55)%(Math.PI*2);
  pr.rotation.set(0,0,Math.PI/2-0.1);pr.position.set(0,L/2+0.1,0);
  cam.fov=25;cam.updateProjectionMatrix();cam.position.set(0.5,L/2+0.3,9+dist);cam.lookAt(0,L/2+0.1,9)}
// quantas quilhas a prancha mostra: long sempre uma grande; fish e twin são biquilha (ou quadri, se o jogador escolher quadri);
// nas outras vale a escolha do jogador (tri, quadri, bi, mono)
function nQuilhas(b){const f=CH.fins|0,sp=SHAPES[b.id];if(b.id==='long')return 1;if(sp&&sp.V)return f===1?4:2;return f===1?4:f===2?2:f===3?1:3}
// uma quilha com formato de quilha: base reta colada no fundo, frente curvando pra trás, ponta fina atrás da base. B base, H altura, R recuo da ponta
function geoQuilha(B,H,R){const s=new THREE.Shape();s.moveTo(0,0);s.lineTo(B,0);s.bezierCurveTo(B*0.66,-H*0.25,B*0.2,-H*0.78,-R,-H);s.quadraticCurveTo(-R-0.012,-H*0.93,-R*0.55,-H*0.74);s.quadraticCurveTo(B*0.1,-H*0.38,0,0);
  const g=new THREE.ExtrudeGeometry(s,{depth:0.004,bevelEnabled:true,bevelThickness:0.003,bevelSize:0.003,bevelSegments:1,curveSegments:10});g.translate(0,0,-0.002);return g}
// monta a prancha inteira (casco pintado + quilhas). Guarda as últimas prontas, pra trocar de prancha ou desenhar um rival sem repintar tudo
function montaPrancha(b){
  const nq=nQuilhas(b),bc=BOARDC[CH.bc]?CH.bc|0:0,chave=b.id+'|'+bc+'|'+nq+'|'+b.lm+'|'+b.wm,cache=C3.prCache||(C3.prCache=new Map());
  if(cache.has(chave)){const bp=cache.get(chave);cache.delete(chave);cache.set(chave,bp);bp.position.set(0,0,0);bp.rotation.set(0,0,0);return bp}
  const pint=BOARDC[bc],pf=perfilPrancha(b),{sp,hl}=pf,bp=new THREE.Group();
  // brilho de resina: reflexo do sol pequeno e firme por cima da cor chapada. A cor é um pouco abaixada pra prancha clara no sol não estourar
  const casco=new THREE.Mesh(geoPrancha(pf),new THREE.MeshPhongMaterial({map:texPrancha(pf,pint),color:new THREE.Color(0.86,0.86,0.86),specular:new THREE.Color(0.08,0.08,0.08),shininess:70,side:THREE.DoubleSide}));
  bp.add(casco);
  const qm=new THREE.MeshPhongMaterial({color:lin(pint[2]),specular:new THREE.Color(0.14,0.14,0.14),shininess:70});
  // d: distância da traseira da base até a ponta da rabeta. lado: -1, 0 (no meio), +1. rec: quanto fica pra dentro da borda. k: tamanho
  const quilha=(d,lado,rec,k,B,H,R)=>{const x=-hl+d,u=x/hl,um=(x+B*k*0.5)/hl,z=lado*Math.max(0.02,pf.larg(u)-rec),m=new THREE.Mesh(geoQuilha(B*k,H*k,R*k),qm);
    m.position.set(x,pf.fundo(um,z)+0.004,z);m.rotation.set(-lado*0.11,lado*0.06,0);bp.add(m)};
  const dv=sp.V?sp.V*0.45:0;
  if(nq===1){if(b.id==='long')quilha(0.13,0,0,1,0.17,0.235,0.1);else quilha(0.1,0,0,1,0.14,0.18,0.07)}
  else if(nq===2){for(const l of[-1,1]){if(sp.V&&b.id==='fish')quilha(0.13+dv,l,0.042,1,0.175,0.125,0.03);else quilha(0.17+dv,l,0.04,1,0.135,0.14,0.045)}}
  else if(nq===3){quilha(0.08,0,0,1,0.11,0.115,0.035);for(const l of[-1,1])quilha(0.27,l,0.034,1,0.115,0.118,0.038)}
  else{for(const l of[-1,1]){quilha(0.28+dv*0.6,l,0.034,1,0.115,0.118,0.038);quilha(0.13+dv,l,0.062,0.84,0.115,0.118,0.038)}}
  cache.set(chave,bp);
  // guarda no máximo 12 pranchas prontas: a mais antiga sai e libera a memória da placa
  if(cache.size>12){const k0=cache.keys().next().value,v=cache.get(k0);cache.delete(k0);v.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material.map)o.material.map.dispose();o.material.dispose()}})}
  return bp}

