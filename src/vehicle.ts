import * as T from 'three'

// Parked cars use the traffic fleet's own models. A page hands its row to
// the traffic renderer as a marker, and the cars are drawn in the shared
// instance pools only while that marker is visible in the scene. Many pages
// therefore cost no extra draws, and parked and moving cars of one model
// share the same level of detail.
export type Parked=[x:number,y:number,z:number,yaw:number,grade:number,paint:number,roll?:number,variant?:number]

const rows:WeakRef<T.Object3D>[]=[]
export function cars(data:Parked[]){
  const marker=new T.Object3D()
  marker.name='parked-cars'
  marker.userData.parked=data
  rows.push(new WeakRef(marker))
  return marker
}

// Traffic model indices in movingCars.ts, with the share of each among parked
// cars. The Octavia is left out: its traffic snapshot carries a seated driver.
const mix:[model:number,share:number][]=[[0,.25],[1,.14],[2,.11],[3,.12],[4,.13],[5,.17],[7,.08]]
export function parkedModel([,,,,,paint,,variant]:Parked){
  let u=variant??(paint*7.13)%1
  for(const [model,share] of mix){
    if(u<share)return model
    u-=share
  }
  return mix[mix.length-1][0]
}

export function parkedPose(out:T.Matrix4,[x,y,z,yaw,grade,,roll=0]:Parked){
  return out.makeRotationFromEuler(euler.set(roll,yaw,grade,'YZX')).setPosition(x,y,z)
}
const euler=new T.Euler()

function shown(o:T.Object3D){
  for(let n:T.Object3D|null=o;n;n=n.parent){
    if(!n.visible)return false
    if((n as T.Scene).isScene)return true
  }
  return false
}

// Visit every parked car on a page that is currently in the scene. Rows of
// pages that were dropped are collected with the page itself.
export function eachParked(visit:(car:Parked)=>void){
  for(let i=rows.length-1;i>=0;i--){
    const marker=rows[i].deref()
    if(!marker){rows[i]=rows[rows.length-1];rows.pop();continue}
    if(!shown(marker))continue
    for(const car of marker.userData.parked as Parked[])visit(car)
  }
}
