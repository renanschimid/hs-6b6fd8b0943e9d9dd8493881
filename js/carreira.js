// Carreira guiada: relógio (ano/idade), eras, temporadas com eventos (campeonatos de várias baterias),
// rankings simulados, objetivos ("OBJETIVO ATUAL"), desafios do Véio do Pico e as telas Carreira / aviso.
// Conteúdo adaptado de roteiro/roteiro-haole-simulator.md (eras, quests, Véios, etapas do CT, finais).
//
// Depende de (só na hora da chamada, então pode carregar antes de mapa.js):
//   jogo.js  $, show, startHeat, heat, pickRival, endWave, best2, softCap, waveCap, clamp, TAU, GP, WV, man, fell, mode, rivalNome
//   picos.js PICOS · rivais.js RIVAIS · comissao.js COMISSAO, AMIGOS · mapa.js Carreira, picoPorId, abrirMapa, PICO_ATUAL, hudPico, toast, localTxt
//   menu.js  toMenu, navPad
//
// O que outros módulos usam (CAR):
//   CAR.novaCarreira(d)            começa a vida em 2025 (10 anos) no pico de casa d.casa
//   CAR.migrar(d)                  save antigo (v1/v2) -> v3; chamado por Carreira.carregar()
//   CAR.objetivo()                 {titulo,detalhe,progresso[],premio,fala,pico} do objetivo atual
//   CAR.eventoAtual()              próximo evento da temporada (ou null)  · CAR.eventoNoPico(id)
//   CAR.competir(picoId)           começa a bateria da rodada atual do evento naquele pico
//   CAR.simularEvento()            resolve a etapa atual sem jogar (só etapas do Tour, menos Pipe)
//   CAR.fimBateria(info)           chamado pelo finishHeat de mapa.js; CAR.cartaoBateria(el) escreve o progresso no cartão
//   CAR.abrirCarreira(voltar)      tela Carreira · CAR.pendencia() abre o que bloqueia (fim de temporada / escolha final)
//   CAR.nomeStaff(m)               nome de um membro da comissão (real ou versão fictícia, pelo ajuste 'Nomes reais')
//   carreiraDebug.*                atalhos de teste só pelo console (sem botão na tela)
// Comissão técnica, crew de infância e grana: bloco "COMISSÃO, CREW E GRANA" depois do objeto CAR (regras em BIBLIA.md).
//
// Save (localStorage 'haoleCarreira', v:3): ver CAR.padraoV3 e o resumo no fim do arquivo. Ajustes: localStorage 'haoleAjustes'.

const NASC=2015,ANO0=2025;
const ERAS=[
  {id:'grom',nome:'Grom',idades:'10–12 anos'},
  {id:'sonho',nome:'Sonhando pró',idades:'13–19 anos'},
  {id:'tour',nome:'O Tour',idades:'o CT, até ~35'},
  {id:'ladob',nome:'Lado B',idades:'aposentadoria'}];
// Véio do Pico: mentor fictício de cada casa (roteiro, 4.5)
const VEIOS={saquarema:'Seu Dito Arraia',joaquina:'Mané Juca',itacare:'Mestre Bira',itamambuca:'Tio Caiçara Nenê',arpoador:'Tio Fred da Pedra',
  maresias:'Dona Neide Prancha',snapper:'Uncle Barry “Pelican”',raglan:'Koro Hemi',trestles:'Coach Ray',haleiwa:'Uncle Kimo',ericeira:'Sr. Zé Ouriço',uluwatu:'Pak Made Karang'};
const CIDADES={saquarema:'Saquarema',joaquina:'Florianópolis',itacare:'Itacaré',itamambuca:'Ubatuba',arpoador:'Rio',maresias:'São Sebastião',
  snapper:'Gold Coast',raglan:'Raglan',trestles:'San Clemente',haleiwa:'North Shore',ericeira:'Ericeira',uluwatu:'Bali'};
// Série de Acesso (a "porta" do CT): picos fora da data do CT, na ordem do ano (roteiro 7.2)
const ACESSO_PICOS=['snapper','ericeira','saquarema','haleiwa'];
const PONTOS={base:{1:1000,2:780,3:610,5:475,9:330,17:135},ct:{1:10000,2:7800,3:6085,5:4745,9:3320,17:1330}};

// ----- os degraus da carreira (um por temporada; falhou = repete no ano seguinte)
// tipo: 'copa' (1 campeonato), 'circuito' (várias etapas + ranking), 'sessoes' (baterias soltas, ex.: viagem)
// meta: {col:n} colocação ≤ n no campeonato · {rank:n} posição ≤ n no ranking · {todas:true} jogar tudo
const PASSOS={
  festival:{era:'grom',tipo:'copa',rodadas:['Semifinal','Final'],niveis:[0.9,1.3],campo:8,meta:{col:2},
    nome:d=>'Festival de Verão de '+cidade(d),obj:d=>'Chegue à final do Festival de Verão',
    premio:'Libera o Municipal no ano que vem',
    fala:'Festival de verão. Lycra até o joelho e mãe gritando na areia. Chega na final que o resto é lucro.',
    ok:'Final no primeiro festival. Sua mãe já contou pra rua inteira. Duas vezes.',
    falha:'Perdeu na semi. Acontece. Ano que vem tem festival de novo e você vai estar mais alto.'},
  municipal:{era:'grom',tipo:'copa',rodadas:['Quartas','Semifinal','Final'],niveis:[1.2,1.6,2.0],campo:12,meta:{col:1},
    nome:d=>'Municipal de '+cidade(d),obj:d=>'Vença o Municipal de '+cidade(d),
    premio:'Adesivo da surf shop + vaga no Estadual',
    fala:'Agora é o Municipal. Três baterias e ninguém te dá onda de presente. Vence e a surf shop te dá um adesivo.',
    get ok(){return G('Campeão','Campeã')+' municipal. O dono da surf shop colou um adesivo na sua prancha. Torto. Você não deixa ninguém arrumar.'},
    falha:'Não foi dessa vez. O Municipal volta ano que vem, e você também.'},
  estadual:{era:'grom',tipo:'copa',rodadas:['Quartas','Semifinal','Final'],niveis:[1.6,2.0,2.4],campo:12,meta:{col:3},
    picos:d=>[picoEstadual(d)],nome:d=>nomeEstadual(d),obj:d=>'Fique no pódio (top 3) do '+nomeEstadual(d),
    premio:'Patrocínio de verdade + viagem do patrocinador (era Sonhando pró)',
    fala:'Tem um dono de surf shop que vem ver o Estadual. Fica no pódio que ele lembra seu nome.',
    ok:'Pódio. O cara da surf shop te deu um cartão e um boné. O boné é grande demais. O contrato também.',
    falha:'Fora do pódio. O cara da surf shop foi embora antes da final. Ano que vem ele volta. Você também.'},
  aberto:{era:'sonho',tipo:'copa',rodadas:['Quartas','Semifinal','Final'],niveis:[1.8,2.2,2.6],campo:12,meta:{col:3},
    nome:d=>'Open de '+cidade(d),obj:d=>'Chegue à semifinal do Open de '+cidade(d)+' (top 3)',
    premio:'Um patrocinador finalmente aparece (e banca a viagem)',
    fala:'Ninguém tá vendo. Ótimo: ninguém vê você errar. Chega na semi do Open que alguém começa a ver.',
    ok:'Semi no Open. Apareceu um patrocinador. Paga em bermuda, mas paga a viagem.',
    falha:'Ninguém viu de novo. Trabalha, junta a inscrição e volta ano que vem.'},
  viagem:{era:'sonho',tipo:'sessoes',rodadas:['Sessão'],niveis:[2.0],meta:{todas:true},
    picos:d=>CAR.viagem(d,1),nome:d=>'Viagem do patrocinador',obj:d=>'Surfe os 2 picos da viagem do patrocinador',
    nomeEv:(d,p)=>'Sessão com os locais · '+p.nome,
    premio:'Libera o Circuito Júnior',
    get fala(){return'O patrocinador pagou a passagem. Lá você é '+G('o','a')+' haole. Rema no canto, sorri e surfa bem.'},
    ok:'Voltou com a pele descascando e um amigo novo de outro país. Viagem boa é isso.',falha:''},
  junior:{era:'sonho',tipo:'circuito',rodadas:['Quartas','Semifinal','Final'],niveis:[2.0,2.4,2.8],campo:12,meta:{rank:3},pontos:'base',
    picos:d=>{const v=CAR.viagem(d,1);return[v[0],d.casa,v[1]].filter(Boolean)},
    nome:d=>'Circuito Júnior',obj:d=>'Termine no top 3 do Circuito Júnior',
    premio:'Contrato maior + 2ª viagem + Circuito Qualificatório',
    fala:'Circuito Júnior: três etapas, ranking por pontos. Top 3 e o patrocinador sobe seu contrato.',
    ok:'Top 3 do Júnior. O contrato subiu: agora vem com passagem e uma mochila que você não pediu.',
    falha:'Fora do top 3. O patrocinador “acredita no projeto”. Por mais um ano.'},
  qs:{era:'sonho',tipo:'circuito',rodadas:['Quartas','Semifinal','Final'],niveis:[2.6,3.0,3.4],campo:16,meta:{rank:4},pontos:'base',
    picos:d=>{const v=CAR.viagem(d,2);return[v[0],d.casa,v[1]].filter(Boolean)},
    nome:d=>'Circuito Qualificatório',obj:d=>'Termine no top 4 do Circuito Qualificatório',
    premio:'Vaga na Série de Acesso (a porta do Tour)',
    fala:'Agora é contra adulto. Gente que rema em cima de você “sem querer”. Top 4 e você vai pra Série de Acesso.',
    ok:'Top 4 contra marmanjo. A Série de Acesso te mandou um e-mail. Você leu onze vezes.',
    falha:'Ficou no meio do bolo. O bolo é grande. Ano que vem de novo.'},
  acesso:{era:'sonho',tipo:'circuito',rodadas:['Oitavas','Quartas','Semifinal','Final'],niveis:[3.0,3.3,3.6,3.9],campo:24,meta:{rank:8},pontos:'base',
    picos:d=>ACESSO_PICOS.filter(id=>picoPorId(id)),
    nome:d=>'Série de Acesso',obj:d=>'Termine no top 8 da Série de Acesso: as vagas do Tour',
    nomeEv:(d,p,i,n)=>'Série de Acesso · Etapa '+(i+1)+'/'+n,
    premio:'Vaga no Tour (CT): as 13 etapas do mundo',
    fala:'A porta. Quatro etapas, os 8 primeiros entram no Tour. Não pisca.',
    get ok(){return'Você passou pela porta. '+G('Bem-vindo','Bem-vinda')+' ao Tour. Ninguém vai segurar ela aberta pra você de novo.'},
    falha:'A porta fechou na sua cara. Ela abre de novo ano que vem.'},
  ct:{era:'tour',tipo:'circuito',ct:true,rodadas:['Round 1','Oitavas','Quartas','Semifinal','Final'],niveis:[3.5,3.8,4.1,4.4,4.7],campo:24,meta:{rank:18},pontos:'ct',melhores:10,
    picos:d=>(typeof PICOS!=='undefined'?PICOS:[]).filter(p=>p.wsl).sort((a,b)=>(a.wsl.ordem||99)-(b.wsl.ordem||99)).map(p=>p.id),
    nome:d=>'O Tour '+d.ano,obj:d=>'Fique no top 18 do Tour '+d.ano+' (o título se decide em Pipe)',
    nomeEv:(d,p,i,n)=>'Etapa '+((p.wsl&&p.wsl.ordem)||i+1)+' do Tour · '+p.nome,
    premio:'Título mundial pra quem terminar em 1º depois de Pipe',
    fala:'Treze etapas, Pipe no fim. Fica no top 18 que ninguém te tira daqui. O resto é sonho com pontuação.',
    ok:'Mais um ano no Tour. Ficar é um trabalho. Você fez.',
    falha:'Caiu do Tour. Acontece com gente melhor que você. Série de Acesso de novo.'},
  lendas:{era:'ladob',tipo:'sessoes',rodadas:['Bateria'],niveis:[2.6],meta:{todas:true},
    picos:d=>[d.casa],nome:d=>'Despedida em casa',obj:d=>'Surfe a Bateria das Lendas em '+cidade(d),
    nomeEv:(d,p)=>'Bateria das Lendas · '+p.nome,
    premio:'Escolher o que vem depois do surf (e o epílogo)',
    fala:'Bateria das lendas em casa. Ninguém tá contando ponto. Mentira, todo mundo tá.',
    ok:'A praia inteira na areia. Você saiu da água devagar, pra durar mais.',falha:''},
  caminho:{era:'ladob',tipo:'escolha',nome:d=>'O caminho',obj:d=>'Escolha o que fazer depois do surf',premio:'Epílogo da carreira',
    fala:'E agora? O mar continua lá. Você é que vai ter que achar outro jeito de entrar nele.'}
};
const ORDEM={grom:['festival','municipal','estadual'],sonho:['aberto','viagem','junior','qs','acesso'],tour:['ct'],ladob:['lendas','caminho']};

