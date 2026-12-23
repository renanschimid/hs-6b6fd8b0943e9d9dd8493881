// Haole Simulator 3D · desenho em 3D (Three.js r128): céu, mar, a onda que quebra (face, lip, cortina do tubo,
// espuma), surfista e prancha, borrifos, chuva e raios do modo tempestade, e a câmera.
//
// Escala: 1 unidade do Three = 1 metro. GM converte unidades do jogo (física em jogo.js) pra metros: 250 ≈ 1,9 m (6 pés).
// Eixos: X = ao longo da onda (× MIR: numa esquerda a onda quebra pro outro lado), Y = pra cima,
// Z = pra praia (a face da onda olha pra +Z; a câmera fica na frente da face, do lado da praia).
const GM=1/130,XS=3.0,VY0=1.9;let VY=VY0;   // VY: altura visual da face (proporção onda × surfista como no True Surf). VY0 vale até 6 pés; em onda grande escalaOnda() estica um pouco (só o desenho)
   // XS: estica o eixo ao longo da onda (velocidade e comprimento de onda realistas)
const C3={};   // tudo do 3D fica aqui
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
const CEU={dia:['#8fb0c8','#b9c8d2','#d3dade'],tempestade:['#1b2429','#38474d','#6b7a78']};
const lin=h=>new THREE.Color(h).convertSRGBToLinear();   // cores em hex → espaço linear (o renderer converte de volta)
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};

