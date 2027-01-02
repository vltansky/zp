import type {World} from './geography.ts'
import type {MapDetail} from './mapDetail.ts'
import type {Area,City,Point} from './types.ts'

// «Славутич-Арена», the former central stadium «Металург», Лобановського, 21.
// Plan from a satellite view tied to eight neighbouring houses, heights from
// two street panoramas of August 2016. Evidence and gaps: docs/places/slavutych-arena.md
// The pitch and its independently streamed stand share the existing display.
/** Names, clock and a line under the score for a scripted match (`?matchday`).
 * Without it the board shows the usual Metalurh screen. */
export type ScoreInfo={homeName?:string;awayName?:string;clock?:string;subtitle?:string}
export const arenaDisplay=new WeakMap<World,(home:number,away:number,info?:ScoreInfo)=>void>()
export const arenaCampus='w95359781'
export const arenaCentre:Point=[-981,-1068],arenaTilt=.033,arenaLevel=74
/** Top of the grass: slavutychArena.ts lays the pitch this far over the ground. */
export const arenaGrass=arenaLevel+.06
const cos=Math.cos(arenaTilt),sin=Math.sin(arenaTilt)
/** u runs across the pitch towards the east stand, v along it to the south. */
export const arenaPoint=(u:number,v:number):Point=>
  [arenaCentre[0]+u*cos+v*sin,arenaCentre[1]-u*sin+v*cos]
const local=(x:number,z:number):Point=>{
  const a=x-arenaCentre[0],b=z-arenaCentre[1]
  return [a*cos-b*sin,a*sin+b*cos]
}

/** Seat rows climb away from the pitch: `a` runs along the front wall from the
 * middle of the stand, `d` from the front wall outwards. */
export interface Stand {
  name:'south'|'north'|'east'|'west'
  turn:number; front:number; shift:number; half:number
  base:number; rows:number; sectors:number; back:number; stairs:number[]
}
export const tread=.85,rise=.55,walkway=1.3,aisle=1.5,flight=.62
export const stands:Stand[]=[
  {name:'south',turn:0,front:62,shift:1,half:38.5,base:2.9,rows:18,sectors:6,back:19,stairs:[1,5]},
  {name:'north',turn:Math.PI,front:62,shift:0,half:38.5,base:2.9,rows:18,sectors:6,back:19,stairs:[1,5]},
  {name:'east',turn:Math.PI/2,front:41,shift:0,half:55,base:2.9,rows:24,sectors:9,back:24.1,stairs:[1,8]},
  {name:'west',turn:-Math.PI/2,front:42,shift:3,half:50,base:3.6,rows:16,sectors:8,back:21,stairs:[1,7]},
]
/** Sector numbers run clockwise from the south end of the west stand: seen from
 * the pitch, left to right. Listed here along `a`, so against that order; 0 is a
 * bare column. Plates 1-3 repeat outside the south stand, as on the photographs. */
export const sectorPlates:Record<Stand['name'],number[]>={
  west:[5,4,3,2,1],
  north:[0,8,0,0,7,0,0,0,6],
  east:[0,13,0,0,12,0,0,11,0,0,10,0,0,9],
  south:[1,2,3,16,15,0,14],
}
/** Glazed boxes over the middle of the west stand. */
export const boxes={middle:-2,half:26}
export const rowsEnd=(s:Stand)=>walkway+s.rows*tread
export const seatTop=(s:Stand)=>s.base+s.rows*rise
export const aisles=(s:Stand)=>Array.from({length:s.sectors+1},(_,k)=>
  Math.max(-s.half+aisle/2,Math.min(s.half-aisle/2,-s.half+k*2*s.half/s.sectors)))
