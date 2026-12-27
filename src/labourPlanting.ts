import type {MapDetail} from './mapDetail.ts'
import type {Point} from './types.ts'

// These trunks appear behind the slide in the 0:26 footage, on the
// adjacent terrain page south of the tractor.
export const tractorTrees:Point[]=[
  [535.2,514.3],[541.9,516.5],[548.8,518.4],[537.6,522.3],[550,527]
]
// In the 306° view the near leaves overlap the right edge. A lower
// shoot lies in the fork of the three trunks on the 273° view.
export const tractorShrubs:[number,number,number][]=[
  [594.8,530.5,3.78],[594.6,529.1,2.85],[594,498.9,3.4],
  [565.6,496.75,1.35],[565.1,501.85,3.7],[570.5,504.5,2.5],
  [539,501.6,1.68],[533.5,483.2,1.95]
]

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
    [456,461],[464,472],[474,483],[501.2,507],[509,513],[516,520],
    [523,527],[534.8,537],[544.8,548],[550,563],[566,571],[578,582],
    [588,592],[594,599],[603,605.8],[610,612]
  ]),
]

// Screen positions of the trunks come from 249°, 261° and the reverse 299°.
// The same gap between two near trunks must expose the press and the incline.
export const sportsTrees:Point[]=[
  [561,518],[565,515],[577,517],[584,519],[572,525],[583,528],
  [568,532],[577,534],[584,536],[594.7,542.35],[581,542.3],[582,546.4],[576.6,549.7],
  [586,551],[579.7,555.4],[594,560],[584,562],[570,564],[566,569],
  [574,570],[594.8,585.44],[586,580],[581,585],[574,591],[581,595],[569,598],[582,604],
  [596.28,542.01],[585.8,545.18],[578.9,546.7],[573.4,545.58],[584.6,540.15],
  [594.5,588.51],[578.2,583.8],[586.1,535.2],[577,530.7],
  // The second row belongs behind the courts and below the higher walk.
  // These depths are interpolated, since the distant trunks overlap.
  [514,519],[525,523],[531,520],[536,527],[532,533],[524,530],
  [540,539],[535,545],[527,549],[538,553],[532,558],[539,563],
  [531,566],[536,571],[541,534.8],[546,540],[551.5,538],[556,542],
  [574.3,580.8]
]

export const sportsShrubs:[number,number,number][]=[
  // A tall centre with lower shoots on either side leaves the final pair
  // of loop seats visible through the gap in the 273° view.
  [585.1,538.9,3.18],[585.7,537.1,1.37],[585.3,535.85,1.96],
  [585.7,539.92,1.54],[584,539.1,2.8],[586.22,538.82,1.31],
  [586.15,535.3,1.53],[584.54,536.15,1.47],[586.02,540.56,.92],
  [577.3,545.18,2.25],[574.2,548.2,1.22],
  // The near leaves obscure the striped blocks from the second camera.
  [594.34,587.97,2.54],[595.25,588.79,1.68],[593.86,587.31,1.74],
  [580.2,580,2.5],[578,582.1,1.25],[583.6,579.4,1.84],
  [537.5,539.95,1.96],[531.9,550.85,2.41],[541.4,560.1,1.82],
  [532.8,565.03,2.09],[527.8,551.5,2.24],[553.86,538.04,2.04]
]
