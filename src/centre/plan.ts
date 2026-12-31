import {pear,pearBarriers,pearRegion} from '../places/scenery/tarasovaHrushaPlan.ts'
import {parkBarriers,parkRegion,withTrolleyPark} from '../places/scenery/trolleyParkPlan.ts'
import {winter} from '../season.ts'
import type {Barrier,Disc} from '../khortytsia/plan.ts'
import type {MapDetail} from '../mapDetail.ts'
import type {Area,Building,City,Point} from '../types.ts'
import {frame,type Region} from './frame.ts'
import {notesBarriers,notesClear,notesRegions,withNotes} from './notesPlan.ts'
import {withWorks,worksBarriers,worksClear,worksRegions} from './worksPlan.ts'

// Places between бульвар Шевченка and площа Фестивальна that the city census
// found missing. Measured on the August 2016 panoramas and the summer satellite
// picture, see docs/places/centre-gaps.md. Pure data: collision, trade and the
// ground read it without a renderer.

const unit=(x:number,z:number):Point=>[x/Math.hypot(x,z),z/Math.hypot(x,z)]
const present=({bounds,buildings}:City,[x,z]:Point)=>buildings.length>1000&&x>bounds[0]&&x<bounds[2]&&z>bounds[1]&&z<bounds[3]

// ---- Flower market on Зайцева, across from «Україна» ----
export const flowerId=-1328912610
/** s follows the street north-east, t goes into the park. */
export const market=frame([1645.8,629],unit(.607,-.795))
export const marketSize={width:17,depth:18}
const flowerHall={left:4.4,right:12.6,front:11.6,back:18}
export const flowerStalls:readonly [s:number,t:number,out:-1|1][]=[
  [1.9,1.4,-1],[4.3,1.4,-1],[6.6,1.4,-1],[10.9,1.4,-1],[13.2,1.4,-1],[15.3,1.4,-1]]
/** Posts of the tents along the street. The way in is between the fourth and the fifth. */
export const flowerPosts=[.1,2.6,5.1,7.6,9.9,12.2,14.6,16.9]

// ---- Weekend market between the circus and the theatre ----
/** s runs from the avenue to the circus along the aisle, t to the south-east. */
export const fair=frame([1831,548],unit(.625,-.78))
export const fairLength=76
// The last south-east tent stands back from the diagonal footway to the circus.
export const fairStalls=Array.from({length:26},(_,i)=>({
  s:i===25?66.2:9+Math.floor(i/2)*4.9,t:i%2?4.4:-4.4,side:(i%2?1:-1) as -1|1,tent:i%5===1||i%7===4
}))
// End both rows short of the two footways meeting at the circus end.
const fairCars=Array.from({length:18},(_,i)=>({
  s:Math.min(64.4,10+Math.floor(i/2)*7),t:i%2?10.4:-10.4,side:i%2?1:-1
}))

// ---- Вернісаж by the Fountain of Life ----
/** Boards along both walks into the park and above the low wall of the square. */
export const boards:readonly [x:number,z:number,yaw:number][]=(()=>{
  const out:[number,number,number][]=[]
  // The New Year fair takes the square, the painters are away until spring.
  if(winter)return out
  const row=(a:Point,b:Point,off:number,from:number,to:number)=>{
    const u=unit(b[0]-a[0],b[1]-a[1]),at=frame(a,u)
    // The pictures look at the walk: +z of the board faces back over the offset.
    for(let s=from;s<=to;s+=2.75){const [x,z]=at(s,off);out.push([x,z,Math.atan2(u[1]*Math.sign(off),-u[0]*Math.sign(off))])}
  }
  row([1422.92,483.6],[1444.6,455.12],1.85,12,33)
  row([1444.6,455.12],[1464.44,427.24],1.85,2,28)
  row([1429.73,488.94],[1451.58,460.91],-1.85,12,33)
  row([1451.58,460.91],[1472.86,434.45],-1.85,3,28)
  row([1429.73,488.94],[1461.52,513.85],-2,6,33)
  return out
})()
/** Children's cars for hire at the entrance to the park, August 2016. */
export const toyCars:readonly [x:number,z:number,yaw:number,tint:number][]=winter?[]:[
  [1419.4,488.2,.5,0xd9b21f],[1417.6,490.4,.8,0x2b2d31],[1415.6,492.6,.35,0xb3282b],[1421.4,486,.7,0x2f5fa8]]
