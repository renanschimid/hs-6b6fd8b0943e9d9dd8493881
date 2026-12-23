// Haole Simulator 3D · NÚCLEO (1 de 8 pedaços do antigo jogo.js; ordem de carga: nucleo, mar, controle, fisica, tubo, nota, bateria, hud).
// O que mora aqui: a tela (cv, $, W, H), as réguas do jogo (TROUGH, FACE, MIR, TS, KV...), as contas pequenas que todo mundo usa (clamp, ang, hash, lerp, sstepJ, rr, rngDe),
// o ESTADO que todos leem (mode, t, curlX, camX, P, parts, man, sum, counts, arm, fell, ride, heat, best, keys, ptr, PC) e os AVISOS (hkAvisa, hkModo).
// Tem que ser o primeiro dos 8: os outros usam o que nasce aqui já na hora de carregar.

// Haole Simulator 3D · estado do jogo, entrada (toque, teclado, controle Xbox), física da onda e da prancha,
// mar que muda com o tempo, modo tempestade, manobras, notas dos juízes (regras WSL) e bateria.
// O desenho 3D fica em cenario.js (Three.js). Rivais em rivais.js (RIVAIS), escolha em pickRival() no fim deste arquivo.
//
// A física roda num "mapa" 2D da face da onda: x = ao longo da onda (sentido em que ela quebra),
// y = altura na face (y cresce pra baixo, como no jogo 2D: TROUGH é o pé, lipY(x) é o lip).
// cenario.js transforma (x, y) num ponto da face 3D curvada.
const cv=document.getElementById('c');let ctx=null;   // #c é WebGL (cenario.js); ctx só existe nas prévias 2D do menu
const $=id=>document.getElementById(id);
let W=innerWidth,H=innerHeight;
const TROUGH=440,TAU=Math.PI*2;
// FACE: altura da face (unidades do jogo). 250 ≈ 6 pés. Muda a cada onda conforme o pico e o mar.
let FACE=250;
// Espelho da onda: 1 = direita, -1 = esquerda (a simulação é sempre de direita; o 3D e a entrada são espelhados)
let MIR=1;
// ----- ritmo do jogo
// TS: segundos de jogo por segundo real. KV: escala de todas as velocidades da prancha.
const TS=1.15,KV=0.83,TURN_K=0.8,WAVE_T=22,CURL_V=248;   // WAVE_T e as durações por tipo de pico (len, em waveProfile) são em segundos de jogo: dividir por TS dá o tempo real

function resize(){W=innerWidth;H=innerHeight;if(typeof cena3dResize==='function')cena3dResize()}
addEventListener('resize',resize);

const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const ang=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const hash=n=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)};
const lerp=(a,b,k)=>a+(b-a)*k;

const sstepJ=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};

const rr=(a,b,r)=>a+(b-a)*(r===undefined?Math.random():r);

function rngDe(s){let a=(s>>>0)||1;return function(){a=(a+0x6D2B79F5)>>>0;let x=Math.imul(a^(a>>>15),1|a);x=(x+Math.imul(x^(x>>>7),61|x))^x;return((x^(x>>>14))>>>0)/4294967296}}

// ----- estado
// camX: centro da câmera ao longo da onda (unidades do jogo); serve pra gerar espuma/névoa perto da tela.
let mode='menu',t=0,curlX=0,camX=0,P,parts=[],man,sum,counts,arm,fell,endMsg,endT,ride;
// heat.rival = total final do rival (2 melhores ondas; mapa.js usa esse número). heat.riv = quem é + as 3 notas.
let heat={wave:0,scores:[],rival:0,riv:null};
let best=0;try{best=+localStorage.getItem('mareAltaBest')||0}catch(e){}
const keys={};let ptr={on:false,cx:0,cy:0};

// ----- tela do pico (rodada 3B): o desenho, o toque e o anel ficam em pico.js. PC.on = a tela do pico está sendo desenhada (mode 'pico').
// PC.auto = caminho programático, SEM a tela do pico: startHeat e startLivre já escolhem a onda e o ponto sozinhos (newWave) e endWave abre o cartão de resultado antigo.
// É o que os medidores sem tela (simular.js) e as cenas de foto antigas (t.html) usam. No jogo de verdade pico.js põe PC.auto=false.
const PC={on:false,auto:true};

// ----- avisos (ganchos.js): o miolo só AVISA o que aconteceu; quem ouve (som, gravação, história, replay) não muda a física. hkAvisa não faz nada se ganchos.js não foi carregado.
// HKE é a memória só dos avisos (último modo avisado e se o aviso de tubo está aberto). A física nunca lê isto.
const HKE={modo:'menu',tubo:0};
function hkAvisa(n,d){if(typeof HK!=='undefined')HK.emit(n,d)}
// troca de modo: quem muda o "mode" chama hkModo() no fim; por garantia ela também é chamada a cada quadro (update e tela do pico) e a cada cartão (show)
function hkModo(){if(mode!==HKE.modo){const de=HKE.modo;HKE.modo=mode;hkAvisa('modo',{de,para:mode})}}
// o tubo que estava aberto acabou sem saída (caiu, a vez acabou)
function hkTuboFim(){if(HKE.tubo){HKE.tubo=0;hkAvisa('tuboSai',{ok:false,t:arm.tube/TS})}}
