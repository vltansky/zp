import type {Area,Building,City,Point} from '../../types.ts'

export const slab=154151739,house=-slab,tenant=1252252991

// The shop is attached to the long wall but has a separate flat roof.
// Measure from the southwest corner, towards the end with the bus stop.
export function withTradingHouse(city:City):City{
  const host=city.buildings.find(b=>b.id===slab)
  if(!host||host.p.length!==4||city.buildings.some(b=>b.id===house))return city
  const [x,z]=host.p[3],[a,c]=host.p[2],w=Math.hypot(a-x,c-z)
  if(Math.abs(w-145)>1)return city
  const u=(a-x)/w,v=(c-z)/w
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  const row:Building={id:house,type:'retail',levels:1,height:4.14,
    p:[at(54,0),at(143,0),at(143,9.4),at(54,9.4)]}
  const apron:Area={id:house,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(54,9.4),at(143,9.4),at(143,16),at(107,16),at(106,26),at(79,26),at(76,17),at(54,17)]}
  // MasterZoo and the barber are known only from much later visits.
  // The 2016 node is inside the row. Put its shop window on the front.
  const items=city.items.filter(i=>i.node!==5869034290&&i.node!==14102660403)
    .map(i=>i.node===tenant?{...i,p:at(95.46,9.35)}:i)
  return {...city,items,buildings:[...city.buildings,row],areas:[...city.areas,apron]}
}
