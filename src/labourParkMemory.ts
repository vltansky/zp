import {parkHedges} from './labourPlanting.ts'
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
  // Leave a soil pocket around the shoot at the wheel rather than
  // allowing paving to run through the stem.
  const [x,z]=playSites.pipe
  const pocket:Point[]=[[x+.56,z+.16],[x+1.42,z+.23],[x+1.32,z+1.14],[x+.53,z+1.02]]
  return {...city,details:[...city.details??[],...parkHedges],roads:city.roads.map(promenadeLane),areas:[...city.areas,
    {type:'pedestrian',surface:'paving_stones',use:'footway',p:upperCourt,holes:[gardenRing]},
    {type:'playground',surface:'ground',p:playClearing},
    // At 0:59 the hull sits on hard ground beside the grass. The margin
    // is estimated along the 301 degree view, separate from the cannon.
    {type:'pedestrian',surface:'asphalt',p:[[547.3,474.3],[549.15,466],[549,461.4],[552.9,461.4],[552,470],[549,476.4]]},
    // Pale worn ground connects the turntables, swings and tube at 1:52.
    // Leave irregular grass margins against the bushes and approach.
    {type:'sand',p:[[527,464],[529,462],[534,463],[538,461],[543,462],[544,465],[542,469],
      [541,472.6],[537,472.2],[534,472.8],[532,469],[531,466.6],[528,466]]},
    {type:'pedestrian',surface:'asphalt',p:[[535,473],[547,474],[554,482],[555,492],[535,493]],holes:[pocket]},
    {type:'pedestrian',surface:'asphalt',p:[[545,491],[556,490],[556,505],[551,504],[545,500]]},
    {type:'pedestrian',surface:'asphalt',p:planeApron},
    // Inferred edge of the restaurant apron adjoining the promenade.
    {type:'pedestrian',surface:'asphalt',p:[[426,249],[426,231],[461,231],[477,237],[486,237],[486,250]]}]}
}

// 2016 panorama from Pivdennoukrainska at 47.845554 and 2DluqKg6tjc at
// 0:24.8. The crosswalk splits the pipe from the tractor. The camera looks
// south towards the red sports panel. Distances are estimated.
export const playSites:Record<'tracks'|'tower'|'swings'|'roundabout'|'pipe'|'ship'|'tunnel'|
  'carousel'|'seesaw'|'singleSwing'|'booth'|'pyramid'|'climber'|'shortTunnel'|'notice',Point>={
  // Bearings from Pivdennoukrainska fix the order. Depth is estimated from the video.
  pyramid:[524.8,449.6],climber:[531.1,446.1],shortTunnel:[530.2,444.3],
  notice:[530.6,470.4],
  tracks:[551.1,495.55],tower:[552.05,511.5],swings:[551.65,503.16],seesaw:[548.7,507.2],
  pipe:[545,485],ship:[550.4,464.4],tunnel:[537,471],singleSwing:[554.25,482.6],
  roundabout:[528.6,464.4],carousel:[532,465.15],booth:[573,459],
}

// Both the low rail and its collision must turn together on the slope.
export const boothRail:Point[]=Array.from({length:19},(_,i)=>{
  const a=(i-9)*.21
  return [playSites.booth[0]-4.5*Math.cos(a),playSites.booth[1]+6*Math.sin(a)]
})
export const playClearing:Point[]=[
  [528,452],[543,452],[546,455],[546,473],[529,473],[526.7,464],
]
// The November video shows the two animals on worn grass at the fork.
// Their position within the clearing is inferred from the footpaths.
export const giraffeCentre:Point=[548.1,430.3]
export const giraffeYaw=-.94

export function playgroundBarriers(line:import('./playClimb.ts').PlayLine){
  equipmentBarriers(line)
  const [gx,gz]=giraffeCentre
  const dx=.36*Math.sin(giraffeYaw),dz=.36*Math.cos(giraffeYaw)
  line([gx-dx,gz-dz],[gx+dx,gz+dz],.72)
  const {tracks,tower,swings,roundabout,pipe,ship,tunnel}=playSites
  const rail=([x,z]:Point,u:number,v:number,end:number,r:number,top?:import('./playClimb.ts').PlayTop)=>line([x+u,z+v],[x+u,z+end],r,top)
  const {pyramid,climber,shortTunnel,notice}=playSites
  line(pyramid,pyramid,1.04,1.8)
  line(climber,climber,.84,1.45)
  line(notice,notice,.13)
  const [tx,tz]=shortTunnel
  line([tx-.92,tz-.34],[tx+.92,tz+.34],.59,1.09)
  rail(tracks,0,-.64,.64,.85,(x,z)=>Math.abs(x-tracks[0])>.48?.84:z>tracks[1]+.42?1.31:1.255)
  rail(tower,0,-1.62,.16,.54,(x,z)=>z<tower[1]-.64?Math.max(.23,1.15+(z-tower[1]+.56)*.72):3.4-1.15*Math.abs(x-tower[0]))
  rail(tower,.88,-.43,.38,.22,2.49)
  for(const side of [-1,1]){
    rail(swings,side*1.69,-.88,.88,.055)
    rail(swings,side*.79,-.05,.13,.31)
  }
  line(roundabout,roundabout,1.55)
  const {carousel,seesaw,singleSwing,booth}=playSites
  line(carousel,carousel,1.17)
  rail(seesaw,0,-1.13,1.13,.26)
  const [u,v]=singleSwing
  line([u-.29,v],[u+.29,v],.26)
  for(const side of [-1,1])line([u-.71,v+side*.74],[u+.71,v+side*.74],.055)
  rail(booth,0,-.48,.48,1.33,2.99)
  for(let i=1;i<boothRail.length;i++)line(boothRail[i-1],boothRail[i],.13)
  rail(pipe,0,-2.25,2.25,.63,(_,z)=>1.73+.46*(z-pipe[1]))
  rail(ship,0,-1.85,1.85,1,(x,z)=>Math.hypot(x-ship[0],z-ship[1])<.61?2.25:.28)
  line([tunnel[0]-3.8,tunnel[1]],[tunnel[0]+3.8,tunnel[1]],.59,1.09)
}

// Keep all shade anchors in the clearing's terrain cell.
export const playTrees:Point[]=[
  [525,454],[524,466],[526,479],[529,488],
  [541,448],[548,457],[564,481],[563,508],
  [567,453],[575,469],[580,462],[580,454],
  // 273° from the street. Three trunks line the left edge of the path.
  [581.1,496.53],[574,496.3],[565,495.99],
  [586,475],[580,482],[570,483.7],[559,477],[558,465],[586,504],
  // The 260° pair flanks the seesaw. Beyond the hard surface, the
  // second row shades the tractor and pipe without closing the crossing.
  [565.5,502.1],[568.6,500.4],[559.7,501.7],[562.1,486.4],
  [523.7,485.5],[533.4,483.7],[532.6,489.4],[523.4,497.5],
  [529.3,499.1],[534,496.9],[538.5,500.6],[543.6,498.3],
  [532.5,508.2],[541.2,507.7],[543.6,510.8],
]
