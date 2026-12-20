import {longCourtBlock,southCourtBlock} from './damYards05Plan.ts'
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

export const damYardsMainWing=162775557
export const damYardsMainRearEdge=3
// Passport photo 5.7 shows two arches beyond the pair already placed
// from MTM. Fit all four to distinct bays on the original wall edge.
export function damYardsMainDoors(length:number,bays:number){
  return [.24,.52,.73,.91].map(fraction=>(Math.floor(fraction*bays)+.5)*length/bays)
}

export const damYardsWing=162960849
export const damYardsEntryEdge=8

// The door occupies bay 3 of the existing rear elevation. Use its renderer
// spacing so the stair stays on the same axis as the previous flat threshold.
export function damYardsStair(length:number){
  return {edge:damYardsEntryEdge,center:2.5/Math.floor(length/3.44),width:2.18,landing:.74,count:2,rise:.42}
}

// At 1:12 and 1:48 the second door and the original portal are visible
// in the same facade. Estimate their separation on that one mapped edge.
export const damYardsSideCanopy={posts:[-1.32,3.08],depth:2.68,foot:.36}
export function damYardsSideStair(length:number){
  const center=damYardsStair(length).center+7.56/length
  return {edge:damYardsEntryEdge,center,width:1.93,landing:1.06,count:3,rise:.45}
}

// The reference shows the fronts and eaves but gives no reliable depth.
// Use shallow bodies with overhangs, leaving the central approach open.
export function damYardsWings(length:number,door:number){
  return [
    {a:Math.max(.24,door-8.05),b:door-1.47,depth:.98},
    {a:door+1.47,b:Math.min(length-.29,door+5.93),depth:1.16}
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


export const damYardsLobanovskohoCourt:{
  apron:Point[]
  wallWalk:Point[]
  islands:{center:Point;axes:Point;angle:number}[]
}={
  // Two planted islands remain visible between the light surfaces in the
  // 2013 summer image. Use a soft edge where the material cannot be read.
  apron:[[-960,-1190],[-947,-1209],[-938,-1215],[-926,-1209],[-921,-1197],
    [-928,-1188],[-944,-1181],[-955,-1183]],
  // Shown against the wall during the 2015 interview. Extend it only
  // within the rear elevation and keep the existing game entrance.
  wallWalk:[[-971.1,-1184.6],[-938.9,-1223.6],[-937.7,-1222.6],[-969.9,-1183.6]],
  islands:[
    {center:[-946,-1193],axes:[4.4,3.5],angle:-.89},
    {center:[-930,-1200.5],axes:[4,3],angle:-.79},
  ]
}

const lobanovskoho19Finish={wall:0xb5a087,base:0x8f7e69}
export function damYards19Finish(id:number,edge:number){
  if(id===163553733&&edge===2)return lobanovskoho19Finish
}

export const damYards05Roofs=new Map([
  [901653408,0x546b98],
  [longCourtBlock,0x95684d],
  [southCourtBlock,0x707576],
  [901653410,0x514643],
])

// Crown groups recur on both summer images. Use ordinary tree instances
// and keep the inferred trunks outside the already modelled circulation.
const southWest05Trees=[
  [-892,-1185,12,9,0],
  [-878,-1161,12,10,2],
  [-856,-1146,11,9,0],
  [-839,-1095,12,10,2],
  [-814,-1107,11,9,0],
] as const
export function damYards05Trees({i,j}:{i:number,j:number}){
  if(i!==-7||(j!==-9&&j!==-10))return []
  return southWest05Trees.filter(([,z])=>Math.floor(z/size)===j)
}

// Both summer frames show pale ground in the two academy courts. A
// lighter band follows the long inner wall. Materials and edges are estimated.
export const damYards226Courts:{
  north:Point[]
  south:Point[]
  band:Point[]
}={
  north:[[-551,-1272],[-535,-1260],[-531,-1250],[-539,-1246],[-547,-1251],
    [-556,-1255],[-562,-1250],[-566,-1253]],
  south:[[-613,-1190],[-603,-1182],[-595,-1186],[-590,-1196],[-597,-1202],[-605,-1200]],
  band:[[-549,-1271],[-613,-1190],[-608,-1186],[-543,-1267]]
}

// The light apron ends at the hall's rear corners in both summer frames.
// The southwest courtyard has a small break in the otherwise dense canopy.
export const damYardsGlinkaApron:Point[]=[
  [-758.1,-1047.0],[-726.8,-1021.7],[-730.0,-1016.2],[-735.6,-1017.3],
  [-755.9,-1035.1],[-764.4,-1039.3],[-764.4,-1043.6]
]
export const damYards183aClearing:Point[]=[
  [-818,-952],[-813,-954],[-806,-952],[-799,-947],[-800,-941],
  [-807,-939],[-814,-943],[-818,-948]
]

// Recover the largest persistent groups, keeping inferred trunks outside
// the existing paths and using the same placement on both near detail levels.
const southWest07Trees=[
  [-793,-1002,12,10,2],
  [-779,-993,14,11,0],
  [-769,-986,13,10,2],
  [-786,-968,12,9,0],
  [-867,-915,12,10,2],
  [-853,-911,11,9,0],
  [-832,-910,13,10,2],
] as const
export function damYards07Trees({i,j}:{i:number,j:number}){
  return i===-7&&j===-8?southWest07Trees:[]
}

// The summer frames show a flared pale shoulder where the rear lane bends
// and a partly worn edge to the central lawn. The textures imply no new lane.
export const damYards09Apron:Point[]=[
  [-469,-979],[-466,-979],[-458.3,-973.2],[-452.8,-966.9],[-450.9,-961.8],
  [-454.1,-959.8],[-457.2,-966.5],[-462.3,-970.3],[-466.2,-975.9],
]
export const damYards09Wear:Point[]=[
  [-484,-1085],[-480,-1087],[-473,-1084],[-465,-1079],[-461,-1073],
  [-452,-1070],[-449,-1066],[-455,-1061],[-465,-1063],[-473,-1071],[-481,-1076],
]

// The archive locates canopy groups. Stem positions and forms are estimated
// within those groups and stay clear of the existing courtyard approaches.
const damYards09Crowns=[
  [-538,-1090,12,10,2],[-524,-1104,11,9,0],[-514,-1115,13,10,2],
  [-482,-1095,12,10,2],[-471,-1095,12,10,0],[-400,-1080,11,9,2],
  [-468,-1183,13,10,0],[-458,-1179,12,10,2],[-427,-1158,11,9,2],
  [-436,-985,11,9,2],
] as const

export function damYards09Trees({i,j}:{i:number,j:number}){
  if(i< -5||i> -4||j< -10||j> -8)return []
  return damYards09Crowns.filter(([x,z])=>Math.floor(x/128)===i&&Math.floor(z/128)===j)
}
