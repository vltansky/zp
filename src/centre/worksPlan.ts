import type {Barrier,Disc} from '../khortytsia/plan.ts'
import type {MapDetail} from '../mapDetail.ts'
import type {Area,Building,City,Point} from '../types.ts'
import {frame,type Region} from './frame.ts'

// Рекордна street, the sports grounds and the railway stop: the second ring of
// gaps around the centre. Outlines come from the summer satellite picture, the
// looks of the dealer and the bus station from August 2016 panoramas. See
// docs/places/centre-gaps.md. Pure data, no renderer.

// ---- Dealer «Навігатор» and the fuel station at Рекордна ----
export const dealerId=-1328912620,fuelShopId=-1328912621
/** s follows the front to the south-east, t goes to the street. */
const dealer=frame([1650.55,152.9],[.783,.622])
/** The same front seen from inside: `box` rings want the wall side first. */
const behind=(s:number,t:number)=>dealer(-s,-t)
const canopy={from:18.6,to:35.6,depth:17.5}
export const beds:readonly Point[][]=[
  [dealer(9.5,25),dealer(13,20.5),dealer(21,20.5),dealer(31,26),dealer(31.5,30.5),dealer(28,31),dealer(12,30.5)],
  [dealer(44.6,23),dealer(46.5,21.8),dealer(51.5,24),dealer(52.5,27.5),dealer(49,30),dealer(45.6,28)]]
export const spruces:Point[]=[dealer(14,23.5),dealer(20,24),dealer(26,27)]
export const banners:Point[]=[0,1,2,3,4,5].map(i=>dealer(43.8+i*1.7,20.8))
export const priceBoards:Point[]=[dealer(11.5,28),dealer(30,29.4)]

// ---- Bus station АС-2 ----
export const busHallId=184410095
/** s follows the yard side of the hall to the south-east, t goes back to the street. */
export const yard=frame([1564.6,90.5],[.766,.643])
export const island={from:3,to:34,near:-4.6,far:-7.9}
export const buses:readonly {p:Point;yaw:number;kind:'white'|'yellow'|'coach'}[]=[
  {p:yard(12,-19.6),yaw:0,kind:'white'},{p:yard(23,-19.6),yaw:0,kind:'yellow'},{p:yard(8,-24.5),yaw:0,kind:'yellow'},
  {p:[1640,67.5],yaw:0,kind:'coach'}].map(b=>({...b,yaw:Math.atan2(-.643,.766)}) as {p:Point;yaw:number;kind:'white'|'yellow'|'coach'})

// ---- Substation on проспект Маяковського, behind its mapped wall ----
/** Steel portals: middle of the crossbeam, direction of the beam, span and height. */
export const portals:readonly [x:number,z:number,yaw:number,span:number,height:number][]=[
  ...([[2355,381,8],[2368,391,8],[2380,375,9.5],[2342,396,9.5],[2386,404,11],[2371,420,11],[2358,362,8],[2345,372,8]] as const)
    .map(([x,z,w]):[number,number,number,number,number]=>[x,z,.8,w,w>9?11:8]),
  ...([[2397.5,396],[2409.5,396],[2399.5,421],[2411,421]] as const).map(([x,z]):[number,number,number,number,number]=>[x,z,0,6.5,8]),
  ...([[2373,440],[2384,440],[2410,441],[2373,451],[2384,451],[2410,452],[2410,466]] as const)
    .map(([x,z]):[number,number,number,number,number]=>[x,z,0,4,5])]
export const transformers:readonly Point[]=[[2384.5,402],[2373,419]]
export const switchgear:readonly Point[]=[...Array.from({length:21},(_,i):Point=>[2378+i%7*5,434+Math.floor(i/7)*5.2]),
  ...Array.from({length:12},(_,i):Point=>{const s=i%4*3.4,t=Math.floor(i/4)*4.2;return [2350+s*.7+t*.7,399-s*.7+t*.7]})]

// ---- «Строитель» stadium, a ruin since the nineties ----
export const ruinWalls:readonly [a:Point,b:Point,height:number][]=[
  [[2181,308],[2187,302.5],1.7],[[2176.5,322.5],[2185.2,331.6],2.1],[[2172,317],[2176.5,322.5],1.1],[[2183,314],[2189,320],.7],
  [[2146,331],[2156.5,317],.8]]
