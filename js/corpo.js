// Corpo do surfista: silhueta humana de perfil (tronco, pescoço, pernas, braços, mãos e pés),
// roupas por cima do corpo, pose animada e drawSurfer().
// Cada parte é um contorno anatômico suave (pontos de referência + curvas). As partes de pele
// são unidas numa silhueta só (contorna tudo, depois preenche), sem costura entre as partes.

// Ajudantes globais (usados também por quem quiser desenhar formas unidas)
function lerpP(a,b,k){return{x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k}}
function taper(a,b,r1,r2){const g=Math.atan2(b.y-a.y,b.x-a.x),h=Math.PI/2;ctx.moveTo(a.x+Math.cos(g+h)*r1,a.y+Math.sin(g+h)*r1);ctx.arc(a.x,a.y,r1,g+h,g-h);ctx.arc(b.x,b.y,r2,g-h,g+h);ctx.closePath()}
// união de formas: contorno de todas, depois preenchimento (sem costuras internas)
function blob(fs,col,ow=3.2){ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle=OUT;ctx.lineWidth=ow;for(const f of fs){ctx.beginPath();f();ctx.stroke()}ctx.fillStyle=col;for(const f of fs){ctx.beginPath();f();ctx.fill()}}

// O resto fica fechado aqui dentro para não colidir com nomes de outros arquivos.
const CORPO=(()=>{
// ---------- utilidades de vetor e desenho
const v2=(x,y)=>({x,y});
const vAdd=(a,b)=>({x:a.x+b.x,y:a.y+b.y}),vSub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),vMul=(a,k)=>({x:a.x*k,y:a.y*k});
const vLen=a=>Math.hypot(a.x,a.y),vNrm=a=>{const l=vLen(a)||1;return{x:a.x/l,y:a.y/l}};
// união com sombreado (luz de cima/frente): preenche o tom escuro e por cima a cor deslocada pra luz
function celBlob(fs,col,dark,ow=3.2,off=1.5){
  blob(fs,dark,ow);
  ctx.save();ctx.beginPath();for(const f of fs)f();ctx.clip();
  ctx.translate(off*0.55,-off);ctx.fillStyle=col;ctx.beginPath();for(const f of fs)f();ctx.fill();
  ctx.restore();
}
function clipTo(fs,draw){ctx.save();ctx.beginPath();for(const f of fs)f();ctx.clip();draw();ctx.restore()}
function polyArea(p){let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q.x*r.y-r.x*q.y}return a}
// curva fechada suave pelos pontos médios (ponto repetido vira canto); orientação sempre igual
function smoothShape(pts){
  if(polyArea(pts)<0)pts=pts.slice().reverse();
  return()=>{const n=pts.length,m=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
    const s=m(pts[n-1],pts[0]);ctx.moveTo(s.x,s.y);
    for(let i=0;i<n;i++){const a=pts[i],e=m(a,pts[(i+1)%n]);ctx.quadraticCurveTo(a.x,a.y,e.x,e.y)}ctx.closePath()};
}
function polyFn(p){return()=>{ctx.moveTo(p[0].x,p[0].y);for(let i=1;i<p.length;i++)ctx.lineTo(p[i].x,p[i].y);ctx.closePath()}}
function fillPoly(p,col){ctx.fillStyle=col;ctx.beginPath();polyFn(p)();ctx.fill()}
function line(a,b,col,w){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
function curve(a,c,b,col,w){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(c.x,c.y,b.x,b.y);ctx.stroke()}
function polyline(ps,col,w,dash){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';if(dash)ctx.setLineDash(dash);ctx.beginPath();ps.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();if(dash)ctx.setLineDash([])}
// como shade(), mas aceita também 'rgb(...)'
function tone(c,a){if(c[0]==='#')return shade(c,a);const[r,g,b]=c.match(/[\d.]+/g).map(Number),m=a<0?0:255,k=Math.abs(a);return'rgb('+Math.round(r+(m-r)*k)+','+Math.round(g+(m-g)*k)+','+Math.round(b+(m-b)*k)+')'}
// spline Catmull-Rom 1D por nós [u,v]
function crv(k,u){
  const n=k.length;if(u<=k[0][0])return k[0][1];if(u>=k[n-1][0])return k[n-1][1];
  let i=0;while(i<n-2&&u>k[i+1][0])i++;
  const p0=k[Math.max(0,i-1)][1],p1=k[i][1],p2=k[i+1][1],p3=k[Math.min(n-1,i+2)][1];
  const t=(u-k[i][0])/(k[i+1][0]-k[i][0]),t2=t*t,t3=t2*t;
  return 0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3);
}
// interpolação linear de largura numa lista [[s,w],...]
function wAt(l,s){if(s<=l[0][0])return l[0][1];for(let i=1;i<l.length;i++)if(s<=l[i][0]){const a=l[i-1],b=l[i];return a[1]+(b[1]-a[1])*(s-a[0])/(b[0]-a[0])}return l[l.length-1][1]}

// ---------- membros: eixo A-B-C, s=0..1 no primeiro osso, 1..2 no segundo.
// lado +1 = fora da dobra (frente do joelho / ponta do cotovelo), -1 = dentro.
function limbRig(A,B,C,auto){
  const d1=vNrm(vSub(B,A)),d2=vNrm(vSub(C,B));
  let n1=v2(d1.y,-d1.x),n2=v2(d2.y,-d2.x);
  if(auto){const o=vSub(B,lerpP(A,C,0.5));if(n1.x*o.x+n1.y*o.y<0){n1=vMul(n1,-1);n2=vMul(n2,-1)}}
  let bis=vAdd(n1,n2);bis=vLen(bis)<0.2?n1:vNrm(bis);
  const L1=vLen(vSub(B,A)),L2=vLen(vSub(C,B));
  const axis=s=>s<=1?vAdd(A,vMul(d1,s*L1)):vAdd(B,vMul(d2,(s-1)*L2));
  const nor=s=>Math.abs(s-1)<1e-6?bis:s<1?n1:n2;
  const at=(s,side,w)=>vAdd(axis(s),vMul(nor(s),side*w));
  return{A,B,C,d1,d2,n1,n2,bis,L1,L2,axis,nor,at};
}
// contorno do trecho [s0,s1] com folga ex(s) (roupa); hem = barra cortada reta na ponta s1
function limbPts(R,F,Bk,s0,s1,ex,hem){
  ex=ex||(()=>0);
  const pick=l=>[[s0,wAt(l,s0)],...l.filter(p=>p[0]>s0+1e-3&&p[0]<s1-1e-3),[s1,wAt(l,s1)]];
  const out=pick(F).map(([s,w])=>R.at(s,1,w+ex(s)));
  const back=pick(Bk).map(([s,w])=>R.at(s,-1,w+ex(s))).reverse();
  if(hem){out.push(out[out.length-1]);back.unshift(back[0])}
  return[...out,...back];
}
// faixa transversal do membro entre sa e sb (barra dobrada, joelheira, punho...)
function bandPts(R,F,Bk,sa,sb,ex){ex=ex||0;return[R.at(sa,1,wAt(F,sa)+ex),R.at(sb,1,wAt(F,sb)+ex),R.at(sb,-1,wAt(Bk,sb)+ex),R.at(sa,-1,wAt(Bk,sa)+ex)]}

// pé descalço de perfil: f = ponto da sola, dir = direção da prancha
function footFrame(f,dir,up,k){const dn=vMul(up,-1);return(x,y)=>vAdd(f,vAdd(vMul(dir,(x-2)*k),vMul(dn,(y-2.9)*k)))}
function footPts(P){return[P(1.5,-3.4),P(2.4,-1.0),P(4.9,0.4),P(7.4,1.1),P(8.9,1.75),P(9.2,2.55),P(7.6,2.95),P(5.2,2.95),P(2.6,2.6),P(-0.6,2.95),P(-2.4,2.8),P(-3.25,1.6),P(-2.9,-0.5),P(-1.8,-3.4)]}
// mão: palma, dedos levemente fechados e polegar pra cima
function handFrame(C,d,k){let th=v2(d.y,-d.x);if(th.y>0||(Math.abs(th.y)<0.15&&th.x<0))th=vMul(th,-1);return(x,y)=>vAdd(C,vAdd(vMul(d,x*k),vMul(th,-y*k)))}
function handPts(P){return[P(-0.9,1.75),P(2.8,2.15),P(5.3,2.05),P(6.9,1.3),P(7.4,0),P(6.7,-0.95),P(5.1,-1.2),P(4.8,-2.5),P(3.7,-3.25),P(2.2,-2.6),P(0.6,-1.95),P(-0.9,-1.75)]}

// ---------- tronco de perfil: u=0 no quadril, 1 na base do pescoço; v + frente / - costas
function torsoRig(hip,ta,TL,o){
  const up=v2(Math.sin(ta),-Math.cos(ta)),fw=v2(Math.cos(ta),Math.sin(ta));
  const P=(u,v)=>v2(hip.x+up.x*u*TL+fw.x*v,hip.y+up.y*u*TL+fw.y*v);
  const D=o.D,fit=o.fit,bel=o.belly,thin=o.thin,gl=o.glute,bu=o.bust||0;
  // feminino (categoria 'f'): lombar mais curva, quadril/glúteo um pouco maior, peito com busto discreto (bu)
  const back=o.fem?[[-0.25,-2.5],[-0.13,-6.6*gl],[0.03,-6.4*gl],[0.2,-4.7],[0.36,-4.1-bel*0.7],[0.56,-4.9-fit*0.3],[0.75,-5.6-fit*0.6],[0.9,-5.1-fit*0.4],[1.0,-3.5-fit*0.3],[1.05,-2.6]].map(([u,v])=>[u,v*D]):[[-0.25,-2.4],[-0.13,-6.3*gl],[0.03,-6.1*gl],[0.2,-5.0],[0.36,-4.6-bel*0.7],[0.56,-5.3-fit*0.3],[0.75,-6.1-fit*0.8],[0.9,-5.6-fit*0.5],[1.0,-3.8-fit*0.3],[1.05,-2.8]].map(([u,v])=>[u,v*D]);
  const front=o.fem?[[-0.25,0.4],[-0.13,3.4],[0.03,4.9+bel*2.6],[0.18,4.6+bel*5.8],[0.34,4.0-thin*0.4+bel*6.6],[0.48,4.3-thin*0.4+bel*5.2],
    [0.56,4.7+bu*0.3+bel*4],[0.64,5.0+bu+bel*3],[0.72,5.3+bu*0.8+bel*2],[0.8,5.3+fit*0.4+bu*0.2+bel*1],[0.88,4.8+fit*0.5+bel*0.6],[0.96,3.5+fit*0.2],[1.04,2.3]].map(([u,v])=>[u,v*D]):[[-0.25,0.4],[-0.13,3.3],[0.03,4.8+bel*2.6],[0.18,4.9+bel*5.8],[0.34,4.5-fit*0.35-thin*0.4+bel*6.8],[0.5,4.8-thin*0.5+bel*5],[0.64,5.6+fit*1.1+bel*3],[0.76,6.1+fit*1.5+bel*1.8-thin*0.3],[0.88,5.4+fit*0.8+bel*0.6],[0.96,3.7+fit*0.3],[1.04,2.4]].map(([u,v])=>[u,v*D]);
  const B=u=>crv(back,u),F=u=>crv(front,u);
  // contorno entre u0 e u1 com folga ex (roupa); cut0/cut1 = barra reta
  const pts=(u0,u1,ex,cut0,cut1)=>{ex=ex||0;const st=0.035,bk=[],fr=[];
    for(let u=u0;u<u1;u+=st){bk.push(P(u,B(u)-ex));fr.push(P(u,F(u)+ex))}
    bk.push(P(u1,B(u1)-ex));fr.push(P(u1,F(u1)+ex));fr.reverse();
    if(cut1){bk.push(bk[bk.length-1]);fr.unshift(fr[0])}
    if(cut0){fr.push(fr[fr.length-1]);bk.unshift(bk[0])}
    return[...bk,...fr]};
  return{P,B,F,up,fw,pts};
}

// ---------- o surfista (de perfil, olhando pra +x)
function rider(crouch,lean,turn,armsUp,feet){
  const hs=HEIGHTS[CH.h][1],[,lm,tw,belly]=BODIES[CH.body];
  const fem=CH.genero==='f';                         // categoria feminina: silhueta atlética feminina
  const bt=CH.body,fit=([0,0,0,1,1.8,0,0][bt]||0)*(fem?0.65:1),thin=bt===0?1:bt===1?0.45:0;
  const bust=fem?1.25+belly*0.9-thin*0.45+(bt===3||bt===4?0.15:0):0;
  const m=Math.pow(lm,1.15),j=0.78+0.22*lm;                 // massa dos membros / articulações
  const wk=Math.pow(hs,0.35);                        // mais alto = um pouco mais largo
  const sk=SKINS[CH.skin][0],skD=tone(sk,-0.12),skB=tone(sk,-0.2),skBD=tone(sk,-0.3),ln=tone(sk,-0.32),lnB=tone(sk,-0.4);
  // cores muito escuras ficam um pouco mais claras para os detalhes aparecerem
  const lift=c=>{const n=parseInt(c.slice(1),16),l=(0.3*(n>>16)+0.59*(n>>8&255)+0.11*(n&255))/255;return l<0.2?tone(c,0.13*(1-l/0.2)):c};
  // boneco 2D de reserva: a boardshort da Wavee (modelo 8) usa o corte da bermuda clássica, em preto e branco
  const wv8=CH.out>=8,c1=lift(wv8?'#16181d':CLOTH[CH.c1][0]),c2=lift(wv8?'#f4f1ea':CLOTH[CH.c2][0]);
  const O=wv8?0:CH.out,slv=COVER[O][3];
  const sepTop=O===3||O===6;
  const shortsC=sepTop?c2:c1,shortsD=sepTop?c1:c2,topC=c1;
  const hasShorts=O<4||O===6,suitLegs=O===4||O===5,hasTop=O>=3,suit=O>=4;
  const OW=2.9,dk=c=>tone(c,-0.2);

  // proporções
  const L1=16*hs,L2=15*hs,TL=25*hs,UA=11.2*hs,FA=10*hs;
  const fk=Math.pow(hs,0.6)*(0.92+0.08*lm);
  const [fb,ff]=feet;
  const dir=vNrm(vSub(ff,fb)),up=v2(dir.y,-dir.x);
  const ankAt=f=>vAdd(f,vAdd(vMul(dir,-2*fk),vMul(up,2.9*fk)));
  const ankB=ankAt(fb),ankF=ankAt(ff);
  // quadril no meio dos pés, mais baixo quanto mais agachado
  const mid=lerpP(ankB,ankF,0.5);
  const hip=v2(mid.x+lean*5-1.2,mid.y-((L1+L2)*0.88-crouch*0.8));
  for(let i=0;i<4;i++){const e=Math.max(vLen(vSub(ankB,v2(hip.x-1.4,hip.y))),vLen(vSub(ankF,v2(hip.x+0.8,hip.y))))-(L1+L2)*0.985;if(e>0)hip.y+=e*1.05}
  const ta=clamp(0.36+crouch*0.028+lean*0.55,-0.35,1.2);
  const D=1.1*Math.pow(tw,0.9)*wk;
  const T=torsoRig(hip,ta,TL,{D,fit,belly,thin,glute:(1+belly*0.15+fit*0.06)*(fem?1.06:1),fem,bust});

  // pernas (joelhos sempre pra frente)
  const knee=(h,a)=>{const k1=ik(h,a,L1,L2,1),k2=ik(h,a,L1,L2,-1);return k1.x>k2.x?k1:k2};
  const hipB=v2(hip.x-1.4,hip.y-0.4),hipF=v2(hip.x+0.8,hip.y);
  const RLb=limbRig(hipB,knee(hipB,ankB),ankB),RLf=limbRig(hipF,knee(hipF,ankF),ankF);
  const lw=m*wk,hq=fem?1.08:1,cf=fem?0.93:1,jf=fem?0.94:1;   // feminino: coxa/quadril um pouco mais cheios, panturrilha e tornozelo mais finos
  const LF=[[-0.18,5.6*lw*hq],[0.08,6.1*lw*hq],[0.45,5.5*lw],[0.82,4.1*lw],[1,3.7*j*jf],[1.14,3.3*j*jf],[1.5,2.6*j*cf],[1.86,2.0*j*jf],[2.02,2.0*j*jf]];
  const LB=[[-0.18,4.6*lw*hq*(fem?1.04:1)],[0.08,5.4*lw*hq],[0.45,5.2*lw],[0.82,4.0*lw],[1,2.6*j*jf],[1.12,3.9*lw*cf],[1.3,4.4*lw*cf],[1.56,3.0*lw*cf],[1.86,1.8*j*jf],[2.02,1.9*j*jf]];

  // braços: mão de trás e da frente equilibrando
  const sh=T.P(0.84,-0.9*wk),shB=T.P(0.85,-0.3*wk);
  const sw=Math.sin(t*2.2),reach=UA+FA;
  let fh,bh;
  if(armsUp){fh=v2(sh.x+reach*0.35+sw*2,sh.y-reach*0.78);bh=v2(shB.x-reach*0.5-sw*2,shB.y-reach*0.7)}
  else{fh=v2(sh.x+reach*0.74+turn*2,sh.y+reach*0.46+turn*3+lean*6-sw*1.2);
       bh=v2(shB.x-reach*0.72-turn*3,shB.y+reach*0.46-lean*5+turn*2+sw*1.2)}
  const elbow=(s,h,pick)=>pick(ik(s,h,UA,FA,1),ik(s,h,UA,FA,-1));
  const lower=(a,b)=>a.y>b.y?a:b;
  const fe=elbow(sh,fh,armsUp?(a,b)=>a.x>b.x?a:b:lower),be=elbow(shB,bh,armsUp?(a,b)=>a.x<b.x?a:b:lower);
  const wrist=(e,h)=>lerpP(e,h,Math.min(1,FA/Math.max(0.01,vLen(vSub(h,e)))));
  const RAf=limbRig(sh,fe,wrist(fe,fh),true),RAb=limbRig(shB,be,wrist(be,bh),true);
  const aw=m*wk*(fem?0.9:1),dl=1+fit*(fem?0.06:0.12);
  const AO=[[-0.12,3.6*aw*dl],[0.04,4.7*aw*dl],[0.4,3.7*aw],[0.78,3.2*aw],[1,2.5*j],[1.2,3.0*aw],[1.6,2.3*aw],[1.97,1.75*j]];
  const AI=[[-0.12,3.4*aw*dl],[0.04,4.3*aw*dl],[0.25,3.4*aw],[0.6,3.5*aw+fit*0.4],[0.88,2.7*aw],[1,1.9*j],[1.15,2.8*aw],[1.55,2.1*aw],[1.97,1.6*j]];
  const armPts=(R,s1,ex,hem)=>[vAdd(R.A,vMul(R.d1,-3.9*aw*dl-(ex||0))),...limbPts(R,AO,AI,-0.12,s1,ex?()=>ex:null,hem)];
  const hk=(0.9+0.1*lm)*Math.pow(hs,0.4);

  // cabeça e pescoço
  const hsc=1+(hs-1)*0.35;
  const nb=T.P(0.99,-0.6*wk),na=ta*0.45,nUp=v2(Math.sin(na),-Math.cos(na));
  const att=vAdd(nb,vMul(nUp,5.2*hs));
  const hr=clamp((ta-0.4)*0.3+lean*0.12,-0.4,0.5);
  const cr=Math.cos(hr)*hsc,sr=Math.sin(hr)*hsc;
  const Hl=(x,y)=>v2(x*cr-y*sr,x*sr+y*cr);
  const hd=vSub(att,Hl(-0.8,8.4));
  const H=(x,y)=>vAdd(hd,Hl(x,y));
  const nk=(0.85+0.2*lm+fit*0.06)*(fem?0.88:1);
  const nBk=T.P(0.91,-5.0*nk*wk),nFr=T.P(0.93,3.8*nk*wk),hBk=H(-5.4*nk,4.2),hFr=H(3.0*nk+0.5,8.7);
  const neckF=smoothShape([nBk,nFr,vAdd(lerpP(nFr,hFr,0.5),vMul(T.fw,-0.3)),hFr,H(-1,9.4),hBk,vAdd(lerpP(nBk,hBk,0.5),vMul(T.fw,0.6))]);

  // ---------- formas de pele
  const torsoF=smoothShape(T.pts(-0.25,1.05,0));
  const legBF=smoothShape(limbPts(RLb,LF,LB,-0.18,2.02)),legFF=smoothShape(limbPts(RLf,LF,LB,-0.18,2.02));
  const fPb=footFrame(fb,dir,up,fk),fPf=footFrame(ff,dir,up,fk);
  const footBF=smoothShape(footPts(fPb)),footFF=smoothShape(footPts(fPf));
  const hPb=handFrame(RAb.C,RAb.d2,hk),hPf=handFrame(RAf.C,RAf.d2,hk);
  const armBF=smoothShape(armPts(RAb,1.98)),armFF=smoothShape(armPts(RAf,1.98));
  const handBF=smoothShape(handPts(hPb)),handFF=smoothShape(handPts(hPf));

  // ---------- roupas: geometria
  const hemS=[1.0,1.32,0.64,1.0,1.9,1.9,0.98][O];
  const slack=O===1?(s=>1.6+1.6*Math.max(0,s)):O===2?(()=>0.55):(s=>1.0+0.4*Math.max(0,s));
  const seatEx=O===1?1.9:O===2?0.7:1.1;
  const wu=0.16-belly*0.04;                        // altura do cós
  const shortsLeg=(R,full)=>smoothShape(limbPts(R,LF,LB,-0.18,hemS,full?(s=>slack(s)+Math.max(0,0.35-s)*5):slack,true));
  const seatF=smoothShape(T.pts(-0.22,wu,seatEx,false,true));
  const suitLeg=R=>smoothShape(limbPts(R,LF,LB,-0.18,1.9,()=>0.45,true));
  const topU0=O===3?0.07:O===6?0.06:-0.27,topEx=O===3?0.35:0.55;
  const topF=smoothShape(T.pts(topU0,1.05,topEx,topU0>0,false));
  const collarF=smoothShape([vAdd(nBk,vMul(T.fw,-0.8)),vAdd(nFr,vMul(T.fw,0.8)),lerpP(nFr,hFr,0.35),lerpP(nBk,hBk,0.38)]);
  const sleeveS=slv*2;
  const sleeve=(R,ex)=>smoothShape(armPts(R,sleeveS,ex,true));

  // sombra que a barra da roupa joga na pele
  const hemShadow=(R,F,Bk,s,skinF,len)=>clipTo([skinF],()=>fillPoly(bandPts(R,F,Bk,s,s+len,3),'rgba(40,15,0,.22)'));
  // barra dobrada + pesponto
  const hemFold=(R,F,Bk,s,shapeF,col,ex,len)=>clipTo([shapeF],()=>{
    fillPoly(bandPts(R,F,Bk,s-len,s+0.1,ex+3),tone(col,-0.22));
    const a=R.at(s-len-0.05,1,wAt(F,s)+ex+3),b=R.at(s-len-0.05,-1,wAt(Bk,s)+ex+3);
    ctx.setLineDash([1.1,1.1]);line(a,b,tone(col,0.3),0.55);ctx.setLineDash([])});

  // ===== 1. braço de trás
  celBlob([armBF,handBF],skB,skBD,OW);
  if(slv>0){const f=sleeve(RAb,0.5),col=dk(topC);hemShadow(RAb,AO,AI,sleeveS,armBF,0.1);blob([f],col,OW*0.85);hemFold(RAb,AO,AI,sleeveS,f,col,0.5,0.1)}

  // ===== 2. perna de trás
  celBlob([legBF,footBF],skB,skBD,OW);
  curve(fPb(7.3,1.6),fPb(7.6,2.2),fPb(7.4,2.7),lnB,0.6);
  if(suitLegs){const f=suitLeg(RLb);blob([f],dk(topC),OW*0.85);
    clipTo([f],()=>{fillPoly(bandPts(RLb,LF,LB,0.84,1.22,4),tone(topC,-0.36));fillPoly(bandPts(RLb,LF,LB,1.78,1.95,4),dk(c2))})}
  if(hasShorts){const col=dk(shortsC);hemShadow(RLb,LF,LB,hemS,legBF,0.16);const f=shortsLeg(RLb,true);blob([f],col,OW*0.85);
    if(O===1)clipTo([f],()=>pattern90(dk(shortsD),hip,ta,0.75));
    hemFold(RLb,LF,LB,hemS,f,col,slack(hemS),0.12)}

  // ===== 3. corpo: tronco + pescoço + perna e pé da frente (uma silhueta só)
  celBlob([torsoF,neckF,legFF,footFF],sk,skD,OW);
  curve(fPf(7.3,1.6),fPf(7.6,2.2),fPf(7.4,2.7),ln,0.6);            // dedão
  curve(fPf(0.2,-0.5),fPf(0.9,0.0),fPf(0.3,0.5),ln,0.55);           // tornozelo
  if(hemS<1.05&&!suitLegs){// joelho
    const kc=RLf.at(1,1,0.9*j);curve(vAdd(kc,vMul(RLf.d1,-1.5)),vAdd(kc,vMul(RLf.bis,-1)),vAdd(kc,vMul(RLf.d2,1.6)),ln,0.6)}
  if(!hasTop){// definição do corpo sem camisa
    const P=T.P,F=T.F;
    curve(P(0.955,0.4*D),P(0.975,2.2*D),P(0.94,3.4*D),ln,0.7);                   // clavícula
    const pe=0.6+belly*0.02;if(!fem)curve(P(pe,F(pe)-0.2),P(pe-0.02,(2.6-fit*0.2)*D),P(0.73,(0.3-fit*0.3)*D),ln,0.6+fit*0.25+belly*0.25); // peitoral
    if(fit){for(let i=0;i<3;i++){const u=0.5-i*0.1,x=F(u);curve(P(u,x-0.3),P(u-0.012,x-1.2),P(u,x-2.0),ln,0.65)}   // abdômen
      curve(P(0.44,1.2*D),P(0.28,1.8*D),P(wu+0.03,F(wu+0.03)-1.4),ln,0.7);                                         // oblíquo
      curve(P(0.78,-4.3*D),P(0.64,-4.2*D),P(0.54,-3.3*D),ln,0.55)}                                                 // escápula
    if(thin&&!fem)for(let i=0;i<3;i++){const u=0.6-i*0.065;curve(P(u,1.2*D),P(u-0.02,2.6*D),P(u-0.01,F(u-0.01)-0.6),ln,0.5)}  // costelas
    if(belly){const u=wu+0.06;curve(P(u+0.08,F(u+0.08)-5),P(u-0.01,F(u)-2.5),P(u,F(u)-0.3),ln,0.7)}                     // dobra da barriga
    const ub=0.3+belly*0.02,nv=P(ub,F(ub)-1);ctx.fillStyle=ln;ctx.beginPath();ctx.ellipse(nv.x,nv.y,0.45,0.8,ta,0,7);ctx.fill(); // umbigo
  }

  // ===== 4. long john: perna da frente (desenhada junto com o tronco do long john, numa peça só)
  const suitLegF=suitLegs?suitLeg(RLf):null;
  const suitLegDetail=()=>clipTo([suitLegF],()=>{const kp=bandPts(RLf,LF,LB,0.84,1.22,4);fillPoly(kp,tone(topC,-0.18));
      ctx.strokeStyle=tone(topC,-0.42);ctx.lineWidth=0.6;ctx.beginPath();polyFn(kp)();ctx.stroke();
      fillPoly(bandPts(RLf,LF,LB,1.78,1.95,4),c2);
      polyline([RLf.axis(0.1),RLf.axis(0.84),RLf.axis(1.22),RLf.axis(1.78)],tone(topC,0.3),0.6,[1.2,1])});

  // ===== 5. bermuda (assento + perna da frente)
  if(hasShorts){
    hemShadow(RLf,LF,LB,hemS,legFF,0.16);
    const legF=shortsLeg(RLf),fs=[seatF,legF];
    celBlob(fs,shortsC,tone(shortsC,-0.12),OW*0.85,1.3);
    clipTo(fs,()=>{
      if(O===1)pattern90(shortsD,hip,ta,1);
      // costura lateral (com listra nos modelos clássico / lycra / jaqueta)
      const top=T.P(wu-0.02,-0.6),a=RLf.axis(0.05),b=RLf.axis(Math.min(hemS,1)),c=RLf.axis(hemS);
      const seam=()=>{ctx.beginPath();ctx.moveTo(top.x,top.y);ctx.quadraticCurveTo(a.x,a.y,b.x,b.y);if(hemS>1)ctx.lineTo(c.x,c.y)};
      if(O===0||O===3||O===6){ctx.strokeStyle=shortsD;ctx.lineWidth=2.4;ctx.lineCap='butt';seam();ctx.stroke()}
      ctx.setLineDash([1.1,1]);ctx.strokeStyle=tone(shortsC,O===1?0.5:-0.35);ctx.lineWidth=0.6;seam();ctx.stroke();ctx.setLineDash([]);
      if(O===2){// fenda lateral e logo
        const h=RLf.axis(hemS),q=RLf.axis(hemS-0.13);fillPoly([vAdd(h,vMul(RLf.n1,1.1)),q,vAdd(h,vMul(RLf.n1,-1.1))],tone(shortsC,-0.45));
        const lg=RLf.at(0.36,1,wAt(LF,0.36)-1.5);ctx.fillStyle=shortsD;ctx.beginPath();ctx.ellipse(lg.x,lg.y,1.5,0.85,Math.atan2(RLf.d1.y,RLf.d1.x),0,7);ctx.fill()}
      if(O===0){// etiqueta perto da barra
        const lg=RLf.at(hemS-0.26,1,wAt(LF,hemS-0.26)-0.4);ctx.save();ctx.translate(lg.x,lg.y);ctx.rotate(Math.atan2(RLf.d1.y,RLf.d1.x));ctx.fillStyle=shortsD;ctx.fillRect(-1.2,-1.6,2.4,1.8);ctx.restore()}
      // dobras do tecido
      curve(RLf.at(0.1,1,wAt(LF,0.1)+0.4),RLf.at(0.2,1,2),RLf.at(0.34,1,1.2),tone(shortsC,-0.3),0.6);
      if(O===1){curve(RLf.at(0.78,-1,2.4),RLf.at(0.92,-1,0.6),RLf.at(1.06,-1,1.8),tone(shortsC,-0.4),0.7);curve(RLf.at(0.55,1,3),RLf.at(0.7,1,1),RLf.at(0.86,1,2.6),tone(shortsC,-0.35),0.6)}
      // cós
      clipTo([seatF],()=>{const b0=T.B(wu)-seatEx-2,f0=T.F(wu)+seatEx+2,wb=[T.P(wu+0.02,b0),T.P(wu+0.02,f0),T.P(wu-0.07,f0),T.P(wu-0.07,b0)];
        fillPoly(wb,O===1?shortsD:tone(shortsC,-0.18));line(wb[3],wb[2],tone(shortsC,-0.45),0.6)});
      // braguilha
      curve(T.P(wu-0.07,T.F(wu-0.07)+seatEx-0.6),T.P(wu-0.14,T.F(wu-0.14)+seatEx-1.6),T.P(wu-0.22,T.F(wu-0.22)+seatEx-0.4),tone(shortsC,-0.45),0.65);
    });
    hemFold(RLf,LF,LB,hemS,legF,shortsC,slack(hemS),0.12);
    if(O!==6&&O!==3){// cordão pendurado
      const kn=T.P(wu-0.035,T.F(wu-0.035)+seatEx-0.9),s1=Math.sin(t*3)*0.4,cc=O===1?'#f4f1ea':shortsD;
      for(const[dx,len]of[[-0.6,4.6],[1.4,3.6]]){const e=vAdd(kn,vAdd(vMul(T.fw,0.6+dx+s1),vMul(T.up,-len))),c=vAdd(kn,vAdd(vMul(T.fw,0.9+dx*0.6),vMul(T.up,-len*0.45)));
        curve(kn,c,e,tone(cc,-0.4),1.0);curve(kn,c,e,cc,0.5);ctx.fillStyle=tone(cc,-0.4);ctx.beginPath();ctx.arc(e.x,e.y,0.55,0,7);ctx.fill()}}
  }

  // ===== 5b. categoria feminina com bermuda: top esportivo (nadador) que aparece abaixo do braço
  //  clássica = cor principal com faixa no detalhe · anos 90 = cor do detalhe com a estampa da bermuda · moderna = mais comprido, com logo
  let femTopF=null;
  if(fem&&!hasTop){
    const P=T.P,F=T.F,B=T.B;
    // região do tronco entre a frente (f0..f1) e as costas (b0..b1), com folga ex; mid = pontos da borda de cima (cava)
    const region=(f0,f1,b0,b1,ex,mid)=>{const fr=[],bk=[];
      for(let u=f0;u<f1;u+=0.03)fr.push(P(u,F(u)+ex));fr.push(P(f1,F(f1)+ex));
      for(let u=b1;u>b0;u-=0.03)bk.push(P(u,B(u)-ex));bk.push(P(b0,B(b0)-ex));
      return smoothShape([fr[0],...fr,fr[fr.length-1],...(mid||[]),bk[0],...bk,bk[bk.length-1]])};
    const strap=(pts,col,w)=>{polyline(pts,OUT,w+1.5);polyline(pts,col,w)};
    {
      const lo=[0.4,0.38,0.33][O],col=O===1?shortsD:c1,acc=O===1?c1:c2;
      femTopF=region(lo,0.86,lo+0.05,0.8,0.35,[P(0.74,-0.2*D),P(0.74,-0.2*D)]);
      celBlob([femTopF],col,tone(col,-0.12),OW*0.85,1.3);
      clipTo([femTopF],()=>{
        if(O===1){pattern90(acc,hip,ta,0.8);fillPoly([P(lo-0.05,-15),P(lo-0.05,15),P(lo+0.04,15),P(lo+0.08,-15)],tone(col,-0.25))}
        else if(O===0){fillPoly([P(lo-0.05,-15),P(lo-0.05,15),P(lo+0.055,15),P(lo+0.105,-15)],acc);line(P(lo+0.055,F(lo+0.055)+1),P(lo+0.105,B(lo+0.105)-1),tone(acc,-0.35),0.6)}
        else{const lg=P(0.5,F(0.5)-1.6*D);ctx.fillStyle=acc;ctx.beginPath();ctx.ellipse(lg.x,lg.y,1.5,0.85,ta,0,7);ctx.fill();
          ctx.setLineDash([1.1,1]);polyline([P(lo+0.03,F(lo+0.03)),P(lo+0.06,0),P(lo+0.08,B(lo+0.08))],tone(col,-0.35),0.6);ctx.setLineDash([])}
        curve(P(0.78,F(0.78)+0.4),P(0.66,F(0.66)-1.6*D),P(0.58,F(0.58)-0.4),tone(col,-0.28),0.6)});   // dobra sob o busto
      strap([P(0.845,F(0.845)-0.9*D),P(0.985,0.4*D),P(0.97,-2.2*D),P(0.8,B(0.8)+0.5)],O===0?col:acc,1.3);
    }
  }

  // ===== 6. parte de cima (lycra / long john)
  if(hasTop){
    const fs=[topF,...(suit?[collarF]:[]),...(suitLegF?[suitLegF]:[])];
    celBlob(fs,topC,tone(topC,-0.12),OW*0.85,1.3);
    if(suitLegF)suitLegDetail();
    clipTo(fs,()=>{
      const P=T.P;
      if(suit){
        // painel do peito na cor do detalhe
        const pa=P(0.56,14),pb=P(0.7,-1*D),pc=P(0.8,-14);
        fillPoly([pa,pb,pc,P(1.4,-14),P(1.4,14)],c2);polyline([pa,pb,pc],OUT,0.9);
        // costuras dos painéis
        curve(P(0.62,-2*D),P(0.35,-0.4*D),P(0.02,0.8*D),tone(topC,0.3),0.6);
        curve(P(0.55,T.F(0.55)-0.6),P(0.3,2*D),P(0,3.6*D),tone(topC,0.3),0.6);
        // zíper nas costas
        const zp=[];for(let u=0.2;u<=1.0;u+=0.05)zp.push(P(u,T.B(u)+1.3));
        polyline(zp,tone(topC,-0.45),1.1);polyline(zp,tone(topC,0.3),0.6,[0.5,0.7]);
        if(O===6)fillPoly([P(topU0,-15),P(topU0,15),P(topU0+0.05,15),P(topU0+0.05,-15)],tone(topC,-0.25));   // barra da jaqueta
        else curve(P(0.03,T.F(0.03)-0.3),P(-0.1,2*D),P(-0.2,0),tone(topC,-0.35),0.7);                        // virilha
        // gola alta
        clipTo([collarF],()=>{const a=lerpP(nBk,hBk,0.3),b=lerpP(nFr,hFr,0.28);line(vAdd(a,vMul(T.fw,-3)),vAdd(b,vMul(T.fw,3)),tone(topC,-0.3),1.1)});
      }else{
        // lycra de competição: barra e gola no detalhe, número no peito
        fillPoly([P(topU0-0.1,-15),P(topU0-0.1,15),P(topU0+0.05,15),P(topU0+0.05,-15)],c2);
        fillPoly([P(0.965,-15),P(0.965,15),P(1.1,15),P(1.1,-15)],c2);
        const nc=P(fem?0.5:0.6,0.9*D);ctx.save();ctx.translate(nc.x,nc.y);ctx.rotate(ta);
        ctx.fillStyle='#fff';ctx.strokeStyle=c2;ctx.lineWidth=0.8;ctx.beginPath();ctx.ellipse(0,0,4.2*D,4.8,0,0,7);ctx.fill();ctx.stroke();
        ctx.fillStyle=CH.c2===12?OUT:c2;ctx.font='900 8px Archivo,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('7',0,0.5);ctx.restore();
        curve(P(0.42,T.F(0.42)+0.3),P(0.33,2.2*D),P(0.24,T.F(0.24)+0.3),tone(topC,-0.3),0.6);
      }
    });
    if(suit){// cordinha do zíper balançando
      const z=T.P(1.0,T.B(1.0)+0.6),s1=Math.sin(t*2.6)*1.5;
      const e=vAdd(z,vAdd(vMul(T.up,-TL*0.55),vMul(T.fw,-6.5+s1))),cc=vAdd(z,vAdd(vMul(T.up,-TL*0.15),vMul(T.fw,-6.5)));
      ctx.lineCap='round';ctx.strokeStyle=OUT;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(z.x,z.y);ctx.quadraticCurveTo(cc.x,cc.y,e.x,e.y);ctx.stroke();
      ctx.strokeStyle=c2;ctx.lineWidth=0.7;ctx.stroke();
      ctx.fillStyle=c2;ctx.lineWidth=0.7;ctx.strokeStyle=OUT;ctx.beginPath();ctx.ellipse(e.x,e.y,0.9,1.6,ta,0,7);ctx.fill();ctx.stroke()}
  }

  // ===== 7. braço da frente
  celBlob([armFF,handFF],sk,skD,OW);
  // onde o braço passa na frente do tronco, a linha fica fina (ombro sem costura grossa)
  const merge=(f,col,lc)=>clipTo([torsoF],()=>{ctx.strokeStyle=col;ctx.lineWidth=OW+0.3;ctx.beginPath();f();ctx.stroke();ctx.strokeStyle=lc;ctx.lineWidth=0.8;ctx.beginPath();f();ctx.stroke()});
  if(!hasTop){if(femTopF){// sem costura só na pele: o top fica de fora
      ctx.save();ctx.beginPath();ctx.rect(-400,-400,800,800);femTopF();ctx.clip('evenodd');merge(armFF,sk,ln);ctx.restore()}
    else merge(armFF,sk,ln)}
  curve(hPf(4.6,-1.2),hPf(5.6,-0.6),hPf(6.3,-0.9),ln,0.5);                     // polegar
  curve(hPf(5.3,0.5),hPf(6.2,0.8),hPf(6.9,0.5),ln,0.45);                        // dedos
  {const e=RAf.at(1,-1,0.2);curve(vAdd(e,vMul(RAf.d1,-1.2)),vAdd(e,vMul(RAf.bis,-0.6)),vAdd(e,vMul(RAf.d2,1.2)),ln,0.55)}  // dobra do cotovelo
  if(!slv)curve(RAf.at(0.1,1,wAt(AO,0.1)*0.6),RAf.at(0.32,1,0.6),RAf.at(0.52,-1,wAt(AI,0.52)*0.35),ln,0.55);       // deltoide
  if(slv>0){const f=sleeve(RAf,0.55);hemShadow(RAf,AO,AI,sleeveS,armFF,0.1);blob([f],topC,OW*0.85);
    if(suit)clipTo([f],()=>{const s=Math.min(0.42,sleeveS-0.12);fillPoly(bandPts(RAf,AO,AI,-0.6,s,6),c2);line(RAf.at(s,1,8),RAf.at(s,-1,8),OUT,0.8)});
    merge(f,suit?c2:topC,tone(suit?c2:topC,-0.35));
    hemFold(RAf,AO,AI,sleeveS,f,suit&&sleeveS<0.5?c2:topC,0.55,0.1)}

  // ===== 8. cabeça
  ctx.save();ctx.translate(hd.x,hd.y);ctx.rotate(hr);ctx.scale(hsc,hsc);head();ctx.restore();
}

// estampa barulhenta da bermuda anos 90 (desenhada dentro do clip)
function pattern90(acc,hip,ta,a){
  ctx.save();ctx.translate(hip.x,hip.y);ctx.rotate(ta*0.5);ctx.globalAlpha=a;
  ctx.fillStyle=acc;
  for(let y=-40;y<40;y+=9){ctx.beginPath();ctx.moveTo(-40,y);for(let x=-40;x<=40;x+=4)ctx.lineTo(x,y+((x/4)&1?3:0));for(let x=40;x>=-40;x-=4)ctx.lineTo(x,y+2.2+((x/4)&1?3:0));ctx.closePath();ctx.fill()}
  ctx.fillStyle='#f4f1ea';
  for(let i=0;i<30;i++){const x=-30+hash(i+3)*60,y=-35+hash(i+40)*60,r=1.2+hash(i+7)*1.3;ctx.beginPath();if(i%2){ctx.moveTo(x,y-r);ctx.lineTo(x+r,y+r);ctx.lineTo(x-r,y+r);ctx.closePath()}else ctx.arc(x,y,r*0.7,0,7);ctx.fill()}
  ctx.restore();
}

function drawSurfer(){
  const x=P.x-camX,y=P.y,b=BD();
  const f=Math.cos(P.th)>=0?1:-1;
  ctx.save();ctx.translate(x,y);ctx.scale(1.2,1.2);
  if(P.state==='wipe'){
    ctx.save();ctx.translate(26,-14-P.wt*10);ctx.rotate(P.th*1.3);drawBoard();ctx.restore();
    ctx.rotate(P.th);ctx.scale(f,1);
    rider(10,0,0,true,[{x:-8,y:-2},{x:8,y:-6}]);
    ctx.restore();return;
  }
  // no aéreo o corpo gira junto com a prancha (sem flip)
  let th=P.th;if(P.state==='air'&&P.th0!==undefined){ctx.rotate(P.th-P.th0);th=P.th0}
  const f2=Math.cos(th)>=0?1:-1;
  ctx.save();ctx.rotate(th);if(P.state!=='air'){ctx.fillStyle='rgba(2,30,50,.28)';ctx.beginPath();ctx.ellipse(-2,8,b.len+2,6,0,0,7);ctx.fill()}
  drawBoard();ctx.restore();
  const c=Math.cos(th),s=Math.sin(th);
  const pt=(u,v)=>({x:(c*u-s*v)*f2,y:s*u+c*v});
  const fa=pt(b.feet,-1),fb2=pt(-b.feet-1,-1);
  ctx.scale(f2,1);
  const lean=clamp(P.tr*0.12*f2,-0.7,0.7)+s*0.2*f2+0.08;
  const turn=clamp(Math.abs(P.tr)/4,0,1);
  const crouch=P.state==='air'?8:3+turn*7+Math.sin(t*3)*0.8;
  // o corpo inclina parcialmente junto com a prancha (fica entre a vertical e a normal da prancha)
  const ft=fa.x>fb2.x?[fb2,fa]:[fa,fb2],al=Math.atan2(ft[1].y-ft[0].y,ft[1].x-ft[0].x)*0.45,ca=Math.cos(-al),sa=Math.sin(-al);
  ctx.rotate(al);
  rider(crouch,lean,turn,P.state==='air'&&Math.abs(P.spin)>1,ft.map(p=>({x:p.x*ca-p.y*sa,y:p.x*sa+p.y*ca})));
  ctx.restore();
}
return{rider,drawSurfer};
})();
function rider(crouch,lean,turn,armsUp,feet){return CORPO.rider(crouch,lean,turn,armsUp,feet)}
function drawSurfer(){return CORPO.drawSurfer()}
