import type {MapDetail} from '../../mapDetail.ts'
import type {Area,City,Point} from '../../types.ts'

// The square in front of the central beach and the ship restaurant «Весёлый
// Роджер», read from the August 2016 panoramas and photographs of 2015 and
// 2016. Sources, measurements and guesses: docs/places/veselyi-rodzher.md.

export const hallId=1434634361,terraceId=1434634359,forecastleId=1434634360

// The ship never floated: it stands on the slope with the bow to the river.
// s runs from the stern to the bow, t towards the pier. Both masts were
// triangulated from two panoramas and sit at s 4 and 11.8.
export const ship={x:-818.3,z:1351.4,length:20.8,beam:5.5,masts:[4,11.8]} as const
export const shipPoint=(s:number,t:number):Point=>[ship.x+(t-s)*Math.SQRT1_2,ship.z+(t+s)*Math.SQRT1_2]
/** Street level beside the stern. Heights in the notes are counted from here. */
export const quay=18

/** Hull, bowsprit and masts for the helicopter. */
export const shipSolid={x:shipPoint(13,0)[0],z:shipPoint(13,0)[1],u:-Math.SQRT1_2,v:Math.SQRT1_2,a:14.5,b:4,high:quay+17.5}

/** Restaurant walls under the dome, as mapped. */
export const hall:Point[]=[[-826.1,1361.5],[-823.4,1352.7],[-809.9,1363.9],[-822.6,1371.1],[-825.8,1370.3]]
// The stern stands out towards the square, so the solid outline includes it.
const hallWithStern:Point[]=[hall[0],shipPoint(4,-2.9),shipPoint(0,-2.5),shipPoint(0,2.5),shipPoint(3.6,2.9),hall[2],hall[3],hall[4]]

/** Beach terrace corners: beach west, land west, land east, beach east. */
export const terrace:Point[]=[[-843.5,1369.4],[-838.8,1362.1],[-817.5,1378],[-821.6,1382.9]]
export const forecastle:Point[]=[[-838.8,1362.1],[-832.4,1353],[-826.5,1356.7],[-830,1368.7]]
export const terraceDeck=17.05,terraceRoof=19.75
/** a from the west end to the east, d from the beach rail inland, metres. */
export function terracePoint(a:number,d:number):Point{
  const [[x,z],,,[u,v]]=terrace,l=Math.hypot(u-x,v-z),c=(u-x)/l,s=(v-z)/l
  return [x+a*c+d*s,z+a*s-d*c]
}
export const terraceTables:Point[]=[3.6,7.7,11.8,15.9,20].map(a=>terracePoint(a,1.75))
/** The sides with a rail. The land side and the pier side stay open. */
export const terraceRails:readonly (readonly [Point,Point])[]=[[terrace[0],terrace[3]],[terrace[0],terrace[1]]]

// geography.ts loads this file first, so its own helpers cannot be used here.
export function onTerrace(x:number,z:number){
  return terrace.every(([a,b],i)=>{const [u,v]=terrace[(i+1)%4];return (u-a)*(z-b)-(v-b)*(x-a)>=0})
}
export function gap(x:number,z:number,[a,b]:Point,[c,d]:Point){
  const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)))
  return Math.hypot(x-a-t*u,z-b-t*v)
}

export const square:Point[]=[[-812,1318],[-800,1318],[-786,1331],[-793.3,1339.8],[-786.5,1369.4],[-798,1381],[-811,1391],[-821,1381.5],[-836,1352],[-826,1333]]
export const planters:Point[]=[[-795.8,1322],[-793,1324.6],[-790.2,1327.2],[-787.4,1329.8],[-812.6,1318.6]]

// Pale tensile shades on the sand, seen from above on an undated satellite picture.
export const shades=[[-943.6,1274,.95],[-584,1494,.5],[-534,1530,.52]] as const
const shadePosts=shades.flatMap(([x,z,a])=>[-3.7,0,3.7].flatMap(u=>[-1.3,1.3].map((v):Point=>
  [x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a)])))

// Rows seen in 2016 between the road and the walk, and the spruces at Santa Fe.
const birches:Point[]=[[-652.4,1428],[-640.2,1438.6],[-636.7,1442.9],[-627.7,1445.6],[-612.4,1445.6],[-598,1451.9],
  [-585.4,1459.6],[-572.8,1465.9],[-562.9,1470.8],[-547.6,1479.8],[-537.7,1485.2],[-530.5,1488.8]]
const spruces:Point[]=[[-763.1,1359.2],[-757,1362.6],[-753,1367.2],[-747,1368],[-742.8,1375]]
export const quayTrees=[...birches.map(([x,z],i)=>[x,z,8.5+i%4*.8,4.2+i%3*.4,10] as const),
  ...spruces.map(([x,z],i)=>[x,z,7+i%3,3.4,4] as const)]

export function quayBarriers(line:(a:Point,b:Point,radius:number)=>void){
  for(const p of planters)line(p,p,.62)
  for(const p of shadePosts)line(p,p,.06)
}

// The registry lists these permits, but the panoramas of August 2016 show the
// strip empty, after the city had twelve kiosks taken away in June.
const removedKiosks=new Set([1272,1273,1274,1275,1277,1278,1279,1293,1296,1297].map(n=>'ts/'+n))
// OSM draws these as streets. On the ground it is one paved square for walking.
const squareWalks=new Set([1436487783,1436487785])
const parapet:Point[]=[[-618.7,1456.4],[-573,1481.2],[-526.7,1507.7]]

const malibuFront=(a:number):Point=>[-793.3+a*.805+.55,1339.8+a*.594-.75]

export function withEmbankment(city:City):City{
  if(!city.buildings.some(b=>b.id===hallId))return city
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'paving_stones',p:square}
  const wall:MapDetail={id:'embankment/parapet',kind:'wall',material:'concrete',height:.6,p:parapet}
  const hedges=[[.7,4.7],[10.5,14.5]].map(([a,b],i):MapDetail=>({id:'embankment/hedge'+i,kind:'fence',fenceType:'hedge',height:.95,p:[malibuFront(a),malibuFront(b)]}))
  return {...city,
    buildings:city.buildings.map(b=>b.id===hallId?{...b,p:hallWithStern,height:7.5}:b),
    roads:city.roads.map(r=>squareWalks.has(r.id)?{...r,type:'footway',surface:'paving_stones',w:3}:r),
    areas:[...city.areas,paving],
    details:[...(city.details??[]).filter(d=>!removedKiosks.has(d.id)),wall,...hedges]}
}
