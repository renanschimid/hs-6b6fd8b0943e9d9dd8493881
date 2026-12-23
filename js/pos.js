// Haole Simulator 3D · acabamento de imagem (pós-processamento), escrito do zero pro jogo.
// A cena é desenhada numa textura; as partes mais claras (sol na água, espuma) ganham um brilho borrado
// feito em 1/4 da resolução (barato); no final: cor de foto de surf, contraste suave, vinheta e granulação mínima.
const POS={on:true};
const _posV=new THREE.Vector2();
function posInit(R){
  const gl2=R.capabilities.isWebGL2,meio=gl2||R.extensions.get('OES_texture_half_float_linear');
  const tipo=meio?THREE.HalfFloatType:THREE.UnsignedByteType;
  const op={type:tipo,format:THREE.RGBAFormat,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter};
  POS.rt=(gl2&&THREE.WebGLMultisampleRenderTarget)?new THREE.WebGLMultisampleRenderTarget(1,1,op):new THREE.WebGLRenderTarget(1,1,op);
  if('samples' in POS.rt)POS.rt.samples=4;
  const op2={type:tipo,format:THREE.RGBAFormat,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter};
  POS.a=new THREE.WebGLRenderTarget(1,1,op2);POS.b=new THREE.WebGLRenderTarget(1,1,op2);
  POS.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);POS.cena=new THREE.Scene();
  POS.quad=new THREE.Mesh(new THREE.PlaneBufferGeometry(2,2));POS.quad.frustumCulled=false;POS.cena.add(POS.quad);
  const vs='varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',base={vertexShader:vs,depthTest:false,depthWrite:false};
  // 1) só o que é bem claro passa (sol refletido, espuma no sol)
  POS.brilho=new THREE.ShaderMaterial(Object.assign({uniforms:{tC:{value:null},uLim:{value:1.9}},
    fragmentShader:`uniform sampler2D tC;uniform float uLim;varying vec2 vU;
    void main(){vec3 c=texture2D(tC,vU).rgb;float l=dot(c,vec3(.2126,.7152,.0722));gl_FragColor=vec4(c*smoothstep(uLim,uLim+0.45,l),1.);}`},base));
  // 2) borrão gaussiano separável (horizontal e vertical)
  POS.blur=new THREE.ShaderMaterial(Object.assign({uniforms:{tC:{value:null},uD:{value:new THREE.Vector2()}},
    fragmentShader:`uniform sampler2D tC;uniform vec2 uD;varying vec2 vU;
    void main(){vec3 c=texture2D(tC,vU).rgb*0.227;
      c+=(texture2D(tC,vU+uD*1.385).rgb+texture2D(tC,vU-uD*1.385).rgb)*0.316;
      c+=(texture2D(tC,vU+uD*3.231).rgb+texture2D(tC,vU-uD*3.231).rgb)*0.070;gl_FragColor=vec4(c,1.);}`},base));
  // 3) final: cena + brilho, cor, contraste, vinheta, granulação
  POS.final=new THREE.ShaderMaterial(Object.assign({uniforms:{tC:{value:null},tB:{value:null},uT:{value:0},uB:{value:0.45},uRes:{value:new THREE.Vector2(1,1)},uSat:{value:1.2}},
    fragmentShader:`uniform sampler2D tC,tB;uniform float uT,uB,uSat;uniform vec2 uRes;varying vec2 vU;
    float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec3 c=texture2D(tC,vU).rgb+texture2D(tB,vU).rgb*uB;
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=max(mix(vec3(l),c,uSat),0.);                                                    // saturação
      c*=mix(vec3(0.95,0.99,1.07),vec3(1.05,1.01,0.95),smoothstep(0.12,0.85,l));        // sombras frias, luzes quentes
      c=c*(1.22+c*0.1)/(1.+c*0.3);                                                       // contraste suave sem estourar
      vec2 q=vU-0.5;c*=1.-dot(q,q)*0.6;                                                  // vinheta
      gl_FragColor=vec4(c,1.);
      #include <encodings_fragment>
      gl_FragColor.rgb+=(hs(vU*uRes+fract(uT)*97.)-0.5)*(1.5/255.);                    // granulação (tira as faixas do céu)
    }`},base));
}
function posTamanho(R){const s=R.getDrawingBufferSize(_posV);POS.w=s.x;POS.h=s.y;POS.rt.setSize(s.x,s.y);
  POS.bw=Math.max(1,s.x>>2);POS.bh=Math.max(1,s.y>>2);POS.a.setSize(POS.bw,POS.bh);POS.b.setSize(POS.bw,POS.bh);POS.final.uniforms.uRes.value.set(s.x,s.y)}
function posPasso(R,mat,alvo){POS.quad.material=mat;R.setRenderTarget(alvo);R.render(POS.cena,POS.cam)}
function posRender(R,S,cam){
  if(!POS.on){R.setRenderTarget(null);R.render(S,cam);return}
  try{if(!POS.rt)posInit(R)}catch(e){console.warn('pós-processamento desligado',e);POS.on=false;R.render(S,cam);return}
  const s=R.getDrawingBufferSize(_posV);if(s.x!==POS.w||s.y!==POS.h)posTamanho(R);
  R.setRenderTarget(POS.rt);R.render(S,cam);
  POS.brilho.uniforms.tC.value=POS.rt.texture;posPasso(R,POS.brilho,POS.a);
  for(let i=0;i<2;i++){
    POS.blur.uniforms.tC.value=POS.a.texture;POS.blur.uniforms.uD.value.set((1+i)/POS.bw,0);posPasso(R,POS.blur,POS.b);
    POS.blur.uniforms.tC.value=POS.b.texture;POS.blur.uniforms.uD.value.set(0,(1+i)/POS.bh);posPasso(R,POS.blur,POS.a)}
  const u=POS.final.uniforms;u.tC.value=POS.rt.texture;u.tB.value=POS.a.texture;u.uT.value=performance.now()/1000;
  posPasso(R,POS.final,null);
}
