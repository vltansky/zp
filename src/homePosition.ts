import {arrivalSpot,clear,facing,leads} from './arrivalSpot.ts'
import {mapApproach} from './districtTravel.ts'
import type {World} from './geography.ts'
import type {Home} from './homeSave.ts'
import {tr} from './i18n.ts'
import type {Place} from './types.ts'

type Free=(x:number,z:number,drive:boolean,yaw:number)=>boolean

// Keep the private pin intact. Each arrival resolves it against the current
// city, optionally including obstacles in the newly loaded district.
export function homePlace(world:World,home:Home,driving:boolean,live?:Free):Place|undefined{
  const [left,top,right,bottom]=world.city.bounds
  const inside=(x:number,z:number)=>x>=left&&x<=right&&z>=top&&z<=bottom
  const [px,pz]=home.p
  if(!inside(px,pz)||!home.target.every(Number.isFinite)||world.wet(px,pz))return
  const free:Free=(x,z,d,yaw)=>{
    if(!inside(x,z)||Math.hypot(x-px,z-pz)>mapApproach)return false
    if(!d){
      const {edge,d:distance}=world.street(x,z,false,true)
      if(edge&&distance<edge.r.w/2)return false
    }
    return clear(world,x,z,d,yaw)&&(!live||live(x,z,d,yaw))
  }
  const place=(x:number,z:number,yaw:number):Place=>({
    id:'private-home',name:tr('Дім'),current:tr('Дім'),note:'',
    p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)],
  })
  const yaw=facing(home.p,home.target)
  const walk=(x:number,z:number)=>free(x,z,false,yaw)
  if(!driving&&walk(px,pz)&&leads(walk,px,pz))return place(px,pz,yaw)
  const spot=arrivalSpot(world,home.p,driving,free)
  // The generic spiral also accepts open parkland. A car needs a real
  // lane, and a walker needs room to leave the spawn point.
  if(!spot||(driving?!spot.edge:!leads(walk,spot.x,spot.z)))return
  return place(spot.x,spot.z,spot.yaw)
}

// A car needs a usable lane. A remote yard can still be a home on foot.
export function homeDestination(world:World,pin:Home,drive:boolean){
  const lane=drive&&homePlace(world,pin,true)
  const place=lane||homePlace(world,pin,false)
  if(place)return {place,drive:!!lane}
}