// ----- desafios do Véio (quests opcionais; dão Fama). Checados a cada onda e no fim de cada evento.
const QUESTS=[
  {id:'parede',era:'grom',nome:'Primeira parede',desc:'Em casa: cavada e batida na mesma onda.',fama:2,
    onda:(o,d)=>o.casa&&o.man.includes('Cavada')&&o.man.includes('Batida')},
  {id:'tubinho',era:'grom',nome:'Tubinho',desc:'Em casa: entre e saia de um tubo.',fama:3,onda:(o,d)=>o.casa&&o.man.includes('Tubo')},
  {id:'nota6',era:'grom',nome:'Nota de gente grande',desc:'Em casa: tire uma onda de 6,0 ou mais.',fama:3,onda:(o,d)=>o.casa&&o.nota>=6},
  {id:'tubo6',era:'sonho',nome:'Tubo de 6 pés em casa',desc:'Em casa, onda de 6+ pés: um tubo (em casa de pouco tubo vale nota 7+).',fama:5,
    onda:(o,d)=>o.casa&&o.ft>=6&&(o.man.includes('Tubo')||((CAR.casaP()||{}).tubo<=2&&o.nota>=7))},
  {id:'respeito',era:'sonho',nome:'Respeito lá fora',desc:'Vença uma bateria num pico da viagem do patrocinador.',fama:5,
    bateria:(b,d)=>b.venceu&&[].concat(d.viagem1||[],d.viagem2||[]).includes(b.pico)},
  {id:'giro',era:'sonho',nome:'Primeiro 360',desc:'Acerte um aéreo 360 numa bateria de campeonato.',fama:6,onda:(o,d)=>o.evento&&o.man.includes('Aéreo 360')},
  {id:'rookie',era:'tour',nome:'Rookie do ano',desc:'Termine a 1ª temporada do Tour no top 10.',fama:8},
  {id:'primeira',era:'tour',nome:'Primeira',desc:'Vença uma etapa do Tour.',fama:10},
  {id:'pipe',era:'tour',nome:'Respeito em Pipe',desc:'Em Pipeline, onda de 8+ pés: um tubo.',fama:8,onda:(o,d)=>o.pico==='pipeline'&&o.ft>=8&&o.man.includes('Tubo')},
  {id:'chopes',era:'tour',nome:'Tubo em Teahupo’o',desc:'Em Teahupo’o, onda de 8+ pés: um tubo. Tubo ou nada.',fama:8,onda:(o,d)=>o.pico==='teahupoo'&&o.ft>=8&&o.man.includes('Tubo')},
  {id:'titulo',era:'tour',nome:'O título',desc:'Termine o Tour em 1º depois de Pipe.',fama:15},
  {id:'ultima',era:'ladob',nome:'Última onda em casa',desc:'Na Bateria das Lendas, tire uma onda de 8,0 ou mais.',fama:5,onda:(o,d)=>o.casa&&o.evento&&o.nota>=8}
];
// finais (roteiro, seção 9)
const CAMINHOS=[
  {id:'tecnico',txt:'Virar técnico(a) da molecada do pico',man:'DO OUTRO LADO DA AREIA',fala:'Apareceu um grom com uma tampa de isopor. Você riu. Depois pegou o apito.'},
  {id:'shaper',txt:'Virar shaper',man:'A PRANCHA QUE VOCÊ VAI COMPRAR',fala:'Pó de espuma no cabelo pro resto da vida. Combina com você.'},
  {id:'escola',txt:'Abrir uma escola de surf em casa',man:'AULA ÀS 7, CHUVA OU SOL',fala:'Prancha de espuma, lycra colorida e um quadro com a tabela das marés.'},
  {id:'voz',txt:'Comentar o Tour na TV',man:'AGORA FALA DEMAIS',fala:'Você criticou a linha de um rookie ao vivo. Ele te ganhou numa bateria há dois anos.',fama:40},
  {id:'sumir',txt:'Sumir numa vila de pescador',man:'ALGUÉM VIU?',fala:'Surfa sozinho às 6 da manhã. Ninguém filma. Melhor onda da sua vida, ninguém viu.'}
];
// nomes gerados (fictícios) pra completar as chaves locais, por categoria: m = masculino, f = feminino, s = sobrenomes
const NOMES={
  BR:{m:['Kauã','Enzo','Pedro','Lucas','Heitor','Caio','Igor','Thiago','Davi','Yuri','Arthur','Bernardo'],f:['Yasmin','Maria Clara','Gabriela','Luana','Bia','Júlia','Rafaela','Nina','Tainá','Alice','Manu','Sofia'],s:['Lima','Souza','Menezes','Prado','Ribeiro','Barros','Teixeira','Cardoso','Nunes','Pires','Moreira','Freitas']},
  AU:{m:['Lachie','Jack','Ollie','Harrison','Cooper','Archie','Riley','Hamish'],f:['Matilda','Isla','Zara','Mia','Ruby','Grace','Chloe','Indi'],s:['Byrne','Walsh','Cross','Fraser','Doyle','Hughes','Kelly','Murray']},
  NZ:{m:['Nikau','Tama','Finn','Ari','Wiremu','Hunter'],f:['Ella','Manaia','Kiri','Mere','Anahera','Isla'],s:['Reid','Tipene','Walker','Ngata','Parata','Hohaia']},
  US:{m:['Tyler','Mason','Logan','Chase','Dylan','Griffin'],f:['Ava','Hailey','Brooke','Kayla','Sierra','Madison'],s:['Brooks','Mendez','Carter','Hayes','Nolan','Pierce']},
  HI:{m:['Keoni','Kainoa','Kekoa','Makana','Koa','Ikaika'],f:['Malia','Noelani','Pua','Leilani','Kalena','Moana'],s:['Akana','Kekona','Kahale','Mahoe','Kalani','Kealoha']},
  PT:{m:['Rodrigo','Afonso','Duarte','Vasco','Tiago','Gonçalo'],f:['Beatriz','Matilde','Leonor','Inês','Carolina','Francisca'],s:['Mota','Lopes','Ferreira','Antunes','Correia','Barata']},
  ID:{m:['Gede','Putu','Made','Komang','Nyoman','Kadek'],f:['Ni Luh','Ayu','Putu','Komang','Kadek','Made'],s:['Artawan','Wirawan','Suarjana','Astawa','Pratama','Sudarma']},
  XX:{m:['Noah','Mateus','Kai','Luca','Theo','Hugo'],f:['Léa','Sofia','Amaia','Chloé','Naia','Lucía'],s:['Duval','Ortega','Silva','Nakamura','Okafor','Moreau']}};
const GRUPO={'Brasil':'BR','Austrália':'AU','Nova Zelândia':'NZ','EUA':'US','EUA (Havaí)':'HI','Portugal':'PT','Indonésia':'ID'};
// ----- categoria (masculino/feminino): baterias e rankings só com rivais da categoria do jogador (CH.genero, personagem.js)
// carreira.js carrega antes de personagem.js (Carreira.carregar roda no load de mapa.js), então lê o save do personagem se CH ainda não existe.
function catJog(){try{if(typeof CH!=='undefined'&&CH)return CH.genero==='f'?'f':'m'}catch(e){}
  try{const s=JSON.parse(localStorage.getItem('mareAltaChar')||'null');return s&&s.genero==='f'?'f':'m'}catch(e){return'm'}}
function G(m,f){return catJog()==='f'?f:m}                       // palavra flexionada pela categoria
function catTxt(a){return catJog()==='f'?(a?'Feminina':'Feminino'):(a?'Masculina':'Masculino')}
function rivaisCat(){const g=catJog()==='f'?'fem':'masc';return(typeof RIVAIS!=='undefined'?RIVAIS:[]).map((r,i)=>({r,i})).filter(x=>x.r&&x.r.nome&&x.r.genero===g)}
function nomeGerado(grp){const nm=NOMES[grp]||NOMES.XX,L=nm[catJog()];return L[Math.floor(Math.random()*L.length)]+' '+nm.s[Math.floor(Math.random()*nm.s.length)]}
// nome do ranking com a categoria: "Circuito Mundial Feminino 2033", "Circuito Júnior Masculino", "Série de Acesso Feminina"
function rotuloRanking(t){const sp=PASSOS[t.passo]||{};return sp.ct?'Circuito Mundial '+catTxt()+' '+t.ano:t.nome+' '+catTxt(t.passo==='acesso')}

