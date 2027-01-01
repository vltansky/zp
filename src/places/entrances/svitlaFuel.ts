import type {EntrancePlace} from '../place.ts'
import {preobrazhenskoho} from '../scenery/forecourtOffices.ts'

export const svitlaStair={edge:3,center:.71,width:3.4,landing:1.05,count:2,rise:0,flare:0}
export const place:EntrancePlace={name:'svitla-fuel',toeAligned:[preobrazhenskoho],
  approaches:[[preobrazhenskoho,(b,push)=>{
    if(b.p.length!==7)return false
    push(svitlaStair.edge,svitlaStair)
    return true
  }]]}
