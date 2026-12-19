import {sobornyi153Cheek,sobornyi153Entries,sobornyi153Main} from '../../quarter21.ts'
import {sobornyi153East,sobornyi153Front,zvezdaSolids} from '../../sobornyi153Plan.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'sobornyi153',
  toeAligned:[sobornyi153Main],
  approaches:[
    [sobornyi153Main,(building,push)=>{
      if(building.p.length!==8)return false
      for(const door of sobornyi153Entries)push(door.edge,{...door,cheek:sobornyi153Cheek})
      return true
    }],
    // The Zvezda Vostoka basement stair pit on the east wing blocks the
    // pavement; the wing keeps its generic doors.
    [sobornyi153East,(b,push)=>{
      const [ax,az]=b.p[sobornyi153Front],[bx,bz]=b.p[sobornyi153Front+1]
      push(sobornyi153Front,undefined,zvezdaSolids(Math.hypot(bx-ax,bz-az)))
      return false
    }],
  ],
}
