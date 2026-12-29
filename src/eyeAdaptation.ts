import * as T from 'three'
import {fullscreenVertex} from './temporalOptics.ts'
import {localExposure,localStops} from './localExposure.ts'

// Exposure offset in stops around the calibrated film exposure. A pupil closes
// faster than it opens. The narrow range keeps the April look recognisable.
export const eye={darkest:-.5,brightest:.7,closing:2.4,opening:1.1,
  // Metered log2 luminance of an open avenue on a clear afternoon (five street
  // views gave -2.7 to -3.3 with thin daylight haze), and the share of the
  // difference that the eye makes up. The rest stays visible as shade or glare.
  key:-3.05,share:.45}

// Night is lit on purpose, so the range narrows with darkness.
// The overhead map keeps the calibrated exposure.
export function eyeRange(darkness:number,overhead=false):[number,number]{
  const day=overhead?0:Math.min(1,Math.max(0,1-darkness))
  return [eye.darkest*day,eye.brightest*day]
}

// Screenshot checks compare builds pixel by pixel and must never see a metered
// frame. Phones skip the pass, its target and its shader code. The low preset
// returns from optics.ts before any of its passes.
export const eyeOpen=(mobile:boolean,qa:boolean)=>!mobile&&!qa

// Stage 1: 8x4 = 32 parallel threads (one full Apple Silicon SIMD32 wave),
// partitioning the 24x14 metering grid cleanly across 3x3..3x4 tiles.
const tileMeter=`
uniform sampler2D image;
varying vec2 st;
void main(){
  int tx=int(gl_FragCoord.x);
  int ty=int(gl_FragCoord.y);
  int x0=tx*3;
  int y0=(ty*14)/4;
  int y1=((ty+1)*14)/4;
  float sum=0.,total=0.;
  for(int y=0;y<4;y++){
    int gy=y0+y;
    if(gy>=y1)break;
    for(int x=0;x<3;x++){
      vec2 uv=(vec2(float(x0+x),float(gy))+.5)/vec2(24.,14.);
      vec2 away=(uv-.5)*vec2(1.7,2.);
      float weight=.2+exp(-2.*dot(away,away));
      float light=dot(textureLod(image,uv,0.).rgb,vec3(.2126,.7152,.0722));
      // The bounds also discard a stray NaN or a lamp inside one sample.
      sum+=weight*log2(clamp(light,.004,8.));
      total+=weight;
    }
  }
  gl_FragColor=vec4(sum,total,0.,1.);
}
`

// Stage 2: reduce the 32 L1-cached tile sums into the 1x1 exposure pixel.
const meter=`
uniform sampler2D tiles,previous;
uniform vec2 range,rates;
uniform float key;
uniform bool snap;
varying vec2 st;
void main(){
  float sum=0.,total=0.;
  for(int y=0;y<4;y++)for(int x=0;x<8;x++){
    vec2 tile=texelFetch(tiles,ivec2(x,y),0).rg;
    sum+=tile.x;
    total+=tile.y;
  }
  float metered=sum/total;
  float goal=clamp((key-metered)*${eye.share.toFixed(3)},range.x,range.y);
  vec2 last=texture2D(previous,vec2(.5)).rg;
  float now=last.r+last.g;
  float next=snap?goal:mix(now,goal,goal<now?rates.x:rates.y);
  // At high frame rates a step is smaller than half-float precision. Carry the
  // rounding remainder, or slow adaptation stops short of its goal.
  float stored=unpackHalf2x16(packHalf2x16(vec2(next,0.))).x;
  gl_FragColor=vec4(stored,next-stored,metered,1.);
}
`

// Goes at the top of the display grade, before tone mapping.
export const eyeSampler='uniform sampler2D eyeExposure;'+localStops
export const exposeEye='{float frame=texture2D(eyeExposure,vec2(.5)).r;gl_FragColor.rgb*=exp2(frame+localStops(gl_FragColor.rgb,st,frame));}'

// Meters the linear scene on the GPU into one pixel and never reads it back.
export function eyeAdaptation(image:T.Texture){
  const tiles=new T.WebGLRenderTarget(8,4,{format:T.RGFormat,type:T.HalfFloatType,depthBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const pixel=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  let read=pixel(),write=pixel(),cut:number|undefined
  const exposure={value:read.texture},previous={value:read.texture},snap={value:true}
  const key={value:eye.key},range={value:new T.Vector2()},rates={value:new T.Vector2()}
  const areas=localExposure(image,key)
  const quad=new T.PlaneGeometry(2,2)
  const reduceScene=new T.Scene()
  reduceScene.add(new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{image:{value:image}},depthTest:false,depthWrite:false,
    vertexShader:fullscreenVertex,fragmentShader:tileMeter
  })))
  const scene=new T.Scene()
  scene.add(new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{tiles:{value:tiles.texture},previous,key,range,rates,snap},depthTest:false,depthWrite:false,
    vertexShader:fullscreenVertex,fragmentShader:meter
  })))
  return {
    scene,uniforms:{eyeExposure:exposure,...areas.uniforms},state:{key,range,rates,snap},areas,
    // The next metered frame starts at its goal instead of easing towards it.
    reset(){cut=undefined},
    begin(cameraCut:number,seconds:number,darkness:number,stops=0,overhead=false){
      const dt=Math.min(.25,Math.max(0,seconds))
      snap.value=cut!==cameraCut
      cut=cameraCut
      key.value=eye.key+stops
      range.value.set(...eyeRange(darkness,overhead))
      rates.value.set(1-Math.exp(-dt*eye.closing),1-Math.exp(-dt*eye.opening))
      areas.begin(snap.value,dt,overhead?0:Math.min(1,Math.max(0,1-darkness)))
      previous.value=read.texture
      exposure.value=write.texture
      const target=write
      write=read
      read=target
      return target
    },
    render(renderer:T.WebGLRenderer,ortho:T.Camera,target:T.WebGLRenderTarget){
      renderer.setRenderTarget(tiles);renderer.render(reduceScene,ortho)
      renderer.setRenderTarget(target);renderer.render(scene,ortho)
      areas.render(renderer,ortho)
    },
    compile(renderer:T.WebGLRenderer,ortho:T.Camera){
      renderer.setRenderTarget(tiles)
      const p1=renderer.compileAsync(reduceScene,ortho)
      renderer.setRenderTarget(write)
      const p2=renderer.compileAsync(scene,ortho)
      renderer.setRenderTarget(areas.target)
      return [p1,p2,renderer.compileAsync(areas.scene,ortho)]
    }
  }
}
