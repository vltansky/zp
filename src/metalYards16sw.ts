import type {Area,City} from './types.ts'

// Hard surfaces persist on the 2013, 2017 and 2020 imagery. Fit the shaded
// edges against the footprint and the existing service line. The aprons
// belong to the ground layer, so vehicle routes and curb placement stay shared.
const aprons:(Area&{id:number})[]=[
  {id:-176074424,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[[301.62,-199.19],[337.73,-170.31],[336.1,-168.05],[332,-167.94],
      [320.5,-177.18],[308.5,-186.72],[298.5,-195.9]]},
  {id:-52501585,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[[405.3,-135.9],[416.93,-147.45],[447.05,-121.8],[445.4,-116.6],
      [421.6,-135.1],[416.3,-138.25],[412.4,-135.9],[406.3,-130.4],[402.7,-132.9]]}
]

export function addMetalYards16sw(city:City){
  const newAreas=aprons.filter(a=>
    city.buildings.some(b=>b.id===-a.id)&&!city.areas.some(existing=>existing.id===a.id))
  return newAreas.length?{...city,areas:[...city.areas,...newAreas]}:city
}
