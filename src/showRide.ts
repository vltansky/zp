import * as T from 'three'
import buses from '../assets/minibuses.glb'
import tram from '../assets/tram.glb'
import walker from '../assets/sam-pedestrian.glb'
import {boatShape,helmSeat,outboard,outboardPivot} from './boatModel.ts'
import type {Service} from './busNetwork.ts'
import {busFleet,type Pool,type Stage} from './busFleet.ts'
import {craftFinish,craftGlass} from './craftFinish.ts'
import {Parts,rider} from './craftParts.ts'
import {helicopterModel} from './helicopterModel.ts'
import type {Ride} from './rides.ts'
import {loadModel} from './models.ts'
import {dressPlayer} from './outfit.ts'
import {storkModel} from './storkModel.ts'
import {naturalStride} from './stride.ts'
import type {Motorist} from './traffic.ts'
import {tramFleet} from './tramFleet.ts'
import {bogieBase,type Tram} from './trams.ts'
import {dressForWinter} from './winterCoat.ts'

// What the lobby shows besides cars. Every shape is the one the city draws.
export type Shown={group:T.Group;tick?:(dt:number,seconds:number)=>void}

// The street draws vehicles as shares of pools. Here each pool holds one vehicle.
function pools(){
  const group=new T.Group()
  const pool:Pool=(g,m,parts)=>{
    const batch=new T.InstancedMesh(g,m,Math.max(1,parts)*2)
    batch.setColorAt(0,new T.Color())
    if((m as T.MeshStandardMaterial).defines&&'USE_CLEARCOAT' in (m as T.MeshStandardMaterial).defines!)
      g.setAttribute('carWear',new T.InstancedBufferAttribute(new Float32Array(batch.instanceMatrix.count),1))
    batch.count=0;batch.castShadow=!m.transparent
    group.add(batch)
    return batch
  }
  const stage:Stage=(batch,pose,colour)=>{
    batch.setMatrixAt(batch.count,pose)
    batch.setColorAt(batch.count++,colour)
  }
  return {group,pool,stage}
}
const glazing=()=>new T.MeshStandardMaterial({color:0x303f45,side:T.DoubleSide,transparent:true,depthWrite:false,roughness:.29,metalness:.1})
const nobody=()=>{}
const view=new T.Frustum(),still=new T.Matrix4()

async function transit(kind:'trolley'|'bus'|'van'):Promise<Shown>{
  const {scene}=await loadModel(buses)
  const {group,pool,stage}=pools()
  const draw=busFleet(pool,stage,{} as never,glazing(),scene,undefined,undefined,nobody)
  // No route number: the lobby does not promise one.
  const service={coach:kind!=='van',line:{id:0,ref:'',ways:[],stops:[],trolleybus:false},shuttle:'Sprinter',trolleybus:kind==='trolley',
    door:0,remaining:0,outOfService:true} as unknown as Service
  draw({seed:1,shape:1,metres:0,speed:0,x:0,z:0,u:1,v:0} as unknown as Motorist,still,0,0,view,0,service)
  return {group}
}
async function rails():Promise<Shown>{
  const {scene}=await loadModel(tram)
  const {group,pool,stage}=pools()
  const pivot=(x:number)=>({x,z:0,u:1,v:0})
  tramFleet(scene,pool,stage,nobody)({tram:true,model:'T3',seed:1,door:0,front:pivot(bogieBase/2),rear:pivot(-bogieBase/2)} as unknown as Tram,still,0,0,view)
  return {group}
}
function boat():Shown{
  const group=new T.Group(),finish=craftFinish(),hull=craftFinish(),{paint,trim,glass}=boatShape('motorboat',false,false)
  hull.color.set(0xd8dfe2)
  const crew=new Parts()
  rider(crew,helmSeat[0]-.06,helmSeat[1]+.03,helmSeat[2],0x2f5d7e)
  const motor=new T.Mesh(outboard(),finish)
  motor.position.set(...outboardPivot)
  group.add(new T.Mesh(paint,hull),new T.Mesh(trim,finish),new T.Mesh(crew.merge(),finish),motor)
  for(const m of group.children)m.castShadow=true
  const screen=new T.Mesh(glass,craftGlass())
  screen.renderOrder=2
  group.add(screen)
  return {group,tick(_,seconds){group.rotation.set(Math.sin(seconds*1.1)*.035,0,Math.sin(seconds*.8)*.02)}}
}
function helicopter():Shown{
  const {group,crew,frame}=helicopterModel()
  crew.visible=true
  frame(0,.12,0,1)
  return {group,tick:(dt,seconds)=>frame(dt,.12,seconds,1)}
}
function stork():Shown{
  const {group,pose}=storkModel()
  const bird=(seconds:number)=>pose({open:1,beat:seconds*2*Math.PI*.9,effort:.55,tuck:0,gear:0,step:0,pace:0,clatter:0,turn:0,soar:.5,seconds:seconds%1000})
  bird(.1)
  return {group,tick:(_,seconds)=>bird(seconds)}
}
async function person(winter:boolean):Promise<Shown>{
  const {scene,animations}=await loadModel(walker)
  const group=new T.Group().add(scene)
  scene.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true})
  const clips=naturalStride(scene,animations)
  dressPlayer(scene)
  if(winter)dressForWinter(scene)
  const mixer=new T.AnimationMixer(scene)
  mixer.clipAction(T.AnimationClip.findByName(clips,'Walk')!).play()
  mixer.update(.3)
  scene.rotation.y=Math.PI/2
  return {group,tick:dt=>{mixer.update(dt)}}
}

const makers:Record<Ride,(winter:boolean)=>Shown|Promise<Shown>>={stork,heli:helicopter,boat,foot:person,tram:rails,
  trolley:()=>transit('trolley'),bus:()=>transit('bus'),van:()=>transit('van')}
// Longest and highest the stage holds, metres. The big ones are drawn smaller.
const room={half:2.35,high:1.75}
export async function showRide(ride:Ride,winter:boolean):Promise<Shown>{
  const {group,tick}=await makers[ride](winter),holder=new T.Group()
  group.updateMatrixWorld(true)
  const box=new T.Box3().setFromObject(group,true),size=box.getSize(new T.Vector3()),middle=box.getCenter(new T.Vector3())
  const scale=Math.min(room.half/Math.hypot(size.x,size.z)*2,room.high/size.y)
  holder.add(group)
  // Vehicles look along +X here and along -Z in the garage.
  holder.rotation.y=Math.PI/2
  holder.scale.setScalar(scale)
  const flies=ride==='stork'
  holder.position.set(-middle.z*scale,(flies?.62-middle.y*scale:-box.min.y*scale),middle.x*scale)
  return {group:new T.Group().add(holder),tick}
}
