import {tread} from '../../stairDimensions.ts'
import type {EntrancePlace} from '../place.ts'

// Main entrance is on the tram side, not the closer service lane in the yard.
export const administration=311086724
export const stair={edge:0,center:.5,width:5.6,landing:1.55,count:6,rise:0,flare:0}
const half=stair.width/2,depth=stair.landing+stair.count*tread

export const place:EntrancePlace={name:'zavodskyi-administration',toeAligned:[administration],
  approaches:[[administration,(_,push)=>{
    push(stair.edge,stair,[[-half,depth/2,.08,depth],[half,depth/2,.08,depth]])
    return true
  }]]
}
