import type {Barrier} from '../../khortytsia/plan.ts'
import type {City,Point} from '../../types.ts'

// Only the 2015–16 yard scene. The old aerial shows two rows of vehicles
// on asphalt. Occupancy is illustrative, not an inventory of the depot.
export const parkBuilding=469058663
export const parked=[
  {x:713,z:-1216,yaw:-.55},
  {x:716,z:-1221,yaw:Math.PI-.55},
  {x:731,z:-1196,yaw:-1.18},
  {x:737,z:-1197,yaw:Math.PI-1.18},
]
export const axles=[-3.12,3.02]
export const vehiclePoint=({x,z,yaw}:typeof parked[number],s:number):Point=>[x+s*Math.cos(yaw),z-s*Math.sin(yaw)]
export const parkRegion={id:'trolley-park',points:parked.map(({x,z}):Point=>[x,z]),margin:8} as const

export function withTrolleyPark(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===parkBuilding)
  if(i<0||city.buildings[i].type!=='yes')return city
  // Keep the original massing. The office wing cannot have apartment balconies.
  const buildings=city.buildings.slice()
  buildings[i]={...buildings[i],type:'office'}
  return {...city,buildings}
}

export function parkBarriers(city:City,line:Barrier){
  if(!city.buildings.some(b=>b.id===parkBuilding))return
  for(const bus of parked)line(vehiclePoint(bus,-4.74),vehiclePoint(bus,4.74),1.25)
}
