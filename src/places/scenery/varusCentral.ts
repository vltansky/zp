import type {Area,Building,City,Point} from '../../types.ts'

export const slab=117092417,annex=-slab,tenant=4045570595
export const start=28,entrance=47
const end=65.5,depth=3.8

// Distances along the tram-facing wall from the southeast corner.
// The August 2016 point was inside the flats, behind the shop window.
export function withCentralVarus(city:City):City{
  const block=city.buildings.find(b=>b.id===slab)
  if(block?.p.length!==4||city.buildings.some(b=>b.id===annex))return city
  const [x,z]=block.p[2],[a,b]=block.p[1],w=Math.hypot(a-x,b-z)
  if(Math.abs(w-69.69)>.5)return city
  const u=(a-x)/w,v=(b-z)/w,at=(t:number,d:number):Point=>[x+t*u-d*v,z+t*v+d*u]
  const front:Building={id:annex,type:'retail',levels:1,height:3.43,roof:'flat',
    p:[at(start,0),at(end,0),at(end,depth),at(start,depth)]}
  const apron:Area={id:annex,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[at(start,depth),at(end,depth),at(end,0),at(w,0),at(w,7.3),at(start,7.3)]}
  const items=city.items.map(i=>i.node===tenant?{...i,p:at(entrance,depth-.08)}:i)
  return {...city,items,buildings:[...city.buildings,front],areas:[...city.areas,apron]}
}
