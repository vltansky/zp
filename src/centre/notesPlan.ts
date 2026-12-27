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

export function withNotes(city:City):City{
  // Partial test cities have no player notes.
  if(city.buildings.length<1000||city.details?.some(d=>d.id==='myru/court'))return city
  const angle=Math.atan2(.6247,.7809),[a,b,c,d]=yardCorners
  // The way in is on the long side towards the yard.
  const run=[[gate[1],c],[c,b],[b,a],[a,d],[d,gate[0]]]
  const details:MapDetail[]=[
    {id:'myru/court',kind:'pitch',sport:'basketball',surface:'asphalt',p:yardCorners,
      court:{point:yard(courtAt,yardDepth/2),angle,...courtSize}},
    ...run.map((p,i):MapDetail=>({id:'myru/court-net'+i,kind:'fence',fenceType:'chain_link',height:3.6,estimated:true,p})),
    {id:patriotychnaKiosk,kind:'kiosk',p:[[1019.3,831.3]],angle:-2.645,area:12.1,estimated:true}]
  return {...city,details:[...city.details??[],...details]}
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
  ...cages.map(({p}):Disc=>[...p,2])]
/** No surveyed or inferred tree may stand here. */
export function notesClear(x:number,z:number){
  for(const [u,v,r] of cleared)if((x-u)**2+(z-v)**2<r*r)return true
  return false
}
