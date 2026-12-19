import type {Point} from './types.ts'
import type {LowCover} from './treeSurvey.ts'

// This planting plot and its two pale sides recur in the 2009, 2013 and
// 2017 archive. Later neighbouring plots are outside the reconstructed bed.
export const damYards27Bed:Point[]=[[1932.8,839.8],[1941.2,847.2],[1933.2,857.8],[1923.4,849.9]]
export const damYards27Shrubs:LowCover[]=[
  [1928.8,845.1,18,21],[1934.8,847.6,21,26],[1932.1,851.9,19,23],
]

export const damYards27Aprons:Point[][]=[
  [[1916.2,845.7],[1934.4,858.7],[1932.6,861.1],[1914.9,848.3]],
  [[1931.8,859.1],[1944.2,844.7],[1947,847.1],[1934.6,862.2]],
  [[2120,969],[2127,965],[2134,970],[2136,978],[2132,985],[2126,983],[2124,979],[2118,976]],
  [[2135,1008],[2140,1007],[2147,1016],[2148,1023],[2144,1025],[2140,1019]],
]

// Both colour images identify the red roof of the small block at the
// planted court. Its slope uses the existing hipped-roof approximation.
export const damYards27Roofs=new Map([[431631595,0xa64f43]])

const crowns=[
  [1935,911,12,10,2],[1969,868,13,10,0],[1924,923,11,8,2],
  [2139,989,12,10,2],[2097,1042,13,10,2],
] as const

export function damYards27Trees({i,j}:{i:number,j:number}){
  if(i!==15&&i!==16||j<6||j>8)return []
  return crowns.filter(([x,z])=>Math.floor(x/128)===i&&Math.floor(z/128)===j)
}
