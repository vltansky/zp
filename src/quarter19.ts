import type {Band} from './pavement.ts'

// Surface readings from the open sections of the aerial view. The mapped
// service ways keep their geometry and any explicit OSM surface wins.
export const quarter19Turnouts=new Set([518587600,518587601])

// Short exposed aprons on the courtyard side only. The middle section
// stops at the projecting wing of 159, leaving the wall line untouched.
export const quarter19Aprons:Band[]=[
  {a:[713.8,135.6],b:[732,112.2],width:1.8,ink:'#0013b9'},
  {a:[790.3,164.9],b:[824.5,190.9],width:2.5,ink:'#0013b9'},
  {a:[821.35,228.5],b:[841.4,204.05],width:1.9,ink:'#0013b9'}
]

// Interpolate the short joins where canopies obscure the pavement edges.
export const quarter19Links:Band[]=[
  {a:[720.5,127.0],b:[727.1,134.4],width:1.65,ink:'#0013b9'},
  {a:[807,177.6],b:[804.7,184.3],width:1.8,ink:'#0013b9'},
  {a:[830.8,216.9],b:[824,211.6],width:1.6,ink:'#0013b9'},
  {a:[824,211.6],b:[821,204.5],width:1.6,ink:'#0013b9'}
]

// Only crowns identifiable across the archive and the detailed view are
// candidates. The renderer yields to measured trees and the access strips.
export const quarter19Crowns:[x:number,z:number,height:number,diameter:number][]=[
  [722.6,140.8,8.3,6.4],[749.2,155.87,8.5,6.8],[796.65,185.1,9.2,7.3],
  [817.9,207.95,9.4,6.9],[829.3,221.6,7.3,5.9],
  [795,198,10.8,8.7],[805,217,10,8.3],[744,293,9.4,7.7]
]

export const pivdennoukrainska11=162939763
export const piv11Bays=16
// The two 2016 views distinguish a broad stepped landing from the
// narrower doorway. The window rhythm fixes approximate offsets.
export const piv11Doors=[
  {edge:0,center:3.5/piv11Bays,width:3.07,landing:1.04,count:4,rise:0,flare:0},
  {edge:0,center:5.5/piv11Bays,width:1.65,landing:.69,count:1,rise:0,flare:0},
]

export const piv11LandingWalk:Band[]=[
  {a:[616.72,239],b:[616.62,253],width:3.15,ink:'#1025a3'},
]

// The 2016 panorama shows three bowls on the same line. Fit their
// relative spacing along the pedestrian edge without moving the walk.
export const myru18Planters:[number,number][]=[[795.38,289.27],[797.09,287.14],[798.72,285.1]]

export const myru18PlanterWalk:Band[]=[
  {a:[794.61,290.24],b:[799.45,284.24],width:2.55,ink:'#09289e'},
]
