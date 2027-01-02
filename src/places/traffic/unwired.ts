import type {City} from '../../types.ts'

// Streets where OpenStreetMap maps a trolleybus wire today but none hung in 2015–2016.
// One line for each way: its id, then the street and the source in a comment.
export const unwired:number[]=[
]

/** The same city without the wire, its lamp poles and its trolleybus lane on these ways. */
export function withoutWires(city:City,ways=unwired):City{
  if(!ways.length)return city
  const bare=new Set(ways)
  return {...city,roads:city.roads.map(r=>bare.has(r.id)&&r.trolley?{...r,trolley:undefined}:r)}
}
