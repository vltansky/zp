import type {Barrier,Disc} from '../khortytsia/plan.ts'
import type {MapDetail} from '../mapDetail.ts'
import type {Building,City,Point} from '../types.ts'
import {frame,type Region} from './frame.ts'

// Small things players named on the spot in December 2026. The evidence and
// what is only remembered are in docs/places/player-notes-2026-12.md.
// Pure data, no renderer.

// ---- Fenced yard court on вулиця Миру ----
/** Corners of the grey patch on the satellite picture, s along its long side. */
const yardLength=34.6,yardDepth=24.5
const yard=frame([712.4,218.3],[.7809,.6247])
const yardCorners=[yard(0,0),yard(yardLength,0),yard(yardLength,yardDepth),yard(0,yardDepth)]
const courtSize={length:24,width:13.5}
const courtAt=13.4
/** Pull-up bars at the end of the asphalt. Middle, length and height of each bar. */
export const bars:readonly {p:Point;yaw:number;span:number;height:number}[]=[
  ...([[30.6,6,2.25],[30.6,8.2,2.05],[30.6,10.4,1.85]] as const).map(([s,t,height])=>({p:yard(s,t),yaw:Math.PI/2,span:2.1,height})),
  // Parallel bars.
  ...[-.29,.29].map(d=>({p:yard(30.6+d,16.4),yaw:Math.PI/2,span:2.6,height:1.45}))
].map(b=>({...b,yaw:b.yaw-Math.atan2(.6247,.7809)}))
const gate=[yard(26.8,yardDepth),yard(28.4,yardDepth)] as const

// ---- Kiosk on вулиця Патріотична ----
export const patriotychnaKiosk='patriotychna/42'

// ---- Peacock cages under the footbridge at the beach ----
// Beside the concrete supports, which stand every 2.8 m on the axis.
const bridgeFoot=frame([-805.59,1306.38],[.5902,-.8072])
export const cage={long:2.5,deep:1.7,height:1.95}
export const cages:readonly {p:Point;yaw:number}[]=[3.2,6.1].map(s=>({p:bridgeFoot(s,1.75),yaw:Math.atan2(.8072,.5902)}))

// ---- Table tennis in the yard on вулиця Миру, 1005,130 ----
// OSM 1353938035 calls this ground a volleyball court. A player who knew the
// yard says small tables stood here. Number and spacing are estimates.
export const tennisGround='osm/w1353938035'
export const tennisTables:readonly Point[]=[[1019.9,122.1],[1026.3,116.5],[1032.7,110.9]].map(([x,z]):Point=>[x,z])
/** Tables lie across the ground, players stand at their ends. */
export const tableAcross:Point=[.7873,.6166]

// ---- Transformer substations ----
/** OSM ways with power=substation but no building tag, up to 175 m², clear of the streets (ODbL, 25 December 2026). */
const rings:readonly (readonly [way:number,...ring:number[]])[]=[
  [87141816,-3538.36,-4316.27,-3545.26,-4305.79,-3534.82,-4299.4,-3528.2,-4309.23],
  [890749452,-2655.44,-4604.91,-2658.81,-4599.65,-2651.35,-4594.19,-2647.7,-4599.62],
  [890749453,-2877.29,-4998.92,-2885.04,-5003.9,-2878.99,-5011.24,-2871.63,-5006.41],
  [91462439,-3258.09,-4188.24,-3246.1,-4179.95,-3252.39,-4170.56,-3264.59,-4178.64],
  [891116488,-2572.23,-3858.11,-2567.03,-3865.46,-2561.77,-3861.76,-2566.96,-3854.41],
  [891386877,-2851.79,-4333.76,-2857.97,-4337.51,-2852.62,-4345.04,-2847.01,-4340.88],
  [890749455,-2489.68,-4868.58,-2493.93,-4863.35,-2482,-4854.97,-2477.81,-4860.21],
  [1019862793,-672.89,658.02,-677.34,663.64,-673.52,666.65,-669.08,661.02],
  [1232751801,-223.95,-1288.05,-216.18,-1281.35,-210.85,-1287.5,-218.63,-1294.2],
  [1442414605,-163.36,1402.88,-167.63,1408.98,-161.75,1413.48,-156.84,1407.34],
  [1594102081,13.82,1155.17,6.72,1163.92,17.08,1171.31,24.11,1162.44],
  [982006581,942.02,6295.26,947.44,6290.44,951.46,6295.06,946.03,6299.66],
  [88675752,1610.85,1775.64,1606.69,1781.19,1610.38,1784.14,1614.47,1778.16],
  [162775567,1665.46,1738.98,1673.55,1745.73,1669.66,1750.38,1661.56,1743.64],
  [878948829,3302.26,-5366.69,3310.08,-5370.14,3307.63,-5376.59,3299.55,-5373.14],
  [878948830,3294.84,-5381.73,3304.11,-5385.54,3300.4,-5394.09,3291.32,-5390.08],
  [300623083,3771.72,2097.23,3778.01,2105.03,3786.38,2098.31,3780.08,2090.52],
  [162885479,4623.74,3690.96,4633.41,3702.93,4624.54,3710.08,4614.87,3698.12],
  [1137526827,6203.63,-504.27,6204.67,-499.68,6210.08,-500.71,6208.93,-505.65],
  [1351252073,5559.22,3725.43,5552.1,3717.48,5558.7,3712.28,5565.48,3721.17],
  [199696922,7071.02,2363.06,7069.04,2372.68,7061.82,2371.08,7063.83,2361.26],
  // Not in OSM: a grey flat roof on the satellite picture, named by a player.
  [-1328912640,980,519.4,986,525.4,977,537,969,531.7],
]
const pairs=(flat:readonly number[])=>Array.from({length:flat.length/2},(_,i):Point=>[flat[i*2],flat[i*2+1]])
export const addedSubstations:readonly Building[]=rings.map(([id,...ring])=>
  ({id,type:'service',levels:1,height:3.9,p:pairs(ring)}))
