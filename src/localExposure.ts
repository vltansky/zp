import * as T from 'three'
import {fullscreenVertex} from './temporalOptics.ts'

// A film has one exposure for the frame, an eye has many: a yard in the shade
// and a sunlit wall behind it both stay readable. Each pixel moves with the
// average of its neighbourhood, never alone, so paint and texture keep their
// contrast. Shares of a stop taken from sun and given to shade per stop away
// from the calibrated level, and the distance in stops where the change ends.
// More than this and noon looks like an overcast day: the sun must stay strong.
export const local={sun:.12,shade:.26,ends:2.6}

// The neighbourhood is a cell of the screen and a band of brightness. A sky
// between leaves averages with sky and a leaf with leaves, which is what keeps
// a halo off the skyline. Bands lie side by side in one small image.
const columns=24,rows=14,bands=8,lowest=-8,width=1.5
const band=`((clamp(light,${lowest.toFixed(1)},${(lowest+bands*width).toFixed(1)})-(${lowest.toFixed(1)}))/${width}-.5)`

const gather=`
uniform sampler2D image,previous;
uniform float rate;
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);
  vec2 cell=vec2(float(at.x%${columns}),float(at.y))+.5;
  float own=float(at.x/${columns});
  vec2 sum=vec2(0.);
  // Neighbouring cells overlap by half: no seams once they are interpolated.
  for(int y=0;y<8;y++)for(int x=0;x<8;x++){
    vec2 away=(vec2(float(x),float(y))+.5)/4.-1.;
    vec2 uv=(cell+away)/vec2(${columns}.,${rows}.);
    if(any(greaterThan(abs(uv-.5),vec2(.5))))continue;
    // The bounds also discard a stray NaN.
    float light=log2(clamp(dot(textureLod(image,uv,0.).rgb,vec3(.2126,.7152,.0722)),.0039,16.));
    float weight=(1.-abs(away.x))*(1.-abs(away.y))*max(0.,1.-abs(clamp(${band},0.,${bands-1}.)-own));
    sum+=weight*vec2(light,1.);
  }
  gl_FragColor=vec4(mix(texelFetch(previous,at,0).rg,sum/16.,rate),0.,1.);
}
`

// Stops for one pixel, on top of the eye's exposure for the frame.
export const localStops=`
uniform sampler2D localLight;
uniform vec2 localShare;
uniform float localKey;
vec2 localBand(float n,vec2 at){return textureLod(localLight,vec2((n*${columns}.+at.x)/${columns*bands}.,at.y),0.).rg;}
float localStops(vec3 color,vec2 where,float frame){
  if(localShare.x+localShare.y<=0.)return 0.;
  float light=log2(max(dot(color,vec3(.2126,.7152,.0722)),1e-4));
  float at=clamp(${band},0.,${bands-1}.),low=min(floor(at),${bands-2}.);
  vec2 cell=vec2(clamp(where.x*${columns}.,.5,${columns-.5}),where.y);
  vec2 mean=mix(localBand(low,cell),localBand(low+1.,cell),at-low);
  float around=mean.y>.0005?mean.x/mean.y:light;
  float off=around+frame-localKey;
  // A gap under a car is black to the eye as well. Give it half.
  float lift=clamp(-off,0.,${local.ends.toFixed(1)})*(1.-.5*smoothstep(3.,5.5,-off));
  return lift*localShare.y-clamp(off,0.,${local.ends.toFixed(1)})*localShare.x;
}
`

export function localExposure(image:T.Texture,key:T.IUniform<number>){
  const grid=()=>new T.WebGLRenderTarget(columns*bands,rows,{format:T.RGFormat,type:T.HalfFloatType,depthBuffer:false,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  let read=grid(),write=grid()
  const previous={value:read.texture},rate={value:1},share={value:new T.Vector2()},light={value:write.texture}
  const scene=new T.Scene()
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{image:{value:image},previous,rate},depthTest:false,depthWrite:false,
    vertexShader:fullscreenVertex,fragmentShader:gather
  })))
  return {
    scene,uniforms:{localLight:light,localShare:share,localKey:key},state:{rate,share},
    get target(){return read},
    // `day` is 0 at night, when lamps are meant to stand out, and over the map.
    begin(snap:boolean,dt:number,day:number){
      share.value.set(local.sun*day,local.shade*day)
      rate.value=snap?1:1-Math.exp(-dt*9)
      previous.value=read.texture
      light.value=write.texture;
      [read,write]=[write,read]
    },
    render(renderer:T.WebGLRenderer,ortho:T.Camera){
      if(share.value.x+share.value.y<=0)return
      renderer.setRenderTarget(read);renderer.render(scene,ortho)
    }
  }
}
