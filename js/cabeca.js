// Cabeça de perfil (olhando pra +x, centro em 0,0): rosto, olho, orelha, sobrancelha, barba e os 15 estilos de cabelo.
// Tudo é desenhado com caminhos suaves (Catmull-Rom) e texturas determinísticas (hash), sem aleatoriedade por quadro.

// ---------- utilitários
// caminho suave que passa pelos pontos (lista plana [x0,y0,x1,y1,...]); ponto repetido = quina
function cbCR(p,closed){
  const n=p.length>>1;if(n<2)return;
  const g=i=>closed?((i%n)+n)%n:(i<0?0:i>n-1?n-1:i);
  ctx.moveTo(p[0],p[1]);
  const m=closed?n:n-1;
  for(let i=0;i<m;i++){
    const a=g(i-1)*2,b=g(i)*2,c=g(i+1)*2,d=g(i+2)*2;
    ctx.bezierCurveTo(p[b]+(p[c]-p[a])/6,p[b+1]+(p[c+1]-p[a+1])/6,p[c]-(p[d]-p[b])/6,p[c+1]-(p[d+1]-p[b+1])/6,p[c],p[c+1]);
  }
  if(closed)ctx.closePath();
}
function cbFill(p,col,ow){ctx.beginPath();cbCR(p,true);ctx.fillStyle=col;ctx.fill();if(ow){ctx.strokeStyle=OUT;ctx.lineWidth=ow;ctx.lineJoin='round';ctx.stroke()}}
function cbLine(p,col,w){ctx.beginPath();cbCR(p,false);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
function cbRGBA(hex,a){const n=parseInt(hex.slice(1),16);return'rgba('+(n>>16)+','+(n>>8&255)+','+(n&255)+','+a+')'}
function cbMix(h1,h2,k){const a=parseInt(h1.slice(1),16),b=parseInt(h2.slice(1),16);const m=(s)=>Math.round(((a>>s)&255)*(1-k)+((b>>s)&255)*k);return'rgb('+m(16)+','+m(8)+','+m(0)+')'}
function cbLum(hex){const n=parseInt(hex.slice(1),16);return((n>>16)*0.3+((n>>8)&255)*0.59+(n&255)*0.11)/255}
// ponto no crânio (elipse) com afastamento o; u=0 testa, 0.25 topo, 0.74 nuca alta, 1 nuca baixa
function cbA(u){return -0.75-u*3.23}
function cbS(u,o){const a=cbA(u);return[-0.6+(9.3+o)*Math.cos(a),-1.4+(9.6+o)*Math.sin(a)]}
// contorno externo de um volume de cabelo ao redor do crânio: th(u) = espessura, j = irregularidade
function cbShell(u0,u1,n,th,j,seed){const p=[];for(let i=0;i<=n;i++){const u=u0+(u1-u0)*i/n;const q=cbS(u,th(u)+(j?(hash(seed+i*1.7)-0.5)*j:0));p.push(q[0],q[1])}return p}

// ---------- cabeça
// silhueta: nuca → crânio → testa → nariz → boca → queixo → sob a mandíbula
const CB_FACE=[7.8,-5.9, 8.85,-3.6, 8.75,-1.9, 9.3,-0.6, 10.5,1.2, 11.35,2.3, 11.05,3.05, 10.2,3.35, 9.75,3.75, 10.2,4.45, 10.25,5.15, 9.65,5.55, 10.0,6.05, 9.85,6.75, 9.2,7.35, 9.55,8.2, 9.75,9.15, 9.2,10.0, 7.6,10.55, 5,10.5, 2.4,10.1];
const CB_HEAD=(()=>{const p=[];p.push(-1.2,8.6,-4.4,7.4);for(let i=0;i<=12;i++){const q=cbS(1-i/12,0);p.push(q[0],q[1])}return p.concat(CB_FACE)})();
// parte contornada (sem a base do pescoço)
const CB_HEAD_OL=CB_HEAD.slice(4);
function headPath(){cbCR(CB_HEAD,true)}
const CB_EAR=[-0.9,-0.9, -1.9,-1.75, -3.2,-1.25, -3.75,0.4, -3.35,2.3, -2.35,3.65, -1.3,3.85, -0.75,3.0, -0.65,1.2];
const CB_EYE=[5.95,-1.35, 6.8,-2.35, 7.85,-2.5, 8.3,-1.6, 7.95,-0.8, 6.9,-0.85];

// a cabeça 2D só sabe desenhar os cabelos 0 a 14 e as barbas 0 a 5: os estilos novos do atleta 3D usam o desenho 2D mais parecido
// (15 black power grande, 16 dreads longos, 17 box braids, 18 topete, 19 médio pra trás, 20 rabo de cavalo, 21 coque afro;
// barbas: 6 longa, 7 bigode grande, 8 âncora, 9 costeletas, 10 contorno fino, 11 cavanhaque longo)
const CB_CAB2D=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,4,7,6,8,9,14,3],CB_BAR2D=[0,1,2,3,4,5,5,2,3,0,4,3];
function head(){
  const skh=SKINS[CH.skin][0],sk=skh,hc=HAIRC[CH.hairC][0],st=CB_CAB2D[CH.hairS]||0;
  const dkS=shade(sk,-0.16),dkS2=shade(sk,-0.3),ltS=shade(sk,0.12);
  hair(st,hc,true);
  // rosto
  ctx.beginPath();headPath();ctx.fillStyle=sk;ctx.fill();
  ctx.save();ctx.beginPath();headPath();ctx.clip();
  // sombra da nuca e sob a mandíbula
  ctx.fillStyle=cbRGBA('#000000',0.07);ctx.beginPath();ctx.ellipse(-8.5,1,5,10,0,0,7);ctx.fill();
  ctx.fillStyle=dkS;ctx.beginPath();cbCR([-0.9,3.6, -0.3,6.6, 1.2,8.4, 4.4,9.9, 8.6,10.3, 9.2,12, 2,12, -3,12],true);ctx.fill();
  ctx.fillStyle=sk;ctx.beginPath();cbCR([-0.6,3.4, -0.2,6.2, 1.4,7.9, 4.6,9.25, 8.7,9.75, 9.5,9.2, 9,5, 3,3],true);ctx.fill();
  // maçã do rosto e bochecha
    ctx.fillStyle=cbRGBA('#c0504a',0.07);ctx.beginPath();ctx.ellipse(6.5,2.6,1.9,1.1,-0.3,0,7);ctx.fill();
  // órbita e luz na testa/nariz
  ctx.fillStyle=cbRGBA('#000000',0.05);ctx.beginPath();cbCR([5.4,-1.2, 6.6,-3.0, 8.6,-3.2, 8.9,-1.4, 7.4,-0.3],true);ctx.fill();
  ctx.fillStyle=ltS;ctx.globalAlpha=0.6;ctx.beginPath();ctx.ellipse(10.2,1.0,0.45,1.1,-0.65,0,7);ctx.fill();ctx.beginPath();ctx.ellipse(7.2,-5.6,0.7,1.6,-0.4,0,7);ctx.fill();ctx.globalAlpha=1;
  ctx.restore();
  ctx.beginPath();cbCR(CB_HEAD_OL,false);ctx.strokeStyle=OUT;ctx.lineWidth=1.3;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
  // linha da mandíbula
  cbLine([-0.55,4.4, -0.15,6.5, 1.3,8.2, 3.6,9.3],dkS2,0.75);
  hair(st,hc,false);
  if(!CB_HIDE_EAR[st])cbEar(sk,dkS,dkS2);
  hairOver(st,hc);
  // olho (um pouco maior pra ler bem em tamanho pequeno)
  ctx.save();ctx.translate(7.2,-1.6);ctx.scale(1.12,1.12);ctx.translate(-7.2,1.6);
  ctx.beginPath();cbCR(CB_EYE,true);ctx.fillStyle='#f6f1ea';ctx.fill();
  ctx.save();ctx.clip();
  ctx.fillStyle=EYES[CH.eye][0];ctx.beginPath();ctx.ellipse(7.72,-1.62,0.78,1.12,0,0,7);ctx.fill();
  ctx.fillStyle='#0b0908';ctx.beginPath();ctx.ellipse(7.92,-1.6,0.36,0.62,0,0,7);ctx.fill();
  ctx.fillStyle=cbRGBA('#000000',0.18);ctx.fillRect(5.5,-2.7,3.2,0.55);
  ctx.restore();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(8.02,-2.0,0.24,0,7);ctx.fill();
  cbLine([5.75,-1.3, 6.7,-2.45, 7.75,-2.65, 8.45,-2.0],OUT,0.85);
  cbLine([8.2,-2.25, 8.75,-2.6],OUT,0.45);
  cbLine([6.4,-0.82, 7.3,-0.7, 7.95,-0.85],dkS2,0.35);
  cbLine([6.4,-2.95, 7.3,-3.1, 8.0,-2.95],dkS,0.4);
  ctx.restore();
  // sobrancelha (cabeça grossa na frente, ponta fina atrás)
  const bc=HAIRC[CH.brow][0];
  cbFill([8.75,-3.65, 8.65,-4.45, 7.4,-4.85, 6.0,-4.55, 5.1,-3.95, 6.1,-4.05, 7.4,-4.15],bc,0);
  // nariz e lábios
  cbLine([9.6,1.95, 9.55,2.75, 10.2,3.1],dkS2,0.5);
  ctx.fillStyle=cbMix(skh,'#9c3f3a',0.28);ctx.beginPath();cbCR([8.4,5.75, 9.6,5.62, 10.0,6.05, 9.85,6.65, 9.0,6.8],true);ctx.fill();
  beard(CB_BAR2D[CH.beard]||0,HAIRC[CH.beardC][0]);
  cbLine([8.05,5.75, 8.7,5.62, 9.6,5.56],OUT,0.7);
  cbLine([8.6,7.3, 9.1,7.15],dkS,0.4);
}
function cbEar(sk,dkS,dkS2){
  ctx.fillStyle=cbRGBA('#000000',0.12);ctx.beginPath();ctx.ellipse(-3.4,1.4,1.2,2.6,0.2,0,7);ctx.fill();
  cbFill(CB_EAR,sk,0.9);
  cbLine([-1.3,-0.9, -2.5,-1.0, -3.05,0.3, -2.8,2.0, -2.1,3.0],dkS2,0.5);
  ctx.fillStyle=dkS;ctx.beginPath();cbCR([-1.3,0.3, -2.25,0.6, -2.2,1.9, -1.4,2.4, -1.0,1.4],true);ctx.fill();
}

