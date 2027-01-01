import {pads} from '../scenery/mercuryMarket.ts'
import type {EntrancePlace} from '../place.ts'

export const flights=pads.map(({id,start,end,count})=>[id,{
  edge:0,center:.5,width:end-start,landing:1,count,rise:0,flare:0
}] as const)
export const place:EntrancePlace={name:'mercury-market',stairs:flights,toeAligned:pads.map(p=>p.id)}
