import {withDemokratychnaDepot} from './demokratychnaDepot.ts'
import type {Area,Building,City,Point} from '../../types.ts'
import type {MapDetail} from '../../mapDetail.ts'

// Small roofs missed by the industrial building survey. Local x runs
// left-to-right as seen from the tram, local z towards the viewer.
function booth(id:number,x:number,z:number,angle:number,width:number,depth:number,height:number){
  const u=Math.cos(angle),v=Math.sin(angle)
  const at=(a:number,d:number):Point=>[x+a*u-(d+depth/2)*v,z+a*v+(d+depth/2)*u]
  const r=width/2
  const building:Building={id,type:'industrial',levels:1,height,
    p:[at(r,0),at(-r,0),at(-r,-depth),at(r,-depth)]}
  return {id,building,at,r}
}

export const sheet=booth(-34147493,4475,-2662,Math.PI-.37,8.8,7,4.06)
export const martens=booth(-17471539,3725,-2502,Math.PI+.09,6,7,3.28)
export const crossing=booth(-792238497,2860,-2601,.09,4.6,3.5,2.87)
crossing.building.roof='gabled'
const quarry=booth(-753216225,3328,-2563,-.04,6.4,3.2,3.1)
export const booths=[sheet,martens,crossing,quarry]

export function withNorthernTram(city:City):City{
  city=withDemokratychnaDepot(city)
  if(!city.roads.some(r=>r.id===575643182)||city.buildings.some(b=>b.id===sheet.id))return city
  const details:MapDetail[]=[],areas:Area[]=[]
  for(const {at,r,id} of [sheet,martens]){
    const white=id===sheet.id,span=white?22:17
    for(const side of [-1,1]){
      // The right-hand bay at Martens has a recessed metal gate.
      const p:Point[]=[at(side*r,-.36)]
      if(!white&&side===1)p.push(at(r+4.5,-.36))
      p.push(at(side*span,-.36))
      details.push({kind:'fence',fenceType:'corrugated',material:'grey',estimated:true,height:white?3.55:2.72,
        id:'northern-tram/'+id+'/'+side,p})
    }
    const d=white?20:10
    areas.push({type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[at(-span,0),at(span,0),at(span,d),at(-span,d)]})
  }
  return {...city,areas:[...city.areas,...areas],details:[...city.details??[],...details],
    buildings:[...city.buildings,...booths.map(b=>b.building)]}
}
