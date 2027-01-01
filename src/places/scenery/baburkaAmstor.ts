import type {City,Point} from '../../types.ts'

export const amstor=99009369,entry=65.5

// The central paving widens to meet both parking polygons. Keep the
// planted strips between the footpath and the outer parking bays.
export function withAmstorApron(city:City):City{
  const hall=city.buildings.find(b=>b.id===amstor)
  if(hall?.p.length!==7||city.areas.some(a=>a.id===-amstor))return city
  const [x,z]=hall.p[2],[a,b]=hall.p[1],w=Math.hypot(a-x,b-z),u=(a-x)/w,v=(b-z)/w
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  const p=[at(0,0),at(w,0),at(w,18.6),at(55,16.4),at(48,9),at(22,8),at(22,3),at(0,3)]
  return {...city,areas:[...city.areas,{id:-amstor,type:'pedestrian',use:'forecourt',surface:'paving_stones',p}]}
}
