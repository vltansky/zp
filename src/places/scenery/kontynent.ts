import type {FuelCanopy} from '../../fuelForecourtPlan.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Area,City,Point} from '../../types.ts'

export const kontynent=434876760
// The original game footprint represents the complete roof, rather than
// the small enclosed cashier. July 2015 Street View establishes its looks.
const outline:Point[]=[[-3748.81,4394.41],[-3739.77,4384.09],[-3720.52,4400.92],[-3729.57,4411.22]]
const p=outline[2],q=outline[3]
const angle=Math.atan2(q[1]-p[1],q[0]-p[0])
export const width=Math.hypot(q[0]-p[0],q[1]-p[1]),depth=Math.hypot(outline[1][0]-p[0],outline[1][1]-p[1])
export const clearance=4.25
export const at=(u:number,v:number):Point=>[p[0]+u*Math.cos(angle)-v*Math.sin(angle),p[1]+u*Math.sin(angle)+v*Math.cos(angle)]
const rect=(a:number,b:number,c:number,d:number)=>[at(a,b),at(c,b),at(c,d),at(a,d)]
export const board=at(width*.5,-25)

export function withKontynent(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===kontynent&&b.amenity==='fuel'&&b.p.length===4&&
    outline.every(([x,z])=>b.p.some(([u,v])=>x===u&&z===v)))
  if(i<0||city.details?.some(d=>d.id==='fuel/'+kontynent))return city
  const fuel:FuelCanopy={p,angle,width,depth,clearance,integrated:true,
    fixtures:[3.15,width-3.15].flatMap(u=>[4.4,13.4].map(v=>({kind:'pump' as const,p:at(u,v),width:2.25,depth:1.16})))}
  fuel.fixtures.push({kind:'pylon',p:board,width:1.35,depth:.55})
  const detail:MapDetail={id:'fuel/'+kontynent,kind:'fuel_canopy',p:rect(0,0,width,depth),fuel}
  // Keep the new apron local; roadside grass stays visible, as in the views.
  const apron:Area={id:-kontynent,type:'pedestrian',use:'forecourt',surface:'asphalt',p:rect(-9,-7,width+9,depth+6)}
  const buildings=city.buildings.slice(),b=buildings[i]
  buildings[i]={...b,name:'Континент',p:rect(1.05,depth-7.5,width-1.05,depth-.55),type:'commercial',levels:1,height:3.05,roof:'flat',material:'render',colour:'#e0e1dc'}
  return {...city,buildings,areas:[...city.areas,apron],details:[...city.details??[],detail]}
}
