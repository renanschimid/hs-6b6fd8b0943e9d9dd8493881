//# retrato.js · o retrato 3D do atleta nos cartões do menu (retrato3d) e o busto de fala e boneco de apresentação (BUSTO, bustoPosa, bustoDesenha).
//# Donos: Tinoco (retrato da personalização) e Telas (busto de fala). Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# É o ÚLTIMO dos 11 arquivos do 3D.
//# Linhas do cenario.js antigo que vieram pra cá: 1718 a 1740, 1784 a 1872.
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
