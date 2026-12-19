import {glinkaId,glinkaRearEdge} from '../../quarter07.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'glinka',
  // The rear service door adds to the surveyed front stair.
  approaches:[[glinkaId,(_,push)=>(push(glinkaRearEdge),false)]],
}
