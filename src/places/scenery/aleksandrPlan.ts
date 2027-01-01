import type {City,Point} from '../../types.ts'

export const cafe=360828828
export function withAleksandr(city:City):City{
  const b=city.buildings.find(b=>b.id===cafe)
  if(!b||b.p.length!==4||city.areas.some(a=>a.id===-cafe))return city
  const [x,z]=b.p[0],[a,c]=b.p[3],w=Math.hypot(a-x,c-z),u=(a-x)/w,v=(c-z)/w
  const at=(s:number,d:number):Point=>[x+u*s-v*d,z+v*s+u*d]
  // Only the visible strip by the glazed front. The back lot is out of view.
  return {...city,areas:[...city.areas,{id:-cafe,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(0,0),at(w,0),at(w,7),at(-3,7),at(-3,4)]}]}
}
