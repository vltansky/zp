import {cafeFor} from './cafes.ts'
import {tentTables} from './places/entrances/lancelot.ts'
import {jobsTables} from './places/entrances/ukraina.ts'
import {deckTables} from './places/entrances/tribuna.ts'
import {coasterTop,pair,type TablePlan} from './cafeTable.ts'
import {avenueLayout} from './avenueLayout.ts'
import {dumkaVenue} from './dumkaTerraces.ts'
import {cityDay} from './cityDay/mode.ts'
import {cafeBench,cafes,cafeTables,fairVenue,spot,taken} from './cityDay/plan.ts'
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
  table:Point
  outward:Point
  ring:number
  drink:Drink
  venue?:string
}

const bars=new Set(['bar','pub','biergarten'])
const seats=new WeakMap<World,CafeSeat[]>()

// Dumka and Weekend served beer. Mapped bars do too; every other
// terrace, including the unnamed cafe bays, serves coffee.
const drinks=new WeakMap<World,Map<number,Drink>>()
export function drinkFor(world:World,node?:number):Drink{
  if(node===undefined)return 'coffee'
  if(node===dumkaVenue||cafeFor({node})?.id==='weekend')return 'beer'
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
  const cached=seats.get(world)
  if(cached)return cached
  const list:CafeSeat[]=[]
  function add(f:{p:Point;angle:number;plan:TablePlan;outdoor?:number;venue?:string;floor?:number}){
    const [x,z]=f.p,c=Math.cos(f.angle),s=Math.sin(f.angle)
    const drink=drinkFor(world,f.outdoor),top=(f.floor??world.height(x,z))+coasterTop
    for(const {u,v,y,yaw,cup:[cu,cv],outward:[a,b]} of f.plan.chairs){
      const sx=x+c*u-s*v,sz=z+s*u+c*v
      list.push({x:sx,z:sz,y:(f.floor??world.height(sx,sz))+y,yaw:f.angle+yaw,
        table:f.p,outward:[c*a-s*b,s*a+c*b],ring:1/Math.sin(Math.PI/f.plan.chairs.length),
        cup:[x+c*cu-s*cv,top,z+s*cu+c*cv],drink,venue:f.venue})
    }
  }
  for(const page of avenueLayout(world).values())for(const f of page)if(f.kind==='table')add(f)
  // Append raised-deck furniture after street furniture to preserve seats2 IDs.
  for(const t of deckTables(world))add({...t,plan:pair})
  for(const t of tentTables(world))add({...t,plan:pair})
  for(const t of jobsTables(world))add({...t,plan:pair})
  // Beer tents of the fair, last for the same reason.
  if(cityDay)for(const c of cafes)for(const t of cafeTables)for(const u of [-.55,.55])for(const v of [-1,1]){
    if(taken(c.s,t.x,t.z,u,v))continue
    const p=spot('river',c.s,c.out),cos=Math.cos(p.yaw),sin=Math.sin(p.yaw)
    const at=(x:number,z:number):Point=>[p.x+cos*x+sin*z,p.z-sin*x+cos*z]
    const [x,z]=at(t.x+u,t.z+v*cafeBench),table=at(t.x+u,t.z),cup=at(t.x+u-v*.16,t.z+v*.17),y=world.ground(...table)
    list.push({x,z,y:y+.475,yaw:Math.atan2(-v*sin,v*cos),cup:[cup[0],y+.767,cup[1]],table,outward:[sin*v,cos*v],ring:1,drink:'beer',venue:fairVenue})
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

// seats2 originally shipped 132 positions. Retire the old Dumka block
// (52–87), preserve the other 96 identities and append the new booths.
// Older clients ignore seats beyond their list and show a standing guest.
export function wireSeats(list:readonly CafeSeat[]){
  const result:CafeSeat[]=[]
  let other=0,booth=132,weekend=164
  const extra=164+list.filter(s=>s.venue==='Уик-энд').length
  for(const seat of list){
    // New chairs can be discovered before older tables in the same cell.
    // Append them after Dumka to keep seats2 poses stable across versions.
    if(seat.venue==='Уик-энд'){
      result[weekend++]=seat
      continue
    }
    if(other===52)other=88
    if(other===132)other=extra
    result[seat.venue==='Думка'?booth++:other++]=seat
  }
  return result
}

export function seatAtPose(list:readonly CafeSeat[],p:{seat?:number;x:number;z:number}){
  const seat=p.seat===undefined?undefined:list[p.seat]
  return seat&&Math.hypot(p.x-seat.x,p.z-seat.z)<.05?seat:undefined
}
