import type {MapDetail,PlayUnit} from './mapDetail.ts'
import type {Area,City,Item,Point,Road} from './types.ts'

const frontage=60908477,innerSlab=60908565,firstWalk=-60908477
const service=new Set([114432035,114432051,304050940,515668635])
export const yard149Play='yard/sobornyi149'

export function addYard149(city:City):City{
  if(!city.buildings.some(b=>b.id===frontage)||!city.buildings.some(b=>b.id===innerSlab)
    ||city.roads.some(r=>r.id===firstWalk))return city
  const lane=city.roads.find(r=>r.id===114432035)
  if(!lane||lane.p.length<5)return city
  const a=lane.p[3],b=lane.p[4],angle=Math.atan2(b[1]-a[1],b[0]-a[0])
  const c=Math.cos(angle),s=Math.sin(angle)
  // The drive fixes the local datum. The east opening appears in both air
  // surveys; the furniture offsets are approximate and leave the lane open.
  const at=(u:number,v:number):Point=>[a[0]+(14.75+u)*c+v*s,a[1]+(14.75+u)*s-v*c]
  const band=(u0:number,u1:number,v0:number,v1:number):Point[]=>[
    at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)]
  const unit=(kind:PlayUnit['kind'],u:number,v:number,length:number,width:number):PlayUnit=>{
    const [x,z]=at(u,v)
    return {kind,x,z,angle,length,width}
  }
  const play:MapDetail={id:yard149Play,kind:'playground',p:band(-6.8,7.1,20.5,29.3),estimated:true,
    play:[unit('swing',-3.5,24.5,3.4,2),unit('tower',3.2,25.4,4.4,2.3)]}
  const walks:Road[]=[
    {id:firstWalk,type:'footway',surface:'paving_stones',w:2.3,p:[at(-11,14),at(11,14)]},
    {id:firstWalk-1,type:'footway',surface:'asphalt',w:1.8,p:[at(-11,2),at(-11,14)]},
    {id:firstWalk-2,type:'footway',surface:'asphalt',w:1.8,p:[at(11,14),at(11,2)]},
    {id:firstWalk-3,type:'footway',surface:'asphalt',w:1.8,p:[[1307.8,801.8],[1322.4,783.4],[1341,760]]},
  ]
  const rest:Area={type:'pedestrian',use:'footway',surface:'paving_stones',p:band(-7,5.5,14.95,18.15)}
  const fixtures:Item[]=[
    {type:'bench',p:at(-4.7,16.9),seat:{seats:3,backrest:false,bin:true}},
    {type:'bench',p:at(2.4,16.9),seat:{seats:3,backrest:false}},
    {type:'tree',p:at(-9,19.4)},
    {type:'tree',p:at(11.5,19.6)},
  ]
  // A future independent survey can own the opening. Use its footprint
  // instead of drawing duplicate equipment over any point in that clearing.
  const known=city.details?.some(d=>d.kind==='playground'&&d.p.some(([x,z])=>{
    const dx=x-a[0],dz=z-a[1],u=dx*c+dz*s-14.75,v=dx*s-dz*c
    return Math.abs(u)<16&&v>11&&v<36
  }))
  const roads=[...city.roads.map(r=>service.has(r.id)&&!r.surface?{...r,surface:'asphalt'}:r),...walks]
  return {...city,roads,areas:[...city.areas,rest],items:[...city.items,...fixtures],
    details:known?city.details:[...city.details??[],play]}
}