function cena3dInit(){
  if(C3.ok||typeof THREE==='undefined')return;
  const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
  R.setPixelRatio(Math.min(devicePixelRatio||1,1.5));R.setSize(innerWidth,innerHeight,false);
  const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(52,innerWidth/innerHeight,0.1,900);
  C3.R=R;C3.S=S;C3.cam=cam;
  C3.hemi=new THREE.HemisphereLight(0xdfeeff,0x16304e,0.85);S.add(C3.hemi);
  C3.sol=new THREE.DirectionalLight(0xfff4e6,1.5);C3.sol.position.set(-20,50,45);S.add(C3.sol);S.add(C3.sol.target);
  R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;C3.sol.castShadow=true;
  C3.sol.shadow.mapSize.set(1024,1024);Object.assign(C3.sol.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:120});C3.sol.shadow.bias=-0.0015;
  R.outputEncoding=THREE.sRGBEncoding;
  // céu: gradiente desenhado num canvas (também dá a cor da neblina)
  C3.ceuCv=document.createElement('canvas');C3.ceuCv.width=4;C3.ceuCv.height=256;
  C3.ceuTx=new THREE.CanvasTexture(C3.ceuCv);C3.ceuTx.encoding=THREE.sRGBEncoding;S.background=C3.ceuTx;
  S.fog=new THREE.Fog(0x9fd0ee,70,420);
  // cúpula do céu, presa na direção da câmera: o horizonte tem sempre a cor da neblina do mar (sem linha dura) e há nuvens suaves
  C3.ceuMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:true,fog:false,
    uniforms:{uA:{value:new THREE.Color()},uH:{value:new THREE.Color()},uNuv:{value:1},uT:{value:0}},
    vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader:`uniform vec3 uA,uH;uniform float uNuv,uT;varying vec3 vD;
      ${AGUA_GLSL_RUIDO}
      void main(){vec3 d=normalize(vD);float e=d.y;
        vec3 c=mix(uH,uA,smoothstep(0.,0.34,e));                                     // do horizonte (cor da neblina) pro alto
        if(e>0.005){vec2 q=d.xz/(e+0.16)*1.5+vec2(uT*0.003,0.);                       // nuvens num "teto" plano: ficam deitadas perto do horizonte
          float n=0.42*rv(q)+0.28*rv(q*2.1+vec2(3.1,1.7))+0.18*rv(q*4.3+vec2(7.7,2.2))+0.12*rv(q*8.9);
          float nu=smoothstep(0.5,0.74,n)*smoothstep(0.015,0.1,e)*uNuv;
          c=mix(c,mix(uH,vec3(1.),0.6),nu*0.5);}
        gl_FragColor=vec4(c,1.);
        #include <encodings_fragment>
      }`});
  C3.ceuM=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),C3.ceuMat);C3.ceuM.frustumCulled=false;C3.ceuM.renderOrder=10;S.add(C3.ceuM);   // desenhada por último entre os opacos, no fundo: só pinta onde não há mar nem onda
  // mar ao redor (plano grande, um pouco abaixo do pé da onda)
  const mg=new THREE.PlaneGeometry(900,900,60,60);mg.rotateX(-Math.PI/2);
  C3.env=ambienteCeu(R);C3.nrm=texMarola();
  C3.marMat=materialAgua({cor:'#2a4c7e',lados:THREE.FrontSide,marola:0.75,esc:1.4,mar:true});
  C3.mar=new THREE.Mesh(mg,C3.marMat);C3.mar.position.y=-0.6;S.add(C3.mar);C3.marBase=mg.attributes.position.array.slice();
  // morros ao longe, atrás da onda (silhuetas)
  C3.morros=new THREE.Group();const mm=new THREE.MeshLambertMaterial({color:lin('#4d6470')});
  for(let i=0;i<7;i++){const h=8+hash(i+3)*26,r=18+hash(i+7)*40,m=new THREE.Mesh(new THREE.ConeGeometry(r,h,7,1),mm);
    m.position.set(-260+i*85+hash(i)*30,h/2-1.5,-330-hash(i+11)*60);m.scale.z=0.5;C3.morros.add(m)}
  S.add(C3.morros);
  // onda: folha da face (costas → lip → face → pé → água da frente) e folha da cortina (lip que joga pra frente)
  C3.NX=260;C3.NB=6;C3.NF=26;C3.NP=12;C3.NY=C3.NB+C3.NF+C3.NP;C3.NC=18;
  C3.face=grade(C3.NX,C3.NY);C3.cort=grade(C3.NX,C3.NC);
  C3.faceMat=materialAgua({pintas:true,marola:0.85,marolaB:0.75,escB:1.4,espec:0.03});C3.faceMat.uniforms.uPintas.value=0.14;
  C3.face.setAttribute('aMar',new THREE.BufferAttribute(new Float32Array(C3.NX*C3.NY),1));
  C3.face.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(C3.NX*C3.NY*2),2));
  C3.face.setAttribute('aFoam',new THREE.BufferAttribute(new Float32Array(C3.NX*C3.NY),1));
  C3.cort.setAttribute('aFoam',new THREE.BufferAttribute(new Float32Array(C3.NX*C3.NC),1));C3.cort.setAttribute('aAlt',new THREE.BufferAttribute(new Float32Array(C3.NX*C3.NC),1));
  {const u=new Float32Array(C3.NX*C3.NC*2);for(let k=0;k<C3.NC;k++)for(let i=0;i<C3.NX;i++){u[(k*C3.NX+i)*2]=i/C3.NX;u[(k*C3.NX+i)*2+1]=1-k/(C3.NC-1)*0.2}C3.cort.setAttribute('uv',new THREE.BufferAttribute(u,2))}
  C3.cortMat=materialAgua({transparente:true,opac:0.5,marola:0.2,cortina:true,espec:0.05});C3.cortMat.depthWrite=true;   // o lençol e o rolo do lip gravam profundidade: névoa, spray e espuma que estão atrás deles ficam atrás
  C3.faceM=new THREE.Mesh(C3.face,C3.faceMat);C3.faceM.receiveShadow=true;C3.cortM=new THREE.Mesh(C3.cort,C3.cortMat);S.add(C3.faceM,C3.cortM);
  // cerca de spray: tufos brancos em pé ao longo de toda a crista, soprados pra trás
  {const nx=C3.NX,g=new THREE.BufferGeometry(),ix=[],uu=new Float32Array(nx*4);
   g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(nx*6),3));g.setAttribute('aI',new THREE.BufferAttribute(new Float32Array(nx*2),1));
   for(let i=0;i<nx;i++){uu[i*4]=i/nx;uu[i*4+1]=0;uu[i*4+2]=i/nx;uu[i*4+3]=1;if(i<nx-1){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}}
   g.setAttribute('uv',new THREE.BufferAttribute(uu,2));g.setIndex(ix);C3.spr=g;
   C3.sprM=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uOff:{value:new THREE.Vector2()},uT:{value:0},uEscX:{value:1}},
     vertexShader:'attribute float aI;varying float vA;varying vec2 vU;varying vec3 vW;void main(){vA=aI;vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
     fragmentShader:`uniform vec2 uOff;uniform float uT,uEscX;varying float vA;varying vec2 vU;varying vec3 vW;
       ${AGUA_GLSL_RUIDO}
       void main(){float y=vU.y,wx=(vW.x+uOff.x)*uEscX+y*0.22;                      // largura dos tufos proporcional à onda; penteados de lado
         float n1=fbm(vec2(wx*2.3,uT*0.45)),n2=fbm(vec2(wx*7.5,uT*0.9+7.));
         float h=0.1+1.7*pow(n1,2.3)+0.4*pow(n2,2.);                                // altura de cada tufo: picos separados, não uma faixa
         float fio=fbm(vec2(wx*13.,y*1.3-uT*2.));                                   // riscos finos subindo
         float a=smoothstep(h,h*0.35,y)*(0.5+0.5*smoothstep(0.32,0.6,fio))*vA*1.25;
         if(a<0.02)discard;gl_FragColor=vec4(0.95,0.975,1.,min(0.9,a));}`}));
   C3.sprM.frustumCulled=false;S.add(C3.sprM)}
  // partículas: borrifo (da física) + névoa/espuma do 3D + chuva
  C3.pts=pontos(1600,0xffffff,0.1,0.85);C3.pts.obj.renderOrder=-1;S.add(C3.pts.obj);
  C3.nev=[];C3.nevP=pontos(1400,0xf2f9ff,0.55,0.55);S.add(C3.nevP.obj);
  {const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(1800*6),3));
   C3.chuva={obj:new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xaebfc8,transparent:true,opacity:0.45})),n:1800};S.add(C3.chuva.obj)}
  C3.plu=[];C3.pluP=pontos(2400,0xffffff,0.2,0.3);S.add(C3.pluP.obj);
  {const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(2400*6),3));g.setDrawRange(0,0);   // fiapos de spray da crista
   C3.pluL=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0.28,depthWrite:false}));C3.pluL.frustumCulled=false;S.add(C3.pluL);C3.pluL.visible=false}
  C3.bol=[];C3.bolP=espumaPontos(1100);S.add(C3.bolP.obj);
  // faixa de espuma rasa em primeiro plano (onda que já quebrou e corre pra praia): só aparece com a câmera longe, na espera e na remada
  {const g=new THREE.PlaneGeometry(1,1,1,1);g.rotateX(-Math.PI/2);
   C3.faixa=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:{value:0},uA:{value:0},uX:{value:0}},
     vertexShader:`varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
     fragmentShader:`uniform float uT,uA,uX;varying vec2 vU;varying vec3 vW;
       ${AGUA_GLSL_RUIDO}
       void main(){float wx=vW.x+uX,v=1.-vU.y;                                  // v: 0 = lado do mar, 1 = lado da praia
         float e=0.82+0.2*(fbm(vec2(wx*0.16,uT*0.05))-0.5)+0.06*(fbm(vec2(wx*0.9,3.+uT*0.1))-0.5);   // borda da frente, recortada
         float frente=smoothstep(e,e-0.03,v),cauda=smoothstep(e-0.78,e-0.08,v),borda=smoothstep(e-0.16,e-0.04,v);
         float n=fbm(vec2(wx*0.9,vW.z*2.-uT*0.12));
         float renda=smoothstep(0.66-0.34*cauda,0.74-0.3*cauda,n);              // renda: cheia perto da borda, rala pro lado do mar
         float a=frente*clamp(renda*cauda*0.9+borda*0.95,0.,1.)*uA*smoothstep(0.,0.06,vU.x)*smoothstep(1.,0.94,vU.x);
         if(a<0.01)discard;
         gl_FragColor=vec4(mix(vec3(0.62,0.72,0.8),vec3(0.9,0.94,0.96),clamp(borda+renda*0.6,0.,1.)),a);}`}));
   C3.faixa.frustumCulled=false;C3.faixa.visible=false;S.add(C3.faixa)}
  C3.chuvaV=new Float32Array(1800*3);
  for(let i=0;i<1800;i++)C3.chuvaV.set([(Math.random()-0.5)*60,Math.random()*30,(Math.random()-0.5)*50],i*3);
  // rastro da prancha na face
  C3.rastro=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xeefcff,transparent:true,opacity:0.65}));
  C3.rastro.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(40*3),3));S.add(C3.rastro);
  // esteira de espuma da prancha: fita branca colada na face, que vira "renda" e some
  C3.wk=[];{const N=340,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*6),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(N*4),2));
    const ix=[];for(let i=0;i<N-1;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}g.setIndex(ix);g.setDrawRange(0,0);
    C3.wkM=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
      uniforms:{uOff:{value:new THREE.Vector2()},uT:{value:0},uVida:{value:6.5}},
      vertexShader:'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`uniform vec2 uOff;uniform float uT,uVida;varying vec2 vU;varying vec3 vW;
        ${AGUA_GLSL_RUIDO}
        void main(){float age=vU.y,e=abs(vU.x),n=0.6*fbm(vec2((vW.x+uOff.x)*9.,(vW.y-vW.z)*9.))+0.4*fbm(vec2((vW.x+uOff.x)*21.,(vW.y-vW.z)*21.));
          // duas fases (rodada 5): até 2,4 s é a espuma do rastro, larga, que vira renda e some; por baixo fica uma linha fina e apagada, o CAMINHO que ele fez, até 6,5 s
          float seg=age*uVida,ae=clamp(seg/2.4,0.,1.);
          float corpo=smoothstep(1.,0.6,e),renda=smoothstep(0.3+0.3*ae,0.52+0.3*ae,n);
          float a=corpo*mix(1.,renda,smoothstep(0.1,0.3,ae))*(1.-smoothstep(0.6,1.,ae));
          float lin=(1.-smoothstep(0.1,0.3,e))*smoothstep(0.7,1.8,seg)*(1.-smoothstep(0.6,1.,age))*(0.26+0.16*smoothstep(0.35,0.6,n));
          // sulco: logo atrás da prancha a água abre num V escuro com as bordas brancas, que fecha em meio segundo (seg = idade em segundos)
          float ab=smoothstep(0.,0.06,seg)*(1.-smoothstep(0.28,0.52,seg)),esc=(1.-smoothstep(0.4*ab,0.4*ab+0.3,e))*ab;
          a=max(max(a,lin)*(1.-esc),esc*0.55);
          if(a<0.02)discard;
          gl_FragColor=vec4(mix(vec3(0.93,0.96,0.98),vec3(0.012,0.04,0.085),esc),a*0.95);
          #include <encodings_fragment>
        }`}));C3.wkM.frustumCulled=false;C3.wkM.renderOrder=-1;S.add(C3.wkM)}   // o rastro é desenhado antes do lençol do lip: dentro do tubo ele fica atrás da água, não por cima
  // surfista
  C3.surf=new THREE.Group();S.add(C3.surf);C3.mar.receiveShadow=true;C3.surfKey='';
  C3.camPos=new THREE.Vector3(0,3,10);C3.camLook=new THREE.Vector3();C3.tubeK=0;C3.raio=0;C3.tela={x:innerWidth/2,y:innerHeight/2};
  C3.v=new THREE.Vector3();C3.ok=true;qualidadeInicial(R);
  if(THREE.GLTFLoader)carregaAtleta(typeof CH!=='undefined'&&CH.genero==='f'?'f':'m');
  pintaCeu(false);
}
// reflexo: um "céu" ao redor (cubo) com gradiente, pré-filtrado pro material físico
function ambienteCeu(R){const lado=(a,b)=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,64);g.addColorStop(0,a);g.addColorStop(1,b);x.fillStyle=g;x.fillRect(0,0,64,64);return c};
  const s=lado('#9fb9cc','#d6dde0'),cima=lado('#8fb0c8','#8fb0c8'),baixo=lado('#1b3354','#1b3354');
  const cube=new THREE.CubeTexture([s,s,cima,baixo,s,s]);cube.needsUpdate=true;
  try{const pm=new THREE.PMREMGenerator(R);return pm.fromCubemap(cube).texture}catch(e){return cube}}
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
// lê o modelo glTF em texto (.json com os dados em base64) e monta um GLB na memória pro carregador,
// sem buscar nada fora do próprio jogo
async function carregaModelo(url){return gltfDeJson(await(await fetch(url)).json())}
function gltfDeJson(j){const u=j.buffers[0].uri,b64=u.slice(u.indexOf(',')+1);
  const bin=Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0));delete j.buffers[0].uri;
  const enc=new TextEncoder();let js=enc.encode(JSON.stringify(j));const pj=(4-js.length%4)%4,pb=(4-bin.length%4)%4;
  const tot=12+8+js.length+pj+8+bin.length+pb,buf=new ArrayBuffer(tot),dv=new DataView(buf),u8=new Uint8Array(buf);
  dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,tot,true);
  dv.setUint32(12,js.length+pj,true);dv.setUint32(16,0x4E4F534A,true);u8.set(js,20);for(let i=0;i<pj;i++)u8[20+js.length+i]=0x20;
  let o=20+js.length+pj;dv.setUint32(o,bin.length+pb,true);dv.setUint32(o+4,0x004E4942,true);u8.set(bin,o+8);
  return new Promise((res,rej)=>new THREE.GLTFLoader().parse(buf,'',res,rej))}
function grade(nx,ny){const g=new THREE.BufferGeometry(),n=nx*ny;
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*3),3));
  const idx=[];for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;idx.push(a,c,b,b,c,d)}
  g.setIndex(idx);return g}
// espuma volumosa: "nuvens" brancas com borda de ruído, sombreadas por baixo, que crescem e somem
function espumaPontos(n){const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('aTam',new THREE.BufferAttribute(new Float32Array(n),1));
  g.setAttribute('aA',new THREE.BufferAttribute(new Float32Array(n),1));g.setAttribute('aS',new THREE.BufferAttribute(new Float32Array(n),1));g.setDrawRange(0,0);
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uEsc:{value:500},uT:{value:0},uNeb:{value:new THREE.Color('#b9c8d2').convertSRGBToLinear()},uJan:{value:new THREE.Vector4(0,0,0,0)},uJanR:{value:1}},
    // uJan (rodada 5): janela em volta do surfista. xyz = onde ele está (visto da câmera), w = força. As nuvens que ficam ENTRE ele e a câmera ficam ralas ali: a espuma nunca tampa o tombo
    vertexShader:`attribute float aTam,aA,aS;uniform float uEsc,uJanR;uniform vec4 uJan;varying float vA,vS,vD,vY,vR;
      void main(){vA=aA;vS=aS;vY=position.y;vR=aTam*0.5;vec4 mv=modelViewMatrix*vec4(position,1.);vD=-mv.z;
        if(uJan.w>0.){float pr=-uJan.z/max(-mv.z,0.3),dj=length(mv.xy*pr-uJan.xy);vA*=1.-uJan.w*smoothstep(-0.5,0.3,mv.z-uJan.z)*(1.-smoothstep(uJanR,uJanR*2.1,dj-aTam*pr*0.42));}
        gl_PointSize=min(aTam*uEsc/max(-mv.z,0.3),900.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float uT;uniform vec3 uNeb;varying float vA,vS,vD,vY,vR;
      ${AGUA_GLSL_RUIDO}
      void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);
        float n=fbm(p*1.9+vec2(vS*17.3,vS*31.7)+vec2(0.,uT*0.35));
        float a=smoothstep(1.,0.45,r+(n-0.5)*0.75)*smoothstep(-0.05,0.3*vR,vY-p.y*vR);   // o pé da nuvem some antes de encostar na água (senão a água corta a nuvem numa linha reta)
        if(a<0.02)discard;
        // luz (rodada 5): cada nuvem é um monte com claro em cima e sombra azulada embaixo e do lado, com o relevo do próprio ruído. Antes era quase tudo branco puro e a massa virava uma parede sem forma
        float luz=clamp(0.62-p.y*0.34-p.x*0.12+(n-0.5)*0.72,0.,1.);
        vec3 c=mix(vec3(0.42,0.54,0.66),vec3(0.9,0.94,0.97),smoothstep(0.08,0.78,luz));
        c=mix(c,uNeb,smoothstep(50.,300.,vD));
        gl_FragColor=vec4(c,a*vA);
        #include <encodings_fragment>
      }`});
  const o=new THREE.Points(g,m);o.frustumCulled=false;return{obj:o,n}}
let _gota=null;
function gota(){if(_gota)return _gota;const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.45,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,32,32);return _gota=new THREE.CanvasTexture(c)}
function pontos(n,cor,tam,op){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setDrawRange(0,0);
  const m=new THREE.PointsMaterial({color:cor,size:tam,transparent:true,opacity:op,depthWrite:false,map:gota(),alphaTest:0.02});return{obj:new THREE.Points(g,m),n}}
function pintaCeu(storm){const c=C3.ceuCv.getContext('2d'),s=storm?CEU.tempestade:CEU.dia,g=c.createLinearGradient(0,0,0,256);
  g.addColorStop(0,s[0]);g.addColorStop(0.62,s[1]);g.addColorStop(1,s[2]);c.fillStyle=g;c.fillRect(0,0,4,256);C3.ceuTx.needsUpdate=true;
  C3.S.fog.color.copy(lin(s[1]));C3.storm=storm;
  if(C3.ceuMat){const u=C3.ceuMat.uniforms;u.uA.value.copy(lin(s[0]));u.uH.value.copy(lin(s[1]));u.uNuv.value=storm?0.35:1}}
function cena3dResize(){if(!C3.ok)return;C3.R.setSize(innerWidth,innerHeight,false);C3.cam.aspect=innerWidth/innerHeight;C3.cam.updateProjectionMatrix()}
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
function texPrancha(pf,pint){
  const{sp,hl,NA}=pf,TW=1536,TH=768,cvp=document.createElement('canvas');cvp.width=TW;cvp.height=TH;
  const xp=cvp.getContext('2d'),im=xp.createImageData(TW,TH),D=im.data;
  const rgb=h=>{const n=parseInt(h.slice(1),16);return[n>>16,n>>8&255,n&255]},mix=(a,c,k)=>[a[0]+(c[0]-a[0])*k,a[1]+(c[1]-a[1])*k,a[2]+(c[2]-a[2])*k];
  const cH=rgb(pint[0]),cD=rgb(pint[1]),lum=(0.3*cH[0]+0.59*cH[1]+0.11*cH[2])/255,esc=lum<0.3;
  const cF=mix(cH,rgb('#f6f3ea'),lum>0.8?0.35:0.9),cLd=esc?mix(cH,rgb('#d9c9a6'),0.5):mix(cH,rgb('#22160c'),0.5),cLf=rgb('#a58258');
  const cPad=rgb(esc?'#4d525a':'#24272c'),cSul=rgb(esc?'#70757e':'#474c54'),cKick=rgb(esc?'#5b6069':'#33373d');
  const lz=[],ls=[];for(let py=0;py<TH;py++){const kf=(py+0.5)/TH*NA,k0=Math.min(NA-1,Math.floor(kf)),fr=kf-k0;lz.push(pf.zr[k0]+(pf.zr[k0+1]-pf.zr[k0])*fr);ls.push(pf.sn[k0]+(pf.sn[k0+1]-pf.sn[k0])*fr)}
  const p0=sp.V?sp.V+0.02:0.05,pL=0.24,temPad=sp.pad!==0,mk=sp.marca;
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
          if(dp>0&&az<hp&&dp<pL-0.05*Math.pow(az/0.12,2))c=Math.abs(az-0.047)<0.004||(dp>0.045&&dp<0.052)?cSul:dp<0.045?cKick:cPad}}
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

// ----- surfista e prancha (montados com peças simples, cores da personalização)
function montaSurfista(){
  const key=JSON.stringify(CH);if(key===C3.surfKey)return;C3.surfKey=key;
  const g=C3.surf;while(g.children.length)g.remove(g.children[0]);
  const b=BD(),bp=montaPrancha(b);g.add(bp);C3.prancha=bp;   // a prancha (casco, pintura e quilhas) vem de montaPrancha
  // corpo (proporções de gente: ~1,75 m × altura escolhida)
  const hk=(HEIGHTS[CH.h]||HEIGHTS[2])[1],bk=(BODIES[CH.body]||BODIES[2]),cov=COVER[CH.out]||COVER[0],fem=CH.genero==='f';
  const pele=SKINS[CH.skin][0],r1=CLOTH[CH.c1][0],r2=CLOTH[CH.c2][0],cab=HAIRC[CH.hairC][0],sob=HAIRC[CH.brow]?HAIRC[CH.brow][0]:cab,bar=HAIRC[CH.beardC]?HAIRC[CH.beardC][0]:cab;
  const mat=c=>new THREE.MeshPhongMaterial({color:lin(c),shininess:14});
  const corpo=new THREE.Group();C3.corpo=corpo;g.add(corpo);
  const s=hk,lw=bk[1]*0.058*s,tw=bk[2]*0.155*s;
  const cil=(r0,r1_,c)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r1_,r0,1,12),mat(c));m.geometry.translate(0,0.5,0);return m};
  const esf=(r,c,sx=1,sy=1,sz=1)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,18,14),mat(c));m.scale.set(sx,sy,sz);return m};
  const tronco=cov[2]?(CH.out===3?r2:r1):pele,perna=cov[0]>=0.36?r1:pele,canela=cov[0]>0.9?r1:pele,braco=cov[3]>=0.16?tronco:pele,ante=cov[3]>0.9?tronco:pele;
  const P3={s,feet:b.feet/14*0.32,lw,tw};C3.p=P3;
  // pernas: coxa, joelho, canela, tornozelo, pé
  for(const L of['E','D']){
    P3['coxa'+L]=cil(lw*1.25,lw*1.0,perna);P3['joelho'+L]=esf(lw*1.02,cov[0]>0.6?r1:pele);
    P3['can'+L]=cil(lw*0.95,lw*0.62,canela);P3['torn'+L]=esf(lw*0.62,canela);
    const pe=esf(0.05*s,pele,2.3,0.55,0.9);P3['pe'+L]=pe;
    P3['braco'+L]=cil(lw*0.78,lw*0.62,braco);P3['cot'+L]=esf(lw*0.62,ante===pele?pele:ante);
    P3['ante'+L]=cil(lw*0.6,lw*0.45,ante);P3['mao'+L]=esf(0.045*s,pele,0.75,1.25,0.55);P3['omb'+L]=esf(lw*1.15,braco)}
  // tronco: quadril, barriga, peito (num grupo que aponta do quadril pros ombros)
  const tg=new THREE.Group();P3.tronco=tg;
  tg.add(at(esf(tw,perna,1.15,0.7,0.8),0,0.03*s,0));
  tg.add(at(esf(tw*0.95,cov[2]?tronco:pele,1.02,1.05,0.78),0,0.2*s,0));
  tg.add(at(esf(tw*(fem?1.02:1.15),tronco,1.2,1.0,0.82),0,0.38*s,0));
  if(bk[3])tg.add(at(esf(tw*(0.7+0.35*bk[3]),cov[2]?tronco:pele,1,0.85,0.9),0,0.17*s,tw*0.35));
  if(fem){const top=cov[2]?tronco:r2;for(const x of[-1,1])tg.add(at(esf(tw*0.38,top,1,0.85,0.8),x*tw*0.42,0.4*s,tw*0.62))}
  tg.add((m=>{m.scale.set(1,0.09*s,1);return m})(at(cil(0.042*s,0.038*s,pele),0,0.5*s,0)));   // pescoço
  // cabeça: crânio + rosto virado pra onde ele vai (entre o nariz da prancha e a praia)
  const cab3=new THREE.Group();P3.cabeca=cab3;
  cab3.add(esf(0.105*s,pele,0.92,1.12,1.0));
  const rosto=new THREE.Group();rosto.rotation.y=Math.PI/4;cab3.add(rosto);
  const R=0.105*s,olho=EYES[CH.eye]?EYES[CH.eye][0]:'#3b2416';
  for(const x of[-1,1]){
    rosto.add(at(esf(0.016*s,'#f6f3ee'),x*0.036*s,0.018*s,R*0.9));
    rosto.add(at(esf(0.009*s,olho),x*0.036*s,0.018*s,R*0.9+0.011*s));
    rosto.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.034*s,0.008*s,0.012*s),mat(sob)),x*0.037*s,0.045*s,R*0.92));
    rosto.add(at(esf(0.022*s,pele,0.5,1,0.8),x*R*0.93,0.005*s,-0.005*s))}
  rosto.add(at(esf(0.018*s,pele,0.8,1.1,1.3),0,-0.008*s,R*1.0));          // nariz
  rosto.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.04*s,0.007*s,0.01*s),mat('#7a3b32')),0,-0.048*s,R*0.92));   // boca
  // barba
  const bd=CH.beard|0;
  if(bd===1)rosto.add(new THREE.Mesh(new THREE.SphereGeometry(R*1.01,16,10,0,Math.PI*2,Math.PI*0.58,Math.PI*0.3),new THREE.MeshPhongMaterial({color:lin(bar),transparent:true,opacity:0.35})));
  if(bd===2||bd>=4)rosto.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.05*s,0.012*s,0.014*s),mat(bar)),0,-0.035*s,R*0.95));
  if(bd===3)rosto.add(at(esf(0.022*s,bar,1,1.2,0.8),0,-0.075*s,R*0.82));
  if(bd>=4){const k=bd===5?1.12:1.04;rosto.add(new THREE.Mesh(new THREE.SphereGeometry(R*k,18,12,Math.PI*0.08,Math.PI*0.84,Math.PI*0.55,Math.PI*0.38),mat(bar)))}
  // cabelo por estilo (ver HAIRS em personagem.js)
  const hs=CH.hairS|0,hm=mat(cab),capa=(k,th,tilt)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(R*k,18,12,0,Math.PI*2,0,th),hm);m.rotation.x=-(tilt||0.35)-0.25;m.scale.set(0.95,1.12,1.02);return m};
  const fio=(x,y,z,l,r)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r*0.8,l,6),hm);m.position.set(x,y-l/2,z);return m};
  if(hs===1)rosto.add(capa(1.012,1.45,0.3));
  else if(hs===2){rosto.add(capa(1.03,1.05,0.2));rosto.add(capa(1.01,1.5,0.35))}
  else if(hs===3)rosto.add(capa(1.1,1.65,0.4));
  else if(hs===4){rosto.add(at(esf(R*1.55,cab,1,0.95,1),0,0.06*s,-0.03*s))}
  else if(hs===5){rosto.add(capa(1.08,1.6,0.4));for(let i=0;i<12;i++){const a=Math.PI*(0.05+0.9*i/11);rosto.add(fio(Math.cos(a)*R*0.75,R*1.2,-Math.sin(a)*R*0.75+0.01,0.06*s,0.012*s))}}
  else if(hs===6||hs===7){rosto.add(capa(1.05,1.65,0.45));const n=hs===6?6:10,l=hs===6?0.32*s:0.26*s;
    for(let i=0;i<n;i++){const a=Math.PI*(0.15+0.7*i/(n-1));rosto.add(fio(Math.cos(a)*R*0.85,R*0.4,-Math.sin(a)*R*0.75,l,hs===6?0.012*s:0.016*s))}}
  else if(hs===8)rosto.add(capa(1.06,1.75,0.4));
  else if(hs===9||hs===10||hs===11){rosto.add(capa(hs===11?1.1:1.06,1.8,0.45));const l=hs===10?0.32*s:0.16*s;
    rosto.add(at(new THREE.Mesh(new THREE.BoxGeometry(R*1.9,l,R*0.45),hm),0,R*0.35-l/2,-R*0.72))}
  else if(hs===12||hs===13){rosto.add(capa(1.12,1.75,0.45));const n=hs===13?16:10;
    for(let i=0;i<n;i++){const a=Math.PI*(0.02+0.96*i/(n-1)),y=R*(0.5+0.4*hash(i+2))-(hs===13&&i%2?R*0.8:0);rosto.add(at(esf(R*0.33,cab),Math.cos(a)*R*0.92,y,-Math.sin(a)*R*0.85+R*0.05))}}
  else if(hs===14){rosto.add(capa(1.04,1.7,0.4));rosto.add(at(esf(R*0.42,cab),0,R*0.95,-R*0.75))}
  P3.cabeca=cab3;
  if(THREE.GLTFLoader)carregaAtleta(fem?'f':'m');const atl=C3.atl&&C3.atl[fem?'f':'m'];
  if(atl&&atl.sc){montaAtleta(corpo,P3,{pele,r1,r2,cov,fem,hk,bk,cab,sob,bar},atl);g.traverse(o=>{if(o.isMesh)o.castShadow=true});return}
  for(const k in P3)if(P3[k]&&P3[k].isObject3D)corpo.add(P3[k]);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true});
}
// coloca um cilindro (com a base em a) apontando pra b
const _up=new THREE.Vector3(0,1,0),_d=new THREE.Vector3(),_q=new THREE.Quaternion();
function osso(m,a,b){_d.subVectors(b,a);const l=_d.length();m.position.copy(a);_q.setFromUnitVectors(_up,_d.normalize());m.quaternion.copy(_q);m.scale.y=l}
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
const at=(m,x,y,z)=>{m.position.set(x,y,z);return m};
const _t1=new THREE.Vector3(),_t2=new THREE.Vector3(),_t3=new THREE.Vector3();
// joelho por IK: quadril a, tornozelo b, comprimentos l1/l2, joelho dobra pro lado "dir"
function ik2(a,b,l1,l2,dir){const d=_t1.subVectors(b,a),L=Math.min(d.length(),l1+l2-0.001),u=d.clone().normalize();
  const x=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-x*x));
  const p=dir.clone().addScaledVector(u,-dir.dot(u)).normalize();return a.clone().addScaledVector(u,x).addScaledVector(p,h)}
// pose: agachamento (curva/velocidade), inclinação na curva, braços (equilíbrio, pra cima no aéreo)
const _qS=new THREE.Quaternion();
// base dos pés e postura por tipo de prancha, como no surfe de verdade: no long ele fica mais em pé e com os pés mais juntos; no fun, um meio termo;
// no gun, base firme e um pouco mais baixa; nas pequenas (fish, twin) a base não fica menor que a de uma pranchinha
function basePrancha(p){const b=typeof BD==='function'?BD():null,id=b&&b.id;return id==='long'?{f:0.235,ag:0.7,ag0:-0.02}:id==='fun'?{f:0.28,ag:0.85,ag0:0}:id==='gun'?{f:0.33,ag:1,ag0:0.05}:{f:Math.max(p.feet,0.285),ag:1,ag0:0}}
function posaSurfista(agacha,incl,bracos,giro,alcance,pega,so){giro=giro||0;alcance=alcance||0;pega=pega||0;const p=C3.p;if(!p)return;const s=p.s,f=basePrancha(p).f,xb=!!p.xb;
  // base: prancha no eixo X (nariz +X), Y pra cima, Z pro lado do peito (de frente pra praia)
  // ux,uz: o corpo busca ficar em pé no mundo, mesmo com a prancha inclinada na parede. Agachando, o quadril vai pra trás (rabeta e calcanhar) e o peito pra frente (bico e dedos)
  const pe1=V3(-f*1.08,0.1,0),pe2=V3(f*1.05,0.1,0),E=C3.eq||{peso:0,bE:0,bD:0},jd=clamp(E.jd||0,0,1),hipY=(xb?0.9-0.43*agacha-0.05*jd:0.74-0.2*agacha)*s,ux=E.ux||0,uz=E.uz||0,kup=E.kup===undefined?1:clamp(E.kup,0,1);
  const hip=V3((xb?0.03-0.1*agacha:0.03)+E.peso,hipY,(xb?0.03-0.1*agacha:0.05-0.06*agacha)+incl*0.3);
  const toE=V3(pe1.x,0.15*s*0.5+0.06,0.01),toD=V3(pe2.x,0.15*s*0.5+0.06,0.01);
  {const pn=clamp(E.pern||0,0,1);if(pn>0){toE.x-=0.2*pn;toE.y+=0.05*pn;toE.z-=0.12*pn;toD.x+=0.24*pn;toD.y+=0.2*pn;toD.z+=0.16*pn}}   // queda: pernas abertas, uma chutando pra cima
  const Lc=0.45*s,Lk=0.44*s;   // coxa e canela
  // tronco pra frente: deita pro bico (é o que a câmera de frente enxerga) e por cima dos dedos, mais quanto mais agachado. Pegando na borda no ar ele dobra mais ainda
  const ombro=xb?V3(hip.x+(0.07+0.3*agacha)*s-E.peso*0.5,hip.y+0.5*s*(1-0.36*agacha)-0.2*s*pega,hip.z+0.07+0.22*agacha+incl*0.32+0.16*pega)
    :V3(hip.x+0.16*agacha-E.peso*0.5,hip.y+0.5*s*(1-0.25*agacha),hip.z+0.05+0.2*agacha+incl*0.32);
  // ENDIREITA (o que impedia de parecer deitado de bruços no topo e no pouso): U é o "pra cima" do mundo visto da prancha e T é quanto a prancha está deitada.
  // O corpo gira em volta dos pés rumo a U até o eixo das pernas ficar a Tb da vertical do mundo: Tb acompanha a prancha nas inclinações pequenas e vai
  // parando perto de 50 graus. Depois o tronco tem um limite macio próprio (uns 60 graus da vertical), pra agachamento fundo somado à curva nunca colar o peito na prancha
  const U=V3(ux,(E.uy<0&&ux*ux+uz*uz>1e-6?-1:1)*Math.sqrt(Math.max(0,1-ux*ux-uz*uz)),uz);if(U.lengthSq()<1e-6)U.set(0,1,0);U.normalize();
  {const T=Math.acos(clamp(U.y,-1,1)),LM=0.96,Tb=lerp(T,LM*Math.tanh(0.9*T/LM),kup),pv=_t3.set(0,0.1,0);
    if(T>1e-3&&ux*ux+uz*uz>1e-8){_qS.setFromAxisAngle(_t1.set(uz,0,-ux).normalize(),T-Tb);hip.sub(pv).applyQuaternion(_qS).add(pv);ombro.sub(pv).applyQuaternion(_qS).add(pv);
      ombro.sub(hip).applyAxisAngle(_t1,0.5*Tb*kup).add(hip)}   // o tronco se endireita mais que as pernas (na linha reta ele vai quase em pé, mesmo com a prancha deitada na parede)
    const d=_t1.subVectors(ombro,hip),len=d.length();d.multiplyScalar(1/len);const an=Math.acos(clamp(d.dot(U),-1,1)),a0=0.7,LT=1.06,kT=kup*(1-0.7*pega);
    if(an>a0&&kT>0){const a2=a0+(LT-a0)*Math.tanh((an-a0)/(LT-a0)),ex=_t2.crossVectors(d,U);if(ex.lengthSq()>1e-8){d.applyAxisAngle(ex.normalize(),(an-a2)*kT);ombro.copy(hip).addScaledVector(d,len)}}
    // as pernas têm que alcançar os dois pés: se o quadril foi longe demais (prancha de bico pra cima com ele em pé), desce o quadril na direção dos pés
    for(let i=0;i<3;i++){const dm=Math.max(_t1.set(hip.x-0.09*s,hip.y,hip.z).distanceTo(toE),_t2.set(hip.x+0.09*s,hip.y,hip.z).distanceTo(toD)),fo=dm-(Lc+Lk)*0.985;
      if(fo<=0)break;_t1.set(-hip.x,0.13-hip.y,-hip.z).setLength(fo*1.15);hip.add(_t1);ombro.add(_t1)}}
  // joelhos: o de trás dobra pra dentro (fica entre o pé e o quadril, como em surfista de verdade); o da frente fica em cima do pé da frente. Na rasgada (jd) o joelho de trás cai pro bico, quase na prancha
  const joe=ik2(V3(hip.x-0.09*s,hip.y,hip.z),toE,Lc,Lk,V3(xb?0.05+0.9*jd:-0.35,-0.5*jd,1-0.45*jd)),jod=ik2(V3(hip.x+0.09*s,hip.y,hip.z),toD,Lc,Lk,V3(xb?0.5:0.35,0,1));
  osso(p.canE,toE,joe);osso(p.coxaE,joe,V3(hip.x-0.09*s,hip.y,hip.z));osso(p.canD,toD,jod);osso(p.coxaD,jod,V3(hip.x+0.09*s,hip.y,hip.z));
  p.joelhoE.position.copy(joe);p.joelhoD.position.copy(jod);p.tornE.position.copy(toE);p.tornD.position.copy(toD);
  p.peE.position.set(pe1.x-0.02,0.11,0.02);p.peD.position.set(pe2.x+0.02,0.11,0.02);
  _d.subVectors(ombro,hip).normalize();p.tronco.position.copy(hip);_q.setFromUnitVectors(_up,_d);p.tronco.quaternion.copy(_q);const qT=_q.clone();
  // cabeça em cima do pescoço, olhando pra frente
  if(!p.cabXb){_t1.set(0,0.6*s,0).applyQuaternion(_q).add(hip);p.cabeca.position.copy(_t1);
  p.cabeca.quaternion.copy(_q);p.cabeca.rotateX(-0.25*agacha)}
  // ombros na largura do peito
  const sw=p.tw*1.25,cg=Math.cos(giro),sg=Math.sin(giro);_t2.set(-sw*cg,0.44*s,sw*sg).applyQuaternion(_q).add(hip);_t3.set(sw*cg,0.44*s,-sw*sg).applyQuaternion(_q).add(hip);
  p.ombE.position.copy(_t2);p.ombD.position.copy(_t3);
  // braços baixos: o da frente (D) aponta pro bico na altura do quadril, o de trás (E) fica dobrado do lado do corpo, com a mão na frente.
  // "sobe" vai de -0.4 (caídos) a 1 (um pouco abaixo do ombro, nunca acima): cresce com o equilíbrio (bracos), com o balanço de cada braço (bE, bD) e com o alcance
  const ab=0.29*s,oE=_t2.clone(),oD=_t3.clone();let cE,mE,cD,mD;
  if(E.uE!==undefined){   // braços soltos (animação do jogo): cada braço tem a sua altura u. -0.4 caído ao lado do corpo, 0 solto e um pouco afastado, 1 aberto em T, 2 esticado pra cima
    const p4=(u,a,b,c,d)=>(u<0?b.lerp(a,Math.min(1,-u/0.4)):u<1?b.lerp(c,u):c.lerp(d,Math.min(1,u-1))).setLength(ab),puxa=(v,x,y,z,k)=>v.lerp(_d.set(x,y,z).setLength(ab),k).setLength(ab);
    const uE=clamp(E.uE,-0.4,2),uD=clamp(E.uD,-0.4,2),tras=clamp(E.tras||0,0,1),fr=clamp(alcance,0,1);
    // (nada de "T" duro: na pose aberta o cotovelo fica dobrado, a mão de trás acima do cotovelo e a da frente mais baixa; pra cima, o braço não trava reto)
    const aE=p4(uE,V3(-0.13,-0.98,0.06),V3(-0.42,-0.86,0.22),V3(-0.84,-0.5,0.2),V3(-0.5,0.82,0.15)),fE=p4(uE,V3(-0.02,-0.93,0.36),V3(-0.2,-0.75,0.62),V3(-0.58,0.24,0.76),V3(-0.1,0.94,0.3));
    const aD=p4(uD,V3(0.13,-0.98,0.06),V3(0.5,-0.8,0.28),V3(0.78,-0.55,0.28),V3(0.5,0.8,0.25)),fD=p4(uD,V3(0.02,-0.93,0.36),V3(0.62,-0.55,0.55),V3(0.84,-0.26,0.48),V3(0.18,0.9,0.4));
    if(tras>0){puxa(aE,-0.6,-0.78,-0.15,tras);puxa(fE,-0.78,-0.6,0.14,tras)}   // cavada: braço de trás baixo e pra trás, quase na água, cotovelo solto
    if(fr>0){puxa(aD,0.8,-0.5,0.3,fr);puxa(fD,0.93,-0.1,0.34,fr)}              // braço da frente apontando pra onde vai (mão acima do cotovelo, não um pau reto)
    const agD=clamp(E.agD||0,0,1);if(agD>0){puxa(aD,0.4,-0.76,0.52,agD);puxa(fD,0.22,-0.92,0.34,agD)}   // rasgada: a mão da frente desce pra água, do lado de dentro da curva
    puxa(fE,-0.15,-0.25,0.95,0.16*(E.dE||0));puxa(fD,0.3,-0.3,0.9,0.16*(E.dD||0));                      // os cotovelos dobram e soltam um pouco o tempo todo
    cE=oE.clone().add(aE);mE=cE.clone().add(fE);cD=oD.clone().add(aD);mD=cD.clone().add(fD)}
  else{const sobe=(b,ex)=>clamp(0.05+1.2*(bracos-0.14)+1.1*b+ex,-0.4,1),uE=sobe(E.bE||0,0),uD=sobe(E.bD||0,alcance-0.3*Math.max(0,giro-0.4));   // modo antigo (retrato e menu): braços baixos
    const dir=(a,b,u,c)=>(u<0?a.lerp(c,-u/0.4):a.lerp(b,u)).normalize().multiplyScalar(ab);   // a: pose de surfe, b: braço levantado, c: braço solto ao lado do corpo
    cE=oE.clone().add(dir(V3(-0.22,-0.9,0.3),V3(-0.75,-0.4,0.45),uE,V3(-0.13,-0.98,0.06)));mE=cE.clone().add(dir(V3(0.15,-0.4,0.9),V3(-0.5,-0.15,0.8),uE,V3(-0.02,-0.93,0.36)));
    cD=oD.clone().add(dir(V3(0.6,-0.74,0.3),V3(0.9,-0.35,0.35),uD,V3(0.13,-0.98,0.06)));mD=cD.clone().add(dir(V3(0.75,-0.4,0.5),V3(0.92,-0.15,0.35),uD,V3(0.02,-0.93,0.36)))}
  {const qA=xb?new THREE.Quaternion().setFromUnitVectors(_up,_t1.set(0,1,0).applyQuaternion(_q.copy(C3.surf.quaternion).invert())):qT;   // os braços pendem pelo "pra baixo" do mundo (o de agora, sem atraso): com a prancha em pé na parede ou de bico pra cima eles não apontam pro céu
  for(const[v,o]of[[cE,oE],[mE,oE],[cD,oD],[mD,oD]])v.sub(o).applyQuaternion(qA).add(o)}
  let bordaP=null;if(pega>0){const borda=bordaP=V3(-0.05*s,0.16,0.28);mE.lerp(borda,pega);cE.lerp(V3((oE.x+borda.x)/2-0.05,(oE.y+borda.y)/2+0.05,(oE.z+borda.z)/2+0.15),pega)}
  osso(p.bracoE,oE,cE);osso(p.bracoD,oD,cD);osso(p.anteE,cE,mE);osso(p.anteD,cD,mD);
  p.cotE.position.copy(cE);p.cotD.position.copy(cD);p.maoE.position.copy(mE);p.maoD.position.copy(mD);
  // quad: o quadril também abre um pouco pro bico (ninguém surfa com o corpo todo de lado)
  if(xb){const J={hip,ombro,joe,jod,toE,toD,oE,oD,cE,cD,mE,mD,agacha,giro,pega,borda:bordaP,quad:0.2+0.2*giro,U};if(so)return J;C3.ultJ=J;posaXbot(p,J)}   // so: só devolve a pose (a levantada mistura ela com a remada)
}
// ----- surfista com o modelo 3D (Xbot, Mixamo, uso livre em jogos): roupa pintada por shader, ossos apontados pra pose
// ----- atleta com corpo de gente: modelos "Universal Base Characters" do Quaternius (licença CC0, domínio público),
// convertidos pra modelos/atleta_m.json e atleta_f.json. A pele vem da textura (com o tom escolhido por cima),
// a roupa é pintada por faixas do corpo, e o cabelo é do pacote ou feito de cachos.
const OSSO={Spine:'spine_01',Spine2:'spine_03',Neck:'neck_01',Head:'Head',LeftUpLeg:'thigh_l',LeftLeg:'calf_l',LeftFoot:'foot_l',LeftToeBase:'ball_l',
  RightUpLeg:'thigh_r',RightLeg:'calf_r',RightFoot:'foot_r',RightToeBase:'ball_r',LeftArm:'upperarm_l',LeftForeArm:'lowerarm_l',LeftHand:'hand_l',RightArm:'upperarm_r',RightForeArm:'lowerarm_r',RightHand:'hand_r'};
// estilo de cabelo do jogo (índice em HAIRS) → malha do pacote (Buzzed, SimpleParted, Long, Buns) ou estilo feito por código (cabMonta)
const CAB_MAPA=[null,'raspado','fade','crespo','bp','twists','nago','dreads','curto','medio','longo','ondulado','cacheado','cacheadoL','coque','bpG','dreadsL','box','topete','tras','rabo','puff'];
const _txA={};function texA(n){if(!_txA[n]){const t=_txA[n]=new THREE.TextureLoader().load('modelos/'+n);t.encoding=THREE.sRGBEncoding;t.flipY=false;t.anisotropy=4}return _txA[n]}
function carregaAtleta(gen){C3.atl=C3.atl||{};if(C3.atl[gen])return;const A=C3.atl[gen]={};
  fetch('modelos/atleta_'+gen+'.json').then(r=>r.json()).then(j=>{A.ex=j.extras.haole;return gltfDeJson(j)}).then(g=>{A.bind=new Map();g.scene.traverse(b=>{if(b.isBone)A.bind.set(b,b.quaternion.clone())});
    A.sc=g.scene;C3.atlOk=true;C3.surfKey=''}).catch(e=>{console.warn('modelo do atleta não carregou; usando o boneco simples',e)});
  if(!C3.cabelos){C3.cabelos={};fetch('modelos/cabelos.json').then(r=>r.json()).then(async J=>{for(const k in J){try{C3.cabelos[k]=(await gltfDeJson(J[k])).scene}catch(e){}}C3.surfKey=''}).catch(()=>{})}}
// ----- bermuda com tecido solto: um cano de pano em cada coxa (preso no osso da coxa) e uma peça no quadril.
// Cada modelo tem comprimento, folga e desenho próprios. [comprimento na coxa (m), folga em cima, folga na barra]
const BERMUDA={0:[0.37,1.16,1.22],1:[0.47,1.24,1.42],2:[0.25,1.1,1.1],3:[0.37,1.16,1.22],6:[0.37,1.16,1.22],7:[0.45,1.22,1.36]};
function texBermuda(est,c1,c2,lado,quadril){const cv2=document.createElement('canvas');cv2.width=cv2.height=256;const x=cv2.getContext('2d'),W=256,fora=(lado>0?0.25:0.75)*W;
  const base=est===7?'#e9e6df':est===6?c2:c1,det=est===7?'#0d0d0f':est===6?c1:c2;x.fillStyle=base;x.fillRect(0,0,W,W);
  if(quadril){x.fillStyle=det;x.fillRect(0,0,W,38);x.fillStyle=base;x.fillRect(W/2-3,6,6,26);}          // cós e cordão
  else if(est===0){x.fillStyle=det;x.fillRect(fora-17,0,34,W)}                                          // clássica: faixa lateral
  else if(est===1){x.fillStyle=det;x.beginPath();x.moveTo(0,W);for(let i=0;i<=16;i++)x.lineTo(i*16,i%2?112:150);x.lineTo(W,W);x.fill()}   // anos 90: dois blocos em zigue-zague
  else if(est===2){x.fillStyle=det;x.fillRect(0,W-34,W,34)}                                             // moderna: barra na bainha
  else if(est===7){if(lado>0){const sx=fora-30,sy=W-70;x.fillStyle='#c0141c';for(let i=0;i<16;i++){const a=i*Math.PI/8;x.beginPath();x.moveTo(sx,sy);x.lineTo(sx+Math.cos(a-0.1)*330,sy+Math.sin(a-0.1)*330);x.lineTo(sx+Math.cos(a+0.1)*330,sy+Math.sin(a+0.1)*330);x.fill()}
      x.beginPath();x.arc(sx,sy,30,0,7);x.fill()}else{x.fillStyle=det;x.fillRect(fora-20,0,40,W)}}     // sol nascente: sol com raios na perna esquerda, lateral preta na direita
  const t=new THREE.CanvasTexture(cv2);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t}
// peça de pano: um tubo que abre do topo pra barra, com dobras que crescem pra baixo, seção ovalada e barra irregular
function tuboPano(r0,r1,L,sem,amp){const g=new THREE.CylinderGeometry(1,1,L,30,9,true),a=g.attributes.position;
  for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),v=Math.min(1,Math.max(0,0.5-y/L)),th=Math.atan2(x,z);
    const dob=1+amp*Math.pow(v,1.4)*(Math.sin(5*th+sem)+0.55*Math.sin(9*th+sem*2.3)+0.3*Math.sin(14*th+sem*0.7));
    const r=lerp(r0,r1,Math.pow(v,0.75))*dob;a.setXYZ(i,Math.sin(th)*r,y-(v>0.99?L*0.035*(1+Math.sin(4*th+sem*1.9)):0)-0.012*v*Math.sin(3*th+sem),Math.cos(th)*r*1.08)}
  g.computeVertexNormals();return g}
function poeBermuda(at,sc,B,O,o){const est=CH.out|0,cfg=BERMUDA[est];if(!cfg)return;const[len,f0,f1]=cfg,rc=0.098;
  const mat=(lado,quadril)=>new THREE.MeshStandardMaterial({map:texBermuda(est,o.r1,o.r2,lado,quadril),roughness:0.85,side:THREE.DoubleSide});
  sc.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(sc.matrixWorld).invert(),pos=n=>B(n).getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  for(const[lado,coxa,canela]of[[1,'LeftUpLeg','LeftLeg'],[-1,'RightUpLeg','RightLeg']]){const a=pos(coxa),b=pos(canela),d=b.clone().sub(a).normalize(),topo=0.07;
    const g=tuboPano(rc*f0*0.98,rc*f1,len+topo,lado*1.7+est,f1>1.3?0.085:0.05);g.translate(0,-(len+topo)/2+topo,0);const m=new THREE.Mesh(g,mat(lado,false));
    const ey=d.clone().negate(),ex=new THREE.Vector3(1,0,0).addScaledVector(ey,-ey.x).normalize(),ez=new THREE.Vector3().crossVectors(ex,ey);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex,ey,ez));m.position.copy(a);sc.add(m);sc.updateMatrixWorld(true);B(coxa).attach(m);at.bermuda.push(m)}
  const pv=pos('LeftUpLeg'),h=0.27,gq=tuboPano(0.9,1.14,h,0.6+est,0.035),mq=new THREE.Mesh(gq,mat(1,true));   // quadril e gancho: une as duas pernas
  mq.scale.set(0.2,1,0.142);mq.position.set(0,pv.y+0.1-h/2,pv.z+0.012);sc.add(mq);sc.updateMatrixWorld(true);(sc.getObjectByName('pelvis')||B('Spine')).attach(mq);at.bermuda.push(mq)}
// ===================== CABELOS, BARBAS E SOBRANCELHAS FEITOS POR CÓDIGO =====================
// Tudo assenta na cabeça de verdade do modelo: cabMapaDe mede o raio da cabeça em cada direção, e por cima dele vão
// cascas (cabCasca), cordões (cabCordoes: twists, tranças, dreads, rabo) e placas de pelo no rosto (cabPlaca: barba e sobrancelha).
const cabS=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const cabH3=(x,y,z)=>{const q=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return q-Math.floor(q)};
function cabRd(x,y,z){const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),f=x-i,g=y-j,h=z-k,u=f*f*(3-2*f),v=g*g*(3-2*g),w=h*h*(3-2*h),m=(a,b,t)=>a+(b-a)*t;
  return m(m(m(cabH3(i,j,k),cabH3(i+1,j,k),u),m(cabH3(i,j+1,k),cabH3(i+1,j+1,k),u),v),m(m(cabH3(i,j,k+1),cabH3(i+1,j,k+1),u),m(cabH3(i,j+1,k+1),cabH3(i+1,j+1,k+1),u),v),w)}
// mapa da cabeça: amostra os triângulos do corpo do pescoço pra cima e guarda o maior raio em cada direção.
// R = em volta do centro da cabeça (cabelo); Rc = em volta do eixo vertical do rosto (barba); Rt = pescoço e ombros (pra cabelo comprido não entrar no corpo)
function cabMapaDe(getP,nTri,getI,cb){
  const C=[0,cb.max[1]-0.092,(cb.min[2]+cb.max[2])/2-0.012],yMin=cb.max[1]-0.47,xOr=cb.max[0]*0.86;
  const NA=96,NE=48,esf=new Float32Array(NA*NE),NP=80,NY=100,PH=2.4,cy0=cb.max[1]-0.33,cdy=0.3/NY,cil=new Float32Array(NP*NY),NTp=64,NTy=64,ty0=cb.max[1]-0.47,tdy=0.32/NTy,zT=-0.03,tor=new Float32Array(NTp*NTy);
  const a=[0,0,0],b=[0,0,0],c=[0,0,0],n=5;
  for(let t=0;t<nTri;t++){getP(getI(t*3),a);getP(getI(t*3+1),b);getP(getI(t*3+2),c);if(Math.max(a[1],b[1],c[1])<yMin||Math.max(Math.abs(a[0]),Math.abs(b[0]),Math.abs(c[0]))>0.3)continue;
    for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const u=i/n,v=j/n,w=1-u-v,x=a[0]*u+b[0]*v+c[0]*w,y=a[1]*u+b[1]*v+c[1]*w,z=a[2]*u+b[2]*v+c[2]*w;
      if(Math.abs(x)>xOr&&y>C[1]-0.075&&y<C[1]+0.015)continue;
      const dx=x-C[0],dy=y-C[1],dz=z-C[2],r=Math.hypot(dx,dy,dz);
      if(y>C[1]-0.095&&r>0.001){const ia=Math.min(NA-1,Math.floor((Math.atan2(dx,dz)+Math.PI)/(2*Math.PI)*NA)),ie=Math.min(NE-1,Math.floor((Math.asin(dy/r)+Math.PI/2)/Math.PI*NE)),k=ie*NA+ia;if(r>esf[k])esf[k]=r}
      const ph=Math.atan2(x,z),iy=Math.floor((y-cy0)/cdy);
      if(Math.abs(ph)<PH&&iy>=0&&iy<NY){const ip=Math.min(NP-1,Math.floor((ph+PH)/(2*PH)*NP)),k=iy*NP+ip,rr=Math.hypot(x,z);if(rr>cil[k])cil[k]=rr}
      const ity=Math.floor((y-ty0)/tdy);if(ity>=0&&ity<NTy){const pt=Math.atan2(x,z-zT),ip=Math.min(NTp-1,Math.floor((pt+Math.PI)/(2*Math.PI)*NTp)),k=ity*NTp+ip,rr=Math.hypot(x,z-zT);if(rr>tor[k])tor[k]=rr}}}
  const tapa=(g,nx,ny,volta)=>{for(let p=0;p<30;p++){let falta=0;const h=g.slice();for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(h[j*nx+i]>0)continue;let s=0,q=0;
      for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1]]){let ii=i+di,jj=j+dj;if(volta)ii=(ii+nx)%nx;if(ii<0||ii>=nx||jj<0||jj>=ny)continue;const v=h[jj*nx+ii];if(v>0){s+=v;q++}}
      if(q)g[j*nx+i]=s/q;else falta++}if(!falta)break}};
  tapa(esf,NA,NE,true);tapa(cil,NP,NY,false);tapa(tor,NTp,NTy,true);
  const bil=(g,nx,ny,fx,fy,volta)=>{fx-=0.5;fy-=0.5;const i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j,X=k=>volta?(k%nx+nx)%nx:Math.max(0,Math.min(nx-1,k)),Y=k=>Math.max(0,Math.min(ny-1,k));
    return (g[Y(j)*nx+X(i)]*(1-u)+g[Y(j)*nx+X(i+1)]*u)*(1-v)+(g[Y(j+1)*nx+X(i)]*(1-u)+g[Y(j+1)*nx+X(i+1)]*u)*v};
  return {C,zT,
    R:(dx,dy,dz)=>bil(esf,NA,NE,(Math.atan2(dx,dz)+Math.PI)/(2*Math.PI)*NA,(Math.asin(Math.max(-1,Math.min(1,dy)))+Math.PI/2)/Math.PI*NE,true),
    Rc:(ph,y)=>bil(cil,NP,NY,(ph+PH)/(2*PH)*NP,(y-cy0)/cdy,false),
    Rt:(ph,y)=>y<ty0?0.3:bil(tor,NTp,NTy,(ph+Math.PI)/(2*Math.PI)*NTp,(y-ty0)/tdy,true)}}
function cabMapaCabeca(at,cb){if(at.cabMapa)return at.cabMapa;let cm=null;at.sc.traverse(m=>{if(m.isSkinnedMesh&&m.material===at.mat)cm=m});
  const P=cm.geometry.attributes.position,I=cm.geometry.index;
  return at.cabMapa=cabMapaDe((i,o)=>{o[0]=P.getX(i);o[1]=P.getY(i);o[2]=P.getZ(i)},(I?I.count:P.count)/3,k=>I?I.getX(k):k,cb)}
// linha do cabelo (fi: 0 = testa, pi = nuca). L = [testa, costeleta, em cima da orelha, nuca], em altura de -1 a 1
function cabLinha(fi,L){const yT=lerp(L[0],0.02,cabS(0.65,1.1,fi)),yC=lerp(yT,L[1],cabS(1.1,1.3,fi)),yO=lerp(yC,L[2],cabS(1.36,1.52,fi));return lerp(yO,L[3],cabS(1.85,2.25,fi))}
// direção (do centro da cabeça) de um ponto do couro cabeludo, dada a volta (an) e a altura (yy)
function cabDir(an,yy,out){const rr=Math.sqrt(Math.max(0,1-yy*yy)),ux=Math.sin(an)*rr,uz=Math.cos(an)*rr,vx=ux*0.0835,vy=yy*0.093,vz=uz*lerp(0.101,0.086,cabS(-0.2,0.3,uz)),vl=Math.hypot(vx,vy,vz)||1;out[0]=vx/vl;out[1]=vy/vl;out[2]=vz/vl;out[3]=ux;out[4]=uz;return out}
// casca de cabelo: cobre o couro cabeludo até a linha do cabelo, com a espessura que o estilo pedir, e pode pender abaixo da linha (cai)
function cabCasca(M,o){const NA=o.NA||112,NR=o.NR||40,NC=o.cai?(o.NC||12):0,NT=NR+NC,W=NA+1,n=W*(NT+1),pos=new Float32Array(n*3),fio=new Float32Array(n*3),idx=[],C=M.C,L=o.linha||[0.4,-0.3,-0.2,-0.5],d=[0,0,0,0,0];
  for(let a=0;a<=NA;a++){const an=a/NA*Math.PI*2,fi=Math.acos(Math.max(-1,Math.min(1,Math.cos(an)))),yL=cabLinha(fi,L),tL=Math.acos(Math.max(-1,Math.min(1,yL))),Lc=NC?o.cai(fi):0;let ex=0,ey=0,ez=0,para=false;
    for(let r=0;r<=NT;r++){const k=(r*W+a)*3;let px,py,pz,al;
      if(r<=NR){const yy=Math.cos(tL*r/NR),e=yy-yL;cabDir(an,yy,d);const R=M.R(d[0],d[1],d[2])+o.esp(fi,yy,e,d[3],d[4]);px=C[0]+d[0]*R;py=C[1]+d[1]*R;pz=C[2]+d[2]*R;
        if(o.desl){const q=o.desl(fi,yy,e,d[3],d[4]);px+=q[0];py+=q[1];pz+=q[2]}
        al=o.alfa?o.alfa(fi,yy,e):lerp(cabS(0,o.borda||0.07,e),1,cabS(0,0.02,Lc));
        if(o.faixa){const f=o.faixa(d[3],yy,d[4]);fio[k]=f[0];fio[k+1]=f[1]}else{fio[k]=a/NA;fio[k+1]=r/NR}
        if(r===NR){ex=px;ey=py;ez=pz}}
      else{const s=(r-NR)/NC,ant=k-W*3;px=ex;py=ey-Lc*s;pz=ez;
        if(o.onda){const w=o.onda(fi,s,an)*cabS(0,0.02,Lc),h=Math.hypot(ex,ez-C[2])||1;px+=ex/h*w;pz+=(ez-C[2])/h*w}
        if(!para&&py<C[1]-0.1){const ph=Math.atan2(px,pz-M.zT),rt=M.Rt(ph,py)+0.012,rh=Math.hypot(px,pz-M.zT)||1;if(rt>rh+0.055&&!(o.longo&&rt<0.19&&Math.abs(ph)>1.85))para=true;else if(rh<rt){const q=rt/rh;px*=q;pz=M.zT+(pz-M.zT)*q}}
        if(para){px=pos[ant];py=pos[ant+1];pz=pos[ant+2]}
        al=1-0.85*cabS(0.72,1,s);fio[k]=fio[ant];fio[k+1]=1+s*Lc*6}
      pos[k]=px;pos[k+1]=py;pos[k+2]=pz;fio[k+2]=al}}
  for(let r=0;r<NT;r++)for(let a=0;a<NA;a++){const p=r*W+a,q=p+W;idx.push(p,q,p+1,p+1,q,q+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aFio',new THREE.BufferAttribute(fio,3));g.setIndex(idx);g.computeVertexNormals();
  const nn=g.attributes.normal.array;for(let r=0;r<=NT;r++){const p=r*W*3,q=p+NA*3;for(let k=0;k<3;k++){const m=(nn[p+k]+nn[q+k])/2;nn[p+k]=nn[q+k]=m}}
  return g}
// cordões: tubos finos ao longo de caminhos (cada caminho = {p:[[x,y,z],...], r0, r1, rf}); todos numa malha só
function cabCordoes(cam,lados){let nv=0,ni=0;for(const c of cam){nv+=c.p.length*(lados+1);ni+=(c.p.length-1)*lados*6}
  const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),fio=new Float32Array(nv*3),idx=nv>65535?new Uint32Array(ni):new Uint16Array(ni),T=new THREE.Vector3(),N=new THREE.Vector3(),Bn=new THREE.Vector3();let v=0,q=0;
  for(const c of cam){const K=c.p.length;let comp=0;N.set(0.31,0.2,0.93);
    for(let k=0;k<K;k++){const p=c.p[k],p0=c.p[Math.max(0,k-1)],p1=c.p[Math.min(K-1,k+1)];T.set(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]).normalize();
      N.addScaledVector(T,-N.dot(T));if(N.lengthSq()<1e-5){N.set(T.y,-T.z,T.x);N.addScaledVector(T,-N.dot(T))}N.normalize();Bn.crossVectors(T,N);
      if(k>0)comp+=Math.hypot(p[0]-p0[0],p[1]-p0[1],p[2]-p0[2]);
      const t=k/(K-1),r=lerp(c.r0,c.r1,t)*(c.rf?c.rf(t):(k===K-1?0.4:1));
      for(let j=0;j<=lados;j++){const an=j/lados*Math.PI*2,cs=Math.cos(an),sn=Math.sin(an),nx=N.x*cs+Bn.x*sn,ny=N.y*cs+Bn.y*sn,nz=N.z*cs+Bn.z*sn,i3=v*3;
        pos[i3]=p[0]+nx*r;pos[i3+1]=p[1]+ny*r;pos[i3+2]=p[2]+nz*r;nor[i3]=nx;nor[i3+1]=ny;nor[i3+2]=nz;fio[i3]=j/lados;fio[i3+1]=comp/(2*c.r0);fio[i3+2]=1;
        if(k<K-1&&j<lados){const a=v,b=v+lados+1;idx[q++]=a;idx[q++]=a+1;idx[q++]=b;idx[q++]=a+1;idx[q++]=b+1;idx[q++]=b}
        v++}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('aFio',new THREE.BufferAttribute(fio,3));g.setIndex(new THREE.BufferAttribute(idx,1));return g}
// caminhos dos cordões presos no couro cabeludo. curto: twists em pé. Senão: tranças e dreads que descem pela cabeça e pendem até o comprimento pedido
function cabPendentes(M,cb,cfg){const C=M.C,cam=[],LN=cfg.linha,R0=0.095,passo=cfg.ds/R0,d=[0,0,0,0,0];let id=0,fila=0;
  const sup=(an,th,lift)=>{cabDir(an,Math.cos(th),d);const R=M.R(d[0],d[1],d[2])+lift;return[C[0]+d[0]*R,C[1]+d[1]*R,C[2]+d[2]*R]};
  for(let th=passo*0.55;th<2.5;th+=passo){fila++;const nq=Math.max(1,Math.round(2*Math.PI*Math.sin(th)*R0/cfg.ds));
    for(let q=0;q<nq;q++){id++;const j1=cabH3(id,1.3,7.7),j2=cabH3(id,5.1,2.2),j3=cabH3(id,9.4,4.6),an=(q+0.5*(fila%2)+0.5*(j1-0.5))/nq*Math.PI*2-Math.PI,fi=Math.abs(an),sg=an<0?-1:1;
      const thL=Math.acos(Math.max(-1,Math.min(1,cabLinha(fi,LN)))),t0=th+(j2-0.5)*passo*0.4;if(t0>thL-cfg.margem)continue;const pts=[];
      if(cfg.curto){const p0=sup(an,t0,0.001),len=cfg.comp*(0.8+0.4*j3),nx=d[0],ny=d[1],nz=d[2];
        const np=cfg.np||4,ca=cfg.cacho||0,cq=cfg.queda||0.5,tl=Math.hypot(nx,nz)||1,tx=-nz/tl,tz=nx/tl,vx=ny*tz,vy=nz*tx-nx*tz,vz=-ny*tx,vt=(cfg.voltas||1.5)*6.283;
        for(let i=0;i<=np;i++){const t=i/np,k=ca*Math.min(1,t*2.5),cs=k*Math.cos(t*vt+j1*6.283),sn=k*Math.sin(t*vt+j1*6.283);pts.push([p0[0]+nx*len*t+(j1-0.5)*0.006*t+tx*cs+vx*sn,p0[1]+ny*len*t-len*cq*t*t+vy*sn,p0[2]+nz*len*t+(j2-0.5)*0.006*t+tz*cs+vz*sn])}
        cam.push({p:pts,r0:cfg.r,r1:cfg.r*cfg.ponta});continue}
      // 1) desce pelo couro cabeludo; os da frente vão pros lados pra não cair no rosto
      const anT=sg*Math.max(fi,1.02+0.22*fi),fiT=Math.abs(anT),thE=Math.acos(Math.max(-1,Math.min(1,cabLinha(fiT,LN))))-0.04,cam0=cfg.camada*(1-t0/thL)+0.003*j2,n1=Math.max(1,Math.ceil((thE-t0)/0.2));
      for(let i=0;i<=n1;i++){const u=i/n1;pts.push(sup(lerp(an,anT,cabS(0,0.85,u)),lerp(t0,thE,u),cfg.r*1.05+cam0*cabS(0,0.5,u)))}
      // 2) pende: cobre a orelha, desvia do pescoço e para no ombro
      let[x,y,z]=pts[pts.length-1];const yFim=C[1]-cfg.comp*(0.9+0.2*j3),minX=(cb.max[0]+0.004+cam0*0.5)*cabS(1.1,1.35,fiT)*cabS(2.3,2.0,fiT);
      const ps=cfg.passo||0.022,oa=cfg.ondaA||0;
      for(let i=0;i<40&&y>yFim;i++){y-=ps;x+=(cabH3(id,i,3.3)-0.5)*cfg.torto;z+=(cabH3(id,i,8.1)-0.5)*cfg.torto;
        if(y>C[1]-0.09&&Math.abs(x)<minX)x=sg*lerp(Math.abs(x),minX,0.6);
        let px=x,pz=z;const ph=Math.atan2(x,z-M.zT),rt=y<C[1]-0.1?M.Rt(ph,y)+cfg.r+0.005+cam0*0.5:0,rh=Math.hypot(x,z-M.zT)||1;if(rt>rh+0.02+0.05*cabS(2.0,2.6,Math.abs(ph))&&!(cfg.longo&&rt<0.19&&Math.abs(ph)>1.85))break;if(rh<rt){const k=rt/rh;px=x*k;pz=M.zT+(z-M.zT)*k}
        if(oa){const w=oa*Math.sin(i*ps*150+j1*6.283),w2=oa*0.7*Math.cos(i*ps*150+j1*6.283),h=Math.hypot(px,pz)||1,qx=px/h,qz=pz/h;px+=-qz*w+qx*w2;pz+=qx*w+qz*w2}
        pts.push([px,y,pz])}
      cam.push({p:pts,r0:cfg.r,r1:cfg.r*cfg.ponta})}}
  return cam}
// placa de pelos assentada no rosto (barba, bigode, por fazer, sobrancelha). f(ap,y,phi) devolve [espessura, alfa]; abaixo do maxilar (yJ) ela pende
function cabPlaca(M,p0,p1,y0,y1,NU,NV,f,yJ){const W=NU+1,n=W*(NV+1),pos=new Float32Array(n*3),fio=new Float32Array(n*3),idx=[];
  for(let v=0;v<=NV;v++)for(let u=0;u<=NU;u++){const k=(v*W+u)*3,phi=lerp(p0,p1,u/NU),y=lerp(y1,y0,v/NV),ap=Math.abs(phi),yj=yJ?yJ(ap):-9,m=f(ap,y,phi);
    const R=M.Rc(phi,Math.max(y,yj+0.004))+m[0]-(y<yj?0.42*(yj-y):0);pos[k]=Math.sin(phi)*R;pos[k+1]=y;pos[k+2]=Math.cos(phi)*R;fio[k]=u/NU;fio[k+1]=v/NV;fio[k+2]=m[1];
    if(v<NV&&u<NU){const p=v*W+u,q=p+W;idx.push(p,q,p+1,p+1,q,q+1)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aFio',new THREE.BufferAttribute(fio,3));g.setIndex(idx);g.computeVertexNormals();return g}
// material de cabelo: um programa só pra todos os estilos. tipo: 0 crespo/cacheado, 1 liso (fios), 2 twist, 3 trança, 4 dread, 5 nagô, 6 pelo curto (barba, sobrancelha)
function cabMat(cor,tipo,o){o=o||{};const mt=new THREE.MeshStandardMaterial({color:cor,roughness:o.rug||0.92,metalness:0,side:THREE.DoubleSide});
  const U={uTipo:{value:tipo},uFq:{value:o.fq||600},uPele:{value:o.pele||new THREE.Color(0.4,0.25,0.18)},uRel:{value:o.rel===undefined?1:o.rel},uMist:{value:o.mist||0},uGr:{value:o.gr||700},
    uTom:{value:new THREE.Vector3(o.t0===undefined?0.55:o.t0,o.t1===undefined?0.9:o.t1,o.luz===undefined?0.006:o.luz)},uOnda:{value:o.onda||0},uBar:{value:new THREE.Vector3().fromArray(o.bar||[0,0,1])}};
  if(o.mist){mt.transparent=true;mt.depthWrite=false;mt.polygonOffset=true;mt.polygonOffsetFactor=mt.polygonOffsetUnits=-(o.pof||3)}
  else if(o.desloca){mt.polygonOffset=true;mt.polygonOffsetFactor=mt.polygonOffsetUnits=-o.desloca}
  mt.customProgramCacheKey=()=>'cabeloB2';
  mt.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aFio;varying vec3 vCab;varying vec3 vFio;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCab=position;vFio=aFio;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vCab;varying vec3 vFio;uniform float uTipo,uFq,uRel,uMist,uGr,uOnda;uniform vec3 uPele,uTom,uBar;
float cabH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float cabN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(cabH(i),cabH(i+vec3(1.,0.,0.)),f.x),mix(cabH(i+vec3(0.,1.,0.)),cabH(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(cabH(i+vec3(0.,0.,1.)),cabH(i+vec3(1.,0.,1.)),f.x),mix(cabH(i+vec3(0.,1.,1.)),cabH(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
float cabPx=length(fwidth(vCab)),cabFar=1.-smoothstep(0.25,0.9,cabPx*uFq),cabFar2=1.-smoothstep(0.25,0.9,cabPx*uFq*0.45),cabA=0.5,cabAl=1.,cabRl=cabFar2;
float cabBd=vFio.z>=0.995?1.:vFio.z*1.6-0.3+(cabN(vCab*uGr)-0.5)*0.8*(1.-smoothstep(0.45,1.1,cabPx*uGr));
if(uTipo<0.5){
  vec3 p=vCab*uFq;float w=cabN(p*0.31)*6.283+cabN(p*0.83+5.)*3.1;
  float fino=0.5+0.5*sin(p.y*1.9+p.x*0.6+w*1.7);fino=mix(fino,cabN(p*2.6),0.35);
  vec3 p2=vCab*uFq*0.45;float w2=cabN(p2*0.4)*6.283;
  float med=0.5+0.5*sin(p2.y*1.7+p2.z*0.8+w2*1.6);med=mix(med,cabN(p2*1.7),0.4);
  cabA=mix(0.5,fino,cabFar)*0.5+mix(0.5,med,cabFar2)*0.5;cabAl=cabBd;}
else if(uTipo<1.5){
  float x=vFio.x*uFq+uOnda*sin(vFio.y*9.+vFio.x*37.);
  float s=cabN(vec3(x,vFio.y*1.6,3.))*0.6+cabN(vec3(x*3.3,vFio.y*2.7,9.))*0.4;
  cabRl=1.-smoothstep(0.3,0.9,fwidth(x));cabA=mix(0.5,s,cabRl);cabAl=cabBd;}
else if(uTipo<4.5){
  float t=uTipo<2.5?vFio.x*2.+vFio.y*0.5:(uTipo<3.5?vFio.y*0.8+abs(fract(vFio.x*2.+0.25)-0.5)*1.1:vFio.x+vFio.y*0.15+cabN(vCab*uFq)*1.4);
  float m=0.5+0.5*sin(t*6.283);
  cabA=mix(0.5,mix(m,cabN(vCab*uFq*2.),uTipo>3.5?0.6:0.25),cabFar2);}
else if(uTipo<5.5){
  float l=fract(vFio.x),d=abs(l-0.5)*2.,mk=1.-smoothstep(0.62,0.9,d);
  float m=0.5+0.5*sin((vFio.y*uFq+d*0.6)*6.283);
  diffuseColor.rgb=mix(uPele,diffuseColor.rgb,mk);cabA=mix(0.6,mix(0.5,m,cabFar2),mk);cabAl=cabBd;}
else if(uTipo<6.5){
  vec3 p=vec3(vCab.x*uFq,vCab.y*uFq*0.3,vCab.z*uFq);
  cabA=mix(0.5,cabN(p)*0.6+cabN(p*2.3)*0.4,cabFar);cabRl=cabFar;
  float g=cabN(vec3(vCab.x*uGr,vCab.y*uGr*0.4,vCab.z*uGr));
  cabAl=uMist>0.01?vFio.z*mix(1.,smoothstep(0.3,0.7,g),uOnda):(vFio.z>=0.995?1.:vFio.z*1.6-0.3+(g-0.5)*0.9);}
else{
  float cam=floor(vFio.z+0.0005),dens=clamp((vFio.z-cam)/0.98,0.,1.),h=cam*uOnda;
  vec2 q=vec2(vFio.x*uFq,vFio.y*uGr+h*uBar.x);
  q.x+=0.9*sin(q.y*0.55+cabN(vec3(q*0.12,4.1))*9.);
  float n1=cabN(vec3(q,1.7)),n2=cabN(vec3(q*0.31,7.3)),n=mix(0.5,n1,cabFar)*0.6+mix(0.5,n2,cabFar2)*0.4;
  n=clamp((n-0.5)*1.45+0.5,0.,1.);cabA=n;cabRl=cabFar2;
  if(uMist>0.01)cabAl=smoothstep(0.,1.,dens)*mix(1.,smoothstep(0.32,0.68,n),uBar.y);
  else{cabAl=0.66+0.95*dens-0.55*h-n;diffuseColor.rgb*=mix(uBar.z,1.,h);}}
if(uMist>0.01)diffuseColor.a*=clamp(cabAl,0.,1.)*uMist;else if(cabAl<0.5)discard;
diffuseColor.rgb=diffuseColor.rgb*(uTom.x+uTom.y*cabA)+uTom.z*cabA*cabA;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);float hx=dFdx(cabA),hy=dFdy(cabA);vec3 R1=cross(dp2,normal),R2=cross(normal,dp1);float det=dot(dp1,R1);
normal=normalize(abs(det)*normal-0.008*uRel*cabRl*sign(det)*(hx*R1+hy*R2));
totalEmissiveRadiance+=(diffuseColor.rgb*0.45+0.004)*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2);}`)};
  return mt}
