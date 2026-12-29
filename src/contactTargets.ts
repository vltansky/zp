import {owners,type Prop} from './damageParts.ts'
import {panelAt} from './damagePanels.ts'
import {resistance} from './streetDamage.ts'
import {carBlocked,type ParkedCar} from './parking.ts'
import {hits,trafficHull,velocity,weight,type Motorist} from './traffic.ts'
import type {World} from './geography.ts'
import type {District} from './stream.ts'
import {blockAt} from './blockContact.ts'
import type {Contact} from './motion.ts'
import {isReleased,parkedHull,type Loose,type LooseCars} from './looseCars.ts'
import type {Parked} from './vehicle.ts'
import {tramWeight,type Trams} from './trams.ts'

// Who can be pushed. A follower in a shared city has neither: it shows the
// host's traffic, and its parked cars stay where the map puts them.
export type Movers={shove:(c:Motorist,ix:number,iz:number,px:number,pz:number)=>void;loose:LooseCars;trams?:Trams}

// Only query material after a blocked sweep. Ordinary driving retains
// the grid fast path, with no per-frame scan over the fleet.
export function targetAt(world:World,district:District,cars:Motorist[],x:number,z:number,r:number,movers?:Movers,except?:Loose):Contact|undefined{
  const free=(body:ParkedCar|Parked|Loose)=>movers&&{hull:parkedHull(body),push:(ix:number,iz:number,px:number,pz:number)=>{
    movers.loose.shove('pose' in body?body:movers.loose.release(body),ix,iz,px,pz)
  }}
  const block=blockAt(district.pages,x,z,r)
  const propTarget=(p:Prop):Contact=>({mass:resistance(p.kind),metal:p.kind!=='tree'&&p.kind!=='hedge',
    strike:(power,nx,nz)=>district.damage.strike(p,power,nx,nz)})
  const prop=block&&owners.get(block)
  if(prop)return propTarget(prop)
  if(block)return block[3]?{mass:block[3],...block[4]&&free(block[4])}:undefined
  for(const record of world.near(x,z).solids??[]){
    const panel=panelAt(record,x,z,r)
    if(panel)return propTarget(panel)
  }
  const bay=district.damage?.surfaceAt(x,z,r)
  if(bay)return propTarget(bay)
  const parked=world.near(x,z).parked.find(c=>carBlocked(c,x,z,r)&&!isReleased(c.x,c.z))
  if(parked)return {mass:1,...free(parked)}
  const car=cars.find(c=>hits(c,x,z,r))
  if(car){
    const [vx,vz]=velocity(car)
    return {mass:weight(car),vx,vz,...movers&&{hull:trafficHull(car),push:(ix:number,iz:number,px:number,pz:number)=>movers.shove(car,ix,iz,px,pz)}}
  }
  // A tram gives way only along its rails, see railMass in impact.ts.
  const tram=movers?.trams?.at(x,z,r)
  if(tram){
    const v=tram.speed+(tram.drift??0)
    return {mass:tramWeight,vx:tram.u*v,vz:tram.v*v,axis:[tram.u,tram.v],push:(ix:number,iz:number)=>movers!.trams!.shove(tram,ix,iz)}
  }
  const loose=movers?.loose.at(x,z,r)
  if(loose&&loose!==except)return {mass:1,vx:loose.vx,vz:loose.vz,...free(loose)}
}
