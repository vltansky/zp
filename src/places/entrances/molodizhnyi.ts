import {palace} from '../scenery/tenisnaPlan.ts'
import type {EntrancePlace,Solid} from '../place.ts'

export const stair={edge:8,center:.5,width:33.4,landing:3.9,count:3,rise:0,flare:0}
export const piers:Solid[]=[-10.8,-3.6,3.6,10.8].map(s=>[s,3.18,1.12,1.12])
export const cheeks:Solid[]=[-16.1,16.1].map(s=>[s,1.87,1.2,3.74])

export const place:EntrancePlace={name:'molodizhnyi',toeAligned:[palace],
  approaches:[[palace,(_,push)=>{
    push(stair.edge,stair,[...piers,...cheeks])
    return true
  }]]
}
