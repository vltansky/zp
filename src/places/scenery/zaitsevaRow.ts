import type {Area,Building,City,Point} from '../../types.ts'

// The street front of the demolished shop row, west corner to north-east
// corner, traced on the August 2017 satellite frame. See docs/places/zaitseva-row.md.
const corner:Point=[943.4,1415.6],u=.632,v=-.775
const at=(along:number,out:number):Point=>[corner[0]+along*u-out*v,corner[1]+along*v+out*u]
const length=74.4,depth=12.6

export const row:Building={id:93_000_055_062,type:'retail',levels:1,height:3.7,roof:'flat',
  p:[at(0,0),at(length,0),at(length,-depth),at(0,-depth)]}

// Today's parking has grown over the back of the row. Its two street corners.
const front:Point[]=[[987,1346],[939,1405]]

export function withZaitsevaRow(city:City):City{
  const lot=city.areas.findIndex(a=>a.type==='parking'&&front.every(p=>a.p.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<2)))
  if(lot<0||city.buildings.some(b=>b.id===row.id))return city
  const areas=city.areas.slice(),shift=4
  areas[lot]={...areas[lot],p:areas[lot].p.map(q=>
    front.some(p=>Math.hypot(p[0]-q[0],p[1]-q[1])<2)?[q[0]+shift*v,q[1]-shift*u]:q)}
  const apron:Area={id:-row.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(0,0),at(length,0),at(length,10.4),at(0,11.4)]}
  return {...city,buildings:[...city.buildings,row],areas:[...areas,apron]}
}
