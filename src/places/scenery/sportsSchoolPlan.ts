import type {MapDetail} from '../../mapDetail.ts'
import type {Area,Building,City,Point} from '../../types.ts'

// The sports ground at the end of Жаботинського, issue #189. Everything here is
// read from one August 2016 panorama at (35.109028; 47.852275). Bearings are
// good to about a degree, distances to about two metres.
export const schoolId=312042888,boothId=-312042889
const gate:Point=[-87.1,-264.7]
const along:Point=[.631,-.776],inward:Point=[-.776,-.631]
/** u runs along 12 Квітня towards Соборний, d into the grounds. */
export function groundsPoint(u:number,d:number):Point{
  return [gate[0]+u*along[0]+d*inward[0],gate[1]+u*along[1]+d*inward[1]]
}

export const gatePosts=[-2.9,2.9,5.3,7.1]
export const wicket:[number,number]=[2.9,5.3]
export const fenceRuns:[number,number][][]=[
  [[-60,0],[-2.9,0]],
  [[5.3,0],[7.1,0],[17.6,-3.2]],
  [[21.7,-4.8],[24,-5.35],[137,-5.35]],
  [[148,-5.35],[172,-5.35]],
]
const fenceHeight=1.9
export const boothSize={width:3.3,depth:2.7,height:3.05}
const boothAt=groundsPoint(19.6,-4.6)
export const flagpoles:Point[]=[groundsPoint(-18,10),groundsPoint(-14.5,10),groundsPoint(-11,10)]
// Low yellow and black rails guard the dry verge beside the kerb.
export const lowRails:[number,number][]=[[-26,-20],[-17,-11],[-8,-4],[8.5,13],[15,21]]
export const railDepth=-13.4

const paving=(id:number,u0:number,u1:number,d0:number,d1:number):Area=>({
  id,type:'pedestrian',use:'forecourt',surface:'paving_stones',
  p:[groundsPoint(u0,d0),groundsPoint(u1,d0),groundsPoint(u1,d1),groundsPoint(u0,d1)]})

export function withSportsSchool(city:City):City{
  if(!city.buildings.some(b=>b.id===schoolId)||city.buildings.some(b=>b.id===boothId))return city
  const {width,depth}=boothSize,[x,z]=boothAt
  const corner=(u:number,d:number):Point=>[x+u*along[0]+d*inward[0],z+u*along[1]+d*inward[1]]
  const booth:Building={id:boothId,type:'yes',levels:1,height:boothSize.height+1,
    p:[corner(-width/2,-depth/2),corner(width/2,-depth/2),corner(width/2,depth/2),corner(-width/2,depth/2)]}
  const details:MapDetail[]=[]
  for(const [i,run] of fenceRuns.entries())details.push({id:'april/grounds'+i,kind:'fence',estimated:true,
    fenceType:'metal_bars',height:fenceHeight,plinth:.32,p:run.map(p=>groundsPoint(...p))})
  // Both leaves stand open so the drive to the hall stays usable.
  for(const [i,s] of [-1,1].entries())details.push({id:'april/leaf'+i,kind:'fence',estimated:true,
    fenceType:'metal_bars',height:2,p:[groundsPoint(s*2.9,.2),groundsPoint(s*2.95,2.9)]})
  return {...city,buildings:[...city.buildings,booth],details:[...city.details??[],...details],
    areas:[...city.areas,paving(boothId,-27,-2.3,-11.6,-.4),paving(boothId-1,2.3,17.4,-11.6,-.4)]}
}
