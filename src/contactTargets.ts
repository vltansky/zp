import {carBlocked,type ParkedCar} from './parking.ts'
import {hits,velocity,weight,type Motorist} from './traffic.ts'
import type {World} from './geography.ts'
import type {District} from './stream.ts'
import {blockAt} from './blockContact.ts'
import type {Contact} from './motion.ts'
import {isReleased,type Loose,type LooseCars} from './looseCars.ts'
import type {Parked} from './vehicle.ts'

// Who can be pushed. A follower in a shared city has neither: it shows the
// host's traffic, and its parked cars stay where the map puts them.
export type Movers={shove:(c:Motorist,ix:number,iz:number,px:number,pz:number)=>void;loose:LooseCars}

// Only query material after a blocked sweep. Ordinary driving retains
// the grid fast path, with no per-frame scan over the fleet.
export function targetAt(world:World,district:District,cars:Motorist[],x:number,z:number,r:number,movers?:Movers,except?:Loose):Contact|undefined{
  const free=(body:ParkedCar|Parked|Loose)=>movers&&{push:(ix:number,iz:number,px:number,pz:number)=>{
    movers.loose.shove('pose' in body?body:movers.loose.release(body),ix,iz,px,pz)
  }}
  const block=blockAt(district.pages,x,z,r)
  if(block)return block[3]?{mass:block[3],...block[4]&&free(block[4])}:undefined
  const parked=world.near(x,z).parked.find(c=>carBlocked(c,x,z,r)&&!isReleased(c.x,c.z))
  if(parked)return {mass:1,...free(parked)}
  const car=cars.find(c=>hits(c,x,z,r))
  if(car){
    const [vx,vz]=velocity(car)
    return {mass:weight(car),vx,vz,...movers&&{push:(ix:number,iz:number,px:number,pz:number)=>movers.shove(car,ix,iz,px,pz)}}
  }
  const loose=movers?.loose.at(x,z,r)
  if(loose&&loose!==except)return {mass:1,vx:loose.vx,vz:loose.vz,...free(loose)}
}
