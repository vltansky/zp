import {carBlocked} from './parking.ts'
import {hits,type Motorist} from './traffic.ts'
import type {World} from './geography.ts'
import type {District} from './stream.ts'
import {blockAt} from './blockContact.ts'
import type {Target} from './impact.ts'

// Only query material after a blocked sweep. Ordinary driving retains
// the grid fast path, with no per-frame scan over the fleet.
export function targetAt(world:World,district:District,cars:Motorist[],x:number,z:number,r:number):Target|undefined{
  const block=blockAt(district.pages,x,z,r)
  if(block)return block[3]?{mass:block[3]}:undefined
  if(world.near(x,z).parked.some(c=>carBlocked(c,x,z,r)))return {mass:1}
  const car=cars.find(c=>hits(c,x,z,r))
  if(car)return {mass:car.service?.trolleybus?11:car.service?.coach?9:car.service?3:1,vx:car.u*car.speed,vz:car.v*car.speed}
}
