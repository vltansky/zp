import type {Staircase} from '../../entrances.ts'
import type {Building,Elevation} from '../../types.ts'
import {claim,type EntrancePlace,type Interior,type Push} from '../place.ts'
import * as index from './index.ts'
export {riser,tread} from '../../stairDimensions.ts'

type Approach=(b:Building,push:Push)=>boolean

const owners=new Map<string,string>()
export const placeStairs=new Map<number,Staircase>()
export const toeAligned=new Set<number>()
export const placeApproaches=new Map<number,Approach>()
export const interiors=new Map<number,(b:Building,height:Elevation)=>Interior|undefined>()
const places:readonly EntrancePlace[]=Object.values(index)
for(const place of places){
  for(const [id,plan] of place.interiors??[])claim(interiors,id,plan,'interior',place.name,owners)
  for(const [id,stair] of place.stairs??[])claim(placeStairs,id,stair,'stair',place.name,owners)
  for(const id of place.toeAligned??[])toeAligned.add(id)
  for(const [id,fn] of place.approaches??[])claim(placeApproaches,id,fn,'approach',place.name,owners)
}
