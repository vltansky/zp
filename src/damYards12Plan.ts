import type {Point} from './types.ts'

// The two summer frames show a broad path by No. 2, a continuous skirt
// at the door side of No. 3, and a small approach surface by No. 4.
export const damYards12Aprons:Point[][]=[
  [[-488,-696],[-482,-704],[-474,-712],[-469,-720],[-461,-728],
    [-452,-738],[-443,-748],[-439,-749],[-439,-744],[-447,-733],
    [-457,-724],[-463,-716],[-471,-709],[-478,-699],[-483,-695]],
  [[-455.4,-669.4],[-407.8,-726],[-403.7,-723.6],[-448.6,-667.9],
    [-453.2,-664.8],[-456.6,-666.7]],
  [[-401,-684],[-396,-688],[-391,-686],[-388,-681],[-390,-676],[-395,-675],[-399,-678]],
]

// The red roof recurs on both colour frames. Its existing profile still
// owns the skyline where the archive does not resolve the pitch.
export const damYards12RoofTints=new Map([[163559953,0x995344]])

const crowns=[
  [-436,-726,12,10,2],[-423,-688,13,10,0],
  [-373,-681,12,10,2],[-357,-761,10,8,0],
] as const

// Keep the restored groups inside the 12 SW courtyards. The neighbouring
// No. 175 yard is outside the authored aprons and tree positions.
export function damYards12Trees({i,j}:{i:number,j:number}){
  if(j!==-6||(i!==-4&&i!==-3))return []
  return crowns.filter(([x])=>Math.floor(x/128)===i)
}
