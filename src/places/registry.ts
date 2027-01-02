import * as index from './index.ts'
import {claim,type BuildingHooks,type Place} from './place.ts'

const owners=new Map<string,string>()
export const buildingHooks=new Map<number,BuildingHooks>()
/** Also called for the landmarks of another town, which load with its map. */
export function register(places:readonly Place[]){
  for(const place of places)
    for(const [id,hooks] of place.buildings)claim(buildingHooks,id,hooks,'building',place.name,owners)
}
register(Object.values(index))
