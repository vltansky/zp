import type {Area,City,Point} from '../types.ts'
import type {MapDetail,PlayUnit} from '../mapDetail.ts'

export const primaryId=164367211
// Orient the courtyard from the straight 42.75 m rear wall. Positive
// depth is towards the projecting bay and the oval on the 2017 aerial.
export const primaryAngle=Math.atan2(26.81,33.3)
const c=Math.cos(primaryAngle),s=Math.sin(primaryAngle)
export function primaryPoint(u:number,d:number):Point{
  return [819.35+u*c-d*s,993.13+u*s+d*c]
}
// Canopy belts on the aerial leave the porch, the oval and the lanes
// exposed. Heights, species and individual stem locations are estimates.
export const primaryTrees=[
  [-12,4],[-9,-7],[1,-8],[10,-6],[17,-9],[39,-9],[47,4],
  [-13,18],[-13,27],[5,37],[6,49],[20,41],[24,49],[46,44],[40,47],[46,27]
].map(([u,d],i)=>[...primaryPoint(u,d),9.1+i%5,i%3,3.1+i%2])
export const primaryStairs=[
  {edge:5,center:.27,width:2.14,landing:1.52,count:4,rise:0,flare:0},
  {edge:1,center:.25,width:1.7,landing:1.16,count:3,rise:0,flare:0}
]
const p=primaryPoint
const rect=(x:number,z:number,u:number,v:number)=>[p(x,z),p(u,z),p(u,v),p(x,v)]
export const bedPoint=(t:number,r=1)=>p(13+7.8*r*Math.cos(t),30+5.2*r*Math.sin(t))
const oval=(scale:number)=>Array.from({length:40},(_,i)=>bedPoint(i*Math.PI/20,scale))
const path=(p:Point[]):Area=>({p,type:'pedestrian',use:'forecourt',surface:'asphalt'})
export const primaryShelters=[[-5,13,7,4],[30,51,6,3.6]] as const
const areas:Area[]=[
  path(rect(-43,21.9,9,24.2)),path(rect(-9,14,-1,23)),path(rect(6,13,35,23.6)),
  path(rect(29,-7,35,.2)),path(rect(30,-7.2,67,-4.8)),
  path(rect(64,-6,67,23)),path(rect(44,-6,46,23)),path(rect(30,20,45,23)),
  {...path(oval(1.41)),holes:[oval(1)]},{type:'flowerbed',p:oval(1)},
  path(rect(10,22,17,24.9)),path(rect(16,36,18,47)),
  path(rect(2,44,31,46)),path(rect(28,45,32,51)),
  ...primaryShelters.map(([x,z,w,d])=>path(rect(x-w/2,z-d/2,x+w/2,z+d/2)))
]
function unit(kind:PlayUnit['kind'],u:number,d:number,length:number,width:number,turn=0):PlayUnit{
  const [x,z]=p(u,d)
  return {kind,x,z,length,width,angle:primaryAngle+turn}
}

// Only the clearings and pavilion roofs can be traced. Keep play units
// inside these plots and the through route between them unobstructed.
const play:MapDetail[]=[
  {id:'alef-primary/games',kind:'playground',p:rect(-13,29,2,50),play:[
    unit('slide',-7.4,33,4.5,1.55),unit('swing',-7,39,3.65,1.86),
    unit('tyres',-1.5,46,4.2,.42),unit('sandpit',-2,39,3,2.8),
    unit('seesaw',-7.8,46,3.6,.65),unit('bench',-11.8,39,2.4,.55,Math.PI/2)
  ]},
  // The former kindergarten shares the clearing between the two gates.
  // Keep the training strip outside both touchlines and the pavilion path.
  {id:'alef-primary/football',kind:'pitch',sport:'soccer',surface:'grass',
    p:rect(31.5,24,44.5,46),court:{point:p(38,35),angle:primaryAngle+Math.PI/2,length:20,width:11}},
  {id:'alef-primary/training',kind:'playground',surface:'asphalt',p:rect(25.5,25,31.5,44),play:[
    unit('ladder',26.6,35,2,.35,Math.PI/2),unit('monkey',26.6,40,3,1.1,Math.PI/2),
    unit('horizontal',26.6,27,2.5,.35,Math.PI/2),unit('bar',26.6,31,2.1,.35,Math.PI/2)
  ]}
]
export const primaryGates=[[-16,23,1.85],[50,-6,1.14]] as const
const fence:MapDetail[]=[
  ...primaryGates.flatMap(([x,z,half])=>[-1,1].map(side=>({
    id:'alef-primary/leaf'+x+'/'+side,kind:'fence',fenceType:'metal_bars',height:1.65,
    p:[p(x,z+side*half),p(x+(x<0?1:-1)*half,z+side*half)]
  }))),
  // Both breaks are physical openings. The mesh along the leafy side
  // gives way to bars at the entrance from Stalevariv.
  {id:'alef-primary/rail',kind:'fence',fenceType:'metal_bars',height:1.63,
    p:[p(-16,21.15),p(-16,-12),p(50,-12),p(50,-7.14)]},
  {id:'alef-primary/mesh',kind:'fence',fenceType:'wire_mesh',material:'green',height:1.68,
    p:[p(50,-4.86),p(50,46),p(38,56),p(7,56),p(-16,52),p(-16,24.85)]}
]
for(const [u,d,w,h] of primaryShelters){
  // The back and two returns support the roof. Their indexed lines stay
  // solid on both sides of a streaming seam, independent of roof ownership.
  const back=d+(d<20?-1:1)*h/2
  fence.push({id:'alef-primary/shade'+u,kind:'fence',fenceType:'wire_mesh',material:'green',height:2.12,
    p:[p(u-w/2,2*d-back),p(u-w/2,back),p(u+w/2,back),p(u+w/2,2*d-back)]})
}

export function addAlefPrimary(city:City):City{
  if(!city.buildings.some(b=>b.id===primaryId)||city.details?.some(d=>d.id===play[0].id))return city
  return {...city,areas:[...city.areas,...areas],details:[...city.details??[],...play,...fence]}
}
