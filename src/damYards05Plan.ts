import type {LowCover} from './treeSurvey.ts'
import type {Point} from './types.ts'

export const longCourtBlock=901653409
export const southCourtBlock=901653411

// The oblique photos show one row on the terracotta-roofed hall and
// two on the short grey block. The roof levels themselves are estimates.
export const damYards05Mass=new Map<number,[levels:number,rise:number,wall:number]>([
  [longCourtBlock,[1,3.6,0xd2c8b5]],
  [southCourtBlock,[2,2.92,0xb6b4a5]],
])

// Aerial views establish two separate planting islands. The 2015 ground
// shot shows leafy vegetation nearby, with the individual plants unseen.
export const damYards05Shrubs:LowCover[]=[
  [-947.3,-1193.4,21,23],[-946.5,-1192.3,15,18],
  [-930.8,-1200.7,18,22],[-930.1,-1201.8,15,17],
]

// Keep the pale areas immediately beside the two roofs. The wider open
// background has other uses and its edge is hidden by shadows and crowns.
export const damYards05Aprons:Point[][]=[
  [[-923.8,-1160.1],[-870.5,-1120.1],[-872.5,-1118.4],[-921.9,-1155.5]],
  [[-891.8,-1032.8],[-867.4,-1064.5],[-857,-1055.1],[-876.7,-1028.1]],
]