// ----- utilidades
const rnd=(a,b)=>a+(b-a)*Math.random();
const gauss=()=>{let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
function D(){return Carreira.dados}
function cidade(d){d=d||D();return CIDADES[d.casa]||((picoPorId(d.casa)||{}).local||'casa').split(',')[0]}
function veio(d){d=d||D();return VEIOS[d.casa]||'O Véio do Pico'}
function idadeDe(ano){return ano-NASC}
function eraInfo(id){return ERAS.find(e=>e.id===id)||ERAS[0]}
function nomeCurto(p){return p?p.nome:'?'}
function uf(p){const s=String(p&&p.local||'').split(',');return s.length>1?s[s.length-1].trim():''}
// Estadual: o pico mais perto de casa no mesmo país (fora do CT, até 600 km); senão em casa
function picoEstadual(d){const c=picoPorId(d.casa);if(!c)return d.casa;
  const alt=Carreira.maisPerto(d.casa,1,p=>p.pais===c.pais&&!p.wsl&&!p.piscina&&Carreira.distKm(c,p)<=600)[0];return alt?alt.id:d.casa}
function nomeEstadual(d){const c=picoPorId(d.casa),p=picoPorId(picoEstadual(d));
  return(c&&p&&c.pais==='Brasil'&&uf(c)===uf(p)?'Estadual':'Regional')+' Sub-12'}
function colPerde(R,i){return[2,3,5,9,17,33][R-1-i]||33}
function slots(N){const a=[1,2];let n=2,p=3;while(a.length<N){for(let i=0;i<n&&a.length<N;i++)a.push(p);n*=2;p=p===3?5:(p-1)*2+1}return a}
function ordinal(n){return n+'º'}
function ptsTxt(n){return Math.round(n).toLocaleString('pt-BR')}

const CAR={ctx:null,ultimo:null,voltar:null,notas:[],

  // ===== save
  padraoV3(){return{v:3,ano:ANO0,era:'grom',passo:'festival',temp:null,fama:0,titulos:[],log:[],quests:{},flags:{},forma:[],
    ct:{temporadas:0,titulos:0,vitorias:0,melhor:null},viagem1:null,viagem2:null,fim:null,tentativas:{},
    grana:0,granaAno:{sal:0,premios:0},comissao:{membros:[],recusados:[],ex:[]},ofertas:[],crew:{amigos:[],irmao:null}}},
  padraoV2(){return this.padraoV3()},
  migrar(d){
    if(!d||typeof d!=='object')return d;
    const v=d.v||1;
    // v1 (protótipo): só casa, liberados e fase local/viagem. A carreira guiada começa do zero, mas os picos liberados e as estatísticas ficam.
    if(v<2){const p=this.padraoV2();for(const k in p)if(d[k]===undefined)d[k]=p[k];d.v=2;
      const vg=(d.viagens||[]).find(x=>/patroc/i.test(x.motivo||''));if(vg&&Array.isArray(vg.ids)&&vg.ids.length)d.viagem1=vg.ids.slice(0,2);
      if(d.casa){d.novidade={tipo:'migrou'};this.construirTemporada(d)}}
    else{const p=this.padraoV3();for(const k in p)if(d[k]===undefined)d[k]=p[k]}
    if((d.v||1)<3)this.migrarV3(d);
    if(d.casa&&!d.temp&&d.era!=='fim'&&PASSOS[d.passo]&&PASSOS[d.passo].tipo!=='escolha')this.construirTemporada(d);
    this.checarCategoria(d,true);
    this.sync(d);return d},
  // ===== categoria: se o save é de outra categoria (ou de antes dela existir), troca o campo da temporada em andamento
  // pelos rivais da categoria atual. Cada novo surfista herda a vaga (pontos e resultados) de um antigo: o ranking continua.
  checarCategoria(d,quieto){d=d||D();if(!d||!d.casa)return false;const c=catJog();if(d.cat===c)return false;
    const antes=d.cat;d.cat=c;
    if(d.crew&&d.crew.irmao){const ir=this.irmaoDeCrew(d);if(!ir||ir.genero!==(c==='f'?'fem':'masc')){d.crew.irmao=null;this.escolherCrew(d)}}
    const t=d.temp,sp=t&&PASSOS[t.passo];
    if(t&&sp&&t.campo&&t.campo.length&&!t.fim){
      const novo=this.montarCampo(d,sp,t.eventos.map(e=>e.pico)),eu=t.campo.find(m=>m.id==='voce'),velho=t.campo.filter(m=>m.id!=='voce').sort((a,b)=>b.pts-a.pts||b.sk-a.sk);
      const nv=novo.filter(m=>m.id!=='voce').sort((a,b)=>b.sk-a.sk),troca=new Map();
      t.campo=[eu||novo[0]].concat(nv.slice(0,velho.length).map((m,i)=>{const o=velho[i];troca.set(o.id,m);return Object.assign(m,{pts:o.pts,res:o.res})}));
      for(const ev of t.eventos)if(ev.estado!=='feito')for(const op of ev.ops){const m=troca.get(op.id);if(m){op.id=m.id;op.nome=m.nomeHud}}
    }else if(t&&sp&&!t.fim&&t.tipo!=='sessoes')this.construirTemporada(d);
    if(antes&&!quieto){const cat=catTxt(true).toLowerCase();
      this.notas.push('Agora você compete na categoria '+cat+(t&&!t.fim&&t.tipo!=='sessoes'?': o campo da temporada '+d.ano+' virou '+G('masculino','feminino')+' (seus pontos ficam).':'.'));
      this.logar(d,'Passou a competir na categoria '+cat+'.','info')}
    if(!quieto)this.salvar();return true},
  novaCarreira(d){Object.assign(d,this.padraoV3());d.cat=catJog();this.construirTemporada(d);
    this.logar(d,'Nasceu em '+NASC+'. Cresceu em '+nomeCurto(picoPorId(d.casa))+'. Aos 10, o mar já mandava em você.','era');
    this.escolherCrew(d);this.abrirTemporada(d,null);this.sync(d);return d},
  sync(d){d=d||D();if(!d)return;d.fase=d.era==='grom'?'local':d.era==='sonho'?'viagem':'pro'},
  salvar(){this.sync();Carreira.salvar()},
  logar(d,txt,tipo){d.log=d.log||[];d.log.push({ano:d.ano,idade:idadeDe(d.ano),txt,tipo:tipo||'info'});if(d.log.length>80)d.log.splice(0,d.log.length-80)},
  casaP(){return picoPorId(D().casa)},

  // picos da 1ª e 2ª viagem do patrocinador (sorteio de mapa.js: mais perto, fora do CT, de preferência a 150+ km)
  viagem(d,n){const k=n===1?'viagem1':'viagem2';
    if(!Array.isArray(d[k])||!d[k].length){const ja=[].concat(d.viagem1||[],n===2?[picoEstadual(d)]:[]);
      d[k]=Carreira.sortearViagem(d.casa,2,ja)}
    return d[k].filter(id=>picoPorId(id))},

  // ===== temporada
  construirTemporada(d){
    const sp=PASSOS[d.passo];if(!sp||sp.tipo==='escolha'){d.temp=null;return}
    let ids=(sp.picos?sp.picos(d):[d.casa]).filter(id=>picoPorId(id));if(!ids.length)ids=[d.casa];
    const n=ids.length,evs=ids.map((id,i)=>{const p=picoPorId(id);
      return{id:'e'+i,pico:id,nome:sp.nomeEv?sp.nomeEv(d,p,i,n):sp.tipo==='circuito'?sp.nome(d)+' · Etapa '+(i+1)+'/'+n:sp.nome(d),
        rodadas:sp.rodadas.slice(),niveis:sp.niveis.map(x=>x+(sp.ct?ajustePico(p):0)),estado:'pendente',rodada:0,ops:[],col:null,pts:null,sim:false}});
    const campo=sp.tipo==='sessoes'?[]:this.montarCampo(d,sp,ids);
    d.temp={ano:d.ano,passo:d.passo,nome:sp.nome(d),tipo:sp.tipo,eventos:evs,campo,fim:false,res:null};
    // libera os picos dos eventos (a viagem e os circuitos te levam pra lá)
    const novos=Carreira.unlockSilencioso?Carreira.unlockSilencioso(ids,sp.nome(d)):[];
    if(novos&&novos.length)d.novidade={tipo:'picos',ids:novos,motivo:sp.tipo==='sessoes'&&d.passo==='viagem'?'Viagem do patrocinador!':sp.nome(d)};
    this.sync(d)},
  montarCampo(d,sp,ids){
    const casa=picoPorId(d.casa)||{},L=sp.niveis.reduce((a,b)=>a+b,0)/sp.niveis.length,N=sp.campo||12;
    const regOf=r=>{const p=r.casa&&picoPorId(r.casa);return p?p.regiao:null};
    let pool=rivaisCat();   // só a categoria do jogador
    if(sp.era==='grom'||d.passo==='aberto')pool=pool.filter(x=>x.r.pais===casa.pais);
    else if(d.passo==='junior'||d.passo==='qs'){const reg=casa.regiao;pool.sort((a,b)=>((b.r.pais===casa.pais)*2+(regOf(b.r)===reg))-((a.r.pais===casa.pais)*2+(regOf(a.r)===reg))||Math.random()-0.5);
      pool=pool.slice(0,Math.round(N*0.5))}
    else pool.sort((a,b)=>(b.r.nivel||3)-(a.r.nivel||3)+rnd(-1.6,1.6));
    const campo=[{id:'voce',nome:'Você',nomeHud:'Você',pais:casa.pais||'',sk:L,pts:0,res:[]}];
    for(const {r,i} of pool){if(campo.length>=N)break;
      campo.push({id:'r'+i,nome:r.nome,nomeHud:rivalNome(r),apelido:r.apelido||'',pais:r.pais||'',casa:r.casa||null,estilo:r.estilo||'',
        sk:L+((+r.nivel||3)-3)*0.28+gauss()*0.3+(r.casa===d.casa?0.25:0),pts:0,res:[]})}
    // elenco real (elenco.js): as vagas que sobram depois dos rivais da história vão pra surfistas de verdade, de preferência do país ou do pico dos eventos
    for(const e of elencoVagas(d,sp,ids,L,N-campo.length,new Set(campo.map(m=>m.nome))))campo.push(membroReal(e,L+(e.nivel-3)*0.28+gauss()*0.3));
    const g=GRUPO[casa.pais]||'XX',usados=new Set(campo.map(m=>m.nome).concat(nomesCrew()));let k=0;
    while(campo.length<N&&k<300){k++;const grp=sp.era==='grom'||Math.random()<0.6?g:Object.keys(NOMES)[Math.floor(Math.random()*8)];
      const nome=nomeGerado(grp);
      if(usados.has(nome))continue;usados.add(nome);
      const pais=Object.keys(GRUPO).find(c=>GRUPO[c]===grp)||'';
      campo.push({id:'g'+k,nome,nomeHud:nome,pais,casa:null,estilo:'',gerado:true,sk:L-0.25+gauss()*0.4,pts:0,res:[]})}
    return campo},
  eventoAtual(){const d=D();const t=d&&d.temp;if(!t||t.fim||d.era==='fim')return null;return t.eventos.find(e=>e.estado!=='feito')||null},
  eventoNoPico(id){const e=this.eventoAtual();return e&&e.pico===id?e:null},
  eventosNoPico(id){const t=D().temp;return t?t.eventos.filter(e=>e.pico===id):[]},
  passo(){return PASSOS[D().passo]||null},
  podeSimular(ev){const sp=this.passo();return!!(ev&&sp&&sp.ct&&ev.pico!=='pipeline')},

  // ===== baterias de evento
  competir(picoId){this.checarCategoria();const ev=this.eventoNoPico(picoId);if(!ev)return false;const p=picoPorId(picoId);
    this.ctx={evId:ev.id,rodada:ev.rodada};PICO_ATUAL=p;window.PICO_ATUAL=p;Carreira.dados.ultimo=picoId;
    if(ev.estado==='pendente'){ev.estado='andamento'}this.salvar();
    if(typeof hudPico==='function')hudPico();
    const h=$('hSpot');if(h)h.textContent=p.nome+' · '+ev.rodadas[ev.rodada];
    startHeat();return true},
  // rival da bateria do evento (substitui pickRival enquanto CAR.ctx existe)
  rivalDaBateria(){const d=D(),ev=d.temp&&d.temp.eventos.find(e=>e.id===this.ctx.evId);if(!ev)return null;
    const sp=PASSOS[d.temp.passo],lv=ev.niveis[ev.rodada]||2,pico=picoPorId(ev.pico);
    const m=this.escolherOponente(ev,lv,sp,pico);this.ctx.op=m;
    return rivalObj(m,lv+clamp((m.sk-lv)*0.3,-0.3,0.3)-this.bonus(d).alivio,pico)},
  escolherOponente(ev,lv,sp,pico){const d=D(),ja=new Set(ev.ops.map(o=>o.id)),ult=ev.rodada===ev.rodadas.length-1;
    let cands=d.temp.campo.filter(m=>m.id!=='voce'&&!ja.has(m.id));
    if(!cands.length){ // sessões (viagem/lendas): rival do pico visitado ou o irmão de crew
      const L=rivaisCat();
      let pref=d.passo==='lendas'?L.filter(x=>x.r.casa===d.casa||x.r.pais===(this.casaP()||{}).pais):L.filter(x=>x.r.casa===ev.pico);
      const reais=elencoSessao(d,ev,pico,lv,!pref.length);
      if(!pref.length)pref=L.filter(x=>x.r.pais===(pico||{}).pais);
      // havendo rival da história e surfista real pra essa sessão, é meio a meio (a história não some atrás da lista de reais)
      if(reais.length&&(!pref.length||Math.random()<0.5)){const e=reais[Math.floor(Math.random()*reais.length)];return membroReal(e,lv+(e.nivel-3)*0.28)}
      if(pref.length){const x=pref[Math.floor(Math.random()*pref.length)];
        return{id:'r'+x.i,nome:x.r.nome,nomeHud:rivalNome(x.r),pais:x.r.pais||'',estilo:x.r.estilo||'',casa:x.r.casa,sk:lv}}
      const g=GRUPO[(pico||{}).pais]||'XX',nome=nomeGerado(g);
      return{id:'gx',nome,nomeHud:nome,pais:(pico||{}).pais||'',sk:lv}}
    // final: de preferência quem é da casa (crew) ou o mais forte que sobrou; antes: alguém do nível da rodada
    const w=cands.map(m=>Math.exp(-Math.abs(m.sk-lv)*2)*(ult&&m.casa===d.casa?3:1)*(ult?1+Math.max(0,m.sk-lv):1));
    let a=Math.random()*w.reduce((x,y)=>x+y,0);for(let i=0;i<cands.length;i++){a-=w[i];if(a<=0)return cands[i]}return cands[cands.length-1]},
  // chamada pelo finishHeat de mapa.js: info {scores, top, rival, venceu, pico}
  fimBateria(info){const d=D();this.ultimo=null;
    const ctx=this.ctx;this.ctx=null;
    if(!d||!d.casa)return;
    // desafios ligados à bateria
    this.checarQuests({bateria:{venceu:info.venceu,pico:info.pico,evento:!!ctx}});
    if(!ctx){this.ultimo={livre:true,pico:info.pico,venceu:!!info.venceu};this.salvar();return}
    const ev=d.temp&&d.temp.eventos.find(e=>e.id===ctx.evId);if(!ev||ev.estado==='feito'){this.salvar();return}
    const op=ctx.op||{id:'?',nome:'Rival',nomeHud:'Rival'};
    ev.ops.push({rodada:ev.rodada,id:op.id,nome:op.nomeHud||op.nome,voce:+info.top.toFixed(2),rival:+(+info.rival).toFixed(2),venceu:!!info.venceu});
    d.forma=(d.forma||[]).concat(+info.top.toFixed(2)).slice(-10);
    const R=ev.rodadas.length,rod=ev.rodada;
    if(info.venceu&&rod<R-1){ev.rodada++;this.ultimo={ev:ev.id,passou:ev.rodadas[rod],prox:ev.rodadas[ev.rodada],venceu:true,pico:ev.pico}}
    else{this.concluirEvento(ev,info.venceu?1:colPerde(R,rod));this.ultimo={ev:ev.id,fim:true,venceu:!!info.venceu,pico:ev.pico}}
    this.salvar()},
  concluirEvento(ev,col){const d=D(),t=d.temp,sp=PASSOS[t.passo];ev.estado='feito';ev.col=col;
    if(t.tipo==='sessoes'){ev.pts=0}
    else{const tab=PONTOS[sp.pontos||'base'];ev.pts=tab[col]||0;
      if(t.campo.length)this.simularCampo(ev,col,tab)}
    const nomeEv=ev.nome;
    ev.grana=t.tipo==='sessoes'?0:this.premioGrana(sp,col);if(ev.grana){d.grana=(d.grana||0)+ev.grana;d.granaAno.premios=(d.granaAno.premios||0)+ev.grana}
    if(col===1&&t.tipo!=='sessoes'){d.titulos.push({ano:d.ano,nome:nomeEv,etapa:!!sp.ct});if(sp.ct){d.ct.vitorias++;this.completarQuest('primeira')}}
    if(t.tipo!=='sessoes')this.logar(d,nomeEv+': '+(col===1?G('campeão','campeã'):ordinal(col)+' lugar')+(ev.sim?' (simulado)':''),col===1?'titulo':'evento');
    else this.logar(d,nomeEv+': '+(ev.ops.length&&ev.ops[ev.ops.length-1].venceu?'venceu a bateria':'perdeu a bateria, mas surfou'),'evento');
    if(t.eventos.every(e=>e.estado==='feito'))t.fim=true},
  // resultado dos outros surfistas no evento: quem te venceu fica na frente; quem você venceu cai na rodada em que te pegou
  simularCampo(ev,col,tab){const t=D().temp,R=ev.rodadas.length;
    const S=slots(t.campo.length),tira=v=>{const i=S.indexOf(v);if(i>=0)S.splice(i,1);return v};
    const col0=new Map();tira(col);col0.set('voce',col);
    for(const o of ev.ops)if(o.venceu&&o.id!=='?'&&!col0.has(o.id))col0.set(o.id,tira(colPerde(R,o.rodada)));
    const algoz=ev.ops.find(o=>!o.venceu);
    const resto=t.campo.filter(m=>!col0.has(m.id)).map(m=>({m,f:m.sk+gauss()*0.75+(algoz&&m.id===algoz.id?50:0)})).sort((a,b)=>b.f-a.f);
    S.sort((a,b)=>a-b);
    resto.forEach((x,i)=>col0.set(x.m.id,S[i]!==undefined?S[i]:33));
    for(const m of t.campo){const c=col0.get(m.id),p=tab[c]||0;m.res.push({ev:ev.id,col:c,pts:p})}
    this.recontar()},
  recontar(){const t=D().temp,sp=PASSOS[t.passo],k=sp.melhores||99;
    for(const m of t.campo){const v=m.res.map(r=>r.pts).sort((a,b)=>b-a).slice(0,k);m.pts=v.reduce((a,b)=>a+b,0)}},
  ranking(){const t=D().temp;if(!t||!t.campo.length)return[];
    return t.campo.slice().sort((a,b)=>b.pts-a.pts||(a.id==='voce'?-1:b.id==='voce'?1:0)).map((m,i)=>Object.assign({pos:i+1},m))},
  minhaPos(){const r=this.ranking();const me=r.find(m=>m.id==='voce');return me?me.pos:null},
  // resolve a etapa atual sem jogar (forma = média das suas últimas baterias de campeonato)
  simularEvento(){const ev=this.eventoAtual();if(!this.podeSimular(ev))return false;const d=D(),pico=picoPorId(ev.pico);
    const f=this.forma()+this.bonus(d).forma;ev.sim=true;ev.estado='andamento';
    while(ev.estado!=='feito'){const lv=ev.niveis[ev.rodada],m=this.escolherOponente(ev,lv,PASSOS[d.temp.passo],pico),r=rivalObj(m,lv,pico);
      const eu=Math.max(0,f+gauss()*1.7),ok=eu>r.total;
      ev.ops.push({rodada:ev.rodada,id:m.id,nome:m.nomeHud,voce:+eu.toFixed(2),rival:r.total,venceu:ok});
      if(ok&&ev.rodada<ev.rodadas.length-1)ev.rodada++;else this.concluirEvento(ev,ok?1:colPerde(ev.rodadas.length,ev.rodada))}
    this.salvar();return ev},
  forma(){const f=D().forma||[];return f.length?f.reduce((a,b)=>a+b,0)/f.length:9},

  // ===== desafios
  onda(o){const d=D();if(!d||!d.casa)return;const p=PICO_ATUAL;
    o.pico=p?p.id:null;o.casa=!!(p&&p.id===d.casa);o.evento=!!this.ctx;this.checarQuests({onda:o})},
  checarQuests(x){const d=D();if(!d||!d.casa)return;
    for(const q of QUESTS){if(d.quests[q.id])continue;if(q.era!==d.era&&!(q.era==='sonho'&&d.era==='tour'))continue;
      let ok=false;try{if(x.onda&&q.onda)ok=q.onda(x.onda,d);else if(x.bateria&&q.bateria)ok=q.bateria(x.bateria,d)}catch(e){}
      if(ok)this.completarQuest(q.id)}},
  completarQuest(id){const d=D(),q=QUESTS.find(x=>x.id===id);if(!q||d.quests[id])return;
    d.quests[id]={ano:d.ano};d.fama=(d.fama||0)+(q.fama||0);this.notas.push('Desafio do Véio cumprido: '+q.nome+' (+'+(q.fama||0)+' fama)');
    this.logar(d,'Desafio: '+q.nome,'quest');this.salvar()},

  // ===== fim de temporada (muda o ano, a idade e, às vezes, a era)
  avaliar(){const d=D(),t=d.temp,sp=PASSOS[t.passo],m=sp.meta||{};
    if(m.todas)return{ok:true,txt:'Feito'};
    if(m.col){const c=t.eventos[0].col;return{ok:c!=null&&c<=m.col,txt:c==null?'—':c===1?G('Campeão','Campeã'):ordinal(c)+' lugar'}}
    if(m.rank){const pos=this.minhaPos();return{ok:pos!=null&&pos<=m.rank,txt:ordinal(pos)+' no ranking',pos}}
    return{ok:true,txt:''}},
  encerrarTemporada(aposentar){const d=D(),t=d.temp;if(!t||!t.fim)return null;
    const sp=PASSOS[t.passo],av=this.avaliar(),antes={ano:d.ano,idade:idadeDe(d.ano),era:d.era,passo:t.passo,nome:t.nome,av,ranking:this.ranking().slice(0,10),eventos:t.eventos.map(e=>({nome:e.nome,col:e.col,pts:e.pts,pico:e.pico}))};
    let campeao=false;
    d.tentativas[t.passo]=(d.tentativas[t.passo]||0)+1;
    if(sp.ct){d.ct.temporadas++;const pos=av.pos;d.ct.melhor=d.ct.melhor==null?pos:Math.min(d.ct.melhor,pos);
      if(pos===1){campeao=true;d.ct.titulos++;d.titulos.push({ano:d.ano,nome:G('CAMPEÃO','CAMPEÃ')+' MUNDIAL '+d.ano,mundial:true});this.completarQuest('titulo')}
      if(d.ct.temporadas===1&&pos<=10)this.completarQuest('rookie')}
    else if(t.tipo==='circuito'&&av.pos===1)d.titulos.push({ano:d.ano,nome:G('Campeão','Campeã')+' do '+t.nome+' '+d.ano});
    this.logar(d,'Fim de '+d.ano+': '+t.nome+' · '+av.txt+(av.ok?' ✓':' ✗'),av.ok?'meta':'falha');
    // próximo degrau
    const prox=this.proximoPasso(d,t.passo,av.ok,aposentar);
    const balanco=this.fecharGrana(d,av);
    d.ano++;const eraAntes=d.era;d.era=prox.era;d.passo=prox.passo;
    if(prox.flags)Object.assign(d.flags,prox.flags);
    if(prox.era==='tour'&&!d.flags.ct){d.flags.ct=true}
    d.novidade=null;
    if(d.era!==eraAntes)this.logar(d,'Começa a era '+eraInfo(d.era).nome+'.','era');
    this.construirTemporada(d);const abertura=this.abrirTemporada(d,eraAntes);this.salvar();
    return Object.assign(antes,{campeao,prox,eraNova:d.era!==eraAntes?d.era:null,motivo:prox.motivo||'',balanco,abertura})},
  proximoPasso(d,passo,ok,aposentar){const idadeNova=idadeDe(d.ano+1);
    if(aposentar)return{era:'ladob',passo:'lendas',motivo:'Você pendurou a lycra.'};
    if(passo==='lendas')return{era:'ladob',passo:'caminho'};
    if(PASSOS[passo].era==='grom'){
      if(ok&&passo==='estadual')return{era:'sonho',passo:'viagem'};
      // aos 13 a era Grom acaba de qualquer jeito: sem pódio no Estadual, começa sem patrocínio (Open de casa)
      if(idadeNova>=13)return{era:'sonho',passo:'aberto',flags:{semPatrocinio:true},motivo:'Fez 13 anos sem patrocínio. A era Sonhando pró começa assim mesmo, do jeito difícil.'};
      if(ok)return{era:'grom',passo:ORDEM.grom[ORDEM.grom.indexOf(passo)+1]};
      return{era:'grom',passo}}
    if(passo==='aberto')return ok?{era:'sonho',passo:'viagem',flags:{semPatrocinio:false}}:{era:'sonho',passo:'aberto'};
    if(passo==='viagem')return{era:'sonho',passo:'junior'};
    if(passo==='junior')return ok?{era:'sonho',passo:'qs'}:{era:'sonho',passo:'junior'};
    if(passo==='qs')return ok?{era:'sonho',passo:'acesso'}:{era:'sonho',passo:'qs'};
    if(passo==='acesso'){if(ok)return{era:'tour',passo:'ct',flags:{caiu:false}};return{era:d.flags.ct?'tour':'sonho',passo:'acesso'}}
    if(passo==='ct'){if(idadeNova>=41)return{era:'ladob',passo:'lendas',motivo:'Aos 40, o corpo decidiu antes de você.'};
      return ok?{era:'tour',passo:'ct'}:{era:'tour',passo:'acesso',flags:{caiu:true},motivo:'Caiu do Tour: volta pra Série de Acesso.'}}
    return{era:d.era,passo}},
  podeAposentar(){const d=D();const i=idadeDe(d.ano);return(d.era==='tour'&&i>=30)||(d.era==='sonho'&&i>=21)},

  // ===== objetivo atual (menu, mapa, cartão de resultado, tela Carreira)
  objetivo(){const d=D();
    if(!d||!d.casa)return{titulo:'Escolha seu pico de casa',detalhe:'Onde você nasceu e aprendeu a surfar. A carreira começa lá, em 2025, aos 10 anos.',progresso:[],premio:'',fala:'',pico:null};
    if(d.era==='fim'&&d.fim)return{titulo:'Carreira encerrada',detalhe:d.fim.manchete,progresso:[],premio:'Forever Grom: dá pra começar uma vida nova no mesmo pico.',fala:d.fim.fala||'',pico:d.casa};
    const sp=PASSOS[d.passo];
    if(sp&&sp.tipo==='escolha')return{titulo:sp.obj(d),detalhe:'Técnico, shaper, escola, TV ou sumir. Abra Carreira ou toque em Jogar.',progresso:[],premio:sp.premio,fala:sp.fala,pico:null};
    const t=d.temp;if(!t)return{titulo:'',detalhe:'',progresso:[],premio:'',fala:'',pico:null};
    if(t.fim){const av=this.avaliar();return{titulo:'Encerre a temporada '+d.ano,detalhe:t.nome+': '+av.txt+(av.ok?' · objetivo cumprido':' · objetivo não cumprido'),progresso:[],premio:'',fala:av.ok?sp.ok:sp.falha||sp.ok,pico:null,fim:true}}
    const ev=this.eventoAtual(),p=picoPorId(ev.pico),R=ev.rodadas.length;
    const prog=ev.rodadas.map((r,i)=>({t:r,st:i<ev.rodada?'ok':i===ev.rodada?'agora':'depois'}));
    let det;
    if(t.tipo==='copa')det=R+(R>1?' baterias':' bateria')+' em '+p.nome+': '+ev.rodadas.join(' → ');
    else if(t.tipo==='circuito'){const i=t.eventos.indexOf(ev),pos=this.minhaPos();det='Etapa '+(i+1)+' de '+t.eventos.length+' em '+p.nome+(i>0?' · você está em '+ordinal(pos):'')+(sp.ct?' · valem os 10 melhores resultados':'')}
    else{const i=t.eventos.indexOf(ev);det=(t.eventos.length>1?'Sessão '+(i+1)+' de '+t.eventos.length+': ':'')+ev.nome}
    let fala=sp.fala;
    if(ev.rodada>0)fala='Passou '+artigo(ev.rodadas[ev.rodada-1])+'. Agora é '+artigo(ev.rodadas[ev.rodada])+'. Não comemora dentro d’água.';
    else if(d.flags.caiu&&d.passo==='acesso')fala='Caiu do Tour. Acontece com gente melhor que você. A porta é a mesma, você que tá mais velho.';
    else if(t.tipo==='circuito'&&t.eventos.indexOf(ev)>0){const pos=this.minhaPos(),m=sp.meta.rank;
      fala=pos<=m?'Você tá em '+ordinal(pos)+'. Dentro. Agora é não fazer besteira.':'Você tá em '+ordinal(pos)+'. Precisa de top '+m+'. Faz a conta e rema.'}
    return{titulo:sp.obj(d),detalhe:det,progresso:prog,premio:sp.premio,fala,pico:ev.pico,ev}},

  // ===== cartão de resultado da bateria (#hCar) e o botão principal (#bAgain)
  cartaoBateria(h){const d=D(),u=this.ultimo,notas=this.notas.splice(0);h.textContent='';h.className='hCar';delete h.dataset.tag;
    const b=$('bAgain');if(b)b.lastChild.textContent='Nova bateria';
    if(!d||!d.casa)return;
    const add=(cls,txt)=>{const e=document.createElement(cls==='b'?'b':'span');if(cls!=='b')e.className=cls;e.textContent=txt;h.appendChild(e);return e};
    if(u&&u.ev){const ev=d.temp&&d.temp.eventos.find(e=>e.id===u.ev);if(ev){h.classList.add('on','evt');
      add('b',ev.nome);
      const pr=document.createElement('span');pr.className='hcProg';
      ev.rodadas.forEach((r,i)=>{const s=document.createElement('i');const okR=i<ev.rodada||(ev.estado==='feito'&&ev.col===1);
        const perdeu=ev.estado==='feito'&&ev.col!==1&&i===ev.rodada;s.className=okR?'ok':perdeu?'x':i===ev.rodada?'agora':'';s.textContent=r;pr.appendChild(s)});
      h.appendChild(pr);
      if(!u.fim){h.dataset.tag='passou!';add('hcTxt','Progresso: '+ev.rodada+'/'+ev.rodadas.length+' vitórias pro título. Próxima: '+u.prox+'.');if(b)b.lastChild.textContent='Próxima bateria: '+u.prox}
      else{const t=d.temp;h.dataset.tag=ev.col===1?G('campeão!','campeã!'):t.tipo==='sessoes'?'feito':'fim';
        add('hcTxt',t.tipo==='sessoes'?'Sessão feita. '+(t.fim?'Temporada completa: veja o resultado.':'Falta '+t.eventos.filter(e=>e.estado!=='feito').length+' (veja no mapa).'):
          (ev.col===1?G('Campeão! ','Campeã! '):G('Eliminado ','Eliminada ')+artigo(ev.rodadas[Math.min(ev.rodada,ev.rodadas.length-1)]).replace(/^(a|o|as) /,m=>({'a ':'na ','o ':'no ','as ':'nas '})[m])+': '+ordinal(ev.col)+' lugar. ')+(ev.pts&&t.tipo==='circuito'?'+'+ptsTxt(ev.pts)+' pts no ranking.':''));
        if(b)b.lastChild.textContent='Ver resultado'}}}
    else{const o=this.objetivo();if(o.titulo){add('hcTxt','Treino livre. Objetivo: '+o.titulo+(o.pico?' (evento em '+nomeCurto(picoPorId(o.pico))+')':'')+'.')}}
    for(const n of notas)add('hcQuest','✶ '+n);
    const lc=u&&(u.fim||u.livre||u.passou)?this.falaCrew(u):null;if(lc)add('hcCrew',lc)},
  // clique no #bAgain do cartão de resultado (captura em mapa.js): true = tratado aqui
  acaoBateria(){const u=this.ultimo;if(!u||!u.ev)return false;
    const d=D(),ev=d.temp&&d.temp.eventos.find(e=>e.id===u.ev);
    if(!u.fim&&ev&&ev.estado!=='feito'){this.competir(ev.pico);return true}
    this.resultadoEvento(ev);return true},

  // ===== telas (aviso genérico e Carreira)
  aviso(o){const box=$('avBox');if(!box)return;
    $('avTag').textContent=o.tag||'';$('avTag').style.display=o.tag?'':'none';
    $('avTit').textContent=o.titulo||'';$('avMan').textContent=o.manchete||'';$('avMan').style.display=o.manchete?'':'none';
    const c=$('avCorpo');c.textContent='';
    const qs=this.notas.splice(0).map(n=>({t:'✶ '+n,cls:'avQuest'}));
    for(const l of (o.linhas||[]).concat(qs)){if(!l)continue;const p=document.createElement('p');if(typeof l==='string')p.textContent=l;else{p.textContent=l.t;if(l.cls)p.className=l.cls}c.appendChild(p)}
    if(o.tabela)c.appendChild(o.tabela instanceof Node?o.tabela:tabela(o.tabela));
    if(o.fala){c.appendChild(falaEl(o.fala,o.quem))}
    const bt=$('avBtns');bt.textContent='';
    (o.botoes||[]).forEach((b,i)=>{const e=document.createElement('button');e.className=i===0?'main':'alt';
      if(i===0){const x=document.createElement('span');x.className='xb a';x.textContent='A';e.appendChild(x)}
      e.appendChild(document.createTextNode(b.txt));if(b.off){e.disabled=true}e.addEventListener('click',b.fn);bt.appendChild(e)});
    box.classList.toggle('larga',!!o.tabela);
    this.voltar=o.voltar||null;
    show('cAviso');document.body.classList.add('inmenu');c.scrollTop=0},
  resultadoEvento(ev){const d=D(),t=d.temp;if(!ev||!t){abrirMapa();return}
    const sp=PASSOS[t.passo],linhas=[];
    for(const o of ev.ops)linhas.push({t:o.nome?(ev.rodadas[o.rodada]+': '+o.voce.toFixed(2)+' × '+o.rival.toFixed(2)+' '+o.nome+(o.venceu?'  ✓':'  ✗')):'',cls:'avOp'});
    let titulo=t.tipo==='sessoes'?(ev.ops.some(o=>o.venceu)?'Venceu a sessão':'Surfou a sessão'):ev.col===1?G('Campeão!','Campeã!'):ordinal(ev.col)+' lugar';
    if(t.tipo==='circuito'){const pos=this.minhaPos(),m=sp.meta.rank,rest=t.eventos.filter(e=>e.estado!=='feito').length;
      linhas.push({t:'Ranking · '+rotuloRanking(t)+': você está em '+ordinal(pos)+' (precisa de top '+m+')'+(rest?' · faltam '+rest+(rest>1?' etapas':' etapa'):' · temporada encerrada'),cls:pos<=m?'avOk':'avNo'})}
    else if(t.tipo==='copa'){const av=this.avaliar();linhas.push({t:'Objetivo: '+sp.obj(d)+(av.ok?' ✓ cumprido':' ✗ não foi dessa vez'),cls:av.ok?'avOk':'avNo'})}
    if(ev.sim){const bf=this.bonus(d).forma;linhas.unshift({t:'Etapa simulada pela sua forma (média '+this.forma().toFixed(2)+(bf?' + comissão '+bf.toFixed(2):'')+').',cls:'muted'})}
    if(ev.grana)linhas.push({t:'Prêmio: +'+ev.grana+' de grana (agora você tem '+d.grana+').',cls:'avPremio'});
    const botoes=[];
    if(t.fim)botoes.push({txt:'Encerrar temporada '+d.ano,fn:()=>this.telaFimTemporada()});
    else{const nx=this.eventoAtual();botoes.push({txt:'Próximo: '+nomeCurto(picoPorId(nx.pico)),fn:()=>abrirMapa()})}
    botoes.push({txt:'Carreira',fn:()=>this.abrirCarreira(()=>this.resultadoEvento(ev))});
    botoes.push({txt:'Menu principal',fn:()=>toMenu()});
    const tabelaR=t.tipo==='circuito'?rankingTabela(this.ranking(),sp.meta.rank,sp.ct?'pts (10 melhores)':'pts'):null;
    const fala=t.fim?null:ev.col===1?'Ganhou. Agora todo mundo vai querer te ganhar. '+G('Bem-vindo.','Bem-vinda.'):ev.col&&ev.col<=3?'Perto. Perto é o lugar mais chato do mundo.':t.tipo==='sessoes'?'Remou no canto, respeitou a fila. Os locais notaram.':'Errou onde? Pensa nisso na volta pra casa. Depois esquece.';
    this.aviso({tag:t.nome+' · '+d.ano,titulo,manchete:ev.nome,linhas,tabela:tabelaR,fala,botoes,voltar:()=>t.fim?this.telaFimTemporada():abrirMapa()})},
  telaFimTemporada(){const d=D(),t=d.temp;if(!t||!t.fim){this.abrirCarreira();return}
    const sp=PASSOS[t.passo],av=this.avaliar(),podeAp=this.podeAposentar()||(sp.ct&&idadeDe(d.ano)>=30);
    const linhas=[{t:(t.tipo==='circuito'?rotuloRanking(t):t.nome)+': '+av.txt,cls:av.ok?'avOk':'avNo'},{t:'Meta: '+sp.obj(d)+(av.ok?' ✓':' ✗')}];
    if(av.ok&&sp.premio&&(!sp.ct||av.pos===1))linhas.push({t:sp.ct?G('CAMPEÃO','CAMPEÃ')+' MUNDIAL '+d.ano:'Prêmio: '+sp.premio,cls:'avPremio'});
    linhas.push({t:'Próximo ano: '+(d.ano+1)+', '+idadeDe(d.ano+1)+' anos.'});
    const tb=t.tipo==='circuito'?rankingTabela(this.ranking(),sp.meta.rank,'pts'):null;
    const fechar=ap=>{const r=this.encerrarTemporada(ap);if(r)this.telaNovaTemporada(r)};
    const botoes=[{txt:'Encerrar '+d.ano+' → '+(d.ano+1),fn:()=>fechar(false)}];
    if(podeAp)botoes.push({txt:'Pendurar a lycra (Lado B)',fn:()=>fechar(true)});
    botoes.push({txt:'Menu principal',fn:()=>toMenu()});
    this.aviso({tag:'Fim da temporada '+d.ano+' · '+idadeDe(d.ano)+' anos',titulo:av.ok?'Objetivo cumprido':'Não foi dessa vez',manchete:manchete(d,t,av),linhas,tabela:tb,
      fala:av.ok?sp.ok:(sp.falha||sp.ok),botoes,voltar:()=>toMenu()})},
  telaNovaTemporada(r){const d=D(),sp=PASSOS[d.passo],o=this.objetivo();
    const linhas=[];if(r.motivo)linhas.push({t:r.motivo,cls:'avNo'});
    if(r.campeao)linhas.push({t:G('CAMPEÃO','CAMPEÃ')+' MUNDIAL '+r.ano+'. O Véio ligou. Ele nunca liga.',cls:'avOk'});
    if(r.eraNova)linhas.push({t:'Nova era: '+eraInfo(r.eraNova).nome.toUpperCase()+' · '+eraInfo(r.eraNova).idades,cls:'avEra'});
    if(sp&&sp.tipo!=='escolha'){linhas.push({t:'Objetivo de '+d.ano+': '+o.titulo,cls:'avObj'});if(o.detalhe)linhas.push(o.detalhe);if(sp.premio)linhas.push({t:'Prêmio: '+sp.premio,cls:'avPremio'})}
    for(const l of this.linhasBalanco(r))linhas.push(l);
    const nv=d.novidade;if(nv&&nv.tipo==='picos'){const n=nv.ids.map(id=>nomeCurto(picoPorId(id)));linhas.push({t:'Picos liberados no mapa: '+n.join(', '),cls:'avPremio'})}
    if(sp&&sp.tipo==='escolha')linhas.push({t:'Objetivo: '+sp.obj(d),cls:'avObj'},resumoCarreira(d));
    const botoes=sp&&sp.tipo==='escolha'?[{txt:'Escolher o caminho',fn:()=>this.telaCaminho()}]:[{txt:'Bora pro mapa',fn:()=>abrirMapa()},{txt:'Carreira',fn:()=>this.abrirCarreira()},{txt:'Menu principal',fn:()=>toMenu()}];
    this.aviso({tag:'Temporada '+d.ano+' · '+idadeDe(d.ano)+' anos · '+eraInfo(d.era).nome,titulo:r.eraNova?eraInfo(r.eraNova).nome:'Temporada '+d.ano,manchete:r.eraNova?introEra(r.eraNova,d):'',linhas,fala:sp?sp.fala:'',botoes,voltar:()=>toMenu()})},
  telaCaminho(){const d=D();const botoes=CAMINHOS.map(c=>({txt:c.txt+(c.fama&&(d.fama||0)<c.fama?' (precisa de '+c.fama+' de fama)':''),off:!!(c.fama&&(d.fama||0)<c.fama),fn:()=>this.escolherCaminho(c.id)}));
    botoes.push({txt:'Menu principal',fn:()=>toMenu()});
    this.aviso({tag:'Lado B · '+idadeDe(d.ano)+' anos',titulo:'E agora?',manchete:'O QUE FICA QUANDO VOCÊ SAI DA ÁGUA',
      linhas:[resumoCarreira(d)],fala:PASSOS.caminho.fala,botoes,voltar:()=>toMenu()})},
  escolherCaminho(id){const d=D(),c=CAMINHOS.find(x=>x.id===id);if(!c)return;
    const lenda=d.ct.titulos>0,nunca=!d.flags.ct;
    d.fim={caminho:id,manchete:(lenda?'O NOME NA PEDRA · ':nunca?'NINGUÉM SABE QUEM É. O PICO SABE. · ':'')+c.man,fala:c.fala,ano:d.ano,idade:idadeDe(d.ano)};
    d.era='fim';d.temp=null;this.logar(d,'Fim da carreira: '+c.man,'era');this.salvar();this.telaEpilogo()},
  telaEpilogo(){const d=D(),f=d.fim;if(!f){toMenu();return}
    const linhas=[resumoCarreira(d),{t:'Onde estão eles agora:',cls:'avObj'}];
    for(const r of ondeEstao(d))linhas.push({t:r,cls:'avOp'});
    for(const a of this.amigosDaCrew(d).slice(0,3))linhas.push({t:a.apelido+' (crew): '+a.arco,cls:'avOp'});
    this.aviso({tag:'Epílogo · '+f.ano+' · '+f.idade+' anos',titulo:'Fim',manchete:f.manchete,linhas,fala:f.fala,
      botoes:[{txt:'Forever Grom: nova vida em '+nomeCurto(this.casaP()),fn:()=>{const casa=d.casa;Carreira.setCasa(casa);abrirMapa()}},{txt:'Menu principal',fn:()=>toMenu()}],voltar:()=>toMenu()})},
  // o que bloqueia o jogo (Jogar e mapa levam pra cá antes): fim de temporada, escolha do caminho
  pendencia(){const d=D();if(!d||!d.casa)return false;
    if(d.era==='fim')return false;
    const sp=PASSOS[d.passo];if(sp&&sp.tipo==='escolha'){this.telaCaminho();return true}
    if(d.temp&&d.temp.fim){this.telaFimTemporada();return true}
    if(!this.adiado&&this.ofertaPendente()){this.telaOferta();return true}
    return false},
  prologo(){const d=D(),p=this.casaP();
    this.aviso({tag:'Lado A · '+NASC+'–'+ANO0,titulo:G('Bem-vindo','Bem-vinda')+' a '+nomeCurto(p),manchete:'GROM DE '+cidade(d).toUpperCase()+' FICA DE PÉ NA ESPUMA E NÃO SAI MAIS DA ÁGUA',
      linhas:['Você nasceu em '+NASC+' em '+localTxt(p)+'. '+veio(d)+' te viu ficar de pé pela primeira vez e não disse nada. No dia seguinte disse: “amanhã de novo”.',
        {t:'Agora é '+ANO0+'. Você tem 10 anos. Objetivo: '+this.objetivo().titulo+'.',cls:'avObj'},
        'Cada temporada é um ano. Cumpra o objetivo da temporada pra subir de degrau: Grom → Sonhando pró → O Tour → Lado B. Treino livre vale pros desafios do Véio.'],
      fala:PASSOS.festival.fala,botoes:[{txt:'Bora pro mapa',fn:()=>abrirMapa()},{txt:'Ver carreira',fn:()=>this.abrirCarreira()}],voltar:()=>abrirMapa()})},
  abrirCarreira(voltar){const d=D();Carreira.carregar();this.checarCategoria();const c=$('carCorpo');if(!c)return;c.textContent='';
    this.voltarCar=voltar||null;
    if(!d.casa){c.appendChild(el2('p','muted','Escolha seu pico de casa no mapa pra começar a carreira.'))}
    else{
      const head=el2('div','carHead');head.appendChild(el2('h2','','Carreira'));
      const chips=el2('div','carChips');
      for(const s of[nomeCurto(this.casaP()),d.era==='fim'?'Fim':String(d.ano),(d.era==='fim'&&d.fim?d.fim.idade:idadeDe(d.ano))+' anos','Fama '+(d.fama||0),'Grana '+(d.grana||0)])chips.appendChild(el2('span','',s));
      head.appendChild(chips);c.appendChild(head);
      // linha do tempo das eras
      const tl=el2('div','carEras'),iE=d.era==='fim'?4:ERAS.findIndex(e=>e.id===d.era);
      ERAS.forEach((e,i)=>{const s=el2('div','ce'+(i<iE?' feito':i===iE?' agora':''));s.appendChild(el2('b','',e.nome));s.appendChild(el2('small','',e.idades));tl.appendChild(s)});
      c.appendChild(tl);
      const g=el2('div','carGrid'),L=el2('div','carCol'),Rr=el2('div','carCol');g.append(L,Rr);c.appendChild(g);
      // objetivo atual
      const o=this.objetivo(),ob=el2('div','carObj');ob.appendChild(el2('span','carK','Objetivo atual'));ob.appendChild(el2('b','',o.titulo));
      if(o.detalhe)ob.appendChild(el2('p','',o.detalhe));
      if(o.progresso&&o.progresso.length){const pr=el2('div','carProg');for(const x of o.progresso)pr.appendChild(el2('i',x.st,x.t));ob.appendChild(pr)}
      if(o.premio)ob.appendChild(el2('p','carPremio','Prêmio: '+o.premio));
      L.appendChild(ob);if(o.fala)L.appendChild(falaEl(o.fala));
      // escada da era
      if(d.era!=='fim'){const es=el2('div','carEscada');es.appendChild(el2('span','carK','Degraus da era '+eraInfo(d.era).nome));
        let ordem=(ORDEM[d.era]||[]).filter(id=>id!=='aberto'||d.flags.semPatrocinio||d.passo==='aberto');
        if(d.era==='tour')ordem=d.passo==='acesso'?['acesso','ct']:['ct'];
        const iP=ordem.indexOf(d.passo);
        ordem.forEach((id,i)=>{const s=PASSOS[id];const li=el2('div','cd'+(i<iP?' feito':i===iP?' agora':''));
          li.appendChild(el2('i','',i<iP?'✓':i===iP?'▶':'○'));li.appendChild(el2('span','',s.obj(d)));es.appendChild(li)});
        const nx=ERAS[ERAS.findIndex(e=>e.id===d.era)+1];if(nx&&d.era!=='tour'){const li=el2('div','cd prox');li.appendChild(el2('i','','→'));li.appendChild(el2('span','','Depois: era '+nx.nome));es.appendChild(li)}
        if(d.era==='tour'){const li=el2('div','cd prox');li.appendChild(el2('i','','→'));li.appendChild(el2('span','','Lado B: a partir dos 30 dá pra pendurar a lycra no fim da temporada'));es.appendChild(li)}
        L.appendChild(es)}
      // direita: ranking ou eventos da temporada
      const t=d.temp,sp=PASSOS[d.passo];
      if(t&&t.tipo==='circuito'){Rr.appendChild(el2('span','carK','Ranking · '+rotuloRanking(t)));Rr.appendChild(rankingTabela(this.ranking(),sp.meta.rank,sp.ct?'pts (10 melhores)':'pts',8))}
      if(t){const ev=el2('div','carEvs');ev.appendChild(el2('span','carK','Temporada '+t.ano+' · '+t.eventos.length+(t.eventos.length>1?' eventos':' evento')));
        const atual=this.eventoAtual();
        for(const e of t.eventos.slice(0,t.tipo==='circuito'&&t.eventos.length>6?99:99)){const r=el2('div','cv'+(e===atual?' agora':e.estado==='feito'?' feito':''));
          r.appendChild(el2('span','',(t.eventos.length>6?'#'+(t.eventos.indexOf(e)+1)+' ':'')+nomeCurto(picoPorId(e.pico))));
          r.appendChild(el2('b','',e.estado==='feito'?(t.tipo==='sessoes'?(e.ops.some(o=>o.venceu)?'venceu':'feito'):e.col===1?'1º 🏆':ordinal(e.col)):e===atual?(e.rodada>0?e.rodadas[e.rodada]:'próximo'):'—'));ev.appendChild(r)}
        Rr.appendChild(ev)}
      // títulos e desafios
      const ti=el2('div','carTit');ti.appendChild(el2('span','carK','Títulos'));
      if(!d.titulos.length)ti.appendChild(el2('p','muted','Nenhum ainda. O '+veio(d)+' também não tem, e olha ele lá.'));
      else for(const x of d.titulos.slice(-6).reverse())ti.appendChild(el2('p',x.mundial?'mundial':'',x.ano+' · '+x.nome));
      Rr.appendChild(ti);
      const qd=el2('div','carQ');qd.appendChild(el2('span','carK','Desafios do Véio'));
      const eraQ=d.era==='fim'?null:d.era;
      for(const q of QUESTS.filter(q=>q.era===eraQ||d.quests[q.id])){const r=el2('div','cq'+(d.quests[q.id]?' feito':''));
        r.appendChild(el2('i','',d.quests[q.id]?'✓':'○'));r.appendChild(el2('span','',q.nome+': '+q.desc));qd.appendChild(r)}
      Rr.appendChild(qd);
      // diário
      const lg=el2('div','carLog');lg.appendChild(el2('span','carK','Diário'));
      for(const x of (d.log||[]).slice(-5).reverse())lg.appendChild(el2('p','',x.ano+' · '+x.idade+' anos · '+x.txt));
      L.appendChild(lg);
      c.appendChild(this.blocoComissaoCrew(d));
    }
    const bm=$('bCarMapa');if(bm){bm.lastChild.textContent=d.casa&&(d.temp&&d.temp.fim||PASSOS[d.passo]&&PASSOS[d.passo].tipo==='escolha')&&d.era!=='fim'?(d.temp&&d.temp.fim?'Encerrar temporada '+d.ano:'Escolher o caminho'):d.era==='fim'?'Ver epílogo':'Ir pro mapa'}
    show('cCarreira');document.body.classList.add('inmenu');c.scrollTop=0;
    const foco=this.focoCar&&$(this.focoCar);this.focoCar=null;(foco||bm)&&(foco||bm).focus({preventScroll:true})},
  // ===== menu principal: quadro OBJETIVO ATUAL
  menuObjetivo(){const e=$('mObj');if(!e)return;e.textContent='';const d=D();this.checarCategoria();
    const bc=$('bCarreira');if(bc)bc.style.display=d&&d.casa?'':'none';
    const cs=$('cStart');if(cs)cs.classList.toggle('temObj',!!(d&&d.casa));
    if(!d||!d.casa){e.style.display='none';return}e.style.display='';
    const o=this.objetivo(),top=el2('div','moTop');
    top.appendChild(el2('span','moEra',d.era==='fim'?'Fim':eraInfo(d.era).nome));
    top.appendChild(el2('span','',(d.era==='fim'?'Carreira encerrada':d.ano+' · '+idadeDe(d.ano)+' anos')+' · '+nomeCurto(this.casaP())));
    e.appendChild(top);e.appendChild(el2('span','moK','Objetivo atual'));e.appendChild(el2('b','moTit',o.titulo));
    if(o.detalhe)e.appendChild(el2('span','moDet',o.detalhe));
    if(o.fala){const f=el2('p','moFala');f.appendChild(el2('b','',voz(d)+': '));f.appendChild(document.createTextNode('“'+o.fala+'”'));e.appendChild(f)}},
  // linha do mapa (#mapObj)
  mapaObjetivo(){const e=$('mapObj');if(!e)return;e.textContent='';const d=D();
    if(!d||!d.casa||MP.modo==='casa'){e.style.display='none';return}e.style.display='';
    const o=this.objetivo();e.appendChild(el2('b','','▶ '+o.titulo));
    if(o.ev){const p=picoPorId(o.ev.pico);e.appendChild(el2('span','',' · '+o.ev.rodadas[o.ev.rodada]+' em '+p.nome))}
    else if(o.detalhe)e.appendChild(el2('span','',' · '+o.detalhe))}
};

// ===================== COMISSÃO, CREW E GRANA (save v3) =====================
// Dados: comissao.js (COMISSAO = roteiro/comissao.json, AMIGOS = crew de roteiro/amigos-e-comissao.md 2.3) e rivais.js (campo crew).
// Regras (resumo; a tabela completa está em BIBLIA.md):
//  · Convites aparecem no começo de cada temporada (máx. 2), pela escada VAGAS abaixo; o jogador aceita ou recusa num cartão.
//  · Cada membro dá: forma (etapas simuladas), alívio no nível do rival nas baterias de campeonato, Fama e % de patrocínio por temporada.
//    Química < 30 corta o efeito pela metade; química sobe a cada temporada junto.
//  · Grana: patrocínio no começo da temporada + prêmios por evento; a comissão cobra no fim da temporada (quem não dá pra pagar sai).
//  · Pessoa real: só papel respeitoso, ≤ 75 anos no ano do convite; o ajuste "Nomes reais / Versões fictícias" troca pelo versaoFicticia.
const AJ_KEY='haoleAjustes';
const AJ={d:null,get(){if(!this.d){try{this.d=JSON.parse(localStorage.getItem(AJ_KEY)||'null')}catch(e){}this.d=Object.assign({nomesReais:true},this.d||{})}return this.d},
  set(k,v){this.get()[k]=v;try{localStorage.setItem(AJ_KEY,JSON.stringify(this.d))}catch(e){}}};
const PAPEL={mentor:'Mentor do pico',olheiro:'Olheiro',tecnico_junior:'Técnico júnior',tecnico_aereo:'Técnico de aéreo',tecnico_selecao:'Técnico de seleção',
  head_coach:'Head coach',shaper:'Shaper',shaper_elite:'Shaper de elite',agente:'Agente',team_manager:'Team manager do patrocinador',
  preparador_fisico:'Preparador físico',psicologa:'Psicóloga esportiva',fisioterapeuta:'Fisioterapeuta',nutricionista:'Nutricionista',
  analista_swell:'Analista de swell',big_wave_guide:'Guia de onda grande',seguranca_aquatica:'Segurança aquática',conselheiro:'Conselheiro',filmmaker:'Filmmaker'};
// escada de convites: na ordem de prioridade; quando(d) olha a temporada que está começando
const VAGAS=[
  {papel:'mentor',tipo:'veio',quando:d=>d.era==='grom'||d.era==='sonho'},
  {papel:'olheiro',quando:d=>d.passo==='estadual'},
  {papel:'mentor',tipo:'lenda',max:2,quando:d=>d.passo==='estadual'||(d.era==='sonho'&&d.passo!=='viagem')},
  {papel:'tecnico_junior',quando:d=>d.era==='sonho'},
  {papel:'team_manager',quando:d=>d.passo==='viagem'},
  {papel:'shaper',quando:d=>d.era==='sonho'},
  {papel:'agente',quando:d=>d.passo==='qs'||d.passo==='acesso'||d.era==='tour'},
  {papel:'preparador_fisico',quando:d=>d.passo==='acesso'||d.era==='tour',eras:['tour']},
  {papel:'conselheiro',quando:d=>d.passo==='qs'||d.passo==='acesso',eras:['sonho']},
  {papel:'head_coach',quando:d=>d.era==='tour'},
  {papel:'shaper_elite',quando:d=>d.era==='tour'},
  {papel:'psicologa',quando:d=>d.era==='tour'&&d.ct.temporadas>=1},
  {papel:'fisioterapeuta',quando:d=>d.era==='tour'&&d.ct.temporadas>=1},
  {papel:'conselheiro',quando:d=>d.era==='tour'&&(d.ct.vitorias>0||(d.fama||0)>=40)},
  {papel:'analista_swell',quando:d=>d.era==='tour'&&d.ct.temporadas>=2},
  {papel:'big_wave_guide',quando:d=>d.era==='tour'&&d.ct.temporadas>=2},
  {papel:'filmmaker',quando:d=>d.era==='tour'&&d.ct.temporadas>=3},
  {papel:'nutricionista',quando:d=>d.era==='tour'&&d.ct.temporadas>=3}];
const MAX_PAGOS={grom:1,sonho:4,tour:6,ladob:0};
const ATTR_SURF=['Tec','Aer','Tubo','Pot','Leit','Cor','Cond','Comp'];
const PREMIO={grom:{1:2,2:1},base:{1:6,2:4,3:3,5:2,9:1},ct:{1:60,2:36,3:24,5:15,9:9,17:4}};
// falas da crew (fictícias, por momento); {a} = apelido
const FALA_CREW={
  vitoria:['{a} gritou tão alto da areia que o juiz olhou pra ver quem era.','{a}: “Eu falei que era a terceira onda. Ninguém me ouve.”','{a} já tá contando pro pico inteiro. Com exagero.','{a} te esperou na beira com a toalha e um biscoito amassado.'],
  derrota:['{a}: “Você caiu na terceira batida. De novo. Eu anotei.”','{a} dividiu o lanche com você na areia sem falar nada. Ajudou.','{a}: “O juiz tava cego. Mas você também remou mal.”','{a}: “Amanhã cedo tem onda. Eu te chamo.”'],
  fora:['{a} mandou mensagem às 3 da manhã: “E aí, como é lá?”','{a} pediu um adesivo do pico novo. Você vai esquecer e dizer que perdeu.','{a} viu a bateria pelo celular e mandou áudio de quatro minutos.'],
  tour:['No grupo da crew, {a} fez um meme da sua cara na entrevista. Tá bom, até.','{a} assistiu de madrugada e ainda foi trabalhar. Diz que nem tá com sono.','{a}: “Lembra quando a gente dividia parafina? Agora você tem um patrocinador de parafina.”']};
function nomesCrew(){const o=[];if(typeof AMIGOS==='undefined')return o;for(const k in AMIGOS)for(const a of AMIGOS[k])o.push(a.nome);return o}
function staffPorId(id){return(typeof COMISSAO!=='undefined'?COMISSAO:[]).find(m=>m.id===id)||null}
function idadeStaff(m,ano){return m&&m.nascimento?ano-m.nascimento:null}
function voz(d){d=d||D();try{const era=d&&d.era,ps=era==='tour'?['head_coach','tecnico_junior']:era==='sonho'?['tecnico_junior']:[];
  for(const p of ps){const m=CAR.membros(d).find(x=>x.m.papel===p);if(m)return CAR.nomeStaff(m.m)}}catch(e){}return veio(d)}

Object.assign(CAR,{
  nomeStaff(m){if(!m)return'?';return m.real&&!AJ.get().nomesReais&&m.versaoFicticia?m.versaoFicticia:m.nome},
  membros(d){d=d||D();return((d.comissao&&d.comissao.membros)||[]).map(x=>({x,m:staffPorId(x.id)})).filter(o=>o.m)},
  // na era Grom ninguém cobra em grana (paga-se com tarefa e respeito, amigos-e-comissao 3.1)
  custoNum(m,d){d=d||D();if(d&&d.era==='grom')return 0;return typeof m.custo==='number'?m.custo:0},
  custoPct(m){const s=String(m.custo||'');return/%$/.test(s)?parseFloat(s)||0:0},
  custoTxt(m){const p=this.custoPct(m),n=this.custoNum(m),d=D();
    if(!p&&!n&&d&&d.era==='grom'&&typeof m.custo==='number'&&m.custo>0)return'de graça na era Grom; depois, '+m.custo+' de grana por temporada';
    return p?p+'% do que você ganhar na temporada':n?n+' de grana por temporada':'de graça'},
  efeito(m,quim){const e=m.efeitos||{},k=quim!=null&&quim<30?0.5:1;let surf=0;for(const a of ATTR_SURF)surf+=Math.max(0,+e[a]||0);
    return{forma:(+e.forma||0)*k,alivio:surf*0.012*k,fama:(+e.Fama||0)*k,patroc:(+e.Grana||0)*5*k,meio:k<1}},
  efeitoTxt(f){const p=[];if(f.forma)p.push('forma +'+f.forma.toFixed(2));if(f.alivio)p.push('rivais −'+f.alivio.toFixed(2)+' de nível');
    if(f.fama)p.push('fama +'+Math.round(f.fama*10)/10+'/ano');if(f.patroc)p.push('patrocínio +'+Math.round(f.patroc)+'%');return p.join(' · ')||'só moral'},
  // soma da comissão (o que a carreira usa)
  bonus(d){d=d||D();const t={forma:0,alivio:0,fama:0,patroc:0};if(!d||d.era==='fim')return t;
    for(const {x,m} of this.membros(d)){const f=this.efeito(m,x.quimica);t.forma+=f.forma;t.alivio+=f.alivio;t.fama+=f.fama;t.patroc+=f.patroc}
    t.forma=Math.min(1,t.forma);t.alivio=Math.min(0.35,t.alivio);return t},

  // ----- crew de infância: 3 amigos do pico de casa (de preferência quem um dia pode virar staff) + o irmão/irmã de crew (rival)
  escolherCrew(d){const L=(typeof AMIGOS!=='undefined'&&AMIGOS[d.casa])||[];if(!d.crew)d.crew={amigos:[],irmao:null};
    if(!d.crew.amigos.length&&L.length){const emb=L.slice().sort(()=>Math.random()-0.5);
      const pick=emb.filter(a=>a.staff).slice(0,2);for(const a of emb)if(pick.length<3&&!pick.includes(a))pick.push(a);
      d.crew.amigos=pick.map(a=>({id:a.id,rel:30}))}
    if(!d.crew.irmao){const R=rivaisCat().map(x=>x.r).filter(r=>Array.isArray(r.crew)&&r.crew.includes(d.casa));   // irmão/irmã da mesma categoria
      const r=R.find(x=>x.casa===d.casa)||R[0];d.crew.irmao=r?r.id:null}},
  amigosDaCrew(d){d=d||D();const L=(typeof AMIGOS!=='undefined'&&AMIGOS[d.casa])||[];return((d.crew&&d.crew.amigos)||[]).map(x=>L.find(a=>a.id===x.id)).filter(Boolean)},
  irmaoDeCrew(d){d=d||D();const id=d.crew&&d.crew.irmao;return id?(typeof RIVAIS!=='undefined'?RIVAIS:[]).find(r=>r.id===id)||null:null},
  // uma linha de vez em quando no cartão de resultado (crew ou comissão)
  falaCrew(u){const d=D();if(!d||!d.casa||d.era==='fim')return null;const am=this.amigosDaCrew(d);
    const emCasa=u.pico===d.casa,ch=emCasa?0.55:0.3;if(Math.random()>ch)return null;
    const ms=this.membros(d).filter(o=>Array.isArray(o.m.fala)&&o.m.fala.length);
    if(ms.length&&(Math.random()<0.35||!am.length)){const o=ms[Math.floor(Math.random()*ms.length)];return this.nomeStaff(o.m)+': “'+staffFala(o.m)+'”'}
    if(!am.length)return null;const a=am[Math.floor(Math.random()*am.length)];
    const k=d.era==='tour'?'tour':!emCasa&&u.ev?'fora':u.venceu?'vitoria':'derrota',L=FALA_CREW[k];
    return L[Math.floor(Math.random()*L.length)].replace('{a}',a.apelido)},

  // ----- convites
  candidatos(d,vaga){const casa=picoPorId(d.casa)||{},meus=new Set(this.membros(d).map(o=>o.m.id)),fora=new Set([].concat(d.comissao.recusados||[],(d.comissao.ex||[]).map(e=>e.id)));
    const crewStaff=new Set(this.amigosDaCrew(d).map(a=>a.staff).filter(Boolean));
    const eras=vaga.eras||(d.passo==='acesso'?['sonho','tour']:[d.era]);
    return(typeof COMISSAO!=='undefined'?COMISSAO:[]).filter(m=>{
      if(m.papel!==vaga.papel||meus.has(m.id)||fora.has(m.id)||(d.ofertas||[]).includes(m.id))return false;
      if(!(m.eraJogador||[]).some(e=>eras.includes(e)))return false;
      if(vaga.tipo==='veio')return m.tipo==='veio'&&m.casa===d.casa;
      if(m.tipo==='veio')return false;
      if(vaga.tipo==='lenda'&&!(m.real&&(m.casa===d.casa||(!m.casa&&m.regiao===casa.pais))))return false;
      if(m.tipo==='crew'&&!crewStaff.has(m.id)&&m.casa!==d.casa)return false;
      const id=idadeStaff(m,d.ano);if(m.real&&id!=null&&(id>75||id<28))return false;
      return true}).map(m=>({m,s:(crewStaff.has(m.id)?6:0)+(m.casa===d.casa?4:0)+(m.regiao===casa.pais?2:0)+(m.regiao==='Internacional'?0.5:0)+Math.random()*1.5}))
      .sort((a,b)=>b.s-a.s).map(o=>o.m)},
  gerarOfertas(d){if(!d.casa||d.era==='fim'||d.era==='ladob')return[];d.ofertas=d.ofertas||[];const novas=[];
    const ms=this.membros(d),pagos=ms.filter(o=>this.custoNum(o.m)||this.custoPct(o.m)).length;
    for(const v of VAGAS){if(novas.length>=2)break;if(!v.quando(d))continue;
      const n=ms.filter(o=>o.m.papel===v.papel).length+(d.ofertas.map(staffPorId).filter(m=>m&&m.papel===v.papel).length);
      if(n>=(v.max||1))continue;
      const c=this.candidatos(d,v)[0];if(!c)continue;
      if((this.custoNum(c)||this.custoPct(c))&&pagos+novas.length>=(MAX_PAGOS[d.era]||0))continue;
      d.ofertas.push(c.id);novas.push(c)}
    return novas},
  ofertaPendente(){const d=D();if(!d||!d.casa||d.era==='fim')return null;
    while(d.ofertas&&d.ofertas.length&&!staffPorId(d.ofertas[0]))d.ofertas.shift();return d.ofertas&&d.ofertas.length?staffPorId(d.ofertas[0]):null},
  aceitar(id){const d=D(),m=staffPorId(id);if(!m)return false;d.ofertas=(d.ofertas||[]).filter(x=>x!==id);
    const amigo=this.amigosDaCrew(d).some(a=>a.staff===id),casa=picoPorId(d.casa)||{};
    const q=amigo?45:m.quimicaInicial!=null?m.quimicaInicial:(m.regiao===casa.pais?30:10);
    d.comissao.membros.push({id,desde:d.ano,quimica:q});
    this.logar(d,PAPEL[m.papel]+': '+this.nomeStaff(m)+' entrou pra sua comissão.','comissao');this.salvar();return true},
  recusar(id){const d=D();d.ofertas=(d.ofertas||[]).filter(x=>x!==id);d.comissao.recusados.push(id);this.salvar()},
  telaOferta(){const d=D(),m=this.ofertaPendente();if(!m){abrirMapa();return}
    const nome=this.nomeStaff(m),casa=picoPorId(d.casa)||{},amigo=this.amigosDaCrew(d).find(a=>a.staff===m.id);
    const q0=amigo?45:m.quimicaInicial!=null?m.quimicaInicial:(m.regiao===casa.pais?30:10),f=this.efeito(m,q0),cn=this.custoNum(m),pode=(d.grana||0)>=cn;
    const sobre=amigo?'Amigo(a) de infância da crew. '+amigo.arco:m.tipo==='veio'?(m.notas||''):m.real?(AJ.get().nomesReais?(m.notas||''):''):(m.notas||'');
    const linhas=[];if(sobre)linhas.push(sobre);
    linhas.push({t:'Efeito: '+this.efeitoTxt(f)+(f.meio?' (química baixa no começo: metade do efeito)':''),cls:'avObj'});
    linhas.push({t:'Custo: '+this.custoTxt(m)+'. Você tem '+(d.grana||0)+' de grana.'+(pode?'':' Não dá pra pagar ainda.'),cls:pode?'':'avNo'});
    const resto=(d.ofertas||[]).length-1;if(resto>0)linhas.push({t:'Depois: mais '+resto+(resto>1?' convites':' convite')+' na mesa.',cls:'muted'});
    if(m.real&&AJ.get().nomesReais)linhas.push({t:'Pessoa real, em papel de homenagem. No jogo só diz frases neutras de treino.',cls:'muted'});
    const seguir=()=>{if(this.ofertaPendente())this.telaOferta();else{const v=this.voltarOferta;this.voltarOferta=null;v?v():abrirMapa()}};
    this.aviso({tag:'Comissão técnica · convite · '+d.ano,titulo:nome,manchete:(PAPEL[m.papel]||m.papel).toUpperCase()+(amigo?' · DA SUA CREW':m.tipo==='veio'?' · O VÉIO DO PICO':m.real?' · LENDA':''),
      linhas,fala:staffFala(m,0),quem:nome,
      botoes:[{txt:'Aceitar'+(cn?' ('+cn+' por temporada)':''),off:!pode,fn:()=>{this.aceitar(m.id);seguir()}},{txt:'Recusar',fn:()=>{this.recusar(m.id);seguir()}},{txt:'Decidir depois',fn:()=>{this.adiado=true;const v=this.voltarOferta;this.voltarOferta=null;v?v():abrirMapa()}}],
      voltar:()=>toMenu()})},

  // ----- grana
  premioGrana(sp,col){const tab=sp.era==='grom'?PREMIO.grom:PREMIO[sp.pontos||'base']||PREMIO.base;let v=0;for(const k of Object.keys(tab).map(Number).sort((a,b)=>b-a))if(col<=k)v=tab[k];return v},
  salario(d){if(d.era==='grom'||d.era==='ladob'||d.era==='fim')return 0;
    let s=d.era==='tour'?Math.min(300,60+Math.round((d.fama||0)*1.5)):d.flags.semPatrocinio&&d.passo==='aberto'?3:({viagem:10,junior:12,qs:18,acesso:d.flags.caiu?30:24})[d.passo]||8;
    return Math.round(s*(1+this.bonus(d).patroc/100))},
  // começo da temporada: quem sai (era/idade), salário do patrocinador, convites
  abrirTemporada(d,eraAntes){const r={saiu:[],sal:0,ofertas:[]};
    for(const o of this.membros(d)){const m=o.m;let mot=null;
      if(m.tipo!=='veio'&&d.era!=='ladob'&&!(m.eraJogador||[]).includes(d.era))mot=({mentor:'continua no pico, torcendo de longe',olheiro:'foi atrás do próximo grom',tecnico_junior:'te entregou pro técnico da próxima fase',
        team_manager:'foi cuidar da próxima viagem de moleque',conselheiro:'segue no seu telefone, pra quando precisar'})[m.papel]||'o trabalho era na fase anterior';
      const id=idadeStaff(m,d.ano);if(m.real&&id!=null&&id>75)mot='passou o apito adiante, aos '+id;
      if(mot){d.comissao.membros=d.comissao.membros.filter(x=>x.id!==m.id);d.comissao.ex.push({id:m.id,ate:d.ano,motivo:mot});r.saiu.push({m,mot})}}
    r.sal=this.salario(d);d.grana=(d.grana||0)+r.sal;d.granaAno={sal:r.sal,premios:0};
    // convite não respondido vence no fim da temporada
    d.ofertas=[];this.adiado=false;r.ofertas=this.gerarOfertas(d);return r},
  // fim da temporada: química, fama da comissão e a conta
  fecharGrana(d,av){const r={custo:0,pct:0,saiu:[],fama:0,sal:(d.granaAno||{}).sal||0,premios:(d.granaAno||{}).premios||0};
    if(d.era==='ladob')return r;
    const ganhos=r.sal+r.premios;
    for(const o of this.membros(d)){o.x.quimica=Math.min(100,(o.x.quimica||10)+10+(av&&av.ok?5:0))}
    let ms=this.membros(d);
    const conta=()=>ms.reduce((a,o)=>a+this.custoNum(o.m)+Math.round(ganhos*this.custoPct(o.m)/100),0);
    while(ms.length&&conta()>(d.grana||0)){const caro=ms.slice().sort((a,b)=>this.custoNum(b.m)-this.custoNum(a.m))[0];if(!this.custoNum(caro.m)&&!this.custoPct(caro.m))break;
      ms=ms.filter(o=>o!==caro);d.comissao.membros=d.comissao.membros.filter(x=>x.id!==caro.m.id);d.comissao.ex.push({id:caro.m.id,ate:d.ano,motivo:'sem grana pra pagar'});r.saiu.push({m:caro.m,mot:'não deu pra pagar a temporada'})}
    r.custo=conta();d.grana=(d.grana||0)-r.custo;
    const f=Math.round(this.bonus(d).fama);if(f){d.fama=(d.fama||0)+f;r.fama=f}
    return r},
  linhasBalanco(r){const L=[],b=r.balanco,a=r.abertura,d=D();if(!b&&!a)return L;
    const p=[];if(b&&b.premios)p.push('+'+b.premios+' em prêmios');if(b&&b.custo)p.push('−'+b.custo+' pra comissão');if(a&&a.sal)p.push('+'+a.sal+' do patrocínio de '+d.ano);
    if(p.length)L.push({t:'Grana: '+p.join(' · ')+'. Saldo: '+(d.grana||0)+'.'});
    if(b&&b.fama)L.push({t:'A comissão te rendeu +'+b.fama+' de fama.'});
    const sai=[].concat(b?b.saiu:[],a?a.saiu:[]);
    if(sai.length)L.push({t:'Saíram da comissão: '+sai.map(s=>this.nomeStaff(s.m)+' ('+s.mot+')').join('; ')+'.',cls:'avNo'});
    if(a&&a.ofertas.length)L.push({t:'Convite'+(a.ofertas.length>1?'s':'')+' pra comissão: '+a.ofertas.map(m=>this.nomeStaff(m)+' ('+(PAPEL[m.papel]||m.papel).toLowerCase()+')').join(', ')+'. Aparece'+(a.ofertas.length>1?'m':'')+' quando você for pro mapa.',cls:'avPremio'});
    return L},

  // ----- tela Carreira: comissão + crew
  blocoComissaoCrew(d){const g=el2('div','carGrid carStaff'),L=el2('div','carCol'),R=el2('div','carCol');g.append(L,R);
    const hd=el2('div','carKRow');hd.appendChild(el2('span','carK','Comissão técnica'));
    const bt=el2('button','alt carMini',AJ.get().nomesReais?'Nomes: reais':'Nomes: fictícios');bt.id='bNomes';bt.title='Trocar nomes reais por versões fictícias';
    bt.addEventListener('click',()=>{AJ.set('nomesReais',!AJ.get().nomesReais);this.focoCar='bNomes';this.abrirCarreira(this.voltarCar)});hd.appendChild(bt);L.appendChild(hd);
    const ms=this.membros(d);
    if(!ms.length)L.appendChild(el2('p','muted','Ninguém ainda. Convites aparecem no começo das temporadas.'));
    for(const {x,m} of ms){const r=el2('div','cs');const top=el2('div','csTop');top.appendChild(el2('b','',this.nomeStaff(m)));top.appendChild(el2('span','csPapel',PAPEL[m.papel]||m.papel));r.appendChild(top);
      const f=this.efeito(m,x.quimica);r.appendChild(el2('span','csEf',this.efeitoTxt(f)+' · química '+(x.quimica||0)+(f.meio?' (½)':'')+' · '+(this.custoNum(m)?this.custoNum(m)+'/temp.':this.custoPct(m)?this.custoPct(m)+'%':'grátis')));
      if(m.fala&&m.fala.length)r.appendChild(el2('p','csFala','“'+m.fala[(d.ano+m.id.length)%m.fala.length]+'”'));L.appendChild(r)}
    const b=this.bonus(d);if(ms.length)L.appendChild(el2('p','csSoma','Somando: '+this.efeitoTxt(b)+'. Forma vale nas etapas simuladas; o nível do rival, nas baterias de campeonato.'));
    const of=this.ofertaPendente();if(of)L.appendChild(el2('p','csSoma csOf','Convite na mesa: '+this.nomeStaff(of)+' ('+(PAPEL[of.papel]||of.papel).toLowerCase()+'). Aperte “Ver convite”.'));
    if(ms.some(o=>o.m.real)&&AJ.get().nomesReais)L.appendChild(el2('p','muted csNota','Pessoas reais em papel de homenagem: no jogo só dizem frases neutras de treino.'));
    R.appendChild(el2('span','carK','Crew de infância · '+nomeCurto(this.casaP())));
    const ir=this.irmaoDeCrew(d);if(ir){const r=el2('div','cs');const top=el2('div','csTop');top.appendChild(el2('b','',rivalNome(ir)));top.appendChild(el2('span','csPapel',ir.genero==='fem'?'irmã de crew · rival':'irmão de crew · rival'));r.appendChild(top);
      r.appendChild(el2('p','csFala',ir.personalidade||ir.estilo||''));R.appendChild(r)}
    for(const a of this.amigosDaCrew(d)){const r=el2('div','cs');const top=el2('div','csTop');top.appendChild(el2('b','',a.nome.split(' ')[0]+' “'+a.apelido+'” '+a.nome.split(' ').slice(1).join(' ')));
      top.appendChild(el2('span','csPapel',a.staff&&d.comissao.membros.some(x=>x.id===a.staff)?'na sua comissão':'crew'));r.appendChild(top);r.appendChild(el2('p','csFala',a.pers));R.appendChild(r)}
    return g},
  // save v2 -> v3: comissão, crew e grana (quem já está no meio da carreira ganha um caixa inicial e os convites da era)
  migrarV3(d){const p=this.padraoV3();for(const k of['grana','granaAno','comissao','ofertas','crew'])if(d[k]===undefined||d[k]===null)d[k]=p[k];
    d.v=3;if(!d.casa)return;
    if(!d.grana)d.grana={grom:0,sonho:10,tour:80,ladob:0,fim:0}[d.era]||0;
    this.escolherCrew(d);if(d.era!=='fim'&&!(d.ofertas||[]).length)this.gerarOfertas(d);
    this.logar(d,'Sua crew de infância e a comissão técnica chegaram no jogo.','comissao')}
});
const _abrirCarreira=CAR.abrirCarreira;
CAR.abrirCarreira=function(v){_abrirCarreira.call(this,v);const bm=$('bCarMapa'),d=D();if(bm&&d&&d.casa&&d.era!=='fim'&&!(d.temp&&d.temp.fim)&&this.ofertaPendente())bm.lastChild.textContent='Ver convite'};
$('bNomesAj')&&$('bNomesAj').addEventListener('click',e=>{AJ.set('nomesReais',!AJ.get().nomesReais);e.currentTarget.lastChild.textContent=ajTxt()});
// Pessoa real com o nome real ligado NÃO recebe fala inventada: só frases neutras de treino, iguais pra todos.
// As falas de personagem (m.fala) ficam pros fictícios e pra versão fictícia da pessoa.
const STAFF_NEUTRAS=['Boa sessão hoje.','Bom treino.','Vamos pra próxima bateria.','Foco na próxima onda.'];
function staffFala(m,i){if(!m)return'';
  if(m.real&&AJ.get().nomesReais)return STAFF_NEUTRAS[i==null?Math.floor(Math.random()*STAFF_NEUTRAS.length):i%STAFF_NEUTRAS.length];
  const f=Array.isArray(m.fala)?m.fala:[];return f.length?f[i==null?Math.floor(Math.random()*f.length):i%f.length]:''}
function ajTxt(){return'Comissão técnica: '+(AJ.get().nomesReais?'nomes reais':'versões fictícias')}
if($('bNomesAj'))$('bNomesAj').lastChild.textContent=ajTxt();

// ----- peças de UI
function el2(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function falaEl(txt,quem){const p=el2('p','carFala');p.appendChild(el2('b','',(quem||voz())+':'));p.appendChild(document.createTextNode(' “'+txt+'”'));return p}
function tabela(o){const tb=el2('table','carTab');if(o.cab){const tr=el2('tr');for(const c of o.cab)tr.appendChild(el2('th','',c));tb.appendChild(tr)}
  for(const l of o.linhas){const tr=el2('tr',l.cls||'');for(const c of l.c)tr.appendChild(el2('td','',c));tb.appendChild(tr)}return tb}
function rankingTabela(rk,corte,unid,max){max=max||10;const me=rk.find(m=>m.id==='voce');let L=rk.slice(0,max);
  if(me&&me.pos>max)L=L.slice(0,max-1).concat([null,me]);
  return tabela({cab:['#','Surfista',unid],linhas:L.map(m=>m?{c:[String(m.pos),m.nomeHud+(m.pais&&m.id!=='voce'?' · '+m.pais:''),ptsTxt(m.pts)],cls:(m.id==='voce'?'eu':'')+(m.pos<=corte?' dentro':'')+(m.pos===corte?' corte':'')}:{c:['…','',''],cls:'gap'})})}
function ajustePico(p){if(!p)return 0;return 0.15*(((+p.forca||3)+(+p.tubo||3))/2-3.5)}
function artigo(r){return(/^(Final|Semifinal|Sessão|Bateria)/.test(r)?'a ':/^(Quartas|Oitavas)/.test(r)?'as ':'o ')+r}
// as 3 ondas do rival no mesmo modelo de pickRival (jogo.js), com nível contínuo
function gerarOndas(nv,sp){const tz=sp&&Array.isArray(sp.tamanho)?sp.tamanho:[6,6],ft=((+tz[0]||6)+(+(tz[1]||tz[0])||6))/2*0.85,cap=waveCap(ft);
  const mean=3.3+(clamp(nv,0.3,5.6)-1)*0.925;
  return[0,1,2].map(()=>{const x=Math.random()<0.15?0.4+Math.random()*2.4:clamp(mean+gauss()*1.1,0.5,10);return Math.round(softCap(x,cap)*100)/100})}
function rivalObj(m,nv,sp){const ondas=gerarOndas(nv,sp);
  return{nome:m.nome,apelido:m.apelido||'',pais:m.pais||'',estilo:m.estilo||'',nivel:clamp(Math.round(nv),1,5),nomeHud:m.nomeHud||m.nome,ondas,vistas:0,total:+best2(ondas).toFixed(2)}}
function manchete(d,t,av){const c=cidade(d).toUpperCase(),i=idadeDe(d.ano);
  if(t.passo==='ct')return av.pos===1?G('CAMPEÃO MUNDIAL: O','CAMPEÃ MUNDIAL: A')+' GROM DE '+c+' VENCEU O MUNDO':av.ok?'GROM DE '+c+' TERMINA O ANO EM '+av.pos+'º NO TOUR':'GROM DE '+c+' CAI DO TOUR E PROMETE VOLTAR';
  if(av.ok)return{festival:'COM '+i+' ANOS, GROM DE '+c+' CHEGA À FINAL E A MÃE PERDE A VOZ',municipal:G('CAMPEÃO','CAMPEÃ')+' MUNICIPAL! ADESIVO TORTO NA PRANCHA',estadual:'PÓDIO NO '+nomeEstadual(d).toUpperCase()+': SURF SHOP DE OLHO',
    aberto:'NINGUÉM VIA. AGORA VÊ.',viagem:'GROM DE '+c+' VOLTA DA VIAGEM COM A PELE DESCASCANDO',junior:'TOP 3 NO JÚNIOR: CONTRATO SOBE',qs:'CONTRA ADULTO, GROM DE '+c+' FICA NO TOP 4',acesso:'A PORTA ABRIU: GROM DE '+c+' VAI PRO TOUR',lendas:'A PRAIA INTEIRA NA AREIA PRA DESPEDIDA'}[t.passo]||'TEMPORADA FECHADA';
  return{festival:'GROM DE '+c+' PERDE NA SEMI E JURA VINGANÇA PRO ANO QUE VEM',municipal:'O MUNICIPAL ESCAPOU. O GROM, NÃO',estadual:'FORA DO PÓDIO: SURF SHOP FOI EMBORA ANTES DA FINAL',aberto:'NINGUÉM VIU DE NOVO',
    junior:'MEIO DO BOLO NO JÚNIOR',qs:'O BOLO É GRANDE',acesso:'A PORTA FECHOU NA CARA'}[t.passo]||'ANO QUE VEM TEM MAIS'}
function introEra(id,d){return{sonho:'O CORPO MUDOU, A PRANCHA MUDOU, O MAR FICOU MAIOR',tour:'TREZE ETAPAS, QUATRO CONTINENTES, PIPE NO FIM',ladob:'O CORPO DÓI ANTES DA BATERIA, NÃO DEPOIS',grom:'O MUNDO É O PICO'}[id]||''}
function resumoCarreira(d){const t=d.titulos.filter(x=>x.mundial).length,ev=d.titulos.filter(x=>!x.mundial&&!x.etapa).length;
  return'Carreira: '+(d.flags.ct?d.ct.temporadas+(d.ct.temporadas===1?' temporada':' temporadas')+' no Tour, '+d.ct.vitorias+(d.ct.vitorias===1?' vitória de etapa':' vitórias de etapa')+(t?', '+t+(t>1?' títulos mundiais':' título mundial'):'')+'. ':'nunca chegou ao Tour. ')+ev+' '+(ev===1?'título':'títulos')+' fora do Tour. Fama '+(d.fama||0)+'.'}
function ondeEstao(d){const L=(typeof RIVAIS!=='undefined'?RIVAIS:[]).filter(r=>r&&r.arco);const casa=picoPorId(d.casa)||{};
  const pref=L.filter(r=>r.casa===d.casa||r.pais===casa.pais).concat(L.filter(r=>!(r.casa===d.casa||r.pais===casa.pais)).sort(()=>Math.random()-0.5));
  const out=[];for(const r of pref){const m=String(r.arco).match(/Era 4:\s*([^]*?\.)(\s|$)/);if(m){out.push(rivalNome(r)+': '+m[1].replace(/ ou [^.]*epílogo/,''))}if(out.length>=4)break}return out}

// ----- elenco real (elenco.js): surfistas de verdade nas baterias. Só nome, país e nível: nenhuma fala nem história é atribuída a eles.
// Sem o arquivo elenco.js tudo aqui devolve vazio e o jogo segue só com os rivais da história e os nomes gerados.
// O ajuste que já existia na tela Carreira ("Nomes: reais / fictícios") também vale aqui: em "fictícios" nenhum surfista real entra em campo novo nem em bateria.
function elencoCat(){return typeof elencoAtivos==='function'&&AJ.get().nomesReais?elencoAtivos(catJog()==='f'?'fem':'masc'):[]}
function membroReal(e,sk){return{id:'e_'+e.id,nome:e.nome,nomeHud:e.nome,apelido:'',pais:elencoPais(e),casa:e.pico||null,estilo:e.estilo||'',real:true,sk,pts:0,res:[]}}
function sorteiaPeso(L,w){let a=Math.random()*w.reduce((x,y)=>x+y,0);for(let i=0;i<L.length;i++){a-=w[i];if(a<=0)return i}return L.length-1}
// n surfistas reais pro campo de um passo da carreira. O nível tem que caber no do evento (de L-1,2 a L+1): campeão mundial não aparece em circuito pequeno.
// Na era grom (campeonatos de criança) não entra ninguém de verdade; no aberto local, só gente do país da casa.
function elencoVagas(d,sp,ids,L,n,usados){if(n<=0||sp.era==='grom')return[];
  const casa=picoPorId(d.casa)||{},evP=new Set(ids||[]),evPais=new Set((ids||[]).map(id=>(picoPorId(id)||{}).pais).filter(Boolean));
  let pool=elencoCat().filter(e=>!usados.has(e.nome)&&e.nivel>=L-1.2&&e.nivel<=L+1);
  if(d.passo==='aberto')pool=pool.filter(e=>elencoPais(e)===casa.pais);
  if(d.passo==='junior')pool=pool.filter(e=>e.nascimento>=2000);   // circuito júnior: só a geração mais nova
  const perto=d.passo==='junior'||d.passo==='qs',out=[];
  while(out.length<n&&pool.length){const w=pool.map(e=>{const p=elencoPais(e);return(1+(evPais.has(p)?3:0)+(p===casa.pais?(perto?8:2):0)+(e.pico&&evP.has(e.pico)?4:0))*(0.6+0.2*e.nivel)*(/hoje/.test(e.epoca||'')?1.8:1)});
    out.push(pool.splice(sorteiaPeso(pool,w),1)[0])}
  return out}
// sessões (viagem, lendas): reais do pico visitado; sem rival da história nesse pico (semHistoria), também os do país com nível parecido. Lendas: os grandes do país da casa.
function elencoSessao(d,ev,pico,lv,semHistoria){const R=elencoCat(),pais=(pico||{}).pais;
  if(d.passo==='lendas'){const cp=(picoPorId(d.casa)||{}).pais;return R.filter(e=>e.nivel>=4&&(elencoPais(e)===cp||e.pico===d.casa))}
  const doPico=R.filter(e=>e.pico===ev.pico);if(doPico.length||!semHistoria)return doPico;
  return R.filter(e=>elencoPais(e)===pais&&Math.abs(e.nivel-lv)<=1.5)}
// bateria solta (fora de evento da carreira): um real do país ou do pico, com nível perto do que o pico pede. O nível dele define as notas.
function rivalRealSolto(){const R=elencoCat();if(!R.length)return null;
  const sp=typeof curPico==='function'?curPico():null,alvo=typeof spotNivel==='function'?spotNivel(sp):3;
  const w=R.map(e=>{const dn=Math.abs(e.nivel-alvo);let k=dn===0?1:dn===1?0.35:0.04;if(sp){if(elencoPais(e)===sp.pais)k*=8;if(e.pico===sp.id)k*=3}return k});
  const e=R[sorteiaPeso(R,w)];return Object.assign(rivalObj(membroReal(e,e.nivel),e.nivel,sp),{real:true})}

// ----- ganchos no jogo (jogo.js não muda: as funções globais são embrulhadas)
if(typeof pickRival==='function'){const _pick=pickRival;
  pickRival=function(){if(CAR.ctx){try{const r=CAR.rivalDaBateria();if(r)return r}catch(e){console.warn('carreira: rival',e)}}
    else if(Math.random()<0.5){try{const r=rivalRealSolto();if(r)return r}catch(e){console.warn('carreira: elenco',e)}}
    return _pick.apply(this,arguments)}}
if(typeof endWave==='function'){const _end=endWave;
  endWave=function(){const vai=mode==='play';let info=null;
    if(vai&&!(typeof LIVRE!=='undefined'&&LIVRE.on)){try{info={ft:WV.ft,man:(man||[]).map(m=>m[0]),fell:!!fell}}catch(e){}}   // jogo livre: a onda não conta pra carreira
    const r=_end.apply(this,arguments);
    if(info){try{info.nota=heat.scores[heat.scores.length-1]||0;CAR.onda(info)}catch(e){console.warn('carreira: onda',e)}}
    return r}}

// ----- controle e teclado nas telas da carreira (B volta, LT/RT rolam)
const CARPAD={prev:[]};
function carreiraTick(dt){const card=document.querySelector('.card.on');if(!card||(card.id!=='cCarreira'&&card.id!=='cAviso')){CARPAD.prev=[];return}
  const g=typeof GP!=='undefined'&&GP.on?GP.pad:null;if(!g){CARPAD.prev=[];return}
  const b=!!(g.buttons[1]&&g.buttons[1].pressed);if(b&&!CARPAD.prev[0])carreiraVoltar(card.id);CARPAD.prev=[b];
  const tv=i=>g.buttons[i]?g.buttons[i].value||(g.buttons[i].pressed?1:0):0,sc=tv(7)-tv(6);
  if(Math.abs(sc)>0.1){const bx=card.querySelector('#carCorpo,#avCorpo');if(bx)bx.scrollTop+=sc*700*dt}}
function carreiraVoltar(id){if(id==='cAviso'){if(CAR.voltar)CAR.voltar();else toMenu()}
  else{if(CAR.voltarCar){const f=CAR.voltarCar;CAR.voltarCar=null;f()}else toMenu()}}
document.addEventListener('keydown',e=>{const card=document.querySelector('.card.on');if(!card||(card.id!=='cCarreira'&&card.id!=='cAviso'))return;
  const k=e.key,dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(dirs[k]){e.preventDefault();e.stopPropagation();if(typeof navPad==='function')navPad(...dirs[k]);return}
  if(k==='Enter'||k===' '){e.preventDefault();e.stopPropagation();const ae=document.activeElement;
    if(ae&&ae.tagName==='BUTTON'&&card.contains(ae))ae.click();else{const b=card.querySelector('button:not(:disabled)');b&&b.click()}return}
  if(k==='Escape'||k==='Backspace'){e.preventDefault();e.stopPropagation();carreiraVoltar(card.id)}});
$('bCarMapa')&&$('bCarMapa').addEventListener('click',()=>{const dd=D();
  if(dd&&dd.casa&&dd.era!=='fim'&&!(dd.temp&&dd.temp.fim)&&CAR.ofertaPendente()){CAR.adiado=false;CAR.voltarOferta=()=>CAR.abrirCarreira(CAR.voltarCar);CAR.telaOferta();return}
  if(!CAR.pendencia()){const d=D();if(d&&d.era==='fim')CAR.telaEpilogo();else abrirMapa()}});
$('bCarVoltar')&&$('bCarVoltar').addEventListener('click',()=>carreiraVoltar('cCarreira'));
$('bCarreira')&&$('bCarreira').addEventListener('click',()=>CAR.abrirCarreira());

// ----- atalhos de teste (só console; nada disso aparece na tela)
window.carreiraDebug={
  estado:()=>JSON.parse(JSON.stringify(D())),
  // vence (ou perde) o evento atual inteiro sem jogar
  evento(vencer=true){const ev=CAR.eventoAtual();if(!ev)return null;const R=ev.rodadas.length;
    while(ev.estado!=='feito'){const m=CAR.escolherOponente(ev,ev.niveis[ev.rodada],CAR.passo(),picoPorId(ev.pico));
      ev.ops.push({rodada:ev.rodada,id:m.id,nome:m.nomeHud,voce:vencer?15:3,rival:vencer?5:9,venceu:vencer});
      if(vencer&&ev.rodada<R-1)ev.rodada++;else CAR.concluirEvento(ev,vencer?1:colPerde(R,ev.rodada))}
    CAR.salvar();return ev.col},
  temporada(vencer=true){let n=0;while(CAR.eventoAtual()&&n<40){this.evento(vencer);n++}const r=CAR.encerrarTemporada(false);return r&&{ano:r.ano,av:r.av,prox:r.prox}},
  irPara(passo,ano){const d=D();if(!PASSOS[passo])return false;d.passo=passo;d.era=PASSOS[passo].era;if(ano)d.ano=ano;if(d.era==='tour')d.flags.ct=true;CAR.construirTemporada(d);CAR.salvar();return true},
  aposentar(){const d=D();if(d.temp)for(const e of d.temp.eventos)if(e.estado!=='feito')this.evento(false);d.temp.fim=true;const r=CAR.encerrarTemporada(true);return r&&r.prox},
  fama(n){D().fama=n;CAR.salvar()},
  grana(n){D().grana=n;CAR.salvar()},
  ofertas(){return(D().ofertas||[]).slice()},
  aceitarTudo(){let n=0;while(CAR.ofertaPendente()&&n<20){CAR.aceitar(CAR.ofertaPendente().id);n++}return CAR.membros().map(o=>o.m.id)},
  bonus(){return CAR.bonus()}
};
/* SAVE v3 (localStorage 'haoleCarreira'; v2 -> v3 em CAR.migrarV3):
 {v:3, casa, liberados[], fase('local'|'viagem'|'pro', lida por jogo.js), baterias{pico:n}, vitorias{}, melhores{}, viagens[{ids,motivo,quando}], ultimo, novidade,
  ano, era:'grom'|'sonho'|'tour'|'ladob'|'fim', passo (chave de PASSOS), tentativas{passo:n}, fama, flags{semPatrocinio,ct,caiu},
  temp:{ano,passo,nome,tipo,fim, eventos:[{id,pico,nome,rodadas[],niveis[],estado,rodada,ops[{rodada,id,nome,voce,rival,venceu}],col,pts,sim}],
        campo:[{id,nome,nomeHud,pais,casa,sk,pts,res[{ev,col,pts}]}]},
  titulos:[{ano,nome,mundial?}], quests{id:{ano}}, forma[últimos totais], ct{temporadas,titulos,vitorias,melhor}, viagem1[], viagem2[], log[{ano,idade,txt,tipo}], fim{caminho,manchete,fala,ano,idade},
  cat ("m"|"f": categoria do campo, = CH.genero; ver CAR.checarCategoria),
  (v3) grana, granaAno{sal,premios}, comissao{membros[{id,desde,quimica}],recusados[ids],ex[{id,ate,motivo}]}, ofertas[ids de COMISSAO], crew{amigos[{id,rel}],irmao:id de RIVAIS}}
 AJUSTES (localStorage 'haoleAjustes'): {nomesReais:true} */
