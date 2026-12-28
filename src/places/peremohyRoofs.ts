import {hipRoof} from '../hipRoof.ts'
import {peremohyRidges} from '../peremohyRidges.ts'
import type {BuildingHooks,Place} from './place.ts'

// The archive confirms the slope breaks, not the paint or vent positions.
// Keep the stock wall, shop and entrance passes below the new eaves.
const surveyed:BuildingHooks={
  facade({building,b,ring,top,lod}){
    if(!building.roof)hipRoof(b,ring,top,building.id,0x96928b,lod,false)
    return false
  }
}

export const place:Place={
  name:'peremohy-roofs',
  buildings:[...peremohyRidges].map(id=>[id,surveyed] as const)
}
