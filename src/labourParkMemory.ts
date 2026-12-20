import {gardenRing,upperCourt,promenadeLane,labourAxis} from './labourParkPlan.ts'
import type {City,Point} from './types.ts'

// The Ил-18 stood in the park from June 1979 until it was scrapped in the
// late 1990s (ZaBor, 17.02.2021). Its spot is not recorded: it is placed
// at the Перемоги end of the main walk, from the owner's memory and the
// eyewitness who saw the fuselage brought along Перемоги. A memory layer,
// older than the rest of the scene. Notes: docs/places/labour-fortress.md
export const ilyushin={p:[470,839] as Point,yaw:2.094,length:35.9,span:37.4}

const along=(u:number,v:number):Point=>{
  const c=Math.cos(ilyushin.yaw),s=Math.sin(ilyushin.yaw)
  return [ilyushin.p[0]+u*c+v*s,ilyushin.p[1]-u*s+v*c]
}
// The photos show the aircraft on a grey asphalt apron.
export const planeApron:Point[]=[along(-21,-21),along(21,-21),along(21,21),along(-21,21)]

export function planeBarriers(line:(a:Point,b:Point,r:number)=>void){
  line(along(-15.5,0),along(16.5,0),1.75)
  for(const side of [-1,1]){
    line(along(1.2,side*2),along(-1.6,side*18.4),1.1)
    // The boarding ramps stand against the left side, as in the photos.
    if(side<0)for(const u of [8.5,-10.5])line(along(u,-2.6),along(u,-5.6),.75)
  }
}

// The abandoned «Россия» restaurant (OSM 469896875) now comes from the
// import with its reviewed 2014–2016 state (data/ruins.json): commercial,
// 3 storeys, abandoned, so it carries no name or sign.
export function withLabourParkMemory(city:City):City{
  // The apron sits on the park's main walk, OSM 87175745.
  if(!city.roads.some(r=>r.id===labourAxis))return city
  return {...city,roads:city.roads.map(promenadeLane),areas:[...city.areas,
    {type:'pedestrian',surface:'paving_stones',use:'footway',p:upperCourt,holes:[gardenRing]},
    {type:'pedestrian',surface:'asphalt',p:planeApron}]}
}
