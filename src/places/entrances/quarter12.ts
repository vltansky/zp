import {virnyiPlan} from '../../virnyiPlan.ts'
import {metal17a,metal17aStair,sobornyi175,sobornyi175Doors} from '../../quarter12.ts'
import type {EntrancePlace} from '../place.ts'

export const place:EntrancePlace={name:'quarter-12',
  interiors:[[metal17a,virnyiPlan]],
  stairs:[[metal17a,metal17aStair]],
  toeAligned:[metal17a,sobornyi175],
  approaches:[[sobornyi175,(_,push)=>{for(const door of sobornyi175Doors)push(door.edge,door);return false}]],
}
