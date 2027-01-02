import {buildLandmarkObstacles} from './landmark-collision.ts'
import {boulevardLights} from './boulevard.ts'
import type {World} from './geography.ts'
import type {Road} from './types.ts'
import {busRoads} from './busNetwork.ts'

// A 7 m one-way primary already carries two 3.5 m lanes. The kerb row
// would occupy both through lanes even without a scheduled bus route.
// This applies only to inferred rows, never separately mapped parking.
export function allowsKerbParking(r:Road){
  return r.w>=6.9&&r.type!=='primary'&&r.type!=='secondary'&&r.type!=='tertiary'&&!busRoads.has(r.id)
}

export interface Lot {
  id:number
  relation?:boolean
  space?:boolean
  access?:string
  surface?:string
  orientation?:string
  capacity?:number
  cars:[x:number,z:number,yaw:number][]
  // Circles worn by sliding cars. They run from `from` for `sweep` radians.
  circles?:{x:number;z:number;r:number;from:number;sweep:number}[]
}
export interface ParkedCar {
  x:number;z:number;yaw:number;dx:number;dz:number;seed:number
}

export function carBlocked(c:ParkedCar,x:number,z:number,radius:number){
  const u=x-c.x,v=z-c.z
  if(Math.abs(u)>2.55+radius||Math.abs(v)>2.55+radius)return false
  const a=Math.max(0,Math.abs(u*c.dx+v*c.dz)-2.24)
  const b=Math.max(0,Math.abs(v*c.dx-u*c.dz)-.93)
  return a*a+b*b<radius*radius
}

export function* pavedParking(w:World){
  for(const area of w.city.areas){
    const lot=area.parking
    if(!lot||lot.space||lot.access!=='yes'&&lot.access!=='permissive')continue
    if(lot.surface!=='asphalt'&&lot.surface!=='paving_stones')continue
    // A track or a bridge above the lot does not provide a surface approach.
    if(area.p.some((a,i)=>w.crossesRoad(a,area.p[(i+1)%area.p.length],true)))yield area
  }
}

export function* parkingCandidates(w:World):Generator<ParkedCar>{
  if(!w.city.areas.some(a=>a.parking))return
  const blocked=buildLandmarkObstacles(w.city)
  const clock=w.city.items.find(o=>o.type==='clock')
  const lamps=clock?boulevardLights(clock.p):[]
  for(const area of w.city.areas){
    if(!area.parking)continue
    for(const [x,z,yaw] of area.parking.cars){
      const dx=Math.cos(yaw),dz=-Math.sin(yaw)
      // Offline polygons already avoid roads and doors. The runtime scene adds
      // authored landmarks, relocated shelters and terrain not present in OSM.
      const cell=w.near(x,z)
      if(cell.covers.some(d=>Math.hypot(x-d.p[0][0],z-d.p[0][1])<(d.kind==='bus_stop'?6:3.2)))continue
      if(lamps.some(([u,v])=>Math.hypot(u-x,v-z)<3))continue
      if([-1.46,0,1.46].some(k=>{
        const u=x+k*dx,v=z+k*dz
        return blocked(u,v,1.2)||w.wall(u,v,1.2)
      }))continue
      if(Math.abs(w.height(x+dx*2,z+dz*2)-w.height(x-dx*2,z-dz*2))>.58)continue
      const key=Math.round(x*100)*101+Math.round(z*100)*13+area.parking.id
      const seed=(Math.imul(key^(key>>>16),0x9e3779b1)>>>0)/4294967296
      yield {x,z,yaw,dx,dz,seed}
    }
  }
}
