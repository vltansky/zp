import type {EntrancePlace} from '../place.ts'
import type {Point} from '../../types.ts'

export const krut15=312042783
// Four existing wing doors. The rise and width are estimated from local
// walk-ups, not measured. Measure the landing from each flight's own toe.
export const krut15Steps={edge:2,width:2.24,landing:1.16,count:3,rise:0,flare:0}
export const place:EntrancePlace={name:'heroiv-krut-1-5',toeAligned:[krut15],
  approaches:[[krut15,(_,push)=>{
    for(let i=0;i<4;i++)push(krut15Steps.edge,{...krut15Steps,center:(i+.5)/4})
    return true
  }]],
}

// Both hanging fixtures in #98 originate from the same end doorway.
// Match its wall point before either planner tries the opposite lawn.
export const noHangingFrames=([x,z]:Point)=>Math.hypot(x-5.95,z+310.68)<1