// ---------- cabelo
// estilos que cobrem a orelha
const CB_HIDE_EAR=[0,0,0,0,1,1,1,1,0,1,0,1,1,1,0];
// linha do cabelo (testa → têmpora → costeleta → atrás da orelha → nuca)
const CB_HL=[6.3,-7.45, 5.3,-6.75, 4.0,-6.05, 3.05,-5.2, 2.45,-4.1, 2.15,-2.2, 1.85,0.2, 1.55,1.55, 0.3,1.5, -1.8,2.8, -4.0,4.3, -5.7,5.4];
const CB_HL_LINEUP=[6.4,-7.5, 5.0,-7.0, 3.6,-6.4, 2.8,-5.5, 2.45,-4.1, 2.15,-2.2, 1.85,0.2, 1.55,1.55, 0.3,1.5, -1.8,2.8, -4.0,4.3, -5.7,5.4];
function cbRev(p){const r=[];for(let i=p.length-2;i>=0;i-=2)r.push(p[i],p[i+1]);return r}
function cbCap(outer,hl){return outer.concat(cbRev(hl))}
const CB_MEMO={};function cbMemo(k,f){return CB_MEMO[k]||(CB_MEMO[k]=f())}
// várias formas como uma silhueta só (contorno de todas, depois preenchimento)
function cbBlob(list,col,ow){ctx.lineJoin='round';ctx.strokeStyle=OUT;ctx.lineWidth=ow;for(const p of list){ctx.beginPath();cbCR(p,true);ctx.stroke()}ctx.fillStyle=col;for(const p of list){ctx.beginPath();cbCR(p,true);ctx.fill()}}
function cbClip(p){ctx.save();ctx.beginPath();cbCR(p,true);ctx.clip()}
function cbLines(list,col,w){ctx.beginPath();for(const p of list)cbCR(p,false);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
function cbPoly(p,col){ctx.beginPath();cbCR(p,true);ctx.fillStyle=col;ctx.fill()}
// curva Catmull-Rom amostrada (polilinha densa)
function cbDense(p,k){const out=[p[0],p[1]];const n=p.length>>1;const g=i=>(i<0?0:i>n-1?n-1:i)*2;
  for(let i=0;i<n-1;i++){const a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);
    const x0=p[b],y0=p[b+1],x1=p[b]+(p[c]-p[a])/6,y1=p[b+1]+(p[c+1]-p[a+1])/6,x2=p[c]-(p[d]-p[b])/6,y2=p[c+1]-(p[d+1]-p[b+1])/6,x3=p[c],y3=p[c+1];
    for(let j=1;j<=k;j++){const s=j/k,m=1-s;out.push(m*m*m*x0+3*m*m*s*x1+3*m*s*s*x2+s*s*s*x3,m*m*m*y0+3*m*m*s*y1+3*m*s*s*y2+s*s*s*y3)}}
  return out}
