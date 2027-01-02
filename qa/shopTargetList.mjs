import {cafeFor} from '../src/cafes.ts'
import {shopDoor,shopfronts,walls} from '../src/storefronts.ts'
import {cell,markCell} from '../src/chains.ts'
import {retroId} from '../src/retroPlan.ts'
import {interiors,retailStyle} from '../src/retail.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {bookshop,leshchynskyiShops,pliatskyNode,towerRetail} from '../src/avenueEvenPlan.ts'

// OSM has three newer tenants on the two custom towers at Poliak Square.
// Those panels belong to the period model in april.ts, including the 2015
// green fascia at 171A. Require its ownership at both distances.
const periodTowers=new Map([[8258266417,312042971],[13472915775,92417267],[4316627791,92417267]])
// At 212 the newer tenant projects inside the eastern cinema arch.
// cinemaFront owns the glazing between the two pedestrian routes.
// Ukraina has its own continuous podium. The bakery at 186 retains only
// its lettering above the arcade. Neither should acquire a second glass pane.
// Monobank 7760307619 and Джобс 4921777522 opened after 2016 and are dropped
// by the eraItems tenant filter in src/eraShops.ts (2f61e40). So is the EVA
// 9430357523: the 2016 street views show no sign of it (fe1d377).
// At 186-A tyrlo.ts owns the cellar door and railing (44596d48).
// periodDetails.spec.ts checks its sign and payphone at both distances.
// At Космічна 98 the café yard itself is the map pin. The terrace and
// arched sign replace the entire shell (ecc35abb, culturePalaces.spec.ts).
// The terrace and the cash desk each supply their own glazing. The
// generic pane would be in the wrong bay (ztr and pumpIslands specs).
const custom=new Map([[360828828,360828828],[355160902,355160902],[442087027,60908531],[4296399400,1383635459],[retroId,retroId]])
// Photographed fronts draw their own panes at surveyed bays and crop their
// wordmarks, so the generic centre pane and chain mark do not apply. Their
// own specs cover them: Pliatsky a9731dd (avenueEven.spec), Sobornyi 220
// 9ae7e0f (avenueEvenTower.spec), bookstore 9b12bbb (avenueEvenBookshop.spec),
// Sobornyi 52 1869d73 (avenueEvenLeshchynskyi.spec).
// Market pavilions draw period stall rows instead of shop glass (8cf160a),
// and Baida keeps its photographed glazed lobby (src/baida.ts, ca370a5).
const surveyed=new Set([pliatskyNode,towerRetail.allo.node,towerRetail.gold.node,bookshop.node,...leshchynskyiShops.keys()])
// The pavilion at 218 has one period COLIN’S facade across three modern
// tenant pins. Its continuous glass is checked in sobornyi181.spec.ts.
const ownFront=b=>b.id===9298377||b.id===1464310031||buildingStyle(b).stall
// Bespoke fronts draw these tenants themselves, so the shop glass is absent or
// off its pin by design. Keyed like custom; the value is the building.
//   Нова Пошта №11: avenueEast easternBlock arch row replaces the shop renderer.
//   McDonald's: places/mcdonalds.ts shell. Khortitsa Palace: places/palace.ts replace.
//   Козак-палац: shoppingCentre exhibition() front. Кафе: sobornyi avenueFront
//   clips the last unit to the wall end. Банк: the joint court arch at 192 opens that wall.
//   Готель Театральний: places/teatralnyHotel.ts arched ground floor (c0fb826).
//   Економ клас: places/metalurhivTower.ts colonnade storey (c2458a4).
//   MyBay: sobornyi153Courtyard.ts redraws the yard wall of 153 from the 2013 photos (4f454cc).
//   Сільпо: places/silpoKyiashka.ts signs its portals, the ground floor has painted fruit panels (81fdfaa).
//   Корчма: khortytsia/horseTheatre log tavern behind the palisade.
//   МЕБЛІЙОН: anholenko.ts draws glass sheets and the sign over its double doors (d01be965).
// The two beach cafes use the pavilion shell and its own glazed bays (centralBeach.ts).
// At Kosmichna 119 the centre replaces the entire shell, including the mapped
// car shop. Its glazed entrance is checked at all three distances in kosmos.spec.ts.
// Soho draws its curved glazing and door at the stop (soho.spec.ts).
const bespoke=new Map([[300601884,300601884],[442483737,1434634361],[442483760,1434634368],[4314526192,49046997],[428980449,428980449],[91234451,91234451],
  // The north door and individual rooftop letters are verified by fontan.spec.ts.
  [2394364488,109373489],
  // Boryspilska has split glazed doors and individual panes at every LOD.
  // boryspilskaRow.spec.ts checks these instead of a single retail atlas quad.
  [346370533,346370533],[346370779,346370779],
  [5549746193,300505633],
  // The two Amstor buildings and the Vavilon corner have their own complete
  // facades (baburka.spec.ts and pisky.spec.ts), including the two tenant pins.
  [99009369,99009369],[113385785,113385785],[112619600,112619600],[5241020821,112619600],[5241020822,112619600],
  [235295090,235295090],[622286970,60908461],[1111758542,769123812],
  [129558894,129558894],[4695440090,163559971],[4178302799,164367202],
  [102131678,102131678],[431675257,431675257],[300567272,300567272]])
