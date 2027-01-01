import {withPumpIslands} from './pumpIslands.ts'
import {withDomakha} from './domakha.ts'
import type {FuelCanopy} from '../../fuelForecourtPlan.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Area,Building,City,Point} from '../../types.ts'

// Reliefna 1-А. Both August 2016 views show one continuous lane on
// either side of the four columns. See docs/places/fuel-roofs.md.
function reliefna(station:Building){
  const [a,b]=station.p
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0])-.09,c=Math.cos(angle),s=Math.sin(angle)
  const at=(x:number,z:number):Point=>[a[0]+c*x-s*z,a[1]+s*x+c*z]
  const p=at(1,3),width=23.4,depth=7.2
  const fuel:FuelCanopy={p,angle,width,depth,livery:'zog',
    fixtures:[3.6,10.4,17.2,23.2].map(t=>({kind:'pump',p:at(t,6.6),width:2.25,depth:1.16}))}
  const detail:MapDetail={id:'fuel/'+station.id,kind:'fuel_canopy',p:[p,at(24.4,3),at(24.4,10.2),at(1,10.2)],fuel}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(-10,-5),at(26,-5),at(32,3),at(32,17),at(-5,14),at(-10,4)]}
  return {detail,paving}
}

export function withFuelRoofs(city:City):City{
  city=withPumpIslands(city)
  city=withDomakha(city)
  const station=city.buildings.find(b=>b.id===339739541)
  if(!station||station.amenity!=='fuel'||station.p.length!==4||station.p[0][0]!==-3286.09||station.p[2][1]!==-2908.66)return city
  const {detail,paving}=reliefna(station)
  return {...city,buildings:city.buildings.filter(b=>b!==station),areas:[...city.areas,paving],
    details:[...city.details??[],detail]}
}
