import {tableAcross,tennisGround,tennisTables} from './centre/notesPlan.ts'
import type {City,Point} from './types.ts'
import type {MapDetail} from './mapDetail.ts'

// The survey keeps sports grounds as bare outlines, and the details layer
// drew only those exported with a sport. These rows add the sport OSM holds
// for the rest (ODbL, read 25 December 2026). A ground without a tag stays
// bare: docs/places/mapped-pitches.md lists them.
type Row=readonly [way:number,x:number,z:number,sport:string,surface?:string]
const rows:readonly Row[]=[
  [138219145,68.4,-87.4,'soccer'],
  [1436487881,533.5,1310.2,'soccer'],
  [469109906,881,6105,'soccer'],
  [469109641,835,6126,'basketball'],
  [628637930,2744,2359,'soccer'],
  [628637925,2815,2337,'basketball'],
  [628637928,2851,2295,'volleyball'],
  [1115078002,7397,7120,'soccer'],
  [199693667,7365,2075,'soccer'],
  [199693669,7467,2093,'soccer'],
  [1377419036,3475,-4741,'soccer'],
  [878954809,3324,-5264,'soccer','gravel'],
  [878954817,2733,-5180,'basketball','asphalt'],
  [1072390441,2067,-5175,'basketball','asphalt'],
  [387912058,-4585,-1907,'soccer'],
  [554575743,-4404,1623,'volleyball'],
  [429936390,9210.7,-413.1,'soccer;basketball','asphalt'], // Avramenka 16, #680
  [1254676015,-4484,4784,'basketball'],
]

const centre=(p:Point[]):Point=>[p.reduce((s,a)=>s+a[0],0)/p.length,p.reduce((s,a)=>s+a[1],0)/p.length]

// Yard of the sports lyceum. The satellite layer shows a dark playing
// surface inside a light border and a sand court of the same size beside it.
const lyceumField=138219145
// Height of the netting and the place of its gate are estimates.
const lyceumNet:Point[]=[[74.2,-80.6],[66.7,-71.7],[53.3,-83.2],[70.2,-103.1],[83.6,-91.6],[76.2,-82.8]]
const lyceumSand:Point[]=[[88.9,-90.9],[101.6,-80.6],[86.4,-61.5],[73.5,-71.1]]

// See src/centre/notesPlan.ts: tables instead of the mapped volleyball court.
function withTables(details:MapDetail[]):MapDetail[]{
  const [u,v]=tableAcross
  return details.flatMap(d=>d.id!==tennisGround?[d]:tennisTables.map(([x,z],i):MapDetail=>{
    const at=(a:number,b:number):Point=>[x+u*a-v*b,z+v*a+u*b]
    return {id:'myru/table'+i,kind:'pitch',sport:'table_tennis',estimated:true,p:[at(-3.2,-1.8),at(3.2,-1.8),at(3.2,1.8),at(-3.2,1.8)]}
  }))
}

export function withMappedPitches(city:City):City{
  if(city.details?.some(d=>d.id===tennisGround))city={...city,details:withTables(city.details)}
  const known=new Set(city.details?.map(d=>d.id)),extra:MapDetail[]=[]
  const grounds=city.areas.filter(a=>a.type==='pitch').map(a=>({p:a.p,c:centre(a.p)}))
  for(const [way,x,z,sport,surface] of rows){
    const id='osm/w'+way,ground=grounds.find(({c})=>Math.hypot(c[0]-x,c[1]-z)<2)
    if(!ground||known.has(id))continue
    extra.push({id,kind:'pitch',p:ground.p,sport,...surface?{surface}:{}})
    if(way===lyceumField)extra.push({id:'lyceum/sand',kind:'pitch',p:lyceumSand,surface:'sand'},
      {id:'lyceum/net',kind:'fence',fenceType:'chain_link',height:3,estimated:true,p:lyceumNet})
  }
  return extra.length?{...city,details:[...city.details??[],...extra]}:city
}
