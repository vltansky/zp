import * as T from 'three'
import {layers,layerTop,probes,probeStep,windowSide,type BounceData,type BounceJob} from './bounceField.ts'
import {spillShader,spillUniforms} from './streetSpill.ts'
import {device} from './deviceProfile.ts'

// Main-thread half of bounceField.ts. The worker traces a window of probes
// around the camera; walls, cars, people and trees read it per vertex, so the
// light adds no pass and no fragment texture read. The ground shader already owns all sixteen
// samplers that WebGL2 guarantees, so its pages get a vertex attribute.
const blank=new T.Data3DTexture(new Uint16Array(8),1,1,2)
const texture=(data:T.Data3DTexture)=>{
  data.format=T.RGBAFormat
  data.type=T.HalfFloatType
  data.minFilter=data.magFilter=T.LinearFilter
  data.needsUpdate=true
  return data
}
texture(blank)
const uniforms={
  bounceMap:{value:blank},
  // Corner probe x and z, base height, half of the window.
  bounceWindow:{value:new T.Vector4(0,0,0,windowSide/2)},
  bounceSun:{value:new T.Color(0)}
}
type Shader=Parameters<T.Material['onBeforeCompile']>[0]
// Attribute bytes cover this much of the direct sun.
const range=.4
// How far in front of a surface the light is read, in metres. A wall must clear
// the probe inside it. A car or a person stands in the open air already.
// A cabin gets what comes through its glass.
const reach={wall:3,body:.8,cabin:0,leaf:0}
// About half of what a seat or a dashboard faces is window, the rest is metal.
const glassShare=.5
export type Bounced=keyof typeof reach
// A street has a million leaf vertices and none of them has a useful normal. One
// read of the mean light at the usual height of a crown serves them all.
const crownHeight=9
// Parked cars bring the next largest share of vertices. They and people stand on
// the ground, so the grade needs no read, and past sixty metres they do without.
const bodyHeight=1
const layer=(height:string)=>`(sqrt(clamp(${height}/${layerTop}.,0.,1.))*${layers-1}.+.5)/${2*layers}.`

