import {tread} from '../../stairDimensions.ts'
import {atb} from '../scenery/ladozkaAtb.ts'
import type {EntrancePlace} from '../place.ts'

// The raised staff door is beside the blue loading shutter.
export const stair={edge:2,center:.74,width:1.64,landing:1.2,count:4,rise:0,flare:0}
const run=stair.landing+(stair.count-1)*tread
export const place:EntrancePlace={name:'ladozka-atb',toeAligned:[atb],approaches:[[atb,(_,push)=>{
  push(stair.edge,stair,[[-stair.width/2,run/2,.09,run],[stair.width/2,run/2,.09,run]])
  return true
}]]}