// easternBlock and metal17aFront own these two signs. Synthetic node
// numbers shift with catalogue order, so match the venue and its building.
const cafeFronts=new Map([['kinto',49046997],['virnyi',488736974]])
// The avenue register tracks the mapped pins even where the historical
// renderer has different tenants. Mesh checks need the visible bays.
// The market and shopping centres use custom glazing. Their doors,
// landings and glass are covered by borodynskyi{,Shops}.spec.ts.
// The 2016 Amstor entrance spans the modern Silpo pin. Its parking-facing
// sign and both door approaches are checked in charivnaShops.spec.ts.
// Rekordnyi has two rows of glazing across three walls (rekordnyi.spec.ts).
// Individual glazing is checked against each kiosk doorway and its measured
// roof in retailKiosks.spec.ts. The bus hides the small ice cream sign.
const surveyedCentres=new Set([363299138,155004980,420051257,-1116646805,293589176,-3423852351,381309074,200028071,154151550,154157904,154151544,154151525,162870687,154151528,195056680,164033390,231018582,119505724,-117092417])
// Kosmichna 96 uses a custom shop door and a blue ATB sign on reversed edge 1.
const grocerySigns=new Map([[-1116646805,[2,10.7/55]],[195056680,[1,.4]],[162870687,[7,.19]],[154151544,[5,.51]],[164033390,[0,.55]],[231018582,[1,.5]],[119505724,[10,.55]]])
export {custom,periodTowers,surveyed}
export function shopTargetList(buildings){
  const targets=[],mappedTargets=[]
  for(const b of buildings){
    const front=shopfronts.get(b)
    if(!front)continue
    for(const {a,end,length} of walls(b)){
      const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
      // The five photographed bays in metalurhivFront.ts (3f134e92)
      // replace both panorama pins on the platform side. Measure each
      // display from the right end, independently of the renderer.
      const platform=b.id===516781902&&length>50&&u>0
      if(platform){
        const depth=.268
        for(const [name,layout,width,right] of [
          ['Золоте яблуко','general',3.82,22.89],
          ['Самий смак','bake',3.83,19.065],
          ['Швидкогроші','bank',5.46,14.42],
          ['Готівочка','bank',4.94,9.22],
          ['Аптека','pharmacy',6.75,3.375]
        ]){
          targets.push({id:b.id,u,v,width:width-.18,doorOffset:0,name,photo:true,depth,bay:right,
            x:end[0]-u*right-v*depth,z:end[1]-v*right+u*depth,cell:interiors.indexOf(layout)})
        }
      }
      for(const shop of front.get(a)??[]){
        const {source}=shop
        // Ivanova 1A centres both the glass and the chain sign on the entrance.
        // Ladozka 26 has four sliding panes. Probe the inner right pane,
        // just off the central seam under the projecting blue sign.
        const ladozka=b.id===154151532&&source.node===4329050691
        const c=ladozka?shopDoor(shop)+.47:b.id===353906841&&source.node===10108749104?shopDoor(shop):shop.center
        const {chain,index}=retailStyle(source,0)
        const owned=custom.get(source.node??source.id)===b.id
        const venue=cafeFor(source)
        const bespokeCafe=venue&&cafeFronts.get(venue.id)===b.id
        const lettering=bespokeCafe&&!venue.mark
        const own=bespokeCafe||surveyed.has(source.node)||ownFront(b)||bespoke.get(source.node??source.id)===b.id
        // The building pin coincides with the middle of five podium bays (i % 4).
        const room=source.id===60908531?2:index
        // Espressio has a raised display at the front of the stair landing.
        const depth=ladozka?.07:venue?.id==='espressio'?.39:.268
        const target={id:b.id,u,v,width:shop.width,doorOffset:shopDoor(shop)-c,name:shop.name,lettering,owned,surveyed:own,mark:venue?.mark?markCell(venue.mark):chain&&!owned&&!own?cell(chain):undefined,photo:!!source.fascia,depth,x:a[0]+u*c-v*depth,z:a[1]+v*c+u*depth,node:source.node,period:periodTowers.get(source.node)===b.id,cell:room}
        mappedTargets.push(target)
        if(platform)continue
        if(!surveyedCentres.has(b.id)){targets.push(target);continue}
        // The annex uses raised VARUS letters (borodynskyiShops.spec.ts).
        // ATB and Silpo keep their atlas marks above the custom entrances.
        const sign=grocerySigns.get(b.id)
        if(!sign){targets.push({...target,surveyed:true,mark:undefined});continue}
        const [edge,t]=sign,[x,z]=b.p[edge],[r,s]=b.p[(edge+1)%b.p.length]
        targets.push({...target,surveyed:true,x:r+(x-r)*t,z:s+(z-s)*t})
      }
    }
  }
  return {targets,mappedTargets}
}
