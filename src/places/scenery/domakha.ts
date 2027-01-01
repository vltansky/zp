import type {FuelCanopy} from '../../fuelForecourtPlan.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Area,City,Point} from '../../types.ts'

export const domakha=1366545544
export const coveredWalk=11.2

// The mapped building is the shop alone. Register the separate roof against
// the shop's long north wall, as in the aerial view, docs/places/domakha.md.
export function withDomakha(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===domakha)
  const shop=city.buildings[i]
  if(!shop||shop.amenity!=='fuel'||shop.p.length!==4||shop.p[1][0]!==4831.68||
    city.details?.some(d=>d.id==='fuel/'+domakha))return city
  const [,a,b]=shop.p
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0])-Math.PI/2,c=Math.cos(angle),s=Math.sin(angle)
  const at=(u:number,v:number):Point=>[a[0]+c*u-s*v,a[1]+s*u+c*v]
  const width=10.4,depth=21.4,v=-2.9,end=coveredWalk+width
  const p=at(coveredWalk,v)
  const fuel:FuelCanopy={p,angle,width,depth,
    fixtures:[3.1,10.7,18.3].map(z=>({kind:'pump',p:at(coveredWalk+width/2,v+z),width:2.25,depth:1.16}))}
  // Roadside price board on the grass triangle, outside both vehicle paths.
  fuel.fixtures.push({kind:'pylon',p:[4879,4793],width:.65,depth:1.25})
  const detail:MapDetail={id:'fuel/'+domakha,kind:'fuel_canopy',fuel,
    p:[p,at(end,v),at(end,v+depth),at(coveredWalk,v+depth)]}
  const paving:Area={id:-domakha,type:'pedestrian',use:'forecourt',surface:'paving_stones',
    p:[at(-11,-3.5),at(31,-3.5),[4888.7,4778.3],[4896.53,4779.94],[4874.75,4785.18],
      [4863.32,4812.82],[4875.1,4827.28],[4872,4836],[4850,4814],[4847,4818],[4843.27,4821]]}
  const buildings=city.buildings.slice()
  buildings[i]={...shop,type:'commercial',levels:1,height:3.65,roof:'flat',material:'cladding'}
  return {...city,buildings,areas:[...city.areas,paving],details:[...city.details??[],detail]}
}
