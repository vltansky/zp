import type {World} from './geography.ts'
import {homeDestination} from './homePosition.ts'
import {clear} from './arrivalSpot.ts'
import type {Visit} from './lastVisit.ts'
import type {Home} from './homeSave.ts'
import type {SpawnChoice} from './spawnChoice.ts'
import type {Point} from './types.ts'

export function pointPin([x,z]:Point):Home{
  return {p:[x,z],target:[x,z-1]}
}

/** The pose a player left. A car stays on its lane. Water or a wall sends it to the nearest way in. */
export function lastPlace(world:World,{p,yaw,foot}:Pick<Visit,'p'|'yaw'|'foot'>){
  const target:Point=[p[0]+Math.sin(yaw),p[1]-Math.cos(yaw)]
  if(inside(world,p)&&clear(world,...p,!foot,yaw))return {place:{id:'last-visit',name:'',current:'',note:'',p,target},drive:!foot}
  return homeDestination(world,{p,target},!foot)
}
const inside=({city:{bounds:[left,top,right,bottom]}}:World,[x,z]:Point)=>x>=left&&x<=right&&z>=top&&z<=bottom

// The default is resolved by the normal opening sequence, including relay
// assignment. Only an explicit switch back to it needs a local destination.
export function spawnDestination(world:World,choice:SpawnChoice|undefined,home?:Home){
  const places=world.city.places
  if(!choice)return home&&homeDestination(world,home,true)
  if(choice.kind==='point')return homeDestination(world,pointPin(choice.p),true)
  if(choice.kind==='random'){
    const start=Math.floor(Math.random()*places.length)
    for(let i=0;i<places.length;i++){
      const result=homeDestination(world,places[(start+i)%places.length],true)
      if(result?.drive)return result
    }
    return
  }
  const place=places.find(p=>p.id===(choice.kind==='place'?choice.id:'april'))
  return place&&homeDestination(world,place,true)
}
