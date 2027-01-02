import {withShirvani} from './shirvaniPlan.ts'
import {withBudivelnykivHall} from './budivelnykivHall.ts'
import {withSchool49} from './school49.ts'
import {withBaburkaSports} from './baburkaSports.ts'
import {arcade,height as arcadeHeight,paving} from '../entrances/istorychnaArcade.ts'
import {withPeremohy24} from './peremohy24.ts'
import {withMetaBank} from './metaBank.ts'
import {withIstorychna22} from './istorychna22.ts'
import {withFontan} from './fontan.ts'
import {withLakhtynskaBooks} from './lakhtynskaBooks.ts'
import {withBoryspilskaRow} from './boryspilskaRow.ts'
import {withRetailKiosks} from './retailKiosks.ts'
import {withPiskyService} from './piskyService.ts'
import {depot} from './childrenDepot.ts'
import {deer,emus,zooShelter} from './childrenZooPlan.ts'
import {cafe,ekonom} from './ekonomPlus.ts'
import {apron,inside,kiosk,mercury} from './mercuryMarket.ts'
import {molochnaHome} from './molochnaHomes.ts'
import {court,foodRow,stalls,west as marketWest} from './zavodskaMarket.ts'
import type {Building,City} from '../../types.ts'

// A shop node alone need not occupy an entire building. Supply the use
// only for verified single-storey premises that massing treats as slabs.
export const pharmacy=163553742
const uses=new Map<number,string>([
  [310983661,'retail'],[99999769,'retail'], // Baburka, August 2016, docs/places/baburka.md
  [pharmacy,'retail'], // Metalurhiv 7, #333
  [901653412,'commercial'], // Verkhnia 7, #330
  [390550163,'retail'], // Avtozavodska 4, pharmacy wing
  [200241838,'retail'] // Sorochynska 9, see docs/places/chain-shops.md
])

// Single rows on July 2016 plans and the low wing against 20-А.
// Keep their use unknown. Use the generic hall rise from massing.ts,
// not a stack of three or four flats inferred from footprint depth.
const baburkaLow=new Set([430049873,200241956,434876752,200241860])

// OSM 293584022 v2 (2015) was mapped as shop=supermarket without building=*.
// The shop faces the parking aisle beside 145-Г. See docs/places/charivna-44.md.
const charivna:Building={
  id:293584022,type:'retail',name:'АТБ-Маркет',shop:'supermarket',number:'145-Б',levels:1,roof:'flat',
  p:[[8329.32,1080.26],[8342.71,1068.67],[8338.51,1063.84],[8345.38,1057.90],
    [8346.20,1058.84],[8362.24,1044.96],[8383.05,1068.87],[8355.90,1092.37],
    [8357.02,1093.67],[8346.60,1102.69],[8342.77,1098.30],[8344.04,1097.20]]
}

// OSM 124790382 v2 maps the shop but omits building=*. The two intermediate
// vertices meet the blank end of Kalnyshevskoho 6 (docs/places/troya.md).
export const troya:Building={
  id:124790382,type:'retail',levels:1,height:3.55,roof:'flat',
  p:[[-7530.48,1433.59],[-7514.16,1422.17],[-7513.61,1422.95],
    [-7506.01,1433.77],[-7503.02,1438],[-7519.34,1449.42]]
}

// Peremohy 57. Two August 2016 camera positions fix the shop line.
// The rear wall is estimated, see docs/places/lotos.md.
export const lotos:Building={
  id:-3423852351,type:'retail',levels:1,height:3.65,roof:'flat',
  p:[[688.3,1039.5],[694,1032.55],[707.9,1044],[702.2,1050.95]]
}

// A low bar between the two gabled houses on Persha Lyvarna. The frontage
// faces south-east. The depth is estimated (docs/places/pidrizka.md).
const pidrizka:Building={
  id:-355344458,type:'retail',levels:1,height:3.45,roof:'flat',
  p:[[5012.9,3274.0],[5009.7,3270.16],[5015.1,3265.66],[5018.3,3269.5]]
}

// #769. Only the continuous line of roofs facing the drive at Yevropeiska 8.
// See docs/places/yevropeiska-garages.md for the inferred gate side and depth.
const garages:Building={id:-10944286301,type:'garages',levels:1,height:2.85,garageEdges:[0],
  p:[[7964,7357],[7988,7361.6],[7989.13,7355.7],[7965.13,7351.1]]}

// The surveyed supermarket wraps a surviving water tower. Only the latter
// stood on the plot in 2016. See docs/places/ivanova-water-tower.md.
export const ivanovaTower=1550175785
const supermarket=93_000_027_547
const tower:Building={
  id:ivanovaTower,type:'water_tower',material:'brick',height:20,levels:3,roof:'pyramidal',
  p:Array.from({length:8},(_,i)=>{
    const angle=(1-2*i)*Math.PI/8
    return [5674+5.35*Math.cos(angle),2194+5.35*Math.sin(angle)]
  })
}

