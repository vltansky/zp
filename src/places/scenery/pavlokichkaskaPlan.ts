import type {MapDetail} from '../../mapDetail.ts'
import type {Area,City,Point} from '../../types.ts'

export const barracks=[1451573400,1451573401,1451573402,1451573403,1451573404,1451573405]
export const school46=311086256
// Origin at the recessed entrance on edge 11. South-east along the facade,
// then out to the footway. Fence setbacks and service opening are estimates.
export function forecourt(s:number,d:number):Point{
  return [4045.725+.362238*s+.932086*d,-4311.375+.932086*s-.362238*d]
}

export function withPavlokichkaska(city:City):City{
  let buildings=city.buildings
  for(const [i,b] of city.buildings.entries()){
    if(b.type!=='house'||b.material||!barracks.includes(b.id))continue
    if(buildings===city.buildings)buildings=buildings.slice()
    buildings[i]={...b,material:'plaster',roof:'hipped',levels:2}
  }
  if(buildings!==city.buildings)city={...city,buildings}
  if(!city.buildings.some(b=>b.id===school46)||city.areas.some(a=>a.id===-school46))return city
  const runs:Point[][]=[
    [[-2,18],[-119,17],[-119,-98],[-5,-98]],
    [[2,18],[63,19],[63,-98],[0,-98]],
  ]
  const fence:MapDetail[]=runs.map((run,i)=>({id:'campus/46/'+i,kind:'fence',estimated:true,
    height:1.55,fenceType:'chain_link',material:'green',p:run.map(p=>forecourt(...p))}))
  const walk:Area={id:-school46,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[forecourt(-2,0),forecourt(2,0),forecourt(2,23.4),forecourt(-2,23.4)]}
  return {...city,details:[...city.details??[],...fence],areas:[...city.areas,walk]}
}
