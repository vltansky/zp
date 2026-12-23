import * as T from 'three'
import {windowGlow,windowGrid} from './distantWindows.ts'
import {size} from './grid.ts'
import {positionScale,span,windowScale,type MapBuildings} from './mapBlock.ts'

const side=span*size
const decode=`
attribute vec4 place;uniform vec4 hidden;
`
const position=`vec3 transformed=position/${positionScale}.;`
const conceal=`#include <project_vertex>
if(hidden[int(place.w+.5)]>.5)gl_Position=vec4(2.,2.,2.,1.);`

function wallMaterial(hidden:T.Vector4){
  const m=new T.MeshStandardMaterial({roughness:.81})
  m.customProgramCacheKey=()=>'map-buildings'
  m.onBeforeCompile=s=>{
    s.uniforms.hidden={value:hidden}
    s.uniforms.windowGlow=windowGlow
    s.vertexShader=`attribute vec4 tint;attribute vec4 windows;varying vec4 vGrid,vTint;${decode}`+s.vertexShader
      .replace('#include <begin_vertex>',`${position}
        vGrid=windows/vec4(${windowScale.map(v=>v+'.').join()});vTint=vec4(tint.rgb*tint.rgb,tint.a);`)
      .replace('#include <project_vertex>',conceal)
    s.fragmentShader='varying vec4 vGrid,vTint;uniform float windowGlow;\n'+s.fragmentShader
      .replace('#include <map_fragment>','diffuseColor.rgb=vTint.rgb;')
      .replace('#include <roughnessmap_fragment>','float glassy=step(.25,vTint.a);float roughnessFactor=mix(roughness,.23,glassy);')
      .replace('#include <normal_fragment_maps>',`${windowGrid}
        totalEmissiveRadiance+=vec3(.54,.23,.083)*step(.75,vTint.a)*windowGlow;`)
  }
  return m
}
function depthMaterial(hidden:T.Vector4){
  const m=new T.MeshDepthMaterial()
  m.customProgramCacheKey=()=>'map-buildings-depth'
  m.onBeforeCompile=s=>{
    s.uniforms.hidden={value:hidden}
    s.vertexShader=decode+s.vertexShader.replace('#include <begin_vertex>',position).replace('#include <project_vertex>',conceal)
  }
  return m
}

// Blocks share one material pair per pattern of hidden cells. The patterns
// differ only in a uniform, so all of them run the same program.
const pairs=new Map<number,{wall:T.Material;depth:T.Material}>()
function pair(bits:number){
  let found=pairs.get(bits)
  if(!found){
    const hidden=new T.Vector4(bits&1,bits>>1&1,bits>>2&1,bits>>3&1)
    pairs.set(bits,found={wall:wallMaterial(hidden),depth:depthMaterial(hidden)})
  }
  return found
}

export function mapBuildingMesh(bi:number,bj:number,low:number,data:MapBuildings){
  const g=new T.BufferGeometry()
  // Two names read one buffer: the corner itself, and its cell in the fourth
  // component that the standard position attribute drops.
  const corner=new T.BufferAttribute(data.position,4)
  g.setAttribute('position',corner);g.setAttribute('place',corner)
  g.setAttribute('normal',new T.BufferAttribute(data.normal,4,true))
  g.setAttribute('tint',new T.BufferAttribute(data.color,4,true))
  g.setAttribute('windows',new T.BufferAttribute(data.windows,4))
  g.setIndex(new T.BufferAttribute(data.index,1))
  const mesh=new T.Mesh(g,pair(0).wall)
  mesh.position.set(bi*side,low,bj*side)
  const [a,b,c,d,e,f]=data.bounds
  g.boundingSphere=new T.Sphere(new T.Vector3((a+d)/2,(b+e)/2,(c+f)/2).sub(mesh.position),Math.hypot(d-a,e-b,f-c)/2)
  mesh.name='map-buildings'
  mesh.matrixAutoUpdate=false
  mesh.updateMatrix();mesh.updateMatrixWorld(true)
  mesh.receiveShadow=mesh.castShadow=true
  mesh.customDepthMaterial=pair(0).depth
  return mesh
}
export function hideCells(mesh:T.Mesh,bits:number){
  const {wall,depth}=pair(bits)
  mesh.material=wall
  mesh.customDepthMaterial=depth
  mesh.visible=bits!==15
}