/** Substations the map already had as plain boxes. */
export const mappedSubstations=[88689767,722192596,722196391,796244943,973606346,310983690,387151273,434876751,1072390439,1072390440]

export function withNotes(city:City):City{
  const known=new Set(city.buildings.map(b=>b.id))
  // Partial test cities have no player notes.
  if(known.size<1000||known.has(rings[0][0]))return city
  const angle=Math.atan2(.6247,.7809),[a,b,c,d]=yardCorners
  // The way in is on the long side towards the yard.
  const run=[[gate[1],c],[c,b],[b,a],[a,d],[d,gate[0]]]
  const details:MapDetail[]=[
    {id:'myru/court',kind:'pitch',sport:'basketball',surface:'asphalt',p:yardCorners,
      court:{point:yard(courtAt,yardDepth/2),angle,...courtSize}},
    ...run.map((p,i):MapDetail=>({id:'myru/court-net'+i,kind:'fence',fenceType:'chain_link',height:3.6,estimated:true,p})),
    {id:patriotychnaKiosk,kind:'kiosk',p:[[1019.3,831.3]],angle:-2.645,area:12.1,estimated:true}]
  return {...city,buildings:[...city.buildings,...addedSubstations.filter(b=>!known.has(b.id))],details:[...city.details??[],...details]}
}

export function notesBarriers(city:City,line:Barrier){
  if(!city.details?.some(d=>d.id===patriotychnaKiosk))return
  for(const {p:[x,z],yaw,span} of bars){
    const c=Math.cos(yaw)*span/2,s=-Math.sin(yaw)*span/2
    line([x-c,z-s],[x-c,z-s],.06);line([x+c,z+s],[x+c,z+s],.06)
  }
  for(const [x,z] of tennisTables)line([x-tableAcross[0]*.7,z-tableAcross[1]*.7],[x+tableAcross[0]*.7,z+tableAcross[1]*.7],.7)
  for(const {p:[x,z],yaw} of cages){
    const l=(cage.long-cage.deep)/2,c=Math.cos(yaw)*l,s=-Math.sin(yaw)*l
    line([x-c,z-s],[x+c,z+s],cage.deep/2)
  }
}

export const notesRegions=[
  {id:'myru-bars',points:bars.map(b=>b.p),margin:4},
  {id:'peacocks',points:cages.map(c=>c.p),margin:4}] as const satisfies readonly Region[]

const cleared:readonly Disc[]=[[...yard(9,yardDepth/2),15.5],[...yard(25.6,yardDepth/2),15.5],[1019.3,831.3,3.4],
  ...cages.map(({p}):Disc=>[...p,2]),
  ...addedSubstations.map(({p}):Disc=>[(p[0][0]+p[2][0])/2,(p[0][1]+p[2][1])/2,Math.hypot(p[0][0]-p[2][0],p[0][1]-p[2][1])/2+1.2])]
/** No surveyed or inferred tree may stand here. */
export function notesClear(x:number,z:number){
  for(const [u,v,r] of cleared)if((x-u)**2+(z-v)**2<r*r)return true
  return false
}
