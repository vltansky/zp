import type {City,Point} from './types.ts'
import type {MapDetail} from './mapDetail.ts'

// The paired carriageways, not the outer footways, frame these railings.
// The August 2016 panoramas show one unbroken fence from the lights at
// Гончаренка to the crossing at площа Маяковського (192 and 190). The ends of
// the other row are estimates from the photographed frontages.
// 145 and 178 face the same strip of grass.
const rows:[way:number,id:string,p:Point[]][]=[
  [112577396,'192/rail',[[1007,273.8],[1058.5,315.7],[1130.9,374.55],[1175,410.2]]],
  [112577440,'190/rail',[[1175,410.2],[1219,445.85],[1260.25,479.1],[1304.7,515.4]]],
  // The trolleybus view shows the end next to the Novytskoho signal.
  // Keep the remaining opening across both halves of the crossing.
  [60908465,'145-178/rail',[[1690.2,831.4],[1805.4,927.35]]]
]

// Yellow panels between Незалежної України and the parking of the covered
// market, on the August 2016 panoramas (docs/places/krytyi-rynok.md). The line
// follows the kerb. The gap keeps the mapped drive open for cars.
const marketHall=91234925
const marketRail:Point[][]=[[[1226.4,114.9],[1264.6,145.3]],[[1277.6,155.7],[1291.6,166.9]]]

export const avenueRails=new Set(rows.map(row=>row[1]))

// Every other kerb stone beside that fence is painted white. Undefined away
// from it. The side towards
// Перемоги is painted all along, the other one only near the two pavilions.
const [start,end]=[rows[0][2][0],rows[1][2].at(-1)!]
const run=Math.hypot(end[0]-start[0],end[1]-start[1])
const du=(end[0]-start[0])/run,dv=(end[1]-start[1])/run
export function whiteKerb(x:number,z:number,n:number){
  if(x<990||x>1320||z<255||z>535)return
  const along=(x-start[0])*du+(z-start[1])*dv,side=(z-start[1])*du-(x-start[0])*dv
  if(along>-3&&along<run+3&&(side>0&&side<3||side<0&&side>-3&&along>185&&along<270))return n%2===0
}

export function* sobornyiRails(city:City):Generator<MapDetail>{
  for(const [way,id,p] of rows)if(city.buildings.some(b=>b.id===way))
    yield {id,kind:'fence',fenceType:'railing',height:.94,estimated:true,p}
  if(city.buildings.some(b=>b.id===marketHall))for(const p of marketRail)
    yield {id:'kryty/rail',kind:'fence',fenceType:'diamond_railing',height:.8,estimated:true,p}
}