export function bounceShader(shader:Shader,on:Bounced|'ground'='wall'){
  const ground=on==='ground',leaf=on==='leaf'
  // The most vertices for the least change: phones keep the plain crowns.
  if(leaf&&device.mobile)return
  const spill=on==='wall'||on==='body',wall=on==='wall'
  const sources=wall?'beamSources':'brakeSources',axis=wall?'xy':'zw'
  Object.assign(shader.uniforms,uniforms)
  if(spill)Object.assign(shader.uniforms,spillUniforms)
  shader.vertexShader=(ground?'attribute vec3 bounce;':'precision highp sampler3D;uniform sampler3D bounceMap;')+`
  ${spill?spillShader(wall):''}
  uniform vec4 bounceWindow;uniform vec3 bounceSun;varying vec3 vBounce;
  `+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vBounce=vec3(0.);
    // Fade before the window's edge. The camera stays within sixteen metres
    // of its centre, so a new window replaces the old one unseen.
    float bounceReach=1.-smoothstep(${on==='body'||on==='cabin'?'35.,60.':'70.,108.'},length(mvPosition.xyz));
    if(bounceReach>0.&&(bounceSun.r>0.${spill?`||${sources}[0].w>0.||${sources}[1].w>0.`:''})){
      mat4 bounceModel=modelMatrix;
      #ifdef USE_INSTANCING
        bounceModel=bounceModel*instanceMatrix;
      #endif
      vec3 bouncePoint=(bounceModel*vec4(transformed,1.)).xyz;
      ${ground||leaf?'':`vec3 bounceNormal=normalize(mat3(bounceModel)*objectNormal);
      #ifdef FLIP_SIDED
        bounceNormal=-bounceNormal;
      #endif
      ${spill?`if(bounceReach>.0&&(${sources}[0].w>0.||${sources}[1].w>0.)){
        float spill=spillAt(bouncePoint,bounceNormal,${sources}[0],spillAxes[0].${axis})
                   +spillAt(bouncePoint,bounceNormal,${sources}[1],spillAxes[1].${axis});
        vBounce=spill*bounceReach*${wall?'vec3(1.45,1.19,.82)':'vec3(2.8,.075,.02)'};
      }`:''}
      bouncePoint+=bounceNormal*${reach[on].toFixed(1)};`}
      if(bounceSun.r>0.){
      vec2 bounceCell=bouncePoint.xz-bounceWindow.xy;
      vec2 bounceEdge=abs(bounceCell-bounceWindow.w);
      bounceReach*=1.-smoothstep(104.,118.,max(bounceEdge.x,bounceEdge.y));
      ${ground?`vBounce=bounce*${range.toFixed(2)}*bounceReach*bounceSun;`:`
      vec2 bounceUV=(bounceCell/${probeStep}.+.5)/${probes}.;
      ${leaf?`vBounce=textureLod(bounceMap,vec3(bounceUV,${layer(crownHeight.toFixed(1))}),0.).rgb*bounceReach*bounceSun;`:`
      ${on==='body'||on==='cabin'?`float bounceLayer=${layer(bodyHeight.toFixed(1))};`:`
      float bounceGrade=textureLod(bounceMap,vec3(bounceUV,${(.5/layers/2).toFixed(6)}),0.).a+bounceWindow.z;
      float bounceLayer=${layer('(bouncePoint.y-bounceGrade)')};`}
      vec3 bounceMean=textureLod(bounceMap,vec3(bounceUV,bounceLayer),0.).rgb;
      vec3 bounceToward=textureLod(bounceMap,vec3(bounceUV,bounceLayer+.5),0.).rgb;
      float bounceLuma=max(1e-5,dot(bounceMean,vec3(.2126,.7152,.0722)));
      vBounce+=bounceMean*max(0.,1.+2.*dot(bounceToward,bounceNormal)/bounceLuma)*${on==='cabin'?glassShare.toFixed(1)+'*':''}bounceReach*bounceSun;`}`}
      }
    }`)
  shader.fragmentShader='varying vec3 vBounce;\n'+shader.fragmentShader.replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    {
      vec3 bounced=vBounce*RECIPROCAL_PI*diffuseColor.rgb;
      #ifdef USE_AOMAP
        bounced*=ambientOcclusion;
      #endif
      reflectedLight.indirectDiffuse+=bounced;
    }
  `)
}

// For a finished material, after everything else has patched its shader.
const lit=new WeakSet<T.Material>()
export function lightBody(m:T.Material,on:Bounced='body'){
  if(lit.has(m))return
  lit.add(m)
  // Three's default key is the source of the callback that is replaced here.
  const compile=m.onBeforeCompile,own=m.customProgramCacheKey.bind(m),plain=own()
  const custom=m.customProgramCacheKey!==T.Material.prototype.customProgramCacheKey
  m.customProgramCacheKey=()=>(custom?own():plain)+'|bounce-'+on
  m.onBeforeCompile=(s,r)=>{
    compile.call(m,s,r)
    bounceShader(s,on)
  }
}

// Mobile uses a 64 m rebake stride (camera stays within 32 m of window center,
// keeping the 70 m full-strength core inside the 104 m window fade) to cut
// worker ray-trace contention and 3D texture uploads while driving.
const snap=device.mobile?64:32
type Page={lod:number;ground:T.Mesh}
type Queue={mapWorker:boolean;lightReady:boolean;districtsSeen:number;light(job:Omit<BounceJob,'id'|'light'>,done:(data:BounceData|null)=>void):void}

