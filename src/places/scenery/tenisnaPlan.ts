import type {Area,City,Point} from '../../types.ts'
import {marketSite,molodizhna} from './molodizhnaMarket.ts'
import {withAlmaznaMarket} from './almaznaPlan.ts'

export const flats=[311086585,311086418]
export const palace=311086246,supermarket=311086431,arcade=311086678

// Across the opening between the supplemental shed roof and the shops.
function marketPoint(s:number,d:number):Point{
  return [2777.6+.926005*s+.377511*d,-5213.3-.377511*s+.926005*d]
}

export function withTenisna(city:City):City{
  city=withAlmaznaMarket(city)
  let buildings=city.buildings
  const aprons:Area[]=[]
  for(const [i,b] of city.buildings.entries()){
    if(marketSite(b)&&!city.areas.some(a=>a.id===-b.id))
      aprons.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',p:molodizhna.ground})
    if(b.id===palace&&b.p.length===12&&!b.levels){
      // Three photographed rows. Estimate the cornice from the 56.6 m frontage.
      if(buildings===city.buildings)buildings=buildings.slice()
      buildings[i]={...b,levels:3,height:b.height??13.2}
    }
    const atb=b.id===supermarket&&b.p.length===4
    const mixed=flats.includes(b.id)&&b.p.length===4
    // Three brick storeys facing the palace, including the shop floor.
    // The map gives 4 and 6 two storeys and leaves 10 uncounted.
    if((mixed||b.id===311086320)&&b.p.length===4&&(b.levels!==3||b.material!=='brick'||!b.roof)){
      if(buildings===city.buildings)buildings=buildings.slice()
      buildings[i]={...b,levels:3,material:'brick',roof:b.roof??'hipped'}
    }
    if(!mixed&&!atb&&(b.id!==arcade||b.p.length!==6))continue
    if(b.id===arcade&&!b.material){
      if(buildings===city.buildings)buildings=buildings.slice()
      buildings[i]={...b,material:'brick'}
    }
    if(atb&&b.type==='yes'){
      if(buildings===city.buildings)buildings=buildings.slice()
      buildings[i]={...b,type:'retail'}
    }
    if(city.areas.some(a=>a.id===-b.id))continue
    const [a,c]=atb||mixed?[b.p[0],b.p[3]]:[b.p[2],b.p[1]]
    const dx=c[0]-a[0],dz=c[1]-a[1],scale=5.2/Math.hypot(dx,dz)
    const out=([x,z]:Point):Point=>[x-dz*scale,z+dx*scale]
    aprons.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'paving_stones',p:[a,c,out(c),out(a)]})
  }
  const ground=city.campuses?.find(c=>c.id==='w697411070')
  if(ground&&!city.areas.some(a=>a.id===-697411070)){
    aprons.push({id:-697411070,type:'pedestrian',use:'forecourt',surface:'asphalt',p:ground.p},
      {id:-697411071,type:'pedestrian',use:'forecourt',surface:'paving_stones',
        p:[marketPoint(-19,-10),marketPoint(13,-10),marketPoint(13,3),marketPoint(-19,3)]})
  }
  if(aprons.length)return {...city,buildings,areas:[...city.areas,...aprons]}
  return buildings===city.buildings?city:{...city,buildings}
}