export function withSingleStoreyServices(city:City):City{
  city=withShirvani(city)
  city=withSchool49(withBaburkaSports(city))
  city=withIstorychna22(city)
  city=withFontan(city)
  city=withMetaBank(city)
  city=withPeremohy24(city)
  city=withRetailKiosks(city)
  city=withBoryspilskaRow(city)
  city=withBudivelnykivHall(city)
  let corner=false,market=false,west=false,east=false,bar=false,opposite=false,row=false
  let zavodska=false,hasStalls=false
  let fitHaus=false,hasHall=false
  let stalevariv=false,hasLotos=false
  let kalnyshevskoho=false,hasTroya=false
  let depotGarages=false,hasDepot=false
  let hasCafe=false,hasEkonom=false
  let ridingYard=-1,store=-1,hasTower=false
  let areas=city.areas
  const buildings=city.buildings.map((b,i)=>{
    if(b.id===476610941)depotGarages=true
    if(b.id===depot.id)hasDepot=true
    // August 2016, docs/places/pharmacy-fronts.md. The small Motorobudivnykiv
    // outline covers only the north end of the row beside the crossing.
    if(b.id===1290863501&&b.p.length===4&&b.p[0][0]===6638.14&&b.p[1][1]===2437.96){
      const p:Building['p']=[[6637.14,2450.24],b.p[1],b.p[2],[6641.46,2450.84]]
      areas=[...areas,{id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
        p:[p[1],p[0],p[3],[6640.85,2455.1],[6626.8,2452.3],[6629.94,2435.9]]}]
      return {...b,p,type:'retail',levels:1,height:3.45,roof:'flat',material:'render',colour:'#d6d1c5'}
    }
    if((b.id===338852440||b.id===300628703)&&b.amenity==='pharmacy'&&!b.levels&&!b.height)
      return {...b,type:'retail',levels:1,height:3.55,roof:'flat',material:'render',colour:b.id===300628703?'#699659':'#dfdacb'}
    if(b.id===emus||b.id===deer)return zooShelter(b)
    if(b.id===ivanovaTower)hasTower=true
    if(b.id===supermarket&&b.type==='industrial'&&b.p.length===12&&b.p[0][0]===5660.1&&b.p[0][1]===2170.1)store=i
    if(b.id===384278920)fitHaus=true
    if(b.id===380134493)hasHall=true
    if(b.id===47497162)stalevariv=true
    if(b.id===lotos.id)hasLotos=true
    if(b.id===124790380)kalnyshevskoho=true
    if(b.id===troya.id)hasTroya=true
    // Keep the eaves in profiles.ts and reserve the dome above them for flight.
    if(b.id===234448587&&b.p.length===30&&b.height==null)
      return {...b,height:10.66}
    // Two low ranges flanked the open court in 2016 (khortytsia-stables.md).
    if(b.id===553319175)ridingYard=i
    if((b.id===553319173||b.id===553319177)&&!b.levels&&!b.height)
      return {...b,type:'stable',levels:1,height:3,roof:'gabled'}
    // Tall garage north of Maiborody 43-А. See docs/places/maiborody-shop.md.
    if(b.id===311086785&&b.type==='yes'&&b.levels==null&&b.height==null&&b.p.length===8)
      return {...b,type:'garages',levels:1,height:4.5,roof:'flat'}
    // Elektrychna 8. Drop only the disputed six so compactDwelling estimates
    // the storeys from the small house plan (docs/places/elektrychna.md).
    if(b.id===1551608612&&b.type==='house'&&b.levels===6&&b.height==null)
      return {...b,levels:undefined}
    // Dniprovski Porohy 29-А. All three cooperative rows carry building=yes.
    if((b.id===475887378||b.id===475887380||b.id===475887381)&&b.type==='yes'&&!b.levels&&!b.height)
      return {...b,type:'garages',levels:1,height:2.85,roof:'flat'}
    if(b.id===marketWest)hasStalls=true
    if(b.id===foodRow&&b.p.length===20&&b.type==='retail'){
      zavodska=true
      if(!b.levels&&!b.height)return {...b,levels:1,height:3.75,roof:'flat'}
    }
    if(b.id===355344463)west=true
    if(b.id===355344458)east=true
    if(b.id===ekonom.id)hasEkonom=true
    if(b.id===cafe){
      hasCafe=true
      if(b.levels==null&&b.height==null)return {...b,type:'commercial',levels:1,height:3.55,roof:'flat'}
    }
    if(b.id===pidrizka.id)bar=true
    if(b.id===109442854)opposite=true
    if(b.id===garages.id)row=true
    if(b.id===381107273){
      corner=true
      if(b.type==='yes'&&b.p.length===13&&!b.height&&!b.levels)
        return {...b,type:'retail',levels:1,height:4.25,roof:'flat'}
    }
    if(b.id===charivna.id)market=true
    // Only standalone flower halls and rows seen in 2016 (docs/places/lakhtynska.md).
    if(b.shop==='florist'&&b.levels==null&&b.height==null&&(b.type==='yes'||b.type==='retail')){
      if(b.id===402132689||b.id===420164323)return {...b,type:'retail',levels:1,height:4.4}
      if(b.id===387320198||b.id===1162062571)return {...b,type:'retail',levels:1,roof:'flat'}
    }
    // Khortytsia restaurant, #480. Keep the unmeasured height with massing.
    if(b.id===553318911&&b.type==='yes'&&b.p.length===12)
      return {...b,type:'commercial',roof:b.roof??'flat'}
    // Duplet shares the car-wash access. Only the main hall has two levels.
    // See docs/places/duplet.md for the unmeasured side extension.
    if(b.id===419708522&&b.type==='yes'&&b.levels==null&&b.height==null)
      return {...b,type:'commercial',levels:2,roof:b.roof??'hipped',colour:b.colour??'#d2a68c'}
    // Two window bands below the parapet. The interior floor count is unknown.
    if(b.id===311086271&&b.type==='industrial'&&b.p.length===4&&b.height==null&&b.levels==null)
      return {...b,height:8.2,levels:1,roof:'flat'}
    // Low ridge over the end bay precludes a flat landing on the yard.
    if(b.id===93_000_024_949&&b.type==='industrial'&&b.p.length===4){
      if(!areas.some(a=>a.id===-b.id))areas=[...areas,{id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
        p:[[5730.6,2120.5],b.p[0],[5737,2127.6],[5730.5,2127.5]]}]
      return {...b,roof:'gabled'}
    }
    // Workshop facing the taxi depot lot. See docs/places/shkilna-depot.md.
    if(b.id===1311378343&&b.type==='yes'&&b.levels==null&&b.height==null)
      return {...b,type:'industrial',levels:1,height:5,roof:'gabled'}
    // The 2011 supermarket polygon was retagged as an unclassified building
    // when its shop moved to node 1277150132 (docs/places/budivelnykiv-atb.md).
    if(b.id===112049990&&b.type==='yes'&&!b.levels&&b.p.length===10)
      return {...b,type:'retail',shop:'supermarket',levels:1,roof:'flat'}
    if(b.type!=='yes')return b
    if(b.levels!==1)return molochnaHome(b)
    if(b.height==null&&baburkaLow.has(b.id))return {...b,height:5.5}
    if(b.id===arcade&&b.p.length===4&&!b.height){
      areas=[...areas,...paving(b.p)]
      return {...b,type:'retail',height:arcadeHeight,roof:'flat'}
    }
    const type=uses.get(b.id)
    return type?{...b,type}:b
  })
  if(zavodska&&!hasStalls){
    buildings.push(...stalls,...mercury,kiosk,...inside)
    areas=[...areas,court,apron]
  }
  if(store>=0&&!hasTower)buildings[store]={...tower}
  if(ridingYard>=0)buildings.splice(ridingYard,1)
  // The 2015 mall outline beside FitHaus is missing from the building import.
  if(fitHaus&&!hasHall)buildings.push({
    id:380134493,type:'commercial',name:'Нова Лінія',number:'1Е',roof:'flat',levels:1,height:10.5,
    p:[[-7815.87,1880.22],[-7729.38,1840.01],[-7734.13,1829.39],[-7722.1,1825.48],
      [-7729.09,1809.83],[-7722.37,1807.89],[-7734.42,1773.81],[-7741.97,1776.32],
      [-7787.6,1661.25],[-7881.94,1706.49],[-7866.82,1743.08],[-7874.94,1745.88],[-7820.35,1883.86]]
  })
  if(fitHaus&&!hasHall&&!areas.some(a=>a.id===-380134493))
    areas=[...areas,{id:-380134493,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[[-7722.37,1807.89],[-7705.1,1802.3],[-7717.77,1766.91],[-7734.42,1773.81]]}]
  if(stalevariv&&!hasLotos&&city.items.some(i=>i.node===3423852351)){
    buildings.push({...lotos})
    areas=[...areas,{id:-lotos.id,type:'pedestrian',use:'forecourt',surface:'paving_stones',
      p:[lotos.p[1],lotos.p[0],lotos.p[3],[700.7,1052.78],[683.7,1038.41],[691.36,1029.48]]}]
  }
  if(kalnyshevskoho&&!hasTroya){
    buildings.push({...troya})
    areas=[...areas,{id:-troya.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[troya.p[0],troya.p[5],troya.p[4],[-7501.65,1440.06],[-7519.4,1452.19],
        [-7522.55,1453.91],[-7536.18,1432]]}]
  }
  if(depotGarages&&!hasDepot)buildings.push({...depot})
  if(corner&&!market)buildings.push({...charivna})
  if(west&&east&&!bar)buildings.push({...pidrizka})
  if(opposite&&!row&&city.roads.some(r=>r.id===109442863))buildings.push({...garages})
  // The green fascia stands behind the cafe, across the paved forecourt.
  if(hasCafe&&!hasEkonom){
    buildings.push({...ekonom})
    areas=[...areas,{id:-ekonom.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[ekonom.p[3],ekonom.p[2],[7969.34,1289.48],[7935.62,1293.52],[7932.18,1272.76],
        [7940.4,1267.31]]}]
  }
  return withLakhtynskaBooks(withPiskyService({...city,buildings,areas}))
}
