import {withForecourtOffices} from './forecourtOffices.ts'
import {withPeremohy74a} from './peremohy74a.ts'
import {withPumpIslands} from './pumpIslands.ts'
import {withDomakha} from './domakha.ts'
import {withKontynent} from './kontynent.ts'
import {withOkkoKhortytske} from './okkoKhortytske.ts'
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

// Peremohy 90. Two separate 2015 rings. The north one is the cashier.
// Service 1366610436 runs between the western and middle islands.
function peremohy(roof:Building){
  const [,a,p,q]=roof.p
  const angle=Math.atan2(q[1]-p[1],q[0]-p[0]),c=Math.cos(angle),s=Math.sin(angle)
  const width=Math.hypot(q[0]-p[0],q[1]-p[1]),depth=Math.hypot(p[0]-a[0],p[1]-a[1])
  const at=(x:number,z:number):Point=>[p[0]+c*x-s*z,p[1]+s*x+c*z]
  const fuel:FuelCanopy={p,angle,width,depth,livery:'wog',
    fixtures:[4.2,13.8,23.4].flatMap(d=>[3.2,7.8].map(t=>({kind:'pump' as const,p:at(t,d),width:2.25,depth:1.16})))}
  const detail:MapDetail={id:'fuel/'+roof.id,kind:'fuel_canopy',p:roof.p,fuel}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[[3028,1303],[3065,1304],[3074,1325],[3075,1355],[3053,1358],
      [3028,1374],[3028,1363],[3040,1353],[3038,1323],[3030,1311]]}
  return {detail,paving}
}

export function withFuelRoofs(city:City):City{
  city=withForecourtOffices(city)
  city=withPeremohy74a(city)
  city=withPumpIslands(city)
  city=withDomakha(city)
  city=withKontynent(city)
  city=withOkkoKhortytske(city)
  const remove=new Set<Building>(),areas:Area[]=[],details:MapDetail[]=[]
  let shop:Building|undefined,roof:Building|undefined
  for(const b of city.buildings){
    if(b.id===339739541&&b.amenity==='fuel'&&b.p.length===4&&b.p[0][0]===-3286.09&&b.p[2][1]===-2908.66){
      const {detail,paving}=reliefna(b)
      remove.add(b)
      details.push(detail)
      areas.push(paving)
    }
    if(b.id===354789836&&b.p.length===4&&b.p[0][0]===3040.54&&b.p[2][1]===1334.25)roof=b
    if(b.id===354789950&&b.amenity==='fuel'&&b.p.length===4&&b.p[0][0]===3045.37)shop=b
  }
  if(roof&&shop){
    const {detail,paving}=peremohy(roof)
    remove.add(roof)
    details.push(detail)
    areas.push(paving)
  }
  if(!remove.size)return city
  const buildings=city.buildings.filter(b=>!remove.has(b))
  if(roof&&shop)buildings[buildings.indexOf(shop)]={...shop,type:'commercial',height:3.65,levels:1,roof:'flat',material:'render'}
  return {...city,buildings,areas:[...city.areas,...areas],details:[...city.details??[],...details]}
}
