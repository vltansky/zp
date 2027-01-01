import {kichkasHall} from './kichkasHall.ts'
import {withKichkasCampuses} from './kichkasCampuses.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Area,City,Point} from '../../types.ts'

// Two rows of separately enclosed homes. See docs/places/lassalia.md.
const lassaliaHouses=new Set([311086489,311086634,311086462,311086515,311086260,311086449,311086531,311086330])
// The three footprints just over the 150 m² compact-house fallback.
// Among measured houses in (150,165] m², 51 of 53 have one storey.
const largerHouses=new Set([311086634,311086462,311086515])
export const corner12=82500382
export const barracks=[1451573400,1451573401,1451573402,1451573403,1451573404,1451573405]
// Istorychna 43. The construction tag suppresses this standing shell in prepare.py.
export const tower43=311086243
export const school46=311086256
// Origin at the recessed entrance on edge 11. South-east along the facade,
// then out to the footway. Fence setbacks and service opening are estimates.
export function forecourt(s:number,d:number):Point{
  return [4045.725+.362238*s+.932086*d,-4311.375+.932086*s-.362238*d]
}

export function withPavlokichkaska(city:City):City{
  city=withKichkasCampuses(city)
  let buildings=city.buildings
  let street43=false,hasTower=false
  let apron:Area|undefined
  for(const [i,b] of city.buildings.entries()){
    const hall=kichkasHall(b)
    if(hall!==b){
      if(buildings===city.buildings)buildings=buildings.slice()
      buildings[i]=hall
      continue
    }
    if(b.id===311086689)street43=true
    if(b.id===tower43)hasTower=true
    if(b.type==='yes'&&!b.shop&&!b.name&&lassaliaHouses.has(b.id)){
      if(buildings===city.buildings)buildings=buildings.slice()
      const estimate=largerHouses.has(b.id)&&b.levels==null&&b.height==null&&b.guess==null
      buildings[i]={...b,type:'house',...estimate?{guess:1}:{}}
      continue
    }
    // Symchycha 63 and 68. Both rows of windows are visible on 18 August
    // 2016. Discard only the two-metre import so a future survey can win.
    if((b.id===311086272||b.id===311086791)&&b.type==='apartments'&&b.height===2&&b.levels==null){
      if(buildings===city.buildings)buildings=buildings.slice()
      buildings[i]={...b,levels:2,height:undefined,roof:'hipped',colour:b.id===311086791?'#c2b180':'#bab3a2'}
      continue
    }
    // Nasosna 17, #789. Estimated from the neighbouring shop's shadow.
    if(b.id===311086766&&b.type==='yes'&&!b.height&&!b.levels&&!b.guess){
      if(buildings===city.buildings)buildings=buildings.slice()
      buildings[i]={...b,type:'public',levels:1,height:4.8,roof:'hipped'}
      continue
    }
    // Nasosna corner, #790. Keep the one-storey shop out of slab massing.
    if(b.id===311086789&&b.type==='yes'&&!b.height&&!b.levels){
      if(buildings===city.buildings)buildings=buildings.slice()
      buildings[i]={...b,type:'retail',levels:1,roof:'hipped'}
      continue
    }
    if(b.id===corner12&&b.p.length===6){
      // The paved stretch in the 2016 view joins sidewalk 1457718149.
      // Run a narrower strip to the doors along the western return.
      apron={id:-corner12,type:'pedestrian',surface:'paving_stones',use:'forecourt',
        p:[b.p[0],b.p[5],b.p[4],[4232.31,-4049.4],[4204.35,-4039.2],[4192.8,-4081.64]]}
    }else if(b.type!=='house'||!barracks.includes(b.id))continue
    if(b.material)continue
    if(buildings===city.buildings)buildings=buildings.slice()
    buildings[i]=b.id===corner12?{...b,material:'brick'}:{...b,material:'plaster',roof:'hipped',levels:2}
  }
  if(street43&&!hasTower)buildings=[...buildings,{
    id:tower43,number:'43',type:'construction',material:'brick',levels:16,height:48,roof:'flat',abandoned:true,
    p:[[3644.91,-4616.91],[3638.76,-4614.6],[3637.17,-4618.84],[3629.35,-4615.92],
      [3630.93,-4611.68],[3629.12,-4611],[3634.8,-4595.87],[3618.71,-4589.87],
      [3622.71,-4579.2],[3624.76,-4579.97],[3626.54,-4575.23],[3656.38,-4586.38]]
  }]
  if(buildings!==city.buildings)city={...city,buildings}
  if(apron&&!city.areas.some(a=>a.id===-corner12))city={...city,areas:[...city.areas,apron]}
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
