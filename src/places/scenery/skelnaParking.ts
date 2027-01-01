import type {Area,City,Point} from '../../types.ts'
import type {Lot} from '../../parking.ts'
import type {MapDetail} from '../../mapDetail.ts'

// #738, docs/places/skelna-parking.md. Metres from the north end towards
// the south-east, then across the aisle towards the existing service road.
const id=702722007
const u=.5,v=Math.sqrt(.75)
export const skelnaPoint=(s:number,d:number):Point=>[-1398+u*s+v*d,-967+v*s-u*d]
const at=skelnaPoint
const bays:Lot['cars']=[]
for(const side of [-1,1]){
  for(const s of side<0?[17,24,30,54]:[21,28,38,41,50,54])
    bays.push([...at(s,side*5.45),Math.atan2(-side*u,-side*v)])
}
const lot:Area={type:'parking',p:[at(0,-8.6),at(0,8.6),at(5,8.6),at(5,15),at(14,16),at(14,8.6),at(58,8.6),at(58,-8.6)],
  parking:{id,access:'yes',surface:'asphalt',cars:bays}}
// Only the street-facing fence is visible in the player's photo. Leave a
// clear gap at the access apron, before the first row of parked cars.
const rails:MapDetail[]=[[0,5],[14,58]].map(([a,b])=>({id:'skelna/fence'+a,
  kind:'fence',fenceType:'chain_link',height:1.5,estimated:true,p:[at(a,8.6),at(b,8.6)]}))

export function withSkelnaParking(city:City):City{
  if(!city.roads.some(r=>r.id===56233718)||city.areas.some(a=>a.parking?.id===id))return city
  return {...city,areas:[...city.areas,lot],details:[...city.details??[],...rails]}
}
