import * as T from 'three'
import {glow,nightPower} from './lampGlow.ts'

// Crowns take their lamplight from the nearest lit head instead of the
// four-light pool, which follows the player and leaves the rest of a row
// black. A small world grid around the player names that head, so any number
// of trees costs one texel per vertex and one distance per leaf pixel.
export const gridCells=128,gridStep=4
export const lampReach=22
// Roadside heads throw light down. Low globes shine all round and are weaker.
const roadside=140,globe=26,roadsideLens=2.5

const grid=new Float32Array(gridCells**2*4)
const map=new T.DataTexture(grid,gridCells,gridCells,T.RGBAFormat,T.FloatType)
map.needsUpdate=true
const uniforms={lampGrid:{value:map},lampCorner:{value:new T.Vector2()},nightPower}

// Every lit head draws a lens, near and far. Reading those keeps the light
// where the fixture is, whatever drew it. Quadruples of x, y, z and power;
// a negative power marks a globe.
export function lampHeads(group:T.Object3D){
  const heads:number[]=[],matrix=new T.Matrix4()
  group.traverse(o=>{
    if(!(o instanceof T.InstancedMesh)||o.material!==glow)return
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,matrix)
      const e=matrix.elements
      heads.push(e[12],e[13],e[14],Math.hypot(e[0],e[1],e[2])>roadsideLens?roadside:-globe)
    }
  })
  return heads
}

export function fillGrid(out:Float32Array,heads:readonly number[],x0:number,z0:number){
  out.fill(0)
  const best=new Float32Array(gridCells**2)
  const span=(at:number,origin:number):[number,number]=>[
    Math.max(0,Math.floor((at-lampReach-origin)/gridStep)),
    Math.min(gridCells-1,Math.floor((at+lampReach-origin)/gridStep))]
  for(let n=0;n<heads.length;n+=4){
    const x=heads[n],z=heads[n+2],power=Math.abs(heads[n+3])
    const [i0,i1]=span(x,x0),[j0,j1]=span(z,z0)
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const d=(x0+(i+.5)*gridStep-x)**2+(z0+(j+.5)*gridStep-z)**2
      const k=j*gridCells+i,score=power/(d+9)
      if(d>lampReach**2||score<=best[k])continue
      best[k]=score
      for(let c=0;c<4;c++)out[k*4+c]=heads[n+c]
    }
  }
}

// Facades take every lamp of the street from this field: the four-light pool
// left a lit avenue between dark blue houses. xy points towards the lamps,
// weighted by their strength, z is that strength and w carries their height,
// also weighted. Half floats filter bilinearly everywhere.
const washCells=64,washStep=gridCells*gridStep/washCells,washReach=46
const wash=new Uint16Array(washCells**2*4)
const washSum=new Float32Array(wash.length)
const washMap=new T.DataTexture(wash,washCells,washCells,T.RGBAFormat,T.HalfFloatType)
washMap.minFilter=washMap.magFilter=T.LinearFilter
washMap.needsUpdate=true
export const washUniforms={lampWash:{value:washMap},lampCorner:uniforms.lampCorner,lampPower:nightPower}

export function fillWash(out:Float32Array,heads:readonly number[],x0:number,z0:number){
  out.fill(0)
  const first=(at:number)=>Math.max(0,Math.floor((at-washReach)/washStep))
  const last=(at:number)=>Math.min(washCells-1,Math.floor((at+washReach)/washStep))
  for(let n=0;n<heads.length;n+=4){
    const x=heads[n]-x0,y=heads[n+1],z=heads[n+2]-z0,power=heads[n+3]
    // Road heads spread their light across the street, a globe drops off sooner.
    const strength=Math.abs(power)/roadside,spread=power<0?9:17
    for(let j=first(z);j<=last(z);j++)for(let i=first(x);i<=last(x);i++){
      const u=x-(i+.5)*washStep,v=z-(j+.5)*washStep,d=u*u+v*v
      if(d>=washReach**2)continue
      const light=strength*(1-d/washReach**2)**2/(1+d/spread**2),r=Math.sqrt(d)+1,k=(j*washCells+i)*4
      out[k]+=light*u/r;out[k+1]+=light*v/r;out[k+2]+=light;out[k+3]+=light*y
    }
  }
}

