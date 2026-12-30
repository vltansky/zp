import {skyGlow} from './newYear/skyGlow.ts'
import {winter} from './season.ts'
import {farSnow,ownSnow} from './snowCover.ts'
import * as T from 'three'
import {aerial} from './aerial.ts'
import {aerialSampling} from './aerialSampling.ts'
import {device} from './deviceProfile.ts'
import type {World} from './geography.ts'
import {size} from './grid.ts'
import {nightPower} from './lampGlow.ts'
import {cellSide,cellVertices,span,type MapGround} from './mapBlock.ts'
import {bankAngles,blendRiver,riverLight,riverSun,riverSunColor,riverWater,windCoordinates} from './riverWater.ts'
import {damp,diffuse,groundNoise,time} from './surface.ts'

const step=size/(cellSide-1),side=span*size
const cells=span*span

// Every block shares its plan and both triangle lists. Only heights, normals
// and lamp light differ.
function sharedGrid(){
  const plan=new Float32Array(cells*cellVertices*3)
  for(let c=0,o=0;c<cells;c++)for(let j=0;j<cellSide;j++)for(let i=0;i<cellSide;i++){
    plan[o++]=c%span*size+i*step;plan[o++]=c;plan[o++]=Math.floor(c/span)*size+j*step
  }
  const index:number[]=[]
  for(const skip of [1,2])for(let c=0;c<cells;c++)for(let j=0;j<cellSide-1;j+=skip)for(let i=0;i<cellSide-1;i+=skip){
    const a=c*cellVertices+j*cellSide+i,b=a+skip,d=a+skip*cellSide,e=d+skip
    index.push(a,d,b,b,d,e)
  }
  return {position:new T.BufferAttribute(plan,3),index:new T.BufferAttribute(new Uint16Array(index),1)}
}
let grid:ReturnType<typeof sharedGrid>|undefined
const fine=cells*(cellSide-1)**2*6

const vertex=`
varying vec3 terrainPosition;varying float lightingPool;
attribute float height;attribute vec4 slope;uniform vec4 hidden;
`
// Leave out what no pixel resolves from above 60 metres: puddles, seams,
// wheel wear, short turf. The base mix and its constants follow surface.ts.
const ground=`
vec4 groundMask=texture2D(map,vMapUv);
vec3 m=groundMask.rgb;
vec2 st=terrainPosition.xz;
float marking=smoothstep(.22,.81,min(min(m.r,m.g),m.b));
float water=smoothstep(.42,.85,min(m.r,m.b)-m.g);
vec3 noiseVal=texture2D(soil,st*.065).rgb;
vec2 address=aerialUV(st);
vec4 sceneColor=texture2D(aerial,address);
float photoWeight=aerialWeight(address);
vec3 ground=mix(texture2D(sod,st*.18).rgb*vec3(1.85,1.33,1.5),sceneColor.rgb*.9,.36*photoWeight);
float turf=smoothstep(.22,.72,m.r)*(1.-smoothstep(.03,.3,max(m.g,m.b)));
float greenIndex=(sceneColor.a-.5)*photoWeight;
ground*=mix(vec3(1.),vec3(1.-.36*greenIndex,1.+.49*greenIndex,1.-.34*greenIndex),turf);
float macro=groundNoise(st*.047)*.6+groundNoise(st*.13+7.)*.4;
float macroWide=groundNoise(st*.0113+3.);
vec3 road=vec3(.0678,.0753,.0956);
road*=mix(.8,1.13,macro)*mix(.9,1.08,macroWide);
vec3 foot=texture2D(paver,st*.26).rgb*.88*mix(.87,1.08,macro);
ground*=mix(vec3(1.08,1.03,.86),vec3(.9,.98,1.03),.55*macroWide+.45*macro);
vec3 dry=texture2D(soil,st*.19).rgb*.65;
vec3 surf=m.r*ground+m.g*road+m.b*foot+dry*max(0.,1.-m.r-m.b-m.g);
surf=mix(surf,vec3(.56,.53,.45),marking*.9);
float shade=clamp(.53+noiseVal.g*1.7,.6,1.38);
diffuseColor.rgb=mix(surf*shade*(1.-damp*.3),vec3(.016,.062,.072),water);
${winter?`{float hard=smoothstep(.3,.8,m.g);diffuseColor.rgb=mix(mix(vec3(.8,.845,.91)*(.9+.35*noiseVal.g),vec3(.52,.555,.61),hard),diffuseColor.rgb,smoothstep(.02,.4,water));}`:''}
`
const swell=`
if(water>.01){
  vec4 wind=windUV(st,clockSec);
  vec2 bump=(texture2D(waves,wind.xy).rg+texture2D(waves,wind.zw).rg-1.)*.23*water;
  normal=normalize(normal+mat3(viewMatrix)*vec3(bump.x,0.,bump.y));
}
`

