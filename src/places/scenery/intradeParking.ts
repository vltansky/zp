import type {Area,City,Point} from '../../types.ts'
import type {Lot} from '../../parking.ts'

// From Sobornyi along Persha Lyvarna, then across towards the Intrade wall.
// The 2017 and leaf-off views both show a verge except at the near end.
// See docs/places/intrade-parking.md for the estimated occupied bays.
const u=.777,v=Math.sqrt(1-u*u)
export const intradePoint=(s:number,d:number):Point=>[4798-u*s+v*d,3473.27+v*s+u*d]
const at=intradePoint
const row=(d:number,bays:number[]):Lot['cars']=>bays.map(s=>[...at(s,d),Math.atan2(-u,v)])
const lot:Area={type:'parking',p:[
  at(17,0),at(26,0),at(26,7),at(54,7),at(54,37),at(28,37),at(28,40),
  at(15,40),at(15,23),at(17,13)
],parking:{id:-1350643077,access:'yes',surface:'asphalt',cars:[
  ...row(22,[34,41,44]),...row(29,[32,38,41,47,50])
]}}

export function withIntradeParking(city:City):City{
  if(!city.roads.some(r=>r.id===36933590)||city.areas.some(a=>a.parking?.id===lot.parking!.id))return city
  return {...city,areas:[...city.areas,lot]}
}
