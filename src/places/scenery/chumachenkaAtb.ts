import type {Area,Building,City,Point} from '../../types.ts'

export const block=1116646805,wing=-block,tenant=3048642021
export const start=5,end=60,entry=32,disc=15.7

// Facing Chumachenka. The next green fascia starts beyond the eastern
// end of this continuous white canopy. See docs/places/summer-retail.md.
export function withChumachenkaAtb(city:City):City{
  const home=city.buildings.find(b=>b.id===block)
  if(home?.p.length!==4||city.buildings.some(b=>b.id===wing))return city
  const [x,z]=home.p[0],[a,b]=home.p[3],w=Math.hypot(a-x,b-z)
  if(Math.abs(w-234.4)>1)return city
  const u=(a-x)/w,v=(b-z)/w,at=(t:number,d:number):Point=>[x+t*u-d*v,z+t*v+d*u]
  const front:Building={id:wing,type:'retail',levels:1,height:3.65,roof:'flat',
    p:[at(start,0),at(end,0),at(end,1.26),at(start,1.26)]}
  const apron:Area={id:wing,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(0,0),at(76,0),at(76,14.2),at(0,14.2)]}
  const items=city.items.map(i=>i.node===tenant?{...i,p:at(entry,1.18)}:i)
  return {...city,items,buildings:[...city.buildings,front],areas:[...city.areas,apron]}
}
