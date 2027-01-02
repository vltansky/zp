import type {Point} from '../types.ts'

// What there is to do near the player, one line of each sort. It is read when
// the page opens and never points anyone anywhere by itself.
export type Sort='task'|'game'|'place'|'player'|'craft'
export interface Thing<T=unknown>{sort:Sort;p:Point;what:T}
const order:readonly Sort[]=['task','game','place','player','craft']
// Metres. A boat across the city is not nearby; a place or a person may be worth the trip.
export const far:Readonly<Record<Sort,number>>={task:4000,game:4000,place:6000,player:Infinity,craft:1500}

export function around<T>(things:readonly Thing<T>[],[x,z]:Point){
  const best=new Map<Sort,Thing<T>&{d:number}>()
  for(const t of things){
    const d=Math.hypot(t.p[0]-x,t.p[1]-z),held=best.get(t.sort)
    if(d<=far[t.sort]&&(!held||d<held.d))best.set(t.sort,{...t,d})
  }
  return order.flatMap(s=>best.get(s)??[])
}
