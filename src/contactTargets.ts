import {carBlocked} from './parking.ts'
import {hits,velocity,weight,type Motorist} from './traffic.ts'
import type {World} from './geography.ts'
import type {District} from './stream.ts'
import {blockAt} from './blockContact.ts'
import type {Contact} from './motion.ts'

// Only query material after a blocked sweep. Ordinary driving retains
// the grid fast path, with no per-frame scan over the fleet.
// With `shove`, a traffic car takes the impact and is pushed by it.
export function targetAt(world:World,district:District,cars:Motorist[],x:number,z:number,r:number,
  shove?:(c:Motorist,ix:number,iz:number,px:number,pz:number)=>void):Contact|undefined{
  const block=blockAt(district.pages,x,z,r)
  if(block)return block[3]?{mass:block[3]}:undefined
  if(world.near(x,z).parked.some(c=>carBlocked(c,x,z,r)))return {mass:1}
  const car=cars.find(c=>hits(c,x,z,r))
  if(!car)return
  const [vx,vz]=velocity(car)
  return {mass:weight(car),vx,vz,...shove&&{push:(ix:number,iz:number,px:number,pz:number)=>shove(car,ix,iz,px,pz)}}
}
