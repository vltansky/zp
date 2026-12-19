import type {City,Point} from './types.ts'

// The abandoned «Россия» restaurant, OSM 469896875 (building=ruins,
// abandoned=yes, 3 levels, outline v2 of 26.04.2020). The data import
// drops ruins, so restore the shell here. Closed since 1992; the empty
// building stood through 2014–2016. No name or signage is drawn.
const restaurantShell={id:469896875,levels:3,p:[
  [418.51,248.78],[418,287.43],[443.2,287.77],[443.08,297.28],
  [476.18,297.72],[476.3,288.63],[479.55,288.68],[480.07,249.59],
] as Point[]}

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
const planeApron:Point[]=[along(-21,-21),along(21,-21),along(21,21),along(-21,21)]

export function planeBarriers(line:(a:Point,b:Point,r:number)=>void){
  line(along(-15.5,0),along(16.5,0),1.75)
  for(const side of [-1,1]){
    line(along(1.2,side*2),along(-1.6,side*18.4),1.1)
    // The boarding ramps stand against the left side, as in the photos.
    if(side<0)for(const u of [8.5,-10.5])line(along(u,-2.6),along(u,-5.6),.75)
  }
}

export function withLabourParkMemory(city:City):City{
  // Both sit on the park's main walk, OSM 87175745.
  if(city.buildings.some(b=>b.id===restaurantShell.id)||!city.roads.some(r=>r.id===87175745))return city
  return {...city,
    buildings:[...city.buildings,{id:restaurantShell.id,p:restaurantShell.p,type:'commercial',levels:restaurantShell.levels}],
    areas:[...city.areas,{type:'pedestrian',surface:'asphalt',p:planeApron}]}
}