const stadium:Point[]=[[2274,201],[2288,203],[2327,241],[2326,250],[2262,318],[2250,328],[2234,333],[2222,331],[2204,307],[2202,293],[2208,276],[2224,262]]

// ---- Sports grounds ----
const dynamo:Point[]=[[1390.8,1356.4],[1436,1392.8],[1368.2,1477.3],[1326.6,1432.8]]
const grounds:readonly {id:string;p:Point[];surface:string}[]=[
  {id:'dynamo/training',p:[[1314.4,1443.2],[1319,1457],[1352.6,1496],[1366,1481.5]],surface:'sand'},
  {id:'school78/field',p:[[1517.7,1526],[1561,1563],[1545,1580],[1502.5,1543]],surface:'asphalt'},
  // The first part is the mapped, fenced pitch, the second the asphalt beyond it.
  {id:'school27/field',p:[[1972.29,1838.55],[1988.34,1818.73],[2023.19,1844.9],[2006.91,1865.86]],surface:'asphalt'},
  {id:'school27/yard',p:[[2006.91,1865.86],[2023.19,1844.9],[2049,1866],[2040,1890]],surface:'asphalt'},
  {id:'school25/field',p:[[2332.1,1808],[2313,1830.5],[2333.1,1847],[2351,1823.6]],surface:'sand'},
  {id:'budivelnyk/field',p:stadium,surface:'grass'}]

// ---- Stop «174 км» ----
export const haltId=117064898
const northRail:Point[]=[[252,-597],[285,-599.6],[319,-602],[350,-603.2],[380,-604],[405,-603.6]]
const southRail:Point[]=[[224,-590.8],[238,-592],[268,-594.6],[299,-597],[344,-599],[372,-599.2],[401,-599],[446,-598],[484,-593]]
/** Parallel of a track. Positive offsets lie to the south of a line drawn eastwards. */
const beside=(line:Point[],offset:number)=>line.map(([x,z],i):Point=>{
  const [a,b]=[line[Math.max(0,i-1)],line[Math.min(line.length-1,i+1)]],l=Math.hypot(b[0]-a[0],b[1]-a[1])
  return [x-(b[1]-a[1])/l*offset,z+(b[0]-a[0])/l*offset]
})
const strip=(line:Point[],near:number,far:number)=>[...beside(line,near),...beside(line,far).reverse()]

const box=(id:number,s0:number,s1:number,depth:number,height:number,levels:number):Building=>
  ({id,type:'commercial',levels,height,p:[behind(-s0,0),behind(-s1,0),behind(-s1,depth),behind(-s0,depth)]})
const paved=(p:Point[]):Area=>({type:'pedestrian',use:'forecourt',surface:'asphalt',p})
const fence=(id:string,line:Point[],extra:Partial<MapDetail>):MapDetail[]=>
  line.slice(1).map((b,i)=>({id:id+i,kind:'fence',estimated:true,...extra,p:[line[i],b]}))

