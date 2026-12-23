//# cabelo3d.js · cabelos, barbas, sobrancelhas e gorro feitos por código (CAB_MAPA, cabMonta, cabMat, barbaMonta, gorroMonta).
//# Dono: Tinoco (personalização). Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# Quem chama é montaAtleta, em atleta3d.js.
//# Linhas do cenario.js antigo que vieram pra cá: 641 a 642, 675 a 971.
// estilo de cabelo do jogo (índice em HAIRS) → malha do pacote (Buzzed, SimpleParted, Long, Buns) ou estilo feito por código (cabMonta)
const CAB_MAPA=[null,'raspado','fade','crespo','bp','twists','nago','dreads','curto','medio','longo','ondulado','cacheado','cacheadoL','coque','bpG','dreadsL','box','topete','tras','rabo','puff'];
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
// CAB_MECHA: enquanto o CABELO é montado (não a barba nem a sobrancelha), guarda a cor das mechas e a altura do centro da cabeça; o material lê isto ao nascer
let CAB_MECHA=null;
function cabMat(cor,tipo,o){o=o||{};const mt=new THREE.MeshStandardMaterial({color:cor,roughness:o.rug||0.92,metalness:0,side:THREE.DoubleSide});
  const U={uTipo:{value:tipo},uFq:{value:o.fq||600},uPele:{value:o.pele||new THREE.Color(0.4,0.25,0.18)},uRel:{value:o.rel===undefined?1:o.rel},uMist:{value:o.mist||0},uGr:{value:o.gr||700},
    uTom:{value:new THREE.Vector3(o.t0===undefined?0.55:o.t0,o.t1===undefined?0.9:o.t1,o.luz===undefined?0.006:o.luz)},uOnda:{value:o.onda||0},uBar:{value:new THREE.Vector3().fromArray(o.bar||[0,0,1])},
    uMecha:{value:CAB_MECHA?CAB_MECHA.cor:new THREE.Color(0,0,0)},uMeK:{value:CAB_MECHA?new THREE.Vector2(1,CAB_MECHA.y):new THREE.Vector2(0,0)}};
  if(o.mist){mt.transparent=true;mt.depthWrite=false;mt.polygonOffset=true;mt.polygonOffsetFactor=mt.polygonOffsetUnits=-(o.pof||3)}
  else if(o.desloca){mt.polygonOffset=true;mt.polygonOffsetFactor=mt.polygonOffsetUnits=-o.desloca}
  mt.customProgramCacheKey=()=>'cabeloB3';
  mt.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aFio;varying vec3 vCab;varying vec3 vFio;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCab=position;vFio=aFio;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vCab;varying vec3 vFio;uniform float uTipo,uFq,uRel,uMist,uGr,uOnda;uniform vec3 uPele,uTom,uBar,uMecha;uniform vec2 uMeK;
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
if(uMeK.x>0.01){float me=smoothstep(0.6,0.8,cabN(vec3(vCab.x*70.,vCab.y*14.,vCab.z*70.)))*0.7+smoothstep(uMeK.y-0.05,uMeK.y-0.2,vCab.y)*0.4;diffuseColor.rgb=mix(diffuseColor.rgb,uMecha,clamp(me,0.,1.)*0.75);}   // mechas: riscos claros e pontas queimadas
diffuseColor.rgb=diffuseColor.rgb*(uTom.x+uTom.y*cabA)+uTom.z*cabA*cabA;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);float hx=dFdx(cabA),hy=dFdy(cabA);vec3 R1=cross(dp2,normal),R2=cross(normal,dp1);float det=dot(dp1,R1);
normal=normalize(abs(det)*normal-0.008*uRel*cabRl*sign(det)*(hx*R1+hy*R2));
totalEmissiveRadiance+=(diffuseColor.rgb*0.45+0.004)*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2);}`)};
  return mt}
// ----- gorrinho de crochê da Wavee (CH.gorro: 1 azul, 2 espiral): uma casca grossa por cima da cabeça, com as carreiras do crochê em relevo e a barra mais cheia.
// A textura é desenhada aqui mesmo: u dá a volta na cabeça (a frente fica na emenda), v vai do topo (0) até a barra (1).
const _texGorro={};
function texGorro(tipo){if(_texGorro[tipo])return _texGorro[tipo];const W=1024,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),AZ='#1238c9',CR='#e9e6da';
  if(tipo===2){for(let py=0;py<H;py+=2)for(let px=0;px<W;px+=2){const g=((px/W*5+py/H*1.1)%1+1)%1;x.fillStyle=g<0.5?AZ:CR;x.fillRect(px,py,2,2)}}
  else{x.fillStyle=AZ;x.fillRect(0,0,W,H)}
  const NR=20,hr=H/NR;
  for(let r=0;r<NR;r++){const y=r*hr,np=Math.round(18+70*Math.sin((r+0.6)/NR*1.5708)),wp=W/np;
    x.fillStyle='rgba(0,0,0,.34)';x.fillRect(0,y,W,hr*0.22);
    x.strokeStyle='rgba(255,255,255,.2)';x.lineWidth=2;x.beginPath();
    for(let i=0;i<np;i++){const x0=i*wp+(r%2)*wp/2;x.moveTo(x0+wp*0.15,y+hr*0.35);x.lineTo(x0+wp*0.5,y+hr*0.9);x.lineTo(x0+wp*0.85,y+hr*0.35)}
    x.stroke();x.fillStyle='rgba(0,0,0,.16)';for(let i=0;i<np;i++)x.fillRect(i*wp+(r%2)*wp/2,y+hr*0.3,wp*0.12,hr*0.7)}
  const fonte="400 46px 'Permanent Marker','Comic Sans MS',cursive";
  x.fillStyle='#f4f2ea';x.font=fonte;x.textAlign='center';x.textBaseline='middle';for(const px of[0,W])x.fillText('wavee',px,H*0.8);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.flipY=false;t.wrapS=THREE.RepeatWrapping;t.anisotropy=8;
  if(!document.fonts||document.fonts.check(fonte))_texGorro[tipo]=t;   // só guarda depois que a letra do bordado carregou
  return t}
// forma do gorro: uma cúpula assentada no crânio, com a barra lisa (mais alta na testa, mais baixa na nuca) e virada pra dentro no fim
function gorroGeo(M,folga){const NA=96,NR=80,W=NA+1,pos=new Float32Array(W*(NR+1)*3),uv=new Float32Array(W*(NR+1)*2),idx=[],C=M.C,d=[0,0,0,0,0];
  for(let a=0;a<=NA;a++){const an=a/NA*Math.PI*2,yL=0.18-0.17*(1-Math.cos(an))/2,tL=Math.acos(yL);
    for(let r=0;r<=NR;r++){const k=r*W+a,yy=Math.cos(tL*r/NR),e=yy-yL;cabDir(an,yy,d);
      const R=M.R(d[0],d[1],d[2])+0.0125+(folga||0)+0.002*Math.sin(r/NR*20*6.2832)+0.005*(1-cabS(0,0.1,e))-(r===NR?0.012:0);
      pos[k*3]=C[0]+d[0]*R;pos[k*3+1]=C[1]+d[1]*R;pos[k*3+2]=C[2]+d[2]*R;uv[k*2]=a/NA;uv[k*2+1]=r/NR}}
  for(let r=0;r<NR;r++)for(let a=0;a<NA;a++){const p=r*W+a,q=p+W;idx.push(p,q,p+1,p+1,q,q+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const nn=g.attributes.normal.array;for(let r=0;r<=NR;r++){const p=r*W*3,q=p+NA*3;for(let k=0;k<3;k++){const m=(nn[p+k]+nn[q+k])/2;nn[p+k]=nn[q+k]=m}}
  return g}
// de gorro, o cabelo fica amassado por baixo dele: todo ponto do cabelo acima da barra é trazido pra dentro do gorro; o que está abaixo da barra continua solto
function gorroAchata(G,M){const C=M.C;G.traverse(m=>{if(!m.isMesh||!m.geometry.attributes.aFio)return;const p=m.geometry.attributes.position;
  for(let i=0;i<p.count;i++){const dx=p.getX(i)-C[0],dy=p.getY(i)-C[1],dz=p.getZ(i)-C[2],r=Math.hypot(dx,dy,dz)||1,ux=dx/r,uy=dy/r,uz=dz/r;
    const yL=0.18-0.17*(1-uz/Math.max(0.001,Math.hypot(ux,uz)))/2,k=cabS(yL-0.06,yL+0.03,uy);if(k<=0)continue;
    const alvo=Math.min(r,M.R(ux,uy,uz)+0.008),nr=r+(alvo-r)*k;p.setXYZ(i,C[0]+ux*nr,C[1]+uy*nr,C[2]+uz*nr)}
  p.needsUpdate=true})}
function gorroMonta(G,M,tipo,folga){
  const tx=texGorro(tipo),m=new THREE.Mesh(gorroGeo(M,folga),new THREE.MeshStandardMaterial({map:tx,bumpMap:tx,bumpScale:0.004,roughness:0.95,metalness:0,side:THREE.DoubleSide}));
  m.frustumCulled=false;m.userData.gorro=true;G.add(m)}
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
