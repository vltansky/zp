import {sobornyi153Cheek,sobornyi153Entries,sobornyi153Main} from '../../quarter21.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'sobornyi153',
  toeAligned:[sobornyi153Main],
  approaches:[[sobornyi153Main,(building,push)=>{
    if(building.p.length!==8)return false
    for(const door of sobornyi153Entries)push(door.edge,{...door,cheek:sobornyi153Cheek})
    return true
  }]],
}
