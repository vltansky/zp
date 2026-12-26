import {equipmentBarriers} from './labourRecreationPlan.ts'
import {gardenRing,upperCourt,promenadeLane,labourAxis} from './labourParkPlan.ts'
import type {City,Point} from './types.ts'

// The Ил-18 stood in the park from June 1979 until it was scrapped in the
// late 1990s (ZaBor, 17.02.2021). Its spot is not recorded: it is placed
// at the Перемоги end of the main walk, from the owner's memory and the
// eyewitness who saw the fuselage brought along Перемоги. A memory layer,
// older than the rest of the scene. Notes: docs/places/labour-fortress.md
export const ilyushin={p:[466,839] as Point,yaw:2.46,length:35.9,span:37.4}

const along=(u:number,v:number):Point=>{
  const c=Math.cos(ilyushin.yaw),s=Math.sin(ilyushin.yaw)
  return [ilyushin.p[0]+u*c+v*s,ilyushin.p[1]-u*s+v*c]
}
/** No tree may grow through the fuselage or the wings. */
export function planeClear(x:number,z:number){
  const dx=x-ilyushin.p[0],dz=z-ilyushin.p[1]
  if(Math.abs(dx)>26||Math.abs(dz)>26)return false
  const c=Math.cos(ilyushin.yaw),s=Math.sin(ilyushin.yaw),u=dx*c-dz*s,v=dx*s+dz*c
  return Math.abs(u)<21&&Math.abs(v)<5||u> -4&&u<7&&Math.abs(v)<22
}
// The photos show the aircraft on a grey asphalt apron.
export const planeApron:Point[]=[along(-21,-21),along(21,-21),along(21,21),along(-21,21)]

export function planeBarriers(line:(a:Point,b:Point,r:number)=>void){
  line(along(-15.5,0),along(16.5,0),1.75)
  for(const side of [-1,1]){
    line(along(1.2,side*2),along(.3,side*18.4),1.1)
  }
  for(const [u,v,r] of [[13.5,8.6,1],[16.2,7.4,.6],[18.4,8,.55],[17.3,-9.4,.75]])line(along(u,v),along(u,v),r)
}

// The abandoned «Россия» restaurant (OSM 469896875) now comes from the
// import with its reviewed 2014–2016 state (data/ruins.json): commercial,
// 3 storeys, abandoned, so it carries no name or sign.
export function withLabourParkMemory(city:City):City{
  // The apron sits on the park's main walk, OSM 87175745.
  if(!city.roads.some(r=>r.id===labourAxis))return city
  return {...city,roads:city.roads.map(promenadeLane),areas:[...city.areas,
    {type:'pedestrian',surface:'paving_stones',use:'footway',p:upperCourt,holes:[gardenRing]},
    {type:'playground',surface:'ground',p:playClearing},
    {type:'pedestrian',surface:'asphalt',p:planeApron},
    // Inferred edge of the restaurant apron adjoining the promenade.
    {type:'pedestrian',surface:'asphalt',p:[[426,249],[426,231],[461,231],[477,237],[486,237],[486,250]]}]}
}

// Four family photographs, 2010. Looking through the machine towards
// the tower puts the swings on the right. Compass bearing is inferred.
// #175 rules out the aircraft apron. The opening photos put workout bars
// on the pale court, with the older play area uphill between it and the fort.
// The relative spacing comes from family photos, the exact clearing is estimated.
export const playSites:Record<'tracks'|'tower'|'swings'|'roundabout',Point>={
  tracks:[540,463],tower:[541,457],swings:[546,458],roundabout:[535,459],
}
export const playClearing:Point[]=[
  [532,451.5],[534,450.5],[545,450.5],[549,454],[550.5,458],[550.8,464.5],
  [549,466.5],[535,466.5],[532.8,464],
]
export function playgroundBarriers(line:(a:Point,b:Point,r:number)=>void){
  equipmentBarriers(line)
  const {tracks,tower,swings,roundabout}=playSites
  const rail=([x,z]:Point,u:number,v:number,end:number,r:number)=>line([x+u,z+v],[x+u,z+end],r)
  rail(tracks,0,-.64,.64,.79)
  rail(tower,0,-.16,1.62,.54)
  rail(tower,-.88,-.38,.43,.22)
  for(const side of [-1,1]){
    rail(swings,side*1.69,-.88,.88,.055)
    rail(swings,side*.79,-.05,.13,.31)
  }
  line(roundabout,roundabout,1.12)
}

// Inferred positions on the edge of the family clearing.
export const playTrees:Point[]=[
  [528,454],[528.4,462],[527.6,470],[535,443.6],
  [541,443.2],[547.4,446],[558,457],[557.8,465],
]
