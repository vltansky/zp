import type {Area,Building,City,Point} from '../../types.ts'

export const hall=99145185,bookshop=1146762924

// The bookshop pin is inside the strip, closest to its back wall. The
// August panorama puts the blue letters at the left end facing the school.
export function withLakhtynskaBooks(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===hall)
  if(i<0)return city
  const b=city.buildings[i]
  if(b.p.length!==4||b.height!=null||b.levels!=null)return city
  const [x,z]=b.p[0],[x1,z1]=b.p[3],w=Math.hypot(x1-x,z1-z)
  if(Math.abs(w-36.2)>.3)return city
  const u=(x1-x)/w,v=(z1-z)/w
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  const buildings:Building[]=city.buildings.slice()
  buildings[i]={...b,type:'retail',levels:1,height:3.65,roof:'flat'}
  const items=city.items.map(it=>it.node===bookshop?{...it,p:at(9.9,-.1)}:it)
  const forecourt:Area={id:-hall,type:'pedestrian',surface:'asphalt',use:'forecourt',
    p:[at(-1,0),at(w+1,0),at(w+1,9),at(34,9),at(34,29),at(30,29),at(30,9),at(-1,9)]}
  return {...city,buildings,items,areas:[...city.areas,forecourt]}
}
