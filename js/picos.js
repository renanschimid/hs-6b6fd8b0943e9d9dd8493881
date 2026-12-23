// Picos de surf (dados). ESQUEMA (não mude os nomes dos campos):
// {id, nome, local, pais, regiao, lat, lon,
//  tipo:'reef'|'beach'|'point', lado:'direita'|'esquerda'|'ambas', fundo:'coral'|'areia'|'pedra',
//  tamanho:[minPes,maxPes], forca:1-5, tubo:1-5, velocidade:1-5, agua:'quente'|'temperada'|'fria',
//  casa:true/false (pode ser escolhido como pico de casa no início), wsl:null ou {ordem, evento, datas},
//  descricao:'1-2 frases em PT-BR', dica:'dica curta de como surfar'}
//
// CAMPOS EXTRAS (opcionais, podem ser ignorados):
//  piscina:true        -> piscina de ondas (só Surf Abu Dhabi). Fica tipo:'beach', fundo:'areia'.
//  primeiraViagem:true -> bom destino para a 1ª viagem bancada pelo patrocinador (perto de casa / acessível).
//                         Em mapa.js (sortearViagem) dá 15% de desconto na distância; não força nada.
//  ondaGrande:true     -> pico de onda gigante (Nazaré). Ainda não usado pelo código; serve pra evento/final "Big rider".
//  fontes:['url',...]  -> de onde vieram os dados do pico.
//
// CONVENÇÕES:
//  - tamanho = altura da FACE da onda em pés (não escala havaiana). Faixa típica surfável do pico.
//  - lado = do ponto de vista do surfista surfando a onda, de frente para a praia
//    (Pipeline = esquerda; Bells = direita). 'ambas' para picos que abrem pros dois lados.
//  - agua: quente >= 24°C, temperada ~19–23°C, fria <= 18°C (na temporada do evento / média).
//  - forca/tubo/velocidade: 1 (mansa/sem tubo/lenta) a 5 (pesadíssima/tubo garantido/muito rápida).
//  - lat/lon: posição aproximada do pico (onde quebra), não da cidade.
//  - Viagens: mapa.js sorteia os picos fora do CT mais perto de casa a 150+ km; o Estadual/Regional (carreira.js)
//    é o pico do mesmo país mais perto (até 600 km). Picos novos de 19/12/2026 cobrem Europa, Indonésia e vizinhos.
//
// CIRCUITO WSL USADO: Championship Tour 2027 (masc. e fem. no mesmo calendário, 13 etapas,
// sem corte no meio do ano; vale a soma dos 10 melhores resultados). Anunciado pela WSL em 17/12/2026.
// Conferido em 19/12/2026 (a temporada 2026 termina no Pipe Masters, 8–20/12/2026).
//  1  Bells Beach (AUS)             25 mar – 4 abr
//  2  Margaret River (AUS)           9 – 19 abr
//  3  Snapper Rocks, Gold Coast     24 abr – 4 mai
//  4  Raglan / Manu Bay (NZL)        8 – 18 mai
//  5  Punta Roca (ESA)               3 – 13 jun
//  6  Saquarema / Itaúna (BRA)      18 – 26 jun
//  7  Cloudbreak (FIJ)              10 – 20 ago
//  8  Teahupo'o (PYF)               26 ago – 5 set
//  9  Maresias, São Sebastião (BRA) 10 – 18 set   (estreia no CT)
//  10 Cloud 9, Siargao (PHI)        30 set – 10 out
//  11 Supertubos, Peniche (POR)     21 – 31 out
//  12 Surf Abu Dhabi (UAE)          12 – 14 nov   (piscina de ondas)
//  13 Pipeline, Oahu (HAV)           8 – 20 dez   (Pipe Masters, decide o título)
// Nomes de evento com patrocinador são os de 2026; os de 2027 ainda podem mudar.
// Lower Trestles saiu do CT 2027 (fica aqui como pico de casa na Califórnia).
// Fontes do calendário: https://surfingvic.com/world-surf-league-announces-2027-championship-tour-schedule/
//   https://gcmag.com.au/wsl-2027-championship-tour-schedule-returns-to-full-season/
//   https://www.swellnet.com/news/form-guide/2026/12/17/wsl-announce-2027-tour-trestles-gone-brazilian-double-abu-dhabi-back
//   https://en.wikipedia.org/wiki/2026_World_Surf_League (nomes dos eventos em 2026)
const PICOS=[
 // ===================== ETAPAS DO CT 2027 =====================
 {id:'bells',nome:'Bells Beach',local:'Torquay, Victoria',pais:'Austrália',regiao:'Oceania',lat:-38.3713,lon:144.2830,
  tipo:'point',lado:'direita',fundo:'pedra',tamanho:[4,15],forca:4,tubo:2,velocidade:3,agua:'fria',casa:false,
  wsl:{ordem:1,evento:'Rip Curl Pro Bells Beach',datas:'25 mar – 4 abr 2027'},
  descricao:'Direita clássica de bancada de pedra que vem do Rincon e engorda no Bowl: parede longa, aberta e cheia de água gelada. Palco do evento mais antigo do circuito e do sino mais famoso do surf.',
  dica:'Rabetada forte e linha longa: use a parede pra rasgar com força e guarde a melhor batida pro Bowl.',
  fontes:['https://www.surf-forecast.com/breaks/Bells-Beach','https://www.surfline.com/travel/zones/surfcoast/surf-guide/bells-beach/584204204e65fad6a77099c7','https://www.ripcurl.com/blogs/events/tips-for-surfing-bells-beach']},

 {id:'margaret',nome:'Main Break',local:'Margaret River (Prevelly), Austrália Ocidental',pais:'Austrália',regiao:'Oceania',lat:-33.9745,lon:114.9830,
  tipo:'reef',lado:'ambas',fundo:'pedra',tamanho:[4,18],forca:5,tubo:3,velocidade:4,agua:'temperada',casa:false,
  wsl:{ordem:2,evento:'Western Australia Margaret River Pro',datas:'9 – 19 abr 2027'},
  descricao:'Pico de bancada de calcário que abre um "cabeça de cobra": a esquerda é a onda principal, pesada e com volume de Havaí; a direita é mais curta e boa pra aéreo. Swell do Índico chega com muita força.',
  dica:'Na esquerda, desça a onda e encaixe batidas grandes no lip pesado; na direita, vai rápido pro aéreo antes da bancada rasa (Surgeon\'s Table).',
  fontes:['https://www.worldsurfleague.com/posts/110179/margaret-river-break-breakdown','https://www.surf-forecast.com/breaks/Surfers-Point','https://www.margaretriver.com/things-to-do/attractions/surfing/the-margaret-river-regions-surf-breaks-a-locals-guide/']},

 {id:'snapper',nome:'Snapper Rocks',local:'Coolangatta, Gold Coast, Queensland',pais:'Austrália',regiao:'Oceania',lat:-28.1617,lon:153.5497,
  tipo:'point',lado:'direita',fundo:'areia',tamanho:[3,10],forca:3,tubo:4,velocidade:5,agua:'quente',casa:true,
  wsl:{ordem:3,evento:'Bonsoy Gold Coast Pro',datas:'24 abr – 4 mai 2027'},
  descricao:'Primeira onda do Superbank: direita de point sobre banco de areia que corre rápida, com tubos e paredes infinitas rumo a Rainbow Bay. Sempre crowd, berço de muitos campeões mundiais.',
  dica:'Rema forte saindo da pedra, pega velocidade cedo e se coloca no tubo — a onda corre mais do que você.',
  fontes:['https://en.wikipedia.org/wiki/Snapper_Rocks','https://www.surf-forecast.com/breaks/Snapper-Rocks','https://www.surfertoday.com/surfing/snapper-rocks-the-first-wave-of-the-superbank/amp']},

 {id:'raglan',nome:'Manu Bay',local:'Raglan, Waikato',pais:'Nova Zelândia',regiao:'Oceania',lat:-37.8205,lon:174.8130,
  tipo:'point',lado:'esquerda',fundo:'pedra',tamanho:[3,12],forca:3,tubo:2,velocidade:4,agua:'fria',casa:true,
  wsl:{ordem:4,evento:'Corona Cero New Zealand Pro',datas:'8 – 18 mai 2027'},
  descricao:'Esquerda de point sobre pedras e boulders que descasca longa e perfeita quando o swell do Tasmã entra. Cidade surfista, água gelada e muita parede pra manobra.',
  dica:'Linha longa e constante: faça cada seção com uma manobra e não perca o ritmo pra conectar a onda até o fim.',
  fontes:['https://www.surf-forecast.com/breaks/Raglan-Manu-Bay','https://www.surfertoday.com/surfing/raglan-the-kiwi-left-hand-point-break-heaven/amp']},

 {id:'puntaroca',nome:'Punta Roca',local:'La Libertad (Surf City)',pais:'El Salvador',regiao:'América Central',lat:13.4880,lon:-89.3250,
  tipo:'point',lado:'direita',fundo:'pedra',tamanho:[4,15],forca:4,tubo:3,velocidade:4,agua:'quente',casa:false,primeiraViagem:true,
  wsl:{ordem:5,evento:'Surf City El Salvador Pro',datas:'3 – 13 jun 2027'},
  descricao:'Direita de point sobre fundo de pedras, considerada uma das melhores da América Latina: longa, potente e com seções de tubo. Água quente e clima tropical o ano todo.',
  dica:'Entra pelas pedras com cuidado, rema pro fundo do point e usa a parede longa pra encaixar batidas e cavadas fortes.',
  fontes:['https://www.surf-forecast.com/breaks/Punta-Roca_1','https://www.surfertoday.com/surfing/punta-roca-the-crown-jewel-point-break-of-el-salvador/amp']},

 {id:'saquarema',nome:'Itaúna',local:'Saquarema, RJ',pais:'Brasil',regiao:'América do Sul',lat:-22.9388,lon:-42.4762,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[3,12],forca:4,tubo:3,velocidade:4,agua:'temperada',casa:true,
  wsl:{ordem:6,evento:'VIVO Rio Pro',datas:'18 – 26 jun 2027'},
  descricao:'O "Maracanã do surf": ondas de areia com pedra no canto, que abrem esquerdas e direitas cavadas, rápidas e potentes com swell de sul/sudeste. Local raiz de Saquarema, cheio de torcida na areia.',
  dica:'Escolhe o pico perto da pedra, desce rápido e decide cedo o lado; com o mar grande, a esquerda cava e dá tubo.',
  fontes:['https://en.wannasurf.com/spot/South_America/Brazil/Rio_de_Janeiro_Norte/itauna','https://www.surf-forecast.com/breaks/Itauna']},

 {id:'cloudbreak',nome:'Cloudbreak',local:'Tavarua / Namotu, Ilhas Mamanuca',pais:'Fiji',regiao:'Pacífico',lat:-17.8860,lon:177.1890,
  tipo:'reef',lado:'esquerda',fundo:'coral',tamanho:[4,20],forca:5,tubo:5,velocidade:5,agua:'quente',casa:false,
  wsl:{ordem:7,evento:'Fiji Pro',datas:'10 – 20 ago 2027'},
  descricao:'Esquerda de bancada de coral no meio do oceano, só de barco: longa, rápida e com seções de tubo perfeitas, aguenta de meio metro a mar gigante. Uma das ondas mais perfeitas do planeta.',
  dica:'Linha alta e rápida na parede: cada seção pode virar tubo, então se encaixa e segura a respiração até a saída.',
  fontes:['https://www.surf-forecast.com/breaks/Cloudbreak','https://www.surfertoday.com/surfing/cloudbreak-the-secrets-of-fijis-dream-wave','https://www.fiji.travel/things-to-do/surfing/mamanuca-surf-guide']},

 {id:'teahupoo',nome:'Teahupo\'o',local:'Taiarapu, Taiti',pais:'Polinésia Francesa',regiao:'Pacífico',lat:-17.8690,lon:-149.2565,
  tipo:'reef',lado:'esquerda',fundo:'coral',tamanho:[4,20],forca:5,tubo:5,velocidade:4,agua:'quente',casa:false,
  wsl:{ordem:8,evento:'Outerknown Tahiti Pro',datas:'26 ago – 5 set 2027'},
  descricao:'A onda mais pesada do circuito: um lip grosso que despenca sobre a bancada de coral rasíssima, formando tubos quadrados e assustadores. Curta, violenta e sem perdão.',
  dica:'Drop atrasado e sem hesitar: entra direto no tubo, fica baixo na prancha e não tenta manobra — é tubo ou nada.',
  fontes:['https://www.surf-forecast.com/breaks/Teahupoo','https://www.worldsurfleague.com/posts/266359/what-makes-teahupoo-tick','https://www.olympics.com/ioc/news/paris-2024-olympic-surfing-venue-tahiti-facts']},

 {id:'maresias',nome:'Maresias',local:'São Sebastião, SP',pais:'Brasil',regiao:'América do Sul',lat:-23.7930,lon:-45.5600,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[2,10],forca:3,tubo:4,velocidade:4,agua:'temperada',casa:true,
  wsl:{ordem:9,evento:'São Paulo Pro – Maresias (nome a confirmar)',datas:'10 – 18 set 2027'},
  descricao:'Beach break exposto e consistente do litoral norte paulista, com picos de esquerda e direita que tubam bonito com swell de sul. Berço do Medina e da Brazilian Storm, sempre lotado.',
  dica:'Lê o banco de areia, pega a onda no pico e procura o tubo cedo; no crowd, posicionamento vale mais que remada.',
  fontes:['https://www.surf-forecast.com/breaks/Maresias','https://www.worldbeachguide.com/brazil/surf/maresias.htm']},

 {id:'cloud9',nome:'Cloud 9',local:'General Luna, Ilha de Siargao',pais:'Filipinas',regiao:'Ásia',lat:9.8080,lon:126.1645,
  tipo:'reef',lado:'direita',fundo:'coral',tamanho:[3,12],forca:4,tubo:4,velocidade:4,agua:'quente',casa:false,
  wsl:{ordem:10,evento:'Philippines Pro',datas:'30 set – 10 out 2027'},
  descricao:'Direita de bancada de coral rasa e oca, famosa pelo tubo grosso logo no início, com o píer de madeira de onde todo mundo assiste. Água quente e fundo afiado.',
  dica:'Drop rápido e já trava a borda pro tubo; depois aproveita a parede curta pra uma batida forte antes do raso.',
  fontes:['https://www.surf-forecast.com/breaks/Cloud-Nine','https://www.surfertoday.com/surfing/surfing-cloud-9-in-the-philippines/amp']},

 {id:'supertubos',nome:'Supertubos',local:'Peniche',pais:'Portugal',regiao:'Europa',lat:39.3445,lon:-9.3625,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[3,12],forca:4,tubo:5,velocidade:4,agua:'fria',casa:false,
  wsl:{ordem:11,evento:'MEO Rip Curl Pro Portugal',datas:'21 – 31 out 2027'},
  descricao:'O "Pipeline europeu": beach break de areia que forma tubos pesados e rápidos com swell de noroeste do Atlântico Norte. Água fria e ondas que fecham sem aviso.',
  dica:'Procura o pico certo, entra cedo no tubo e sai rápido antes de fechar; batida só se a onda abrir parede.',
  fontes:['https://www.surf-forecast.com/breaks/Supertubos','https://www.surfertoday.com/surfing/supertubos-the-greatest-barreling-wave-of-the-old-continent']},

 {id:'abudhabi',nome:'Surf Abu Dhabi',local:'Ilha de Hudayriyat, Abu Dhabi',pais:'Emirados Árabes Unidos',regiao:'Ásia',lat:24.4100,lon:54.3200,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[2,10],forca:3,tubo:4,velocidade:3,agua:'quente',casa:false,piscina:true,
  wsl:{ordem:12,evento:'Surf Abu Dhabi Pro',datas:'12 – 14 nov 2027'},
  descricao:'Piscina de ondas gigante da tecnologia Kelly Slater Wave Co no meio do deserto: esquerdas e direitas perfeitas e repetidas, até uns 3 m na "Kelly\'s Wave". Onda igual pra todo mundo, quem errar menos vence.',
  dica:'Toda onda é igual: decora as seções, planeja a sequência (tubo + batidas + aéreo no final) e executa sem erro.',
  fontes:['https://www.surfertoday.com/surfing/surf-abu-dhabi-wave-pool-guide/amp','https://visitabudhabi.ae/en/where-to-go/adventure-and-theme-parks/surf-abu-dhabi','https://www.aljazeera.com/sports/2024/10/10/abu-dhabi-wave-pool-added-as-new-venue-on-world-surf-league-2025-tour']},

 {id:'pipeline',nome:'Pipeline',local:'North Shore, Oahu, Havaí',pais:'EUA (Havaí)',regiao:'Pacífico',lat:21.6650,lon:-158.0530,
  tipo:'reef',lado:'esquerda',fundo:'coral',tamanho:[6,20],forca:5,tubo:5,velocidade:4,agua:'quente',casa:false,
  wsl:{ordem:13,evento:'Lexus Pipe Masters',datas:'8 – 20 dez 2027'},
  descricao:'A onda mais icônica do mundo: esquerda de bancada de lava/coral em degraus que forma tubos perfeitos e pesadíssimos; do outro lado do pico abre a direita de Backdoor. Etapa final que decide o título.',
  dica:'Drop vertical, puxa a borda e já se coloca no tubo; escolha bem — onda errada em Pipe é vaca na bancada.',
  fontes:['https://en.wikipedia.org/wiki/Banzai_Pipeline','https://www.surf-forecast.com/breaks/Banzai-Pipelines-and-Backdoor','https://redbull.com/se-en/spot-check-pipeline-hawaii']},

 // ===================== BRASIL (opções de casa / viagens) =====================
 {id:'joaquina',nome:'Joaquina',local:'Florianópolis, SC',pais:'Brasil',regiao:'América do Sul',lat:-27.6290,lon:-48.4490,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[2,10],forca:3,tubo:2,velocidade:3,agua:'temperada',casa:true,wsl:null,
  descricao:'Praia clássica da Ilha da Magia, com dunas e costão de pedra no canto: picos de esquerda e direita que funcionam com swell de sul/leste. Já foi etapa do mundial e é escola de muita gente.',
  dica:'Boa pra treinar o básico: pega a onda no pico perto do costão e trabalha cavadas e batidas na parede.',
  fontes:['https://www.surf-forecast.com/breaks/Joaquina/reviews','https://theculturetrip.com/south-america/brazil/articles/a-surf-lovers-guide-to-florianopolis']},

 {id:'itacare',nome:'Tiririca',local:'Itacaré, BA',pais:'Brasil',regiao:'América do Sul',lat:-14.2900,lon:-38.9820,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[2,8],forca:3,tubo:3,velocidade:3,agua:'quente',casa:true,wsl:null,
  descricao:'Beach break exposto e consistente no meio da Mata Atlântica baiana, funcionando o ano todo com swell de leste. Água quente, coqueiro e correnteza forte.',
  dica:'Cuidado com a corrente: usa ela pra chegar no fundo e escolhe as ondas que abrem parede pra soltar as manobras.',
  fontes:['https://www.surf-forecast.com/breaks/Tiririca','https://theculturetrip.com/south-america/brazil/articles/the-best-surf-beaches-in-bahia']},

 {id:'itamambuca',nome:'Itamambuca',local:'Ubatuba, SP',pais:'Brasil',regiao:'América do Sul',lat:-23.4040,lon:-45.0130,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[2,8],forca:3,tubo:3,velocidade:3,agua:'temperada',casa:true,wsl:null,
  descricao:'Praia de Ubatuba com foz de rio e mata atlântica, conhecida pela direita do canto do rio e picos ao longo da areia. Funciona melhor no inverno com swell de sul/sudeste.',
  dica:'Fica de olho na direita do canto do rio; com crowd, pega as ondas do meio da praia e conecta as seções.',
  fontes:['https://www.surf-forecast.com/breaks/Itamambuca','https://www.surfmarket.org/en/spots/america/sudamerica/brasil/itamambuca']},

 {id:'arpoador',nome:'Arpoador',local:'Ipanema, Rio de Janeiro, RJ',pais:'Brasil',regiao:'América do Sul',lat:-22.9899,lon:-43.1917,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[2,12],forca:3,tubo:2,velocidade:3,agua:'temperada',casa:true,wsl:null,
  descricao:'Berço do surf carioca, entre a pedra do Arpoador e Ipanema: ondas de areia que abrem pros dois lados com swell de sul, com o pôr do sol mais famoso do Rio. Crowd pesado e localismo.',
  dica:'Respeita a fila, pega as ondas que saem da pedra e usa a parede pra manobras de linha.',
  fontes:['https://en.wannasurf.com/spot/South_America/Brazil/Rio_de_Janeiro_City/arpoador','https://surf-forecast.com/breaks/Arpoador']},

 {id:'noronha',nome:'Cacimba do Padre',local:'Fernando de Noronha, PE',pais:'Brasil',regiao:'América do Sul',lat:-3.8490,lon:-32.4395,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[3,12],forca:4,tubo:4,velocidade:4,agua:'quente',casa:false,primeiraViagem:true,
  wsl:null,
  descricao:'O "Havaí brasileiro": no verão (nov–mar) o swell de norte bate em fundo de areia com lajes de pedra e forma tubos cristalinos, com o Morro Dois Irmãos de fundo. As esquerdas são as mais famosas.',
  dica:'Vai na temporada de swell de norte, pega a esquerda no pico e entra no tubo; cuidado com a correnteza.',
  fontes:['https://en.wannasurf.com/spot/South_America/Brazil/Fernando_do_Noronha/cacimba_do_padre','https://www.surf-forecast.com/breaks/Cacimbado-Padre']},

 // ===================== INTERNACIONAIS (casas e viagens) =====================
 {id:'trestles',nome:'Lower Trestles',local:'San Clemente, Califórnia',pais:'EUA',regiao:'América do Norte',lat:33.3824,lon:-117.5889,
  tipo:'point',lado:'ambas',fundo:'pedra',tamanho:[2,8],forca:3,tubo:1,velocidade:4,agua:'temperada',casa:true,wsl:null,
  descricao:'Pico em "A" perfeito sobre fundo de cascalho (cobblestone): direita e esquerda simétricas, rápidas e com parede pra todo tipo de manobra. Era etapa do CT até 2026.',
  dica:'Onda de performance: velocidade, batidas no lip e aéreo no final — a direita é mais longa, a esquerda mais curta e cavada.',
  fontes:['https://www.surfline.com/travel/zones/orange-county/surf-guide/lowers/5842041f4e65fad6a770888a','https://www.surfertoday.com/surfing/surfing-lower-trestles-the-jewel-of-southern-california']},

 {id:'haleiwa',nome:'Haleiwa',local:'Ali\'i Beach Park, North Shore, Oahu',pais:'EUA (Havaí)',regiao:'Pacífico',lat:21.5942,lon:-158.1082,
  tipo:'reef',lado:'direita',fundo:'coral',tamanho:[3,12],forca:4,tubo:3,velocidade:4,agua:'quente',casa:true,wsl:null,
  descricao:'Direita de bancada no North Shore, mais acessível que Pipe e Sunset, com a seção cavada do "Toilet Bowl" no final. É onde a molecada havaiana cresce e compete.',
  dica:'Cuidado com a correnteza do canal; usa a parede da direita e guarda a batida mais forte pro Toilet Bowl.',
  fontes:['https://en.wannasurf.com/spot/North_America/USA/Hawaii/Oahu/haleiwa','https://www.worldsurfleague.com/posts/157017/haleiwa-pro-break-breakdown']},

 {id:'ericeira',nome:'Ribeira d\'Ilhas',local:'Ericeira',pais:'Portugal',regiao:'Europa',lat:38.9878,lon:-9.4198,
  tipo:'point',lado:'direita',fundo:'pedra',tamanho:[3,10],forca:3,tubo:2,velocidade:3,agua:'fria',casa:true,wsl:null,
  descricao:'Direita de point sobre laje de pedra na Reserva Mundial de Surf da Ericeira, longa e certinha com swell de noroeste. Já recebeu várias etapas do circuito.',
  dica:'Senta no point, desce na direita e vai encaixando cavadas e batidas na parede longa até o inside.',
  fontes:['https://www.surf-forecast.com/breaks/Ribeira-Dilhas','https://www.surfertoday.com/surfing/ribeira-dillhas-ericeira-the-ultimate-european-point-break']},

 {id:'uluwatu',nome:'Uluwatu',local:'Bukit, Bali',pais:'Indonésia',regiao:'Ásia',lat:-8.8150,lon:115.0870,
  tipo:'reef',lado:'esquerda',fundo:'coral',tamanho:[3,15],forca:4,tubo:3,velocidade:4,agua:'quente',casa:true,wsl:null,
  descricao:'Esquerda de bancada de coral sob o penhasco, com várias seções (The Peak, Racetracks, Outside Corner) e acesso pela caverna. Paraíso indonésio e escola de muita gente.',
  dica:'Entra pela caverna, escolhe a seção pelo tamanho do mar e cuidado com o Racetracks raso na maré seca.',
  fontes:['https://www.surfertoday.com/surfing/uluwatu-the-five-world-class-reef-break-waves-of-bali/amp','https://thesurfatlas.com/surfing-indonesia/uluwatu-surf/']},

 {id:'puertoescondido',nome:'Zicatela',local:'Puerto Escondido, Oaxaca',pais:'México',regiao:'América do Norte',lat:15.8540,lon:-97.0600,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[4,25],forca:5,tubo:5,velocidade:4,agua:'quente',casa:false,wsl:null,
  descricao:'O "Pipeline mexicano": beach break de areia que recebe swell do Pacífico Sul e forma tubos gigantes e pesadíssimos. Prancha quebrada é rotina.',
  dica:'Drop rápido e reto pro tubo; aqui não tem parede pra manobra, é escolher o pico certo e sobreviver ao lip.',
  fontes:['https://www.surfertoday.com/surfing/how-to-surf-puerto-escondido/amp','https://stabmag.com/news/from-where-youd-rather-be-the-worlds-best-beachbreaks-puerto-escondido-mexico/']},

 {id:'chicama',nome:'Chicama',local:'Puerto Malabrigo, La Libertad',pais:'Peru',regiao:'América do Sul',lat:-7.7030,lon:-79.4460,
  tipo:'point',lado:'esquerda',fundo:'areia',tamanho:[3,10],forca:2,tubo:2,velocidade:3,agua:'fria',casa:false,primeiraViagem:true,wsl:null,
  descricao:'A esquerda mais longa do mundo: point de areia com algumas pedras onde a onda pode correr quilômetros em várias seções. Água fria da corrente de Humboldt.',
  dica:'Treino de resistência e linha: mantenha velocidade, encaixe manobras em cada seção e economize perna.',
  fontes:['https://www.surfertoday.com/surfing/chicama-the-worlds-longest-wave/amp','https://www.theinertia.com/surf/chicama-peru-home-of-the-worlds-longest-left/']},

 {id:'puntadelobos',nome:'Punta de Lobos',local:'Pichilemu, O\'Higgins',pais:'Chile',regiao:'América do Sul',lat:-34.4280,lon:-72.0450,
  tipo:'point',lado:'esquerda',fundo:'pedra',tamanho:[5,25],forca:5,tubo:2,velocidade:4,agua:'fria',casa:false,primeiraViagem:true,wsl:null,
  descricao:'Esquerda de point sobre pedra com as rochas icônicas na ponta, que aguenta de mar médio a ondas gigantes de big wave. Água gelada, roupa grossa obrigatória.',
  dica:'Pula das pedras na hora certa, rema forte pro fundo e faça linhas longas e seguras — com mar grande, só cavada e sobrevivência.',
  fontes:['https://www.surfertoday.com/surfing/punta-de-lobos-the-iconic-chilean-big-wave/amp','https://en.wannasurf.com/spot/South_America/Chile/Central_Santiago/punta_de_los_lobos']},

 // ===================== BRASIL: mais picos de viagem (adicionados em 19/12/2026) =====================
 {id:'guarda',nome:'Guarda do Embaú',local:'Palhoça, SC',pais:'Brasil',regiao:'América do Sul',lat:-27.9030,lon:-48.5850,
  tipo:'beach',lado:'esquerda',fundo:'areia',tamanho:[2,8],forca:3,tubo:3,velocidade:3,agua:'temperada',casa:false,wsl:null,
  descricao:'Vila de surf ao sul de Floripa, onde se chega atravessando o Rio da Madre: a esquerda que quebra na foz, sobre banco de areia, é das mais perfeitas do Sul. Primeira Reserva Mundial de Surf do Brasil.',
  dica:'Atravessa o rio, senta perto da foz e pega a esquerda que vem do canto; na maré seca ela abre mais e fica tubular.',
  fontes:['https://www.surf-forecast.com/breaks/Guardado-Embau','https://www.worldbeachguide.com/brazil/surf/guarda-do-embau.htm','https://www.diariodolitoral.com.br/turismo/pequena-vila-no-sul-do-brasil-vira-primeira-reserva-mundial-de-surfe-do-pais-e-tem-praia-acessada-apos-atravessar-rio/']},

 {id:'baiaformosa',nome:'Pontal',local:'Baía Formosa, RN',pais:'Brasil',regiao:'América do Sul',lat:-6.3700,lon:-35.0100,
  tipo:'point',lado:'direita',fundo:'pedra',tamanho:[2,8],forca:2,tubo:2,velocidade:3,agua:'quente',casa:false,primeiraViagem:true,wsl:null,
  descricao:'Direita de pontal sobre pedra e recife no ponto mais oriental do Rio Grande do Norte, cercada de dunas e mata atlântica. Vila de pescador que virou celeiro de campeão: aqui muita criança aprendeu em tampa de isopor.',
  dica:'Onda consistente e amigável: rema pro pontal, desce na direita e treina linha e batida na parede; na maré cheia ela fica mais certinha.',
  fontes:['https://www.surf-forecast.com/breaks/Pontal_1','https://monitordomercado.com.br/noticias/economia/411863-o-lar-do-campeao-olimpico-italo-ferreira-e-um-tesouro-de-dunas-e-mata-atlantica-a-famosa-cidade-mais-oriental-do-rn/']},

 // ===================== EUROPA E MARROCOS (viagens da Ericeira; adicionados em 19/12/2026) =====================
 {id:'coxos',nome:'Coxos',local:'Ribamar, Ericeira',pais:'Portugal',regiao:'Europa',lat:39.0030,lon:-9.4250,
  tipo:'reef',lado:'direita',fundo:'pedra',tamanho:[4,12],forca:4,tubo:4,velocidade:4,agua:'fria',casa:false,wsl:null,
  descricao:'A direita mais pesada da Ericeira: laje de pedra numa enseada pequena que transforma swell de noroeste em paredes rápidas com seção de tubo. Crowd local, respeito obrigatório.',
  dica:'Espera a série certa, entra na laje sem hesitar e se coloca alto no tubo; vaca aqui é nas pedras.',
  fontes:['https://www.surf-forecast.com/breaks/Coxos','https://thesurfatlas.com/surfing-portugal/ericeira-surf/','https://nomadsurfers.com/coxos']},

 {id:'nazare',nome:'Praia do Norte',local:'Nazaré',pais:'Portugal',regiao:'Europa',lat:39.6080,lon:-9.0860,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[6,30],forca:5,tubo:4,velocidade:4,agua:'fria',casa:false,wsl:null,ondaGrande:true,
  descricao:'A onda gigante mais famosa do mundo: o Canhão da Nazaré afunila o swell do Atlântico Norte e levanta montanhas de água ao lado do Forte e do farol. Palco dos recordes de maior onda surfada, dois deles de brasileiros.',
  dica:'Dia normal já é beach break pesado; dia grande é tow-in com jet ski. Só entra com equipe de resgate e nunca fica parado na zona de impacto.',
  fontes:['https://en.wikipedia.org/wiki/Praia_do_Norte_(Nazar%C3%A9)','https://www.surfertoday.com/surfing/the-mechanics-of-the-nazare-canyon-wave/amp','https://redbull.com/nz-en/history-of-big-wave-surfing-at-nazare']},

 {id:'mundaka',nome:'Mundaka',local:'Biscaia, País Basco',pais:'Espanha',regiao:'Europa',lat:43.4080,lon:-2.6960,
  tipo:'point',lado:'esquerda',fundo:'areia',tamanho:[4,12],forca:4,tubo:5,velocidade:5,agua:'fria',casa:false,wsl:null,
  descricao:'Esquerda de foz de rio na entrada do estuário de Urdaibai, sobre um banco de areia que, quando está bom, desenrola tubos longos e perfeitos por centenas de metros. Inconstante e caprichosa, já foi etapa do circuito mundial.',
  dica:'Senta perto do porto, desce rápido e já se encaixa no tubo: a onda corre demais. Na maré vazante com swell de noroeste ela fica mágica.',
  fontes:['https://www.surf-forecast.com/breaks/Mundaka','https://www.surfertoday.com/surfing/mundaka-the-surfing-capital-of-spain/amp','https://thesurfatlas.com/surfing-spain/surfing-in-mundaka/']},

 {id:'hossegor',nome:'La Gravière',local:'Hossegor, Landes',pais:'França',regiao:'Europa',lat:43.6700,lon:-1.4430,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[3,15],forca:5,tubo:5,velocidade:4,agua:'temperada',casa:false,wsl:null,
  descricao:'Beach break mais pesado da Europa: o cânion submarino de Capbreton concentra o swell e os bancos de areia formam tubos grossos que quebram perto da areia. Capital do surf francês e etapa do CT por muitos anos.',
  dica:'Lê o banco, escolhe o pico e entra direto no tubo; a onda fecha rápido, então sai cedo ou se prepara pra vaca na areia.',
  fontes:['https://www.surf-forecast.com/breaks/La-Graviere','https://www.surfertoday.com/surfing/hossegor-a-french-surfing-paradise/amp','https://stabmag.com/news/from-where-youd-rather-be-the-worlds-best-beachbreaks-hossegor-france/']},

 {id:'thurso',nome:'Thurso East',local:'Thurso, Caithness (Highlands)',pais:'Escócia',regiao:'Europa',lat:58.5992,lon:-3.5103,
  tipo:'reef',lado:'direita',fundo:'pedra',tamanho:[3,15],forca:4,tubo:4,velocidade:3,agua:'fria',casa:false,wsl:null,
  descricao:'Direita de bancada de laje (pedra de Caithness) na boca do rio, em frente a um castelo nas Highlands: parede longa com seções de tubo, água marrom de turfa e gelada. Recebeu o Coldwater Classic do circuito de acesso.',
  dica:'Roupa 5/4 com capuz e bota. Desce na parede, pega velocidade e se encaixa no tubo da seção do meio.',
  fontes:['https://en.wikipedia.org/wiki/Thurso_East','https://www.surf-forecast.com/breaks/Thurso-East','https://www.surfertoday.com/surfing/thurso-east-the-dreamy-and-cold-scottish-highland-wave/amp']},

 {id:'anchorpoint',nome:'Anchor Point',local:'Taghazout',pais:'Marrocos',regiao:'África',lat:30.5460,lon:-9.7230,
  tipo:'point',lado:'direita',fundo:'pedra',tamanho:[3,15],forca:3,tubo:2,velocidade:3,agua:'temperada',casa:false,wsl:null,
  descricao:'Direita de point sobre pedra que pode correr centenas de metros com swell de inverno do Atlântico. Vila de pescadores virada destino de surf desde os anos 70, chá de menta e sol o ano todo.',
  dica:'Entra pelas pedras na ponta, usa a parede longa pra encadear manobras e guarda perna: a onda é comprida.',
  fontes:['https://surfmaroc.com/en/surf-spot/anchor-point/','https://www.surfline.com/travel/zones/north-morocco/surf-guide/anchor-point/5842041f4e65fad6a7708cfd','https://thesurfatlas.com/surfing-morocco/surfing-anchor-point/']},

 // ===================== INDONÉSIA (viagens de Uluwatu e da Austrália; adicionados em 19/12/2026) =====================
 {id:'padangpadang',nome:'Padang Padang',local:'Bukit, Bali',pais:'Indonésia',regiao:'Ásia',lat:-8.8110,lon:115.1025,
  tipo:'reef',lado:'esquerda',fundo:'coral',tamanho:[4,12],forca:5,tubo:5,velocidade:4,agua:'quente',casa:false,wsl:null,
  descricao:'O "Pipeline de Bali": esquerda curta e oca sobre bancada rasa de coral, que só funciona com swell grande e vira um tubo perfeito. Palco do Rip Curl Cup.',
  dica:'Só com mar grande: drop rápido, trava a borda e entra no tubo. Na maré seca o coral fica a um palmo.',
  fontes:['https://www.surfertoday.com/surfing/how-to-surf-padang-padang/amp','https://www.surfindonesia.com/bali-surf-spots/padang-padang/','https://indonesiansurfguide.com/surf-spot/padang-padang/']},

 {id:'keramas',nome:'Keramas',local:'Gianyar, Bali',pais:'Indonésia',regiao:'Ásia',lat:-8.5985,lon:115.3500,
  tipo:'reef',lado:'direita',fundo:'pedra',tamanho:[3,10],forca:4,tubo:4,velocidade:4,agua:'quente',casa:false,primeiraViagem:true,wsl:null,
  descricao:'Direita de alta performance na costa leste de Bali, sobre bancada de rocha vulcânica: tubo no começo e parede rápida pra batida e aéreo. Já recebeu etapas do CT e tem até surf noturno com holofote.',
  dica:'Entra cedo, antes do vento leste; faz o tubo na primeira seção e solta o aéreo na parede do final.',
  fontes:['https://www.surfindonesia.com/bali-surf-spots/keramas/','https://www.surf-forecast.com/breaks/Keramas-Beach','https://thesurfatlas.com/bali-surf/keramas-surfing/']},

 {id:'gland',nome:'G-Land',local:'Plengkung, Alas Purwo, Java Oriental',pais:'Indonésia',regiao:'Ásia',lat:-8.7320,lon:114.3560,
  tipo:'reef',lado:'esquerda',fundo:'coral',tamanho:[4,15],forca:5,tubo:5,velocidade:5,agua:'quente',casa:false,wsl:null,
  descricao:'Esquerda de coral no meio da selva de um parque nacional, dividida em seções (Kongs, Moneytrees, Speedies) que podem correr centenas de metros de tubo. Acampamento de surf desde os anos 70; voltou ao CT em 2022.',
  dica:'Linha alta em Moneytrees pra conectar as seções e respeita Speedies: é a parte mais rasa e pesada.',
  fontes:['https://en.wikipedia.org/wiki/G-Land','https://thesurfatlas.com/surfing-indonesia/g-land-surf/','https://www.indonesia.travel/fr-en/destination/java/east-java/surfing-g-land']},

 {id:'desertpoint',nome:'Desert Point',local:'Bangko-Bangko, Lombok',pais:'Indonésia',regiao:'Ásia',lat:-8.7510,lon:115.8227,
  tipo:'reef',lado:'esquerda',fundo:'coral',tamanho:[4,12],forca:4,tubo:5,velocidade:5,agua:'quente',casa:false,wsl:null,
  descricao:'Esquerda de coral no sudoeste de Lombok que precisa de swell grande e maré seca: quando liga, é um dos tubos mais longos do planeta. Espera de dias num lugar seco e quente.',
  dica:'Paciência pra pegar o dia certo; depois é velocidade máxima e linha alta pra sair do tubo antes da seção rasa.',
  fontes:['https://en.wannasurf.com/spot/Asia/Indonesia/Lombok/desert_point','https://thesurfatlas.com/surfing-indonesia/desert-point-surf/','https://www.theinertia.com/surf/desert-point-lombok-surfing/']},

 {id:'lancesright',nome:'Lance\'s Right (HT\'s)',local:'Katiet, Sipora, Mentawai',pais:'Indonésia',regiao:'Ásia',lat:-2.3756,lon:99.8596,
  tipo:'reef',lado:'direita',fundo:'coral',tamanho:[3,12],forca:4,tubo:5,velocidade:4,agua:'quente',casa:false,wsl:null,
  descricao:'Direita perfeita e rasa sobre coral nas ilhas Mentawai, a de foto de pôster: tubo atrás de tubo em frente aos coqueiros. Chega-se de barco ou ficando nas pousadas da vila de Katiet.',
  dica:'Fica de pé rápido e já se encolhe no tubo; o coral está logo ali embaixo, então nada de cair de cabeça.',
  fontes:['https://en.wannasurf.com/spot/Asia/Indonesia/Mentawai/lances_right','https://www.surfertoday.com/surfing/lances-right-the-photogenic-right-hand-wave-of-the-mentawai-islands/amp','https://en.wikipedia.org/wiki/Lance%27s_Right']},

 {id:'lagundri',nome:'Lagundri (The Point)',local:'Sorake, Nias',pais:'Indonésia',regiao:'Ásia',lat:0.5645,lon:97.7299,
  tipo:'reef',lado:'direita',fundo:'coral',tamanho:[3,12],forca:4,tubo:4,velocidade:4,agua:'quente',casa:false,wsl:null,
  descricao:'Direita de coral no fundo da baía em ferradura do sul de Nias, que ficou ainda mais oca depois que o terremoto de 2005 levantou a bancada. Um dos picos pioneiros do surf indonésio.',
  dica:'Rema pelo canal ao lado do point, pega a série e se coloca no tubo da seção do meio; a correnteza da volta é forte.',
  fontes:['https://wannasurf.com/spot/Asia/Indonesia/Sumatra_Islands/the_point','https://www.surfertoday.com/surfing/nias-the-ultimate-surf-guide-to-the-lagundri-bay-wave/amp','https://www.surfindonesia.com/nias-surf-spots/lagundri-bay/']},

 // ===================== MAIS VIAGENS (Oceania, EUA, África do Sul, Japão; adicionados em 19/12/2026) =====================
 {id:'kirra',nome:'Kirra',local:'Coolangatta, Gold Coast, Queensland',pais:'Austrália',regiao:'Oceania',lat:-28.1667,lon:153.5250,
  tipo:'point',lado:'direita',fundo:'areia',tamanho:[3,12],forca:4,tubo:5,velocidade:5,agua:'quente',casa:false,wsl:null,
  descricao:'Direita de banco de areia junto ao molhe (groyne), vizinha de Snapper: quando a areia está no lugar e entra swell de ciclone, vira um dos tubos mais longos e rápidos do mundo.',
  dica:'Rema forte, desce atrasado e entra no tubo; a onda corre muito, então fica alto na parede e não para de bombear.',
  fontes:['https://www.surf-forecast.com/breaks/Kirra','https://www.surfline.com/travel/zones/gold-coast/surf-guide/kirra/5842041f4e65fad6a7708be9','https://thesurfatlas.com/australia-surfing/kirra-surf/']},

 {id:'piha',nome:'Piha',local:'Waitākere, Auckland',pais:'Nova Zelândia',regiao:'Oceania',lat:-36.9560,lon:174.4670,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[2,10],forca:3,tubo:3,velocidade:3,agua:'fria',casa:false,wsl:null,
  descricao:'Praia de areia preta vulcânica na costa oeste de Auckland, com a Lion Rock no meio: picos de esquerda e direita pros dois lados da pedra. Correnteza famosa e salva-vidas de série de TV.',
  dica:'Surfa perto da Lion Rock e fica longe das valas de correnteza; ela te leva pro fundo rápido, mas cansa na volta.',
  fontes:['https://en.wannasurf.com/spot/Australia_Pacific/New_Zealand/New_Zealand_NI/West_Coast_Auckland/piha','https://thesurfatlas.com/surfing-new-zealand/piha-surf/','https://www.newzealand.com/au/piha/']},

 {id:'rincon',nome:'Rincon',local:'Carpinteria / Ventura, Califórnia',pais:'EUA',regiao:'América do Norte',lat:34.3730,lon:-119.4775,
  tipo:'point',lado:'direita',fundo:'pedra',tamanho:[3,12],forca:3,tubo:2,velocidade:4,agua:'fria',casa:false,primeiraViagem:true,wsl:null,
  descricao:'A "Rainha da Costa": direita de point sobre pedras redondas, com três seções que se ligam com swell de oeste no inverno. Uma das ondas mais clássicas da Califórnia.',
  dica:'Linha longa e fluida: cada seção pede uma manobra, e no dia que conecta tudo é pra ir do Indicator até a foz.',
  fontes:['https://en.wikipedia.org/wiki/Rincon_(surfspot)','https://thesurfatlas.com/surfing-in-the-usa/rincon-point/','https://www.surfertoday.com/videos/the-unstoppable-wave-machine-of-rincon-point']},

 {id:'jbay',nome:'Supertubes',local:'Jeffreys Bay, Cabo Oriental',pais:'África do Sul',regiao:'África',lat:-34.0282,lon:24.9308,
  tipo:'point',lado:'direita',fundo:'pedra',tamanho:[4,15],forca:4,tubo:3,velocidade:5,agua:'fria',casa:false,wsl:null,
  descricao:'Direita de point sobre laje de pedra, considerada a mais perfeita do mundo: paredes infinitas e rapidíssimas que correm de Boneyards até Impossibles. Etapa histórica do CT, com tubarão de vez em quando.',
  dica:'Velocidade é tudo: bombeia na parede, faz cavadas longas e encaixa o tubo onde ela fecha.',
  fontes:['https://wannasurf.com/spot/Africa/South_Africa/South_J_Bay/supertubes','https://thesurfatlas.com/south-africa-surf/jeffreys-bay-surf/','https://en.wikipedia.org/wiki/Jeffreys_Bay']},

 {id:'ichinomiya',nome:'Tsurigasaki',local:'Ichinomiya, Chiba',pais:'Japão',regiao:'Ásia',lat:35.3460,lon:140.3970,
  tipo:'beach',lado:'ambas',fundo:'areia',tamanho:[2,8],forca:2,tubo:2,velocidade:3,agua:'temperada',casa:false,wsl:null,
  descricao:'Beach break de areia escura a uma hora de Tóquio, sede do surf na Olimpíada de 2020 (disputada em 2021). Ondas de tufão no verão e uma cena de surf japonesa enorme.',
  dica:'Onda de areia mexida: escolhe o pico com banco firme, desce rápido e solta as manobras antes do inside.',
  fontes:['https://www.visitchiba.jp/spot/tsurigasaki-surfing-beach/','https://visitchiba.jp/things/ichinomiya-surfing','https://japantimes.co.jp/sports/2021/07/22/summer-olympics/tokyo-olympics-surfing-town']}
];
