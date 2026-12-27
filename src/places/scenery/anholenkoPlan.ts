import type {Building,City} from '../../types.ts'

// Соборний, 22–26 and the two shops over the Bazarna underpass (#226, #228).
// Storeys and uses are read from the August 2016 panoramas, heights are estimated.
export const towerIds=[127596043,127596057,127596084]
export const pavilionIds=[300567272,353734889]
export const favoritId=353744514,shoeShopId=353744505

const facts=new Map<number,Partial<Building>>([
  ...towerIds.map((id):[number,Partial<Building>]=>[id,{type:'apartments',levels:9,height:27.6}]),
  // OSM gives nine storeys to the glazed shop between the towers 24 and 22.
  [353734889,{type:'retail',levels:1,height:4}],
  [favoritId,{type:'retail',levels:2,height:8.6}],
  [shoeShopId,{type:'retail',levels:2,height:7.8}]
])

export function withAnholenko(city:City):City{
  if(!city.buildings.some(b=>facts.has(b.id)))return city
  return {...city,buildings:city.buildings.map(b=>{
    const fact=facts.get(b.id)
    return fact?{...b,...fact}:b
  })}
}
