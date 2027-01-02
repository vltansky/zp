import {bodyFinish,prepareFinish,setFinish} from './busFinish.ts'
import type {periodVehicle} from './periodFleet.ts'
import * as T from 'three'
import {openSaloon,saloon,van} from './saloon.ts'
import {smoothBody} from './smoothBody.ts'
import {lining} from './busLining.ts'
import type {Pool,Stage} from './busFleet.ts'
import {plate} from './carFinish.ts'
import {materialSource} from './materialVariant.ts'
import {fleetPlates} from './regPlates.ts'
import {carErrors,scheduleLods} from './vehicleLod.ts'
import {shadowHull,shadowProxy,type HullPart} from './shadowProxy.ts'

const white=new T.Color(),shift=new T.Matrix4()
export type BodyName='Bogdan'|'Sprinter'|'Ruta'

// The side repeaters are bare 2 cm boxes on the front doors. Sink them to a low
// oblong lens that follows the panel.
function flushRepeaters(g:T.BufferGeometry){
  const at=g.attributes.position
  for(let i=0;i<at.count;i++){
    const x=at.getX(i),y=at.getY(i),z=at.getZ(i)
    if(x<1.47||x>1.61||y<1.02||y>1.09||Math.abs(z)<.925)continue
    const c=g.attributes.color
    if(c.getX(i)<.7||c.getZ(i)>.05)continue
    at.setXYZ(i,1.54+(x-1.54)*.72,1.055+(y-1.055)*.62,z-Math.sign(z)*(Math.abs(z)>.967||Math.abs(z)<.955&&Math.abs(z)>.94?.011:0))
  }
  at.needsUpdate=true
}

export function busBody(source:T.Group,name:BodyName,glass:T.MeshStandardMaterial,pool:Pool,stage:Stage){
  const body=source.getObjectByName(name)
  if(!body)throw new Error('Missing vehicle '+name)
  const coach=name==='Bogdan',gaz=name==='Ruta'
  const paint=new T.Color(coach?0xefb723:gaz?0xf6bd36:0xe4e1d8)
  const livery=new T.Color()
  const fixed:{tiers:T.InstancedMesh[];moving:boolean;color:T.Color}[]=[]
  const hull:HullPart[]=[],identity=new T.Matrix4()
  for(const part of body.children){
    if(!(part instanceof T.Mesh))continue
    const kind=part.name.slice(name.length+1)
    const pane=kind==='glass'||kind==='doorGlass'
    const moving=kind==='door'||kind==='doorGlass'
    const mat=pane?glass:new T.MeshStandardMaterial({
      vertexColors:!!part.geometry.attributes.color,side:T.DoubleSide,metalness:.17,roughness:.39
    })
    // The body casts through one low-poly hull. Panes never cast.
    // Each pane was cut out of the donor with its facets. Shared normals bend
    // the reflection over it in one piece, at the same number of triangles.
    const geometry=pane?smoothBody(part.geometry,{cuts:1}):coach&&!moving?openSaloon(part.geometry):part.geometry
    if(kind==='trim'&&!coach)flushRepeaters(geometry)
    if(!pane)bodyFinish(mat,kind==='trim')
    const create=(g:T.BufferGeometry)=>{
      const batch=pool(g,mat,1,false,!pane)
      batch.name=part.name
      if(!pane)prepareFinish(batch)
      return batch
    }
    const batch=create(geometry)
    if(!pane)hull.push({geometry,matrix:identity})
    const tiers=carErrors.map(()=>batch)
    fixed.push({tiers,moving,color:kind==='paint'||kind==='door'?paint:white})
    scheduleLods(geometry,carErrors,(t,g)=>{
      if(g!==geometry)tiers[t]=create(g)
    })
  }
  const proxy=shadowProxy(pool,shadowHull(hull,10,8,.18))
  const interior=pool(lining(coach),new T.MeshStandardMaterial({color:0x303437}),1,false)
  const fittings=pool(coach?saloon():van(),new T.MeshStandardMaterial({vertexColors:true,roughness:.86}),1,false)
  const tag=plate(fleetPlates[name],'transit')
  const board=pool(tag.geometry,tag.material,2,false)
  return (pose:T.Matrix4,near:boolean,dx:number,dz:number,tier=0,vehicle?:ReturnType<typeof periodVehicle>,enamel?:T.Color)=>{
    stage(proxy,pose,white)
    shift.makeTranslation(dx,0,dz).premultiply(pose)
    // Only painted panels and moving doors inherit the instance colour.
    if(vehicle)livery.setHex(vehicle.paint)
    for(const part of fixed){
      const batch=part.tiers[tier]
      if(Array.isArray(batch.material)||materialSource(batch.material)!==glass)setFinish(batch,vehicle)
      stage(batch,part.moving?shift:pose,part.color===paint?(enamel??(vehicle?livery:paint)):part.color)
    }
    stage(interior,pose,white)
    if(near){
      stage(fittings,pose,white)
      stage(board,shift.makeTranslation(coach?3.61:gaz?2.95:2.873,coach?.49:.5,0).multiply(front).premultiply(pose),white)
      stage(board,shift.makeTranslation(coach?-3.61:gaz?-2.89:-2.884,coach?.76:.86,0).multiply(back).premultiply(pose),white)
    }
  }
}
const front=new T.Matrix4().makeRotationY(Math.PI/2),back=new T.Matrix4().makeRotationY(-Math.PI/2)
