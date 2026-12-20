import type {Area,Building,City,Elevation,Point,Road} from './types.ts'
import type {Staircase} from './entrances.ts'

export const sobornyi186=112577435
export const sobornyi186a=1383635459
// Photo 12 fixes each threshold to its wall. The low platform depths and
// bay fractions are fits to the footprint. Keep them shared with contact.
export const rear186Doors=new Map<number,Staircase>([
  [3,{edge:3,center:3.1/119.31,width:1.62,landing:.75,count:0,rise:.13,flare:0}],
  [4,{edge:4,center:.46,width:1.44,landing:.64,count:0,rise:.11,flare:0}],
  [6,{edge:6,center:.8,width:1.52,landing:.68,count:0,rise:.14,flare:0}]
])
export function rear186Floor(x:number,z:number,u:number,v:number,grade:Elevation,door:Staircase){
  return grade(x-v*door.landing,z+u*door.landing)+door.rise
}
export function rear186Edge(b:Building,a:Point,end:Point){
  if(b.id!==sobornyi186)return undefined
  const edge=b.p.indexOf(end)
  return edge>=3&&edge<=6&&a===b.p[edge+1]?edge:undefined
}

const serviceShed=-240610
const firstWalk=-240600

const along=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const walk=(n:number,w:number,p:Point[]):Road=>({id:firstWalk-n,type:'footway',w,p,surface:'asphalt'})

// Open runs read from both archival flights. The short covered portions
// are fitted between visible edges. The three vehicle portals keep their axes.
const walks=[
  walk(0,2.15,[[1461.9,594.4],[1492.5,619.4],[1514.2,637.2],[1547.1,664.1]]),
  walk(1,2.05,[[1463.7,586.1],[1480.8,565.6],[1491.6,552.1]]),
  walk(2,1.85,[[1507.7,550.5],[1526.2,564.7],[1538.5,550.1]]),
  walk(3,1.78,[[1543,531],[1537.9,537],[1532.8,543],[1527.9,550]]),
  walk(4,2.25,[[1554.7,456.9],[1565.1,450.5],[1577.7,460.5],[1573.5,471.2]]),
  walk(5,2.1,[[1575,612.8],[1587.4,622],[1608.1,595.1],[1630.7,565.8]])
]

const paving:Area[]=[
  {type:'pedestrian',use:'footway',surface:'asphalt',
    p:[[1498.6,572.8],[1513.5,582],[1543,604.7],[1536,616],[1524.4,607],[1509.3,596.7],[1494.2,584.4]]},
  {type:'pedestrian',use:'footway',surface:'asphalt',
    p:[[1521.7,539.9],[1538.2,529],[1548.2,537],[1532.7,558],[1526.1,564.4],[1509.4,551.7]]},
  {type:'pedestrian',use:'footway',surface:'asphalt',
    p:[[1555,457.6],[1563.3,446.4],[1581.5,460.2],[1573.1,471.9]]}
]

// Roof faces are visible in 2013 and 2017, with the low strip confirmed
// by the filmed 2021 flyover. A single footprint keeps seams from opening.
const shelter:Building={id:serviceShed,type:'shed',levels:1,height:2.54,roof:'flat',colour:'#9e8c77',
  p:[[1474.8,592.3],[1490.5,572.2],[1497.3,577.6],[1481.7,598.1]]}

// Leaf belts remain visible on both flights. Stem positions and heights
// are fitted within the same openings and yield to the measured canopy.
export const quarter24Crowns:[x:number,z:number,height:number,diameter:number][]=[
  [1488,547,9.4,7.2],[1495.6,554.5,9.8,8.1],[1504.4,559.9,8.6,7.4],
  [1492.7,602.4,9.4,7.8],[1503.6,611.4,10.6,8.6],[1512.1,616.7,9.8,8.3],
  [1540.3,537.8,8.7,7.6],[1549.9,550.2,9.2,8.2],[1559,563.6,8.8,7.4],
  [1542.3,481.5,9.6,7.9],[1540,492.9,10.8,8.4],[1551.1,503.2,9.2,7.4],
  [1593.1,489.4,10.4,8.2],[1611,502.4,9.7,8.5],[1609.5,528.2,9.5,7.6],
  [1592,562.1,10.1,8.1],[1581.6,575.3,9.7,8.1],[1570.5,589.8,8.9,7.0]
]

export function quarter24Rear(b:Building,a:Point,end:Point){
  return rear186Edge(b,a,end)!==undefined
    ||b.id===sobornyi186a&&a===b.p[7]&&end===b.p[6]
}

export function addQuarter24(city:City):City{
  if(!city.buildings.some(b=>b.id===sobornyi186a)||city.roads.some(r=>r.id===firstWalk))return city
  const buildings=city.buildings.map(b=>{
    // The filmed canopy belongs to the inner wing. Its bay is fitted
    // relative to the corner. Retain any explicit entrance in later map data.
    if(b.id===sobornyi186a&&b.p.length===8&&!b.entrances?.length)
      return {...b,entrances:[along(b.p[7],b.p[6],.296)]}
    return b
  })
  if(!buildings.some(b=>b.id===serviceShed))buildings.push(shelter)
  return {...city,buildings,roads:[...city.roads,...walks],areas:[...city.areas,...paving]}
}
