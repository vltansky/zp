import type {EntrancePlace} from '../place.ts'

export const college=363114078
export const stair={edge:4,center:.5,width:10.8,landing:2,count:6,rise:0}
export const place:EntrancePlace={name:'aviation-college',stairs:[[college,stair]],toeAligned:[college],
  approaches:[[college,(_,push)=>{
    push(stair.edge,stair,[[-5.32,1.895,.14,.15],[5.32,1.895,.14,.15]])
    return true
  }]]
}
