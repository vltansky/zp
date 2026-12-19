import {clockHands,type ClockAnchor} from './clockHands.ts'
import * as T from 'three'
import {clipFacade,facadeBounds} from './facadeRanges.ts'
import {buildBuildings} from './buildings.ts'
import {batches,type Batches} from './masonry.ts'
import {shaded,wallTexture} from './wallMaps.ts'
import {skyline} from './distantWindows.ts'
import {illuminated} from './towerLight.ts'
import type {Tower} from './aprilPlan.ts'
import type {PorchLamp} from './porchLights.ts'
import type {World,Cell} from './geography.ts'

type Part={
  material:keyof Batches
  cast:boolean
  index:T.TypedArray
  ranges?:Float32Array
  attributes:[string,T.TypedArray,number,boolean][]
  bounds:[number,number,number,number]
  tower?:{t:Tower;y:number}
}
type Buildings={
  parts:Part[]
  clock?:ClockAnchor
  shade?:{data:Uint8Array;width:number;height:number}
  porches:PorchLamp[]
}

// The worker owns all arrays until postMessage transfers them. Only geometry
// crosses the boundary. Shader callbacks and image atlases stay in the renderer.
export function packBuildings(world:World,cell:Cell,lod:0|1|2,transfer:Transferable[]){
  const result:Buildings={parts:[],porches:[]}
  const group=buildBuildings(cell.buildings,world.height,lod,world.doors,result.porches,
    (x,z,r)=>world.wall(x,z,r))
  group.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh))return
    if(mesh.userData.clock){
      result.clock=mesh.userData.clock
      return
    }
    const g:T.BufferGeometry=mesh.geometry
    const attributes:Part['attributes']=[]
    for(const [key,attr] of Object.entries(g.attributes)){
      attributes.push([key,attr.array,attr.itemSize,attr.normalized])
      transfer.push(attr.array.buffer)
    }
    if(!result.shade&&mesh.material.userData.wallShade){
      const {data,width,height}=mesh.material.aoMap.image
      result.shade={data,width,height}
      transfer.push(data.buffer)
    }
    const index=g.index!.array
    transfer.push(index.buffer)
    const ranges=lod<2?facadeBounds(g):undefined
    if(ranges)transfer.push(ranges.buffer)
    g.computeBoundingSphere()
    const {center,radius}=g.boundingSphere!
    result.parts.push({material:mesh.material.name,cast:mesh.castShadow,index,attributes,ranges,
      bounds:[center.x,center.y,center.z,radius],tower:mesh.parent?.userData.tower})
  })
  return result
}

export function unpackBuildings(data:Buildings){
  const gen=unpackBuildingsSteps(data)
  let step=gen.next()
  while(!step.done)step=gen.next()
  return step.value
}

export function* unpackBuildingsSteps({parts,shade,clock}:Buildings):Generator<void,T.Group>{
  const group=new T.Group(),palette=batches()
  if(clock)clockHands(group,clock)
  const texture=shade&&wallTexture(shade.data,shade.width,shade.height)
  const towers=new Map<Tower,T.Group>()
  let built=0
  for(const {material,cast,index,attributes,ranges,bounds,tower} of parts){
    const g=new T.BufferGeometry()
    g.setIndex(new T.BufferAttribute(index,1))
    for(const [key,array,size,normalized] of attributes)g.setAttribute(key,new T.BufferAttribute(array,size,normalized))
    g.boundingSphere=new T.Sphere(new T.Vector3(bounds[0],bounds[1],bounds[2]),bounds[3])
    let m=palette[material].material
    if(texture&&g.hasAttribute('uv1')&&m instanceof T.MeshStandardMaterial)m=shaded(m,texture,g.hasAttribute('bond'))
    if(g.hasAttribute('windows')&&m instanceof T.MeshStandardMaterial)m=skyline(m)
    let parent=group
    if(tower&&m instanceof T.MeshStandardMaterial){
      m=illuminated(m,tower.t,tower.y)
      if(!towers.has(tower.t)){
        const walls=new T.Group()
        towers.set(tower.t,walls)
        group.add(walls)
      }
      parent=towers.get(tower.t)!
    }
    const mesh=new T.Mesh(g,m)
    mesh.castShadow=cast
    mesh.receiveShadow=true
    if(ranges)clipFacade(mesh,ranges)
    parent.add(mesh)
    if(++built%3===0)yield
  }
  return group
}
