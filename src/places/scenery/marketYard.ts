import {withMarketHalls} from './marketHalls.ts'
import {withSamsonaForecourt} from './samsonaForecourt.ts'
import {withChumachenkaAtb} from './chumachenkaAtb.ts'
import {withCentralVarus} from './varusCentral.ts'
import {withLadozkaAtb} from './ladozkaAtb.ts'
import {withOleksandrivskyiMarket} from './oleksandrivskyiMarket.ts'
import {withZvenyhorodskaMarket} from './zvenyhorodskaMarket.ts'
import {withAmstorApron} from './baburkaAmstor.ts'
import {kosmosAprons,withKosmosTrees} from './kosmosPlan.ts'
import {withRekordnyi} from './rekordnyi.ts'
import {withPisky} from './piskyPlan.ts'
import {withPiskyShell} from './piskyShellPlan.ts'
import {withPiskyModules} from './piskyModules.ts'
import {withSilpoPisky} from './silpoPisky.ts'
import {withBorodynskyiRetail} from './borodynskyiMarket.ts'
import {withNovhorodskyiMarket} from './novhorodskyiMarket.ts'
import {withSerhiienkaMarket} from './serhiienkaMarket.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Area,Building,City,Point} from '../../types.ts'

// Two busy corners from issues #73, #135 and #155, read from the August 2016
// panoramas: the car park of the covered market on Гончаренка and the red
// phone shop above the underpass on Соборний. See docs/places/panorama-corners.md.
const marketHall=91234925,phoneStairs=163288112
// OSM draws the shop's own walls as a free-standing barrier.
const shopWall='osm/w163288138'

export const shedId=-1328912593,garageId=-1328912594,portalId=-1328912595,wineId=-1328912596,guardId=-1328912597
export const phoneShopId=-1328912598

/** a runs along Гончаренка to the north-east, n into the market. */
export function yardPoint(a:number,n:number):Point{
  return [1202.5+a*.619+n*.785,13.8-a*.785+n*.619]
}
// The mapped centreline lies four to six metres closer to the market than the
// photographed road, so the car park is narrower here than in 2016.
const kerbRail:[number,number][]=[[-34,57]],innerRail:[number,number][]=[[-34,-16],[-13,3.5],[7.5,14],[24,30],[33,54]]
const kerbLine=4.4
export const innerLine=12.9,bayDepth=4.8
export const bays=Array.from({length:32},(_,i)=>-32+i*2.65)
const yaw=Math.atan2(-.619,.785)

function shed(id:number,a0:number,a1:number,n0:number,n1:number,height:number):Building{
  return {id,type:'yes',levels:1,height,p:[yardPoint(a1,n0),yardPoint(a0,n0),yardPoint(a0,n1),yardPoint(a1,n1)]}
}

/** s runs along Соборний to the south-east, t from the foot of the stairs to the carriageway. */
export function shopPoint(s:number,t:number):Point{
  return [1196.98+s*.79-t*.613,399.07+s*.613+t*.79]
}
// Its two mapped tenants, the pastry counter and the phone shop, are drawn with it.
const tenants=new Set([622289925,4320216352])
export const phoneShop={left:-8.3,right:5.2,front:3,back:-8}

// The pavers at Соборний 167 run from the wall to the kerb, without a verge (#161).
function cinemaPaving():Area{
  const at=(s:number,n:number):Point=>[383.7+s*.761+n*.649,-193.1+s*.649-n*.761]
  return {type:'pedestrian',use:'forecourt',surface:'paving_stones',p:[at(1,.1),at(1,17.2),at(66,17.2),at(66,.1)]}
}

export function withMarketYard(city:City):City{
  city=withMarketHalls(city)
  city=withAmstorApron(city)
  city=withRekordnyi(city)
  city=withPiskyModules(withPiskyShell(withSilpoPisky(withPisky(city))))
  city=withBorodynskyiRetail(city)
  city=withLadozkaAtb(city)
  city=withCentralVarus(city)
  city=withChumachenkaAtb(city)
  city=withNovhorodskyiMarket(city)
  city=withOleksandrivskyiMarket(city)
  city=withZvenyhorodskaMarket(city)
  city=withSerhiienkaMarket(city)
  city=withSamsonaForecourt(city)
  city=withKosmosTrees(city)
  const buildings:Building[]=[],areas:Area[]=kosmosAprons(city),details:MapDetail[]=[]
  if(city.buildings.some(b=>b.id===marketHall))areas.push(cinemaPaving())
  if(city.buildings.some(b=>b.id===marketHall)&&!city.buildings.some(b=>b.id===shedId)){
    buildings.push(shed(shedId,8,23.5,17.1,25,4.6),shed(garageId,38,56,17.1,23,3.6),
      shed(portalId,-7,-1,17.1,20.2,7.2),shed(wineId,-13.4,-9,17.1,19.7,4.4),shed(guardId,57.5,59.7,6.2,8.4,2.6))
    areas.push({type:'parking',p:[yardPoint(-36,3.8),yardPoint(61,3.8),yardPoint(61,17),yardPoint(-36,17)],
      parking:{id:shedId,access:'yes',surface:'asphalt',
        cars:[1,8,9,17,22,29].map(i=>[...yardPoint(bays[i]+1.32,innerLine-3),yaw] as [number,number,number])}} as Area)
    const rail=(id:string,a:number,z:number,n:number)=>details.push({id:'honcharenka/'+id,kind:'fence',fenceType:'pipe_railing',height:.72,
      estimated:true,p:[yardPoint(a,n),yardPoint(z,n)]})
    for(const [i,[a,z]] of kerbRail.entries())rail('kerb'+i,a,z,kerbLine)
    for(const [i,[a,z]] of innerRail.entries())rail('inner'+i,a,z,innerLine)
    for(const [i,[a,z]] of [[-35,-14],[27.5,37.6]].entries())details.push({id:'honcharenka/bars'+i,kind:'fence',
      fenceType:'metal_bars',height:1.9,estimated:true,p:[yardPoint(a,16.8),yardPoint(z,16.8)]})
  }
  if(city.roads.some(r=>r.id===phoneStairs)&&!city.buildings.some(b=>b.id===phoneShopId)){
    const {left,right,front,back}=phoneShop
    // The stairs keep their own cover, so the walls leave its strip open.
    buildings.push({id:phoneShopId,type:'yes',levels:1,height:4.6,p:[shopPoint(left,front),shopPoint(right,front),
      shopPoint(right,back),
      shopPoint(2.95,back),shopPoint(2.95,.2),shopPoint(-2.95,.2),shopPoint(-2.95,back),shopPoint(left,back)]})
  }
  return buildings.length?{...city,items:city.items.filter(i=>!tenants.has(i.node!)),buildings:[...city.buildings,...buildings],areas:[...city.areas,...areas],
    details:[...(city.details??[]).filter(d=>!d.id.startsWith(shopWall)),...details]}:city
}
