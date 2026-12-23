// Ganchos: a lista de avisos do jogo. Arquivo novo que só quer SABER do que acontece (som, gravação, história, replay) se inscreve aqui e não edita a física nem o desenho.
// Uso:  HK.on('queda',d=>{...})     quem avisa:  HK.emit('queda',{motivo:'espuma'})
// Avisos combinados (quem emite é o miolo do jogo; os dados podem crescer, nunca mudar de nome):
//   'quadro' {dt}            todo quadro, depois da física          'modo' {de,para}       troca de tela/estado (menu, pico, surfando, pausa...)
//   'ondaNova' {onda}        a onda da vez foi escolhida            'drop' {q}             ficou em pé (q = qualidade do tempo, 0 a 1)
//   'manobra' {nome,pts}     manobra contada                        'secaoArma' {x,lado}   um trecho começou a armar pra fechar
//   'aereoSai' {}            decolou                                'aereoPousa' {ok,t}    pousou (ou caiu), t = segundos no ar
//   'tuboEntra' {}           entrou no tubo                         'tuboSai' {ok,t}       saiu (ou foi engolido), t = segundos dentro
//   'queda' {motivo}         caiu                                   'fimDaVez' {nota}      a onda acabou e a nota saiu
//   'fimDaBateria' {res}     acabou a bateria
const HK={_l:{},_e:0,
  on(n,f){(this._l[n]||(this._l[n]=[])).push(f);return f},
  off(n,f){const a=this._l[n];if(a){const i=a.indexOf(f);if(i>=0)a.splice(i,1)}},
  emit(n,d){const a=this._l[n];if(!a)return;for(let i=0;i<a.length;i++){try{a[i](d)}catch(e){if(!this._e){this._e=1;console.error('gancho '+n,e)}}}}};
