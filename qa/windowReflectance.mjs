import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'
import {hoursShader} from '../src/shopHours.ts'
import assert from 'node:assert/strict'
// A white cube isolates the reflection weight from lighting and scenery.
await withBrowser(async browser=>{
  const {page}=await mount(browser,`
    import {windowLight,projection} from './src/windowLight.ts'
    import {roomProjection} from './src/roomLight.ts'
    window.shaders={windowLight,projection,roomProjection}
  `,{css:false})
  const values=await page.evaluate(hoursShader=>{
    const {windowLight,projection,roomProjection}=window.shaders
    const gl=document.createElement('canvas').getContext('webgl2')
    const p=gl.createProgram()
    for(const [kind,text] of [[gl.VERTEX_SHADER,'void main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;}'],
      [gl.FRAGMENT_SHADER,`uniform samplerCube laneSky,yardSky,frontSky,streetSky,lastSky;
      #define USE_ENVMAP
      #define NUM_DIR_LIGHTS 1
      #define PI 3.141592653589793
      struct DirectionalLight { vec3 direction; vec3 color; };
      uniform DirectionalLight directionalLights[1];
      uniform float sunReach;
      vec4 diffuseColor=vec4(.5);
      vec3 radiance=vec3(1.);
      struct ReflectedLight { vec3 indirectSpecular; vec3 directSpecular; vec3 directDiffuse; };
      ReflectedLight reflectedLight=ReflectedLight(vec3(0.),vec3(0.),vec3(0.));
      uniform vec3 cameraPosition;
      uniform float paneCoverage,light,headlight;
      uniform vec2 vMapUv;
      vec3 normal=vec3(0.,0.,1.),sitePos=vec3(0.),streetCenter=vec3(0.),lastCenter=vec3(0.);
      mat4 viewMatrix=mat4(1.);
      vec4 lightsAtGlass=vec4(1.);
      float ready=0.,streetReady=1.,streetMix=1.,recessShade=1.;
      vec3 emissive=vec3(0.);vec2 glassUv=vec2(.125);
      vec3 transformDirectionByInverseViewMatrix(vec3 d,mat4 v){return d;}
      vec3 throughShop(vec2 uv,vec3 delta,vec3 n,float lod){return vec3(0.);}
      ${hoursShader}
      ${projection}
      ${roomProjection.replace('varying vec4 roomCode','uniform vec4 roomCode')}
      out vec4 result;
      void main(){
      reflectedLight.directSpecular=vec3(headlight);
      reflectedLight.directDiffuse=directionalLights[0].color*diffuseColor.rgb/PI*max(0.,directionalLights[0].direction.z)*sunReach;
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
    const u=n=>gl.getUniformLocation(p,n)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([92,92,92,255]))
    gl.uniform1i(u('roomStrip'),1)
    gl.viewport(0,0,1,1)
    function sample(angle,mask=1,led=0,shop=0,range=1,beam=0){
      const a=angle*Math.PI/180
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
    // Move a dark car through the white probe behind the reflected eye.
    gl.uniform1i(u('glassCount'),1)
    gl.uniform4f(u('glassCars[0]'),0,-.52,7,1)
    gl.uniform4f(u('glassAxes[0]'),1,0,0,6)
    gl.uniform4f(u('glassPaint[0]'),.06,.02,.01,1)
    const passing=sample(0,1,0,1)
    gl.uniform4f(u('glassCars[0]'),6,-.52,7,1)
    const cleared=sample(0,1,0,1)
    gl.uniform1i(u('glassCount'),0)
    // Opening 15 has a 39-second cycle, crossing the centre at 21.05 s.
    function flat(hour,seconds){
      gl.uniform4f(u('roomCode'),60,60,15,0)
      gl.uniform1f(u('shopHour'),hour)
      gl.uniform1f(u('roomSeconds'),seconds)
      const rgba=sample(0,1,.35,0,6)
      gl.uniform4f(u('roomCode'),0,0,0,0)
      return rgba
    }
    // The sun where this casement's own tilt throws the eye, then beside it,
    // behind a shadow, and as weak as the moon.
    function sun(x,y,power,reach){
      const l=Math.hypot(x,y,1)
      gl.uniform3f(u('directionalLights[0].direction'),x/l,y/l,1/l)
      gl.uniform3f(u('directionalLights[0].color'),power,power,power)
      gl.uniform1f(u('sunReach'),reach)
      const rgba=sample(0)
      gl.uniform3f(u('directionalLights[0].color'),0,0,0)
      return rgba[1]
    }
    const glint={plain:sample(0)[1],caught:sun(-.0234,-.0479,3,1),beside:sun(.4,.3,3,1),shaded:sun(-.0234,-.0479,3,0),moon:sun(-.0234,-.0479,.3,1)}
    return {glint,passing,cleared,angle:[0,30,45,60,75,85,89].map(a=>sample(a)),frame:sample(80,0),emission:sample(0,1,.25),shop:sample(0,1,0,1),litShop:sample(0,1,0,1,1,.25),distant:sample(0,1,0,0,80),evening:flat(21,1),late:flat(3,1),passer:flat(21,21.05)}
  },hoursShader)
  console.log(values)
  const {plain,caught,...quiet}=values.glint
  assert.ok(caught>plain+60&&caught<230,'a sunlit pane sparkles without clipping')
  for(const [name,v] of Object.entries(quiet))assert.equal(v,plain,name)
  assert.ok(values.evening[1]>values.late[1]+10)
  assert.ok(values.evening[1]>values.passer[1]+5)
  assert.ok(values.passing[1]<values.shop[1]-20)
  assert.deepEqual(values.cleared,values.shop)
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
