import {tread} from '../../stairDimensions.ts'
import type {EntrancePlace} from '../place.ts'

export const institute=392422186
export const stair={edge:3,center:.289,width:5.6,landing:1.42,count:7,rise:0,flare:0}
const half=stair.width/2,depth=stair.landing+stair.count*tread

export const place:EntrancePlace={name:'ukrndiogaz',toeAligned:[institute],
  approaches:[[institute,(_,push)=>{
    push(stair.edge,stair,[[-half,depth/2,.39,depth],[half,depth/2,.39,depth]])
    return true
  }]]
}
