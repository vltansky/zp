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
    {type:'pedestrian',surface:'asphalt',p:[[535,474],[547,474],[546,493],[535,493]]},
    {type:'pedestrian',surface:'asphalt',p:[[550,496],[554,496],[554,504],[549,504]]},
    {type:'pedestrian',surface:'asphalt',p:planeApron},
    // Inferred edge of the restaurant apron adjoining the promenade.
    {type:'pedestrian',surface:'asphalt',p:[[426,249],[426,231],[461,231],[477,237],[486,237],[486,250]]}]}
}

// 2016 panorama from Pivdennoukrainska at 47.845554 and 2DluqKg6tjc at
// 0:24.8. The crosswalk splits the pipe from the tractor. The camera looks
// south towards the red sports panel. Distances are estimated.
export const playSites:Record<'tracks'|'tower'|'swings'|'roundabout'|'pipe'|'ship'|'tunnel'|
  'carousel'|'seesaw'|'singleSwing'|'booth',Point>={
  tracks:[551,500],tower:[551.6,513],swings:[550.1,507],seesaw:[549,510.2],
  pipe:[545,489],ship:[540,479],tunnel:[537,471],singleSwing:[545,484],
  roundabout:[530.5,465],carousel:[534,465],booth:[573,459],
}

// Both the low rail and its collision must turn together on the slope.
export const boothRail:Point[]=Array.from({length:19},(_,i)=>{
  const a=(i-9)*.21
  return [playSites.booth[0]-4.5*Math.cos(a),playSites.booth[1]+6*Math.sin(a)]
})
export const playClearing:Point[]=[
  [528,452],[543,452],[546,455],[546,473],[529,473],[527,465],
]
export function playgroundBarriers(line:(a:Point,b:Point,r:number)=>void){
  equipmentBarriers(line)
  const {tracks,tower,swings,roundabout,pipe,ship,tunnel}=playSites
  const rail=([x,z]:Point,u:number,v:number,end:number,r:number)=>line([x+u,z+v],[x+u,z+end],r)
  rail(tracks,0,-.64,.64,.85)
  rail(tower,0,-1.62,.16,.54)
  rail(tower,.88,-.43,.38,.22)
  for(const side of [-1,1]){
    rail(swings,side*1.69,-.88,.88,.055)
    rail(swings,side*.79,-.05,.13,.31)
  }
  line(roundabout,roundabout,1.55)
  const {carousel,seesaw,singleSwing,booth}=playSites
  line(carousel,carousel,1.17)
  rail(seesaw,0,-1.13,1.13,.26)
  rail(singleSwing,0,-.69,.69,.26)
  for(const side of [-1,1])rail(singleSwing,side*.73,-.64,.64,.058)
  rail(booth,0,-.48,.48,1.33)
  for(let i=1;i<boothRail.length;i++)line(boothRail[i-1],boothRail[i],.13)
  rail(pipe,0,-2.25,2.25,.63)
  rail(ship,0,-1.85,1.85,1)
  line([tunnel[0]-1.98,tunnel[1]],[tunnel[0]+1.98,tunnel[1]],.53)
}

// Keep all shade anchors in the clearing's terrain cell.
export const playTrees:Point[]=[
  [525,454],[524,466],[526,479],[529,488],
  [541,448],[548,457],[564,481],[563,508],
  [567,453],[575,469],[580,462],[580,454],
]
