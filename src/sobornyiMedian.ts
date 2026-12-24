import type {City,Point} from './types.ts'
import type {MapDetail} from './mapDetail.ts'

// The paired carriageways, not the outer footways, frame these railings.
// Endpoints are estimates from the photographed frontages, shortened before
// the crossings and stops. 145 and 178 face the same strip of grass.
const rows:[way:number,id:string,p:Point[]][]=[
  [112577396,'192/rail',[[1058.5,315.7],[1130.9,374.55]]],
  [112577440,'190/rail',[[1219,445.85],[1260.25,479.1],[1304.7,515.4]]],
  // The trolleybus view shows the end next to the Novytskoho signal.
  // Keep the remaining opening across both halves of the crossing.
  [60908465,'145-178/rail',[[1690.2,831.4],[1805.4,927.35]]]
]

// Yellow panels between Незалежної України and the parking of the covered
// market, on the August 2016 panoramas (docs/places/krytyi-rynok.md). The line
// follows the kerb. The gap keeps the mapped drive open for cars.
const marketHall=91234925
const marketRail:Point[][]=[[[1226.4,114.9],[1264.6,145.3]],[[1277.6,155.7],[1291.6,166.9]]]

export function* sobornyiRails(city:City):Generator<MapDetail>{
  for(const [way,id,p] of rows)if(city.buildings.some(b=>b.id===way))
    yield {id,kind:'fence',fenceType:'railing',height:.94,estimated:true,p}
  if(city.buildings.some(b=>b.id===marketHall))for(const p of marketRail)
    yield {id:'kryty/rail',kind:'fence',fenceType:'diamond_railing',height:.8,estimated:true,p}
}