export const toyTent:Point=[1424.2,482.4]

// ---- Dry fountain beside «Інтурист» ----
export const dryPool=frame([2057.9,1242.4],unit(13.2,10))
export const dryPoolSize={width:16.5,depth:20.4,rim:1.3}

// Separate pairs across Соборний. The right lawn is on the administration
// side. Its crimson flag is folded in the 2015–16 views. See centre-gaps.md.
type Pole={p:Point;height:number;flag:'state'|'city'|'crimson';lawn?:boolean}
export const flagpoles:readonly Pole[]=[
  {p:[2194,1272.8],height:27,flag:'state'},{p:[2192.2,1275.2],height:25,flag:'city'},
  {p:[2268.94,1226.70],height:18.7,flag:'state',lawn:true},
  {p:[2273.61,1230.48],height:18.7,flag:'crimson',lawn:true},
]

// ---- Cross in the park on Центральний бульвар ----
export const cross={p:[1979.8,1520.5] as Point,height:6.6,yaw:.72}

// ---- Unfinished dormitory by the circus tram loop ----
export const drumId=-1328912611,tallWingId=-1328912612,lowWingId=-1328912613
/** s runs from the round corner north-west along the block, t to the tram loop. */
const dorm=(s:number,t:number):Point=>[1845-.7916*s-.6111*t,311-.6111*s+.7916*t]
export const drum={radius:11.6,sides:20,floors:5,storey:3.3}
export const wings={tall:{s0:8,s1:36,t0:-11,t1:7.5,floors:4},low:{s0:36,s1:66,t0:-.5,t1:16.5,floors:2}}
// The real loop lies three metres south of the mapped one, so this side of the
// sheet fence is drawn that much closer to the walls.
const dormFence:Point[]=[[1764,300],[1768,303],[1793,304.5],[1807,308],[1818,319],[1823,330],[1838,338],[1845.4,341.6],[1849,338.2],[1852,332.6],
  [1873,309.2],[1843,279.6],[1812,260.5],[1785,262.4],[1757.4,291.6],[1764,300]]

// ---- School 28 sports field ----
const fieldAngle=Math.atan2(-.781,.625)
const field=frame([1256.5,912.5],[Math.cos(fieldAngle),Math.sin(fieldAngle)])

const box=(id:number,at:(s:number,t:number)=>Point,s0:number,s1:number,t0:number,t1:number,height:number,extra:Partial<Building>={}):Building=>
  ({id,type:'yes',levels:1,height,p:[at(s1,t0),at(s0,t0),at(s0,t1),at(s1,t1)],...extra})

export function withCentre(city:City):City{
  city=withTrolleyPark(city)
  if(!present(city,[1845,311])||city.buildings.some(b=>b.id===flowerId))return city
  const h=flowerHall,{tall,low}=wings,ruin={abandoned:true as const,type:'yes'}
  const ring=Array.from({length:drum.sides},(_,i):Point=>{const a=-i/drum.sides*Math.PI*2;return [1845+drum.radius*Math.sin(a),311-drum.radius*Math.cos(a)]})
  const mirrored=(s:number,t:number)=>dorm(-s,t)
  const buildings:Building[]=[
    box(flowerId,market,h.left,h.right,h.front,h.back,4.2),
    {id:drumId,...ruin,levels:drum.floors,height:drum.floors*drum.storey,p:ring},
    // `box` wants its second axis on the right of the first, so s is mirrored.
    box(tallWingId,mirrored,-tall.s1,-tall.s0,tall.t0,tall.t1,tall.floors*drum.storey+2,{...ruin,levels:tall.floors}),
    box(lowWingId,mirrored,-low.s1,-low.s0,low.t0,low.t1,low.floors*drum.storey+2,{...ruin,levels:low.floors})]
  const details:MapDetail[]=[
    ...dormFence.slice(1).map((b,i):MapDetail=>({id:'dorm/fence'+i,kind:'fence',fenceType:'corrugated',material:'grey',height:2.1,estimated:true,p:[dormFence[i],b]})),
    {id:'school28/field',kind:'pitch',sport:'soccer',surface:'asphalt',court:{point:field(0,0),angle:fieldAngle,length:38,width:20},
      p:[field(-22,-12.5),field(23,-12.5),field(23,12.5),field(-22,12.5)]}]
  const yard:Area={type:'pedestrian',surface:'concrete',p:[market(-.6,-1.6),market(marketSize.width+.6,-1.6),market(marketSize.width+.6,marketSize.depth+.6),market(-.6,marketSize.depth+.6)]}
  const lot:Area={type:'parking',p:[fair(6,-13),fair(fairLength-4,-13),fair(fairLength-4,13),fair(6,13)],
    parking:{id:flowerId,access:'yes',surface:'paving_stones',cars:fairCars.map(({s,t,side}):[number,number,number]=>
      [...fair(s,t),Math.atan2(-.78*side,-.625*side)])}}
  city=withNotes(withWorks(city))
  return {...city,buildings:[...city.buildings,...buildings],areas:[...city.areas,yard,lot],details:[...city.details??[],...details]}
}

