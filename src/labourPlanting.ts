import type {MapDetail} from './mapDetail.ts'
import type {Point} from './types.ts'

// The 333° and 306° panoramas show the staggered breaks in two clipped
// borders. Offset both from the same surveyed footway (1354158881) so the
// path does not narrow as it bends away from Pivdennoukrainska Street.
const verge=(z:number,d:number):Point=>[590.87-(z-486.92)*.00975+d,z]
function border(side:string,offset:number,height:number,runs:[number,number][]):MapDetail[]{
  return runs.map(([a,b])=>({
    id:'labour/'+side+'-'+a,kind:'fence',fenceType:'hedge',estimated:true,height,
    p:[verge(a,offset),verge(b,offset)]
  }))
}
export const parkHedges:MapDetail[]=[
  ...border('park',-2.3,.82,[
    [456,467],[469,484],[500,512],[514,523],[528.5,533],[547,556],[558,571],
    [577,589],[591,604],[606,615]
  ]),
  ...border('street',2.2,.68,[
    [456,461],[464,472],[474,483],[500,507],[509,513],[516,520],
    [523,527],[534.8,537],[544.8,548],[550,563],[566,571],[578,582],
    [588,592],[594,599],[603,605.8],[610,612]
  ]),
]

// Fitted to the 249° view across the loop benches and the reverse 299°
// view over the tyres. Trunks avoid the sloping shortcut on the north.
export const sportsTrees:Point[]=[
  [561,518],[565,515],[577,517],[584,519],[572,525],[583,528],
  [568,532],[577,534],[584,536],[594.7,542.35],[581,543.2],[582,546.4],[576.6,549.7],
  [586,551],[579.7,555.4],[594,560],[584,562],[570,564],[566,569],
  [574,570],[593.5,584.9],[586,580],[581,585],[574,591],[581,595],[569,598],[582,604]
]
