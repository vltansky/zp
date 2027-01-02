import type {City} from '../../types.ts'

// Route 34 ran Zaporizhvohnetryv → Daleki dachi (city decision 373/1, 2011).
// Daleki dachi lie off the map, so it turns round at Pidporozhnianka.
// EasyWay 116512 marks the return stop. The opposite kerb is estimated.
// Seed the return stop first: both kerbs share one traffic clearance zone.
const kerbs=[[-34004,-7785],[-34001,-7796]] as const
const villageRoad=916267621

const out=[13002057695,5815873480,kerbs[1][0]]
const back=[kerbs[0][0],13153140542]
export const pidporozhniankaTrips=[out,back]
// The first way of the outbound half and the first two of the return half let
// replacement vehicles approach off camera. Passengers are not taken there.
export const pidporozhniankaBus={id:-34,ref:'34',stops:[...out,...back],ways:[
  516062860,916267629,916267612,708615938,1180942422,109099114,109099120,villageRoad,
  1531177171,194062065,villageRoad,109099120,109099114,1180942422,708615938,916267612,916267622]}

export function withPidporozhniankaStops(city:City):City{
  if(!city.roads.some(r=>r.id===villageRoad))return city
  const items=city.items.slice()
  for(const [node,z] of kerbs){
    if(!items.some(i=>i.node===node))items.push({type:'bus_stop',node,name:'Підпорожнянка',p:[2424.49,z]})
  }
  return {...city,items}
}