function material(){
  const m=ownSnow(new T.MeshStandardMaterial({map:blank,roughness:.88}))
  const hidden={value:new T.Vector4()}
  m.customProgramCacheKey=()=>'map-ground'
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,skyGlow,{hidden,damp,clockSec:time,nightPower,riverLight,riverSun,riverSunColor,bankAngles})
    for(const [n,name] of ['sod','asphalt','paver','soil','grit','waves'].entries())s.uniforms[name]={value:diffuse[n]}
    s.uniforms.aerial={value:aerial}
    s.vertexShader=vertex+s.vertexShader
      .replace('#include <uv_vertex>',`vMapUv=(position.xz+1.)/${side+2}.;`)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=slope.xyz;')
      .replace('#include <begin_vertex>',`vec3 transformed=vec3(position.x,height,position.z);
        terrainPosition=(modelMatrix*vec4(transformed,1.)).xyz;lightingPool=slope.w;`)
      .replace('#include <project_vertex>',`#include <project_vertex>
        if(hidden[int(position.y+.5)]>.5)gl_Position=vec4(2.,2.,2.,1.);`)
    s.fragmentShader=`varying vec3 terrainPosition;varying float lightingPool;
      uniform sampler2D sod,paver,soil,waves,aerial;uniform float damp,clockSec,nightPower;uniform vec4 riverLight;
      ${windCoordinates}${groundNoise}${aerialSampling}${riverWater}`+s.fragmentShader
      .replace('#include <map_fragment>',ground)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(.9,.64-.31*damp,marking),.12,water);')
      .replace('#include <normal_fragment_maps>',swell)
      .replace('#include <aomap_fragment>',`
        float exposure=mix(groundMask.a,1.,water);
        reflectedLight.indirectDiffuse+=lightingPool*nightPower*(1.-water)*diffuseColor.rgb*vec3(1.26,.59,.21);
        reflectedLight.indirectDiffuse*=exposure;
        reflectedLight.indirectSpecular*=mix(1.,exposure,.54);`)
      .replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.a=water>.92?2.:1.;')
      .replace('#include <tonemapping_fragment>',blendRiver)
      .replace('#include <fog_fragment>','vec3 clearWater=gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,clearWater,overlap);')
  }
  return {m,hidden}
}
const blank=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
blank.needsUpdate=true

// Mask pictures of every block pass through one canvas. Each keeps only its
// GPU copy, so a hundred blocks hold no decoded bitmaps.
let staging:HTMLCanvasElement|undefined
export function uploadMask(gl:T.WebGLRenderer,bitmap:ImageBitmap){
  staging??=document.createElement('canvas')
  staging.width=bitmap.width;staging.height=bitmap.height
  staging.getContext('bitmaprenderer')!.transferFromImageBitmap(bitmap)
  const map=new T.CanvasTexture(staging)
  map.flipY=false
  map.anisotropy=Math.min(4,device.anisotropy)
  gl.initTexture(map)
  return map
}

