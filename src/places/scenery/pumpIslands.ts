import type {FuelCanopy} from '../../fuelForecourtPlan.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Area,Building,City,Point} from '../../types.ts'

// August 2016 outlines. Width runs along the service road, depth along
// the row of pump islands. The bay spacing is estimated from the photos
// and the drive centrelines. See docs/places/pump-islands.md.
interface Station {
  id:number
  road:number
  start:Point
  end:Point
  depth:number
  pumps:number[]
  livery:FuelCanopy['livery']
  office?:[id:number,from:number,to:number]
}
const stations:Station[]=[
  {id:354356649,road:859473694,start:[3963.06,3012.11],end:[3956.61,3004.44],
    depth:29.85,pumps:[3,8,16,21],livery:'ukrnafta',office:[354356649,23.7,29.85]},
  {id:162941909,road:763057092,start:[1280.9,1773.2],end:[1289.7,1780.8],
    depth:30.8,pumps:[2.4,10,16,22],livery:'ukrnafta',office:[-1747386750,24.4,30.8]},
  {id:224769027,road:883340119,start:[-5672.8,-3438.2],end:[-5681.2,-3443.6],
    depth:23.1,pumps:[3,7,14,20],livery:'ukrnafta',office:[224768807,23.1,29.2]},
  {id:224766771,road:760133993,start:[-5983.4,-3594.5],end:[-5977,-3590.3],
    depth:16,pumps:[3.1,12.9],livery:'amber'},
  {id:109373803,road:214194120,start:[-3916.05,3346.81],end:[-3904.18,3357.96],
    depth:21.4,pumps:[9.4,17.9],livery:'plain',office:[109373803,0,5.9]}
]

export function withPumpIslands(city:City):City{
  const roads=new Set(stations.map(s=>s.road))
  const present=new Set(city.roads.filter(r=>roads.has(r.id)).map(r=>r.id))
  const plans=stations.filter(s=>present.has(s.road)&&!city.details?.some(d=>d.id==='fuel/'+s.id))
  if(!plans.length)return city
  const details:MapDetail[]=[...city.details??[]],areas:Area[]=[...city.areas]
  // The service hut beside the first exit and the curved Термінал
  // office are separate low buildings. Neither carries the pump roof.
  const buildings=city.buildings.map((b):Building=>{
    if(b.id===354356640&&present.has(859473694))return {...b,type:'shed',levels:1,height:2.85,roof:'flat'}
    if(b.id===224766772&&present.has(760133993))return {...b,levels:1,height:3.5,roof:'flat'}
    return b
  })
  for(const {id,start,end,depth,pumps,livery,office} of plans){
    const [x,z]=start,dx=end[0]-x,dz=end[1]-z,width=Math.hypot(dx,dz),angle=Math.atan2(dz,dx)
    const at=(u:number,v:number):Point=>[x+(u*dx-v*dz)/width,z+(u*dz+v*dx)/width]
    const rect=(l:number,a:number,r:number,b:number)=>[at(l,a),at(r,a),at(r,b),at(l,b)]
    const fuel:FuelCanopy={p:start,width,depth,angle,livery,
      fixtures:pumps.map(d=>({kind:'pump',p:at(width/2,d),width:2.25,depth:1.16}))}
    details.push({id:'fuel/'+id,kind:'fuel_canopy',p:rect(0,0,width,depth),fuel})
    const margin=livery==='amber'?3:6
    areas.push({id:-id,type:'pedestrian',surface:'asphalt',use:'forecourt',
      p:rect(-margin,-3,width+margin,depth+3)})
    if(!office)continue
    const [key,a,b]=office,index=buildings.findIndex(h=>h.id===key)
    const original=buildings[index]
    const cashier:Building={...original,id:key,p:original&&key!==id?original.p:rect(0,a,width,b),
      levels:1,height:3.68,type:'commercial',roof:'flat'}
    if(original)buildings[index]=cashier
    else buildings.push(cashier)
  }
  return {...city,buildings,details,areas}
}
