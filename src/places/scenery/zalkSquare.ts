import type {Area,City,Point} from '../../types.ts'
import {edge,zalk} from '../entrances/zalk.ts'

// The slabs cross the forecourt all the way to the empty plinth, not
// just the strip by the doors. Stop before the avenue's parking lane.
export function withZalkSquare(city:City):City{
  const hall=city.buildings.find(b=>b.id===zalk)
  if(!hall||city.areas.some(a=>a.id===-zalk))return city
  const [x,z]=hall.p[edge+1],[a,c]=hall.p[edge],w=Math.hypot(a-x,c-z)
  const u=(a-x)/w,v=(c-z)/w
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  const square:Area={id:-zalk,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[at(-8.4,-4.4),at(w+8.4,-4.4),at(w+8.4,10),at(w+2,32),at(-2,32),at(-8.4,10)]}
  return {...city,areas:[...city.areas,square]}
}
