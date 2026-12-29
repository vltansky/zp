import {kintoWall,passportEntries} from '../../metalYardPassportPlan.ts'
import type {EntrancePlace,Push} from '../place.ts'
import type {Building} from '../../types.ts'

export const place:EntrancePlace={
  name:'sobornyi-passports',
  toeAligned:passportEntries.keys(),
  approaches:[...passportEntries].map(([id,doors])=>[id,({p}:Building,push:Push)=>{
    for(const door of doors)push(door.edge,door)
    if(id===49046997){
      const [a,b]=kintoWall.porch,mid=(a+b)/2-Math.hypot(p[7][0]-p[6][0],p[7][1]-p[6][1])/2
      push(6,undefined,[[mid,kintoWall.reach/2,b-a,kintoWall.reach]])
    }
    return true
  }]),
}