// pontos a cada 'step' ao longo de uma polilinha: [x,y,dx,dy]
function cbResample(p,step){const out=[];let acc=0,need=step*0.5;
  for(let i=2;i<p.length;i+=2){const x0=p[i-2],y0=p[i-1],dx=p[i]-x0,dy=p[i+1]-y0,l=Math.hypot(dx,dy);if(!l)continue;
    while(need<=acc+l){const k=(need-acc)/l;out.push([x0+dx*k,y0+dy*k,dx/l,dy/l]);need+=step}acc+=l}
  return out}
// borda levemente irregular (cabelo crespo): empurra pontos alternadamente pra fora
function cbFuzz(p,amp,seed,cx,cy){const n=p.length>>1;const q=[];
  for(let i=0;i<n;i++){const a=((i-1+n)%n)*2,b=((i+1)%n)*2;let nx=p[b+1]-p[a+1],ny=p[a]-p[b];const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;
    if(nx*(p[2*i]-cx)+ny*(p[2*i+1]-cy)<0){nx=-nx;ny=-ny}
    const o=(i%2?amp:-amp*0.3)*(0.6+hash(seed+i*1.3)*0.8);q.push(p[2*i]+nx*o,p[2*i+1]+ny*o)}
  return q}
// borda de cachos: mechas com ponta em gancho
function cbLobes(base,step,amp,hook,cx,cy,seed){const d=cbResample(cbDense(base,6),step);const q=[];
  d.forEach((s,i)=>{let nx=s[3],ny=-s[2];if(nx*(s[0]-cx)+ny*(s[1]-cy)<0){nx=-nx;ny=-ny}
    const r=0.75+hash(seed+i*2.1)*0.5;
    if(i%2)q.push(s[0]+nx*amp*r+s[2]*hook,s[1]+ny*amp*r+s[3]*hook);else q.push(s[0]-nx*amp*0.12,s[1]-ny*amp*0.12)});
  return q}
// fios que acompanham o crânio (u0..u1, profundidade d0..d1 dentro da espessura th)
function cbComb(arr,u0,u1,d0,d1,th,n,seed,len){
  for(let i=0;i<n;i++){const h1=hash(seed+i*3.1),h2=hash(seed+i*5.7);
    const ua=u0+(u1-u0)*h1,ub=ua+len*(0.6+h2*0.6),d=d0+(d1-d0)*hash(seed+i*7.3);
    const p=[];for(let k=0;k<=3;k++){const u=ua+(ub-ua)*k/3;const q=cbS(u,th(u)*(1-d));p.push(q[0],q[1])}arr.push(p)}
  return arr}
// textura crespa: espirais pequenas espalhadas numa elipse
function cbCoils(cx,cy,rx,ry,n,col,w,s,seed,al){
  ctx.globalAlpha=al||1;ctx.beginPath();
  for(let i=0;i<n;i++){const a=hash(seed+i*1.31)*6.283,r=Math.sqrt(hash(seed+i*2.77));
    const x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r,a0=hash(seed+i*4.1)*6.283,rr=s*(0.7+hash(seed+i*9.2)*0.6);
    ctx.moveTo(x+Math.cos(a0)*rr,y+Math.sin(a0)*rr);ctx.arc(x,y,rr,a0,a0+2.7)}
  ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke();ctx.globalAlpha=1}
// cacho em mola (ringlet) visto de lado: hélice inclinada, forma laçadas
function cbRinglet(path,x,y,len,lean,R){const n=Math.max(1.5,len/0.95),S=n*6.283,m=Math.ceil(n*9);
  for(let j=0;j<=m;j++){const s=S*j/m,px=x+lean*j/m+R*Math.sin(s),py=y+len*j/m-R*0.75*Math.cos(s);if(j)path.lineTo(px,py);else path.moveTo(px,py)}}
