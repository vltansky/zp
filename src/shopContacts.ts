import {avenueTrees} from './avenueTrees.ts'
import {avenueLayout} from './avenueLayout.ts'
import {entranceBench,seatBlocks,seatShape} from './benchPlan.ts'
import {entranceSeats} from './entranceSeats.ts'
import {distance,key,nearest,size,type Cell,type World} from './geography.ts'
import {parkWalks} from './parkWalks.ts'
import {streetFittings} from './streetFittings.ts'
import {roadsideLights} from './tramSupports.ts'
import type {Point} from './types.ts'

type Circle=[x:number,z:number,radius:number]
const entranceLength=seatShape(entranceBench).length
const cache=new WeakMap<Cell,Circle[]>()

// The player sees these blockers only after their owner streams in.
// Reuse the furniture plans in the worker, before a path is painted.
function contacts(w:World,c:Cell){
  const hit=cache.get(c)
  if(hit)return hit
  const obstacles:Circle[]=[]
  for(const [x,z,h] of avenueTrees.get(key(c.i,c.j))??[])obstacles.push([x,z,h*.014])
  for(const seat of entranceSeats(w,c))obstacles.push(...seatBlocks(seat.p,seat.angle,entranceLength))
  for(const f of parkWalks(w,c)){
    if(f.kind==='seat')obstacles.push(...seatBlocks([f.x,f.z],f.a,1.98))
    if(f.kind==='lamp')obstacles.push([f.x,f.z,.12])
  }
  for(const f of streetFittings(w,c))if(f.kind==='seat')obstacles.push(...seatBlocks([f.x,f.z],-f.angle,2))
  for(const e of c.edges){
    // Wired streets carry trolley poles instead of roadside lamps.
    for(const span of e.wires??[])for(const p of span.poles)if(w.near(p.x,p.z)===c)obstacles.push([p.x,p.z,.13])
    if(e.wires||e.r.bridge||e.r.w<5.5)continue
    for(const light of roadsideLights(e))if(w.near(light.x,light.z)===c)obstacles.push([light.x,light.z,.13])
  }
  for(const {kind,p,angle} of avenueLayout(w).get(key(c.i,c.j))??[]){
    if(kind==='bench')obstacles.push(...seatBlocks(p,-angle,2))
    if(kind!=='table')continue
    for(const u of [-.68,0,.68])obstacles.push([p[0]+u*Math.cos(angle),p[1]+u*Math.sin(angle),u?.32:.41])
  }
  cache.set(c,obstacles)
  return obstacles
}

export function shopObstruction(w:World,a:Point,b:Point){
  const lo=(k:number)=>Math.floor((Math.min(a[k],b[k])-3.2)/size)
  const hi=(k:number)=>Math.floor((Math.max(a[k],b[k])+3.2)/size)
  for(let i=lo(0);i<=hi(0);i++)for(let j=lo(1);j<=hi(1);j++){
    const c=w.cells.get(key(i,j))
    if(!c)continue
    for(const [x,z,r] of contacts(w,c)){
      if(distance([x,z],nearest(x,z,a,b))<r+.53)return true
    }
  }
  return false
}
