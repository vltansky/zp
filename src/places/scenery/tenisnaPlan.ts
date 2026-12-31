import type {Area,City,Point} from '../../types.ts'
import {withAlmaznaMarket} from './almaznaPlan.ts'

export const palace=311086246,supermarket=311086431,arcade=311086678

export function withTenisna(city:City):City{
  city=withAlmaznaMarket(city)
  let buildings=city.buildings
  const aprons:Area[]=[]
  for(const [i,b] of city.buildings.entries()){
    if(b.id===palace&&b.p.length===12&&!b.levels){
      // Three photographed rows. Estimate the cornice from the 56.6 m frontage.
      if(buildings===city.buildings)buildings=buildings.slice()
      buildings[i]={...b,levels:3,height:b.height??13.2}
    }
    const atb=b.id===supermarket&&b.p.length===4
    if(!atb&&(b.id!==arcade||b.p.length!==6))continue
    if(atb&&b.type==='yes'){
      if(buildings===city.buildings)buildings=buildings.slice()
      buildings[i]={...b,type:'retail'}
    }
    if(city.areas.some(a=>a.id===-b.id))continue
    const [a,c]=atb?[b.p[0],b.p[3]]:[b.p[2],b.p[1]]
    const dx=c[0]-a[0],dz=c[1]-a[1],scale=5.2/Math.hypot(dx,dz)
    const out=([x,z]:Point):Point=>[x-dz*scale,z+dx*scale]
    aprons.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'paving_stones',p:[a,c,out(c),out(a)]})
  }
  if(aprons.length)return {...city,buildings,areas:[...city.areas,...aprons]}
  return buildings===city.buildings?city:{...city,buildings}
}
