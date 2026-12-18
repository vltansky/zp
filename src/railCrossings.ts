import crossings from '../data/railCrossings.json' with {type:'json'}
import {nearest,type Cell} from './geography.ts'
import type {Road} from './types.ts'

const byRoad=new Map<number,typeof crossings>()
for(const crossing of crossings)for(const id of crossing.roads){
  const local=byRoad.get(id)
  if(local)local.push(crossing)
  else byRoad.set(id,[crossing])
}

export function railCrossingCut(cell:Cell,road:Road,x:number,z:number){
  if(road.bridge)return false
  // Only ways sharing a mapped crossing node can lower this carriageway's
  // kerb. Proximity alone would also catch the railway next to an overpass.
  return byRoad.get(road.id)?.some(({p,rails})=>
    Math.hypot(x-p[0],z-p[1])<Math.max(14,road.w*2)&&
    cell.edges.some(e=>{
      if(e.r.type!=='rail'||e.r.bridge||!rails.includes(e.r.id))return false
      const [u,v]=nearest(x,z,e.a,e.b)
      return Math.hypot(x-u,z-v)<2.16
    }))??false
}