/** Stand frame to the arena frame. */
export function standPoint(s:Stand,a:number,d:number):Point{
  const o=s.front+d
  return s.name==='south'?[s.shift+a,o]:s.name==='north'?[s.shift-a,-o]:s.name==='east'?[o,s.shift-a]:[-o,s.shift+a]
}
function standFrame(s:Stand,u:number,v:number):Point{
  return s.name==='south'?[u-s.shift,v-s.front]:s.name==='north'?[s.shift-u,-v-s.front]:s.name==='east'?[s.shift-v,u-s.front]:[v-s.shift,-u-s.front]
}
export const standWorld=(s:Stand,a:number,d:number)=>arenaPoint(...standPoint(s,a,d))
export const flightLength=(s:Stand)=>s.base/flight

// Level apron under the pitch, the stands and the plaza between them.
const apron={west:-80,east:66,north:-84,south:83,blend:12}
export function arenaGrade(x:number,z:number,base:number){
  if(x< -1080||x> -895||z< -1172||z> -965)return base
  const [u,v]=local(x,z)
  const out=Math.max(apron.west-u,u-apron.east,apron.north-v,v-apron.south,0)
  if(out>=apron.blend)return base
  const t=out/apron.blend
  return arenaLevel+(base-arenaLevel)*t*t*(3-2*t)
}

/** Height over the pitch on a stand, or undefined off it. */
function standRise(s:Stand,a:number,d:number){
  if(Math.abs(a)<=s.half&&d>=0&&d<=(s.name==='west'?rowsEnd(s):s.back)){
    return s.base+Math.max(0,Math.min(s.rows,(d-walkway)/tread+.75))*rise
  }
  if(d>=0||d< -1.5)return
  for(const k of s.stairs){
    const along=a-aisles(s)[k]
    if(along>=-.8&&along<=.8)return s.base
    if(along>.8&&along<=.8+flightLength(s))return s.base-(along-.8)*flight
  }
}
// A walker below a stand keeps the ground: only a step up from the last height,
// or a placement without one, reaches the terraces.
export function arenaFloor(x:number,z:number,y:number,previous?:number){
  if(x< -1052||x> -905||z< -1156||z> -980)return y
  const [u,v]=local(x,z)
  for(const s of stands){
    const up=standRise(s,...standFrame(s,u,v))
    if(up!==undefined&&(previous===undefined||previous>arenaLevel+up-1))return arenaLevel+up
  }
  return y
}

export const masts:Point[]=[[-39.6,-58.4],[39.6,-58.4],[-39.6,58.4],[39.6,58.4]]
/** Raised curved galleries that close the four corners. */
export const galleries=[[1,1],[1,-1],[-1,1],[-1,-1]].map(([su,sv])=>{
  const side=su>0?stands[2]:stands[3],end=sv>0?stands[0]:stands[1]
  const u0=su*38.5+end.shift*(sv>0?1:0),v1=su>0?sv*55:3+sv*50
  const points:Point[]=[]
  for(let k=0;k<=12;k++){
    const t=k/12*Math.PI/2
    points.push([u0+(su*(side.front+11)-u0)*Math.sin(t),v1+(sv*(end.front+13)-v1)*Math.cos(t)])
  }
  return points
})
export const galleryPosts=galleries.flatMap(g=>[g[3],g[6],g[9]])
// The office block behind the west stand: outline from its north end.
export const office:Point[]=[[-63,-27],[-71,-27],[-71,-15.5],[-74.5,-15],[-75.5,-7.5],[-78,-2.6],
  [-78,3.4],[-75.5,8.3],[-74.5,15.8],[-71,16.3],[-71,28],[-63,28]]
export const shelters=[-21,-12,17,29]

