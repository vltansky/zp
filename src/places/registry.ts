import * as index from './index.ts'
import {claim,type BuildingHooks,type Place} from './place.ts'

const owners=new Map<string,string>()
export const buildingHooks=new Map<number,BuildingHooks>()
const places:readonly Place[]=Object.values(index)
for(const place of places)
  for(const [id,hooks] of place.buildings)claim(buildingHooks,id,hooks,'building',place.name,owners)