export class BounceLight{
  // Share of the traced light added to the scene. Zero skips all its work.
  strength=1
  stats={jobs:0,failed:0}
  private queue:Queue
  private map?:T.Data3DTexture
  private data?:BounceData
  private sun=new T.Vector3()
  private districts=-1
  private wanted=false
  private filled=new WeakMap<T.BufferGeometry,BounceData>()
  private filledData?:BounceData
  private filledRevision=-1
  constructor(queue:Queue){this.queue=queue}
  // True while a trace for the current view is missing.
  busy=false
  frame(eye:T.Vector3,height:number,light:T.DirectionalLight,dir:T.Vector3,enabled:boolean,pages:Iterable<Page>,pagesRevision=-1){
    const on=enabled&&this.strength>0&&light.intensity>0&&height<108
    this.busy=false
    if(on){
      const x=Math.round(eye.x/snap)*snap-windowSide/2,z=Math.round(eye.z/snap)*snap-windowSide/2
      const {data}=this,{districtsSeen}=this.queue
      // The sun moves a quarter degree per game minute. Retrace every degree.
      const stale=!data||data.x!==x||data.z!==z||this.sun.dot(dir)<.99985||this.districts!==districtsSeen
      this.busy=stale&&this.queue.mapWorker
      if(stale&&!this.wanted&&this.queue.lightReady){
        this.wanted=true
        const sun=dir.clone()
        this.queue.light({x,z,sun:[sun.x,sun.y,sun.z]},result=>{
          this.wanted=false
          // The worker failed or stopped. Keep the plain ambient light.
          if(!result){this.stats.failed++;this.strength=0;return}
          this.stats.jobs++
          this.sun.copy(sun)
          this.districts=districtsSeen
          this.accept(result)
        })
      }
    }
    const colour=uniforms.bounceSun.value
    if(!on||!this.data){colour.setScalar(0);return}
    colour.copy(light.color).multiplyScalar(light.intensity*this.strength)
    if(pagesRevision>=0&&pagesRevision===this.filledRevision&&this.filledData===this.data)return
    // One page per frame. A streamed page joins the light as it arrives.
    for(const {lod,ground} of pages)if(lod<2&&this.fill(ground.geometry))return
    if(pagesRevision>=0){this.filledRevision=pagesRevision;this.filledData=this.data}
  }
  private accept(data:BounceData){
    this.data=data
    if(this.map){
      this.map.image.data=data.texels
      this.map.needsUpdate=true
    }else uniforms.bounceMap.value=this.map=texture(new T.Data3DTexture(data.texels,probes,probes,2*layers))
    uniforms.bounceWindow.value.set(data.x,data.z,data.base,windowSide/2)
  }
  // Upward irradiance at street level, on the terrain's own vertices.
  private fill(geometry:T.BufferGeometry){
    const data=this.data!
    if(this.filled.get(geometry)===data)return false
    this.filled.set(geometry,data)
    const box=geometry.boundingBox??(geometry.computeBoundingBox(),geometry.boundingBox!)
    if(box.max.x<data.x||box.max.z<data.z||box.min.x>data.x+windowSide||box.min.z>data.z+windowSide)return false
    const {position}=geometry.attributes
    let attribute=geometry.attributes.bounce as T.BufferAttribute|undefined
    if(!attribute)geometry.setAttribute('bounce',attribute=new T.BufferAttribute(new Uint8Array(position.count*3),3,true))
    groundBounce(data,position,attribute.array as Uint8Array)
    attribute.needsUpdate=true
    return true
  }
}

const half=T.DataUtils.fromHalfFloat
export function groundBounce({x,z,texels}:BounceData,position:{count:number;getX(n:number):number;getZ(n:number):number},out:Uint8Array){
  const second=4*probes*probes*layers
  for(let n=0;n<position.count;n++){
    // Terrain and probes share the four-metre lattice.
    const i=Math.round((position.getX(n)-x)/probeStep),j=Math.round((position.getZ(n)-z)/probeStep)
    if(i<0||j<0||i>=probes||j>=probes){out[3*n]=out[3*n+1]=out[3*n+2]=0;continue}
    const at=4*(j*probes+i),r=half(texels[at]),g=half(texels[at+1]),b=half(texels[at+2])
    const luma=.2126*r+.7152*g+.0722*b
    const gain=luma>0?255/range*Math.max(0,1+2*half(texels[second+at+1])/luma):0
    out[3*n]=Math.min(255,r*gain+.5);out[3*n+1]=Math.min(255,g*gain+.5);out[3*n+2]=Math.min(255,b*gain+.5)
  }
}