export function arenaBarriers(line:(p:Point,q:Point,r:number)=>void,open=true){
  for(const s of stands){
    const at=(a:number,d:number)=>standWorld(s,a,d)
    const steps=aisles(s),end=rowsEnd(s),shut=s.name==='west'?end:s.back
    let from=-s.half
    for(const k of s.stairs){
      const mid=steps[k],foot=mid+.8+flightLength(s)
      line(at(from,0),at(mid-.68,0),.12)
      from=mid+.68
      line(at(mid-.8,-.05),at(mid-.8,-1.5),.08)
      line(at(mid-.8,-1.5),at(foot,-1.5),.08)
    }
    line(at(from,0),at(s.half,0),.12)
    for(const side of [-1,1])line(at(side*s.half,0),at(side*s.half,s.back),.15)
    line(at(-s.half,shut),at(s.half,shut),.2)
    if(shut<s.back)line(at(-s.half,s.back),at(s.half,s.back),.3)
    // Seat blocks are solid between the aisles, except a supporters' end on a match day.
    if(!(open&&s.name==='north'))for(let k=1;k<steps.length;k++){
      const l=steps[k-1]+aisle/2,r=steps[k]-aisle/2,w=(r-l)/2,m=(l+r)/2
      const near=walkway+.25,far=end-.25
      line(at(l+.2,near),at(r-.2,near),.2);line(at(l+.2,far),at(r-.2,far),.2)
      for(const a of [l+.2,r-.2])line(at(a,near),at(a,far),.2)
      line(at(m,near+w-.4),at(m,far-w+.4),w-.3)
    }
    for(let a=-s.half+.6;a<=s.half;a+=columnGap(s))line(at(a,s.back+.8),at(a,s.back+.8),.62)
  }
  office.forEach((p,i)=>i&&line(arenaPoint(...office[i-1]),arenaPoint(...p),.2))
  for(const p of [...masts,...galleryPosts])line(arenaPoint(...p),arenaPoint(...p),.35)
  for(const v of shelters)line(arenaPoint(-41,v-3),arenaPoint(-41,v+3),.7)
  for(const side of [-1,1]){
    const v=side*52.5
    for(const u of [-3.66,3.66])line(arenaPoint(u,v),arenaPoint(u,v+side*1.68),.067)
    line(arenaPoint(-3.66,v+side*1.68),arenaPoint(3.66,v+side*1.68),.05)
  }
}
export const columnGap=(s:Stand)=>(2*s.half-1.2)/Math.round(2*s.half/7)

// Street fence, clockwise from the corner of the two streets. The gaps are the
// gates to the west plaza, to Лобановського and to the south forecourt.
export const arenaFence:Point[][]=[
  [[-1081,-1066],[-1081,-1078.6],[-1041,-1128]],
  [[-1036.8,-1133.2],[-1003,-1174],[-985,-1180.5],[-958,-1172],[-946.5,-1181.5]],
  [[-919,-1180.1],[-863,-1120.1],[-858,-1106],[-866,-1067.5]],
  [[-898.5,-1035],[-897,-1027],[-966,-948]],
  [[-971.5,-951],[-1026.6,-996],[-1043,-1010.5],[-1066.9,-1029],[-1081,-1049.7],[-1081,-1060]],
]
const paved:Point[]=[[-1081,-1078.6],[-1003,-1174],[-985,-1180.5],[-958,-1172],[-946,-1181.5],[-919,-1180.1],[-863,-1120.1],
  [-858,-1106],[-866,-1067.5],[-898.5,-1035],[-897,-1027],[-966,-948],[-1026.6,-996],[-1043,-1010.5],[-1066.9,-1029],[-1081,-1049.7]]

export function withArena(city:City):City{
  if(!city.campuses?.some(c=>c.id===arenaCampus)||city.areas.some(a=>a.id===paving.id))return city
  const details:MapDetail[]=arenaFence.map((p,i)=>({id:'arena/fence'+i,kind:'fence',estimated:true,
    fenceType:'metal_bars',height:2.5,p}))
  return {...city,areas:[...city.areas,pavement,paving],details:[...city.details??[],...details]}
}
// Asphalt. Without public access the parking pass leaves it free of cars.
const paving:Area={id:-95359781,type:'parking',parking:{id:95359781,access:'private',cars:[]},p:paved}
// Tiles between the kerbs of the two streets and the fence.
const pavement:Area={id:-95359782,type:'pedestrian',p:[[-963,-941],[-1057,-1016],[-1097,-1060],[-1052,-1121],[-1009,-1174],
  ...paved.slice(0,2).reverse(),...paved.slice(11).reverse()]}
