import type {MapDetail} from '../../mapDetail.ts'
import type {Area,City,Point} from '../../types.ts'

export const avanhard=311086456

// Along the shop front from its west corner, then towards the tram.
export function squarePoint(s:number,d:number):Point{
  return [3069.63+.93935*s-.34294*d,-4922.52-.34294*s-.93935*d]
}

export const squarePaving:Area[]=[]
function strip(l:number,r:number,start:number,end:number){
  squarePaving.push({id:-avanhard-squarePaving.length,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[squarePoint(l,start),squarePoint(r,start),squarePoint(r,end),squarePoint(l,end)]})
}
strip(-1,33,0,12)
strip(6,27,12,18)
strip(8.4,11.6,18,50)
strip(22.4,25.6,18,62.4)
strip(11.6,22.4,33,36)
strip(11.6,22.4,47,50)

const hedges:MapDetail[]=[]
for(const s of [13,21])for(const [start,end] of [[19,31.7],[37.3,45.8]]){
  hedges.push({id:'avanhard/'+s+'-'+start,kind:'fence',fenceType:'hedge',estimated:true,height:.87,
    p:[squarePoint(s,start),squarePoint(s,end)]})
}

// Sit along the outside of each walk and face the planting.
// Keep the two openings through the clipped hedge free.
function furniture(){
  const fixtures=[]
  for(const side of [-1,1]){
    const a=Math.atan2(-side*.93935,side*.34294)
    for(const d of [19.5,24.5,29.5,34.5,39.5,44.5]){
      const [x,z]=squarePoint(17+9.3*side,d)
      const kind:'seat'|'lamp'=d%10===4.5?'seat':'lamp'
      fixtures.push({x,z,a,kind,seed:551+fixtures.length,landing:kind==='seat'})
    }
  }
  return fixtures
}
export const squareFixtures=furniture()

export function withAvanhardSquare(city:City):City{
  const b=city.buildings.find(b=>b.id===avanhard)
  if(!b||b.p.length!==4||Math.hypot(b.p[0][0]-3069.63,b.p[0][1]+4922.52)>1||
    city.areas.some(a=>a.id===-avanhard))return city
  return {...city,areas:city.areas.concat(squarePaving),details:[...city.details??[],...hedges]}
}
