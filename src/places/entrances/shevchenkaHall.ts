import type {EntrancePlace} from '../place.ts'

export const hall=355061475
export const stair={edge:13,center:.5,width:8,landing:1.4,count:3,rise:0,flare:0}
export const place:EntrancePlace={name:'shevchenka-hall',toeAligned:[hall],
  approaches:[[hall,(_,push)=>{
    push(stair.edge,stair,[[-3.1,.66,1.27,1.32],[3.1,.66,1.27,1.32]])
    return true
  }]]
}
