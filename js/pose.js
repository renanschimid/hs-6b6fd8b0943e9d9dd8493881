//# pose.js · o cálculo das poses: ossos e joelho (osso, ik2), posaSurfista, posaXbot (mira, giraOsso), poseSurfista (põe o atleta na face da onda) e posaRemada.
//# Dono: Tinoco. Nasceu da divisão do cenario.js (23/12/2026): só mudança de lugar, nenhuma linha de lógica mudou.
//# Os vetores de rascunho _a, _b, _c, _F, _N, _Z e _M moram aqui e são usados também pela câmera, pelos efeitos e pelo draw.
//# Linhas do cenario.js antigo que vieram pra cá: 558 a 634, 1088 a 1211.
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
  const pe1=V3(-f*1.08,0.1,0),pe2=V3(f*1.05,0.1,0),E=C3.eq||{peso:0,bE:0,bD:0},jd=clamp(E.jd||0,0,1),hipY=(xb?0.9-0.43*agacha-0.05*jd:0.74-0.2*agacha)*s,ux=E.ux||0,uz=E.uz||0,kup=E.kup===undefined?1:clamp(E.kup,0,1),dob=clamp(E.dobra||0,0,1),sen=clamp(E.sen||0,0,1);
  const hip=V3((xb?0.03-0.1*agacha:0.03)+E.peso,hipY,(xb?0.03-0.1*agacha:0.05-0.06*agacha)+incl*0.3);
  const toE=V3(pe1.x,0.15*s*0.5+0.06,0.01),toD=V3(pe2.x,0.15*s*0.5+0.06,0.01);
  {const pn=clamp(E.pern||0,0,1);if(pn>0){toE.x-=0.2*pn;toE.y+=0.05*pn;toE.z-=0.12*pn;toD.x+=0.24*pn;toD.y+=0.2*pn;toD.z+=0.16*pn}}   // queda: pernas abertas, uma chutando pra cima
  const Lc=0.45*s,Lk=0.44*s;   // coxa e canela
  // tronco pra frente: deita pro bico (é o que a câmera de frente enxerga) e por cima dos dedos, mais quanto mais agachado. Pegando na borda no ar ele dobra mais ainda
  const ombro=xb?V3(hip.x+(0.07+0.3*agacha+0.34*dob)*s-E.peso*0.5,hip.y+0.5*s*(1-0.36*agacha)-0.2*s*pega-0.31*s*dob,hip.z+0.07+0.22*agacha+incl*(0.32+0.45*dob)+0.16*pega)
    :V3(hip.x+0.16*agacha-E.peso*0.5,hip.y+0.5*s*(1-0.25*agacha),hip.z+0.05+0.2*agacha+incl*0.32);
  // ENDIREITA (o que impedia de parecer deitado de bruços no topo e no pouso): U é o "pra cima" do mundo visto da prancha e T é quanto a prancha está deitada.
  // O corpo gira em volta dos pés rumo a U até o eixo das pernas ficar a Tb da vertical do mundo: Tb acompanha a prancha nas inclinações pequenas e vai
  // parando perto de 50 graus. Depois o tronco tem um limite macio próprio (uns 60 graus da vertical), pra agachamento fundo somado à curva nunca colar o peito na prancha
  const U=V3(ux,(E.uy<0&&ux*ux+uz*uz>1e-6?-1:1)*Math.sqrt(Math.max(0,1-ux*ux-uz*uz)),uz);if(U.lengthSq()<1e-6)U.set(0,1,0);U.normalize();
  {const T=Math.acos(clamp(U.y,-1,1)),LM=0.96,Tb=lerp(T,LM*Math.tanh(0.9*T/LM),kup),pv=_t3.set(0,0.1,0);
    if(T>1e-3&&ux*ux+uz*uz>1e-8){_qS.setFromAxisAngle(_t1.set(uz,0,-ux).normalize(),T-Tb);hip.sub(pv).applyQuaternion(_qS).add(pv);ombro.sub(pv).applyQuaternion(_qS).add(pv);
      ombro.sub(hip).applyAxisAngle(_t1,0.5*Tb*kup*(1-0.85*dob)).add(hip)}   // o tronco se endireita mais que as pernas (na linha reta ele vai quase em pé, mesmo com a prancha deitada na parede)
    const d=_t1.subVectors(ombro,hip),len=d.length();d.multiplyScalar(1/len);const an=Math.acos(clamp(d.dot(U),-1,1)),a0=0.7+0.85*dob,LT=1.06+0.8*dob,kT=kup*(1-0.7*pega);
    if(an>a0&&kT>0){const a2=a0+(LT-a0)*Math.tanh((an-a0)/(LT-a0)),ex=_t2.crossVectors(d,U);if(ex.lengthSq()>1e-8){d.applyAxisAngle(ex.normalize(),(an-a2)*kT);ombro.copy(hip).addScaledVector(d,len)}}
    // as pernas têm que alcançar os dois pés: se o quadril foi longe demais (prancha de bico pra cima com ele em pé), desce o quadril na direção dos pés
    for(let i=0;i<3;i++){const dm=Math.max(_t1.set(hip.x-0.09*s,hip.y,hip.z).distanceTo(toE),_t2.set(hip.x+0.09*s,hip.y,hip.z).distanceTo(toD)),fo=dm-(Lc+Lk)*0.985;
      if(fo<=0)break;_t1.set(-hip.x,0.13-hip.y,-hip.z).setLength(fo*1.15);hip.add(_t1);ombro.add(_t1)}}
  // SENTA NA RABETA (giro do topo). Conta feita no plano que passa pelo comprido da prancha e pelas pernas (elas já estão deitadas de lado o quanto a curva pede):
  // V é o "pra cima" dentro desse plano e B é o "pra trás" (pro lado da rabeta, na horizontal). O quadril fica a 0,4 de perna acima do pé de trás e vai pra trás
  // até a perna da frente quase esticar (é ela que empurra a prancha); o joelho de trás dobra. O tronco deita uns 40 graus pra TRÁS, contados do "pra cima" do mundo
  if(sen>0.01){const Lp=Lc+Lk,Lt=0.955*Lp,ph=Math.atan2(hip.z,Math.max(0.05,hip.y-0.1)),Lz=_t1.set(0,Math.cos(ph),Math.sin(ph)),V=V3(U.x,0,0).addScaledVector(Lz,U.dot(Lz));
    if(V.lengthSq()<1e-4)V.copy(Lz);V.normalize();const B=V3(-1,0,0).addScaledVector(V,V.x);
    if(B.lengthSq()>0.03){B.normalize();const xm=(toE.x+toD.x)/2,h=clamp(0.42/Math.max(0.6,V.dot(U)),0.42,0.62)*Lp,p0=_t2.set(xm+0.09*s-toD.x,0,-toD.z).addScaledVector(V,h),pb=p0.dot(B),di=pb*pb-p0.lengthSq()+Lt*Lt;
      const a=clamp(-pb+(di>0?Math.sqrt(di):0),0.1*s,0.55*s),al=_t3.set(xm,toE.y,0).addScaledVector(V,h).addScaledVector(B,a);al.y=Math.max(al.y,0.34*s);
      {const fo=_t2.set(al.x+0.09*s,al.y,al.z).distanceTo(toD)-Lt;if(fo>0)al.add(_t2.set(toD.x-al.x-0.09*s,toD.y-al.y,toD.z-al.z).setLength(fo))}   // a perna da frente não estica além do que tem
      const dl=al.sub(hip).multiplyScalar(sen);hip.add(dl);ombro.add(dl);
      const d=_t1.subVectors(ombro,hip),len=d.length(),Bu=_t2.set(-1,0,0).addScaledVector(U,U.x);
      if(Bu.lengthSq()>0.03){Bu.normalize();d.multiplyScalar(1/len).lerp(_t3.copy(U).multiplyScalar(0.77).addScaledVector(Bu,0.64),sen).normalize();ombro.copy(hip).addScaledVector(d,len)}}}
  // joelhos: o de trás dobra pra dentro (fica entre o pé e o quadril, como em surfista de verdade); o da frente fica em cima do pé da frente. Na rasgada (jd) o joelho de trás cai pro bico, quase na prancha
  const joe=ik2(V3(hip.x-0.09*s,hip.y,hip.z),toE,Lc,Lk,V3(xb?0.05+0.9*jd+0.5*sen:-0.35,-0.5*jd+0.6*sen,1-0.45*jd-0.4*sen)),jod=ik2(V3(hip.x+0.09*s,hip.y,hip.z),toD,Lc,Lk,V3(xb?0.5:0.35,0,1));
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
  const ab=0.29*s,oE=_t2.clone(),oD=_t3.clone();let cE,mE,cD,mD,gbx=0;
  if(E.uE!==undefined){   // braços soltos (animação do jogo): cada braço tem a sua altura u. -0.4 caído ao lado do corpo, 0 solto e um pouco afastado, 1 aberto em T, 2 esticado pra cima
    const p4=(u,a,b,c,d)=>(u<0?b.lerp(a,Math.min(1,-u/0.4)):u<1?b.lerp(c,u):c.lerp(d,Math.min(1,u-1))).setLength(ab),puxa=(v,x,y,z,k)=>v.lerp(_d.set(x,y,z).setLength(ab),k).setLength(ab);
    const uE=clamp(E.uE,-0.4,2),uD=clamp(E.uD,-0.4,2),tras=clamp(E.tras||0,0,1),fr=clamp(alcance,0,1);
    // (nada de "T" duro: na pose aberta o cotovelo fica dobrado, a mão de trás acima do cotovelo e a da frente mais baixa; pra cima, o braço não trava reto)
    const aE=p4(uE,V3(-0.13,-0.98,0.06),V3(-0.42,-0.86,0.22),V3(-0.84,-0.5,0.2),V3(-0.5,0.82,0.15)),fE=p4(uE,V3(-0.02,-0.93,0.36),V3(-0.2,-0.75,0.62),V3(-0.58,0.24,0.76),V3(-0.1,0.94,0.3));
    const aD=p4(uD,V3(0.13,-0.98,0.06),V3(0.5,-0.8,0.28),V3(0.78,-0.55,0.28),V3(0.5,0.8,0.25)),fD=p4(uD,V3(0.02,-0.93,0.36),V3(0.62,-0.55,0.55),V3(0.84,-0.26,0.48),V3(0.18,0.9,0.4));
    if(tras>0){puxa(aE,-0.6,-0.78,-0.15,tras);puxa(fE,-0.78,-0.6,0.14,tras)}   // cavada: braço de trás baixo e pra trás, quase na água, cotovelo solto
    if(fr>0){puxa(aD,0.8,-0.5,0.3,fr);puxa(fD,0.93,-0.1,0.34,fr)}              // braço da frente apontando pra onde vai (mão acima do cotovelo, não um pau reto)
    if(dob>0){puxa(aD,0.52,-0.7,0.5,0.85*dob);puxa(fD,0.3,-0.93,0.22,0.85*dob);puxa(aE,-0.86,-0.38,-0.22,0.8*dob);puxa(fE,-0.92,-0.16,0.12,0.8*dob)}   // cavada dobrada: mão da frente desce pra água, braço de trás abre pra trás e pra fora, como asa
    const agD=clamp(E.agD||0,0,1);if(agD>0){puxa(aD,0.4,-0.76,0.52,agD);puxa(fD,0.22,-0.92,0.34,agD)}   // rasgada: a mão da frente desce pra água, do lado de dentro da curva
    {const abT=clamp(E.abT||0,0,1),eng=clamp(E.ant||0,0,1),ld=E.lado||1;
      if(abT>0){puxa(aE,-0.97,-0.2,-0.05,abT);puxa(fE,-0.95,-0.12,0.2,abT);puxa(aD,0.97,-0.2,0.02,abT);puxa(fD,0.96,-0.1,0.2,abT)}   // saída da cavada: braços abertos em T
      if(eng>0){puxa(aE,-0.8,0.3,-0.3,eng);puxa(fE,0.72,0.5,0.35,eng);puxa(aD,0.9,-0.25,0.3,0.7*eng);puxa(fD,0.93,-0.15,0.3,0.7*eng)}   // engatilha: o cotovelo de trás sobe dobrado, punho perto da cabeça; o braço da frente fica esticado
      if(sen>0){puxa(aE,-0.3,0.94,-0.05,0.85*sen);puxa(fE,-0.15,0.98,0.05,0.85*sen);puxa(aD,0.92,-0.3,0.18*ld,sen);puxa(fD,0.95,-0.22,0.16*ld,sen)}   // giro do topo: braço de trás reto pro céu, o da frente esticado apontando o destino
      gbx=-ld*(0.8*abT+0.5*eng)}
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
  if(xb){const J={hip,ombro,joe,jod,toE,toD,oE,oD,cE,cD,mE,mD,agacha,giro,pega,borda:bordaP,quad:0.2+0.2*giro,U,dob,gbx};if(so)return J;C3.ultJ=J;posaXbot(p,J)}   // so: só devolve a pose (a levantada mistura ela com a remada)
}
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
  // Com o tronco dobrado (cavada) a parte de CIMA da coluna sobe uns 20 graus: o peito abre, o ombro de trás desce e a cabeça sai do meio dos ombros.
  // (Antes o pescoço é que acompanhava o tronco, e a cabeça ficava encaixada atrás do ombro de trás, que formava um calombo)
  const Uc=J.U||_up,tr=d(J.hip,J.ombro),dbx=J.dob||0;mira(B('Spine'),B('Spine2'),tr,corpo);mira(B('Spine2'),B('Neck'),dbx>0.01?tr.clone().addScaledVector(Uc,0.5*dbx).normalize():tr,corpo);
  giraOsso(B('Spine'),tr,J.giro*0.4,corpo);giraOsso(B('Spine2'),tr,J.giro*0.6,corpo);
  const kU=tr.dot(Uc),kN=0.32;   // a cabeça fica em pé pelo "pra cima" do mundo (não pela normal da prancha), com um resto da inclinação do tronco
  mira(B('Neck'),B('Head'),V3(Uc.x+(tr.x-Uc.x*kU)*kN,Uc.y+(tr.y-Uc.y*kU)*kN,Uc.z+(tr.z-Uc.z*kU)*kN).normalize(),corpo);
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
  const gb=(v,k)=>v.applyAxisAngle(Uc,(J.giro*0.7+(J.gbx||0))*k),kE=1-J.pega;   // os braços giram junto com o tronco (menos a mão que segura a borda), em volta da vertical do mundo: em volta da normal da prancha deitada o braço baixo subia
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
