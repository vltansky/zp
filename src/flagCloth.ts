import * as T from 'three'
import {wind,windGust,windTime,windYaw} from './breeze.ts'
import type {Face} from './masonry.ts'
import type {Site} from './landmarks.ts'

// Flags are flat sheets that point downwind. The vertex shader sends a wave
// from the pole to the free end, so any number of them costs no uploads.
// uv.x is the share of the way from the pole. uv.y is the length in metres
// plus sixteen times a seed that keeps neighbours out of step.
const ripple=`
  float flagLong=mod(uv.y,16.),flagSeed=floor(uv.y/16.);
  #ifdef USE_INSTANCING
    flagSeed+=float(gl_InstanceID);
  #endif
  float flagPace=min(8.5,3.6*sqrt(10./flagLong));
  float flagWave=9.*uv.x-windTime*flagPace+flagSeed*2.4+position.y*1.5/flagLong;
  float flagFine=16.*uv.x-windTime*flagPace*1.27+flagSeed*4.1;
  float flagGust=.072+.052*windGust+.022*sin(windTime*.83+flagSeed);
  float flagLean=flagGust*sin(flagWave)+.032*sin(flagFine)+.07*sin(windTime*.61+flagSeed*1.9);
  float flagSlope=flagLean+uv.x*(flagGust*9.*cos(flagWave)+.032*16.*cos(flagFine));`
const move=`
  transformed+=flagLong*uv.x*(normal*flagLean+vec3(0.,.042*sin(flagWave+.8)+.05*uv.x*windGust,0.));`
// Thin cloth is darker in its folds than flat shading alone shows.
const fold=`
  vColor.rgb*=1.-min(1.,uv.x*2.5)*(.13-.13*sin(flagWave)+.06*sin(flagFine));`
const uniform='uniform float windTime,windGust;\n'

/** The cloth wave for a lit material with vertex colours. `uv` carries the
 * wave as described above; a printed map reads another channel. */
export function flagWave(s:T.WebGLProgramParametersWithUniforms){
  s.uniforms.windTime=windTime
  s.uniforms.windGust=windGust
  s.vertexShader=uniform+s.vertexShader
    .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>${ripple}
  objectNormal=normalize(objectNormal-cross(vec3(0.,1.,0.),normal)*flagSlope);`)
    .replace('#include <begin_vertex>','#include <begin_vertex>'+move+fold)
}
export const flagCloth=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.86})
flagCloth.name='flag'
flagCloth.customProgramCacheKey=()=>'flag-cloth'
flagCloth.onBeforeCompile=flagWave
export const flagDepth=new T.MeshDepthMaterial({side:T.DoubleSide})
flagDepth.customProgramCacheKey=()=>'flag-depth'
flagDepth.onBeforeCompile=s=>{
  s.uniforms.windTime=windTime
  s.uniforms.windGust=windGust
  s.vertexShader=uniform+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+ripple+move)
}
// Street furniture leaves small moving flags out of the shadow pass.
flagCloth.userData.thin=true

// The print and backing have different depths. Bend them by the same
// distance in metres, pinning both ends to their suspension wires.
const banners=new WeakMap<T.Material,T.Material>()
export function windBanner(base:T.Material){
  const cached=banners.get(base)
  if(cached)return cached
  const material=base.clone()
  material.customProgramCacheKey=()=>'wind-banner'
  material.onBeforeCompile=s=>{
    s.uniforms.windTime=windTime
    s.uniforms.windGust=windGust
    s.vertexShader=uniform+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 facing=instanceMatrix[2].xyz;
        float pressure=dot(facing.xz,vec2(${wind[0]},${wind[1]}))/dot(facing,facing);
        float phase=windTime*2.2+dot(instanceMatrix[3].xz,vec2(.11,.07));
        float slack=1.-4.*position.x*position.x;
        transformed.z+=pressure*slack*windGust*(.16+.065*sin(phase+position.x*9.));
      #endif`)
  }
  banners.set(base,material)
  return material
}

type Sink={vertex(x:number,y:number,z:number,c:number,u:number,v:number):void;quad():void}
type Hoist={at:readonly [x:number,y:number,z:number];fly:readonly [x:number,z:number];w:number;h:number;seed:number;steps:number
  /** World shift of the hoist edge per metre down, along a slanted staff. */
  lean?:readonly [x:number,z:number]}