// monta o cabelo escolhido dentro do grupo G. Devolve false se o estilo é dos que vêm prontos do pacote
function cabMonta(G,M,o,cb,nome){const cor=lin(o.cab),pele=lin(o.pele),C=M.C,LN=[0.4,-0.3,-0.2,-0.5],rd=cabRd,bd=(e,w)=>cabS(0,w,e);
  const poeM=(g,m)=>{const x=new THREE.Mesh(g,m);x.frustumCulled=false;G.add(x);return x};
  const tras=(ux,yy,uz)=>[Math.atan2(ux,yy+0.6)/3+0.5,Math.atan2(-uz,yy+0.3)/3];
  const nz=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]};
  const risca=(coroa,frente)=>{const c=nz(coroa),k=frente[0]*c[0]+frente[1]*c[1]+frente[2]*c[2],e1=nz([frente[0]-c[0]*k,frente[1]-c[1]*k,frente[2]-c[2]*k]),e2=[c[1]*e1[2]-c[2]*e1[1],c[2]*e1[0]-c[0]*e1[2],c[0]*e1[1]-c[1]*e1[0]];
    return(ux,yy,uz)=>{const a=ux*e1[0]+yy*e1[1]+uz*e1[2],b=ux*e2[0]+yy*e2[1]+uz*e2[2],ro=Math.acos(Math.max(-1,Math.min(1,ux*c[0]+yy*c[1]+uz*c[2])));return[Math.atan2(-b,-a)/6.2832+0.5,ro,a,b,ro]}};
  const elast=(p,dir,r)=>{const g=new THREE.TorusGeometry(r,0.0045,6,18),f=new Float32Array(g.attributes.position.count*3);for(let i=2;i<f.length;i+=3)f[i]=1;g.setAttribute('aFio',new THREE.BufferAttribute(f,3));
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(dir[0],dir[1],dir[2]).normalize())));g.translate(p[0],p[1],p[2]);poeM(g,cabMat(new THREE.Color(0.012,0.012,0.014),0,{fq:900,t0:1,t1:0,rel:0}))};
  const rente=()=>poeM(cabCasca(M,{esp:(fi,yy,e,ux,uz)=>0.001+0.0045*bd(e,0.12)*(0.9+0.2*rd(ux*30,yy*30,uz*30)),borda:0.05}),cabMat(cor,0,{fq:900}));
  const touca=esp=>poeM(cabCasca(M,{esp:(fi,yy,e)=>0.001+esp*bd(e,0.1),borda:0.05,NA:72,NR:24}),cabMat(cor,0,{fq:900,t0:0.42,t1:0.7}));
  if(nome==='raspado')poeM(cabCasca(M,{esp:()=>0.0009,alfa:(fi,yy,e)=>Math.min(cabS(0,0.07,e),0.6)}),cabMat(cor,0,{fq:1200,gr:900,t0:0.7,t1:0.5,rel:0.3,mist:0.88}));
  else if(nome==='crespo')rente();
  else if(nome==='fade')poeM(cabCasca(M,{esp:(fi,yy,e,ux,uz)=>0.001+0.021*cabS(0.2,0.64,yy)*lerp(1,0.8,cabS(0.3,0.9,uz)),
    alfa:(fi,yy,e)=>Math.min(cabS(0,0.05,e),lerp(1,clamp((yy+0.42)/0.8,0,1),cabS(0.75,1.15,fi)))}),cabMat(cor,0,{fq:900,gr:1000}));
  else if(nome==='bp'||nome==='bpG'){const gr=nome==='bpG',T=gr?0.082:0.046,w=fi=>lerp(gr?0.36:0.3,gr?0.8:0.62,cabS(1.15,2.2,fi));
    poeM(cabCasca(M,{linha:gr?[0.42,-0.3,-0.4,-0.62]:[0.4,-0.3,-0.2,-0.56],NA:128,NR:48,esp:(fi,yy,e,ux,uz)=>0.002+T*Math.pow(bd(e,w(fi)),0.7)*lerp(1,0.78,cabS(0.25,0.85,uz))*lerp(1,0.8,cabS(-0.2,-0.9,uz))*(1+0.1*Math.abs(ux))*(0.9+0.12*cabS(-0.2,1,yy))*(0.96+0.08*rd(ux*4+3,yy*4,uz*4))}),cabMat(cor,0,{fq:700}))}
  else if(nome==='cacheado'||nome==='cacheadoL'){const lg=nome==='cacheadoL';
    poeM(cabCasca(M,{linha:[0.45,-0.3,lg?-0.4:-0.25,lg?-0.58:-0.5],esp:(fi,yy,e,ux,uz)=>0.002+0.016*bd(e,0.22)*lerp(1,0.75,cabS(0.3,0.9,uz))}),cabMat(cor,0,{fq:500,t0:0.4,t1:0.75}));
    poeM(cabCordoes(cabPendentes(M,cb,{linha:[0.47,-0.3,lg?-0.4:-0.25,lg?-0.58:-0.5],ds:0.02,margem:0.02,curto:1,np:10,comp:0.05,r:0.005,ponta:0.8,cacho:0.0062,voltas:2,queda:0.7})
      .concat(lg?cabPendentes(M,cb,{linha:[0.45,-0.3,-0.4,-0.58],ds:0.032,margem:0.1,comp:0.27,r:0.0058,ponta:0.7,camada:0.016,torto:0.002,ondaA:0.008,passo:0.011}):[]),5),cabMat(cor,2,{fq:420,rel:1.5}))}
  else if(nome==='twists'){touca(0.003);poeM(cabCordoes(cabPendentes(M,cb,{linha:LN,ds:0.0175,margem:0.07,curto:1,comp:0.036,r:0.0045,ponta:0.6}),6),cabMat(cor,2,{fq:500,rel:1.5}))}
  else if(nome==='nago'){const fx=(ux,yy,uz)=>[Math.atan2(ux,yy+0.55)*4.2+0.5,Math.atan2(-uz,yy+0.3)];
    poeM(cabCasca(M,{NA:176,NR:48,borda:0.05,faixa:fx,esp:(fi,yy,e,ux,uz)=>{const l=fx(ux,yy,uz)[0],d=Math.abs(l-Math.floor(l)-0.5)*2;return 0.0012+0.0052*(1-cabS(0.45,0.9,d))*bd(e,0.07)}}),cabMat(cor,5,{fq:13,pele:pele.clone().multiplyScalar(0.72),rel:1.4}))}
  else if(nome==='dreads'||nome==='dreadsL'||nome==='box'){const bx=nome==='box',lg=nome!=='dreads';touca(0.004);
    poeM(cabCordoes(cabPendentes(M,cb,{linha:[0.42,-0.3,-0.2,-0.5],ds:bx?0.022:0.031,margem:0.1,comp:bx?0.31:lg?0.33:0.125,longo:lg,r:bx?0.0042:0.008,ponta:bx?0.8:0.65,camada:0.013,torto:bx?0.002:0.006}),bx?5:6),cabMat(cor,bx?3:4,{fq:bx?420:260,rel:1.5}))}
  else if(nome==='medio'||nome==='ondulado'||nome==='longo'){const ond=nome==='ondulado',lg=nome==='longo';
    poeM(cabCasca(M,{linha:[0.5,-0.32,-0.55,-0.6],NC:lg?24:14,NA:lg?96:112,NR:lg?32:40,longo:lg,cai:fi=>(lg?lerp(0.15,0.34,cabS(1.9,2.5,fi)):(ond?0.125:0.105)*(1+0.08*cabS(1.6,2.6,fi)))*cabS(0.7,1.2,fi),onda:(fi,s,an)=>0.012*s+(ond?0.009*Math.sin(s*8+an*6)*s:0),
      esp:(fi,yy,e,ux,uz)=>(0.004+(ond?0.02:0.014)*lerp(bd(e,0.25),1,cabS(0.8,1.2,fi))*(0.75+0.45*cabS(1,0.1,yy)))*(1-0.55*Math.exp(-ux*ux/0.012)*cabS(0.2,0.6,yy)*cabS(-0.6,0.2,uz))}),cabMat(cor,1,{fq:ond?60:90,onda:ond?0.9:0.12,rug:0.62,t0:0.72,t1:0.56,rel:0.6}))}
  else if(nome==='tras')poeM(cabCasca(M,{linha:[0.4,-0.3,-0.22,-0.58],NC:10,faixa:tras,cai:fi=>0.058*cabS(1.6,2.2,fi)*(0.7+0.6*rd(fi*7,1.5,2.5)),onda:(fi,s)=>0.014*s*s,
    esp:(fi,yy,e,ux,uz)=>0.002+(0.011+0.008*cabS(0.1,0.8,uz)*cabS(0.2,0.6,yy))*lerp(bd(e,0.12),1,cabS(1.9,2.3,fi))}),cabMat(cor,1,{fq:70,rug:0.58,t0:0.72,t1:0.56,rel:0.6}));
  else if(nome==='curto'){const rc=risca([-0.3,0.84,-0.45],[-0.14,0,1]);
    poeM(cabCasca(M,{faixa:rc,linha:[0.46,-0.3,-0.2,-0.5],NR:44,esp:(fi,yy,e,ux,uz)=>{const q=rc(ux,yy,uz),sulco=Math.exp(-q[3]*q[3]/0.0035)*cabS(-0.05,0.25,q[2])*cabS(1.3,0.9,q[4]);
      return 0.0015+(0.0075+0.0105*cabS(0.2,0.75,yy)+0.008*cabS(0.1,0.8,uz)*cabS(0.25,0.7,yy)*cabS(-0.45,0.15,ux))*bd(e,0.1)*(1-0.5*sulco)*(0.93+0.14*rd(ux*9+2,yy*9,uz*9))}}),cabMat(cor,1,{fq:64,onda:0.25,rug:0.6,t0:0.72,t1:0.56,rel:0.7}))}
  else if(nome==='coque'){poeM(cabCasca(M,{faixa:tras,linha:[0.44,-0.3,-0.2,-0.52],esp:(fi,yy,e)=>0.0015+0.0072*bd(e,0.1)}),cabMat(cor,1,{fq:70,rug:0.58,t0:0.72,t1:0.56,rel:0.6}));
    const b=nz([0,0.6,-0.8]),R=M.R(b[0],b[1],b[2]),sg=new THREE.SphereGeometry(0.036,24,14),a=sg.attributes.position,uv=sg.attributes.uv,f=new Float32Array(a.count*3),qt=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(b[0],b[1],b[2]));
    for(let i=0;i<a.count;i++){const k=0.97+0.06*rd(a.getX(i)*60+3,a.getY(i)*60,a.getZ(i)*60);a.setXYZ(i,a.getX(i)*k,a.getY(i)*k*0.74,a.getZ(i)*k);f[i*3]=uv.getY(i)*0.4+uv.getX(i)*0.1;f[i*3+1]=uv.getX(i)*4;f[i*3+2]=1}
    sg.setAttribute('aFio',new THREE.BufferAttribute(f,3));sg.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(qt));sg.computeVertexNormals();sg.translate(C[0]+b[0]*(R+0.021),C[1]+b[1]*(R+0.021),C[2]+b[2]*(R+0.021));poeM(sg,cabMat(cor,1,{fq:60,rug:0.58,t0:0.7,t1:0.58,rel:0.8}));
    elast([C[0]+b[0]*(R+0.006),C[1]+b[1]*(R+0.006),C[2]+b[2]*(R+0.006)],b,0.027)}
  else if(nome==='topete')poeM(cabCasca(M,{faixa:tras,NR:48,esp:(fi,yy,e,ux,uz)=>0.0015+(0.005+0.013*cabS(0.35,0.75,yy)+0.022*cabS(0.15,0.75,uz)*cabS(0.3,0.75,yy))*bd(e,0.1),
    desl:(fi,yy,e,ux,uz)=>{const k=cabS(0.2,0.8,uz)*cabS(0.3,0.75,yy);return[0,0.012*k,0.006*k]}}),cabMat(cor,1,{fq:70,rug:0.6,t0:0.72,t1:0.56,rel:0.6}));
  else if(nome==='rabo'){poeM(cabCasca(M,{faixa:tras,esp:(fi,yy,e)=>0.0015+0.0075*bd(e,0.1)}),cabMat(cor,1,{fq:70,rug:0.58,t0:0.72,t1:0.56,rel:0.6}));
    const b=[0,0.42,-0.9],bl=Math.hypot(b[1],b[2]),R=M.R(0,b[1]/bl,b[2]/bl)+0.004,p0=[C[0],C[1]+b[1]/bl*R,C[2]+b[2]/bl*R],P=[[0,0,0],[0,0.02,-0.06],[0,-0.08,-0.088],[0,-0.21,-0.062]],pts=[];
    for(let i=0;i<=9;i++){const t=i/9,a=(1-t)*(1-t)*(1-t),b1=3*(1-t)*(1-t)*t,c=3*(1-t)*t*t,d=t*t*t;pts.push([p0[0],p0[1]+a*P[0][1]+b1*P[1][1]+c*P[2][1]+d*P[3][1],p0[2]+a*P[0][2]+b1*P[1][2]+c*P[2][2]+d*P[3][2]])}
    poeM(cabCordoes([{p:pts,r0:0.03,r1:0.02,rf:t=>(0.55+0.45*cabS(0.03,0.25,t))*(1-0.7*cabS(0.65,1,t))}],12),cabMat(cor,1,{fq:16,rug:0.58,t0:0.72,t1:0.56,rel:0.6}));
    elast([pts[1][0],pts[1][1],pts[1][2]],[0,pts[2][1]-pts[0][1],pts[2][2]-pts[0][2]],0.0185)}
  else if(nome==='puff'){rente();const bl=Math.hypot(0.72,0.69),R=M.R(0,0.72/bl,-0.69/bl)+0.032,sg=new THREE.SphereGeometry(0.054,24,16),a=sg.attributes.position,f=new Float32Array(a.count*3);
    for(let i=0;i<a.count;i++){const k=0.94+0.12*rd(a.getX(i)*45+3,a.getY(i)*45,a.getZ(i)*45);a.setXYZ(i,a.getX(i)*k*1.08,a.getY(i)*k*0.92,a.getZ(i)*k);f[i*3+2]=1}
    sg.setAttribute('aFio',new THREE.BufferAttribute(f,3));sg.computeVertexNormals();sg.translate(C[0],C[1]+0.72/bl*R,C[2]-0.69/bl*R);poeM(sg,cabMat(cor,0,{fq:700}))}
  else return false;
  return true}