export function centreBarriers(city:City,line:Barrier){
  pearBarriers(line)
  parkBarriers(city,line)
  worksBarriers(city,line)
  notesBarriers(city,line)
  if(!city.buildings.some(b=>b.id===flowerId))return
  // Side walls of canvas around the flower stalls. The street side stays open.
  const {width,depth}=marketSize
  line(market(.1,3),market(.1,depth),.08)
  line(market(width-.1,3),market(width-.1,depth),.08)
  for(const s of flowerPosts)line(market(s,.1),market(s,.1),.07)
  const {width:w,depth:d}=dryPoolSize,rim=[dryPool(.3,.3),dryPool(w-.3,.3),dryPool(w-.3,d-.3),dryPool(.3,d-.3)]
  rim.forEach((a,i)=>line(a,rim[(i+1)%4],.3,.5))
  for(const {p} of flagpoles)line(p,p,.22)
  line(cross.p,cross.p,.18)
  for(const [x,z,yaw] of boards){const c=Math.cos(yaw)*1.15,s=-Math.sin(yaw)*1.15;line([x-c,z-s],[x+c,z+s],.16)}
  for(const [x,z] of toyCars)line([x,z],[x,z],.42)
  line(toyTent,toyTent,.08)
  for(const f of fairStalls)if(f.tent)for(const [a,b] of [[-1.4,-1.1],[1.4,-1.1],[-1.4,1.1],[1.4,1.1]]){
    const p=fair(f.s+a,f.t+b);line(p,p,.05)
  }
}

/** Streamed groups of meshes. Their code loads with the first one that comes near. */
export const centreRegions=[pearRegion,parkRegion,...worksRegions,...notesRegions,
  {id:'festival-dry-fountain',points:[dryPool(0,0),dryPool(dryPoolSize.width,dryPoolSize.depth)],margin:4},
  {id:'festival-flagpoles',points:flagpoles.map(({p})=>p),margin:6},
  {id:'christ-saviour-cross',points:[cross.p],margin:4},
  {id:'flower-market',points:[market(0,0),market(marketSize.width,marketSize.depth)],margin:4},
  {id:'weekend-market',points:[fair(0,-14),fair(fairLength,14)],margin:4},
  {id:'vernissage',points:[...boards.map(([x,z]):Point=>[x,z]),toyTent],margin:4}] as const satisfies readonly Region[]

const cleared:readonly Disc[]=[[...market(8.5,9),12.5],[...dryPool(8.2,10.2),13],[2193,1274,2.5],
  ...flagpoles.filter(f=>f.lawn).map(({p}):Disc=>[...p,1]),[...cross.p,2],
  [1845,311,14],...[14,24,34].map((s):Disc=>[...dorm(s,-2),13]),...[42,51,60].map((s):Disc=>[...dorm(s,8),12]),
  ...[-14,0,14].map((s):Disc=>[...field(s,0),15]),...boards.map(([x,z]):Disc=>[x,z,1.5]),...toyCars.map(([x,z]):Disc=>[x,z,1.2])]
/** No surveyed or inferred tree may stand here. */
export function centreClear(x:number,z:number){
  if(x===pear[0]&&z===pear[1])return true
  if(worksClear(x,z)||notesClear(x,z))return true
  if(x<1230||x>2275||z<250||z>1530)return false
  for(const [u,v,r] of cleared)if((x-u)**2+(z-v)**2<r*r)return true
  return false
}
