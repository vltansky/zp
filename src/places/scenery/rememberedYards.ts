import {withCharivnaStop} from './charivnaStop.ts'
import {gymnasium11,gymnasium11Walk} from '../../edu/oldTown.ts'
import {withCharivnaParking} from './charivnaParking.ts'
import {withPreobrazhenskoho19} from './preobrazhenskoho19.ts'
import {withNurseryYard} from './krakivskaNursery.ts'
import {withPiskyGate} from './piskyCampuses.ts'
import {withIntradeParking} from './intradeParking.ts'
import type {City,Item,Point,Road} from '../../types.ts'
import type {MapDetail,PlayUnit} from '../../mapDetail.ts'
import {panelCentre} from '../../labourRecreationPlan.ts'
import {practiceCourse} from './practiceCourse.ts'
import {withSkelnaParking} from './skelnaParking.ts'
import {withRainbowSquare} from './rainbowSquare.ts'
import {streetFridges} from '../../fridgePlan.ts'

function ground(id:string,x:number,z:number,w:number,d:number,play:PlayUnit[]):MapDetail{
  return {id,estimated:true,kind:'playground',play,
    p:[[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]]}
}

// Benches of the quarter behind Жаботинського, issues #190 and #191. Generated
// yards seat only houses tagged as flats, and No. 3 and both 3-А are not.
// Yard benches stand at the door along the way in, never facing the house
// (#194): a pair looks at each other across the walk. Each door is the one
// drawn on the facade, the distances are estimated.
const doors:[owner:number,door:Point,along:Point,sides:number[]][]=[
  [118587612,[9.8,-224.13],[.801,.599],[-1,1]],[118587612,[29.13,-209.68],[.801,.599],[-1,1]],
  [118587617,[41.98,-238.35],[.606,-.796],[-1,1]],[118587617,[54.98,-231.41],[-.606,.796],[-1]],
]
// Two more rest on the edge of the play ground behind No. 3 and look into it.
const playBenches:[owner:number,x:number,z:number][]=[[118587614,81.6,-311.4],[118587614,95.6,-299.6]]
const playCentre:Point=[88,-305]
const walkHalf=1.95,setback=2.3
function yardBenches(city:City){
  const ids=new Set(city.buildings.map(b=>b.id))
  const seat=(p:Point,angle:number,bin:boolean):Item=>({type:'bench',p,angle,seat:{seats:3,backrest:true,bin}})
  return [...doors.filter(([owner])=>ids.has(owner)).flatMap(([,[x,z],[u,v],sides])=>sides.map(side=>
    // The clockwise wall runs along (u,v), so (v,-u) leads out of the door.
    seat([x+side*u*walkHalf+v*setback,z+side*v*walkHalf-u*setback],Math.atan2(-side*u,-side*v),side===1))),
    ...playBenches.filter(([owner])=>ids.has(owner)).map(([,x,z])=>
      seat([x,z],Math.atan2(playCentre[0]-x,playCentre[1]-z),x===95.6))]
}
// The doors of No. 3 opened onto bare lawn. Short walks lead to the drive.
const doorWalks:Road[]=[
  {id:-11858761201,type:'footway',surface:'asphalt',w:1.6,p:[[9.8,-224.13],[15.1,-231.2]]},
  {id:-11858761202,type:'footway',surface:'asphalt',w:1.6,p:[[29.13,-209.68],[34.3,-216.6]]},
]

// The walk at No. 16 leaves Avramenka on the left of the service lane.
// The strip with the lighting columns stays between the two paved bands.
const avramenkaWalk:Road={id:-132637283,type:'footway',surface:'asphalt',w:1.6,
  p:[[9199.7,-284.85],[9207.08,-292.36],[9277.7,-345.94],[9283.2,-347.3]]}

