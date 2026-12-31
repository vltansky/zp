import {clinic} from '../scenery/vodolikarniaPlan.ts'
import type {EntrancePlace} from '../place.ts'

export const steps={edge:0,center:.5,width:2.6,landing:4.04,count:5,rise:.75,flare:0}
export const place:EntrancePlace={name:'vodolikarnia',toeAligned:[clinic],approaches:[[clinic,(_,push)=>{
  // Projecting portico and enclosed rear stairwell.
  push(0,steps,[[0,1.68,8.4,3.36]])
  push(2,undefined,[[0,.75,4.4,1.5],[2.95,.9,2.1,1.8]])
  return true
}]]}