// trança/twist/dread: corda com padrão (kind 0 twist, 1 trança, 2 dread)
function cbRope(p,w,col,kind,seed){
  const dk=shade(col,-0.42),lt=shade(col,0.3);
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();cbCR(p,false);ctx.strokeStyle=OUT;ctx.lineWidth=w+1.1;ctx.stroke();ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke();
  const step=kind===2?w*0.9:kind===1?w*0.62:w*0.8,hw=w*0.5;
  const S=cbResample(cbDense(p,5),step);
  const D=new Path2D(),Lt=new Path2D();
  S.forEach((s,i)=>{const[x,y,dx,dy]=s,nx=-dy,ny=dx;if(i===S.length-1&&kind!==2)return;
    if(kind===0){D.moveTo(x+nx*hw*0.95,y+ny*hw*0.95);D.bezierCurveTo(x+nx*hw*0.2-dx*step*0.15,y+ny*hw*0.2-dy*step*0.15,x-nx*hw*0.2+dx*step*0.75,y-ny*hw*0.2+dy*step*0.75,x-nx*hw*0.95+dx*step*0.55,y-ny*hw*0.95+dy*step*0.55);
      Lt.moveTo(x+nx*hw*0.45-dx*step*0.1,y+ny*hw*0.45-dy*step*0.1);Lt.lineTo(x+nx*hw*0.05+dx*step*0.15,y+ny*hw*0.05+dy*step*0.15)}
    else if(kind===1){const sd=i%2?1:-1;D.moveTo(x+nx*hw*sd,y+ny*hw*sd);D.quadraticCurveTo(x+nx*hw*0.3*sd+dx*step*0.5,y+ny*hw*0.3*sd+dy*step*0.5,x-nx*hw*0.25*sd+dx*step*0.95,y-ny*hw*0.25*sd+dy*step*0.95);
      Lt.moveTo(x+nx*hw*0.6*sd+dx*step*0.2,y+ny*hw*0.6*sd+dy*step*0.2);Lt.lineTo(x+nx*hw*0.25*sd+dx*step*0.5,y+ny*hw*0.25*sd+dy*step*0.5)}
    else{const j=hash(seed+i*1.7);if(j<0.38){const o=(j-0.3)*hw;D.moveTo(x+nx*hw*0.9,y+ny*hw*0.9);D.quadraticCurveTo(x+nx*o+dx*step*0.35,y+ny*o+dy*step*0.35,x-nx*hw*0.9+dx*step*0.1,y-ny*hw*0.9+dy*step*0.1)}
      if(i%2===0){Lt.moveTo(x+nx*hw*0.45,y+ny*hw*0.45);Lt.lineTo(x+nx*hw*0.4+dx*step*0.7,y+ny*hw*0.4+dy*step*0.7)}}
  });
  ctx.strokeStyle=dk;ctx.lineWidth=Math.max(0.28,w*0.15);ctx.stroke(D);
  ctx.strokeStyle=lt;ctx.lineWidth=Math.max(0.25,w*0.13);ctx.stroke(Lt);
}
// balanço leve com o tempo (vento) para cabelo comprido
function cbSway(p,y0,amt){const q=p.slice();const s=Math.sin(t*2.1)*amt,s2=Math.sin(t*2.1+1.3)*amt*0.5;for(let i=0;i<q.length;i+=2){const k=Math.max(0,(q[i+1]-y0)/20);q[i]+=(-s-s2*k)*k*k}return q}

// leque de fios: k em [-1,0] vai de P1 (frente) a P0 (franja); k em [0,1] vai de P1 a P2 (trás). wav = ondas
function cbFan(arr,P0,P1,P2,n,k0,k1,seed,wav,f0){
  for(let i=0;i<n;i++){let k=k0+(k1-k0)*(i+0.5)/n+(hash(seed+i*1.9)-0.5)*(k1-k0)/n*0.8;const Q=k<0?P0:P2,kk=Math.abs(k);
    const p=[];for(let j=0;j<P1.length;j++)p.push(P1[j]+(Q[j]-P1[j])*kk);
    let d=cbDense(p,4);const st=f0?Math.floor((d.length>>1)*f0*hash(seed+i*3.7))*2:0;if(st)d=d.slice(st);
    if(wav){const ph=hash(seed+i*2.3)*0.8;for(let j=0;j<d.length;j+=2){const y=d[j+1];d[j]+=Math.sin(y*1.05+ph)*wav*Math.max(0,Math.min(1,(y+7)/6))}}
    arr.push(d)}
  return arr}
