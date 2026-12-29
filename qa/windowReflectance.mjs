import {withBrowser} from './harness.mjs'
import {importSource} from './mount.mjs'
import {hoursShader} from '../src/shopHours.ts'
import assert from 'node:assert/strict'
// A white cube isolates the reflection weight from lighting and scenery.
const {windowLight,projection,windowDressing}=await importSource(`export {windowLight,projection} from './src/windowLight.ts';export {windowDressing} from './src/windowDressing.ts'`)
await withBrowser(async browser=>{
  const page=await browser.newPage()
  const values=await page.evaluate(({windowLight,projection,windowDressing,hoursShader})=>{
    const gl=document.createElement('canvas').getContext('webgl2')
    const p=gl.createProgram()
    for(const [kind,text] of [[gl.VERTEX_SHADER,'void main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;}'],
      [gl.FRAGMENT_SHADER,`uniform samplerCube laneSky,yardSky,frontSky,streetSky,lastSky;
      #define USE_ENVMAP
      vec3 radiance=vec3(1.);
      struct ReflectedLight { vec3 indirectSpecular; vec3 directSpecular; };
      ReflectedLight reflectedLight=ReflectedLight(vec3(0.),vec3(0.));
      uniform vec3 cameraPosition;
      uniform float paneCoverage,light,headlight;
      uniform vec2 vMapUv;
      vec3 normal=vec3(0.,0.,1.),sitePos=vec3(0.),streetCenter=vec3(0.),lastCenter=vec3(0.);
      mat4 viewMatrix=mat4(1.);
      vec4 lightsAtGlass=vec4(1.),roomCode=vec4(0.);
      float ready=0.,streetReady=1.,streetMix=1.,recessShade=1.;
      vec3 emissive=vec3(0.);vec2 glassUv=vec2(0.);
      vec3 transformDirectionByInverseViewMatrix(vec3 d,mat4 v){return d;}
      vec3 roomInterior(vec2 uv, vec3 delta,vec3 n,float d){return vec3(0.);}
      vec3 throughShop(vec2 uv,vec3 delta,vec3 n,float lod){return vec3(0.);}
      ${hoursShader}
      ${projection}
      ${windowDressing}
      out vec4 result;
      void main(){
      reflectedLight.directSpecular=vec3(headlight);
      vec3 outgoingLight=vec3(light),totalEmissiveRadiance=vec3(light);
      ${windowLight.replace('#include <opaque_fragment>','result=vec4(outgoingLight,1.);')}
      }`]]){
      const s=gl.createShader(kind)
      gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+text)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    gl.useProgram(p)
    gl.bindTexture(gl.TEXTURE_CUBE_MAP,gl.createTexture())
    for(let i=0;i<6;i++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]))
    gl.viewport(0,0,1,1)
    function sample(angle,mask=1,led=0,shop=0,range=1,beam=0){
      const a=angle*Math.PI/180
      const u=n=>gl.getUniformLocation(p,n)
      gl.uniform3f(u('cameraPosition'),range*Math.sin(a),0,range*Math.cos(a))
      gl.uniform1f(u('paneCoverage'),mask)
      gl.uniform1f(u('light'),led)
      gl.uniform1f(u('headlight'),beam)
      gl.uniform2f(u('vMapUv'),shop?2+30+30*256:.1,.5)
      gl.drawArrays(gl.POINTS,0,1)
      const rgba=new Uint8Array(4)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
      if(gl.getError())throw Error('readback failed')
      return [...rgba]
    }
    return {angle:[0,30,45,60,75,85,89].map(a=>sample(a)),frame:sample(80,0),emission:sample(0,1,.25),shop:sample(0,1,0,1),litShop:sample(0,1,0,1,1,.25),distant:sample(0,1,0,0,80)}
  },{windowLight,projection,windowDressing,hoursShader})
  console.log(values)
  assert.equal(values.frame[1],0)
  assert.ok(values.distant[1]>30)
  assert.ok(Math.abs(values.emission[1]-values.angle[0][1]-64)<2)
  assert.ok(Math.abs(values.shop[1]-45)<2)
  assert.ok(Math.abs(values.litShop[1]-values.shop[1]-64)<2)
  assert.ok(Math.abs(values.angle[0][1]-58)<2)
  assert.ok(Math.abs(values.angle[3][1]-77)<2)
  assert.ok(values.angle.at(-1)[1]>245)
  for(let i=1;i<values.angle.length;i++)assert.ok(values.angle[i][1]>=values.angle[i-1][1])
})
