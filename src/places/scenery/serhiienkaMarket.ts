import type {MapDetail} from '../../mapDetail.ts'
import type {Area,Building,City,Point} from '../../types.ts'

// First corner of w383624267 in August 2016. u follows the edge facing
// the parking area, v points into the yard towards the service entrance.
const c=.739567886,s=.673081973
export const at=(u:number,v:number):Point=>[-5047.5863+c*u+s*v,2551.6699+s*u-c*v]
function rectangle(l:number,r:number,a:number,b:number){
  return [at(l,a),at(l,b),at(r,b),at(r,a)]
}

// The four short roofs repeat on either side of the two crossing aisles.
// The end of the east building is also the turn off 397935099. Keep its
// last few metres clear where the outline of the overhang is uncertain.
export const pavilions:Building[]=[
  [21,45.5,24,30],[49.5,74,24,30],[21,45.5,40,46],[49.5,74,40,46],
  [82.5,96.2,1.5,36.5],[82.5,96.2,36.5,48.35]
].map(([l,r,a,b],i)=>({
  id:-3836242670-i,type:'commercial',levels:i===5?2:1,height:i===5?6.1:i===4?3.9:3.15,
  p:rectangle(l,r,a,b),roof:'gabled',material:'metal'
}))

// The west roofs are interrupted by the footpath, unlike the east hall.
// Preserve covered passage without assuming opaque stall walls.
const covers:MapDetail[]=[[1,11],[11,21],[21,31],[37,45],[45,53]].map(([a,b],i)=>({
  id:'serhiienka/roof/'+i,kind:'shelter_roof',angle:Math.atan2(-c,s),
  p:[at(4.5,(a+b)/2)],shelterRoof:{length:b-a,depth:5.3}
}))

export function withSerhiienkaMarket(city:City):City{
  // The modern map no longer classifies this polygon as a marketplace.
  if(!city.buildings.some(b=>b.id===200241923)||city.buildings.some(b=>b.id===pavilions[0].id))return city
  const yard:Area={id:-383624267,type:'pedestrian',use:'forecourt',surface:'concrete',p:rectangle(0,99.7,0,62)}
  return {...city,buildings:[...city.buildings,...pavilions],areas:[...city.areas,yard],details:[...city.details??[],...covers]}
}
