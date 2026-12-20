import {alefWing,alefStair,school71,stair71} from '../../edu/threeSchoolPlans.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={
  name:'schoolCourts',
  stairs:[[alefWing,alefStair],[school71,stair71]],
  toeAligned:[alefWing,school71],
  approaches:[[alefWing,(_,push)=>{
    // The canopy posts sit on the solid pink cheeks outside the flight.
    push(alefStair.edge,alefStair,[
      [-1.23,1.44,.4,2.88],[1.23,1.44,.4,2.88]
    ])
    return true
  }]]
}
