import type {EntrancePlace} from '../place.ts'
import {pavilions} from '../scenery/serhiienkaMarket.ts'

// Three projections on the long street wall, visible on the measured plan.
// Offset and landing dimensions are estimates. No tenant names survive.
const hall=pavilions[4].id
export const vestibules=[2,18.5,33].map(x=>({
  edge:2,center:x/35,width:3.2,landing:1.86,count:1,rise:0,flare:0
}))
export const doorDepth=1.18
export const place:EntrancePlace={name:'serhiienka-market',toeAligned:[hall],
  approaches:[[hall,(_,push)=>{
    for(const stair of vestibules)push(stair.edge,stair,[[0,doorDepth/2,stair.width,doorDepth]])
    return true
  }]]}
