import {bodyFinish,prepareFinish,setFinish} from './busFinish.ts'
import type {periodVehicle} from './periodFleet.ts'
import * as T from 'three'
import {openSaloon,saloon,van} from './saloon.ts'
import {lining} from './busLining.ts'
import type {Pool,Stage} from './busFleet.ts'
import {plate} from './carFinish.ts'
import {fleetPlates} from './regPlates.ts'
import {carErrors,scheduleLod} from './vehicleLod.ts'
import {shadowHull,shadowProxy,type HullPart} from './shadowProxy.ts'

const white=new T.Color(),shift=new T.Matrix4()
export type BodyName='Bogdan'|'Sprinter'|'Ruta'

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
    const geometry=coach&&!pane&&!moving?openSaloon(part.geometry):part.geometry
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
    for(let t=1;t<tiers.length;t++)scheduleLod(geometry,carErrors[t],g=>{
      if(g!==geometry)tiers[t]=create(g)
    })
  }
  const proxy=shadowProxy(pool,shadowHull(hull,10,8,.1))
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
      if(batch.material!==glass)setFinish(batch,vehicle)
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