function hair(st,col,back){
  // a cabeça desenha só a camada da frente: o cabelo inteiro exclui o rosto, então não precisa de camada de trás
  if(back)return;
  const dk=shade(col,-0.32),dk2=shade(col,-0.52),lt=shade(col,0.3),mid=shade(col,-0.16);
  cbHairFront(st,col,dk,dk2,lt,mid);
}
// cordas (twists / tranças / dreads) caindo da coroa em volta da cabeça; as compridas passam pra trás do ombro
function cbFallRopes(n,w,col,mid,kind,yEnd,yVar,seed){
  for(let i=n-1;i>=0;i--){const k=i/(n-1),u=0.02+k*0.8;const r=cbS(u,0.1),a=cbS(u,w*0.9);
    const fx=Math.min(a[0]-0.6,2.9),ye=yEnd+(hash(seed+i)-0.5)*yVar-(u<0.15?2:0);
    const p=[r[0],r[1], a[0],a[1]-0.3, Math.min(a[0]+0.4,fx+1.2),a[1]+(Math.min(ye,8)-a[1])*0.35];
    if(ye<=10)p.push(fx+0.3,a[1]+(ye-a[1])*0.7, fx-0.2,ye);
    else{const bx=Math.min(fx-0.4,-4.4-(1-k)*2.0-hash(seed+i*3)*1.2);if(fx>bx+1.5)p.push(fx-0.4,1.5, bx+0.4,9, bx-0.4-hash(seed+i*5)*0.8,ye);else p.push(fx,6.5, bx,13, bx-0.4-hash(seed+i*5)*0.8,ye)}
    cbRope(cbSway(p,a[1],0.4),w,i%3===1?mid:i%3===2?shade(col,0.06):col,kind,seed+i*7)}
}
function cbHairFront(st,col,dk,dk2,lt,mid){
  const L=[],L2=[],sd=cbLum(col)>0.55?shade(col,-0.2):dk;
  switch(st){
    case 0:{// careca: brilho do couro cabeludo
      ctx.save();ctx.beginPath();headPath();ctx.clip();
      ctx.fillStyle='rgba(255,255,255,.13)';ctx.beginPath();ctx.ellipse(0.2,-8.4,4.4,1.7,-0.2,0,7);ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.22)';ctx.beginPath();ctx.ellipse(1.0,-9.0,1.9,0.55,-0.2,0,7);ctx.fill();
      ctx.restore();break}
    case 1:{// raspado: cabelo bem rente, cor do cabelo sobre a pele + pontinhos
      const p=cbCap(cbShell(0,1,14,()=>0.05,0,0),CB_HL);
      ctx.save();ctx.beginPath();headPath();ctx.clip();
      ctx.globalAlpha=cbLum(col)>0.5?0.5:0.7;cbPoly(p,col);ctx.globalAlpha=1;
      ctx.beginPath();cbCR(p,true);ctx.clip();
      ctx.fillStyle=dk;ctx.globalAlpha=0.6;for(let i=0;i<55;i++){const q=cbS(hash(i*1.3),-0.3-hash(i*2.9)*5.5);ctx.fillRect(q[0],q[1],0.22,0.22)}ctx.globalAlpha=1;
      ctx.restore();break}
    case 2:{// disfarce: degradê nas laterais (da pele pro cabelo) e topo crespinho
      ctx.save();ctx.beginPath();headPath();ctx.clip();
      const g=ctx.createLinearGradient(0,4.5,0,-5.5);g.addColorStop(0,cbRGBA(col,0));g.addColorStop(0.35,cbRGBA(col,0.18));g.addColorStop(0.75,cbRGBA(col,0.62));g.addColorStop(1,cbRGBA(col,0.9));
      ctx.fillStyle=g;ctx.beginPath();cbCR(cbCap(cbShell(0,1,14,()=>0.1,0,0),CB_HL_LINEUP),true);ctx.fill();
      ctx.fillStyle=cbRGBA(col,0.25);for(let i=0;i<40;i++){const q=cbS(0.35+hash(i*1.9)*0.6,-0.4-hash(i*3.3)*4);ctx.fillRect(q[0],q[1],0.22,0.22)}
      ctx.restore();
      const top=cbMemo('fadeTop',()=>{const th=u=>u<0.05?0.5+u*24:u<0.5?1.9:1.9-(u-0.5)*9;
        const o=cbFuzz(cbShell(0,0.66,30,th,0,7),0.32,3,-1,-4);return o.concat([-8.6,-4.6, -6,-5.6, -2,-6.2, 2.2,-6.6, 4.6,-7.2, 6.1,-7.6])});
      cbPoly(top,col);
      cbClip(top);const tg=ctx.createLinearGradient(0,-9.5,0,-5.6);tg.addColorStop(0,cbRGBA(col,0));tg.addColorStop(1,sd);ctx.fillStyle=tg;ctx.fillRect(-12,-10,22,6);
      cbCoils(-1.5,-9.5,8.5,3.5,44,dk2,0.26,0.32,5,0.8);cbCoils(-0.5,-11,7,2,20,lt,0.24,0.3,13,0.45);ctx.restore();
      ctx.beginPath();cbCR(top.slice(0,62),false);ctx.strokeStyle=OUT;ctx.lineWidth=1.2;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
      break}
    case 3:{// crespo curto: volume baixo e uniforme, linha marcada
      const p=cbMemo('crespo',()=>{const th=u=>u<0.04?0.5+u*30:u>0.9?1.8-(u-0.9)*10:1.8;return cbCap(cbFuzz(cbShell(0,1,44,th,0,11),0.3,11,-1,-3),CB_HL_LINEUP)});
      cbBlob([p],col,2.4);
      cbClip(p);ctx.fillStyle=sd;ctx.beginPath();cbCR([10,-9, 6.2,-9.0, 3.4,-8.1, 1.0,-6.2, 0.0,-2.4, -0.8,0.6, -3.6,2.4, -6.6,3.6, -9.6,4.6, -9,9, 4,8, 10,-6],true);ctx.fill();
      cbCoils(-1,-4,10,8.5,90,dk2,0.26,0.32,5,0.8);cbCoils(-0.5,-8,8,3.6,30,lt,0.24,0.3,23,0.45);ctx.restore();break}
    case 4:{// black power: silhueta grande e redonda, textura crespa fina
      const p=cbMemo('afro',()=>{const b=[];const n=64;
        for(let i=0;i<=n;i++){const a=-1.0-i*(3.28/n);b.push(-2.6+Math.cos(a)*14.8,-4.6+Math.sin(a)*14)}
        b.push(-7,7.6, -3.6,7.0, -0.6,6.2, 1.2,4.4, 2.2,1.6, 2.5,-1.6, 2.8,-3.8, 3.6,-5.4, 4.9,-6.6, 6.5,-7.5, 7.9,-8.6, 8.9,-10.6, 8.6,-13.0, 7.4,-15.0);
        return cbFuzz(b,0.4,5,-2.6,-4.6)});
      cbBlob([p],col,2.6);
      cbClip(p);
      ctx.fillStyle=mid;ctx.beginPath();ctx.ellipse(-1,2,13,9,0.25,0,7);ctx.fill();
      ctx.fillStyle=sd;ctx.beginPath();cbCR([-6,8, -2,0, 1,-4, 3,-6, 7,-8, 4,9],true);ctx.fill();
      cbCoils(-2.6,-4.6,14.5,13.6,200,dk2,0.26,0.32,3,0.75);
      cbCoils(-3,-10,10,6,70,lt,0.24,0.3,41,0.4);
      ctx.restore();break}
    case 5:{// twists: base + twists de dois fios caindo até o queixo
      const p=cbCap(cbShell(0,1,16,u=>u<0.05?0.5+u*20:1.3,0,0),CB_HL_LINEUP);
      cbBlob([p],dk,2.4);
      cbFallRopes(13,2.1,col,mid,0,7.5,5,5);
      break}
    case 6:{// tranças (box braids): caem soltas até as costas
      const p=cbCap(cbShell(0,1,16,()=>0.5,0,0),CB_HL_LINEUP);
      cbBlob([p],dk,2.2);
      cbFallRopes(15,1.6,col,mid,1,24,6,40);
      break}
    case 7:{// dreadlocks: base + locs grossos até as costas
      const p=cbCap(cbShell(0,1,16,u=>u<0.05?0.5+u*20:1.4,0,0),CB_HL);
      cbBlob([p],dk,2.4);
      cbFallRopes(11,2.7,col,mid,2,17,5,17);
      break}
    case 8:{// liso curto: topete jogado pra frente, lateral mais curta
      const p=cbMemo('lisoCurto',()=>{const th=u=>u<0.1?2.4:u<0.5?2.4-(u-0.1)*1.3:Math.max(0.25,1.88-(u-0.5)*3.4);
        const outer=[8.6,-7.4, 10.0,-8.0, 9.0,-8.9, 10.1,-9.9, 8.6,-10.4, 9.2,-11.3, 7.2,-11.4].concat(cbShell(0.15,0.98,16,th,0.12,21));
        return cbCap(outer,[7.6,-7.6, 6.4,-7.6, 5.0,-6.8, 3.6,-6.0, 2.6,-4.6].concat(CB_HL.slice(10)))});
      cbBlob([p],col,2.4);
      cbClip(p);
      ctx.fillStyle=mid;ctx.beginPath();cbCR([-10.5,-3.5, -6,-5.6, -1,-6.4, 3,-7.4, 7,-8.6, 10,-8.6, 10,-6, 4,0, -6,8],true);ctx.fill();
      ctx.fillStyle=sd;ctx.beginPath();cbCR([-10.5,0, -7,-1.4, -4.4,-2.6, -2,-3, 1,-4, 3,-5.4, 4,0, -6,8],true);ctx.fill();
      cbComb(L,0.0,0.5,0.08,0.6,u=>2.3,14,3,0.26);
      for(let i=0;i<4;i++){const o=-1.2-i*1.3;const q=[];for(let k=0;k<=4;k++){const c=cbS(0.08+k*0.15+i*0.02,o);q.push(c[0],c[1])}L2.push(q)}
      cbLines(L.filter((_,i)=>i%3),dk,0.36);cbLines(L.filter((_,i)=>!(i%3)),lt,0.48);cbLines(L2,dk,0.3);ctx.restore();break}
    case 9:case 11:{// liso médio / ondulado médio: cobrem a orelha
      const wavy=st===11;
      const p=cbMemo('med'+st,()=>{const top=cbShell(0.02,0.7,14,u=>wavy?2.8-u*0.6:2.3-u*0.4,wavy?0.35:0.12,31);
        const rest=wavy?[-12.6,0, -12.0,3.5, -13.0,7, -12.2,10.5, -13.2,13.4, -11.4,12.6, -10.6,14.3, -9.6,12.4, -8.2,13.8, -7.6,11.6, -6.0,12.3, -5.6,10, -4.0,10.7, -3.4,8.8, -1.6,9.5, -1.0,7.6, 0.8,8.3, 1.2,6.4, 3.0,6.9, 2.6,4.4, 3.6,2.2, 3.0,-0.4, 3.8,-2.4, 3.6,-4.4, 5.6,-5.6, 7.6,-6.1, 9.6,-6.6]
          :[-11.5,1.5, -11.7,5.5, -11.6,8.6, -10.9,9.9, -10.2,8.9, -9.2,10.1, -8.4,9.0, -7.2,10.0, -6.4,8.9, -5.2,9.7, -4.3,8.6, -3.0,9.4, -2.2,8.3, -0.8,9.1, 0.2,8.0, 1.6,8.7, 2.7,7.6, 3.2,4.5, 3.3,0.8, 3.2,-2.4, 3.8,-4.6, 5.6,-5.9, 7.6,-6.4, 9.4,-6.9];
        return [9.4,-8.4].concat(top,rest)});
      cbBlob([p],col,2.6);
      cbClip(p);
      ctx.fillStyle=sd;ctx.beginPath();cbCR([-13,0, -6,-1.5, 0,-3, 3.4,-4.4, 6,-5.6, 10,-6.2, 10,12, -13,16],true);ctx.fill();
      ctx.fillStyle=col;ctx.beginPath();cbCR(wavy?[-13,-1, -6,-2.4, -1,-3.8, 3,-5.4, 3.0,2, 1.0,5.6, -3,7.4, -8,10.6, -13,11.4]:[-12.5,-1, -6,-2.4, -1,-3.8, 3,-5.4, 3.0,2, 1.2,6.2, -3,7.4, -8,8.4, -12.5,8.2],true);ctx.fill();
      const P0=wavy?[1.8,-13.0, 5.6,-12.0, 8.6,-10.0, 9.6,-8.2, 9.6,-7.2]:[1.8,-12.6, 5.4,-11.6, 8.2,-9.8, 9.3,-8.2, 9.3,-7.2];
      const P1=wavy?[1.6,-13.0, 2.8,-9.5, 3.4,-5.0, 2.8,1.0, 2.6,6.6]:[1.6,-12.6, 2.4,-9.5, 3.0,-5.0, 3.1,0.5, 2.6,7.6];
      const P2=wavy?[0.8,-13.2, -5.2,-13.0, -11.6,-6.6, -12.4,3.0, -12.4,13.0]:[0.8,-12.8, -5.0,-12.4, -10.6,-7.0, -11.6,1.5, -11.0,9.4];
      cbFan(L,P0,P1,P2,6,-1,0,3,0,0.3);cbFan(L,P0,P1,P2,12,0,1,7,wavy?0.6:0,0.5);
      cbFan(L2,P0,P1,P2,3,-0.9,-0.1,11,0,0);for(const q of cbFan([],P0,P1,P2,5,0.05,0.9,13,wavy?0.6:0,0))L2.push(q.slice(0,Math.floor(q.length*0.3)&~1));
      cbLines(L,dk,0.38);cbLines(L2,lt,0.48);
      ctx.restore();break}
    case 10:{// liso longo: repartido, preso atrás da orelha, cai nas costas
      const p=cbSway([7.4,-8.0, 7.9,-9.0].concat(cbMemo('longTop',()=>cbShell(0.05,0.7,12,u=>1.7+u*0.4,0.08,41)),
        [-11.8,1, -12.2,8, -12.6,15, -12.9,21, -13.1,25.5, -12.4,27.6, -11.5,26.5, -10.6,28.3, -9.6,26.7, -8.6,28.1, -7.8,26.3, -7.0,27.3, -6.5,25, -5.9,18, -5.0,11, -4.5,5.5, -4.2,1.5, -3.9,-1.4, -2.2,-2.5, -0.2,-3.0, 1.6,-3.7, 3.0,-5.0, 4.6,-6.5, 6.2,-7.4]),0,0.7);
      cbBlob([p],col,2.6);
      cbClip(p);
      ctx.fillStyle=sd;ctx.beginPath();cbCR(cbSway([-7.6,0, -8.0,14, -8.6,28, -3,28, -3,-2, 3,-4.6, 7,-7.4, 8,-7.6, 6,-6],0,0.7),true);ctx.fill();
      const P0=[3.0,-12.2, 5.8,-11.2, 7.9,-9.6, 7.8,-8.6, 7.4,-8.0],P1=[3.0,-12.2, -0.2,-8.0, -3.6,-3.5, -5.2,4.0, -6.4,25.5],P2=[2.6,-12.6, -6.0,-12.0, -11.4,-4.0, -12.4,10.0, -12.6,26.0];
      for(const q of cbFan([],P0,P1,P2,4,-1,0,3,0,0.2))L.push(q);
      for(const q of cbFan([],P0,P1,P2,13,0,1,7,0,0.4))L.push(cbSway(q,0,0.7));
      for(const q of cbFan([],P0,P1,P2,6,0.1,0.9,13,0,0))L2.push(q.slice(0,Math.floor(q.length*0.28)&~1));
      cbLines(L,dk,0.38);cbLines(L2,lt,0.48);
      ctx.restore();break}
    case 12:case 13:{// cacheado: volume com cachos definidos (molas), bordas em mecha
      const long=st===13;
      const p=cbMemo('curly'+st,()=>{const base=long?[6.2,-6.8, 8.6,-8.4, 7.4,-11.8, 3,-14.4, -2.6,-14.6, -8.6,-12.4, -12.6,-7.4, -13.8,-1, -13.8,6, -14.0,13, -13.6,19, -12.4,23.6, -9.6,24.4, -6.8,22.6, -5.6,16, -4.4,10.6, -2.6,8.8, 0.6,8.4, 3.0,7.6, 3.6,4, 3.4,0, 3.6,-3.6, 4.6,-5.8]
                                              :[6.2,-6.8, 8.6,-8.4, 7.4,-11.8, 3,-14.4, -2.6,-14.6, -8.6,-12.4, -12.6,-7.4, -13.8,-1, -13.6,5, -12.2,9.6, -9,10.6, -5.6,10.4, -2.6,9.6, 0.6,9.0, 3.0,7.8, 3.6,4, 3.4,0, 3.6,-3.6, 4.6,-5.8];
        return cbLobes(base,1.55,1.0,0.55,-3,-2,7)});
      cbBlob([p],col,2.6);
      cbClip(p);
      ctx.fillStyle=sd;ctx.beginPath();cbCR([-14,2, -8,-1, -2,-3, 3,-5, 6,-6.6, 9,-7, 9,26, -14,26],true);ctx.fill();
      ctx.fillStyle=col;ctx.beginPath();cbCR([-13,-3, -7,-3.4, -2,-4.6, 2.6,-6.4, 3.6,2, 2,6, -4,6.4, -10,8],true);ctx.fill();
      const D=new Path2D(),H=new Path2D();
      for(let i=0;i<(long?24:16);i++){const x=-12.4+hash(i*1.7+2)*15.2,y=-12.6+hash(i*2.9+1)*(long?31:20);
        if(y>8&&x>-4.6)continue;if(y>(long?20.5:7.2))continue;
        cbRinglet(i%3?D:H,x,y,3+hash(i*3.7)*2,-0.6,0.42)}
      ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=dk2;ctx.globalAlpha=0.75;ctx.lineWidth=0.34;ctx.stroke(D);ctx.strokeStyle=lt;ctx.lineWidth=0.36;ctx.globalAlpha=0.6;ctx.stroke(H);ctx.globalAlpha=1;
      // eco das mechas da borda (ganchos)
      const E=new Path2D();const n=p.length>>1;
      for(let i=1;i<n-1;i+=2){const tx=p[2*i],ty=p[2*i+1],ax=p[2*i-2],ay=p[2*i-1],bx=p[2*i+2],by=p[2*i+3];const cx=-3,cy=-2;
        const ix=(x,yy,d)=>{const l=Math.hypot(cx-x,cy-yy);return[x+(cx-x)/l*d,yy+(cy-yy)/l*d]};
        const q0=ix(ax*0.6+tx*0.4,ay*0.6+ty*0.4,0.5),q1=ix(tx,ty,1.0),q2=ix(tx*0.4+bx*0.6,ty*0.4+by*0.6,1.5);
        E.moveTo(q0[0],q0[1]);E.quadraticCurveTo(q1[0],q1[1],q2[0],q2[1])}
      ctx.strokeStyle=dk;ctx.lineWidth=0.4;ctx.stroke(E);
      ctx.restore();break}
    case 14:{// coque: puxado pra trás, liso, com o coque no alto
      const bun=[-4.6,-15.2, -1.8,-14.4, -1.0,-11.6, -2.4,-9.0, -5.4,-8.4, -8.2,-9.6, -8.6,-12.4, -7.2,-14.6];
      cbBlob([bun],col,2.4);
      cbClip(bun);ctx.fillStyle=sd;ctx.beginPath();ctx.ellipse(-4.6,-9.4,4.4,2.2,0,0,7);ctx.fill();
      cbLines([[-7.8,-12.8, -5.6,-14.6, -2.6,-13.8],[-8.2,-11, -5.4,-12.8, -1.6,-12.2],[-7.4,-9.6, -4.6,-11.2, -1.6,-10.6]],lt,0.45);
      cbLines([[-8,-12, -5,-13.6, -2,-13],[-7.8,-10.2, -4.4,-12, -1.4,-11.4]],dk2,0.35);ctx.restore();
      const p=cbMemo('coque',()=>cbCap(cbShell(0,1,16,u=>u<0.06?0.4+u*10:0.95,0,0),CB_HL));
      cbBlob([p],col,2.4);
      cbClip(p);
      ctx.fillStyle=sd;ctx.beginPath();cbCR([-10,6, -7,-2, -2,-4, 3,-5, 3,3, -3,8],true);ctx.fill();
      for(let i=0;i<10;i++){const k=i/9;const s=cbS(k*0.12,-0.2-k*4.5);L.push([s[0],s[1], (s[0]-5)*0.5-1,(s[1]-11)*0.5+1.5-k*0.8, -4.4,-10.4])}
      for(let i=0;i<5;i++){const s=cbS(0.75+i*0.05,-0.4);L.push([s[0],s[1], -8.4+i*0.2,-6, -5.8,-10])}
      cbLines(L.filter((_,i)=>i%3),dk,0.38);cbLines(L.filter((_,i)=>!(i%3)),lt,0.45);
      ctx.restore();
      
      break}
  }
}
// mechas que ficam por cima da orelha (depois dela) — hoje nenhum estilo usa
function hairOver(st,col){}

