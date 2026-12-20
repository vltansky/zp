import {avenueLayout} from './avenueLayout.ts'
import {dumkaVenue} from './dumkaTerraces.ts'
import type {World} from './geography.ts'
import type {Point} from './types.ts'

export type Drink='beer'|'coffee'
export type CafeSeat={
  x:number;z:number
  // Top of the cushion, absolute height.
  y:number
  // Facing the table across from the chair.
  yaw:number
  // Rest point of the player's glass on the table top.
  cup:[x:number,y:number,z:number]
  drink:Drink
  venue?:string
}

// Every terrace table in avenueLayout is drawn by avenueStreet's terrace():
// two chairs at ±0.68 m along the frontage, the cushion top at 0.495 m and
// the table top at 0.786 m above the local ground.
export const chairOffset=.68,cushion=.495,tableTop=.786
const bars=new Set(['bar','pub','biergarten'])
const seats=new WeakMap<World,CafeSeat[]>()

// Dumka served beer on its terrace. Mapped bars do too; every other
// terrace, including the unnamed cafe bays, serves coffee.
const drinks=new WeakMap<World,Map<number,Drink>>()
export function drinkFor(world:World,node?:number):Drink{
  if(node===undefined)return 'coffee'
  if(node===dumkaVenue)return 'beer'
  let known=drinks.get(world)
  if(!known)drinks.set(world,known=new Map())
  let drink=known.get(node)
  if(!drink){
    const retail=world.city.items.find(i=>i.node===node)?.retail
    drink=retail&&bars.has(retail)?'beer':'coffee'
    known.set(node,drink)
  }
  return drink
}

export function cafeSeats(world:World){
  let list=seats.get(world)
  if(list)return list
  list=[]
  for(const page of avenueLayout(world).values())for(const f of page){
    if(f.kind!=='table')continue
    const [x,z]=f.p,c=Math.cos(f.angle),s=Math.sin(f.angle)
    const drink=drinkFor(world,f.outdoor),top=world.height(x,z)+tableTop
    for(const side of [-1,1]){
      const sx=x+c*chairOffset*side,sz=z+s*chairOffset*side
      // Each chair faces the table centre. Its glass stands on the near
      // half beside the drawn cup, so the two never overlap.
      const cu=side*.18,cv=-.14*side
      list.push({x:sx,z:sz,y:world.height(sx,sz)+cushion,yaw:Math.atan2(x-sx,sz-z),
        cup:[x+c*cu-s*cv,top,z+s*cu+c*cv],drink,venue:f.venue})
    }
  }
  seats.set(world,list)
  return list
}

export function nearestSeat(world:World,p:Point,reach=1.3,taken?:(seat:CafeSeat)=>boolean){
  let best:CafeSeat|undefined,d=reach
  for(const seat of cafeSeats(world)){
    const e=Math.hypot(seat.x-p[0],seat.z-p[1])
    if(e<d&&!taken?.(seat)){best=seat;d=e}
  }
  return best
}
