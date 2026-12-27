import type {Point} from './types.ts'

// 2DluqKg6tjc at 1:52–1:56. A shaded row runs behind the red swings.
// A second cluster frames the far side of the sandpit and the blue seat.
// Trunks are estimated from sightlines and leave the path to the west open.
export const tunnelTrees:Point[]=[
  [521.7,457.1],[522.8,449.1],[528.4,446.2],[532.3,450.2],
  [537.1,446.7],[540.8,441.3],[545.7,450.5],[546.9,461.2],
  [548.8,464.6],[551.2,460.7],[547.1,467.8],
]

// Low foliage in the gap between the disc and the swing, and behind
// the bench. Keep these separate from shade trees with solid trunks.
export const tunnelShrubs:[number,number,number][]=[
  [533.9,457.7,1.52],[534.5,457.8,1.21],[535.1,458.2,.74],
  [530.4,455.6,.69],[531.3,455.1,.95],[532,454.7,.64],
  [544.7,460.2,1.01],[545.3,460.3,1.59],[546.1,460.6,1.25],
  [546.4,462.2,.86],[547.4,462.9,1.32],[548.1,463.2,.98],
]
