import type {EntrancePlace,Solid} from '../place.ts'

export const college=119039159
export const stair={edge:16,center:.5,width:23.4,landing:3.2,count:9,rise:0,flare:.14}
export const shafts=[-10.75,-6.45,-2.15,2.15,6.45,10.75]
export const setback=2.25
export const place:EntrancePlace={name:'hydro-college',toeAligned:[college],
  approaches:[[college,(_,push)=>{
    push(stair.edge,stair,shafts.map((x):Solid=>[x,setback,1.17,1.17]))
    return true
  }]]
}
