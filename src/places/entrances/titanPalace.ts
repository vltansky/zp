import type {EntrancePlace} from '../place.ts'

export const palace=167623494
// The short upper landing ends before the access lane on Peremohy.
export const stair={edge:6,center:.71,width:17.6,landing:1.15,count:4,rise:0,flare:0}
export const place:EntrancePlace={name:'titan-palace',toeAligned:[palace],approaches:[[palace,(_,push)=>{
  push(stair.edge,stair)
  return true
}]]}
