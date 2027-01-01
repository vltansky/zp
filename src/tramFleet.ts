import * as T from 'three'
import {enamel} from './carFinish.ts'
import type {Pool,Stage} from './busFleet.ts'
import {isT6} from './tramModel.ts'
import {t6Body} from './t6Body.ts'
import {fittingMaterial} from './carFittings.ts'
import {carErrors,lodPools,scheduleLods} from './vehicleLod.ts'
import {shadowHull,shadowProxy,type HullPart} from './shadowProxy.ts'
import {bogieBase,type Pivot,type Tram} from './trams.ts'

import {inTram} from './cabinMode.ts'
import {doorOpenings,tramLeaves} from './tramLeaves.ts'
import {tramInterior} from './tramInterior.ts'
import type {cabin} from './cabin.ts'
import {tramDetails,tramGlass,tramPanes} from './tramDetails.ts'

// Colours are in the model's materials. The body takes the bus enamel.
function material(m:T.MeshStandardMaterial){
  const out=new T.MeshStandardMaterial({name:m.name,color:m.color,side:T.DoubleSide})
  enamel(out,m.name==='glass'?[.12,.1,1]:m.name==='paint'||m.name==='cream'?[.36,.12,1]:[.6,.25,.2])
  return out
}

const white=new T.Color(),align=new T.Matrix4().makeRotationY(-Math.PI/2)
const local=new T.Matrix4(),pivotPose=new T.Matrix4()
const ax=new T.Vector3(),ay=new T.Vector3(),az=new T.Vector3(),up=new T.Vector3(0,1,0)
type Part={pane:boolean;tiers:T.InstancedMesh[];node:'body'|'front'|'rear'}

// One pool per part for every tram. A pose has +X forward and +Z right,
// as for the buses and cars in movingCars.ts.
export function tramFleet(source:T.Group,pool:Pool,stage:Stage,drawCabin:ReturnType<typeof cabin>){
  let interior:ReturnType<typeof tramInterior>|undefined
  const details=tramDetails(pool,stage)
  let leaves:ReturnType<typeof tramLeaves>|undefined
  const shells=new Map<T.InstancedMesh,T.InstancedMesh>()
  function saloon(batch:T.InstancedMesh,t6:boolean){
    let shell=shells.get(batch)
    if(!shell){
      const g=doorOpenings(batch.geometry,t6)
      shell=g===batch.geometry?batch:pool(g,batch.material as T.Material,1,false,true)
      shells.set(batch,shell)
    }
    return shell
  }
  let glazing:T.MeshStandardMaterial|undefined
  const root=source.getObjectByName('T3')
  if(!root)throw new Error('Missing tram T3')
  const parts:Part[]=[],hull:HullPart[]=[],identity=new T.Matrix4().copy(align)
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const holder=o.parent!.name
    const node=holder==='T3_bogieFront'?'front':holder==='T3_bogieRear'?'rear':'body'
    if(holder==='T3_pantograph')return
    let geometry=o.geometry
    const m=material(o.material as T.MeshStandardMaterial)
    if(m.name==='glass'){
      const {g,map}=tramGlass(geometry)
      geometry=g;m.map=map;m.emissiveMap=map;m.color.setHex(0xffffff)
      glazing=m
    }
    if(m.name==='paint')m.color.setHex(0xb52c22)
    const batch=pool(geometry,m,1,false,true)
    batch.name=o.name
    // The body casts through one low-poly hull. The pantograph and the
    // bogies under the body add nothing a sun shadow would show.
    if(holder==='T3_body'&&m.name!=='glass'&&m.name!=='lamp')hull.push({geometry,matrix:identity})
    const tiers=carErrors.map(()=>batch)
    parts.push({tiers,node,pane:m.name==='glass'})
    scheduleLods(geometry,carErrors,(t,g)=>{
      if(g!==geometry)(tiers[t]=pool(g,m,1,false,true)).name=o.name
    })
  })
  // The T6B5 uses the same running gear. Align only the T3 parts and
  // project both sets of windows onto the same strip in T3 coordinates.
  function t6Pools(){
    const {body,blue,glass}=t6Body()
    const finish=(g:T.BufferGeometry)=>pool(g,fittingMaterial(),1,false,true)
    const windows=tramPanes(glass.rotateY(Math.PI/2)).rotateY(-Math.PI/2)
    return {red:lodPools(body,finish),blue:lodPools(blue,finish),glass:pool(windows,glazing!,1,false,true)}
  }
  let alternate:ReturnType<typeof t6Pools>|undefined
  const proxy=shadowProxy(pool,shadowHull(hull,14,8,.1))
  // The pose of a bogie: along the track under it, pitched with the body.
  function bogie(out:T.Matrix4,p:Pivot,y:number,pitch:number){
    ax.set(p.u*Math.cos(pitch),Math.sin(pitch),p.v*Math.cos(pitch))
    az.crossVectors(ax,up).normalize();ay.crossVectors(az,ax)
    return out.makeBasis(ax,ay,az).setPosition(p.x,y,p.z)
  }
  return (t:Tram,pose:T.Matrix4,front:number,rear:number,view:T.Frustum,tier=0,night=0)=>{
    if(glazing)glazing.emissive.setRGB(night*1.85,night*.94,night*.46)
    const inside=inTram(t),t6=isT6(t)
    if(t6){
      alternate??=t6Pools()
      const body=t.line?.ref==='16'?alternate.blue:alternate.red
      stage(inside?saloon(body[0],true):body[tier],pose,white)
      if(!inside)stage(alternate.glass,pose,white)
    }
    if(inside){
      interior??=tramInterior(pool,stage)
      interior(pose,night)
      leaves??=tramLeaves(pool,stage)
      leaves(pose,t.door,t6,t6&&t.line?.ref==='16')
      drawCabin(pose,'tram',t.seed,0,view,t.passenger,0,night)
    }
    // The exterior model simulates a dark stairwell behind the open doors.
    details(pose,t.line?.ref,night,t.braking,tier,t.seed,inside?0:t.door,t6)
    const pitch=Math.atan2(front-rear,bogieBase)
    stage(proxy,pose,white)
    for(const {tiers,node,pane} of parts){
      if((inside&&pane)||(t6&&node==='body'))continue
      if(node==='body')stage(inside?saloon(tiers[0],false):tiers[tier],local.multiplyMatrices(pose,align),white)
      else{
        const p=node==='front'?t.front:t.rear
        bogie(pivotPose,p,node==='front'?front:rear,pitch)
        stage(tiers[tier],local.multiplyMatrices(pivotPose,align),white)
      }
    }
  }
}
