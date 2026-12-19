import {size} from './grid.ts'
import type {Point} from './types.ts'

// Asphalt is visible in both dated views. Its boundary is estimated from
// the building recess and ends before the lawn. This is a visual mask.
export const damYardsAsphalt:Point[]=[
  [-1068.6,-1477.8],[-1049.2,-1499.4],[-1040.2,-1494.6],
  [-1033.8,-1489.1],[-1051.4,-1466.9],[-1058.3,-1469.5]
]

// The light open court is visible in the 2009, 2013 and 2017 imagery.
// The perimeter is approximate and the soft edge represents wear.
export const damYardsSchoolCourt:Point[]=[
  [-1190,-1295],[-1179,-1307],[-1165,-1299],[-1156,-1290],
  [-1164,-1281],[-1162,-1270],[-1177,-1252],[-1186,-1267],[-1190,-1281]
]

// Match persistent groups in the two summer aerial frames. Trunks are
// estimated and use the existing street-tree placement and collision rules.
const southWestTrees=[
  [-1138,-1357,11,9,0],
  [-1020,-1273,12,10,2],
  [-1013,-1251,11,9,0],
  [-1032,-1251,12,10,2],
  [-1054,-1211,11,9,2],
  [-1098,-1168,10,8,0],
] as const
export function damYards02Trees({i,j}:{i:number,j:number}){
  if(i< -9||i> -8||j< -11||j> -10)return []
  return southWestTrees.filter(([x,z])=>Math.floor(x/size)===i&&Math.floor(z/size)===j)
}

export const damYardsWing=162960849
export const damYardsEntryEdge=8

// The door occupies bay 3 of the existing rear elevation. Use its renderer
// spacing so the stair stays on the same axis as the previous flat threshold.
export function damYardsStair(length:number){
  return {edge:damYardsEntryEdge,center:2.5/Math.floor(length/3.44),width:2.18,landing:.74,count:2,rise:.42}
}

// The reference shows the fronts and eaves but gives no reliable depth.
// Use shallow bodies with overhangs, leaving the central approach open.
export function damYardsWings(length:number,door:number){
  return [
    {a:Math.max(.24,door-8.05),b:door-1.47,depth:.98},
    {a:door+1.47,b:Math.min(length-.29,door+7.38),depth:1.16}
  ].filter(({a,b})=>b-a>1)
}

// Both photographs place attachments on the solid piers. Lay them out
// between the same window bays the facade generator uses on this wing.
export function damYardsServices(length:number){
  const span=length/Math.floor(length/3.44)
  const door=damYardsStair(length).center*length
  return {
    duct:{u:door-1.86,width:.81},
    drains:[{u:4*span+.09,width:.26},{u:6*span+.10,width:.26}],
    condensers:[
      {u:span-.44,width:.81,height:3.14},
      {u:span-.44,width:.81,height:3.93},
      {u:3*span+.04,width:.81,height:3.31},
      {u:3*span+.04,width:.81,height:4.12},
      {u:5*span-.15,width:.81,height:6.91}
    ],
    ladder:{u:length-.62,width:.54}
  }
}

export const damYards232Id=163552839

// The recessed long rear wall is source edge 5. The sculptural group on
// the opposite street edge is shared geometry seen from both sides.
export function damYards232Rear(id:number,edge:number,length:number){
  if(id!==damYards232Id||edge!==5)return
  const center=length/2,pitch=length/Math.floor(length/3.44)
  return {
    center,pitch,
    oculi:[center-pitch*1.91,center+pitch*1.91],
    windows:[center-pitch*.5,center+pitch*.5],
    base:(top:number,rise:number)=>top-rise,
    replaces:(u:number)=>Math.abs(u-center)<pitch*2.63
  }
}
