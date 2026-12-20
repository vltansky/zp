import {primaryId,primaryStairs} from '../../edu/alefPrimaryPlan.ts'
import type {EntrancePlace} from '../place.ts'
import {tread} from '../../stairDimensions.ts'

export const place:EntrancePlace={
  name:'alef-primary',toeAligned:[primaryId],
  approaches:[[primaryId,(_,push)=>{
    for(const stairs of primaryStairs){
      const half=stairs.width/2+.13,depth=stairs.landing+stairs.count*tread
      push(stairs.edge,stairs,[[-half,depth/2,.26,depth],[half,depth/2,.26,depth]])
    }
    return true
  }]]
}
