import type {World} from './geography.ts'
import {homeDestination} from './homePosition.ts'
import type {Home} from './homeSave.ts'
import type {SpawnChoice} from './spawnChoice.ts'
import type {Point} from './types.ts'

export function pointPin([x,z]:Point):Home{
  return {p:[x,z],target:[x,z-1]}
}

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
