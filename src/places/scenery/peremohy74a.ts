import type {FuelCanopy} from '../../fuelForecourtPlan.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Area,Building,City,Point} from '../../types.ts'

export const peremohy74a=162942168

// The 2016 I-shaped roof became a single kiosk in the detail layer.
// The survey without that layer still has the same through lane.
export function withPeremohy74a(city:City):City{
  const id=peremohy74a,details=city.details??[]
  const lane=city.roads.find(r=>r.id===763057094)
  if(lane?.p.length!==2||lane.p[0][0]!==1998.77||lane.p[1][1]!==2494.76||
    city.buildings.some(b=>b.id===id)||details.some(d=>d.id==='fuel/'+id))return city

  // Across the short eastern edge, then west along the canopy. The
  // stepped back edge is straightened by less than half a metre.
  const angle=Math.atan2(7.81,-3.1),c=Math.cos(angle),s=Math.sin(angle)
  const at=(u:number,v:number):Point=>[2002.17+c*u-s*v,2501.74+s*u+c*v]
  const p=at(-.42,0),width=8.86,depth=24.2
  const fuel:FuelCanopy={p,width,depth,angle,livery:'red',clearance:4.75,
    link:{length:10.55,start:9.19,depth:5.9},
    // Bay spacing is approximate. The mapped through lane runs at u=3.
    fixtures:[6,18].map(v=>({kind:'pump',p:at(6.35,v),width:2.25,depth:1.16}))}
  const roof:MapDetail={id:'fuel/'+id,kind:'fuel_canopy',fuel,
    p:[p,at(8.44,0),at(8.44,depth),at(-.42,depth)]}
  const office:Building={id,type:'commercial',amenity:'fuel',levels:1,height:3.1,roof:'flat',material:'cladding',
    p:[[2000.79,2489.78],[2004.13,2481.35],[1992.32,2476.68],[1989.06,2484.87]]}
  const paving:Area={id:-id,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(-18,1),at(-4,-7),at(14,-14),at(21,-13),at(21,-8),at(13,-2),
      at(12,26),at(8,39),at(4,39),at(-5,30),at(-18,24)]}
  return {...city,buildings:[...city.buildings,office],areas:[...city.areas,paving],
    details:[...details.filter(d=>d.id!=='osm/w'+id),roof]}
}
