import {damYards13Stair,medvedieva7} from '../../damYards13Court.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'medvedieva-7',
  approaches:[[medvedieva7,(_,push)=>(push(damYards13Stair.edge,damYards13Stair),true)]],
}