// ---------- barba
function beard(st,col){
  if(!st)return;
  const dk=shade(col,-0.35),lt=shade(col,0.25);
  const region=[1.85,-0.2, 2.6,2.0, 4.6,3.4, 6.8,4.4, 8.0,4.75, 8.0,6.4, 8.9,7.5, 9.6,7.55, 9.9,8.6, 10.0,9.6, 9.2,10.7, 7.4,11.1, 4.6,11.0, 2.2,10.4, 0.5,8.4, -0.4,5.6, 0.2,1.6];
  const must=[8.3,4.4, 9.7,3.85, 10.4,4.3, 10.45,5.0, 9.6,5.3, 8.5,5.45, 7.8,6.1, 7.7,5.2];
  if(st===1){// por fazer
    ctx.save();ctx.beginPath();headPath();ctx.clip();
    ctx.globalAlpha=0.2;cbFill(region,col,0);cbFill(must,col,0);ctx.globalAlpha=1;
    ctx.fillStyle=cbRGBA(col,0.55);
    for(let i=0;i<70;i++){const x=hash(i*1.7+3)*10.4,y=2+hash(i*2.3+5)*9.2;if(x+y*0.55<4||(x>7.4&&y>5.7&&y<7.3))continue;ctx.fillRect(x,y,0.3,0.3)}
    ctx.restore();return}
  if(st===2){cbMustache(must,col,dk,lt);return}
  if(st===3){// cavanhaque: bigode + queixo
    const g=[7.7,6.2, 7.6,7.9, 8.2,9.7, 9.1,11.1, 9.8,10.4, 10.15,8.9, 9.85,7.7, 9.0,7.6, 8.4,7.0];
    cbFill(g,col,1.0);
    ctx.save();ctx.beginPath();cbCR(g,true);ctx.clip();cbLine([8.4,7.8, 8.9,9.5, 9.3,10.6],dk,0.4);cbLine([9.4,7.9, 9.7,9.2],lt,0.35);ctx.restore();
    cbMustache(must,col,dk,lt);return}
  if(st===4){// barba curta: segue a mandíbula; contorno só por fora (queixo e mandíbula)
    ctx.save();ctx.beginPath();cbCR(region,true);ctx.fillStyle=col;ctx.globalAlpha=0.95;ctx.fill();ctx.globalAlpha=1;ctx.clip();
    ctx.fillStyle=dk;for(let i=0;i<70;i++){const x=hash(i*1.9+1)*10.5,y=hash(i*3.1+2)*11;ctx.fillRect(x,y,0.3,0.3)}
    ctx.fillStyle=lt;for(let i=0;i<30;i++){const x=1+hash(i*2.7+4)*8,y=2+hash(i*1.3+6)*5;ctx.fillRect(x,y,0.26,0.26)}
    cbLine([0.6,4, 2.6,7.2, 5.4,9.0, 8.4,9.6],dk,0.45);
    ctx.restore();
    ctx.beginPath();cbCR(region.slice(14,30),false);ctx.strokeStyle=OUT;ctx.lineWidth=1.0;ctx.lineCap='round';ctx.stroke();
    cbMustache(must,col,dk,lt);return}
  if(st===5){// barba cheia: volume abaixo do queixo
    const full=[1.85,-0.4, 2.6,2.0, 4.6,3.4, 6.8,4.4, 8.0,4.75, 7.9,6.5, 8.8,7.55, 9.7,7.5, 10.4,8.6, 11.0,10.3, 10.6,12.2, 9.2,13.6, 7.0,13.9, 7.6,12.6, 5.4,13.2, 3.2,12.2, 3.6,11.2, 1.4,10.4, -0.2,8.2, -0.8,5.0, -0.2,1.6];
    cbFill(full,col,0);
    ctx.save();ctx.beginPath();cbCR(full,true);ctx.clip();
    ctx.fillStyle=dk;ctx.beginPath();cbCR([-1,6, 2,10.6, 6,12.6, 9,13, 11,14, 11,15, -2,15],true);ctx.fill();
    const D=[],Lt=[];for(let i=0;i<9;i++){const k=i/8;(i%3?D:Lt).push([1+k*7,2.4+k*2.4, 1.6+k*7.4,6.6+k*2, 2.2+k*7.4,10.4+k*2.6])}
    cbLines(D,dk,0.4);cbLines(Lt,lt,0.45);
    ctx.restore();
    ctx.beginPath();cbCR(full.slice(14,38),false);ctx.strokeStyle=OUT;ctx.lineWidth=1.1;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
    cbMustache(must,col,dk,lt);return}
}
function cbMustache(m,col,dk,lt){
  cbFill(m,col,0.75);
  ctx.save();ctx.beginPath();cbCR(m,true);ctx.clip();cbLine([8.4,5.2, 9.4,4.7, 10.2,4.8],lt,0.35);cbLine([8.0,5.9, 9.2,5.4, 10.2,5.5],dk,0.4);ctx.restore();
}
