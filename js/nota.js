// Haole Simulator 3D · NOTA (6 de 8). Quanto vale cada manobra e a nota dos juízes.
// O que mora aqui: add (conta uma manobra), waveRaw, criterios, linhaBase, notaBase, softCap, waveCap, e os 5 juízes (VIES, novosJuizes, judge, mediaWSL).

// ----- manobras
// pts = valor da manobra (0–10) antes de zona crítica, repetição e tamanho da onda.
// Repetir a mesma manobra vale menos (×0.55 a cada vez); perto da crista (zona crítica) vale ×1.25.
function add(name,pts,note,dc){
  const n=counts[name]||0;counts[name]=n+1;
  const d=dc===undefined?P.x-curlX:dc,dF=d/FACE,crit=dF<1.6?lerp(1.25,1,clamp((dF-0.8)/0.8,0,1)):lerp(1,0.35,clamp((dF-1.6)/2,0,1));   // rodada 5: vale mais no bolso e cada vez menos longe da quebra
  const v=pts*Math.pow(0.55,n)*crit*WV.bonus;sum+=v;man.push([name,v]);
  // fluidez: manobra emendada na anterior (até 2.5 s) conta como combinação
  if(t-ride.last<2.5)ride.combos++;ride.last=t;if(crit>1.05)ride.crit++;
  ride.pw.push(clamp(P.s/(BDW().max*KV),0,1.2));
  rumble(140,0.45);pop(name,'+'+v.toFixed(1)+(crit>1.05?' na zona crítica':crit<0.7?' longe da quebra':'')+(note?' · '+note:''));updHud();
  hkAvisa('manobra',{nome:name,pts:v,crit,nota:note||''});
}
// nota "crua" da onda: a melhor manobra pesa mais, depois a 2ª e a 3ª; variedade ajuda; onda pequena tem teto
function waveRaw(){
  if(!man.length)return 0;
  const v=man.map(m=>m[1]).sort((a,b)=>b-a);
  let r=v[0]+0.45*(v[1]||0)+0.2*(v[2]||0);for(let i=3;i<v.length;i++)r+=0.06*v[i];
  r+=Math.min(0.45,0.15*(Object.keys(counts).length-1));
  return softCap(r,WV.cap||10);
}
// critérios do julgamento WSL (0–10 cada): velocidade, potência, fluidez, variedade e dificuldade/comprometimento
function criterios(){
  const bd=BDW(),n=man.length,tm=Math.max(1,ride.time);
  const vel=clamp(ride.spd/tm/(bd.max*KV)*12.5,0,10);
  const pot=n?clamp(ride.pw.reduce((a,b)=>a+b,0)/n*11,0,10):0;
  const flu=n?clamp(10*(1-ride.stall/tm)*(0.55+0.45*Math.min(1,ride.combos/Math.max(1,n-1))),0,10):0;
  const vari=clamp(Object.keys(counts).length*2.2,0,10);
  const dif=n?clamp(ride.crit/n*6+Math.min(4,WV.ft/2.5),0,10):0;
  return{vel,pot,flu,vari,dif}}
// rodada 5: só ficar em pé na onda vale até 1 ponto (linhaBase); as manobras somam em cima. Queda corta a nota pra menos da metade (WV.wipeK)
function linhaBase(){return 0.25+0.75*clamp(ride.time/TS/13,0,1)}
function notaBase(){let base=waveRaw();if(!man.length){const b=ride.time>TS?linhaBase():0;return fell?b*WV.wipeK:b}
  const c=criterios(),k=0.82+0.036*((c.vel+c.pot+c.flu)/3);   // velocidade, potência e fluidez ajustam ±18%
  base=softCap(base*k+linhaBase()*0.6,WV.cap||10);if(fell)base*=WV.wipeK;return clamp(base,0,10)}
function softCap(r,cap){const k=cap*0.75;return r<k?r:k+(cap-k)*(1-Math.exp(-(r-k)/(cap-k)))}
const waveCap=ft=>clamp(4.5+ft*0.9,6,10);

// ----- julgamento (regras WSL): 5 juízes, sai a maior e a menor, nota = média das 3 do meio
// Cada juiz tem um "olho" próprio na bateria (viés de até ±0.2) e varia até ±0.3 por onda.
let VIES=[0,0,0,0,0];
function novosJuizes(){VIES=[0,1,2,3,4].map(()=>(Math.random()-0.5)*0.4)}
function judge(){const base=notaBase();
  return VIES.map(b=>Math.round(clamp(base+b+(Math.random()-0.5)*0.6,0,10)*10)/10)}
function mediaWSL(n){const s=[...n].sort((a,b)=>a-b);return(s[1]+s[2]+s[3])/3}
