export {vergeCars} from './vergeCars.ts'
import * as T from 'three'
import {WheelSupport,type Surface} from './vehiclePose.ts'
import type {Batch} from './streetBatch.ts'
import type {Cell,World} from './geography.ts'
import {isReleased} from './looseCars.ts'
export {isReleased}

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
const mix:[model:number,share:number][]=[[0,.21],[1,.15],[2,.11],[3,.24],[4,.11],[5,.12],[7,.06]]
export function parkedModel([,,,,,paint,,variant]:Parked){
  let u=variant??(paint*7.13)%1
  for(const [model,share] of mix){
    if(u<share)return model
    u-=share
  }
  return mix[mix.length-1][0]
}

// Fit once when generating the page. Unlike mapped lots, inferred rows
// have no authored slope. Sample the hubs of the actual parked model.
const parkingFit=new WheelSupport()
export function inferredCar(height:World['height'],x:number,z:number,yaw:number,paint:number):Parked{
  const car:Parked=[x,0,z,yaw,0,paint]
  parkingFit.fit(height,x,0,z,Math.cos(yaw),-Math.sin(yaw),parkedModel(car),.025)
  car[1]=parkingFit.height
  car[4]=parkingFit.pitch
  car[6]=-parkingFit.bank
  return car
}

export function parkedPose(out:T.Matrix4,[x,y,z,yaw,grade,,roll=0]:Parked){
  return out.makeRotationFromEuler(euler.set(roll,yaw,grade,'YZX')).setPosition(x,y,z)
}
const euler=new T.Euler()

// Most wheels settle almost straight. Cars left partway through the
// last parking turn keep a visible steering angle, capped at ~17 degrees.
export function parkedCurvature(seed:number){
  const turn=2*seed-1
  return .11*turn**3
}

// Cache the four road contacts per stationary car, independent of body
// squat and lean. A released car mutates its pose and must resample.
export function parkedSupport(road:Surface){
  const cache=new WeakMap<Parked,{x:number;z:number;yaw:number;support:WheelSupport}>()
  return (car:Parked,model:number,yaw:number)=>{
    const [x,y,z]=car
    let fit=cache.get(car)
    if(!fit){
      fit={x:NaN,z:NaN,yaw:NaN,support:new WheelSupport()}
      cache.set(car,fit)
    }
    if(fit.x!==x||fit.z!==z||fit.yaw!==yaw){
      fit.support.fit(road,x,y,z,Math.cos(yaw),-Math.sin(yaw),model)
      fit.x=x;fit.z=z;fit.yaw=yaw
    }
    return fit.support
  }
}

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
    for(const car of marker.userData.parked as Parked[])if(!isReleased(car[0],car[2]))visit(car)
  }
}

// Mapped parking bays on a street page: each car's pose on the terrain plus
// the page's soft contact decals. The bodies are drawn by movingCars.ts.
export function parkedRow(batch:Batch,w:World,c:Cell,near:boolean,inside:(x:number,z:number)=>boolean,parked:Parked[]){
  for(const {x,z,yaw,dx,dz,seed} of c.parked){
    if(!inside(x,z)||isReleased(x,z))continue
    const y=w.height(x,z)
    const grade=Math.atan2(w.height(x+dx*1.4,z+dz*1.4)-w.height(x-dx*1.4,z-dz*1.4),2.8)
    const roll=Math.atan2(w.height(x+dz*.85,z-dx*.85)-w.height(x-dz*.85,z+dx*.85),1.7)
    parked.push([x,y+.007,z,yaw,grade,seed,roll,(seed*7.99)%1])
    // Batch lifts decals 3.6 cm, which sliced a dark band across the tyres.
    // 1.6 cm still clears the road markings (markLift). The tyre prints
    // and sill lines are stamped by movingCars.ts while the car is drawn.
    batch.shadow(x,y-.02,z,5.92,3.23,yaw)
    if(near)for(const offset of [-1.37,1.37]){
      const u=x+dx*offset,v=z+dz*offset
      batch.shadow(u,w.height(u,v)-.02,v,2.26,2.94,yaw)
    }
  }
}
