import type {MapDetail} from './mapDetail.ts'
import type {Area,Building,City,Point,Road} from './types.ts'

export const sobornyi155=164362728
export const lyceum79=164362734
export const lyceum79Campus='w164362735'
export const lyceum79Gate:Point=[784.17,427.155]
export const lyceum79Stair={edge:7,center:.094,width:3.28,landing:1.42,count:5,rise:0}

// Fit the photographed cars between footway 1436222645 and road
// 36933311. The mapped strip only fits a parallel row at this scale.
const bay=(along:number,out:number):Point=>[lyceum79Gate[0]+.775*along-.632*out,lyceum79Gate[1]+.632*along+.775*out]
const parkingId=-1643627351
const parking:Area={id:parkingId,type:'parking',p:[bay(4,3.65),bay(31,3.65),bay(31,7.25),bay(4,7.25)],
  parking:{id:parkingId,access:'permissive',surface:'asphalt',cars:[15,21,28].map(u=>[...bay(u,5.15),-.684])}}

// The left bay in the street photo is offset from the central gate. The
// separate courtyard route passes the northwest wing instead of the stairs.
export const lyceum79FrontWalk:Point[]=[[782.62,429.1],lyceum79Gate,[786.8,423.9],[775.7,413.7],[776.1,400]]
export const lyceum79YardWalk:Point[]=[[775.7,413.7],[768.7,399.5],[777.1,379.7],[798.2,366.4]]
export const lyceum79Court:Point[]=[
  [789.7,369],[804.6,349],[811,337.7],[826.6,331],[846.4,334.2],
  [858.4,350.4],[865.1,361.6],[842.8,384.3],[826.5,395.2],[801.5,380.4]
]
export const lyceum79RearPad:Point[]=[
  [795.5,384],[805.2,381.4],[827.8,395],[832.3,406.5],[815,411.2],[796.5,396.3]
]
export const lyceum79Spruces:[x:number,z:number,height:number,diameter:number][]=[
  [793.8,419.9,10.4,6.0],[801.3,425.7,10.8,6.2],[808.3,431.2,10.5,6.3],
  [815.4,436.8,9.5,5.9],[821.6,441.8,9.1,5.7]
]
export const lyceum79Annexes=[-1643627341,-1643627342]

// Both low roofs are visible in the 2013 aerial and from the yard in 2019.
// Their outer walls are fitted back from the visible eaves.
const annexes:Building[]=[
  {id:lyceum79Annexes[0],type:'yes',levels:1,roof:'hipped',
    p:[[787.15,379.72],[791.22,374.61],[804.42,385.14],[800.41,390.34]]},
  {id:lyceum79Annexes[1],type:'yes',levels:1,roof:'hipped',
    p:[[817.2,403.72],[821.47,398.35],[834.68,408.92],[830.4,414.3]]}
]

const firstWalk=-1643627280
const walk=(n:number,w:number,p:Point[]):Road=>({id:firstWalk-n,type:'footway',w,p,surface:'asphalt'})

// Fit the exposed courtyard-side runs to both flights. Close the small
// gaps under the canopy without extending the walks through a parcel line.
const walks=[
  walk(0,2.1,[[872.2,281],[887,262.3],[897.1,249],[916,264.3],[934,278.7]]),
  walk(1,2.35,[[934,278.7],[922.1,295],[909.3,310],[896.8,322.9],[890,326.5]]),
  walk(2,1.95,[[872.2,281],[860.5,298.8],[865.7,310]])
]
// Local axes follow the rear facade and the wing with the arch.
// The aerial resolves a row of cars and an open centre, not individual stalls.
const court=(u:number,v:number):Point=>[896.58+.78*u-.626*v,241.35+.626*u+.78*v]
const grounds:Area[]=[
  {id:-1643627291,type:'parking',p:[court(41,28),court(49,28),court(49,41),court(41,41)],
    parking:{id:-1643627291,surface:'asphalt',cars:[30,34,38.5].map(v=>[...court(44,v),-Math.atan2(.626,.78)])}},
  {id:-1643627292,type:'pedestrian',surface:'gravel',
    p:[court(19,14),court(35,12),court(38,20),court(35,39),court(22,42),court(18,32)]}
]
export const sobornyi155Crowns:[x:number,z:number,height:number,diameter:number][]=[
  [887.5,277.1,8.5,7.0],[898,266.2,9.9,7.4],[...court(38.5,29),10.2,7.6],
  [879,296.7,9.4,7.6],[872.7,310.4,9.5,7.4],[887.4,314.9,8.1,6.2],
  [860,345.6,8.7,6.7],[870.2,357.3,8.9,7.2],[876.7,367.8,9.1,7.1]
]

// The 2016 frame gives a straight drive and a low railing on its
// northeast side. Fit both to the photo axis and the perpendicular wing.
const honcharenkaDrive:Road={id:-1643627290,type:'service',yard:true,surface:'asphalt',w:3.14,
  p:[[954.76,320.83],[921.26,293.8],court(49.5,26.5),court(48.9,29),court(48.9,42)]}
const archGarden:MapDetail={id:'quarter20/sobornyi155-railing',kind:'fence',fenceType:'railing',height:.34,
  p:[[943.18,307.56],[947.73,311.23],[955.36,301.77],[950.65,297.98]]}

export function addQuarter20(city:City):City{
  const has155=city.buildings.some(b=>b.id===sobornyi155),details=city.details??[]
  const hasLyceum=city.buildings.some(b=>b.id===lyceum79)
  const additions=[...(has155?grounds:[]),...(hasLyceum?[parking]:[])].filter(g=>!city.areas.some(a=>a.id===g.id))
  return {...city,
    buildings:hasLyceum&&!city.buildings.some(b=>b.id===lyceum79Annexes[0])
      ?[...city.buildings,...annexes]:city.buildings,
    areas:additions.length?[...city.areas,...additions]:city.areas,
    roads:[...city.roads,...(has155&&!city.roads.some(r=>r.id===firstWalk)?walks:[]),
      ...(has155&&!city.roads.some(r=>r.id===honcharenkaDrive.id)?[honcharenkaDrive]:[])],
    details:has155&&!details.some(d=>d.id===archGarden.id)?[...details,archGarden]:city.details}
}


// Both 2016 street views show three-storey side wings. Join them to
// the higher avenue bar on the line between the two inner corners.
export function sobornyi155Wings({id,p,levels}:Building){
  if(id!==sobornyi155||p.length!==12||levels!==5)return
  const [west,left,right,east]=p,innerEast=p[7],innerWest=p[8]
  const seam=(a:Point,b:Point,c:Point):Point=>{
    const u=b[0]-a[0],v=b[1]-a[1],x=innerEast[0]-innerWest[0],z=innerEast[1]-innerWest[1]
    const t=((c[0]-a[0])*z-(c[1]-a[1])*x)/(u*z-v*x)
    return [a[0]+u*t,a[1]+v*t]
  }
  const l=seam(left,west,innerWest),r=seam(right,east,innerEast)
  return [
    {ring:[innerWest,innerEast,r,right,left,l],floors:5,tone:0xeadbcc,party:new Map([[innerEast,3],[l,3]])},
    {ring:[east,r,innerEast,p[6],p[5],p[4]],floors:3,tone:0xc6b398,party:new Map([[r,5]])},
    {ring:[p[11],p[10],p[9],innerWest,l,west],floors:3,tone:0xc6b398,party:new Map([[innerWest,5]])},
  ]
}
