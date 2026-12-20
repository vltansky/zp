import {riser,tread} from '../../stairDimensions.ts'
import {basin,flights,rossiyaId,terrace} from '../../rossiyaPlan.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'labour-park',
  approaches:[[rossiyaId,({p},push)=>{
    const length=Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1])
    for(const stair of flights(length,tread,riser)){
      const {width,landing,count}=stair
      push(stair.edge,stair,[
        [-count*tread/2,width,2*landing+count*tread,.14],
        ...(stair.rise===terrace?[[landing,width/2,.14,width] as const]:[])
      ])
    }
    push(1,undefined,[[basin.offset,basin.out,basin.width,basin.depth]])
    return true
  }]]
}