// One reusable ground draw. Its buffers live as long as the map layer and are
// rewritten in place when the slot moves to another block.
export class MapGroundMesh{
  readonly mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  private hidden:T.Vector4
  private map?:T.Texture
  constructor(){
    grid??=sharedGrid()
    const g=new T.BufferGeometry(),{m,hidden}=material()
    g.setAttribute('position',grid.position)
    g.setAttribute('height',new T.BufferAttribute(new Float32Array(cells*cellVertices),1))
    g.setAttribute('slope',new T.BufferAttribute(new Int8Array(cells*cellVertices*4),4,true))
    g.setIndex(grid.index)
    g.boundingSphere=new T.Sphere()
    this.hidden=hidden.value
    this.mesh=new T.Mesh(g,m)
    this.mesh.name='map-ground'
    this.mesh.receiveShadow=true
    this.mesh.matrixAutoUpdate=false
  }
  place(bi:number,bj:number,{height,slope,low,high}:MapGround){
    const {mesh}=this,g=mesh.geometry
    ;(g.attributes.height.array as Float32Array).set(height)
    ;(g.attributes.slope.array as Int8Array).set(slope)
    g.attributes.height.needsUpdate=g.attributes.slope.needsUpdate=true
    g.boundingSphere!.center.set(side/2,(low+high)/2,side/2)
    g.boundingSphere!.radius=Math.hypot(side/2,side/2,(high-low)/2)
    mesh.position.set(bi*side,0,bj*side)
    mesh.updateMatrix();mesh.updateMatrixWorld(true)
  }
  mask(map:T.Texture){
    this.map?.dispose()
    this.map=this.mesh.material.map=map
  }
  coarse(on:boolean){
    this.mesh.geometry.setDrawRange(on?fine:0,on?fine/4:fine)
  }
  hide(bits:number){
    this.hidden.set(bits&1,bits>>1&1,bits>>2&1,bits>>3&1)
    this.mesh.visible=bits!==15
  }
  // Keep the buffers for the next block, but give back the picture.
  clear(){
    this.map?.dispose()
    this.map=undefined
    this.mesh.material.map=blank
  }
  dispose(){
    this.map?.dispose()
    this.mesh.geometry.dispose();this.mesh.material.dispose()
    this.mesh.removeFromParent()
  }
}

// The satellite picture on a coarse relief stands in for blocks that are
// still being built, so a fast pan never shows a hole or stops the camera.
// It gives way cell by cell: covered holds one texel for each finished cell.
// It samples the whole city, so play builds it in slices ahead of the map.
export function* mapRelief(world:World){
  const [l,t,r,b]=world.city.bounds,margin=12
  const left=Math.floor(l/size)-margin,top=Math.floor(t/size)-margin
  const width=Math.ceil(r/size)+margin-left,height=Math.ceil(b/size)+margin-top
  const row=width*2+1,position=new Float32Array(row*(height*2+1)*3),index=new Uint32Array(width*height*24)
  let o=0
  for(let j=0;j<=height*2;j++){
    yield
    for(let i=0;i<=width*2;i++){
      const x=(left+i/2)*size,z=(top+j/2)*size
      position[o++]=x;position[o++]=world.height(x,z)-1;position[o++]=z
    }
  }
  yield
  o=0
  for(let j=0;j<height*2;j++)for(let i=0;i<width*2;i++){
    const a=j*row+i,c=a+row
    index[o++]=a;index[o++]=c;index[o++]=a+1;index[o++]=a+1;index[o++]=c;index[o++]=c+1
  }
  yield
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(position,3))
  g.setIndex(new T.BufferAttribute(index,1))
  const covered=new T.DataTexture(new Uint8Array(width*height),width,height,T.RedFormat)
  covered.unpackAlignment=1
  covered.needsUpdate=true
  const m=ownSnow(new T.MeshLambertMaterial())
  m.customProgramCacheKey=()=>'map-relief'
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{aerial:{value:aerial},covered:{value:covered},extent:{value:new T.Vector4(left*size,top*size,width*size,height*size)}})
    s.vertexShader='varying vec2 plan;\n'+s.vertexShader
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nplan=position.xz;')
    s.fragmentShader=`varying vec2 plan;uniform sampler2D aerial,covered;uniform vec4 extent;${aerialSampling}`+s.fragmentShader
      .replace('#include <map_fragment>',`if(texture2D(covered,(plan-extent.xy)/extent.zw).r>.5)discard;
        vec2 address=aerialUV(plan);
        diffuseColor.rgb=mix(vec3(.09,.1,.055),texture2D(aerial,address).rgb*.9,aerialWeight(address));${farSnow('diffuseColor.rgb')}`)
  }
  const mesh=new T.Mesh(g,m)
  mesh.name='map-relief'
  mesh.matrixAutoUpdate=false
  const cells=covered.image.data as Uint8Array,next=new Uint8Array(cells.length)
  return {
    mesh,
    cover(i:number,j:number){
      const x=i-left,y=j-top
      if(x>=0&&y>=0&&x<width&&y<height)next[y*width+x]=255
    },
    // Upload the picture gathered since the last commit, if it changed.
    commit(){
      if(next.some((v,n)=>v!==cells[n])){cells.set(next);covered.needsUpdate=true}
      next.fill(0)
    }
  }
}
