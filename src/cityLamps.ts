import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {World} from './geography.ts'
import {bankDepth} from './horizonShader.ts'
import {lightBlend,nightPower} from './lampGlow.ts'
import {lampPicture,lampPlan,unpackLamps} from './lampList.ts'
import {farLamps} from './farLamplight.ts'
import {size} from './grid.ts'
import {resumeLater} from './startupWork.ts'

// Street pages light their own ground. From the air most of the city lies
// past them, so one picture holds the lamplight of every street, and one draw
// shows the lamps themselves.
// The expanded width would exceed 4096 texels at six metres per texel.
const step=device.mobile?8:7
const headHeight=8.6
const unlit=farLamps.lampMap.value

async function lampPositions(world:World){
  const url=world.city.lamps
  // The dev server and the single-file build index the whole city at once.
  if(!url){
    const all=new Set<readonly number[]>()
    for(const cell of world.cells.values())for(const bulb of cell.bulbs??[])all.add(bulb)
    return Float32Array.from([...all].flat())
  }
  const response=await fetch(url,{signal:AbortSignal.timeout(20000)})
  if(!response.ok||!response.body)throw Error('Lamps HTTP '+response.status)
  const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return unpackLamps(new Int32Array(bytes))
}

const vertexShader=bankDepth+`
uniform sampler2D pages;
uniform vec4 origin;
uniform float reach,pixels,strength,nightPower;
varying float power;
void main(){
  float range=length(position-cameraPosition),across=length(position.xz-cameraPosition.xz);
  float paged=texelFetch(pages,ivec2(floor(position.xz/${size}.)-origin.xy),0).r;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  // A loaded page has true depth. The simplified city beyond it shares the
  // reserved slice of horizonShader.ts, so stand a few metres before its walls.
  if(paged<.5)gl_Position.z=gl_Position.w*bankDepth(max(0.,across-12.));
  // Metres across, never smaller than a couple of pixels.
  float wide=2.2*abs(projectionMatrix[1][1])*.5*pixels/range,least=pixels*.0026;
  gl_PointSize=max(wide,least);
  // A lamp smaller than its dot keeps some of its light, as the eye sees it.
  power=strength*nightPower*pow(min(1.,wide/least),.8)*exp(-.00007*range)*(1.-smoothstep(.8*reach,reach,across));
  // The lens on a street page fades out as this one takes over.
  power*=mix(1.,smoothstep(92.,310.,range),step(.8,paged));
  if(power<.004)gl_Position=vec4(2.,2.,2.,1.);
}`
const fragmentShader=`
varying float power;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  if(r>1.)discard;
  gl_FragColor=vec4(vec3(1.,.55,.19)*(1.5*exp(-5.*r)*(1.-r))*power,1.);
  #include <colorspace_fragment>
}`

export async function cityLamps(world:World,cover:Record<'pages'|'origin',T.IUniform>){
  const lamps=await lampPositions(world)
  const plan=lampPlan(world.city.bounds,step)
  const picture=lampPicture(lamps,plan)
  await resumeLater()
  const map=new T.DataTexture(picture,plan.width,plan.height,T.RedFormat)
  map.unpackAlignment=1
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=Math.min(4,device.anisotropy)
  map.needsUpdate=true
  const position=new Float32Array(lamps.length/2*3)
  for(let n=0;n<lamps.length/2;n++){
    const x=lamps[n*2],z=lamps[n*2+1]
    position[n*3]=x;position[n*3+1]=world.height(x,z)+headHeight;position[n*3+2]=z
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  const reach={value:0},strength={value:0},pixels={value:1}
  const material=new T.ShaderMaterial({
    uniforms:{...cover,reach,strength,pixels,nightPower},vertexShader,fragmentShader,
    transparent:true,depthWrite:false,...lightBlend
  })
  const points=new T.Points(geometry,material)
  points.name='city-lamps'
  points.matrixAutoUpdate=false
  const buffer=new T.Vector2()
  points.onBeforeRender=gl=>{
    const target=gl.getRenderTarget()
    pixels.value=target?target.height:gl.getDrawingBufferSize(buffer).y
    material.uniformsNeedUpdate=true
  }
  farLamps.lampMap.value=map
  farLamps.lampRegion.value.set(plan.left,plan.top,plan.width*step,plan.height*step)
  return {
    points,count:lamps.length/2,
    show(share:number,range:number){
      farLamps.lampShare.value=strength.value=share
      reach.value=range
      points.visible=share*nightPower.value>.004
    },
    dispose(){
      // A slow first try may be dropped after the second one took its place.
      if(farLamps.lampMap.value===map){farLamps.lampShare.value=0;farLamps.lampMap.value=unlit}
      points.removeFromParent()
      geometry.dispose();material.dispose();map.dispose()
    }
  }
}
