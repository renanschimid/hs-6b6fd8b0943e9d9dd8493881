//# atleta3d.js · o atleta em 3D: leitura dos modelos (carregaModelo, carregaAtleta), montaSurfista, bermuda de pano, montaAtleta (corpo e roupas) e montaXbot.
//# Dono: Tinoco (personalização). Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# Cabelo, barba e gorro ficam em cabelo3d.js. As poses ficam em pose.js e a animação em anima.js.
//# Linhas do cenario.js antigo que vieram pra cá: 175 a 185, 487 a 557, 635 a 640, 643 a 674, 972 a 1087.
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
// ----- surfista e prancha (montados com peças simples, cores da personalização)
function montaSurfista(){
  const key=JSON.stringify(CH);if(key===C3.surfKey)return;C3.surfKey=key;
  const g=C3.surf;while(g.children.length)g.remove(g.children[0]);
  const b=BD(),bp=montaPrancha(b);g.add(bp);C3.prancha=bp;   // a prancha (casco, pintura e quilhas) vem de montaPrancha
  // corpo (proporções de gente: ~1,75 m × altura escolhida)
  const hk=(HEIGHTS[CH.h]||HEIGHTS[2])[1],bk=(BODIES[CH.body]||BODIES[2]),cov=COVER[CH.out]||COVER[0],fem=CH.genero==='f';
  // as peças da Wavee (modelos 8 em diante) têm cor própria: boardshort preta com costura clara e camiseta na cor do tecido de verdade
  const pele=SKINS[CH.skin][0],wv=CH.out>=8,wt=WV_TEE[CH.out],r1=wv?'#0c0c0e':CLOTH[CH.c1][0],r2=wv?'#f1efe8':CLOTH[CH.c2][0],cab=HAIRC[CH.hairC][0],sob=HAIRC[CH.brow]?HAIRC[CH.brow][0]:cab,bar=HAIRC[CH.beardC]?HAIRC[CH.beardC][0]:cab;
  const mat=c=>new THREE.MeshPhongMaterial({color:lin(c),shininess:14});
  const corpo=new THREE.Group();C3.corpo=corpo;g.add(corpo);
  const s=hk,lw=bk[1]*0.058*s,tw=bk[2]*0.155*s;
  const cil=(r0,r1_,c)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r1_,r0,1,12),mat(c));m.geometry.translate(0,0.5,0);return m};
  const esf=(r,c,sx=1,sy=1,sz=1)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,18,14),mat(c));m.scale.set(sx,sy,sz);return m};
  const tronco=cov[2]?(wt?wt[1]:CH.out===3?r2:r1):pele,perna=cov[0]>=0.36?r1:pele,canela=cov[0]>0.9?r1:pele,braco=cov[3]>=0.16?tronco:pele,ante=cov[3]>0.9?tronco:pele;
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
// ----- surfista com o modelo 3D (Xbot, Mixamo, uso livre em jogos): roupa pintada por shader, ossos apontados pra pose
// ----- atleta com corpo de gente: modelos "Universal Base Characters" do Quaternius (licença CC0, domínio público),
// convertidos pra modelos/atleta_m.json e atleta_f.json. A pele vem da textura (com o tom escolhido por cima),
// a roupa é pintada por faixas do corpo, e o cabelo é do pacote ou feito de cachos.
const OSSO={Spine:'spine_01',Spine2:'spine_03',Neck:'neck_01',Head:'Head',LeftUpLeg:'thigh_l',LeftLeg:'calf_l',LeftFoot:'foot_l',LeftToeBase:'ball_l',
  RightUpLeg:'thigh_r',RightLeg:'calf_r',RightFoot:'foot_r',RightToeBase:'ball_r',LeftArm:'upperarm_l',LeftForeArm:'lowerarm_l',LeftHand:'hand_l',RightArm:'upperarm_r',RightForeArm:'lowerarm_r',RightHand:'hand_r'};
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
function montaAtleta(corpo,P3,o,at){
  const sc=at.sc,ex=at.ex,O=ex.ossos,L=x=>lin(x),B=n=>sc.getObjectByName(OSSO[n]||n);
  for(const[b,q]of at.bind){b.quaternion.copy(q);b.scale.set(1,1,1)}sc.scale.set(1,1,1);sc.position.set(0,0,0);   // volta pra pose parada
  if(at.cabelo&&at.cabelo.parent)at.cabelo.parent.remove(at.cabelo);
  for(const m of at.bermuda||[])if(m.parent)m.parent.remove(m);at.bermuda=[];
  corpo.add(sc);
  if(!at.mat){
    const U=at.U={uTint:{value:new THREE.Color(1,1,1)},uTron:{value:new THREE.Color()},uPerna:{value:new THREE.Color()},uDet:{value:new THREE.Color()},uCov:{value:new THREE.Vector4()},
      uLm:{value:new THREE.Vector4(O.neck_01[1],O.thigh_l[1]+0.125,O.foot_l[1],O.upperarm_l[0])},uLb:{value:O.hand_l[0]},uEst:{value:0},uPeleCor:{value:new THREE.Color()},uFolga:{value:0},uBainha:{value:0},uLm2:{value:new THREE.Vector2(O.calf_l[1],0)},uArt:{value:texA('wavee-rabiscos.png')},uLogo:{value:texA('wavee-logo.png')},uTee:{value:texA('wavee-logo.png')}};
    at.mat=new THREE.MeshStandardMaterial({map:texA('pele_'+(o.fem?'f':'m')+'.jpg'),roughness:0.58,metalness:0,skinning:true});
    const comp=casca=>s=>{Object.assign(s.uniforms,U,{uCasca:{value:casca}});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBind;uniform vec4 uLm;uniform float uCasca,uFolga,uBainha;').replace('#include <begin_vertex>',`#include <begin_vertex>
vBind=position;
if(uCasca>0.5&&position.y<uLm.y+0.05&&position.y>uBainha-0.06){float tq=clamp((uLm.y-position.y)/max(0.001,uLm.y-uBainha),0.,1.);transformed+=normalize(objectNormal)*(0.006+uFolga*(0.25+0.75*tq)+0.003*tq*sin(position.x*55.+position.y*38.+position.z*47.));}`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBind;uniform vec3 uTint,uTron,uPerna,uDet;uniform vec4 uCov,uLm;uniform float uLb,uEst,uCasca;uniform vec2 uLm2;uniform vec3 uPeleCor;uniform sampler2D uArt,uLogo,uTee;')
        .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 tee8=uEst>8.5?pow(texture2D(uTee,vec2(0.98,0.98)).rgb,vec3(2.2)):vec3(0.);   // camiseta da Wavee: a cor do tecido mora no canto da textura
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
          else if(uEst>6.5&&uEst<7.5){cp=vec3(0.86);
            if(vBind.x>0.){vec2 q=vec2(vBind.x-0.2,y-mix(wa,bainha,0.7));if(length(q)<0.05||sin(atan(q.y,q.x)*13.)>0.15)cp=vec3(0.7,0.02,0.03);}
            else if(ax>0.165)cp=vec3(0.02);}
          else if(uEst>7.5){cp=vec3(0.012);   // Boardshort Wavee x Skeleton: preta, costura dupla no painel lateral, 4 rabiscos na perna esquerda, bolso com o logo na direita
            float an8=atan(vBind.z+0.036,ax-0.114),b8=bainha;
            if(abs(ax-0.160)<0.0013||abs(ax-0.168)<0.0013)cp=vec3(0.8);
            if(vBind.x>0.){vec2 q8=vec2((0.9-an8)/0.96,(b8+0.36-y)/0.30);
              if(ax>0.172&&q8.x>0.&&q8.x<1.&&q8.y>0.&&q8.y<1.)cp=mix(cp,vec3(0.9),smoothstep(0.12,0.5,texture2D(uArt,q8).r));}
            else{vec2 q8=vec2((an8+0.55)/1.25,(b8+0.27-y)/0.2);
              if(ax>0.172&&q8.x>0.&&q8.x<1.&&q8.y>0.&&q8.y<1.){float e8=min(min(q8.x,1.-q8.x)*0.11,min(q8.y,1.-q8.y)*0.2);if(e8<0.0026||abs(q8.y-0.3)<0.008)cp=vec3(0.8);
                vec2 l8=vec2((q8.x-0.08)/0.84,(q8.y-0.52)/0.26);if(l8.x>0.&&l8.x<1.&&l8.y>0.&&l8.y<1.)cp=mix(cp,vec3(0.9),smoothstep(0.12,0.5,texture2D(uLogo,l8).r));}}
            if(uEst>8.5&&y>wa-0.09)cp=tee8;}   // de camiseta: a barra dela cai por cima do cós
          cc=cp*som;if(uCasca>0.5&&uCov.x>0.2&&uCov.x<0.9&&y>wa-0.04)cc=uEst>8.5?tee8:uEst>6.5?vec3(0.02):uDet;}
        if(veste>0.5){
          if(uEst>2.5&&uEst<3.5&&ax>sh-0.035&&ax<sh+0.03)cc=uPerna*som;
          if(uEst>3.5&&uEst<4.5&&(y>nk-0.1||ax>sh+0.03))cc=uDet*som;
          if(uEst>4.5&&uEst<5.5&&abs(y-(nk-0.2))<0.035&&ax<sh+0.03)cc=uDet*som;
          if(uEst>8.5){cc=tee8;   // camiseta: tecido solto (sem o relevo da pele), estampa grande nas costas e logo pequeno no peito
            if(vBind.z<0.){vec2 t8=vec2((0.18-vBind.x)/0.36,(nk-0.05-y)/0.24);if(t8.x>0.&&t8.x<1.&&t8.y>0.&&t8.y<1.){vec3 p8=pow(texture2D(uTee,vec2(t8.x,t8.y*0.664)).rgb,vec3(2.2));cc=mix(cc,p8,smoothstep(0.05,0.16,distance(p8,tee8)));}}
            else{vec2 t8=vec2((vBind.x+0.075)/0.15,(nk-0.13-y)/0.07);if(t8.x>0.&&t8.x<1.&&t8.y>0.&&t8.y<1.){vec3 p8=pow(texture2D(uTee,vec2(t8.x*0.5,0.684+t8.y*0.234)).rgb,vec3(2.2));cc=mix(cc,p8,smoothstep(0.05,0.16,distance(p8,tee8)));}}}}
        if(uCov.w>0.5&&uCov.y<0.5&&y>nk-0.3&&y<nk-0.14&&ax<sh+0.02)cc=uDet*som;
        // some com a sunga que vem pintada no modelo quando ela sobra acima da bermuda (vira pele)
        if(uCasca<0.5&&uCov.y<0.5&&y>wa-0.01&&y<wa+0.07&&max(d0.r,max(d0.g,d0.b))<0.09)cc=uPeleCor;
        // costura aparente na barra e no cós, braguilha e cordão
        if(uCasca>0.5){float ln=0.;
          if(abs(y-(bainha+0.014))<0.0022||abs(y-(wa-0.042))<0.0022)ln=1.;
          if(vBind.z>0.&&ax<0.0035&&y>wa-0.13)ln=1.;
          if(vBind.z>0.&&y>wa-0.034&&y<wa-0.008&&abs(ax-0.014)<0.0035)ln=1.;
          if(uEst>8.5&&y>wa-0.09)ln=0.;
          cc=mix(cc,vec3(0.9),ln*0.7);}
        diffuseColor.rgb=cc;`)};
    at.mat.onBeforeCompile=comp(0);at.matB=new THREE.MeshStandardMaterial({map:texA('pele_'+(o.fem?'f':'m')+'.jpg'),roughness:0.9,metalness:0,skinning:true,side:THREE.DoubleSide});at.matB.onBeforeCompile=comp(1);
    at.matOlho=new THREE.MeshStandardMaterial({map:texA('olho.png'),roughness:0.25,skinning:true});at.UI={uIris:{value:new THREE.Color(0.2,0.1,0.05)},uPalp:{value:9},uPalC:{value:new THREE.Color()},uOlho:{value:new THREE.Vector2(1.6,0.02)}};
    at.matOlho.onBeforeCompile=s=>{Object.assign(s.uniforms,at.UI);   // pinta a íris com a cor de olho escolhida (o branco e a pupila ficam)
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vOy;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOy=position.y;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uIris,uPalC;uniform float uPalp;uniform vec2 uOlho;varying float vOy;').replace('#include <color_fragment>',`#include <color_fragment>
        {vec3 c0=diffuseColor.rgb;float mx=max(c0.r,max(c0.g,c0.b)),mn=min(c0.r,min(c0.g,c0.b));diffuseColor.rgb=mix(c0,uIris*clamp(mx*3.2,0.35,1.7),smoothstep(0.05,0.16,mx-mn));
        float e8=(vOy-uOlho.x)/uOlho.y;if(e8>uPalp)diffuseColor.rgb=e8<uPalp+0.1?uPalC*0.3:uPalC;}   // olhar cansado: a pálpebra desce por cima do olho, com a linha dos cílios na borda
        `)};
    at.matSob=new THREE.MeshStandardMaterial({map:texA('cabelo1.jpg'),roughness:0.8,skinning:true});
    sc.traverse(m=>{if(m.isMesh){const n=m.material.name||'';if(/Eye/.test(n)){m.geometry.computeBoundingBox();const bb=m.geometry.boundingBox;at.UI.uOlho.value.set((bb.min.y+bb.max.y)/2,Math.max(0.001,(bb.max.y-bb.min.y)/2))}
      m.material=/Eye/.test(n)?at.matOlho:/Hair/.test(n)?at.matSob:at.mat;m.frustumCulled=false}});
    // bermuda: uma casca do próprio corpo, afastada da pele (assenta na cintura, segue a anatomia e dobra com o joelho)
    let cm=null;sc.traverse(m=>{if(m.isSkinnedMesh&&m.material===at.mat)cm=m});
    if(cm){const cs=new THREE.SkinnedMesh(cm.geometry,at.matB);cs.position.copy(cm.position);cs.quaternion.copy(cm.quaternion);cs.scale.copy(cm.scale);cm.parent.add(cs);cs.bind(cm.skeleton,cm.bindMatrix);cs.frustumCulled=false;at.casca=cs}}
  const U=at.U,av=new THREE.Color(ex.pele[0]/255,ex.pele[1]/255,ex.pele[2]/255).convertSRGBToLinear(),pl=L(o.pele);
  U.uTint.value.setRGB(pl.r/av.r,pl.g/av.g,pl.b/av.b);U.uPeleCor.value.copy(pl);U.uTron.value.copy(L(WV_TEE[CH.out]?WV_TEE[CH.out][1]:CH.out===3?o.r2:o.r1));U.uTee.value=texA(WV_TEE[CH.out]?'wavee-tee-'+WV_TEE[CH.out][0]+'.png':'wavee-logo.png');U.uPerna.value.copy(L(CH.out===6?o.r2:o.r1));U.uEst.value=CH.out|0;
  {const fg=CH.out>=8?0.026:{0:0.026,1:0.03,2:0.01,3:0.026,6:0.026,7:0.024}[CH.out|0],lm=U.uLm.value;U.uFolga.value=fg||0;U.uBainha.value=lm.y-(lm.y-lm.z)*o.cov[0]*0.98;if(at.casca)at.casca.visible=fg!==undefined}U.uDet.value.copy(L(o.r2));
  U.uCov.value.set(o.cov[0],o.cov[2],o.cov[3],o.fem?1:0);at.UI.uIris.value.copy(L(EYES[CH.eye]?EYES[CH.eye][0]:'#6b4226'));at.UI.uPalp.value=CH.olhar===1?-0.16:9;at.UI.uPalC.value.copy(pl).multiplyScalar(0.78);at.matSob.color.copy(L(o.sob)).multiplyScalar(1.3).lerp(pl,0.32);
  // cabelo e barba, montados na pose parada e depois presos no osso da cabeça
  const G=new THREE.Group(),cb=ex.cabeca,mp=CAB_MAPA[CH.hairS],topoM=1.8101,topoF=1.7666,mh=(n,cor)=>new THREE.MeshStandardMaterial({map:texA(n),color:L(cor).multiplyScalar(1.35),roughness:0.78});
  const poe=(nome,cor,fem)=>{const src=C3.cabelos&&C3.cabelos[nome];if(!src)return;const h=src.clone(true);
    h.traverse(m=>{if(m.isMesh){m.material=mh(m.material.name==='MI_Hair_2'?'cabelo2.jpg':'cabelo1.jpg',cor);m.frustumCulled=false}});
    const bx=new THREE.Box3().setFromObject(h);if(bx.max.y-bx.min.y>5)h.scale.setScalar(0.01);h.position.y=cb.max[1]-(fem?topoF:topoM);G.add(h)};
  // estilos feitos por código (crespos, tranças, dreads, lisos novos) ou, se não for um deles, a malha do pacote
  for(const x of at.cabLixo||[]){x.geometry.dispose();x.material.dispose()}
  {const M=cabMapaCabeca(at,cb);
    CAB_MECHA=MECHAS[CH.mecha]&&MECHAS[CH.mecha][1]?{cor:L(MECHAS[CH.mecha][1]),y:M.C[1]}:null;
    // de gorro: o cabelo escolhido é montado normalmente, amassado por baixo do gorro, e o que passa da barra aparece (os estilos que vêm prontos do pacote ficam rentes)
    if(CH.gorro>0){if(mp&&!cabMonta(G,M,o,cb,mp))cabMonta(G,M,o,cb,'raspado');gorroAchata(G,M);gorroMonta(G,M,CH.gorro|0,0)}
    else if(mp&&!cabMonta(G,M,o,cb,o.fem&&mp==='SimpleParted'?'curto':mp))poe(o.fem&&mp==='Buzzed'?'BuzzedFemale':mp,o.cab,mp==='Buns'||mp==='Long'||(o.fem&&mp==='Buzzed'));
    CAB_MECHA=null;barbaMonta(G,M,o,cb);cabSobrancelha(G,M,o,cb,at);at.cabLixo=[];G.traverse(x=>{if(x.isMesh&&(x.geometry.attributes.aFio||x.userData.gorro))at.cabLixo.push(x)})}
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
