import type {City} from './types.ts'
import type {MapDetail} from './mapDetail.ts'

// Player recollection #104. Estimated verge position across from No. 11,
// between the service lane and the crossing. Face the Heroiv Krut walk.
const kiosk:MapDetail={kind:'kiosk',id:'krut/patriotychna',p:[[-159.83,-142.94]],angle:-.917,area:5.5,estimated:true}

export function addKrutKiosk(city:City){
  if(!city.roads.some(r=>r.id===1095131656))return city
  const details=city.details??[],[x,z]=kiosk.p[0]
  if(details.some(d=>d.id===kiosk.id||d.kind==='kiosk'&&Math.hypot(d.p[0][0]-x,d.p[0][1]-z)<3))return city
  return {...city,details:[...details,kiosk]}
}
