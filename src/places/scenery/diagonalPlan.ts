import type {City,Point} from '../../types.ts'

export const cafe=469058655,depth=1.91,width=12.64,pier=.68,step=(width-pier)/5
export const columns=Array.from({length:6},(_,i)=>pier/2+i*step)

// The footprint on Zavodska follows the eaves. Recess only the five-bay
// shop side. The arcade pillars have separate collision in the entrance plan.
export function withDiagonalCafe(city:City):City{
  const b=city.buildings.find(b=>b.id===cafe)
  if(!b||b.p.length!==6)return city
  const [end,start,...rear]=b.p,w=Math.hypot(end[0]-start[0],end[1]-start[1])
  const u=(end[0]-start[0])/w,v=(end[1]-start[1])/w
  const at=(s:number,d:number):Point=>[start[0]+s*u-d*v,start[1]+s*v+d*u]
  const p=[end,at(width,0),at(width,-depth),at(0,-depth),...rear]
  const buildings=city.buildings.slice()
  buildings[buildings.indexOf(b)]={...b,p,type:'retail',levels:1,height:4.6,roof:'hipped',material:'render'}
  return {...city,buildings,areas:[...city.areas,{type:'pedestrian',id:-cafe,use:'forecourt',surface:'paving_stones',
    p:[at(0,-depth),at(w,-depth),at(w,1.04),at(0,1.04)]}]}
}
