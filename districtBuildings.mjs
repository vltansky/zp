import {acousticBin} from './src/districtBuildings.ts'
import {buildingStyle} from './src/buildingStyle.ts'
import {pavedFronts} from './src/storefronts.ts'
import {size} from './src/grid.ts'

function envelope({p,id,type}){
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity,area=0,cx=0,cz=0
  for(const [n,[x,z]] of p.entries()){
    l=Math.min(l,x);t=Math.min(t,z);r=Math.max(r,x);b=Math.max(b,z)
    const [u,v]=p[(n+1)%p.length]
    area+=x*v-z*u;cx+=x;cz+=z
  }
  const x=(l+r)/2,z=(t+b)/2,i=Math.floor(x/size),j=Math.floor(z/size)
  const [west,north,east,south]=[l,t,r,b].map(n=>Math.round(n*100))
  const record=[id,type,west,north,east-west,south-north,Math.round(Math.abs(area)*10000)]
  const dx=Math.floor(cx/p.length/acousticBin)-Math.floor(x/acousticBin)
  const dz=Math.floor(cz/p.length/acousticBin)-Math.floor(z/acousticBin)
  if(dx||dz)record.push(dx,dz)
  return {i,j,record,local:r-l<size&&b-t<size&&west/100===l&&north/100===t&&east/100===r&&south/100===b}
}

export function splitBuildings(city,world,add){
  const index=city.surveyIndex,geometry=index.geometry
  const fixed=new Set([...geometry.entrances,...index.hosts.map(([i])=>i),...geometry.doors.map(([i])=>i)])
  // Stop siting and tenant matching inspect neighbouring walls before
  // districts load, including buildings owned across a page boundary.
  const reserved=new Set()
  for(const cell of world.cells.values()){
    if(cell.items.some(o=>o.type==='shop'||o.type==='frontage'||o.type==='bus_stop')||cell.crossings.length){
      for(const b of cell.walls)reserved.add(b)
    }
  }
  const border=new Set(city.scenery?.outlines.map(([id])=>id))
  const order=new Map(world.city.buildings.map((b,i)=>[b.id,i]))
  // Preserve buildings involved in cross-district planning even when the
  // destination is remote. Generic rings are restored in place before use.
  for(const [n,raw] of city.buildings.entries()){
    if(Object.keys(raw).length!==3||!['yes','house','detached','shed','industrial','garage','garages'].includes(raw.type))continue
    const ordinal=order.get(raw.id)
    if(ordinal===undefined||fixed.has(ordinal)||border.has(raw.id))continue
    const b=world.city.buildings[ordinal]
    if(b.type!==raw.type||JSON.stringify(b.p)!==JSON.stringify(raw.p)||world.rooms.has(b)||pavedFronts(b)?.size)continue
    const {profile,estimated}=buildingStyle(b)
    if(profile||estimated)continue
    const {i,j,record,local}=envelope(b)
    if(!local)continue
    if(reserved.has(b))continue
    if(!add(i,j,'footprints',[[ordinal,b.id,b.p]]))continue
    city.buildings[n]=record
    geometry.corners.splice(ordinal*4,4,0,0,2,2)
  }
  if(city.scenery)city.scenery.buildings=city.scenery.buildings.filter(b=>{
    const {i,j}=envelope(b)
    return !add(i,j,'exterior',[b])
  })
}
