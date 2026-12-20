import type {City,Point} from './types.ts'
import type {MapDetail} from './mapDetail.ts'

// The paired carriageways, not the outer footways, frame these railings.
// Endpoints are estimates from the photographed frontages, shortened before
// the crossings and stops. 145 and 178 face the same strip of grass.
const rows:[way:number,id:string,p:Point[]][]=[
  [112577396,'192/rail',[[1058.5,315.7],[1130.9,374.55]]],
  [112577440,'190/rail',[[1219,445.85],[1260.25,479.1],[1304.7,515.4]]],
  [60908465,'145-178/rail',[[1690.2,831.4],[1796.2,919.65]]]
]

export function* sobornyiRails(city:City):Generator<MapDetail>{
  for(const [way,id,p] of rows)if(city.buildings.some(b=>b.id===way))
    yield {id,kind:'fence',fenceType:'railing',height:.94,estimated:true,p}
}
