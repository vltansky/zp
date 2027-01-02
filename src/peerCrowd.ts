import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {Person} from './footTraffic.ts'
import type {Motorist} from './traffic.ts'
import {strides} from './stride.ts'
import {enamelNames,factoryPaint} from './carPaint.ts'
import {playerFleet} from './vehiclePose.ts'

// A cloned player costs about 25 draws and 90 to 130 thousand triangles: fourteen
// of them tripled a phone's frame, and thirty tripled a computer's (qa/peerCrowd.mjs,
// #515). Clone the nearest few. The rest are stand-ins in the batches of traffic and
// passers-by, which are on the graphics card already.
export const fullPeers=device.mobile?4:6
// Walking stand-ins drawn at once, on top of the street's own passers-by.
export const guestLimit=96
// Every per-person buffer of the crowd holds this many. None checks for overflow.
export const crowdRoom=device.pedestrians+guestLimit

// The nearest few of the offered items. A member counts as a fifth nearer than it
// is, so two at one distance do not swap, and a frame admits one newcomer
// because cloning a car takes a while.
export function closest<K>(limit:number,members:K[]=[]){
  let cap=limit
  let previous:K[]=[]
  const items:K[]=[],scores:number[]=[]
  return {
    setLimit(next:number){cap=Math.max(0,next)},
    reset(){items.length=scores.length=0},
    offer(item:K,distanceSq:number){
      if(cap===Infinity||cap<=0)return
      const score=distanceSq*(members.includes(item)?.64:1)
      if(items.length>=cap){
        if(score>=scores[cap-1])return
        while(items.length>=cap){items.pop();scores.pop()}
      }
      let i=items.length
      for(;i>0&&scores[i-1]>score;i--){items[i]=items[i-1];scores[i]=scores[i-1]}
      items[i]=item;scores[i]=score
    },
    settle(){
      const old=members
      members=previous;members.length=0
      if(cap>0){
        let admitted=false
        for(const item of items){
          if(!old.includes(item)){
            if(admitted)continue
            admitted=true
          }
          members.push(item)
          if(members.length>=cap)break
        }
      }
      old.length=0
      previous=old
    },
    has:(item:K)=>cap===Infinity||cap>0&&members.includes(item)
  }
}

export type StandInCar={model:number;pose:T.Matrix4;color:T.Color;metres:number}
// Filled by cityActors.ts each frame, drawn by movingCars.ts and crowd.ts in the
// next one. Records belong to their actors, the lists only hold them for a frame.
export const standIns={
  cars:[] as StandInCar[],buses:[] as Motorist[],walkers:[] as Person[],
  reset(){this.cars.length=this.buses.length=this.walkers.length=0}
}

// The fleet has no 965 and no Lanos. Their nearest shapes are the 968M and the Aveo.
export const fleetTwin=(model:number)=>{
  const id=playerFleet[model]
  return id===8?7:id===9?10:id
}
export function enamelOf(car:T.Object3D){
  const color=new T.Color(0xefeee9)
  car.traverse(o=>{
    if(!(o instanceof T.Mesh)||Array.isArray(o.material))return
    const m=factoryPaint(o.material as T.MeshStandardMaterial)
    if(typeof o.userData.enamel==='number')color.setHex(o.userData.enamel)
    else if(m.userData.enamel)color.fromArray(m.userData.enamel)
    else if(enamelNames.has(m.name))color.copy(m.color)
  })
  return color
}
const quarter=new T.Matrix4().makeRotationY(Math.PI/2)
export function standInCar(model:number,color:T.Color):StandInCar{
  return {model:fleetTwin(model),pose:new T.Matrix4(),color,metres:0}
}
// Fleet bodies face +X, garage bodies -Z. The list is drawn a frame later, so the
// car is placed one step ahead, over its own shadow and lamps.
export function poseCar(car:StandInCar,body:T.Object3D,dx:number,dz:number){
  const {x,y,z}=body.position
  car.pose.makeRotationFromQuaternion(body.quaternion).multiply(quarter).setPosition(x+dx,y,z+dz)
}

// Stand-ins never consult the path network.
const nowhere={} as Person['edge']
// This seed gives Sam's short dark hair and jeans, and no glasses or backpack.
// Garb and jersey dress him in a long navy top. Once the scans are in, `suit`
// picks the same person and clothes as the full body wears.
export const guestWalker=(suit?:number):Person=>({edge:nowhere,sign:1,at:0,seed:2241291,x:0,y:0,z:0,heading:0,speed:0,
  stride:strides[0],rest:0,phase:0,metres:0,pause:0,scale:1,blend:0,cruise:0,garb:0,jersey:0,suit})
// Moves a stand-in by the metres its player walked in this frame.
export function walkGuest(w:Person,body:T.Object3D,dt:number,dx:number,dz:number,seated:boolean){
  const step=Math.hypot(dx,dz),speed=seated?0:step/Math.max(dt,.001)
  w.x=body.position.x+dx;w.y=body.position.y;w.z=body.position.z+dz
  w.heading=body.rotation.y
  w.stride=strides[0]
  w.phase=(w.phase+(seated?0:step))%w.stride.length
  w.blend+=((speed>.25?1:0)-w.blend)*(1-Math.exp(-dt*8))
  w.rest=(w.rest+dt/7.8)%1
  w.seated=seated
  // More than the time to get up keeps the bench pose of crowd.ts.
  w.waiting=seated?60+(1-w.rest)*7.8:undefined
}
