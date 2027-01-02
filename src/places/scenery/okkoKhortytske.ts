import type {FuelCanopy} from '../../fuelForecourtPlan.ts'
import type {City,Point} from '../../types.ts'

// July 2015 Street View: the composite outline includes the cashier,
// the open metal link and the detached white-green pump roof.
export const okkoId=1366551504
const origin:Point=[-6683,2780.67],end:Point=[-6666.35,2762.75]
export const okkoWidth=Math.hypot(end[0]-origin[0],end[1]-origin[1])
const okkoAngle=Math.atan2(end[1]-origin[1],end[0]-origin[0])
const c=Math.cos(okkoAngle),s=Math.sin(okkoAngle)
export const okkoAt=(u:number,v:number):Point=>[origin[0]+c*u-s*v,origin[1]+s*u+c*v]
export const okkoDepth=11.45,okkoClearance=4.4
const rect=(u:number,v:number,r:number,t:number):Point[]=>[okkoAt(u,v),okkoAt(r,v),okkoAt(r,t),okkoAt(u,t)]

export function withOkkoKhortytske(city:City):City{
  const station=city.buildings.find(b=>b.id===okkoId&&b.amenity==='fuel'&&b.p.length===10&&b.p[0][0]===origin[0])
  if(!station||city.details?.some(d=>d.id==='fuel/'+okkoId))return city
  const fuel:FuelCanopy={p:origin,angle:okkoAngle,width:okkoWidth,depth:okkoDepth,clearance:okkoClearance,
    fixtures:[4.5,12.2,20].map(u=>({kind:'pump',p:okkoAt(u,okkoDepth/2),width:2.25,depth:1.16}))}
  // Clear the original solid canopy and connecting arch from collision geometry.
  return {...city,buildings:city.buildings.map(b=>b===station?{...b,p:rect(5.08,22.93,19.5,31.7),
    type:'commercial',height:3.65,levels:1,roof:'flat',material:'render'}:b),
    details:[...city.details??[],{id:'fuel/'+okkoId,kind:'fuel_canopy',p:rect(0,0,okkoWidth,okkoDepth),fuel}],
    areas:[...city.areas,{id:-okkoId,type:'pedestrian',surface:'asphalt',use:'forecourt',
      p:rect(-4,-4,28,34)}]}
}
