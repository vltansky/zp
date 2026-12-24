import * as T from 'three'
import {fullscreenVertex} from './temporalOptics.ts'

// Exposure offset in stops around the calibrated film exposure. A pupil closes
// faster than it opens. The narrow range keeps the April look recognisable.
export const eye={darkest:-.5,brightest:.7,closing:2.4,opening:1.1,
  // Metered log2 luminance of an open avenue on a clear afternoon (five QA
  // views gave -2.4 to -3.0), and the share of the difference that the eye
  // makes up. The rest stays visible as shade or glare.
  key:-2.75,share:.45}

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

const meter=`
uniform sampler2D image,previous;
uniform vec2 range,rates;
uniform float key;
uniform bool snap;
varying vec2 st;
void main(){
  float sum=0.,total=0.;
  for(int y=0;y<14;y++)for(int x=0;x<24;x++){
    vec2 uv=(vec2(float(x),float(y))+.5)/vec2(24.,14.);
    vec2 away=(uv-.5)*vec2(1.7,2.);
    float weight=.2+exp(-2.*dot(away,away));
    float light=dot(textureLod(image,uv,0.).rgb,vec3(.2126,.7152,.0722));
    // The bounds also discard a stray NaN or a lamp inside one sample.
    sum+=weight*log2(clamp(light,.004,8.));
    total+=weight;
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
export const exposeEye='gl_FragColor.rgb*=exp2(texture2D(eyeExposure,vec2(.5)).r);'

// Meters the linear scene on the GPU into one pixel and never reads it back.
export function eyeAdaptation(image:T.Texture){
  const pixel=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  let read=pixel(),write=pixel(),cut:number|undefined
  const exposure={value:read.texture},previous={value:read.texture},snap={value:true}
  const key={value:eye.key},range={value:new T.Vector2()},rates={value:new T.Vector2()}
  const scene=new T.Scene()
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{image:{value:image},previous,key,range,rates,snap},depthTest:false,depthWrite:false,
    vertexShader:fullscreenVertex,fragmentShader:meter
  })))
  return {
    scene,uniforms:{eyeExposure:exposure},state:{key,range,rates,snap},
    // The next metered frame starts at its goal instead of easing towards it.
    reset(){cut=undefined},
    begin(cameraCut:number,seconds:number,darkness:number,stops=0,overhead=false){
      const dt=Math.min(.25,Math.max(0,seconds))
      snap.value=cut!==cameraCut
      cut=cameraCut
      key.value=eye.key+stops
      range.value.set(...eyeRange(darkness,overhead))
      rates.value.set(1-Math.exp(-dt*eye.closing),1-Math.exp(-dt*eye.opening))
      previous.value=read.texture
      exposure.value=write.texture
      const target=write
      write=read
      read=target
      return target
    }
  }
}