/** Part of a flag: shares of its length, metres below its top edge. */
type Patch={from:number;to:number;top:number;bottom:number;color:number;out?:number}
function patch(sink:Sink,{at:[x,y,z],fly:[u,v],w,seed,steps,lean=[0,0]}:Hoist,{from,to,top,bottom,color,out=0}:Patch){
  const n=Math.max(1,Math.round(steps*(to-from)))
  const vertex=(k:number,down:number)=>{
    const t=from+(to-from)*k/n,s=t*w
    // The free end sags a little.
    sink.vertex(x+u*s-v*out+down*lean[0],y-down-.07*w*t*t,z+v*s+u*out+down*lean[1],color,t,w+16*seed)
  }
  for(let k=0;k<n;k++){
    vertex(k,bottom);vertex(k+1,bottom);vertex(k+1,top);vertex(k,top)
    sink.quad()
  }
}
// The city flag carries a gold-framed green and crimson shield on both faces.
// Tile it into the cloth so its edges follow the same wave, without decals.
function cityCloth(sink:Sink,hoist:Hoist){
  const red=0xa4213d,gold=0xe2bc61,green=0x26673a
  // The wave also depends on height. Share every row across the whole
  // width so neighbouring panels still meet when the material bends.
  const edges=[0,.36,.39,.61,.64,1]
  const rows=[
    [0,.24,red,red],
    [.24,.31,red,gold],
    [.31,.50,gold,green],
    [.50,.68,gold,red],
    [.68,.73,red,gold],
    [.73,1,red,red],
  ]
  for(const [top,bottom,rim,field] of rows){
    const colors=[red,rim,field,rim,red]
    for(const [i,color] of colors.entries()){
      patch(sink,hoist,{from:edges[i],to:edges[i+1],top:top*hoist.h,bottom:bottom*hoist.h,color})
    }
  }
}
// Regional arms at street scale. A gold Cossack and musket inside the
// shield, flanked by the regalia, with a blue ribbon underneath.
function regionalCloth(sink:Sink,hoist:Hoist){
  const ink={'.':0xa21e46,g:0xe6b948,b:0x245ca2}
  const rows=[
    '.............',
    '.g....g....g.',
    'g.g..ggg..g.g',
    '.ggggggggggg.',
    '..g...g...g..',
    '..gg..g...g..',
    '..g.gggg..g..',
    '.gg..gggg.g.g',
    'g.g..gg...gg.',
    '..g.gggg..g..',
    '.g.g.g.g.g.g.',
    'ggg.g...g.ggg',
    '.gg..ggg..gg.',
    '.bb.......bb.',
    '...bbbbbbb...',
    '.............',
  ] as const
  for(const [j,row] of rows.entries()){
    const top=j===0?0:.5+(j-8)*.04,bottom=j===rows.length-1?1:.5+(j-7)*.04
    const strip='.'+row+'.'
    const edge=(i:number)=>i===0?0:i===strip.length?1:.5+(i-strip.length/2)*.027
    for(let i=0;i<strip.length;i++){
      const from=edge(i),to=edge(i+1)
      patch(sink,hoist,{from,to,top:top*hoist.h,bottom:bottom*hoist.h,color:ink[strip[i] as keyof typeof ink]})
    }
  }
}
type Design=readonly number[]|'city'|'region'
function bands(sink:Sink,hoist:Hoist,colors:Design){
  if(colors==='region')return regionalCloth(sink,hoist)
  if(colors==='city')return cityCloth(sink,hoist)
  const h=hoist.h/colors.length
  for(const [i,color] of colors.entries())patch(sink,hoist,{from:0,to:1,top:i*h,bottom:(i+1)*h,color})
}
const seedAt=(x:number,z:number)=>Math.abs(Math.round(x*7+z*13))%31

export const stateFlag=[0x1d5bb0,0xf4c400] as const

type Options={
  /** Wind that blows into a wall turns along it, so the cloth never enters it.
   * Behind columns it always runs along the wall. */
  wall?:boolean|'porch'
  /** Metres along the wall per metre down, for a slanted staff. */
  lean?:number
  marks?:readonly Patch[]}
/** Flag on a building. `x`, `top` and `d` place the upper corner at the pole. */
export function flyFlag(f:Face,x:number,top:number,d:number,w:number,h:number,colors:Design,lod:number,{wall,lean=0,marks=[]}:Options={}){
  const px=f.x+x*f.u-d*f.v,pz=f.z+x*f.v+d*f.u
  const side=f.u*wind[0]+f.v*wind[1]<0?-1:1,away=f.u*wind[1]-f.v*wind[0]
  const hoist:Hoist={at:[px,top,pz],fly:wall&&(away<0||wall==='porch')?[f.u*side,f.v*side]:wind,w,h,seed:seedAt(px,pz),steps:[10,6,3][lod],lean:[f.u*lean,f.v*lean]}
  const sink=f.batches.flag
  bands(sink,hoist,colors)
  for(const mark of marks)patch(sink,hoist,mark)
}

const tone=new T.Color()
/** Flag geometry with the upper pole corner at the origin, flying along +x. */
export function flagGeometry(w:number,h:number,colors:Design,steps=12,seed=0){
  const position:number[]=[],color:number[]=[],uv:number[]=[],index:number[]=[]
  bands({
    vertex(x,y,z,c,u,v){position.push(x,y,z);color.push(...tone.set(c).toArray());uv.push(u,v)},
    quad(){const n=position.length/3-4;index.push(n,n+1,n+2,n,n+2,n+3)}
  },{at:[0,0,0],fly:[1,0],w,h,seed,steps},colors)
  const g=new T.BufferGeometry()
  for(const [name,values,size] of [['position',position,3],['color',color,3],['uv',uv,2]] as const)
    g.setAttribute(name,new T.Float32BufferAttribute(values,size))
  g.setIndex(index)
  g.computeVertexNormals()
  // Room for the wave in the culling bounds.
  g.computeBoundingSphere()
  g.boundingSphere!.radius+=.25*w
  return g
}
/** Flag on a free-standing pole of a landmark. It casts a moving shadow. */
export function hoistFlag(s:Site,x:number,top:number,z:number,w:number,h:number,colors:Design,seed=0){
  const g=flagGeometry(w,h,colors,14,seed),e=s.local.elements
  // Its shadow is redrawn with the leaves, see shadowCache.ts.
  g.userData.sway=true
  s.put(x,top,z,1,1,1,0xffffff,g,flagCloth,windYaw-Math.atan2(-e[2],e[0]))
}