export function rememberedYards(city:City){
  city=withPreobrazhenskoho19(withPiskyGate(withNurseryYard(city)))
  city=withCharivnaStop(city)
  city=withIntradeParking(withCharivnaParking(withSkelnaParking(withRainbowSquare(practiceCourse(city)))))
  if(city.buildings.some(b=>b.id===gymnasium11)&&!city.roads.some(r=>r.id===gymnasium11Walk.id))
    city={...city,roads:[...city.roads,gymnasium11Walk]}
  if(city.roads.some(r=>r.id===132637283)&&!city.roads.some(r=>r.id===avramenkaWalk.id))
    city={...city,roads:[...city.roads,avramenkaWalk]}
  // #892. Yard edges estimated from the 2017 archive, not the building
  // polygon itself. Leave the walk west of the yard and the east drive clear.
  const lily=city.buildings.find(b=>b.id===450219198&&b.type==='kindergarten')
  if(lily&&!city.campuses?.some(c=>c.id==='lileia244'||c.type==='kindergarten'&&lily.name&&c.name===lily.name))
    city={...city,campuses:[...city.campuses??[],{id:'lileia244',type:'kindergarten',name:lily.name,
      p:[[7555,1470],[7650,1457],[7660,1525],[7641,1553],[7573,1563],[7567,1509]]}]}
  const additions:MapDetail[]=[]
  // The August 2016 panoramas on 12 Квітня replace the recalled railing by
  // 173 with low concrete walls on both sides of the yard drive, issue #192.
  if(city.buildings.some(b=>b.id===91461846))additions.push(
    {id:'krut/173-wall',kind:'wall',estimated:true,height:.62,p:[[24.3,-349.6],[31.4,-359.4],[37.4,-368]]},
    {id:'krut/173-shrubs',kind:'fence',fenceType:'hedge',estimated:true,height:.85,p:[[33.4,-359.4],[38.6,-366.8]]},
    {id:'krut/kiosk-wall',kind:'wall',estimated:true,height:.62,p:[[20.2,-345.4],[17.9,-341.2]]},
    ...streetFridges('krut/kiosk',[[11.9,-341.9,.916,'green'],[11.4,-341.2,.916,'cola'],[10.9,-340.5,.916,'cola'],
      [8.6,-337.4,.916,'dark'],[8.1,-336.7,.916,'cola']]))
  // #860. Clearing east of the end of the drive, facing НВК «Молодь».
  // The equipment and spacing are estimates. See docs/places/baburka.md.
  if(city.roads.some(r=>r.id===1118638123))additions.push(ground('sudtsia/1',-6361,2222,7,5,[
    {kind:'swing',x:-6365,z:2222,angle:0,length:3.6,width:2},
    {kind:'slide',x:-6358,z:2222,angle:.2,length:3.1,width:.65}
  ]))
  // #786. One slide in each clearing by the drive to Avramenka 14.
  // Positions estimated from the aerial views, docs/places/avramenka-play.md.
  if(city.roads.some(r=>r.id===132637283))additions.push(
    ground('avramenka/14-west',9304,-379,4,4,[{kind:'slide',x:9304,z:-379,angle:-.69,length:3.4,width:.65}]),
    ground('osm/w1597702144',9326,-344,4,4,[{kind:'slide',x:9326,z:-344,angle:2.45,length:3.4,width:.65}]))
  // #880. The worn clearing north of the Avramenka walk. Equipment is estimated.
  if(city.roads.some(r=>r.id===1161329502))additions.push(ground('osm/w1598200014',9552,33,7,5,[
    {kind:'swing',x:9548,z:31,angle:.25,length:3.6,width:2},
    {kind:'slide',x:9555,z:34,angle:.25,length:3.1,width:.65}
  ]))
  // #837. The slide is on the short end, facing the hotel across the street.
  const restaurant=city.buildings.findIndex(b=>b.id===353746709&&b.p.length===4)
  if(restaurant>=0&&!city.areas.some(a=>a.id===-353746709)){
    const buildings=city.buildings.slice(),b=buildings[restaurant]
    buildings[restaurant]={...b,levels:b.levels??2,height:b.height??7.8}
    city={...city,buildings,areas:[...city.areas,{type:'pedestrian',surface:'paving_stones',id:-353746709,
      p:[[5346.57,4232.9],[5364.85,4217.38],[5391,4250],[5386.27,4251.86],[5371.93,4234.98],[5362.2,4243.22],[5358.21,4246.63]]}]}
    additions.push(ground('sobornyi/39',5356,4232,6,5,[
      {kind:'tower',x:5355,z:4232,angle:-.69,length:4.4,width:2.3},
      {kind:'slide',x:5359,z:4234,angle:-.69,length:3.1,width:.65}
    ]))
  }
  // #332. Open ground between 15-Г and the drive. Equipment is estimated.
  if(city.buildings.some(b=>b.id===195056759))additions.push(ground('chumachenka/15g',9439,7699,5,4,[
    {kind:'swing',x:9441,z:7697.5,angle:-.63,length:3.6,width:2},
    {kind:'sandpit',x:9437,z:7700.6,angle:-.63,length:3,width:2.6}
  ]))
  // Asked for in #119 and #191. The satellite picture shows bare trodden soil
  // under the trees between the drive and 3-А, the equipment is estimated.
  if(city.buildings.some(b=>b.id===118587614))additions.push(ground('krut/3-swings',88,-305,8,7,[
    {kind:'swing',x:83.6,z:-301.4,angle:-.935,length:3.6,width:2},
    {kind:'slide',x:91.5,z:-309.4,angle:-.935,length:3.1,width:.65},
    {kind:'sandpit',x:92,z:-302.6,angle:-.935,length:3,width:2.6},
    {kind:'roundabout',x:86.8,z:-307.2,angle:0,length:2.5,width:2.5},
    {kind:'ladder',x:88.6,z:-300,angle:-.935,length:2.2,width:.9}
  ]))
  // 2DluqKg6tjc, 1:52.4. Seen over the concrete rings, the chute slopes
  // left and the sandpit sits behind the red seat with blue loop ends.
  if(city.roads.some(r=>r.id===1158144125))additions.push(ground('labour/clearing',539.25,465,5.25,4,[
    {kind:'swing',ref:'red-frame',x:536.15,z:467,angle:.09,length:2.68,width:2},
    {kind:'slide',ref:'green-hood',x:539.45,z:466.6,angle:2.84,length:3.15,width:.8},
    {kind:'sandpit',ref:'striped-rim',x:541.25,z:463,angle:.045,length:3,width:2.6},
    {kind:'bench',ref:'loop-seat',x:542.95,z:465.8,angle:1.49,length:1.86,width:.6},
    {kind:'bench',ref:'loop-seat',x:538.46,z:462.65,angle:-1.53,length:1.86,width:.6}
  ]))
  if(city.roads.some(r=>r.id===1158144125))additions.push(ground('labour/north-swings',543.3,441.8,1.95,1.95,[
    {kind:'swing',ref:'red-frame',x:543.3,z:441.8,angle:.87,length:2.68,width:2}
  ]))
  // The curved red panel and white posts appear behind the workout bars
  // in ReporterUA 8726/8728. Attribution to the foundation is probable.
  if(city.roads.some(r=>r.id===1158144124)){
    const [x,z]=panelCentre
    additions.push(ground('labour/klitschko',x,z,5,2.5,[
      {kind:'monkey',ref:'arched-panel',x,z,angle:0,length:3.2,width:1.24},
      {kind:'ladder',ref:'blue-rails',x:x-3.2,z:z-.2,angle:-1.57,length:1.45,width:.15},
      {kind:'horizontal',ref:'blue-rails',x:x+3.2,z:z-.2,angle:0,length:1.84,width:.15}
    ]))
  }
  if(city.campuses?.some(c=>c.id==='w1393982432'))additions.push(ground('labour/rocket',514,793,4,3,[
    {kind:'rocket',x:512,z:793,angle:0,length:1.2,width:1.2},
    {kind:'slide',x:514.1,z:793,angle:0,length:3.1,width:.65}
  ]))
  // Defer to a later surveyed replacement in the same clearing.
  const extra=additions.filter(a=>!city.details?.some(b=>a.id===b.id||a.kind===b.kind&&
    b.p.some(([x,z])=>a.kind==='playground'?x>=a.p[0][0]&&x<=a.p[2][0]&&z>=a.p[0][1]&&z<=a.p[2][1]:
      a.p.some(([u,v])=>Math.hypot(x-u,z-v)<2))))
  return extra.length?{...city,items:[...city.items,...yardBenches(city)],
    roads:city.buildings.some(b=>b.id===118587612)&&!city.roads.some(r=>r.id===doorWalks[0].id)?[...city.roads,...doorWalks]:city.roads,
    details:[...city.details??[],...extra]}:city
}