export function withWorks(city:City):City{
  if(!city.buildings.some(b=>b.id===busHallId)||city.buildings.length<1000)return city
  const u=Math.atan2(.622,.783),width=canopy.to-canopy.from,at=(s:number,t:number)=>dealer(canopy.from+s,.3+t)
  const lot=[dealer(42,3),dealer(45,3),dealer(54,13.5),dealer(54,19.8),dealer(43,19.8)]
  const [n,e,s,w]=dynamo,gate=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  return {...city,
    // The two houses inside the substation wall are its control rooms.
    buildings:[...city.buildings.map(b=>b.id===475669954||b.id===475669952?{...b,type:'industrial',levels:b.id===475669952?2:1}:b),box(dealerId,0,18.4,8,7.4,2),box(fuelShopId,18.4,37,6.5,4.1,1)],
    areas:[...city.areas,
      paved([dealer(-2,-1),dealer(1,31),dealer(14,34),dealer(40,33.5),dealer(56,32),dealer(54.5,12),dealer(43,0),dealer(38,-1)]),
      paved([[1552,83],[1569,63],[1590,74],[1613,55],[1633,58],[1648,72],[1645,84],[1628,97],[1612,113],[1590,136],[1579,139],[1589,124.8],[1557.8,98.5],[1547,110],[1541.6,97]]),
      {id:-1328912630,type:'pedestrian',use:'platform',surface:'asphalt',p:strip(northRail,-2.2,-5.5)},
      {id:-1328912631,type:'pedestrian',use:'platform',surface:'asphalt',p:strip(southRail,2.2,4.8)},
      {type:'parking',p:lot,parking:{id:dealerId,access:'customers',surface:'asphalt',cars:[0,1,2,3].map((i):[number,number,number]=>[...dealer(44.8+i*2.6,17),-u+Math.PI/2])}}],
    details:[...city.details??[],
      {id:'fuel/navigator',kind:'fuel_canopy',p:[at(0,0),at(width,0),at(width,canopy.depth),at(0,canopy.depth)],
        fuel:{p:at(0,0),angle:u,width,depth:canopy.depth,livery:'grey',
          fixtures:[4,12.6].flatMap(a=>[8.6,14.2].map(t=>({kind:'pump' as const,p:at(a,t),width:2.25,depth:1.16})))}},
      {id:'dynamo/pitch',kind:'pitch',sport:'soccer',surface:'ground',p:dynamo,
        court:{point:[1380.4,1415],angle:Math.atan2(.78,-.626),length:90,width:52}},
      ...grounds.map(({id,p,surface}):MapDetail=>({id,kind:'pitch',surface,p})),
      // Two openings to the walk, where the satellite picture shows worn ground.
      ...fence('dynamo/fence',[gate(e,s,.56),s,w,n,e,gate(e,s,.5)],{fenceType:'chain_link',height:2.4}),
      ...fence('halt174/rail',beside(northRail,-5.6),{fenceType:'railing',height:1}),
      ...fence('navigator/lot',[lot[1],lot[2],lot[3],lot[4]],{fenceType:'metal_bars',height:1.6})]}
}

export function worksBarriers(city:City,line:Barrier){
  if(!city.buildings.some(b=>b.id===dealerId))return
  for(const p of [...banners,...priceBoards,...spruces])line(p,p,.15)
  for(const {p:[x,z],yaw,kind} of buses){
    const l=(kind==='coach'?11.4:7)/2-1.2,c=Math.cos(yaw)*l,s=-Math.sin(yaw)*l
    line([x-c,z-s],[x+c,z+s],1.25)
  }
  for(const p of transformers)line(p,p,1.7)
  for(const s of [7,15,23,31])line(yard(s-2,-6.2),yard(s+2,-6.2),.06,1)
  for(const [a,b,h] of ruinWalls)line(a,b,.3,h<1.2?h:undefined)
}

const middle=(p:readonly Point[]):Point=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]
export const worksRegions=[
  {id:'navigator',points:[dealer(0,0),dealer(52,30)],margin:4},
  {id:'bus-station',points:[yard(0,0),yard(34,-25),[1640,67.5]],margin:8},
  {id:'substation',points:[[2340,360],[2414,470]],margin:8},
  {id:'budivelnyk-ruins',points:ruinWalls.flatMap(([a,b])=>[a,b]),margin:4}] as const satisfies readonly Region[]

const discs:Disc[]=[...[4,12,20,28,36].map((s):Disc=>[...dealer(s,6),9]),[...dealer(27,14),11],[...dealer(48,13),8],
  ...buses.map(({p}):Disc=>[...p,6]),...[4,14,24,34].map((s):Disc=>[...yard(s,-12),10]),
  ...portals.map(([x,z]):Disc=>[x,z,6.5]),...transformers.map((p):Disc=>[...p,6]),[2392,440,20],[2355,376,14],[2335,398,14],[2362,405,16],[2400,405,18],[2385,385,14],...spruces.map((p):Disc=>[...p,4]),
  [...middle(dynamo),30],[1380,1385,24],[1380,1445,24]]
/** No surveyed or inferred tree may stand here. */
export function worksClear(x:number,z:number){
  if(x<1300||x>2430||z<30||z>1500)return false
  for(const [u,v,r] of discs)if((x-u)**2+(z-v)**2<r*r)return true
  return false
}
