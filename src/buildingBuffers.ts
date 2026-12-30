import type {Doorway} from './doorways.ts'
import type {WallCache} from './wallCache.ts'
import type {Bay} from './damageFronts.ts'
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
  box:[number,number,number,number,number,number]
  tower?:{t:Tower;y:number}
}
type Buildings={
  bays?:Bay[]
  doors?:Doorway[]
  parts:Part[]
  clock?:ClockAnchor
  // Parts before the clock hands. Unpack restores the main-thread child order
  // so worker and fallback pages traverse, draw and fingerprint alike.
  clockAt?:number
  shade?:{data:Uint8Array;width:number;height:number}
  porches:PorchLamp[]
}

// The worker owns all arrays until postMessage transfers them. Only geometry
// crosses the boundary. Shader callbacks and image atlases stay in the renderer.
export function packBuildings(world:World,cell:Cell,lod:0|1|2,transfer:Transferable[],light?:(group:T.Group)=>void,textureSize?:number,cache?:WallCache){
  const result:Buildings={parts:[],porches:[]}
  const group=buildBuildings(cell.buildings,world.height,lod,world.doors,result.porches,
    (x,z,r)=>world.wall(x,z,r),(x,z)=>world.wet(x,z),textureSize,cache)
  result.bays=group.userData.bays
  result.doors=group.userData.doors
  light?.(group)
  group.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh))return
    if(mesh.userData.clock){
      result.clock=mesh.userData.clock
      result.clockAt=result.parts.length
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
    g.computeBoundingBox()
    const {center,radius}=g.boundingSphere!,{min,max}=g.boundingBox!
    result.parts.push({material:mesh.material.name,cast:mesh.castShadow,index,attributes,ranges,
      bounds:[center.x,center.y,center.z,radius],
      box:[min.x,min.y,min.z,max.x,max.y,max.z],tower:mesh.parent?.userData.tower})
  })
  return result
}

export function* unpackBuildings({bays,doors,parts,shade,clock,clockAt}:Buildings){
  const group=new T.Group(),palette=batches()
  group.userData.bays=bays
  group.userData.doors=doors
  const texture=shade&&wallTexture(shade.data,shade.width,shade.height)
  const towers=new Map<Tower,T.Group>()
  for(const [i,{material,cast,index,attributes,ranges,bounds,box,tower}] of parts.entries()){
    // Return control to the page deadline between batches of material clones.
    // The group stays private until every mesh and clock hand is attached.
    if(i&&i%4===0)yield
    if(clock&&i===clockAt)clockHands(group,clock)
    const g=new T.BufferGeometry()
    g.setIndex(new T.BufferAttribute(index,1))
    for(const [key,array,size,normalized] of attributes)g.setAttribute(key,new T.BufferAttribute(array,size,normalized))
    g.boundingSphere=new T.Sphere(new T.Vector3(bounds[0],bounds[1],bounds[2]),bounds[3])
    g.boundingBox=new T.Box3().setFromArray(box)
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
  }
  if(clock&&(clockAt??parts.length)>=parts.length)clockHands(group,clock)
  return group
}
