import * as T from 'three'
import {lining} from './busLining.ts'
import type {Pool,Stage} from './busFleet.ts'
import {plate} from './carFinish.ts'
import {fleetPlates} from './regPlates.ts'
import {carErrors,lodGeometry,lodReady} from './vehicleLod.ts'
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
    const batch=pool(part.geometry,mat,1,false,!pane)
    batch.name=part.name
    if(!pane)hull.push({geometry:part.geometry,matrix:identity})
    const tiers=carErrors.map(()=>batch)
    fixed.push({tiers,moving,color:kind==='paint'||kind==='door'?paint:white})
    lodReady.then(()=>{
      for(let t=1;t<tiers.length;t++){
        const g=lodGeometry(part.geometry,carErrors[t])
        if(g!==part.geometry)(tiers[t]=pool(g,mat,1,false,!pane)).name=part.name
      }
    },e=>console.error('Bus LOD',e))
  }
  const proxy=shadowProxy(pool,shadowHull(hull,10))
  const interior=pool(lining(coach),new T.MeshStandardMaterial({color:0x303437}),1,false)
  const tag=plate(fleetPlates[name],'transit')
  const board=pool(tag.geometry,tag.material,2,false)
  return (pose:T.Matrix4,near:boolean,dx:number,dz:number,tier=0,colour?:number)=>{
    stage(proxy,pose,white)
    shift.makeTranslation(dx,0,dz).premultiply(pose)
    // Only painted panels and moving doors inherit the instance colour.
    if(colour!==undefined)livery.setHex(colour)
    for(const part of fixed)stage(part.tiers[tier],part.moving?shift:pose,
      part.color===paint&&colour!==undefined?livery:part.color)
    stage(interior,pose,white)
    if(near){
      stage(board,shift.makeTranslation(coach?3.61:2.914,coach?.49:.5,0).multiply(front).premultiply(pose),white)
      stage(board,shift.makeTranslation(coach?-3.61:-2.915,coach?.76:.86,0).multiply(back).premultiply(pose),white)
    }
  }
}
const front=new T.Matrix4().makeRotationY(Math.PI/2),back=new T.Matrix4().makeRotationY(-Math.PI/2)