// Goes after the four-light pool, with the world position and normal at hand.
export const lampWash=`
    if(lampPower>.001){
      vec2 washUv=(porchPosition.xz-lampCorner)/${(gridCells*gridStep).toFixed(1)};
      vec2 washRim=min(washUv,1.-washUv);
      vec4 heads=texture2D(lampWash,washUv)*smoothstep(0.,.12,min(washRim.x,washRim.y));
      if(heads.z>.001){
        // Reflectors aim down. A facade gets only spill above them, and a deep
        // underpass gets nothing.
        float below=heads.w/heads.z-porchPosition.y;
        float beam=(below>0.?1.:.12+.88*exp(below*.22))*(1.-smoothstep(11.,14.,below));
        float facing=1.15*max(0.,dot(porchNormal.xz,heads.xy))+(.1+.3*max(0.,porchNormal.y))*heads.z;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.5,.2)*(lampPower*beam*facing);
      }
    }
`

let shown:readonly number[]|undefined
const centre=new T.Vector2(Infinity,Infinity)
export function updateLampGrid(heads:readonly number[],x:number,z:number){
  if(!nightPower.value||heads===shown&&Math.hypot(x-centre.x,z-centre.y)<48)return
  shown=heads
  centre.set(x,z)
  const corner=uniforms.lampCorner.value
  // Align both maps to the coarser lattice. A half-texel shift of the
  // facade field would change a stationary wall each time the car recentres it.
  corner.set(x,z).divideScalar(washStep).floor().multiplyScalar(washStep).subScalar(gridCells*gridStep/2)
  fillGrid(grid,heads,corner.x,corner.y)
  map.needsUpdate=true
  fillWash(washSum,heads,corner.x,corner.y)
  for(let k=0;k<wash.length;k++)wash[k]=T.DataUtils.toHalfFloat(washSum[k])
  washMap.needsUpdate=true
}

const pool='#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )'

// The caller has already bent `transformed` in the wind.
export function crownLamps(s:Parameters<T.Material['onBeforeCompile']>[0]){
  Object.assign(s.uniforms,uniforms)
  s.vertexShader=`uniform highp sampler2D lampGrid;
    uniform vec2 lampCorner;
    uniform float nightPower;
    varying vec4 lampRay;
  `+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    lampRay=vec4(0.);
    #ifdef USE_INSTANCING
      // One lamp for the whole crown: look it up at the stem.
      ivec2 lampCell=ivec2(floor(((modelMatrix*instanceMatrix[3]).xz-lampCorner)/${gridStep}.));
      if(nightPower>.001&&all(greaterThanEqual(lampCell,ivec2(0)))&&all(lessThan(lampCell,ivec2(${gridCells})))){
        lampRay=texelFetch(lampGrid,lampCell,0);
        lampRay.xyz-=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      }
    #endif`)
  s.fragmentShader=`uniform float nightPower;
    varying vec4 lampRay;
  `+s.fragmentShader.replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace(pool,'#if 0')+`
    if(lampRay.w!=0.){
      float lampSpan=max(1.,dot(lampRay.xyz,lampRay.xyz));
      float lampFade=max(0.,1.-lampSpan/${lampReach**2}.);
      if(lampFade>0.){
        vec3 toLamp=lampRay.xyz*inversesqrt(lampSpan);
        // A road head has a reflector above the bulb. Leaves over it get only
        // the spill that the lit road returns.
        float beam=lampRay.w<0.?1.:.16+.84*smoothstep(-.1,.45,toLamp.y)*(.4+.6*toLamp.y);
        // Leaves pass light on, so the far side of a clump is dim, not black.
        float leafFace=max(0.,.4+.6*dot(normal,mat3(viewMatrix)*toLamp));
        reflectedLight.directDiffuse+=material.diffuseColor*RECIPROCAL_PI*vec3(1.,.527,.174)*
          (abs(lampRay.w)*nightPower*lampFade*lampFade*pow(lampSpan,-.86)*beam*leafFace);
      }
    }
  `)
}
