//# cena.js · a cena 3D: renderizador, luz, céu, o laço de desenho (draw), o aquecimento e a qualidade automática.
//# Dono: Cena. Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# É o PRIMEIRO dos 11 arquivos do 3D. Cria C3, GM, XS, VY, CEU, lin e sstep, que todos os outros usam.
//# Atenção: cena3dInit constrói também as malhas da onda, do mar e dos efeitos (são uma função só). Vai mexer nesses trechos? Combine com o dono da parte (Maré ou Cena).
//# Linhas do cenario.js antigo que vieram pra cá: 1 a 9, 22 a 155, 220 a 224, 1717, 1741 a 1783.
// Haole Simulator 3D · desenho em 3D (Three.js r128): céu, mar, a onda que quebra (face, lip, cortina do tubo,
// espuma), surfista e prancha, borrifos, chuva e raios do modo tempestade, e a câmera.
//
// Escala: 1 unidade do Three = 1 metro. GM converte unidades do jogo (física em jogo.js) pra metros: 250 ≈ 1,9 m (6 pés).
// Eixos: X = ao longo da onda (× MIR: numa esquerda a onda quebra pro outro lado), Y = pra cima,
// Z = pra praia (a face da onda olha pra +Z; a câmera fica na frente da face, do lado da praia).
const GM=1/130,XS=3.0,VY0=1.9;let VY=VY0;   // VY: altura visual da face (proporção onda × surfista como no True Surf). VY0 vale até 6 pés; em onda grande escalaOnda() estica um pouco (só o desenho)
   // XS: estica o eixo ao longo da onda (velocidade e comprimento de onda realistas)
const C3={};   // tudo do 3D fica aqui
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
function pintaCeu(storm){const c=C3.ceuCv.getContext('2d'),s=storm?CEU.tempestade:CEU.dia,g=c.createLinearGradient(0,0,0,256);
  g.addColorStop(0,s[0]);g.addColorStop(0.62,s[1]);g.addColorStop(1,s[2]);c.fillStyle=g;c.fillRect(0,0,4,256);C3.ceuTx.needsUpdate=true;
  C3.S.fog.color.copy(lin(s[1]));C3.storm=storm;
  if(C3.ceuMat){const u=C3.ceuMat.uniforms;u.uA.value.copy(lin(s[0]));u.uH.value.copy(lin(s[1]));u.uNuv.value=storm?0.35:1}}
function cena3dResize(){if(!C3.ok)return;C3.R.setSize(innerWidth,innerHeight,false);C3.cam.aspect=innerWidth/innerHeight;C3.cam.updateProjectionMatrix()}
let _tPrev=0;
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