// ----- BARBAS: pelo em camadas. Várias cascas finas empilhadas sobre a pele; o shader (tipo 7) recorta fios em cada casca e deixa
// menos fios nas de fora, então a barba tem ponta desfiada, borda que esfarela pra pele e volume só onde é cheia. Por baixo vai uma
// sombra translúcida (a pele escurecida pelo pelo rente), que faz a passagem suave na bochecha e no pescoço.
// f(ap,y) devolve [altura do pelo (m), densidade 0 a 1]; yJ(ap) = linha do maxilar; pend(ap) = quanto a barba pende abaixo do maxilar
function barbaCascas(M,pm,y0,y1,N,f,yJ,pend,sombra){const NU=Math.ceil(pm*2/0.056),NV=Math.max(6,Math.ceil((y1-y0)/0.0045)),W=NU+1,nb=W*(NV+1),K=sombra?1:N,pos=new Float32Array(nb*K*3),fio=new Float32Array(nb*K*3),idx=[],T=new Float32Array(nb),D=new Float32Array(nb),Rb=new Float32Array(nb);
  for(let v=0;v<=NV;v++)for(let u=0;u<=NU;u++){const i=v*W+u,phi=lerp(-pm,pm,u/NU),y=lerp(y1,y0,v/NV),ap=Math.abs(phi),yj=yJ(ap),m=f(ap,y);let R;
    if(y>=yj)R=M.Rc(phi,y);
    else{const Lp=Math.max(0.003,pend(ap)),gd=cabS(0.012,0.03,Lp),Rj=lerp(M.Rc(phi,yj+0.004),Math.max(M.Rc(phi,yj+0.004),M.Rc(phi,yj+0.012),M.Rc(phi,yj+0.02)),gd*cabS(0.9,0.4,ap)),dn=yj-y,s=Math.min(1,dn/Lp);
      R=Math.max(M.Rc(phi,y),Rj+Lp*(0.05*Math.sin(Math.PI*s)*gd-lerp(0.9,0.38,gd)*Math.pow(s,2.6))-1.6*Math.max(0,dn-Lp))}
    T[i]=m[0];D[i]=Math.max(0,Math.min(1,m[1]))*(sombra?cabS(yj-0.006,yj+0.001,y):1);Rb[i]=R}
  for(let c=0;c<K;c++){const h=sombra||N<2?0:c/(N-1),corte=(0.55*h-0.03)/0.95;
    for(let v=0;v<=NV;v++)for(let u=0;u<=NU;u++){const i=v*W+u,k=(c*nb+i)*3,phi=lerp(-pm,pm,u/NU),R=Rb[i]+(sombra?0.0003:0.001+h*(0.0005+T[i]*Math.pow(D[i],0.6)));
      pos[k]=Math.sin(phi)*R;pos[k+1]=lerp(y1,y0,v/NV);pos[k+2]=Math.cos(phi)*R;fio[k]=phi*0.085;fio[k+1]=pos[k+1];fio[k+2]=c+D[i]*0.98;
      if(v<NV&&u<NU&&Math.max(D[i],D[i+1],D[i+W],D[i+W+1])>Math.max(0.012,corte)){const p=c*nb+i,q=p+W;idx.push(p,q,p+1,p+1,q,q+1)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aFio',new THREE.BufferAttribute(fio,3));g.setIndex(idx);g.computeVertexNormals();return g}
// barba (índice de BEARDS): 1 por fazer, 2 bigode, 3 cavanhaque, 4 curta, 5 cheia, 6 longa, 7 bigode grande, 8 âncora, 9 costeletas, 10 contorno fino, 11 cavanhaque longo.
// Segue o queixo e o maxilar do próprio modelo (masculino e feminino)
function barbaMonta(G,M,o,cb){const b=CH.beard|0;if(!b)return;const S=cabS,fem=o.fem,top=cb.max[1],dN=fem?-0.163:-0.168,dM=fem?-0.184:-0.190,dL=fem?-0.197:-0.204,dQ=fem?-0.228:-0.232,aj=fem?0.036:0.047,cor=lin(o.bar);
  const yJ=ap=>top+dQ+aj*S(0.2,1.5,ap);
  const boca=(ap,d)=>S(0.8,1.15,Math.hypot(ap/0.3,(d-dM)/0.0115));
  const bigode=(ap,d,w)=>{const lo=dM+0.010-0.009*S(0.15,0.4,ap),up=dN-0.0005-0.006*S(0.1,w+0.06,ap);return S(w+0.1,w,ap)*S(lo-0.002,lo+0.003,d)*S(up+0.0025,up-0.0025,d)};
  const pontas=(ap,d)=>{const t=clamp((dM+0.006-d)/0.026,0,1),w=lerp(0.12,0.05,t);return S(w,w*0.35,Math.abs(ap-0.41-0.03*t))*S(dM-0.023,dM-0.013,d)*S(dN-0.001,dN-0.008,d)};
  const queixo=(ap,d)=>Math.max(S(0.42,0.3,ap)*S(dL+0.006,dL-0.002,d),S(0.1,0.05,ap)*S(dM-0.011,dM-0.015,d));
  const liga=(ap,d)=>S(0.27,0.32,ap)*S(0.46,0.38,ap)*S(dN-0.004,dN-0.010,d);
  const linhaB=ap=>lerp(dN-0.002-0.014*S(0.3,0.6,ap)*S(1.15,0.75,ap),-0.108,Math.pow(S(0.55,1.3,ap),2));
  const rosto=(ap,d)=>{const lb=linhaB(ap);return S(lb+0.016,lb-0.016,d)*S(1.56,1.4,ap)*boca(ap,d)};
  const cheia=(ap,d)=>Math.max(bigode(ap,d,0.36),rosto(ap,d));
  const cavan=(ap,d)=>Math.max(bigode(ap,d,0.36),Math.max(queixo(ap,d),liga(ap,d))*boca(ap,d));
  const vol=(ap,d)=>S(dN-0.012,dQ+0.012,d)*(1-0.4*S(0.8,1.5,ap));
  const elip=(ap,w)=>Math.sqrt(Math.max(0,1-ap*ap/(w*w)));
  const bojo=(ap,Lc,xm,a0,a1)=>(aj*S(0.2,1.5,ap)+Lc*Math.sqrt(Math.max(0,1-Math.pow(Math.sin(Math.min(ap,1.57))*0.09/xm,4))))*S(a1,a0,ap);
  // cada estilo: m = onde tem pelo, T = altura do pelo, L = quanto pende do maxilar, nk = esfarelado no pescoço, N = camadas, pm = meia largura da placa (rad)
  const E={1:{m:(ap,d)=>0.85*Math.max(0.8*bigode(ap,d,0.36),rosto(ap,d)),T:()=>0,L:()=>0.004,nk:0.006,N:0,pm:1.64},
    2:{m:(ap,d)=>bigode(ap,d,0.36),T:()=>0.0022,L:()=>0.004,nk:0.004,N:3,pm:0.6},
    3:{m:cavan,T:(ap,d)=>0.0024+0.002*S(dL,dQ,d),L:()=>0.006,nk:0.008,N:3,pm:0.6},
    4:{m:cheia,T:()=>0.0022,L:()=>0.004,nk:0.009,N:3,pm:1.64},
    5:{m:cheia,T:(ap,d)=>0.003+0.0065*vol(ap,d),L:ap=>0.007+0.02*elip(ap,1.25),nk:0.012,N:5,pm:1.64},
    6:{m:cheia,T:(ap,d)=>0.004+0.008*vol(ap,d),L:ap=>0.008+bojo(ap,0.078,0.073,0.95,1.4),nk:0.008,N:6,pm:1.64},
    7:{m:(ap,d)=>Math.max(bigode(ap,d-0.0015,0.42),pontas(ap,d)),T:(ap,d)=>0.0042,L:()=>0.004,nk:0.004,N:4,pm:0.72},
    8:{m:(ap,d)=>Math.max(bigode(ap,d,0.36),S(0.5,0.36,ap)*S(dQ+0.017,dQ+0.009,d),S(0.17,0.09,ap)*S(dM-0.011,dM-0.015,d)),T:()=>0.003,L:()=>0.006,nk:0.006,N:3,pm:0.66},
    9:{m:(ap,d,y)=>{const a0=1.24-0.14*S(-0.14,-0.2,d);return S(a0-0.05,a0+0.05,ap)*S(1.56,1.46,ap)*S(yJ(ap)+0.001,yJ(ap)+0.012,y)},T:()=>0.0026,L:()=>0.003,nk:0.003,N:3,pm:1.64},
    10:{m:(ap,d,y)=>S(1.56,1.42,ap)*Math.max(S(yJ(ap)+0.021,yJ(ap)+0.013,y),S(1.26,1.36,ap)),T:()=>0.0018,L:()=>0.003,nk:0.004,N:3,pm:1.64},
    11:{m:cavan,T:(ap,d)=>0.003+0.008*S(dL,dQ,d),L:ap=>0.005+bojo(ap,0.04,0.034,0.3,0.5),nk:0.005,N:6,pm:0.6}}[b];if(!E)return;
  let Lmax=0;for(let a=0;a<=1.6;a+=0.1)Lmax=Math.max(Lmax,E.L(a));
  const f=(ap,y)=>{const d=y-top,yj=yJ(ap),Lp=E.L(ap),dn=yj-y;let m=E.m(ap,d,y);if(dn>0)m*=S(Lp+E.nk,Lp*(Lp>0.02?0.86:0.7),dn);return[E.T(ap,d)*(0.3+0.7*S(-0.102,-0.14,d)),m]};
  const y1=top+(E.pm<1?dN+0.006:-0.098),y0=top+dQ-Lmax-E.nk-0.004,poe=(g,m)=>{if(!g.index.count){g.dispose();m.dispose();return}const x=new THREE.Mesh(g,m);x.frustumCulled=false;G.add(x)};
  poe(barbaCascas(M,E.pm,y0,y1,1,f,yJ,E.L,true),cabMat(cor,7,{fq:900,gr:b===1?700:240,mist:b===1?0.62:0.8,bar:[0,b===1?0.55:0.25,1],t0:0.62,t1:0.3,luz:0,rel:0,pof:b===1?3:1}));
  if(E.N)poe(barbaCascas(M,E.pm,y0,y1,E.N,f,yJ,E.L,false),cabMat(cor,7,{fq:900,gr:300,onda:1/(E.N-1),bar:[0.6+0.3*E.N,0,0.66],rug:0.86,rel:0.5,t0:0.5,t1:0.72,desloca:5}))}
// sobrancelhas: duas placas finas de pelinhos na cor escolhida, com a ponta afinando (as do pacote são blocos e ficam escondidas)
function cabSobrancelha(G,M,o,cb,at){at.sc.traverse(m=>{if(m.isMesh&&m.material===at.matSob)m.visible=false});const top=cb.max[1],dc=o.fem?-0.099:-0.101;
  const f=(ap,y)=>{const u=(ap-0.1)/0.64,cen=top+dc+(u<0.6?lerp(-0.0035,0.0065,cabS(0,0.6,u)):lerp(0.0065,-0.001,cabS(0.6,1,u))),h=lerp(0.0056,0.0022,u);return[0.0013,cabS(1,0.45,Math.abs(y-cen)/h)*cabS(0,0.07,u)*cabS(1,0.9,u)]};
  for(const s of[-1,1]){const m=new THREE.Mesh(cabPlaca(M,s*0.08,s*0.76,top+dc-0.012,top+dc+0.014,26,10,f),cabMat(lin(o.sob).multiplyScalar(0.8).lerp(lin(o.pele).multiplyScalar(0.4),0.15),6,{fq:450,gr:1100,mist:1,onda:0.3,t0:0.82,t1:0.36,luz:0,rel:0}));m.frustumCulled=false;G.add(m)}}
function montaAtleta(corpo,P3,o,at){
  const sc=at.sc,ex=at.ex,O=ex.ossos,L=x=>lin(x),B=n=>sc.getObjectByName(OSSO[n]||n);
  for(const[b,q]of at.bind){b.quaternion.copy(q);b.scale.set(1,1,1)}sc.scale.set(1,1,1);sc.position.set(0,0,0);   // volta pra pose parada
  if(at.cabelo&&at.cabelo.parent)at.cabelo.parent.remove(at.cabelo);
  for(const m of at.bermuda||[])if(m.parent)m.parent.remove(m);at.bermuda=[];
  corpo.add(sc);
  if(!at.mat){
    const U=at.U={uTint:{value:new THREE.Color(1,1,1)},uTron:{value:new THREE.Color()},uPerna:{value:new THREE.Color()},uDet:{value:new THREE.Color()},uCov:{value:new THREE.Vector4()},
      uLm:{value:new THREE.Vector4(O.neck_01[1],O.thigh_l[1]+0.125,O.foot_l[1],O.upperarm_l[0])},uLb:{value:O.hand_l[0]},uEst:{value:0},uPeleCor:{value:new THREE.Color()},uFolga:{value:0},uBainha:{value:0},uLm2:{value:new THREE.Vector2(O.calf_l[1],0)}};
    at.mat=new THREE.MeshStandardMaterial({map:texA('pele_'+(o.fem?'f':'m')+'.jpg'),roughness:0.58,metalness:0,skinning:true});
    const comp=casca=>s=>{Object.assign(s.uniforms,U,{uCasca:{value:casca}});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBind;uniform vec4 uLm;uniform float uCasca,uFolga,uBainha;').replace('#include <begin_vertex>',`#include <begin_vertex>
vBind=position;
if(uCasca>0.5&&position.y<uLm.y+0.05&&position.y>uBainha-0.06){float tq=clamp((uLm.y-position.y)/max(0.001,uLm.y-uBainha),0.,1.);transformed+=normalize(objectNormal)*(0.006+uFolga*(0.25+0.75*tq)+0.003*tq*sin(position.x*55.+position.y*38.+position.z*47.));}`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBind;uniform vec3 uTint,uTron,uPerna,uDet;uniform vec4 uCov,uLm;uniform float uLb,uEst,uCasca;uniform vec2 uLm2;uniform vec3 uPeleCor;')
        .replace('#include <color_fragment>',`#include <color_fragment>
        float lu=dot(diffuseColor.rgb,vec3(.3,.6,.1)),som=lu<0.04?1.:clamp(lu/0.23,0.7,1.2);   // o relevo da pele aparece por baixo da roupa justa
        vec3 cc=diffuseColor.rgb*uTint;if(vBind.y<uLm.x)cc=mix(uPeleCor,cc,0.55);else cc=mix(uPeleCor,cc,0.8);float y=vBind.y,ax=abs(vBind.x),nk=uLm.x,wa=uLm.y,an=uLm.z,sh=uLm.w,veste=0.;vec3 d0=diffuseColor.rgb;if(uCasca>0.5)som=1.;
        if(uCov.y>0.5&&y>wa&&ax<sh+0.03&&y<nk+0.07&&length(vec2(ax,(y-nk-0.055)*1.05))>0.074){cc=uTron*som;veste=1.;}   // gola redonda: cobre os ombros, deixa o pescoço
        if(uCov.y>0.5&&y>wa+0.2&&ax>=sh+0.03&&(ax-sh)/(uLb-sh)<uCov.z){cc=uTron*som;veste=1.;}
        // cada modelo de roupa tem o seu corte (comprimento) e o seu desenho
        float bainha=wa-(wa-an)*uCov.x*0.98;if(uCasca>0.5&&(y>wa||y<bainha))discard;
        if(y<=wa&&y>an&&y>bainha){vec3 cp=uPerna;
          if(uEst<0.5){if(ax>0.168)cp=uDet;}
          else if(uEst<1.5){if(y<mix(wa,bainha,0.5)+0.07*(abs(fract(vBind.x*7.+vBind.z*5.)-0.5)-0.25))cp=uDet;}
          else if(uEst<2.5){if(y<bainha+0.03)cp=uDet;}
          else if(uEst>3.5&&uEst<5.5){if(abs(y-uLm2.x)<0.055)cp=uPerna*0.55;if(ax>0.168)cp=uDet;}
          else if(uEst>6.5){cp=vec3(0.86);
            if(vBind.x>0.){vec2 q=vec2(vBind.x-0.2,y-mix(wa,bainha,0.7));if(length(q)<0.05||sin(atan(q.y,q.x)*13.)>0.15)cp=vec3(0.7,0.02,0.03);}
            else if(ax>0.165)cp=vec3(0.02);}
          cc=cp*som;if(uCasca>0.5&&uCov.x>0.2&&uCov.x<0.9&&y>wa-0.04)cc=uEst>6.5?vec3(0.02):uDet;}
        if(veste>0.5){
          if(uEst>2.5&&uEst<3.5&&ax>sh-0.035&&ax<sh+0.03)cc=uPerna*som;
          if(uEst>3.5&&uEst<4.5&&(y>nk-0.1||ax>sh+0.03))cc=uDet*som;
          if(uEst>4.5&&uEst<5.5&&abs(y-(nk-0.2))<0.035&&ax<sh+0.03)cc=uDet*som;}
        if(uCov.w>0.5&&uCov.y<0.5&&y>nk-0.3&&y<nk-0.14&&ax<sh+0.02)cc=uDet*som;
        // some com a sunga que vem pintada no modelo quando ela sobra acima da bermuda (vira pele)
        if(uCasca<0.5&&uCov.y<0.5&&y>wa-0.01&&y<wa+0.07&&max(d0.r,max(d0.g,d0.b))<0.09)cc=uPeleCor;
        // costura aparente na barra e no cós, braguilha e cordão
        if(uCasca>0.5){float ln=0.;
          if(abs(y-(bainha+0.014))<0.0022||abs(y-(wa-0.042))<0.0022)ln=1.;
          if(vBind.z>0.&&ax<0.0035&&y>wa-0.13)ln=1.;
          if(vBind.z>0.&&y>wa-0.034&&y<wa-0.008&&abs(ax-0.014)<0.0035)ln=1.;
          cc=mix(cc,vec3(0.9),ln*0.7);}
        diffuseColor.rgb=cc;`)};
    at.mat.onBeforeCompile=comp(0);at.matB=new THREE.MeshStandardMaterial({map:texA('pele_'+(o.fem?'f':'m')+'.jpg'),roughness:0.9,metalness:0,skinning:true,side:THREE.DoubleSide});at.matB.onBeforeCompile=comp(1);
    at.matOlho=new THREE.MeshStandardMaterial({map:texA('olho.png'),roughness:0.25,skinning:true});at.UI={uIris:{value:new THREE.Color(0.2,0.1,0.05)}};
    at.matOlho.onBeforeCompile=s=>{Object.assign(s.uniforms,at.UI);   // pinta a íris com a cor de olho escolhida (o branco e a pupila ficam)
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uIris;').replace('#include <color_fragment>',`#include <color_fragment>
        {vec3 c0=diffuseColor.rgb;float mx=max(c0.r,max(c0.g,c0.b)),mn=min(c0.r,min(c0.g,c0.b));diffuseColor.rgb=mix(c0,uIris*clamp(mx*3.2,0.35,1.7),smoothstep(0.05,0.16,mx-mn));}`)};
    at.matSob=new THREE.MeshStandardMaterial({map:texA('cabelo1.jpg'),roughness:0.8,skinning:true});
    sc.traverse(m=>{if(m.isMesh){const n=m.material.name||'';m.material=/Eye/.test(n)?at.matOlho:/Hair/.test(n)?at.matSob:at.mat;m.frustumCulled=false}});
    // bermuda: uma casca do próprio corpo, afastada da pele (assenta na cintura, segue a anatomia e dobra com o joelho)
    let cm=null;sc.traverse(m=>{if(m.isSkinnedMesh&&m.material===at.mat)cm=m});
    if(cm){const cs=new THREE.SkinnedMesh(cm.geometry,at.matB);cs.position.copy(cm.position);cs.quaternion.copy(cm.quaternion);cs.scale.copy(cm.scale);cm.parent.add(cs);cs.bind(cm.skeleton,cm.bindMatrix);cs.frustumCulled=false;at.casca=cs}}
  const U=at.U,av=new THREE.Color(ex.pele[0]/255,ex.pele[1]/255,ex.pele[2]/255).convertSRGBToLinear(),pl=L(o.pele);
  U.uTint.value.setRGB(pl.r/av.r,pl.g/av.g,pl.b/av.b);U.uPeleCor.value.copy(pl);U.uTron.value.copy(L(CH.out===3?o.r2:o.r1));U.uPerna.value.copy(L(CH.out===6?o.r2:o.r1));U.uEst.value=CH.out|0;
  {const fg={0:0.026,1:0.03,2:0.01,3:0.026,6:0.026,7:0.024}[CH.out|0],lm=U.uLm.value;U.uFolga.value=fg||0;U.uBainha.value=lm.y-(lm.y-lm.z)*o.cov[0]*0.98;if(at.casca)at.casca.visible=fg!==undefined}U.uDet.value.copy(L(o.r2));
  U.uCov.value.set(o.cov[0],o.cov[2],o.cov[3],o.fem?1:0);at.UI.uIris.value.copy(L(EYES[CH.eye]?EYES[CH.eye][0]:'#6b4226'));at.matSob.color.copy(L(o.sob)).multiplyScalar(1.3).lerp(pl,0.32);
  // cabelo e barba, montados na pose parada e depois presos no osso da cabeça
  const G=new THREE.Group(),cb=ex.cabeca,mp=CAB_MAPA[CH.hairS],topoM=1.8101,topoF=1.7666,mh=(n,cor)=>new THREE.MeshStandardMaterial({map:texA(n),color:L(cor).multiplyScalar(1.35),roughness:0.78});
  const poe=(nome,cor,fem)=>{const src=C3.cabelos&&C3.cabelos[nome];if(!src)return;const h=src.clone(true);
    h.traverse(m=>{if(m.isMesh){m.material=mh(m.material.name==='MI_Hair_2'?'cabelo2.jpg':'cabelo1.jpg',cor);m.frustumCulled=false}});
    const bx=new THREE.Box3().setFromObject(h);if(bx.max.y-bx.min.y>5)h.scale.setScalar(0.01);h.position.y=cb.max[1]-(fem?topoF:topoM);G.add(h)};
  // estilos feitos por código (crespos, tranças, dreads, lisos novos) ou, se não for um deles, a malha do pacote
  for(const x of at.cabLixo||[]){x.geometry.dispose();x.material.dispose()}
  {const M=cabMapaCabeca(at,cb);
    if(mp&&!cabMonta(G,M,o,cb,o.fem&&mp==='SimpleParted'?'curto':mp))poe(o.fem&&mp==='Buzzed'?'BuzzedFemale':mp,o.cab,mp==='Buns'||mp==='Long'||(o.fem&&mp==='Buzzed'));
    barbaMonta(G,M,o,cb);cabSobrancelha(G,M,o,cb,at);at.cabLixo=[];G.traverse(x=>{if(x.isMesh&&x.geometry.attributes.aFio)at.cabLixo.push(x)})}
  sc.add(G);sc.updateMatrixWorld(true);B('Head').attach(G);at.cabelo=G;   // cabeça um pouco maior: o rosto aparece melhor de longe
  // largura do corpo: o modelo é esticado de lado e de frente (o formato dos músculos vem pronto do modelo)
  const k=o.hk*1.76/ex.altura,kx=1,kz=1;sc.scale.set(k*kx,k,k*kz);B('Head').scale.setScalar(1.12);   // corpo único: o formato vem pronto do modelo
  P3.xb={sc,B,bind:at.bind};P3.cabXb=true}
function montaXbot(corpo,P3,o){
  const sc=C3.xbot,k=o.hk*0.97;corpo.add(sc);sc.scale.setScalar(k);sc.scale.x*=0.88+0.12*o.bk[2];sc.scale.z*=0.9+0.1*o.bk[2];
  const L=x=>lin(x),tron=o.cov[2]?(CH.out===3?o.r2:o.r1):o.pele;
  const U={uPele:{value:L(o.pele)},uTron:{value:L(tron)},uPerna:{value:L(o.r1)},uDet:{value:L(o.r2)},
    uCov:{value:new THREE.Vector4(o.cov[0],o.cov[2],o.cov[3],o.fem?1:0)}};
  const roupa=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.55,metalness:0,skinning:true});
  roupa.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBind=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBind;uniform vec3 uPele,uTron,uPerna,uDet;uniform vec4 uCov;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 cc=uPele;float y=vBind.y,ax=abs(vBind.x);
        if(y<1.52&&y>1.0&&ax<0.21)cc=uTron;
        if(y>1.22&&ax>=0.19){float t=(ax-0.19)/0.52;cc=(t<uCov.z&&ax<0.69)?uTron:uPele;}
        if(y<=1.0&&y>0.085){cc=(y>1.0-0.9*uCov.x)?uPerna:uPele;if(uCov.x>0.2&&uCov.x<0.9&&y>0.955)cc=uDet;}
        if(uCov.w>0.5&&uCov.y<0.5&&y>1.27&&y<1.4&&ax<0.2)cc=uDet;
        if(y>=1.52)cc=uPele;
        diffuseColor.rgb=cc;`)};
  sc.traverse(m=>{if(m.isMesh){m.material=roupa;m.frustumCulled=false}});
  const B=n=>sc.getObjectByName('mixamorig'+n);
  P3.xb={sc,B,bind:new Map()};sc.traverse(b=>{if(b.isBone)P3.xb.bind.set(b,b.quaternion.clone())});
  // cabeça com rosto e cabelo da personalização, presa no osso da cabeça (o osso tem escala 1/100)
  const cab=P3.cabeca,hb=B('Head');if(C3.cabAnt&&C3.cabAnt.parent)C3.cabAnt.parent.remove(C3.cabAnt);C3.cabAnt=cab;cab.scale.setScalar(1.06/0.01/k);cab.position.set(0,0.085/0.01,0.012/0.01);cab.quaternion.identity();hb.add(cab);P3.cabXb=true}
const _w1=new THREE.Vector3(),_w2=new THREE.Vector3(),_wq=new THREE.Quaternion(),_wq2=new THREE.Quaternion(),_wd=new THREE.Vector3();
// gira o osso pra que o vetor (osso → filho) aponte na direção dir (no espaço do grupo "corpo")
function mira(b,filho,dir,corpo){b.updateWorldMatrix(true,false);filho.updateWorldMatrix(false,false);
  b.getWorldPosition(_w1);filho.getWorldPosition(_w2);const cur=_w2.sub(_w1).normalize();
  _wd.copy(dir).transformDirection(corpo.matrixWorld);
  _wq.setFromUnitVectors(cur,_wd);b.getWorldQuaternion(_wq2);_wq2.premultiply(_wq);
  b.parent.getWorldQuaternion(_wq);b.quaternion.copy(_wq.invert().multiply(_wq2));b.updateWorldMatrix(false,true)}
// gira um osso em torno de um eixo dado no espaço do corpo
function giraOsso(b,eixo,a,corpo){if(!b||!a)return;b.updateWorldMatrix(true,false);_wd.copy(eixo).transformDirection(corpo.matrixWorld);
  _wq.setFromAxisAngle(_wd,a);b.getWorldQuaternion(_wq2);_wq2.premultiply(_wq);b.parent.getWorldQuaternion(_wq);b.quaternion.copy(_wq.invert().multiply(_wq2));b.updateWorldMatrix(false,true)}
function posaXbot(p,J){const x=p.xb,B=x.B,corpo=C3.corpo,sc=x.sc;
  for(const[b,q]of x.bind)b.quaternion.copy(q);sc.position.set(0,0,0);corpo.updateWorldMatrix(true,true);
  const d=(a,b)=>new THREE.Vector3().subVectors(b,a).normalize();
  if(J.quad)giraOsso(B('pelvis'),_up,J.quad,corpo);
  // tronco e cabeça
  const tr=d(J.hip,J.ombro);mira(B('Spine'),B('Spine2'),tr,corpo);mira(B('Spine2'),B('Neck'),tr,corpo);
  giraOsso(B('Spine'),tr,J.giro*0.4,corpo);giraOsso(B('Spine2'),tr,J.giro*0.6,corpo);
  const Uc=J.U||_up,kU=tr.dot(Uc);   // a cabeça fica em pé pelo "pra cima" do mundo (não pela normal da prancha), com um resto da inclinação do tronco
  mira(B('Neck'),B('Head'),V3(Uc.x+(tr.x-Uc.x*kU)*0.32,Uc.y+(tr.y-Uc.y*kU)*0.32,Uc.z+(tr.z-Uc.z*kU)*0.32).normalize(),corpo);
  {const ex=_t1.crossVectors(Uc,tr),l=ex.length();if(l>0.05){ex.multiplyScalar(1/l);giraOsso(B('Head'),ex,-Math.asin(Math.min(1,l))*0.12,corpo)}}
  {const o=clamp((J.olhar!==undefined?J.olhar:(C3.olhar||0))-J.giro,-1.1,1.1);
    if(!J.U)giraOsso(B('Head'),_up,o,corpo);
    else{   // olhar pra onde vai, em relação ao mundo: vira a cabeça pro lado do bico (em volta da vertical) e levanta ou baixa o rosto conforme o bico aponta pro lip ou pra base
      const f0=_t1.set(-Uc.x*Uc.z,-Uc.y*Uc.z,1-Uc.z*Uc.z),n=_t2.set(1-Uc.x*Uc.x,-Uc.y*Uc.x,-Uc.z*Uc.x),lf=f0.length(),ln=n.length();
      if(lf>0.05){f0.multiplyScalar(1/lf);const sg=_t3.crossVectors(f0,n).dot(Uc)>=0?1:-1,yaw=o*sg*Math.min(1,ln*1.5);giraOsso(B('Head'),Uc,yaw,corpo);
        f0.applyAxisAngle(Uc,yaw);giraOsso(B('Head'),_t3.crossVectors(f0,Uc).normalize(),clamp(Math.asin(clamp(Uc.x,-1,1))*0.45,-0.45,0.5),corpo)}}}
  // a remada e a levantada acertam braços e pernas aqui, depois que o tronco já está no lugar
  if(J.meio)J.meio(J);
  // pernas: a esquerda do modelo (+X) é o pé da frente (D)
  const hipE=J.hipE||V3(J.hip.x-0.09,J.hip.y,J.hip.z),hipD=J.hipD||V3(J.hip.x+0.09,J.hip.y,J.hip.z);
  mira(B('LeftUpLeg'),B('LeftLeg'),d(hipD,J.jod),corpo);mira(B('LeftLeg'),B('LeftFoot'),d(J.jod,J.toD),corpo);
  mira(B('RightUpLeg'),B('RightLeg'),d(hipE,J.joe),corpo);mira(B('RightLeg'),B('RightFoot'),d(J.joe,J.toE),corpo);
  // pés retos na prancha, dedos pro lado do peito
  mira(B('LeftFoot'),B('LeftToeBase'),J.dpD||V3(0.15,-0.25,1).normalize(),corpo);mira(B('RightFoot'),B('RightToeBase'),J.dpE||V3(-0.15,-0.25,1).normalize(),corpo);
  // braços
  const gb=(v,k)=>v.applyAxisAngle(Uc,J.giro*k*0.7),kE=1-J.pega;   // os braços giram junto com o tronco (menos a mão que segura a borda), em volta da vertical do mundo: em volta da normal da prancha deitada o braço baixo subia
  mira(B('LeftArm'),B('LeftForeArm'),gb(d(J.oD,J.cD),1),corpo);mira(B('LeftForeArm'),B('LeftHand'),gb(d(J.cD,J.mD),1),corpo);
  mira(B('RightArm'),B('RightForeArm'),gb(d(J.oE,J.cE),kE),corpo);mira(B('RightForeArm'),B('RightHand'),gb(d(J.cE,J.mE),kE),corpo);
  // assenta os pés no deck (J.assenta de 0 a 1: na remada quem manda é a bacia, não os pés)
  const pe=new THREE.Vector3(),pe2=new THREE.Vector3(),ka=J.assenta===undefined?1:J.assenta;B('LeftToeBase').getWorldPosition(pe);B('RightToeBase').getWorldPosition(pe2);
  pe.add(pe2).multiplyScalar(0.5);corpo.worldToLocal(pe);sc.position.set(-pe.x*0.5*ka,(0.1-pe.y+0.03)*ka,-pe.z*0.6*ka);
  // pegada na borda: confere onde a mão ficou de verdade (os ossos do modelo têm outro comprimento) e dobra o braço até ela chegar na borda
  if(J.pega>0.02&&J.borda){const bA=B('RightArm'),bF=B('RightForeArm'),bH=B('RightHand'),sh=new THREE.Vector3(),el=new THREE.Vector3(),ha=new THREE.Vector3();
    sc.updateMatrixWorld(true);bA.getWorldPosition(sh);bF.getWorldPosition(el);bH.getWorldPosition(ha);corpo.worldToLocal(sh);corpo.worldToLocal(el);corpo.worldToLocal(ha);
    J.borda.x=lerp(J.borda.x,clamp(sh.x,-0.5,0.5),0.85);const L1=sh.distanceTo(el),L2=el.distanceTo(ha),D=J.borda.clone().sub(sh),dist=clamp(D.length(),Math.abs(L1-L2)+0.01,(L1+L2)*0.995);D.normalize();
    const ca=clamp((L1*L1+dist*dist-L2*L2)/(2*L1*dist),-1,1),polo=el.clone().sub(sh);polo.addScaledVector(D,-polo.dot(D));if(polo.lengthSq()<1e-6)polo.set(0,1,0);polo.normalize();
    const el2=sh.clone().addScaledVector(D,L1*ca).addScaledVector(polo,L1*Math.sqrt(1-ca*ca)),al=sh.clone().addScaledVector(D,dist);
    C3.pegaAntes=ha.distanceTo(J.borda);C3.pegaDbg=[sh.x,sh.y,sh.z,L1+L2,J.borda.x].map(v=>+v.toFixed(3));
    mira(bA,bF,d(sh,el).lerp(d(sh,el2),J.pega).normalize(),corpo);mira(bF,bH,d(el,ha).lerp(d(el2,al),J.pega).normalize(),corpo);
    bH.getWorldPosition(ha);corpo.worldToLocal(ha);C3.pegaFalta=ha.distanceTo(J.borda)}
  for(const k of['coxaE','coxaD','canE','canD','tronco','quadril','bracoE','bracoD','anteE','anteD','peE','peD','joelhoE','joelhoD','tornE','tornD','cotE','cotD','maoE','maoD','ombE','ombD'])if(p[k])p[k].visible=false}
// ----- câmera e quadro
const _a=new THREE.Vector3(),_b=new THREE.Vector3(),_c=new THREE.Vector3(),_F=new THREE.Vector3(),_N=new THREE.Vector3(),_Z=new THREE.Vector3(),_M=new THREE.Matrix4();
const TH_REMADA=0.85;   // direção da prancha na remada (0 = ao longo da onda, 1.57 = reto pra praia): em diagonal, como quem já rema pro lado que vai
function poseSurfista(){
  const h=TROUGH-P.y,air=P.state==='air';
  faceMundo(P.x,h,0,_a);
  // tangentes: ao longo da onda (x) e subindo a face (h)
  faceMundo(P.x+6,h,0,_b);_b.sub(_a).normalize();
  faceMundo(P.x,h+6,0,_c);_c.sub(_a).normalize();
  if(air){_c.set(0,1,0)}
  const A0=C3.an,rem=remS()||(A0&&A0.est==='remada'),kr=rem?1:A0&&A0.pop<1?1-sstep(0,0.6,A0.pop):0;   // kr: 1 remando; cai pra 0 enquanto ele levanta (nada muda de um quadro pro outro)
  const kw=P.state==='wipe'?sstep(0,0.35,P.wt||0):0;if(kr>0||kw>0){_c.y*=lerp(1,kw>0?0.12:0.28,Math.max(kr,kw));_c.normalize()}   // remando ele fica quase deitado na horizontal, não esticado na parede
  _N.crossVectors(_b,_c).normalize();if(_N.z<-1e-4||(Math.abs(_N.z)<=1e-4&&_N.y<0))_N.negate();   // a normal aponta pra praia; no flat (z = 0) aponta pra cima, também na onda de esquerda (MIR = -1)
  if(rem)C3.thRem=lerp(TH_REMADA,1.35,sstep(0.3,0.78,P.rem||0));if(P.state!=='wipe')C3.thOk=P.th;   // esperando, a prancha vai virando pra praia; na queda a direção fica a de antes (a física gira P.th sem parar)
  const krT=rem?1:A0&&A0.pop<1?1-sstep(0.42,0.92,A0.pop):0,th=(P.state==='wipe'&&C3.thOk!==undefined?C3.thOk:lerp(P.th,C3.thRem===undefined?TH_REMADA:C3.thRem,krT))+esperaK()*(C3.esperaTh||0);_F.copy(_b).multiplyScalar(Math.cos(th)).addScaledVector(_c,-Math.sin(th)).normalize();
  // o corpo puxa um pouco pra vertical (gravidade); no ar vai ficando de pé com o tempo de voo
  C3.airT=air?(C3.airT||0)+1/60:0;
  _c.set(0,1,0);_N.addScaledVector(_c,air?0.3+Math.min(2.5,C3.airT*4):P.state==='wipe'?0.3+3*sstep(0,0.35,P.wt||0):0.3);   // na queda a prancha solta da parede: o tombo acontece em relação ao mundo, não à face da onda
  _N.addScaledVector(_F,-_N.dot(_F));if(_N.lengthSq()<1e-4)_N.set(0,0,1);_N.normalize();
  _Z.crossVectors(_F,_N);
  _M.makeBasis(_F,_N,_Z);C3.surf.quaternion.setFromRotationMatrix(_M);
  C3.surf.position.copy(_a).addScaledVector(_N,0.02);C3.surf.position.y+=0.06*kr;
  if(rem&&C3.ondaZ)C3.surf.position.y=lerp(C3.surf.position.y,0.06,sstep(0,1,Math.abs(C3.ondaZ)/Math.max(1.5,FACE*GM*VY*0.9)));   // a onda ainda não chegou (ou já passou): ele está na água lisa
  animaSurfista(air);
}
// ----- remada e levantada (pop-up) do atleta 3D, pensadas no espaço da prancha: X pro bico, Y pra cima, Z pra borda do lado do peito.
// e=0: de bruços remando, com a prancha aparecendo debaixo dele. e de 0 a 1: planta as mãos e empurra (o peito sobe), puxa os pés
// pra baixo do corpo (o da frente entre as mãos), fica agachado e passa pra pose de surfe Jp (a que as molas pedem naquele instante).
const _qR=new THREE.Quaternion(),_qRi=new THREE.Quaternion(),_qSen=new THREE.Quaternion(),_Zs=new THREE.Vector3(0,0,1);
function posaRemada(fa,e,Jp,sen){const p=C3.p,s=p.s,x=p.xb,B=x.B,corpo=C3.corpo,S=C3.surf,f=basePrancha(p).f;e=e||0;sen=clamp(sen||0,0,1)*(1-sstep(0,0.2,e));
  const cS=0.9*((C3.an&&C3.an.fp)||0),xS=-0.25*s;   // sentado: a prancha está de bico pra cima (cS) e ele fica em pé no mundo; xS é onde ele senta
  // k1: empurrar com os braços; k2: trazer os pés; w: passar pra pose de surfe; kh: mãos indo pro deck; solta: mãos largando o deck
  const k1=sstep(0,0.24,e),k2=sstep(0.2,0.5,e),w=Jp?sstep(0.5,1,e):0,kh=sstep(0,0.12,e),solta=sstep(0.45,1,k2);
  const tri=(a,b,c)=>a.lerp(b,k1).lerp(c,k2);
  // moldura do corpo: de bruços com a cabeça pro bico, girando até ficar em pé de lado na prancha
  _M.makeBasis(V3(0,0,-1),V3(1,0,0),V3(0,-1,0));_qP.setFromRotationMatrix(_M);_qI.identity();
  _qR.copy(_qP).slerp(_qI,0.08*k1+0.5*k2+0.42*w);
  if(sen>0){_M.makeBasis(V3(0,0,-1),V3(0,1,0),V3(1,0,0));_qSen.setFromRotationMatrix(_M).premultiply(_qS.setFromAxisAngle(_Zs,-cS));_qR.slerp(_qSen,sen)}   // sentado de frente pro bico, tronco em pé no mundo
  _qRi.copy(_qR).invert();corpo.quaternion.copy(_qR);corpo.position.set(0,0,0);
  // três poses-chave de cada ponto do corpo: deitado, braços esticados (peito alto), agachado com os pés no lugar
  const hipT=tri(V3(-0.24*s,0.215,0),V3(-0.2*s,0.27,0),V3(0,0.43*s,0.02));
  const ombT=tri(V3(0.3*s,0.215+0.125*s,0),V3(0.23*s,0.27+0.35*s,0),V3(0.3*s,0.72*s,0.1));
  const ty=0.2,toE=tri(V3(-1.1*s,0.17,0.08*s),V3(-1.06*s,0.15,0.08*s),V3(-f*1.08,ty,0.01)),toD=tri(V3(-1.1*s,0.17,-0.08*s),V3(-1.06*s,0.15,-0.08*s),V3(f*1.05,ty,0.01));
  toD.y+=0.07*Math.sin(Math.PI*k2);toE.y+=0.04*Math.sin(Math.PI*k2);
  const plE=tri(V3(0,-1,0),V3(0,-1,0),V3(-0.2,0.4,1)).normalize(),plD=tri(V3(0,-1,0),V3(0.3,-1,0),V3(0.7,0.5,0.8)).normalize();
  const dpE=tri(V3(-1,-0.3,0),V3(-0.5,-1,0),V3(-0.15,-0.25,1)).normalize(),dpD=tri(V3(-1,-0.3,0),V3(-0.5,-1,0),V3(0.15,-0.25,1)).normalize();
  if(sen>0){const bal=Math.sin(t*1.1),hS=V3(xS,0.2,0),rc=v=>v.applyAxisAngle(_Zs,-cS),rp=v=>rc(v).add(hS);   // sentado: quadril no deck, pernas penduradas na água dos dois lados (batendo de leve), tronco reto
    hipT.lerp(hS,sen);ombT.lerp(rp(V3(0.07*s,0.5*s,0)),sen);toE.lerp(rp(V3((0.2+0.05*bal)*s,-0.6*s,0.31*s)),sen);toD.lerp(rp(V3((0.2-0.05*bal)*s,-0.6*s,-0.31*s)),sen);
    plE.lerp(rc(V3(1,0.25,0.55)),sen).normalize();plD.lerp(rc(V3(1,0.25,-0.55)),sen).normalize();dpE.lerp(rc(V3(0.55,-0.83,0.1)),sen).normalize();dpD.lerp(rc(V3(0.55,-0.83,-0.1)),sen).normalize()}
  const loc=v=>v.applyQuaternion(_qRi),mix=(v,vp)=>Jp?v.lerp(vp,w):v;
  const J={hip:loc(mix(hipT.clone(),Jp&&Jp.hip)),ombro:loc(mix(ombT.clone(),Jp&&Jp.ombro)),agacha:0,giro:Jp?Jp.giro*w:0,quad:Jp?(Jp.quad||0)*w:0,pega:0,olhar:(C3.olhar||0)*w,assenta:w,dpE:loc(dpE),dpD:loc(dpD)};
  J.meio=()=>{const g=n=>S.worldToLocal(B(n).getWorldPosition(new THREE.Vector3()));
    // prende a bacia no lugar pedido (na pose de surfe quem manda são os pés no deck)
    corpo.position.subVectors(hipT,g('pelvis')).multiplyScalar(1-w);
    const rE=g('RightUpLeg'),rD=g('LeftUpLeg'),sE=g('RightArm'),sD=g('LeftArm');
    const L=x.len||(x.len={th:rD.distanceTo(g('LeftLeg')),ca:g('LeftLeg').distanceTo(g('LeftFoot')),ua:sD.distanceTo(g('LeftForeArm')),fa:g('LeftForeArm').distanceTo(g('LeftHand'))});
    // pernas: joelho achado pelo tamanho de verdade da coxa e da canela
    const joe=ik2(rE,toE,L.th,L.ca,plE),jod=ik2(rD,toD,L.th,L.ca,plD);
    // braços: braçada (entra na frente, puxa fundo do lado da prancha, sai no quadril, volta por cima), depois mãos no deck do lado do peito
    const mao=(o,sg,a)=>{const cs=Math.cos(a),sn=Math.sin(a);
      const m=V3(o.x+(0.05+0.42*cs)*s,o.y-0.27*s-(sn>0?0.17:0.2)*s*sn,o.z+sg*(0.15+0.03*sn)*s);
      m.lerp(V3(0.1*s,0.15,sg*0.2),kh).lerp(sg>0?V3(-0.02*s,0.4*s,0.28):V3(0.5*s,0.4*s,0.12),solta);
      if(sen>0)m.lerp(V3(xS+0.36*s,0.17+0.015*Math.sin(t*1.5+sg),sg*0.14),sen);   // sentado: mãos apoiadas na prancha, na frente
      return[m,ik2(o,m,L.ua,L.fa,V3(0,0.7,sg).lerp(V3(-0.6,0.5,sg*0.6),kh).lerp(V3(-0.5,-0.25,sg),sen))]};
    const[mE,cE]=mao(sE,1,fa),[mD,cD]=mao(sD,-1,fa+Math.PI);
    const ph=Jp&&Jp.hip,par=(k,v,vp)=>{J[k]=loc(mix(v,vp))};
    par('hipE',rE,ph&&V3(ph.x-0.09,ph.y,ph.z));par('hipD',rD,ph&&V3(ph.x+0.09,ph.y,ph.z));
    par('joe',joe,Jp&&Jp.joe);par('jod',jod,Jp&&Jp.jod);par('toE',toE,Jp&&Jp.toE);par('toD',toD,Jp&&Jp.toD);
    par('oE',sE,Jp&&Jp.oE);par('oD',sD,Jp&&Jp.oD);par('cE',cE,Jp&&Jp.cE);par('cD',cD,Jp&&Jp.cD);par('mE',mE,Jp&&Jp.mE);par('mD',mD,Jp&&Jp.mD)};
  posaXbot(p,J);
  // deitado ele levanta a cabeça pra olhar pra frente
  const hl=(1-k2)*(1-0.45*k1)*(1-sen);giraOsso(B('Neck'),V3(1,0,0),-0.45*hl,corpo);giraOsso(B('Head'),V3(1,0,0),-1.05*hl,corpo);
  if(sen>0)giraOsso(B('Head'),V3(0,1,0),0.32*sen*Math.sin(t*0.55),corpo)}   // sentado ele varre o horizonte devagar
// ----- FLUTUAÇÃO (rodada 3): a prancha é um corpo que boia e pesa, não um adesivo na superfície. Ela tem folgas em relação à água, cada uma com mola e amortecimento:
// fh altura (afunda e sobe), fp bico (rabeta afunda, bico levanta), fb borda (balanço de lado) e fg giro (a prancha vira embaixo dos pés antes do corpo).
// O volume da prancha manda (dado f de flutuação): long e fish boiam mais alto e reagem devagar; pranchinha e gun afundam mais e reagem rápido.
// Só desenho: a física do jogo não muda. Medidas do quadro ficam em C3.flut (afunda em cm, bico, borda e giro em graus).
const _qF=new THREE.Quaternion(),_vF=new THREE.Vector3(),_vG=new THREE.Vector3();
function volPrancha(){const b=typeof BD==='function'?BD():null;return clamp(((b&&b.f)||4)-3,0,7)/7}   // 0: gun e step-up; 0,14: pranchinha; 0,7: fish; 1: long
function remS(){return P.state==='remada'||P.state==='espera'}
// ESPERA: quanto ele está sentado esperando (1) ou deitado remando (0). Vale em P.state 'remada' (C3.esperaPose) e num estado 'espera' (sentado se ninguém disser outra coisa)
function esperaK(){return clamp(P.state==='espera'?(C3.esperaPose===undefined?1:C3.esperaPose):P.state==='remada'?(C3.esperaPose||0):0,0,1)}
function posaEspera(k,th){C3.esperaPose=clamp(k||0,0,1);if(th!==undefined)C3.esperaTh=th}   // k: 1 sentado, 0 deitado; th: giro extra da prancha enquanto sentado (3.14 = de frente pro mar)
function flutuaPrancha(A,dt,air,o){const S=C3.surf,p=C3.p,b=typeof BD==='function'?BD():null,L=(b&&b.lm)||1.83,vol=volPrancha(),s=p.s,f=basePrancha(p).f,est=P.state,rem=remS(),sen=esperaK(),ride=est==='ride';
  if(A.fh===undefined||!isFinite(A.fh+A.fp+A.fb+A.fg+A.fhV+A.fpV+A.fbV+A.fgV+A.gl+A.glV+A.fhc+A.fhcV+A.yr+A.ac)){A.fh=A.fp=A.fb=A.fg=A.fhV=A.fpV=A.fbV=A.fgV=A.fhc=A.fhcV=A.gl=A.glV=A.yr=A.ac=A.pivK=A.fo=A.fgAnt=0;A.sP=P.s;A.q0=null}
  // quanto a prancha girou pela física desde o quadro passado, em volta do próprio "pra cima" (é o que o corpo vai seguir com atraso)
  let dy=0;if(A.q0){_vF.set(1,0,0).applyQuaternion(S.quaternion).applyQuaternion(_qF.copy(A.q0).invert());dy=Math.atan2(-_vF.z,_vF.x);if(Math.abs(dy)>0.8)dy=0}else A.q0=new THREE.Quaternion();
  A.q0.copy(S.quaternion);
  if(dt>0.004){A.yr+=(clamp(dy/dt,-9,9)-A.yr)*Math.min(1,dt*16);A.ac+=(clamp((P.s-A.sP)/dt/(500*KV),-3,3)-A.ac)*Math.min(1,dt*7);A.sP=P.s}
  const vel=o.vel,plan=sstep(0.28,0.7,vel);A.fo+=dt*(1+1.8*vel);A.pivK=Math.max(0,(A.pivK||0)-dt/0.45);
  // marola: a água nunca está lisa; a prancha balança de leve o tempo todo (menos quando plana rápido)
  const w=A.fo,oh=Math.sin(w*5.3)+0.6*Math.sin(w*8.9+1.3),op=Math.sin(w*4.1+0.7)+0.5*Math.sin(w*7.7),ob=Math.sin(w*3.7+2)+0.5*Math.sin(w*9.1+0.4),chop=1-0.45*plan;
  let aH=0,aP=0,aB=0,aG=0,wh=lerp(17,9.5,vol),wp=lerp(15,8.5,vol),zh=0.42,zp=0.5,wg=24;
  if(ride||rem){
    // surfando: devagar a rabeta afunda e o bico aparece; em velocidade ela plana mais alta e reta; na cavada e na freada o bico levanta; na curva forte ela afunda com a força
    aH=lerp(-0.075+0.05*vol,0.012+0.022*vol,plan)-0.04*o.forte*(1-0.5*vol)+0.014*chop*oh;
    aP=(0.2*sstep(0.5,0.15,vel)+0.17*o.cav+0.07*o.vira*(1-o.baixo)+clamp(-A.ac*0.22,0,0.2))*(1-0.4*vol)+0.02*chop*op;
    aB=0.03*chop*ob;aG=clamp(A.yr*0.055,-0.4,0.4)*sstep(1.2,3.5,Math.abs(A.yr));
    // deitado remando (e no começo da levantada): a prancha quase some embaixo do corpo e balança a cada braçada
    const dei=rem?1:A.pop<1?1-sstep(0.25,0.9,A.pop):0;
    if(dei>0){const fa=t*6.2;aH=lerp(aH,-0.035-0.03*(1-vol)+0.01*oh+0.008*Math.sin(2*fa),dei);aP=lerp(aP,0.035+0.02*op,dei);aB=lerp(aB,0.05*Math.sin(fa)+0.02*ob,dei);aG=lerp(aG,0.035*Math.sin(fa+0.6),dei);wg=lerp(wg,9,dei)}
    // sentado esperando: a rabeta afunda com o peso, só a frente da prancha aparece apontando pra cima, e tudo balança devagar
    if(sen>0){aH=lerp(aH,-0.31+0.06*vol+0.03*Math.sin(t*1.5)+0.012*Math.sin(t*2.3+1),sen);aP=lerp(aP,0.62-0.14*vol+0.045*Math.sin(t*1.5+1.2),sen);aB=lerp(aB,0.05*Math.sin(t*1.1)+0.02*Math.sin(t*2.7),sen);aG=lerp(aG,0.04*Math.sin(t*0.7),sen);wh=lerp(wh,6,sen);wp=lerp(wp,6,sen);zh=lerp(zh,0.7,sen);zp=lerp(zp,0.7,sen)}}
  else if(air){wh=22;wp=20;zh=zp=0.8}   // no ar não tem água: volta pro lugar
  mola(A,'fh',aH,wh,zh,dt);mola(A,'fp',aP,wp,zp,dt);mola(A,'fb',aB,lerp(16,9,vol),0.5,dt);mola(A,'fg',aG,wg,0.55,dt);
  A.fh=clamp(A.fh,-0.4,0.25);A.fp=clamp(A.fp,-0.3,0.9);A.fb=clamp(A.fb,-0.3,0.3);A.fg=clamp(A.fg,-0.7,0.7);
  // o corpo segue o giro com um atraso curto (gl: quanto o tronco ainda está pra trás) e amortece o sobe e desce nos joelhos (agF)
  A.gl-=dy+(A.fg-(A.fgAnt||0));A.fgAnt=A.fg;mola(A,'gl',0,12,0.8,dt);A.gl=clamp(A.gl,-0.8,0.8);A.glK=ride?0.6*A.gl:air?0.2*A.gl:0;
  mola(A,'fhc',A.fh,8,0.9,dt);A.agF=ride?clamp((A.fh-A.fhc)/(0.43*s),-0.2,0.3):0;
  // aplica: gira em volta do pé de trás (ou do pé da frente, quando a rabeta escorrega), levanta o bico em volta de um ponto atrás do meio, e afunda
  _vG.set(0,1,0).applyQuaternion(S.quaternion);if(sen>0)_vG.lerp(_up,sen).normalize();
  const xg=lerp(-f*1.08,f*1.05,A.pivK),xq=lerp(-0.16*L,-0.25*s,sen);
  _vF.set(xg,0,0).applyQuaternion(S.quaternion);S.position.add(_vF);S.rotateY(A.fg);_vF.set(xg,0,0).applyQuaternion(S.quaternion);S.position.sub(_vF);
  _vF.set(xq,0,0).applyQuaternion(S.quaternion);S.position.add(_vF);S.rotateZ(A.fp);_vF.set(xq,0,0).applyQuaternion(S.quaternion);S.position.sub(_vF);
  S.position.addScaledVector(_vG,A.fh);if(rem)S.rotateX(A.fb);   // (surfando, o balanço de borda entra junto com a inclinação da curva)
  C3.flut={afunda:+(-(A.fh)*100).toFixed(1),bico:+(A.fp*57.3).toFixed(1),borda:+(((ride||air?A.bk*MIR:0)+A.fb)*57.3).toFixed(1),giro:+(A.fg*57.3).toFixed(1),vol:+vol.toFixed(2),vel:+vel.toFixed(2)}}
// ----- quedas em coordenadas do mundo (rodada 5). Tudo é relativo ao ponto do surfista (C3.surf). a: metros pro lado que a onda corre; y: pra cima; z: pra praia.
// tombaCorpo: põe o QUADRIL nesse ponto e gira o corpo em volta dele (não em volta dos pés). rx: cambalhota pra praia; ry e rz: torção e tombo de lado. Guarda C3.quedaC (onde ele está no mundo) pra espuma e pra janela
const _qA=new THREE.Quaternion(),_qB=new THREE.Quaternion(),_eA=new THREE.Euler(),_vA=new THREE.Vector3(),_vB=new THREE.Vector3();
function tombaCorpo(a,y,z,rx,ry,rz,s){const S=C3.surf,co=C3.corpo;_qA.copy(S.quaternion).invert();
  _vA.set(MIR*a,y,z);(C3.quedaC||(C3.quedaC=new THREE.Vector3())).copy(S.position).add(_vA);
  _vB.set(1,0,0).applyQuaternion(S.quaternion);const yaw=Math.atan2(-_vB.z,_vB.x);   // mantém pra onde ele estava virado e gira em cima disso
  _qB.setFromEuler(_eA.set(rx,0,rz*MIR,'XYZ')).multiply(_qF.setFromAxisAngle(_up,yaw+ry));co.quaternion.copy(_qA).multiply(_qB);
  _vB.set(0,0.78*s,0).applyQuaternion(co.quaternion);co.position.copy(_vA.applyQuaternion(_qA)).sub(_vB)}
// soltaPrancha: a prancha solta. rola: giro em volta do próprio comprimento; gira: pro lado; bico: quanto o bico levanta
function soltaPrancha(a,y,z,rola,gira,bico){const S=C3.surf,pr=C3.prancha;_qA.copy(S.quaternion).invert();_vB.set(1,0,0).applyQuaternion(S.quaternion);const yaw=Math.atan2(-_vB.z,_vB.x);
  _qB.setFromAxisAngle(_up,yaw+gira*MIR).multiply(_qF.setFromEuler(_eA.set(rola,0,bico,'ZXY')));pr.quaternion.copy(_qA).multiply(_qB);pr.position.copy(_vA.set(MIR*a,y,z).applyQuaternion(_qA))}
// ----- animação do surfista: molas (o corpo antecipa, passa um pouco do ponto e volta) + eventos
// (levantar da remada, cavada, batida, aéreo com pegada na borda, aterrissagem, vaca com o corpo rolando)
function mola(A,k,alvo,f,z,dt){const v=k+'V';A[v]=(A[v]||0)+(f*f*(alvo-A[k])-2*z*f*A[v])*dt;A[k]+=A[v]*dt}
function animaEvento(nome){const A=C3.an;if(!A)return;
  // batida, rasgada: o tronco torce de vez, e logo depois os braços abrem largo e o de trás sobe por um instante
  if(/Batida|Rasgada|Cutback/.test(nome)){A.snap=1;A.snapD=(P.tr>0?-1:1);A.twV+=A.snapD*9;A.abre=1;A.sobeE=1;if(/Rasgada|Cutback/.test(nome))A.rasT=1;
    {const sg=(A.yr||0)>=0?1:-1,bat=/Batida/.test(nome);A.fgV=(A.fgV||0)+sg*(bat?9:6.5);A.pivK=bat?1:0;A.fpV=(A.fpV||0)+(bat?2.2:1.3);if(bat)A.fhV=(A.fhV||0)+0.9}}   // a prancha gira de vez embaixo dos pés: na batida a rabeta escorrega (pivô no pé da frente); na rasgada o pivô é a rabeta
  else if(/Floater/.test(nome))A.abre=1   // o floater não tem tranco: só abre os braços quando o ponto sai
  else if(/Cavada/.test(nome)){A.agV+=3;A.alcV+=4}}
if(typeof add==='function'&&!add._anim){const _add=add;add=function(n){try{animaEvento(n);marcaManobra()}catch(e){}return _add.apply(this,arguments)};add._anim=1}
const _qP=new THREE.Quaternion(),_qI=new THREE.Quaternion();
// Ideia geral (pelo que se vê em vídeo de surfe e de jogo): ele NÃO fica agachado o tempo todo. Fica alto na linha e subindo a parede,
// agacha fundo descendo, na cavada, no giro do topo e nos pousos; o corpo deita junto com a prancha nas curvas; os braços nunca param
// nem ficam iguais (abrem largo depois de cada curva e caem); e as molas são rápidas (de uma pose a outra em 0,15 a 0,3 s).
function animaSurfista(air){const p=C3.p;if(!p)return;const dt=Math.min(0.05,C3.dtA||0.016),s=p.s;
  const A=C3.an||(C3.an={ag:0.3,inc:0,br:0.1,tw:0,bk:0,alc:0,pega:0,pop:1,est:'',snap:0,airT:0,wt:0,agV:0,incV:0,twV:0,bkV:0,alcV:0,peso:0,bE:0,bD:0,uE:0,uD:0,tras:0,olhar:0.7,ux:0,uz:0,kup:1,abre:0,sobeE:0,pouso:0,qP:0,jd:0,agD:0,flo:0,rk:0,sai:0,comT:2,tubT:0,cor:0.5});
  if(A.flo===undefined){A.flo=0;A.rk=0;A.sai=0;A.comT=2;A.tubT=0;A.cor=0.5;A.jd=0;A.agD=0}
  if(A.fim===undefined)A.fim=0;A.pern=0;
  for(const k of['ag','inc','tw','bk','alc','peso','uE','uD','tras','olhar','ux','uz','kup','jd','agD'])if(!isFinite(A[k])||(A[k+'V']!==undefined&&!isFinite(A[k+'V']))){A[k]=k==='ag'?0.3:k==='kup'?1:0;A[k+'V']=0}   // segurança
  if(A.est!==P.state){
    if((A.est==='remada'||A.est==='espera')&&P.state==='ride'){A.pop=0;A.fpV=(A.fpV||0)+1.6}   // levanta da remada (o peso vai pra rabeta e o bico sobe um instante)
    if(A.est==='air'&&P.state==='ride'){A.pouso=1;A.abre=1;A.pega=0;A.agV+=4;if(A.airT>0.95)A.comT=-0.45;
      {const v=volPrancha(),k=0.55+0.45*Math.min(1,A.airT/0.8);A.fhV=(A.fhV||0)-lerp(4.2,2.4,v)*k;A.fpV=(A.fpV||0)+2.4*k}}   // POUSO: a prancha afunda com o peso e volta (a rabeta primeiro, o bico levanta um instante)   // pouso: afunda nos joelhos com os braços em T
    if(P.state==='wipe'){A.wt=0;const y=P.why||'';A.wAlt=C3.surf.position.y;
      C3.quedaC=null;{const q=P.wTipo||'';A.wTipo=q==='teto'||/teto/i.test(y)?4:q==='base'||/na base/i.test(y)?5:q==='espuma'||q==='tubo'||q==='secao'||/espuma/i.test(y)?1:q==='aereo'||q==='giro'||/a[eé]reo|costas/i.test(y)?3:q==='crista'?6:2}A.wSem=(t*7.3)%6.28}   // 5 quedas: 1 espuma (tomba e rola), 2 tombo (crista, bico), 3 pouso ruim, 4 teto do tubo (o lip arranca pra frente), 5 base do tubo (afunda na explosão), 6 crista (vai por cima com o lip, de lado)
    A.est=P.state}
  // relógios dos gestos curtos. A levantada dura 0,5 s (como na referência); perto do fim dela os braços abrem
  const pop0=A.pop;A.pop=Math.min(1,A.pop+dt/0.5);if(pop0<0.78&&A.pop>=0.78)A.abre=1;
  A.snap=Math.max(0,A.snap-dt*3);A.abre=Math.max(0,A.abre-dt/0.42);A.sobeE=Math.max(0,(A.sobeE||0)-dt/0.34);A.pouso=Math.max(0,A.pouso-dt/0.3);A.airT=air?A.airT+dt:0;
  const tr=P.tr||0,tub=P.inTube?1:0,q=clamp(tr*MIR,-6,6),aq=Math.abs(q);   // q>0: curva pro lado do peito; q<0: pro lado das costas
  // intenção: o surfista olha e gira os ombros pra onde quer ir ANTES da prancha virar
  const quer=P.state==='ride'?clamp((P.g||0)*1.1,-1.3,1.3)*MIR:0;
  const ly=lipY(P.x),alt=clamp((TROUGH-P.y)/Math.max(1,TROUGH-ly),0,1),sn=Math.sin(P.th),vel=clamp(P.s/(500*KV),0,1);   // alt: 0 no pé, 1 no lip
  const topo=sstep(0.6,0.92,alt),baixo=sstep(0.62,0.3,alt),vira=sstep(0.7,3,aq),forte=sstep(2.4,4.6,aq);
  const sobeK=sstep(0.3,0.8,-sn)*(1-vira),desK=sstep(0.3,0.8,sn)*(1-0.5*topo);
  const agua=vel*(Math.sin(t*13.1)*0.5+Math.sin(t*8.3+1)*0.5),r1=Math.sin(t*3.4),r2=Math.sin(t*2.6+2);   // a água treme embaixo; os braços respiram, cada um no seu tempo
  // fim de curva: guarda o pico do giro; quando ele para de virar, os braços abrem largo por uns 0,4 s
  A.qP=Math.max(aq,(A.qP||0)-dt*6);A.qT=aq>1.5?(A.qT||0)+dt:Math.max(0,(A.qT||0)-dt*2);if(aq<0.9&&A.qP>2&&A.qT>0.16){A.abre=1;A.qP=0}   // (toque curto de correção não conta)
  // alvos. Agachamento: alto na linha (0,14), mais alto ainda subindo, fundo descendo e em toda curva
  // VIDA na linha reta: bombeia de leve com os joelhos (ciclo de uns 1,4 s) e, a cada meio segundo ou um, dá uma correção curta de braço, de ombro ou de peso
  const cs=Math.cos(P.th),reta=P.state==='ride'?(1-vira)*(1-sobeK)*(1-desK):0,bomba=reta*(0.4+0.6*vel)*(0.15*Math.sin(t*4.5)+0.05*Math.sin(t*7.1+2));
  A.cor-=dt;if(A.cor<=0){A.cor=0.4+0.6*Math.random();if(P.state==='ride'&&!tub){const r=Math.random(),m=0.55+0.45*reta;
    if(r<0.4)A.uEV+=(3+3*Math.random())*m;else if(r<0.75)A.uDV+=(2.5+3*Math.random())*m*(Math.random()<0.3?-0.6:1);else{A.twV+=(Math.random()-0.5)*6*m;A.pesoV=(A.pesoV||0)+(Math.random()-0.5)*0.6}}}
  A.dE=0.5+0.5*Math.sin(t*2.7+1);A.dD=0.5+0.5*Math.sin(t*3.3);
  // FLOATER: andando em cima do lip, perto da espuma ou da seção (a física só avisa 0,7 s depois; aqui a pose entra em 0,1 s)
  const noLip=P.state==='ride'&&!tub&&P.y<=ly+12&&cs>0.45&&(P.x-curlX<260||(typeof SEC!=='undefined'&&SEC&&P.x>SEC.x0&&P.x<SEC.x1));
  A.floT=noLip?(A.floT||0)+dt:0;A.flo+=((A.floT>0.1?1:0)-A.flo)*Math.min(1,dt*9);
  // RASGADA: virando forte com a prancha apontada de volta pra espuma (e um resto de 0,3 s quando o ponto sai)
  A.rasT=Math.max(0,(A.rasT||0)-dt/0.3);A.rk+=((P.state==='ride'?Math.max(sstep(0.1,-0.4,cs)*sstep(0.6,1.8,aq),A.rasT*0.8):0)-A.rk)*Math.min(1,dt*14);
  // TUBO: conta o tempo lá dentro. Na saída ele se estica e levanta os braços; depois de tubo longo (ou de aéreo grande, ver o pouso) comemora com um braço pra cima por meio segundo
  if(tub&&P.state==='ride')A.tubT+=dt;else{if(A.tubT>0.45&&P.state==='ride'){A.sai=1;if(A.tubT>1.4)A.comT=-0.55}A.tubT=0}
  A.sai=Math.max(0,A.sai-dt/0.8);A.comT=P.state==='ride'?Math.min(2,A.comT+dt):2;const com=sstep(0,0.1,A.comT)*sstep(0.6,0.45,A.comT)*(1-vira);
  let jd=0,agD=0,ag=0.19+Math.max(0.54*vira,0.42*desK)+0.1*vira*baixo*vel-0.06*sobeK+0.22*A.snap+agua*0.05+0.02*r1+bomba,
      inc=clamp(q*0.07+quer*0.07,-0.4,0.4),tw=clamp(0.35-quer*0.5-q*0.07,-0.5,1)+(A.snapD||0)*A.snap*0.6+0.16*reta*Math.sin(t*2.3+0.7),bk=clamp(tr*0.2,-0.95,0.95)*(0.55+0.45*vel),
      uE=0.16+0.26*r1+1.2*bomba+0.7*sobeK,uD=0.2+0.2*r2-0.8*bomba+0.45*sobeK,tras=0,alc=clamp(0.08+0.1*Math.sin(t*1.9+0.5)+Math.abs(quer)*0.3,0,0.5),pega=0,kup=1;
  if(A.abre>0){uE=Math.max(uE,1.0);uD=Math.max(uD,0.72)}
  if(A.sobeE>0)uE=Math.max(uE,1.8);
  // cavada (curva na parte de baixo): braço de trás baixo e pra trás, perto da água; o da frente aponta pra onde vai e, na cavada forte, sobe.
  // curva no topo e rasgada: braço de trás esticado pra cima e pra fora, o da frente apontando pra água
  {const cav=vira*baixo,tp=vira*(1-baixo);tras=cav;uE=lerp(uE,-0.1,cav);uD=lerp(uD,0.7+0.8*forte,cav);alc=Math.max(alc,0.8*cav*(1-forte));
    uE=lerp(uE,1.15+0.75*forte,tp);uD=lerp(uD,-0.12,tp)}
  if(A.rk>0.02){const k=A.rk;ag=lerp(ag,0.95,k);jd=k;agD=k;uE=lerp(uE,1.6,k);uD=lerp(uD,-0.1,k);tras*=1-k;alc*=1-k;kup=lerp(kup,0.6,k)}   // rasgada: fundo, joelho de trás caindo, mão da frente na água, braço de trás pra cima e pra fora
  if(A.flo>0.02){const k=A.flo;ag=lerp(ag,0.4+agua*0.1+0.05*Math.sin(t*9.3),k);uE=lerp(uE,0.66+0.14*Math.sin(t*8.1),k);uD=lerp(uD,0.5-0.14*Math.sin(t*6.7+1),k);tras*=1-k;alc=lerp(alc,0.15,k)}   // floater: leve em cima da espuma, braços abertos e baixos, quicando
  if(tub){ag=0.27+0.3*vira+agua*0.03+0.04*Math.sin(t*3.9);uE=-0.2+0.06*r1;uD=0.02+0.06*r2;tras=0;alc=0.25;kup=1}   // tubo: quase em pé, braços baixos
  if(A.sai>0&&!tub){const k=sstep(1,0.8,A.sai)*sstep(0,0.3,A.sai);ag=lerp(ag,0.04,k);uE=lerp(uE,1.5,k);uD=lerp(uD,1.2,k);tras*=1-k}   // saída do tubo: estica e levanta os braços
  if(com>0){ag=lerp(ag,0.12,com);uD=lerp(uD,1.95,com);uE=lerp(uE,0.3,com);tras*=1-com}   // comemoração curta: braço da frente pra cima
  // FIM DE ONDA: a onda passou (ou ele ficou sem força): em pé, reto e relaxado, braços soltos, só deslizando. Liga por C3.fimPose (0 a 1), por P.fim, ou sozinho quando ele está quase parado
  A.fim+=((P.state==='ride'&&A.pop>=1&&!tub?Math.max(C3.fimPose||0,P.fim?1:0,sstep(0.42,0.22,vel)*(1-vira)):0)-A.fim)*Math.min(1,dt*3.5);
  if(A.fim>0.02){const k=A.fim;ag=lerp(ag,0.05+0.02*r1,k);uE=lerp(uE,-0.24+0.06*r1,k);uD=lerp(uD,-0.18+0.06*r2,k);tras*=1-k;alc*=1-k;tw=lerp(tw,0.3,k);inc*=1-k}
  if(A.pouso>0){ag=Math.max(ag,0.98);uE=1.05;uD=0.55;alc=0.7;tras=0}   // pouso: fundo nos joelhos, braço de trás aberto e o da frente apontando baixo (não um T)
  let peso=0.05*vel-0.1*topo-0.02*aq+0.04*reta*Math.sin(t*1.7+1),olhar=clamp(0.75-quer*0.8+0.16*reta*Math.sin(t*1.3),-0.3,1.4);
  if(A.rk>0.02)peso-=0.11*A.rk;   // rasgada: deita pra trás, o quadril vai pra rabeta
  if(air){const k=A.airT,dy=Math.max(0,ly+6-P.y),falta=(-P.vy+Math.sqrt(Math.max(0,P.vy*P.vy+2*GRAV*dy)))/GRAV/TS,tot=k+falta,fr=k/Math.max(0.05,tot),gde=sstep(0.42,0.7,tot);
    // aéreo: sai esticando, vira uma bola com a mão de trás na borda e o braço da frente aberto, gira encolhido,
    // abre no último terço (pernas esticam procurando a água, braços pra cima) e dobra os joelhos de novo em cima do pouso
    bk=0;inc=0;tras=0;alc=0;peso=0;olhar=0.9;tw=0.45-clamp((P.rel||0)*MIR,-1,1)*0.7;
    if(falta<0.12){ag=0.62;uE=1.05;uD=0.95;kup=1}
    else if(k<0.07){ag=0.35;uE=0.5;uD=0.7;kup=0.6}
    else if(fr<0.62){ag=lerp(0.8,1.2,gde);pega=gde>0.3?1:0;uE=0.3;uD=1.0;kup=0.4}
    else{ag=0.3;uE=1.85;uD=1.25;kup=0.95}}
  else{const BP=basePrancha(p);ag=ag*BP.ag+BP.ag0}   // no long ele surfa mais em pé
  if(A.pop<1&&P.state==='ride'){const lv=sstep(0.62,1,A.pop);ag=Math.max(ag,lerp(0.95,0.5,lv));uE=Math.max(uE,lerp(0.2,1.0,lv));uD=Math.max(uD,lerp(0.3,0.9,lv))}   // sai da levantada curvado e abrindo os braços
  mola(A,'ag',ag,air?22:19,air?0.75:0.62,dt);mola(A,'inc',inc,14,0.6,dt);mola(A,'tw',tw,16,0.6,dt);mola(A,'bk',bk,17,0.7,dt);mola(A,'alc',alc,12,0.7,dt);
  mola(A,'uE',uE,15,0.52,dt);mola(A,'uD',uD,13,0.5,dt);mola(A,'tras',tras,14,0.7,dt);mola(A,'kup',kup,12,0.8,dt);mola(A,'jd',jd,14,0.8,dt);mola(A,'agD',agD,14,0.75,dt);
  A.pega+=(pega-A.pega)*Math.min(1,dt*(pega>A.pega?12:16));
  mola(A,'peso',peso,9,0.6,dt);mola(A,'olhar',olhar,12,0.8,dt);A.bE=A.uE;A.bD=A.uD;A.br=(A.uE+A.uD)/2;C3.eq=A;C3.olhar=A.olhar;
  // "pra cima" do mundo visto da prancha, medido ANTES de deitar na curva: na parede em pé o corpo joga o peso pra ficar de pé,
  // mas a inclinação da curva vai inteira pro corpo (ele deita junto com a prancha)
  flutuaPrancha(A,dt,air,{vel,vira,forte,baixo,cav:vira*baixo});
  _t2.set(0,1,0).applyQuaternion(_qI.copy(C3.surf.quaternion).invert());
  // a prancha (e o surfista junto) deita na borda durante a curva; sobe um pouco pra borda de dentro enterrar sem afundar a prancha toda
  // (na parede em pé a prancha já está inclinada: a soma das duas inclinações para em uns 66 graus, senão ele fica de cabeça pra baixo no topo)
  if(P.state!=='remada'&&P.state!=='wipe'){const f0=Math.atan2(_t2.z,_t2.y),L=1.15,a=clamp(A.bk*MIR+(A.fb||0),Math.min(0,f0-L),Math.max(0,f0+L));A.bkE=a;
    _t3.set(0,1,0).applyQuaternion(C3.surf.quaternion);C3.surf.rotateX(a);C3.surf.position.addScaledVector(_t3,(0.055+0.085*volPrancha())*Math.abs(Math.sin(a)))}   // prancha de pouco volume enterra mais a borda de dentro; a de muito volume sobe mais
  _t2.set(0,1,0).applyQuaternion(_qI.copy(C3.surf.quaternion).invert());const upx=_t2.x,upz=_t2.z;A.uy=_t2.y;   // "pra cima" do mundo visto da prancha JÁ deitada na curva: é por ele que posaSurfista endireita o corpo
  C3.prancha.position.set(0,0,0);C3.prancha.rotation.set(0,0,0);C3.corpo.position.set(0,0,0);C3.corpo.rotation.set(0,0,0);
  if(remS()){const r=Math.sin(t*7);A.fa=t*6.2;A.ux=A.uz=A.uxV=A.uzV=0;if(p.xb){posaRemada(A.fa,0,null,esperaK());return}
    posaSurfista(0,0,0.35+0.5*r);_M.makeBasis(V3(0,0,-1),V3(1,0,0),V3(0,-1,0));C3.corpo.quaternion.setFromRotationMatrix(_M);C3.corpo.position.set(-0.78*s,0.2,0);return}
  if(P.state==='wipe'){A.wt+=dt;const w=A.wt,tp=A.wTipo||2,sm=A.wSem||0;A.ux=A.uz=A.uxV=A.uzV=0;A.tras=0;A.jd=A.agD=0;A.pop=1;
    const sP=C3.surf.position;
    if(tp===1||tp>=4){   // quedas da rodada 5, contadas em coordenadas do MUNDO a partir do ponto da física: a = pro lado que a onda corre, y = pra cima, z = pra praia (tombaCorpo e soltaPrancha fazem a conversão)
      const hm=FACE*GM*VY,eH=clamp(hm/4.6,0.5,1.35);
      if(tp===1){   // a espuma pega por trás: empurrão, mergulha de cabeça e rola dentro da espuma, sumindo e voltando; a prancha espirra pra frente
        const e=sstep(0,0.22,w),rol=sstep(0.12,0.3,w)*(w-0.12),giro=1.15*e+7.6*rol;
        A.uE=lerp(0.9,1.5+0.7*Math.sin(w*14+sm),e);A.uD=lerp(0.8,1.2+0.8*Math.sin(w*17+sm*2),e);A.pern=e*(0.6+0.4*Math.sin(w*12+sm));
        posaSurfista(0.35+0.35*e+0.2*Math.sin(w*11+sm),0.25*Math.sin(w*9),0,0.6*Math.sin(w*7+sm),0,0);
        tombaCorpo(0.5*e+0.7*w,Math.max(0.34,0.95*(1-e)+0.55*e+0.4*Math.abs(Math.sin(w*5.4+0.6))*e-0.35*sstep(0.85,1.15,w)),0.15+1.1*e+1.3*w,giro,0.35*Math.sin(w*4+sm)*e,0.5*Math.sin(w*6+sm)*e,s);
        soltaPrancha(1.1*e+1.5*w,0.15+(1.5*Math.sin(Math.PI*clamp(w/0.62,0,1))+0.12*Math.sin(w*9))*eH,0.6*e+1.9*Math.min(w,0.9),5.2*Math.min(w,0.62),1.9*Math.min(w,0.8),0);return}
      if(tp===4||tp===6){const cr=tp===6?1:0;   // bateu no teto: o lip pega no peito e arranca ele da prancha pra frente; atravessa o lençol, vai por cima junto com a água e bate de costas lá embaixo. A prancha segue sozinha um instante e vira
        const cai=clamp(w/0.42,0,1),h0=Math.max(0.7,(A.wAlt||0)-sP.y+0.95),af=sstep(0.55,0.95,w);
        A.uE=lerp(1.2,2.2,cai)+0.3*Math.sin(w*15);A.uD=lerp(1.2,1.9,cai)+0.3*Math.sin(w*13+1);A.pern=cai;posaSurfista(0.2+0.25*cai,0,0,0.4*Math.sin(w*6),0,0);
        tombaCorpo(0.3*cai+0.5*w,Math.max(0.12-sP.y+0.12,lerp(h0+0.3*Math.sin(Math.PI*cai),0.25-sP.y,cai*cai))-0.7*af+0.35*Math.sin(Math.PI*clamp((w-0.45)/0.5,0,1)),hm*0.95*Math.pow(cai,0.8)+0.6*w,(cr?0.4:-0.5)*cai+(cr?3.1:4.4)*Math.pow(cai,1.3)+(cr?3:1.6)*Math.max(0,w-0.42),(0.5+1.4*cr)*cai,(0.4-1.5*cr)*cai,s);
        cr?soltaPrancha(-0.9*w,Math.max(0.15-sP.y,0.2+0.9*Math.sin(Math.PI*cai)-(h0-0.4)*sstep(0.3,0.75,w)),hm*0.75*sstep(0.12,0.75,w)+0.8*w,4.4*Math.min(w,0.75),2.2*w,0.3):soltaPrancha(1.6*Math.min(w,0.7),0.1+0.35*Math.sin(Math.PI*cai),0.1+0.5*w,-2.6*sstep(0.1,0.6,w),0.8*w,0);return}
      // base: a cortina cai em cima, as pernas somem, ele afunda no meio da explosão; a prancha, presa no fundo, sobe em pé com o bico pra cima
      const af=sstep(0.02,0.34,w),vol=sstep(0.55,0.95,w);
      A.uE=lerp(0.6,2.3,af);A.uD=lerp(0.6,2.1,af);A.pern=0.6*af;posaSurfista(0.45+0.45*af*(1-vol),0.1,0,0.5*Math.sin(w*8),0,0);
      tombaCorpo(-0.3*af,0.95-1.15*af+0.62*vol,0.15*af+0.5*w,0.9*af+2.2*Math.max(0,w-0.5),0.4*af,0.5*Math.sin(w*5)*af,s);
      soltaPrancha(0.25+0.5*w,0.05+0.95*sstep(0.12,0.5,w)*(1-0.55*sstep(0.75,1.1,w)),0.35*w,0,0.7*w,1.35*sstep(0.08,0.42,w)-0.9*sstep(0.75,1.1,w));return}
    if(tp===3){   // pouso ruim: cai de costas com os braços bem abertos, afunda até sobrar cabeça e braço; a prancha espirra pra frente
      const e=sstep(0,0.42,w),af=sstep(0.42,0.78,w),fim=sstep(1.0,1.5,w),pv=sstep(0,0.8,w);
      A.uE=lerp(1.1,1.9,af);A.uD=lerp(1.0,0.4,af);posaSurfista(0.25+0.3*af,0,0,0.1,0,0);
      C3.corpo.rotation.set(-1.25*e+0.15*af,0.3*e,0.2*e);C3.corpo.position.set(-0.15*e,0.14*Math.sin(Math.PI*e)+0.08*e-0.62*af-0.7*fim,0.25*e);   // (antes ele subia 0,4 e ficava pendurado no ar acima da água)
      C3.prancha.position.set(0.5*e+1.3*pv,0.55*Math.sin(Math.PI*pv)-0.25*fim,0.5*pv);C3.prancha.rotation.set(1.6*pv,0.6*pv,0.9*Math.sin(Math.PI*pv));return}
    // tombo de verdade: cai de lado meio sentado com um braço pra cima, a prancha escorrega solta; depois a espuma joga o corpo pra cima feito boneco de pano e ele some
    {const e=sstep(0.05,0.6,w),jg=sstep(0.75,1.45,w),some=sstep(1.3,1.65,w),pe=sstep(0.15,1.2,w);
      A.uE=jg>0?1+0.95*Math.sin(w*23+sm):lerp(0.6,1.75,e);A.uD=jg>0?0.9+0.95*Math.sin(w*31+sm*2):lerp(0.6,1.35,e);A.pern=e*(1-0.5*jg);   // braços e pernas abertos
      posaSurfista(jg>0?0.35+0.3*Math.sin(w*17+sm):0.3+0.45*e,0.2*e,0,0.5*Math.sin(w*6+sm),0,0);
      C3.corpo.rotation.set(1.25*e+4.2*jg,0.5*e+1.3*jg,-0.5*e*Math.cos(sm)-1.6*jg);
      C3.corpo.position.set(-0.2*e+0.5*jg,0.15*Math.sin(Math.PI*e)-0.2*e+0.95*Math.sin(Math.PI*jg)-1.1*some,0.25*e+0.5*jg);
      C3.prancha.position.set(-1.9*pe,0.3*Math.sin(Math.PI*pe)-0.2*some,0.9*pe);C3.prancha.rotation.set(Math.PI*sstep(0.3,0.8,pe),2.4*pe,0.5*Math.sin(Math.PI*pe));return}}
  A.ux=upx;A.uz=upz;A.uxV=A.uzV=0;   // sem mola aqui: numa curva rápida a prancha gira e um "pra cima" atrasado deitava o corpo de novo
  if(A.pop<1&&p.xb){   // levantando com o atleta 3D: empurra, puxa os pés, agacha em bola, sobe curvado (ver posaRemada)
    const Jp=posaSurfista(clamp(A.ag,0,0.95),A.inc,0,A.tw,clamp(A.alc,0,1),0,true);posaRemada(A.fa||0,A.pop,Jp);return}
  if(A.pop<1){const e=A.pop*A.pop*(3-2*A.pop);   // boneco simples (sem o modelo 3D): do peito na prancha até agachado em pé
    posaSurfista(clamp(1-0.6*e,0,1),0,0.6*(1-e)+0.15,0,0,0);
    _M.makeBasis(V3(0,0,-1),V3(1,0,0),V3(0,-1,0));_qP.setFromRotationMatrix(_M);_qI.identity();C3.corpo.quaternion.copy(_qP).slerp(_qI,e);
    C3.corpo.position.set(-0.78*s*(1-e),0.2*(1-e),0);return}
  posaSurfista(clamp(A.ag+(A.agF||0),0,air?1.2:1.05),A.inc,0,A.tw+(A.glK||0),clamp(A.alc,0,1),A.pega);
}
function camera(dt){
  if(C3.camFix){C3.cam.position.copy(C3.camFix.p);C3.cam.lookAt(C3.camFix.l);return}   // só pra testes
  const S=C3.surf.position,hm=FACE*GM*VY,tk=0;C3.tubeK+=(tk-C3.tubeK)*Math.min(1,dt*2.5);const k=C3.tubeK;
  // câmera de frente pra onda, na altura da crista e de longe, com lente fechada: a onda ocupa uns 40% da altura da tela
  // e o surfista fica pequeno em onda grande e grande em onda pequena. No tubo ela entra junto.
  const hl=clamp((TROUGH-lipY(P.x))*GM*VYf(),hm*0.45,hm*1.1);C3.hc=C3.hc===undefined||isNaN(C3.hc)?hm:C3.hc+(hl-C3.hc)*Math.min(1,dt*1.4);const hc=C3.hc;
  const ar=P.state==='air'?Math.max(0,S.y-hm):0,asp=Math.max(0.6,Math.min(1,C3.cam.aspect/1.6));
  // ----- enquadramento (estado próprio da câmera, zerado a cada onda nova):
  // rem = espera e remada vistas de bem longe (surfista pequeno), e a câmera aproxima no drop;
  // sec = existe uma seção pra fechar à frente: a câmera adianta mais e recua um pouco pra ela aparecer cedo.
  // Os dois andam por uma mola sem balanço (chegam suave, sem tranco e sem tremer).
  const E=C3.camE&&C3.camE.wv===WV?C3.camE:(C3.camE={wv:WV,rem:P.state==='remada'?1:0,remV:0,sec:0,secV:0,tub:0,tubV:0,sob:0,sobV:0,des:0,desV:0,vac:0,vacV:0});
  const mole=(q,alvo,w)=>{const v=q+'V';E[v]+=((alvo-E[q])*w*w-2*w*E[v])*dt;E[q]+=E[v]*dt};
  mole('rem',P.state==='remada'?clamp((0.92-(P.rem||0))/0.38,0,1):0,4.4);
  mole('sec',typeof SEC!=='undefined'&&SEC&&P.state!=='remada'&&P.state!=='wipe'&&SEC.x1>P.x?1:0,6.5);
  mole('tub',P.state==='ride'&&P.inTube?1:0,3.2);mole('vac',P.state==='wipe'?1:0,5);   // vac (rodada 5): na queda a câmera abre um pouco, pra caber o tombo, a prancha solta e a onda indo embora
  const rem=clamp(E.rem,0,1),sec=clamp(E.sec,0,1),tub=clamp(E.tub,0,1);
  // rodada 3 (Maré): câmera uns 22% mais perto em qualquer onda (era 2.25+3.15*hm). O surfista passa a ocupar perto de 32% da altura da tela em 2 pés, 15% em 6 pés e 10% em 20 pés,
  // e a onda inteira (do pé ao lip) continua cabendo. Pra não perder a leitura, ela ABRE quando há o que ler: 20% com seção à frente (era 10%) e 20% dentro do tubo (tub), onde também adianta mais pra boca aparecer.
  const base=(1.75+2.36*hm)/asp*(typeof CTRL!=='undefined'&&CTRL.cam?CTRL.cam:1),longe=base*(0.42*rem+0.2*Math.max(sec,tub)+0.34*clamp(E.vac,0,1))*(1-k);
  _a.set(S.x+MIR*lerp(hm*0.25-0.1,2.8+hm*0.3,k),lerp(hc*1.03+0.3+ar*0.22,S.y+0.35+hm*0.18,k),lerp(base+Math.max(0,S.z)*1.25+ar*0.5,S.z+0.35+hm*0.12,k));   // se ele vai pro mar aberto, a câmera recua junto (rodada 5: um pouco mais do que ele anda, pra ele não crescer na tela)
  {const zv=C3.camPos.z;C3.camPos.lerp(_a,Math.min(1,dt*2.2));if(_a.z>zv)C3.camPos.z=zv+(_a.z-zv)*Math.min(1,dt*4.5)}   // recuar é mais rápido que aproximar
  _b.set(S.x+MIR*lerp(0,-3.5,k),lerp(hc*0.4+ar*0.3,S.y+0.25+hm*0.12,k),lerp(-hm*0.3+Math.max(0,S.z-1)*0.5,S.z,k));C3.camLook.lerp(_b,Math.min(1,dt*5));
  const fv=lerp(30,52,k);if(Math.abs(C3.cam.fov-fv)>0.05){C3.cam.fov=fv;C3.cam.updateProjectionMatrix()}
  // a câmera olha ADIANTE do surfista, no sentido em que a onda corre (MIR cuida da onda de esquerda): ele fica a uns 40% da largura
  // da tela, com mais onda à frente (com seção à frente, uns 33%). O quanto adianta é uma fração da meia largura do que a tela mostra.
  const meia=(C3.camPos.z+longe-S.z)*Math.tan(fv*Math.PI/360)*C3.cam.aspect,adi=MIR*meia*lerp(lerp(0.2,0.34,sec),0.4,tub)*(1-k);
  C3.cam.position.set(C3.camPos.x+adi,C3.camPos.y,C3.camPos.z+longe);C3.cam.lookAt(_c.set(C3.camLook.x+adi,C3.camLook.y,C3.camLook.z));
  // rodada 5: o surfista NUNCA sai do quadro na vertical. Mede onde a cabeça e a prancha cairiam na tela (-1 a 1) sem correção: passando da folga, a câmera sobe (sob) ou olha mais pra baixo (des), em metros.
  // A correção entra por mola, sem tranco; se a mola atrasar e ele for encostar na borda, um limite duro garante o quadro. Na volta a mola solta devagar.
  {const vv=C3.cam.position,dx=_c.x-vv.x,dy=_c.y-vv.y,dz=_c.z-vv.z,dl=Math.hypot(dx,dy,dz),tg=Math.tan(fv*Math.PI/360),noAr=P.state==='air',qC=P.state==='wipe'&&C3.an&&C3.an.est==='wipe'?C3.quedaC:null,zS=qC?qC.z:S.z,cab=qC?qC.y+0.7:S.y+(P.state==='remada'?0.9:noAr?1.45:1.6),pes=qC?Math.max(0,qC.y-0.6):S.y-0.25;
    const fz=-dz/dl,fy=dy/dl,na=y=>{const ry=y-vv.y,rz=vv.z-zS,pr=rz*fz+ry*fy;return[(ry*fz-rz*fy)/(pr*tg),pr*tg]};   // altura na tela e metros por unidade de tela
    // antecipa: soma o quanto ele vai andar em 0,13 s, pra câmera já sair junto com o salto (sem isso ela chegava tarde e dava um tranco no limite)
    {const v=dt>0.004&&E.yS!==undefined&&!qC?clamp((S.y-E.yS)/dt,-14,14):0;E.yS=S.y;E.yV=(E.yV||0)+(v-(E.yV||0))*Math.min(1,dt*14)}
    const c=na(cab+Math.max(0,E.yV)*0.13),p2=na(pes+Math.min(0,E.yV)*0.05),c0=na(cab),p0=na(pes),jt=(v,a)=>{const e=v-a;return e<=-0.2?0:e>=0.2?e:(e+0.2)*(e+0.2)/0.8};   // joelho macio: começa a corrigir um pouco antes da folga
    const s1=jt(c[0],0.78)*c[1],s2=jt(-p2[0],0.66)*p2[1],w1=s1>E.sob?11:6,w2=s2>E.des?11:4.2;mole('sob',s1,w1);mole('des',s2,w2);
    const m1=(c0[0]-0.96)*c0[1],m2=(-p0[0]-0.95)*p0[1];if(E.sob<m1){E.sob=m1;E.sobV=Math.max(E.sobV,0)}if(E.des<m2){E.des=m2;E.desV=Math.max(E.desV,0)}
    const a=Math.max(0,E.sob)*(1-k),b=Math.max(0,E.des)*(1-k);
    if(a+b>0.001){vv.y+=a-0.35*b;vv.y=Math.max(1.1,vv.y);C3.cam.lookAt(_c.set(_c.x,_c.y+a-b*(0.35+0.65*dl/Math.max(1,vv.z-zS)),_c.z))}}
  // faixa de espuma em primeiro plano: fica no mar (correndo devagar pra praia) e some quando a câmera aproxima no drop
  if(C3.faixa){const fa=sstep(0.3,0.9,rem)*(1-k),F=C3.faixa;F.visible=fa>0.01;
    if(F.visible){const zc=C3.cam.position.z;if(!C3.faixaE||C3.faixaE.wv!==WV)C3.faixaE={wv:WV,z:zc*0.47,l:zc*0.26};const Q=C3.faixaE;Q.z+=0.35*dt;
      F.position.set(C3.cam.position.x,0.03,Q.z);F.scale.set(Math.max(60,zc*5),1,Q.l);F.material.uniforms.uA.value=fa;F.material.uniforms.uT.value=t;F.material.uniforms.uX.value=MIR*camX*GM*XS}}
  // aviso pro HUD (hudTick em jogo.js desenha a setinha): seção que vai fechar ainda FORA da tela, à frente do surfista.
  // Guarda a altura da crista na tela (0 = topo, 1 = base). Liga com folga e desliga com folga, pra não piscar na borda.
  {const q=typeof SEC!=='undefined'&&SEC&&SEC.kind==='close'&&P.state!=='remada'&&P.state!=='wipe'&&SEC.x0>P.x?SEC:null;let f=null;
    if(q){C3.cam.updateMatrixWorld();faceMundo(q.x0,TROUGH-lipY(q.x0),0,_c).project(C3.cam);if(_c.x*MIR>(C3.secFora?0.9:0.97))f={y:(1-_c.y)/2,k:q.k}}
    C3.secFora=f}
  // a "câmera do sol" acompanha o surfista (sombra nítida só perto dele)
  C3.sol.target.position.copy(S);C3.sol.position.copy(S).add(_c.set(-20,50,45));
}
// ----- leque de spray das batidas, rasgadas e pousos: 3 folhas em leque (fios e véu de água branca) que abrem da rabeta pra trás e pra cima e somem em menos de meio segundo
function montaLeque(){const NA=25,NR=9;C3.leq=[];
  for(let q=0;q<3;q++){const g=new THREE.BufferGeometry(),uu=new Float32Array(NA*NR*2),ix=[];
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(NA*NR*3),3));
    for(let j=0;j<NR;j++)for(let i=0;i<NA;i++){uu[(j*NA+i)*2]=i/(NA-1)*2-1;uu[(j*NA+i)*2+1]=j/(NR-1);if(i<NA-1&&j<NR-1){const a=j*NA+i;ix.push(a,a+1,a+NA,a+1,a+NA+1,a+NA)}}
    g.setAttribute('uv',new THREE.BufferAttribute(uu,2));g.setIndex(ix);
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uK:{value:1},uS:{value:q*3.7}},
      vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform float uK,uS;varying vec2 vU;
        ${AGUA_GLSL_RUIDO}
        void main(){float a=vU.x,r=vU.y;
          float bd=0.72+0.28*rv(vec2(a*4.+uS,1.3)),rq=r/bd;                                            // borda de fora recortada: cada fio chega numa distância
          float fio=0.6*rv(vec2(a*10.+uS*7.+r*1.5,r*3.6-uK*1.5))+0.4*rv(vec2(a*25.+uS*3.-r*2.,r*6.5-uK*2.5));   // fios: finos no ângulo, compridos no raio
          float lado=1.-smoothstep(0.6,1.,abs(a)),fora=1.-smoothstep(0.8,1.,rq);
          float veu=0.85*(1.-smoothstep(0.4,1.,rq)),fios=smoothstep(0.42,0.62,fio);
          float pg=smoothstep(0.5,0.7,rv(vec2(a*46.+uS,r*34.-uK*9.)));                                         // pingos: a ponta de cada fio se desfaz em gotas
          float al=(veu+0.75*fios)*fora*lado*smoothstep(0.,0.06,r)*mix(1.,pg,smoothstep(0.55,0.95,rq));
          al*=smoothstep(uK*1.15-0.25,uK*1.15+0.05,0.55*fio+0.45*(1.-rq*0.8));                       // some se desfazendo: abrem buracos entre os fios, de fora pra dentro
          al*=1.-smoothstep(0.75,1.,uK);
          if(al<0.02)discard;gl_FragColor=vec4(0.95,0.975,1.,min(0.95,al));}`}));
    m.frustumCulled=false;m.renderOrder=1;C3.S.add(m);C3.leq.push({m,l:0,L:1,NA,NR})}}
// reflexo do surfista na água lisa à frente da onda (rodada 3). Não é um espelho de verdade (isso custaria desenhar o atleta duas vezes, pesado no celular):
// é um vulto escuro e ondulado, deitado na água (só quando ele está no pé da onda ou no liso: lá de cima o reflexo cairia longe dele e pareceria uma coisa boiando), no lugar exato onde o espelho apareceria pra câmera (cada altura do corpo cai num ponto entre ele e a câmera), com a prancha clara junto dos pés.
function reflexoSurfista(){if(!C3.surf||!C3.cam)return;
  if(!C3.refl){const NR=9,g=new THREE.BufferGeometry(),uu=new Float32Array(NR*4),ix=[];g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(NR*6),3));
    for(let k=0;k<NR;k++){uu[k*4]=0;uu[k*4+1]=k/(NR-1);uu[k*4+2]=1;uu[k*4+3]=k/(NR-1);if(k<NR-1){const a=k*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}}
    g.setAttribute('uv',new THREE.BufferAttribute(uu,2));g.setIndex(ix);
    C3.refl=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{uT:{value:0},uA:{value:0}},
      vertexShader:'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`uniform float uT,uA;varying vec2 vU;varying vec3 vW;
        void main(){float x=vU.x*2.-1.,v=vU.y;                                        // v: 0 = pés (lado da onda), 1 = cabeça (lado da câmera)
          float wob=0.16*sin(vW.z*8.+uT*3.1)*(0.3+v)+0.07*sin(vW.z*21.-uT*4.3);       // a marola entorta o vulto
          float larg=mix(0.62,0.34,smoothstep(0.,0.3,v))*(0.82+0.18*sin(v*8.+1.));    // largo embaixo (prancha e pernas abertas), fino em cima
          float a=(1.-smoothstep(larg*0.5,larg,abs(x+wob)))*smoothstep(0.,0.05,v)*(1.-smoothstep(0.8,1.,v))*(0.8+0.2*sin(vW.z*29.+uT*5.));
          a*=uA;if(a<0.02)discard;
          gl_FragColor=vec4(mix(vec3(0.5,0.58,0.65),vec3(0.07,0.12,0.19),smoothstep(0.02,0.14,v)),a*mix(0.7,1.,smoothstep(0.02,0.14,v)));}`}));
    C3.refl.frustumCulled=false;C3.refl.renderOrder=-2;C3.S.add(C3.refl);C3.refl.NR=NR}
  const M=C3.refl,S=C3.surf.position,C=C3.cam.position,ok=P.state==='ride'||P.state==='air'||P.state==='remada',H=P.state==='remada'?0.45:1.35,hmR=FACE*GM*VY;
  const zr=y=>S.z+(C.z-S.z)*y/(y+C.y),y0=Math.max(0.02,S.y),a0=ok?sstep(0.02*hmR,0.02*hmR+0.5,zr(y0))*(1-sstep(0.2*hmR,0.5*hmR,S.y))*(P.state==='remada'?0.6:1):0;   // só existe onde o reflexo cai na água lisa (na parede da onda não há espelho)
  M.visible=a0>0.02;if(!M.visible)return;
  const pa=M.geometry.attributes.position.array,NR=M.NR;
  for(let k=0;k<NR;k++){const y=y0+H*k/(NR-1),f=y/(y+C.y),X=S.x+(C.x-S.x)*f,Z=S.z+(C.z-S.z)*f;pa[k*6]=X-0.5;pa[k*6+1]=0.012;pa[k*6+2]=Z;pa[k*6+3]=X+0.5;pa[k*6+4]=0.012;pa[k*6+5]=Z}
  M.geometry.attributes.position.needsUpdate=true;M.material.uniforms.uA.value=0.46*a0;M.material.uniforms.uT.value=t}
function particulas(dt){
  // borrifos da física
  const pa=C3.pts.obj.geometry.attributes.position.array;let n=0;
  const hW=FACE*GM*VY,eL=Math.pow(clamp(hW/4.6,0.3,2.2),0.75);C3.pts.obj.material.size=clamp(0.07+0.014*hW,0.08,0.2);
  // pouso do aéreo (rodada 5; antes era um anel de nuvens em volta dele, que lia como rosca de fumaça): respingo BAIXO e rápido, jogado pra trás e pros lados da prancha.
  // pou = força do pouso, de 0 (pulinho: quase nada) a 1 (salto grande); sai do tempo de voo.
  const pousou=C3.estA==='air'&&P.state==='ride',pou=pousou?sstep(0.3,1.25,P.arT||0):0;
  if(pousou&&C3.plu){const eA=Math.pow(clamp(hW/4.6,0.42,1.6),0.6),S=C3.surf.position,cs=Math.cos(P.th),sn=Math.sin(P.th),sx=P.x,NP=Math.round(5+75*pou);
    for(let i=0;i<NP&&C3.plu.length<2380;i++){const ld=i%2?1:-1,ab=0.25+0.75*Math.random(),v=eA*(1.4+3.6*pou)*(0.35+0.65*Math.random()),rb=(Math.random()-0.35)*0.7;   // ld: um respingo pra cada borda da prancha, aberto em V pra trás
      C3.plu.push({sx,x:-MIR*cs*rb,y:S.y+0.04+sn*rb*0.6,z:S.z+0.06+ld*0.12,vx:-MIR*cs*v*(1.05-0.55*ab)-MIR*sn*ld*v*ab*0.5,vy:v*(0.28+0.4*Math.random())+0.35+cs*ld*v*ab*0.22,vz:0.3*v*ab*(ld>0?1:0.25),l:0.16+0.24*Math.random()*(0.6+0.6*pou)})}
    if(pou>0.15&&C3.bol)for(let i=0;i<3+7*pou;i++){const ld=i%2?1:-1,rb=0.15+0.65*Math.random();   // e um pouco de água branca colada na borda, que some em um quarto de segundo
      C3.bol.push({sx,x:-MIR*cs*rb,y:S.y+0.02+sn*rb*0.6,z:S.z+0.1+0.14*ld,vx:-MIR*cs*(0.8+1.4*Math.random())*eA,vy:0.25+0.5*Math.random()*pou,vz:0.25*ld+0.2,t0:(0.16+0.2*Math.random()*pou)*eA,l:0.2+0.16*Math.random(),L:0,s:Math.random(),g:2.4,a:0.55+0.25*pou,f:0.2});C3.bol[C3.bol.length-1].L=C3.bol[C3.bol.length-1].l}}
  // queda (rodada 5): a explosão de espuma nasce em volta DELE, forte e localizada (uns 2 a 3 m), em vez de cobrir a tela
  if(P.state==='wipe'&&C3.bol&&C3.surf){const w=C3.an?C3.an.wt:0,tp=C3.an&&C3.an.wTipo||2,novo=C3.estA!=='wipe',S=C3.quedaC||C3.surf.position,eA=Math.pow(clamp(hW/4.6,0.42,1.5),0.6),zF=tp===5?hW*0.56:-0.25;   // zF: na base do tubo a explosão nasce onde a cortina bate, na frente do lençol
    const bola=(r,sobe,tam,vida,al)=>{const a=Math.random()*6.2832,q=r*Math.sqrt(Math.random());if(C3.bol.length>=1050)return;
      C3.bol.push({sx:camX+MIR*S.x/(GM*XS),x:Math.cos(a)*q,y:Math.max(0.08,S.y-0.45+0.3*Math.random()),z:S.z+Math.sin(a)*q*0.7+zF,vx:Math.cos(a)*(0.6+1.1*Math.random())*eA,vy:sobe*(0.4+0.6*Math.random())*eA,vz:Math.sin(a)*0.7*eA,t0:tam*(0.7+0.6*Math.random())*eA,l:vida*(0.7+0.6*Math.random()),L:0,s:Math.random(),g:4.2,a:al,f:0.35});C3.bol[C3.bol.length-1].L=C3.bol[C3.bol.length-1].l};
    const pinga=(n,v)=>{for(let i=0;i<n&&C3.plu.length<2380;i++){const a=(Math.random()-0.5)*2.4,q=v*(0.35+0.65*Math.random())*eA;C3.plu.push({sx:camX+MIR*S.x/(GM*XS),x:(Math.random()-0.5)*0.8,y:Math.max(0.05,S.y-0.4),z:S.z+0.35+zF,vx:Math.sin(a)*q,vy:Math.cos(a)*q,vz:(Math.random()-0.2)*q*0.5,l:0.35+0.4*Math.random()})}};
    if(novo)C3.qBum=tp===3?0.3:tp===5?0.1:tp===4||tp===6?0.38:0.05;   // a hora em que o corpo bate na água, em cada queda
    if(w>=C3.qBum){C3.qBum=9;const f=tp===5?1.6:tp===4||tp===6?1.45:1;for(let i=0;i<20*f;i++)bola(0.75*f,(1.2+3.4*i/(20*f))*f,0.62,0.6,0.92);pinga(48*f,4.8*f);
      // e uma folha de água que abre pra cima no ponto da batida (a mesma do leque das manobras)
      if(C3.leq){const q=C3.leq.reduce((a,b)=>a.l<b.l?a:b);q.l=q.L=0.6;q.sx=camX+MIR*S.x/(GM*XS);q.y=0.05+Math.max(0,S.y-0.6);q.z=S.z+(tp===5?zF:-0.1);q.a=0;q.R=2.1*eA*f;q.m.material.uniforms.uS.value=Math.random()*50}}
    else if(C3.qBum===9&&w<0.95&&Math.random()<dt*22)bola(0.8,0.9,0.34,0.5,0.7)}
  C3.estA=P.state;
  // rodada 3: água em volta da prancha. (a) borrifo fino da borda que enterra na curva: névoa de pingos miúdos jogada pra fora da curva e pra trás, mais forte quanto mais fechada e rápida a curva
  if(P.state==='ride'&&C3.plu&&C3.plu.length<2300&&C3.surf){const w=Math.abs(P.tr||0),vk=typeof kmh==='function'?kmh():30,f=clamp((w-0.9)/1.6,0,1)*clamp((vk-14)/16,0,1);
    if(f>0.02){const S=C3.surf.position,nb=Math.min(7,Math.floor(f*6*Math.min(2,dt*60)+Math.random())),sx=camX+MIR*S.x/(GM*XS),sg=P.tr>0?1:-1,cs=Math.cos(P.th),sn=Math.sin(P.th);
      for(let i=0;i<nb;i++){const v1=eL*(0.7+1.3*Math.random())*(0.6+0.6*f),v2=eL*(0.4+0.9*Math.random()),rb=0.15+0.55*Math.random();   // v1: pra fora da curva, v2: pra trás. Pingos lentos e de vida curta: a névoa fica colada na borda, não vira uma nuvem solta atrás dele
        C3.plu.push({sx,x:-MIR*cs*rb-MIR*sn*sg*0.18,y:S.y+0.05+sn*rb*0.5,z:S.z+0.05-sn*rb*0.3,vx:MIR*sn*sg*v1-MIR*cs*v2,vy:Math.abs(cs)*0.5*v1+0.6+0.9*Math.random()*eL,vz:-cs*sg*0.3*v1+0.25*v2,l:0.13+0.17*Math.random()})}}}
  // (b) parado ou lento: espuma leve em volta da prancha (a prancha pesa na água e mexe a superfície). Some assim que ele pega velocidade
  if((P.state==='ride'||P.state==='remada')&&C3.bol&&C3.bol.length<850&&C3.surf){const vk=typeof kmh==='function'?kmh():30,f=P.state==='remada'?0.22:clamp((17-vk)/7,0,1);
    if(f>0&&Math.random()<f*16*Math.min(0.05,dt)){const S=C3.surf.position,a=Math.random()*6.2832,r=0.4+0.45*Math.random(),e2=Math.pow(clamp(hW/4.6,0.5,1.2),0.5);
      C3.bol.push({sx:camX+MIR*(S.x+Math.cos(a)*r*1.25)/(GM*XS),x:0,y:Math.max(0.04,S.y+0.03),z:S.z+Math.sin(a)*r*0.55+0.06,vx:Math.cos(a)*0.12,vy:0,vz:0.12,t0:(0.11+0.1*Math.random())*e2,l:0.5+0.4*Math.random(),L:0,s:Math.random(),g:0,a:0.26,f:0.4});C3.bol[C3.bol.length-1].L=C3.bol[C3.bol.length-1].l}}
  // rodada 5: aéreo armado (P.fk): um risco curto de spray sai da rabeta enquanto ele sobe pro lip
  if(P.state==='ride'&&P.fk&&C3.plu&&C3.plu.length<2300&&C3.surf){const S=C3.surf.position,cs=Math.cos(P.th),sn=Math.sin(P.th),f=0.6+0.4*(P.fk.f||0),nb=Math.min(18,Math.round(11*f*Math.min(2,dt*60)));
    for(let i=0;i<nb;i++){const v=eL*(2.2+2.6*Math.random())*f,ab=(Math.random()-0.5)*0.5;C3.plu.push({sx:P.x,x:-MIR*cs*0.62,y:S.y+sn*0.5+0.06,z:S.z+0.1,vx:-MIR*(cs+sn*ab)*v,vy:(sn+Math.abs(cs)*ab+0.12)*v,vz:0.35+0.3*Math.random(),l:0.13+0.17*Math.random()})}}
  // dentro do tubo, perto de cair (P.tuboFaixa.risco): o lençol embranquece e se rasga em volta da cabeça (teto) ou dos pés (base). Quem desenha é o shader da cortina (uRea)
  if(C3.cortMat){const q=P.state==='ride'?P.tuboFaixa:null,S=C3.surf.position,al=q&&q.fora?0.25+0.75*q.risco:0;C3.reaK=(C3.reaK||0)+(al-(C3.reaK||0))*Math.min(1,dt*(al>(C3.reaK||0)?12:6));
    if(q&&q.fora)C3.reaL=q.fora;C3.cortMat.uniforms.uRea.value.set(S.x+MIR*camX*GM*XS,S.y+((C3.reaL||1)<0?1.25:0.1),C3.reaK,(0.75+0.5*C3.reaK)*clamp(hW/4.6,0.7,1.3))}
  reflexoSurfista();
  let novos=0;for(const p of parts)if(!p._v)novos++;const raj=novos>=20;   // rajada = batida, rasgada ou pouso (muitos pingos de uma vez); senão é o spray contínuo da curva
  let lqA=0;if(raj){let mx=0,my=0;for(const p of parts)if(!p._v){mx+=p.vx;my+=p.vy}lqA=-MIR*(Math.cos(P.th)>=0?1:-1)*(0.5+0.25*clamp(Math.abs(Math.atan2(mx*XS,Math.max(1,-my)*VY)),0,1))}   // eixo do leque: pra cima e pra trás do surfista (de onde ele veio)
  // Quarta volta: o corpo do leque é uma FOLHA em leque (montaLeque), cheia de água branca em fios e véu, com 2 a 3 pranchas de largura. Nasce no meio dos pingos da rajada (a rabeta).
  C3.leqT=(C3.leqT||0)+dt;
  if(raj&&pousou){for(const p of parts)if(!p._v&&Math.random()>pou*0.8){p._v=1;p.l=0}}   // pouso fraco: quase nenhum pingo da física
  if(raj&&C3.leq&&C3.leqT>0.14&&(!pousou||pou>0.35)&&P.state!=='wipe'){let sx=0,sy=0,sz=0,c=0;for(const p of parts)if(!p._v){sx+=p.x;sy+=p.y;sz+=p.z||0;c++}
    const F=C3.leq.reduce((a,b)=>a.l<b.l?a:b);faceMundo(sx/c,TROUGH-sy/c,sz/c,_b);C3.leqT=0;
    F.l=F.L=0.55;F.sx=sx/c;F.y=_b.y;F.z=_b.z+0.06;F.a=lqA;F.R=clamp(3.7*Math.pow(clamp(hW/4.6,0.35,1.4),0.8)*(typeof kmh==='function'?clamp(kmh()/40,0.75,1.2):1),1.2,4.8)*(pousou?0.2+0.3*pou:1);F.m.material.uniforms.uS.value=Math.random()*50}
  if(C3.leq)for(const F of C3.leq){F.l-=dt;const on=F.l>0&&F.sx!==undefined;F.m.visible=on;if(!on)continue;
    const tt=F.L-F.l,g=1-Math.exp(-tt/0.11),ca=Math.cos(F.a),sa=Math.sin(F.a),la=F.m.geometry.attributes.position.array,X0=MIR*(F.sx-camX)*GM*XS;
    for(let j=0;j<F.NR;j++){const rj=j/(F.NR-1),rad=F.R*g*rj;
      for(let i=0;i<F.NA;i++){const a=i/(F.NA-1)*2-1,an=F.a+a*0.95*(0.65+0.35*g),o=(j*F.NA+i)*3,bx=a*0.5*(1-0.5*rj);
        la[o]=X0+Math.sin(an)*rad+ca*bx;la[o+1]=Math.max(0.02,F.y+Math.cos(an)*rad-sa*bx-3.5*tt*tt*rj);la[o+2]=F.z+rad*0.1+0.15*rad*a*a}}   // abre num plano em pé ao longo da onda, um pouco à frente da parede (pra trás ele entraria na água) e curvo nas pontas; a borda de fora pesa e cai
    F.m.geometry.attributes.position.needsUpdate=true;F.m.material.uniforms.uK.value=tt/F.L}
  for(const p of parts){if(n>=C3.pts.n)break;if(p.l<=0)continue;faceMundo(p.x,TROUGH-p.y,p.z||0,_a);pa.set([_a.x,_a.y,_a.z],n*3);n++;
    // leque de spray das batidas, rasgadas e pousos: parte dos pingos da rajada vira também uma nuvem branca que voa junto, cresce e some logo
    // Em vez de uma nuvem redonda, um LEQUE (4 nuvens pequenas por pingo, das lentas e maiores perto da prancha às rápidas e miúdas na borda): saem do ponto do borrifo (a rabeta), abertas num plano em pé ao longo da onda
    // (uns 40 graus pra cada lado de um eixo inclinado pro lado do jato), sobem e vão pra trás da crista. As mais rápidas desenham a borda do leque.
    // Terceira volta: o leque agora é de FIOS. Cada pingo da rajada solta 5 pinguinhos brancos na mesma direção, cada um mais rápido que o outro (desenham um risco que abre e some em menos de meio segundo),
    // e só uma nuvem branca pequena na base (o véu), que some rápido. Antes eram 4 nuvens grandes por pingo, que liam como bolas de fumaça cinza.
    if(!p._v){p._v=1;if(raj&&!pousou&&Math.random()<0.85){const fa=lqA+(Math.random()-0.5)*1.3,sf=Math.sin(fa),cf=Math.cos(fa),v0=eL*(2.2+2.2*Math.random());
      if(C3.plu)for(let j=2;j<5&&C3.plu.length<2390;j+=2){const vv=v0*(0.45+0.3*j);C3.plu.push({sx:p.x,x:0,y:_a.y,z:_a.z+0.05,vx:sf*vv,vy:cf*vv,vz:-vv*0.22,l:0.2+0.07*j+0.1*Math.random()})}}}}   // só os pingos rápidos, que soltam da borda do leque (o corpo do leque é a folha de montaLeque)
  C3.pts.obj.geometry.setDrawRange(0,n);C3.pts.obj.geometry.attributes.position.needsUpdate=true;
  // névoa do 3D
  const na=C3.nevP.obj.geometry.attributes.position.array;let m=0;
  for(const q of C3.nev){q.l-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vy-=0.8*dt;if(m<C3.nevP.n&&q.l>0){na.set([MIR*(q.sx-camX)*GM*XS+q.x,q.y,q.z],m*3);m++}}
  C3.nev=C3.nev.filter(q=>q.l>0);
  const pl=C3.pluP.obj.geometry.attributes.position.array,ll=C3.pluL.geometry.attributes.position.array;let u=0;
  for(const q of C3.plu){q.l-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vy-=2.2*dt;if(u<C3.pluP.n&&q.l>0){const X=MIR*(q.sx-camX)*GM*XS+q.x;pl.set([X,q.y,q.z],u*3);ll.set([X,q.y,q.z,X-q.vx*0.07,q.y-q.vy*0.07-0.05,q.z-q.vz*0.07],u*6);u++}}
  C3.plu=C3.plu.filter(q=>q.l>0);C3.pluP.obj.geometry.setDrawRange(0,u);C3.pluL.geometry.setDrawRange(0,u*2);C3.pluL.geometry.attributes.position.needsUpdate=true;C3.pluP.obj.geometry.attributes.position.needsUpdate=true;
  if(C3.bol){const g=C3.bolP.obj.geometry,bp=g.attributes.position.array,bt=g.attributes.aTam.array,ba=g.attributes.aA.array,bs=g.attributes.aS.array;let b=0;
    for(const q of C3.bol){q.l-=dt;q.x+=q.vx*dt;q.y=Math.max(0.05,q.y+q.vy*dt);q.z+=q.vz*dt;q.vy-=q.g*dt;q.vz*=1-0.6*dt;
      if(b<C3.bolP.n&&q.l>0){const k=1-q.l/q.L;bp[b*3]=MIR*(q.sx-camX)*GM*XS+q.x;bp[b*3+1]=q.y;bp[b*3+2]=q.z;bt[b]=q.t0*(1+k*0.9);
        ba[b]=Math.min(1,k/0.12)*Math.min(1,q.l/(q.f||0.6))*0.95*(q.a===undefined?1:q.a);bs[b]=q.s;b++}}
    C3.bol=C3.bol.filter(q=>q.l>0);g.setDrawRange(0,b);for(const a of['position','aTam','aA','aS'])g.attributes[a].needsUpdate=true;
    const u=C3.bolP.obj.material.uniforms;u.uT.value=t;
    // a janela abre na queda (e de leve quando a espuma já está passando por ele): acompanha o corpo, não o ponto da física
    {const qd=P.state==='wipe'?(C3.an&&C3.an.wTipo===5?(C3.an.wt<0.5?0.1:0.7):C3.an&&C3.an.wTipo===4?0.55:1):P.state==='ride'&&P.x<curlX+40?0.6:0;C3.janK=(C3.janK||0)+(qd-(C3.janK||0))*Math.min(1,dt*9);
      C3.cam.updateMatrixWorld();_c.copy(C3.surf.position);if(P.state==='wipe'&&C3.quedaC)_c.copy(C3.quedaC);else _c.y+=0.7;_c.applyMatrix4(C3.cam.matrixWorldInverse);u.uJan.value.set(_c.x,_c.y,_c.z,C3.janK);u.uJanR.value=1.15}u.uEsc.value=C3.R.getDrawingBufferSize(_posV).y/(2*Math.tan(C3.cam.fov*Math.PI/360))}
  C3.nevP.obj.geometry.setDrawRange(0,m);C3.nevP.obj.geometry.attributes.position.needsUpdate=true;
  // chuva (tempestade)
  C3.chuva.obj.visible=false;
  if(false){const ra=C3.chuva.obj.geometry.attributes.position.array,v=C3.chuvaV,cp=C3.cam.position;
    for(let i=0;i<1800;i++){v[i*3+1]-=22*dt;v[i*3]+=-3*dt;if(v[i*3+1]<-1)v[i*3+1]+=31;if(v[i*3]<-30)v[i*3]+=60;
      const x=cp.x+v[i*3],y=v[i*3+1],z=cp.z-15+v[i*3+2];ra.set([x,y,z,x+0.08,y+0.55,z],i*6)}
    C3.chuva.obj.geometry.setDrawRange(0,3600);C3.chuva.obj.geometry.attributes.position.needsUpdate=true;
    // raio de vez em quando
    if(C3.raio<=0&&Math.random()<dt*0.12)C3.raio=0.35;
    if(C3.raio>0){C3.raio-=dt;const f=C3.raio>0.25||(C3.raio>0.1&&C3.raio<0.16)?1:0;C3.hemi.intensity=0.55+f*1.6}else C3.hemi.intensity=0.55}
  // rastro
  const ra=C3.rastro.geometry.attributes.position.array;let r=0;
  for(const q of P.trail||[]){faceMundo(q.x,TROUGH-q.y,2,_a);ra.set([_a.x,_a.y,_a.z],r*3);r++}
  C3.rastro.geometry.setDrawRange(0,r);C3.rastro.geometry.attributes.position.needsUpdate=true;C3.rastro.visible=false;
}
// esteira da prancha (rodada 3): os pontos ficam presos NA ÁGUA. A onda passa por baixo deles, então cada ponto SOBE a face (y diminui),
// mais rápido quanto mais alto está: a fita estica e é levada pra cima com a parede. Some em uns 2,4 s, ou antes se chegar no lip ou ficar atrás da quebra.
// Logo atrás da prancha a fita tem um sulco (um V escuro com as bordas brancas) que fecha em meio segundo: quem desenha é o shader de C3.wkM (uVida = duração em segundos).
function rastroEspuma(dt){const W=C3.wk,ok=P.state==='ride'&&(!C3.an||C3.an.pop>=0.6),VIDA=6.5;
  if(ok){const cs=Math.cos(P.th),sn=Math.sin(P.th),bx=P.x-cs*16,by=P.y-sn*16,u=W[W.length-1];
    if(!u||C3.wkCorte||Math.hypot(bx-u.x,(by-u.y)*0.45)>9)W.push({n:C3.wkN=(C3.wkN||0)+1,x:bx,y:by,l:1,c:C3.wkCorte||!u?1:0,w:0.14+Math.min(0.2,Math.abs(P.tr||0)*0.045)+0.07*clamp(P.s/(500*KV),0,1)});C3.wkCorte=0}else C3.wkCorte=1;
  for(const q of W){const H=Math.max(1,TROUGH-lipY(q.x)),v=(TROUGH-q.y)/H;q.H=H;   // v: 0 no pé da onda, 1 no lip (negativo na água lisa da frente, que também vem vindo pra onda)
    const id=(1-q.l)*VIDA;q.y-=H*(0.1+0.22*clamp(v,0,1))*(1-0.93*sstep(0.9,2.4,id))*dt;   // o rastro sobe com a água; depois que a espuma some, o caminho assenta na parede e fica legível
    q.l-=dt/VIDA*(1+(id<2.4?0:5)*sstep(0.9,1,v)+(q.x<curlX-30?8:0))}
  while(W.length&&(W[0].l<=0||W.length>340||W[0].x<camX-900))W.shift();   // (atrás de camX-900 a onda nem é desenhada)
  // leve: passada a fase de espuma, o caminho fica com um ponto em cada três (menos os marcados e os cortes)
  for(let i=W.length-2;i>0;i--){const q=W[i];if(q.fino||(1-q.l)*VIDA<2.4)continue;q.fino=1;if(!q.c&&!q.m&&!W[i+1].c&&q.n%3)W.splice(i,1)}
  const g=C3.wkM.geometry,pa=g.attributes.position.array,ua=g.attributes.uv.array;C3.wkM.material.uniforms.uVida.value=VIDA;
  for(let i=0;i<W.length;i++){const q=W[i],a=W[Math.max(0,i-1)],b=W[Math.min(W.length-1,i+1)];
    const dx=(b.x-a.x)*GM*XS,dh=-(b.y-a.y)*GM*VY,L=Math.hypot(dx,dh)||1,ag=Math.max(0,1-q.l),teto=q.H*0.97;
    const hw=(q.c||(W[i+1]&&W[i+1].c))?0:q.w*(0.75+1.0*Math.min(1,ag*2.7))*Math.min(1,(W.length-1-i)/3+0.3),ox=-dh/L*hw/(GM*XS),oh=dx/L*hw/(GM*VY);
    faceMundo(q.x+ox,Math.min(teto,TROUGH-q.y+oh),4,_a);pa[i*6]=_a.x;pa[i*6+1]=_a.y;pa[i*6+2]=_a.z;faceMundo(q.x-ox,Math.min(teto,TROUGH-q.y-oh),4,_a);pa[i*6+3]=_a.x;pa[i*6+4]=_a.y;pa[i*6+5]=_a.z;
    ua[i*4]=-1;ua[i*4+1]=ag;ua[i*4+2]=1;ua[i*4+3]=ag}
  g.setDrawRange(0,Math.max(0,(W.length-1)*6));g.attributes.position.needsUpdate=true;g.attributes.uv.needsUpdate=true;
  // marcador de cada manobra pontuada: um pingo claro com um aro fino, preso no ponto do caminho onde ela aconteceu (quem marca é marcaManobra, chamada por add)
  if(!C3.mk){const N=16,h=new THREE.BufferGeometry();h.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));h.setAttribute('aA',new THREE.BufferAttribute(new Float32Array(N),1));
    C3.mk=new THREE.Points(h,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTam:{value:12}},
      vertexShader:'attribute float aA;uniform float uTam;varying float vA;void main(){vA=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=uTam;}',
      fragmentShader:'varying float vA;void main(){float r=length(gl_PointCoord*2.-1.);float a=(1.-smoothstep(0.3,0.44,r))+0.6*smoothstep(0.62,0.74,r)*(1.-smoothstep(0.86,1.,r));if(a*vA<0.02)discard;gl_FragColor=vec4(1.,0.97,0.86,a*vA);}'}));
    C3.mk.frustumCulled=false;C3.mk.renderOrder=-1;C3.S.add(C3.mk)}
  {const mp=C3.mk.geometry.attributes.position.array,ma=C3.mk.geometry.attributes.aA.array;let m=0;
    for(const q of W)if(q.m&&m<16){const id=(1-q.l)*VIDA;faceMundo(q.x,Math.min(q.H*0.97,TROUGH-q.y),7,_a);mp[m*3]=_a.x;mp[m*3+1]=_a.y;mp[m*3+2]=_a.z;ma[m]=0.8*sstep(0.25,0.7,id)*(1-sstep(0.62,0.95,1-q.l));m++}
    C3.mk.geometry.setDrawRange(0,m);C3.mk.visible=m>0&&C3.wkM.visible;C3.mk.geometry.attributes.position.needsUpdate=C3.mk.geometry.attributes.aA.needsUpdate=true;C3.mk.material.uniforms.uTam.value=C3.R.getDrawingBufferSize(_posV).y*0.021}}
function marcaManobra(){const W=C3.wk;if(!W||!W.length)return;const u=W[W.length-1];if(W.slice(-14).some(q=>q.m))return;u.m=1}
function mexeMar(){const ox=MIR*camX*GM*XS;for(const m of[C3.marMat,C3.faceMat,C3.cortMat,C3.wkM.material,C3.sprM.material]){m.uniforms.uT.value=t;m.uniforms.uOff.value.set(ox,t*3.2)}
  C3.ceuMat.uniforms.uT.value=t;
  const ex=clamp(4.6/Math.max(0.5,FACE*GM*VY),0.45,2.6);C3.faceMat.uniforms.uEscX.value=C3.cortMat.uniforms.uEscX.value=C3.sprM.material.uniforms.uEscX.value=ex;   // as texturas acompanham o tamanho da onda (em onda pequena a câmera chega perto)
  const a=C3.mar.geometry.attributes.position.array,b=C3.marBase;
  for(let i=0;i<a.length;i+=3){a[i+1]=0.08*Math.sin((b[i]+ox)*0.15+t*1.3)+0.06*Math.sin(b[i+2]*0.21-t*1.7)}
  C3.mar.geometry.attributes.position.needsUpdate=true;C3.mar.geometry.computeVertexNormals()}
// posição do surfista na tela (pra direção do toque)
function surfistaNaTela(){return C3.tela||{x:innerWidth/2,y:innerHeight/2}}

// ===== TELA DO PICO: as ondas e a ESPUMA (rodada 5) =====
// Substitui a pcOndas de pico.js (mesmos argumentos). Cada onda são duas malhas leves: a parede de água (o material da face do jogo) e o ROLO de espuma, só onde ela já quebrou.
// O rolo é um monte macio: lombadas arredondadas que incham e murcham, luz de cima feita com o relevo do ruído, borda da frente roída e fervendo, e atrás uma renda que vai abrindo.
// Ele é mais baixo do que a onda era e nunca passa da altura em que o surfista está boiando: quando chega nele, passa por baixo e levanta.
const ROLO={NX:120,NV:11,
  // corte do rolo, de trás pra frente: z (em alturas do rolo; negativo = pro mar), y (0 a 1) e quanto é renda (1) ou espuma cheia (0)
  Z:[-9,-6,-3.6,-1.9,-1.0,-0.35,0.15,0.55,0.85,1.12,1.5],Y:[0.02,0.03,0.06,0.3,0.68,0.95,1,0.84,0.52,0.16,0.02],R:[1,0.85,0.6,0.22,0.05,0,0,0,0,0.12,0.7]};
function montaRolo(){const N=ROLO.NX*ROLO.NV,g=new THREE.BufferGeometry(),ix=[],uu=new Float32Array(N*2),rr=new Float32Array(N);
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));g.setAttribute('aX',new THREE.BufferAttribute(new Float32Array(N*2),2));
  for(let j=0;j<ROLO.NV;j++)for(let i=0;i<ROLO.NX;i++){const k=j*ROLO.NX+i;uu[k*2]=i;uu[k*2+1]=j/(ROLO.NV-1);rr[k]=ROLO.R[j];if(j<ROLO.NV-1&&i<ROLO.NX-1)ix.push(k,k+1,k+ROLO.NX,k+1,k+ROLO.NX+1,k+ROLO.NX)}
  g.setAttribute('uv',new THREE.BufferAttribute(uu,2));g.setAttribute('aR',new THREE.BufferAttribute(rr,1));g.setIndex(ix);
  if(!C3.roloMat)C3.roloMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uT:{value:0},uNeb:{value:new THREE.Color('#b9c8d2').convertSRGBToLinear()}},
    // aX.x: metros ao longo da onda (presos na onda); aX.y: presença da espuma ali (0 na ponta, 1 no meio)
    vertexShader:'attribute vec2 aX;attribute float aR;varying vec2 vX;varying float vR,vV,vD;void main(){vX=aX;vR=aR;vV=uv.y;vec4 m=modelViewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader:`uniform float uT;uniform vec3 uNeb;varying vec2 vX;varying float vR,vV,vD;
      ${AGUA_GLSL_RUIDO}
      float f3(vec2 p){return 0.55*rv(p)+0.3*rv(p*2.1+vec2(3.1,7.7))+0.15*rv(p*4.3+vec2(9.2,1.3));}
      void main(){float v=vV*7.;                                                     // v: metros (mais ou menos) de trás pra frente do rolo
        vec2 q=vec2(vX.x*0.85,v*1.35-uT*0.9);                                        // a espuma rola: o desenho anda da crista pra frente
        float n=f3(q),n2=f3(q+vec2(-0.16,-0.3));                                     // n2: o mesmo relevo visto um passo pro lado da luz
        float grao=rv(vec2(vX.x*5.5,v*5.-uT*1.6));
        float luz=clamp(0.66+(n-n2)*1.9+0.22*smoothstep(1.,0.5,vV)-0.42*smoothstep(0.66,0.95,vV)*(1.-0.5*n)+0.26*(grao-0.5),0.,1.);
        vec3 c=mix(vec3(0.34,0.47,0.6),vec3(0.86,0.91,0.95),smoothstep(0.08,0.85,luz));
        float pr=clamp(vX.y,0.,1.);
        float cheia=smoothstep(0.,0.34,pr-0.62*(1.-0.7*n-0.3*grao)*(1.-0.6*smoothstep(0.7,1.,pr)));                             // as pontas do rolo se desfazem em tufos, sem corte reto
        float bq=0.9+0.12*(f3(vec2(vX.x*0.75,uT*0.55))-0.5)*2.+0.05*(grao-0.5);      // borda da frente: línguas que avançam e recuam
        float fr=1.-smoothstep(bq-0.05,bq+0.03,vV);
        float rd=rv(vec2(vX.x*1.5+0.7*n,v*2.3)),rd2=rv(vec2(vX.x*3.4,v*4.6+3.)),fio=1.-abs(2.*(0.62*rd+0.38*rd2)-1.)*2.2;
        float renda=smoothstep(mix(0.05,0.62,vR),mix(0.3,0.86,vR),fio)*(1.-smoothstep(0.75,1.,vR)*step(vV,0.5));
        float a=cheia*fr*mix(1.,renda*0.62,smoothstep(0.08,0.45,vR));
        if(a<0.015)discard;
        c=mix(c,uNeb,smoothstep(50.,300.,vD));gl_FragColor=vec4(c,a);
        #include <encodings_fragment>
      }`});
  const m=new THREE.Mesh(g,C3.roloMat);m.frustumCulled=false;m.visible=false;C3.S.add(m);return m}
// lombadas do rolo: cumes redondos com vales estreitos (|seno|), em dois tamanhos, cada um no seu ritmo
function lomba(X){const a=Math.abs(Math.sin(X*0.0125+Math.sin(t*0.35+X*0.003)*0.7)),b=Math.abs(Math.sin(X*0.031-t*0.55));return 0.58+0.3*a+0.16*b}
// a linha de espuma velha não é reta: ela serpenteia (zRolo, em metros) e vai abrindo falhas (velha: 0 a 1)
function zRolo(X,id,dd,esc){return esc*sstep(60,800,dd)*(1.25*Math.sin(X*0.0046+id*1.7+t*0.05)+0.65*Math.sin(X*0.0127+id*2.9-t*0.09))}
function picoOndas(ox,oz,k,pula){if(!PC.malhas)pcMonta();const NX=PCK.NX,NY=PCK.NY,sX=GM*XS,cam=C3.cam,col=PC.col||(PC.col=new THREE.Color()),tg=Math.tan(cam.fov*Math.PI/360)*cam.aspect,cx=cam.position.x+ox;
  while(PC.malhas.length<PCK.NQ*2)PC.malhas.push(montaRolo());   // as 6 últimas são os rolos (ficam na mesma lista pra pcVis esconder tudo junto)
  C3.roloMat.uniforms.uT.value=t;let n=0,e=0;for(const m of PC.malhas)m.visible=false;
  const E=PC.esp.obj.geometry,ep=E.attributes.position.array,et=E.attributes.aTam.array,ea=E.attributes.aA.array,es=E.attributes.aS.array;PC.esp.obj.renderOrder=3;if(C3.mk&&PC.on)C3.mk.visible=false;
  const S=C3.surf.position,noPico=!pula&&PC.on,uJ=PC.esp.obj.material.uniforms;let sobe=0,esp=0;
  const poe=(x,y,z,tam,al,sd)=>{if(e>=PCK.NE)return;ep[e*3]=x;ep[e*3+1]=y;ep[e*3+2]=z;et[e]=tam;ea[e]=al;es[e]=sd;e++};
  // de longe pra perto: assim as bolas e os rolos transparentes de trás são pintados antes
  const L=MAR.ondas.filter(o=>o!==pula&&o.fase!=='passou'&&k>0.01&&cam.position.z-(pcZ(o)-oz)>=1.5).sort((a,b)=>pcZ(b)-pcZ(a)).slice(0,PCK.NQ).reverse();
  for(const o of L){const zw=pcZ(o),z0=zw-oz,D=cam.position.z-z0,ro=PC.malhas[PCK.NQ+n],m=PC.malhas[n++],hT=pcAltura(o)*k*(1-sstep(8,18,zw)),g=m.geometry,pa=g.attributes.position.array,ca=g.attributes.color.array,fa=g.attributes.aFoam.array,am=g.attributes.aMar.array,uv=g.attributes.uv.array;m.visible=true;
    const F=o.face,meia=(D*tg*1.12+5)/sX,cX=PC.x0+cx/sX,Xa=Math.max(o.fimEsq-F*2,cX-meia),Xb=Math.min(o.fimDir+F*2,cX+meia),longe=sstep(12,70,-zw),u=MAR.t-o.t0,quebrou=u>o.tq,esc=clamp(pcAltura(o)/4.6,0.35,1.5);
    // parede de água. Onde já quebrou ela é só uma lombada baixa (a espuma de cima é do rolo)
    for(let i=0;i<NX;i++){const X=lerp(Xa,Math.max(Xa+1,Xb),i/(NX-1)),c=pcCrista(o,X),fo=sstep(20,-90,c.d),h=Math.max(0.012,c.h*hT)*(1-0.8*fo),zR=fo>0?fo*zRolo(X,o.id,-c.d,esc):0,arm=c.arm*sstep(0.02,0.2,c.h)*(1-fo),x3=(X-PC.x0)*sX-ox,thr=arm*0.7;
      perfil(h,thr,1,_o2);const zL=_o2.z;
      for(let j=0;j<NY;j++){const q=PC_LIN[j],v=q[1],p=j*NX+i,a=p*3;let y,z,f=0,cm=0;
        if(q[0]==='c'){const w=1-v;y=h*(1-Math.pow(w,1.6));z=zL-h*(2.6+2*longe)*w;f=0.8*arm*sstep(0.5,1,v);cm=w*w}
        else if(q[0]==='f'){perfil(h,thr,v,_o);y=_o.y;z=_o.z;cm=0.7*Math.pow(1-v,3)}
        else{y=(pula?0.05:-0.02)-0.012*v;z=v*(0.35+0.65*fo)+0.05*h;cm=v<3?0.9:1}
        pa[a]=x3;pa[a+1]=y;pa[a+2]=z+z0+zR;corAgua(q[0]==='f'?v:q[0]==='c'?0.55:0.05,0,0,col);col.multiplyScalar(1-0.3*longe-0.1*(q[0]==='f'?1:0)*(1-fo));cm=Math.max(cm,fo*0.55);col.lerp(C3.marCor,cm);   // longe ela é uma LINHA ESCURA que cresce
        ca[a]=col.r;ca[a+1]=col.g;ca[a+2]=col.b;fa[p]=clamp(f,0,1);am[p]=cm;uv[p*2]=arm;uv[p*2+1]=q[0]==='f'?v*0.999:0.3}
      // crista penteando: antes de quebrar (e no lip logo à frente da espuma) o topo solta um véu de spray, que mostra de longe onde ela vai abrir
      if(arm>0.22&&c.d>0&&(i+o.id)%2===0){const r=hash(i*1.3+o.id),pz=(t*0.9+r*5)%1;poe(x3,h*(1+0.02+0.1*pz*arm),z0+zL-h*0.18*pz,hT*(0.05+0.09*arm)*(0.7+0.6*r),0.5*(arm-0.15)*Math.sin(Math.PI*pz),r)}}
    for(const w of['position','color','aFoam','aMar','uv'])g.attributes[w].needsUpdate=true;g.computeVertexNormals();m.renderOrder=0;
    if(!quebrou)continue;
    // rolo de espuma
    const e0=o.frenteEsq(),d0=o.frenteDir(),Ra=Math.max(Xa,e0-12),Rb=Math.min(Xb,d0+12);if(Rb-Ra<8)continue;
    const G=ro.geometry,rp=G.attributes.position.array,rx=G.attributes.aX.array,RX=ROLO.NX,idade=(u-o.tq)/TS;ro.visible=true;ro.renderOrder=1+n*0.01;
    for(let i=0;i<RX;i++){const X=lerp(Ra,Rb,i/(RX-1)),c=pcCrista(o,X),dd=-c.d,ch=sstep(-14,75,dd),novo=1-sstep(40,420,dd),x3=(X-PC.x0)*sX-ox;   // novo: perto da frente da quebra o rolo é alto e cheio; pra trás baixa e abre
      const velha=sstep(4,13,idade)*(1-novo),fal=0.5+0.5*Math.sin(X*0.0071+o.id*4.1+t*0.06)*Math.sin(X*0.0193-o.id*1.3),zR=z0+zRolo(X,o.id,dd,esc);let H=hT*c.h*lerp(0.8,1.0,novo)*lomba(X)*ch*(1-0.3*sstep(5,14,idade))*(1-0.45*velha*fal);const cau=lerp(0.35,1,sstep(60,900,dd))*lerp(1,1.5,sstep(3,12,idade));
      const av=0.5+0.5*Math.sin(X*0.021+t*0.8)*Math.sin(X*0.0083-t*0.5),pres=sstep(-12,70,dd)*sstep(0.02,0.1,c.h)*k*(1-sstep(10,18,zw))*(1-0.42*velha*sstep(0.55,0.95,fal));
      for(let j=0;j<ROLO.NV;j++){const a=(j*RX+i),b=a*3,za=ROLO.Z[j],hz=Math.max(H,0.25*esc);
        rp[b]=x3+0.1*H*Math.sin(j*1.7+X*0.05);rp[b+1]=Math.max(0.03,H*ROLO.Y[j]+(j>2&&j<9?0.06*H*Math.sin(X*0.11+j*2.1+t*2.2):0));rp[b+2]=zR+hz*za*(za<-1?cau:za>0?0.75+0.55*av:1);
        rx[a*2]=X*sX;rx[a*2+1]=pres}
      // nuvens pequenas na crista do rolo: tiram a silhueta de "papel recortado"
      if(H>0.12){const r=hash(i*2.7+o.id*1.9),b2=Math.sin(t*(1.6+r)+i*2.4),big=novo*sstep(0.15,0.6,ch);
        if(i%2===0||big>0.3)poe(x3+(r-0.5)*0.5*H,H*(0.72+0.2*r+0.1*b2),zR+H*(0.02+0.35*r),H*(0.4+0.3*r)+0.5*H*big*r,(0.5+0.35*big)*pres,r);
        if(big>0.25&&dd>0&&dd<200)poe(x3+(r-0.5)*H,H*(0.35+0.8*r+0.2*b2*b2),zR+H*(0.5+0.4*r),H*(0.45+0.35*r),0.8*pres*big,1-r)}}
    G.attributes.position.needsUpdate=true;G.attributes.aX.needsUpdate=true;
    // o surfista sentado: o rolo passa por baixo e levanta ele até perto da crista da espuma
    if(noPico&&zw>-6&&zw<16){const c=pcCrista(o,PC.x0),pe=sstep(-14,75,-c.d),H=hT*c.h*pe*0.8*(1-0.3*sstep(5,14,idade)),r=(0-zw-zRolo(PC.x0,o.id,-c.d,esc))/Math.max(H,0.25*esc);let y=0;for(let j=0;j<ROLO.NV-1;j++){const a=ROLO.Z[j],b=ROLO.Z[j+1];if(r>=a&&r<=b)y=lerp(ROLO.Y[j],ROLO.Y[j+1],(r-a)/(b-a))}
      sobe=Math.max(sobe,H*y);esp=Math.max(esp,pe)}}
  if(noPico){PC.sobe=(PC.sobe||0)+(sobe-(PC.sobe||0))*Math.min(1,(C3.dtA||0.016)*5);PC.espB=(PC.espB||0)+(esp-(PC.espB||0))*Math.min(1,(C3.dtA||0.016)*4);S.y+=(PC.sobe-PC.bob)*PC.espB}   // PC.bob é a subida que pico.js já somou, feita pra onda inteira; na espuma vale a altura do rolo
  E.setDrawRange(0,e);PC.esp.obj.visible=e>0;for(const w of['position','aTam','aA','aS'])E.attributes[w].needsUpdate=true;
  uJ.uT.value=t;uJ.uEsc.value=C3.R.getDrawingBufferSize(_posV).y/(2*Math.tan(cam.fov*Math.PI/360));
  if(noPico){cam.updateMatrixWorld();_c.copy(S);_c.y+=0.7;_c.applyMatrix4(cam.matrixWorldInverse);uJ.uJan.value.set(_c.x,_c.y,_c.z,0.92);uJ.uJanR.value=0.9}else uJ.uJan.value.w=0}

let _tPrev=0;
// ----- retrato 3D do atleta pros cartões do menu: desenha na tela do jogo (escondida atrás do menu) e copia pro quadro
let _retT=0;
function retrato3d(pcv){
  if(!C3.ok||!C3.atlOk||!C3.quente||C3.semPlaca||mode==='play'||typeof P==='undefined'||!P)return false;
  const r=pcv.getBoundingClientRect();if(!r.width)return true;
  const d=Math.min(devicePixelRatio||1,2),W=Math.round(r.width*d),H=Math.round(r.height*d),n=performance.now();
  if(pcv.width!==W||pcv.height!==H){pcv.width=W;pcv.height=H;_retT=0}
  if(n-_retT<45)return true;_retT=n;
  try{montaSurfista();if(!C3.p||!C3.p.xb)return false;if(C3.faixa)C3.faixa.visible=false;
    C3.retEsp=C3.retEsp||n;if(n-C3.retEsp<8000)for(const k in _txA){const im=_txA[k].image;if(!im||!im.width)return true}   // espera a pele carregar pra não aparecer preto
    const S=C3.surf,w=n/1000,cam=C3.cam,fa=cam.aspect,ff=cam.fov;
    S.position.set(0,0.03,9);S.rotation.set(0,C3.retGiro!==undefined?C3.retGiro:(pcv.id==='chCv'&&typeof tab!=='undefined'&&tab==='Roupa'?(n/1000*0.7)%(Math.PI*2):0),0);for(const o of[C3.prancha,C3.corpo]){o.position.set(0,0,0);o.rotation.set(0,0,0)}
    C3.eq={peso:0,bE:0.08*Math.sin(w*1.3),bD:-0.08*Math.sin(w*1.3)};C3.olhar=0.25+0.2*Math.sin(w*0.5);
    posaSurfista(0.1+0.02*Math.sin(w*1.7),0,-0.16,0.25+0.12*Math.sin(w*0.6),0,0);   // retrato: em pé na prancha, relaxado, braços soltos ao lado do corpo
    cam.aspect=W/H;const vit=pcv.id==='chCv'&&typeof tab!=='undefined'&&tab==='Prancha'&&C3.vitrine!==0;   // aba Prancha: vitrine (a prancha em pé, girando)
    if(pcv.id==='chCv'&&typeof tab!=='undefined'&&(tab==='Rosto'||tab==='Cabelo')){   // nessas abas o quadro mostra a cabeça de perto
      S.updateMatrixWorld(true);C3.p.xb.B('Head').getWorldPosition(_t3);cam.fov=13;cam.updateProjectionMatrix();cam.position.set(_t3.x+0.75,_t3.y+0.12,_t3.z+2.3);cam.lookAt(_t3.x,_t3.y+0.07,_t3.z)}
    else if(vit)vitrinePrancha(cam,n);
    else{cam.fov=25;cam.updateProjectionMatrix();cam.position.set(1.5,1.3,9+4.7);cam.lookAt(0.05,0.98,9)}
    C3.sol.target.position.copy(S.position);C3.sol.position.copy(S.position).add(_c.set(-20,50,45));
    posRender(C3.R,C3.S,cam);{const x2=pcv.getContext('2d');x2.setTransform(1,0,0,1,0,0);x2.drawImage(cv,0,0,cv.width,cv.height,0,0,W,H)}
    if(vit){C3.corpo.visible=true;C3.prancha.position.set(0,0,0);C3.prancha.rotation.set(0,0,0)}
    cam.aspect=fa;cam.fov=ff;cam.updateProjectionMatrix();return true}catch(e){console.warn('retrato3d',e);C3.semRetrato=1;return false}}
// ----- qualidade automática: se os quadros demoram, diminui a resolução (e por último sombra e acabamento)
const QUALI=[1,0.75,0.55,0.4];
function aplicaQuali(){const q=QUALI[C3.qn];C3.R.setPixelRatio(Math.min(devicePixelRatio||1,1.5)*q);C3.R.setSize(innerWidth,innerHeight,false);
  if(C3.qn>=2)C3.sol.castShadow=false;if(C3.qn>=3)POS.on=false}
function qualidadeInicial(R){C3.qn=0;C3.qs=0;C3.qc=0;C3.qt=0;
  try{const gl=R.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info'),n=e?String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)):'';
    if(/Basic Render|SwiftShader|llvmpipe|software/i.test(n)){C3.semPlaca=true;C3.qn=2;aplicaQuali();const a=document.getElementById('semPlaca');if(a)a.style.display='block'}}catch(x){}}
function medeQuali(){const n=performance.now(),d=n-C3.qt;C3.qt=n;if(d>400||mode!=='play'){C3.qs=C3.qc=0;return}
  C3.qs+=d;C3.qc++;if(C3.qs<1500)return;const m=C3.qs/C3.qc;C3.qs=C3.qc=0;
  if(m>24&&C3.qn<QUALI.length-1){C3.qn++;aplicaQuali()}}
// prepara a cena e os efeitos da placa de vídeo antes da primeira onda (a 1ª vez é lenta)
function aquecer(){
  try{if(!C3.pal)cena3dNovaOnda();montaSurfista();montaOnda();poseSurfista();camera(0.016);posRender(C3.R,C3.S,C3.cam)}catch(e){console.warn('aquecer',e)}
  C3.quente=true;if(C3.atlOk)C3.quenteX=true;
}
function avisoCarrega(txt){const el=document.getElementById('carrega');if(!el)return;if(txt){el.textContent=txt;el.style.display='flex'}else el.style.display='none'}
function draw(){
  if(!C3.ok&&!C3.falhou){try{cena3dInit()}catch(e){C3.falhou=true;console.error(e)}}
  if(C3.falhou){if(mode==='play')avisoCarrega('Seu navegador não conseguiu abrir o 3D. Tente atualizar a página ou abrir no Chrome.');return}
  if(!C3.ok)return;
  // em menus opacos não precisa desenhar a onda, mas aproveita pra preparar a cena
  const card=document.querySelector('.card.on');
  if(card&&['cStart','cChar','cHelp','cMapa','cCarreira','cAviso'].includes(card.id)&&mode!=='play'){
    if(performance.now()>1200&&(!C3.quente||(C3.atlOk&&!C3.quenteX)))aquecer();
    return}
  if(!C3.quente){
    if(!C3.esperando){C3.esperando=true;avisoCarrega('Preparando a onda...');return}
    aquecer();C3.esperando=false;avisoCarrega(null);
  }
  medeQuali();
  if(!C3.pal)cena3dNovaOnda();
  const now=performance.now(),dt=Math.min(0.05,(now-(_tPrev||now))/1000);_tPrev=now;
  if(!C3.picoLig&&typeof pcOndas==='function'){C3.picoLig=1;pcOndas=picoOndas}   // rodada 5: quem desenha as ondas da tela do pico é picoOndas (aqui em cima); a pcOndas de pico.js fica de reserva
  if(PC.on&&PC.desenha){montaSurfista();C3.dtA=dt;PC.desenha(dt);posRender(C3.R,C3.S,C3.cam);return}   // tela do pico (pico.js)
  // engolido pela espuma na água lisa (rodada 5): a física encerra a vez com ele em pé (P.fim), mas a espuma já passou por cima dele. No DESENHO ele tomba e rola como em qualquer queda na espuma.
  // Só empresta o estado de queda enquanto desenha; a física e a nota não mudam
  const eng=P.state==='ride'&&P.fim>0&&P.x<curlX-FACE*0.15&&fimOnda(P.x)>0.5,g0=eng?[P.wt,P.wTipo]:null;C3.engT=eng?(C3.engT||0)+dt:0;
  if(eng){P.state='wipe';P.wt=C3.engT*TS;P.wTipo='espuma'}
  try{montaSurfista();montaOnda();C3.dtA=dt;poseSurfista();camera(dt);if(PC.mistura)PC.mistura(dt);particulas(dt);rastroEspuma(dt);mexeMar()}finally{if(eng){P.state='ride';P.wt=g0[0];P.wTipo=g0[1]}}
  posRender(C3.R,C3.S,C3.cam);
  _a.copy(C3.surf.position).project(C3.cam);C3.tela={x:(_a.x+1)/2*innerWidth,y:(1-_a.y)/2*innerHeight};if(PC.anelPos)PC.anelPos();
}

// ===== BUSTO DE FALA E BONECO DE APRESENTAÇÃO (Agente M: design de personagem) =====
// O busto é o MESMO atleta 3D do jogo (montaSurfista + montaAtleta), vestido com a personalização do personagem e parado numa pose
// (braços cruzados, mão na cintura, prancha em pé ao lado). Ele é desenhado sozinho, sem mar nem céu, numa textura de fundo
// transparente, e copiado pro quadro (canvas 2D) de quem pediu, já com o contorno preto grosso de adesivo recortado do guia de marca.
// Nada aqui muda o atleta do jogador: CH, pose, luz e prancha são trocados só durante o desenho e devolvidos no fim.
const BUSTO={};
// poses: direção do braço (b) e do antebraço (a) de cada lado, no espaço do corpo: X = lado esquerdo dele (aparece à direita na tela), Y = pra cima, Z = pra frente do peito.
// vira: gira o corpo (rad). queixo: queixo pra cima. tomba: cabeça de lado. olha: cabeça virada. pende: tronco caído pro lado. cx: desloca o quadro (m). prancha: prancha em pé ao lado.
const BUSTO_POSES={
  solto:{bD:[0.14,-0.98,0.06],aD:[0.02,-0.93,0.36],bE:[-0.14,-0.98,0.06],aE:[-0.02,-0.93,0.36]},
  cruzado:{bD:[0.2,-0.8,0.56],aD:[-0.94,0.22,0.24],bE:[-0.2,-0.8,0.56],aE:[0.95,0.09,0.3],vira:0.2,queixo:0.12,tomba:-0.03},
  cintura:{bD:[0.66,-0.7,-0.26],aD:[-0.6,-0.62,0.5],bE:[-0.15,-0.98,0.05],aE:[-0.03,-0.93,0.36],vira:-0.26,queixo:0.08,tomba:0.09,pende:0.03},
  prancha:{bD:[0.4,-0.87,0.28],aD:[0.56,0.02,0.83],bE:[-0.15,-0.98,0.05],aE:[-0.03,-0.93,0.36],vira:0.16,queixo:-0.03,tomba:-0.06,olha:-0.1,prancha:1,px:0.4,pz:-0.13,cx:0.17,zoom:0.86}};
function bustoPronto(){return !!(C3.ok&&C3.atlOk&&C3.quente&&!C3.semPlaca&&typeof P!=='undefined'&&P&&mode!=='play')}
// põe o atleta na pose pedida. inteiro: pose de surfe em cima da prancha (o boneco da gameplay). w: tempo em segundos (respiração). fala: 0 a 1, balança a cabeça enquanto fala
function bustoPosa(nome,w,fala,inteiro){const p=C3.p,S=C3.surf,po=BUSTO_POSES[nome]||BUSTO_POSES.solto,co=C3.corpo;
  S.position.set(0,0.03,9);S.rotation.set(0,inteiro?0:(po.vira||0),0);
  for(const o of[C3.prancha,co]){o.position.set(0,0,0);o.rotation.set(0,0,0)}
  if(inteiro){C3.eq={peso:0,bE:0.1,bD:0.18};C3.olhar=0.45;posaSurfista(0.5,0.04,0.36,0.3,0.3,0);return po}
  C3.eq={peso:0,bE:0,bD:0};C3.olhar=0;
  const J=posaSurfista(0.02,0,-0.16,0,0,0,true),s=p.s,h=J.hip,rs=Math.sin(w*1.5),ab=0.29*s,v=a=>V3(a[0],a[1],a[2]).normalize();
  J.quad=0;J.giro=0;J.pega=0;
  // em pé, pernas retas, pés na largura do quadril
  J.hipE=V3(h.x-0.09*s,h.y,h.z);J.hipD=V3(h.x+0.09*s,h.y,h.z);
  J.joe=V3(h.x-0.115*s,h.y*0.52,h.z+0.03);J.jod=V3(h.x+0.115*s,h.y*0.52,h.z+0.03);J.toE=V3(h.x-0.13*s,0.1,h.z-0.01);J.toD=V3(h.x+0.13*s,0.1,h.z-0.01);
  J.dpE=V3(-0.25,-0.25,1).normalize();J.dpD=V3(0.25,-0.25,1).normalize();
  J.ombro=V3(h.x+(po.pende||0)*s,h.y+0.5*s,h.z+0.012*s);
  J.cD=J.oD.clone().addScaledVector(v(po.bD),ab);J.mD=J.cD.clone().addScaledVector(v(po.aD),ab);
  J.cE=J.oE.clone().addScaledVector(v(po.bE),ab);J.mE=J.cE.clone().addScaledVector(v(po.aE),ab);
  J.olhar=-(po.vira||0)*0.85+(po.olha||0);
  posaXbot(p,J);
  const B=p.xb.B;
  giraOsso(B('Spine2'),V3(1,0,0),0.012*rs,co);
  giraOsso(B('Head'),V3(0,0,1),po.tomba||0,co);
  giraOsso(B('Head'),V3(1,0,0),-(po.queixo||0)+0.035*(fala||0)*Math.sin(w*11),co);
  if(po.prancha){const L=BD().lm,pr=C3.prancha;   // prancha em pé ao lado dele, bico pra cima, deck virado pra frente
    pr.quaternion.setFromAxisAngle(V3(0,0,1),Math.PI/2+0.05).multiply(_q.setFromAxisAngle(V3(1,0,0),Math.PI/2));pr.position.set(po.px||0.45,L/2+0.02,po.pz||-0.12)}
  return po}
// desenha o personagem (ch: objeto no formato de CH) no quadro pcv (canvas 2D, do tamanho que ele já tem).
// o: {modo:'busto' (da cintura pra cima) ou 'corpo' (inteiro, surfando na prancha), pose, t (s), fala (0 a 1), traco (px do contorno), cor (segunda cor fora de registro), zoom}
// Devolve false se ainda não dá pra desenhar (modelo carregando, sem placa, jogando): quem chamou tenta de novo depois.
function bustoDesenha(pcv,ch,o){o=o||{};
  if(!bustoPronto())return false;
  const W=pcv.width|0,H=pcv.height|0;if(W<8||H<8)return false;
  const R=C3.R,S=C3.S,G=C3.surf,inteiro=o.modo==='corpo',w=o.t||0,gCH=Object.assign({},CH),vis=[];
  const g={eq:C3.eq,olhar:C3.olhar,ultJ:C3.ultJ,pos:G.position.clone(),quat:G.quaternion.clone(),gv:G.visible,bg:S.background,fog:S.fog,
    solP:C3.sol.position.clone(),solT:C3.sol.target.position.clone(),alvo:R.getRenderTarget(),ca:R.getClearAlpha(),cc:R.getClearColor(new THREE.Color())};
  let ok=false;
  try{
    for(const k in CH)delete CH[k];Object.assign(CH,DEF,ch);
    montaSurfista();
    if(C3.p&&C3.p.xb){let tex=true;for(const k in _txA){const im=_txA[k].image;if(!im||!im.width)tex=false}   // espera a pele carregar pra não sair preto
      if(tex){
        for(const c of S.children)if(c!==G&&!c.isLight&&c!==C3.sol.target){vis.push([c,c.visible]);c.visible=false}
        G.visible=true;S.background=null;S.fog=null;
        const po=bustoPosa(o.pose,w,o.fala||0,inteiro);G.updateMatrixWorld(true);
        const B=C3.p.xb.B,hd=B('Head').getWorldPosition(new THREE.Vector3()),pv=B('pelvis').getWorldPosition(new THREE.Vector3());
        const cam=BUSTO.cam||(BUSTO.cam=new THREE.PerspectiveCamera(17,1,0.2,80));let alvo,alt,larg=0,dir;
        if(inteiro){alvo=V3(G.position.x+0.06,G.position.y+0.74,G.position.z);alt=2.0;larg=BD().lm+0.36;dir=V3(0.3,0.2,1)}
        else{const topo=hd.y+0.37,base=pv.y+0.02;alt=(topo-base)/((o.zoom||1)*(po.zoom||1));alvo=V3(G.position.x+(po.cx||0),topo-alt/2,G.position.z);dir=V3(0,0.05,1)}
        cam.aspect=W/H;cam.fov=inteiro?22:17;cam.updateProjectionMatrix();
        const tv=Math.tan(cam.fov*Math.PI/360);let dist=alt/2/tv;if(larg)dist=Math.max(dist,larg/2/(tv*cam.aspect));
        cam.position.copy(alvo).addScaledVector(dir.normalize(),dist);cam.lookAt(alvo);
        C3.sol.target.position.copy(G.position);C3.sol.position.copy(G.position).add(_c.set(-16,30,40));   // luz de retrato: mais de frente que o sol do jogo
        if(!BUSTO.rt||BUSTO.w!==W||BUSTO.h!==H){if(BUSTO.rt)BUSTO.rt.dispose();
          const op={format:THREE.RGBAFormat,type:THREE.UnsignedByteType,encoding:THREE.sRGBEncoding,depthBuffer:true};
          BUSTO.rt=(R.capabilities.isWebGL2&&THREE.WebGLMultisampleRenderTarget)?new THREE.WebGLMultisampleRenderTarget(W,H,op):new THREE.WebGLRenderTarget(W,H,op);
          if('samples' in BUSTO.rt)BUSTO.rt.samples=4;
          BUSTO.w=W;BUSTO.h=H;BUSTO.buf=new Uint8Array(W*H*4);BUSTO.img=new ImageData(W,H);
          for(const k of['tmp','sil']){const c=BUSTO[k]||(BUSTO[k]=document.createElement('canvas'));c.width=W;c.height=H}}
        R.setRenderTarget(BUSTO.rt);R.setClearColor(0x000000,0);R.clear();R.render(S,cam);
        R.readRenderTargetPixels(BUSTO.rt,0,0,W,H,BUSTO.buf);BUSTO.img.data.set(BUSTO.buf);
        BUSTO.tmp.getContext('2d').putImageData(BUSTO.img,0,0);   // a textura vem de cabeça pra baixo: desvira na hora de copiar
        const x=pcv.getContext('2d'),tr=o.traco===undefined?Math.max(2,Math.round(H/140)):o.traco,copia=(c,dx,dy)=>{c.save();c.translate(dx||0,H+(dy||0));c.scale(1,-1);c.drawImage(BUSTO.tmp,0,0);c.restore()};
        x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='source-over';x.clearRect(0,0,W,H);
        if(tr>0||o.cor){const sl=BUSTO.sil,sx=sl.getContext('2d');   // silhueta chapada: serve pro contorno e pra segunda cor
          const tinge=cor=>{sx.globalCompositeOperation='source-over';sx.clearRect(0,0,W,H);copia(sx);sx.globalCompositeOperation='source-in';sx.fillStyle=cor;sx.fillRect(0,0,W,H);sx.globalCompositeOperation='source-over'};
          if(o.cor){tinge(o.cor);x.drawImage(sl,tr*2.6,tr*1.5)}   // cor fora de registro, como impressão barata
          if(tr>0){tinge('#0D0D0F');for(let i=0;i<16;i++){const a=i/16*Math.PI*2;x.drawImage(sl,Math.cos(a)*tr,Math.sin(a)*tr)}}}
        copia(x);ok=true}}
  }catch(e){console.warn('bustoDesenha',e)}
  finally{
    for(const[c,v0]of vis)c.visible=v0;
    S.background=g.bg;S.fog=g.fog;G.visible=g.gv;G.position.copy(g.pos);G.quaternion.copy(g.quat);
    if(C3.prancha){C3.prancha.position.set(0,0,0);C3.prancha.rotation.set(0,0,0)}
    C3.sol.position.copy(g.solP);C3.sol.target.position.copy(g.solT);C3.eq=g.eq;C3.olhar=g.olhar;C3.ultJ=g.ultJ;
    R.setRenderTarget(g.alvo);R.setClearColor(g.cc,g.ca);
    for(const k in CH)delete CH[k];Object.assign(CH,gCH)}   // devolve a personalização do jogador (a próxima montaSurfista do jogo remonta o atleta dele)
  return ok}
