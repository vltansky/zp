import {clubBuildings,gameClubs} from '../../gameClubs.ts'
import type {EntrancePlace,Push} from '../place.ts'
import type {Building} from '../../types.ts'

function approaches(b:Building,push:Push){
  for(const {host,stair} of gameClubs)if(host===b.id)push(stair.edge,stair)
  return false
}

export const place:EntrancePlace={name:'game-clubs',toeAligned:clubBuildings,
  approaches:clubBuildings.map(id=>[id,approaches] as const)}
