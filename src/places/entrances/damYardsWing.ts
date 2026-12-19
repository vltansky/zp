import {damYardsEntryEdge,damYardsSideStair,damYardsStair,damYardsWing} from '../../damYardsPlan.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'dam-yards-wing',approaches:[[damYardsWing,(b,push)=>{
  const [a,b2]=b.p.slice(damYardsEntryEdge,damYardsEntryEdge+2)
  const length=Math.hypot(b2[0]-a[0],b2[1]-a[1])
  for(const door of [damYardsStair(length),damYardsSideStair(length)])push(damYardsEntryEdge,door)
  return true
}]]}
