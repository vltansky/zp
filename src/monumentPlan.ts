import {stele,fittings,squarePoint} from './places/scenery/metalurhivPlan.ts'
import {excludedMonuments} from './genericMonumentPlan.ts'
import type {Point} from './types.ts'

type Form='orikhiv'|'khmelnytsky'|'trio'|'champion'|'mourning'|'winter'|'voliStone'|'eternalBowl'|'memoryFrames'|'metalTree'|'university'|'liquidator'|'paratroop'|'borderGuard'|'kombat'|'friendship'|'nativity'|'industry'|'prince'|'steel'|'aviators'|'ladle'|'holodomor'|'bust'|'obelisk'|'stele'|'cross'|'egg'|'stone'
interface Monument {node:number|'commons:Cosmic_Street_in_Zaporizhia'|'maps:11f333p1l0';p:Point;form:Form;yaw:number;width:number;depth:number}

// The OSM node fixes the centre. The estimated lower step sets both the
// rendered footprint and the collision capsule, independent of streaming.
const bespokeMonuments:Monument[]=[
  // Object coordinates, not the camera marker. docs/places/orikhiv-stele.md
  {node:'commons:Cosmic_Street_in_Zaporizhia',p:[9427.79,7115.52],form:'orikhiv',yaw:1.34,width:3.2,depth:2.8},
  // The weightlifter is a separate Maps marker, absent from the OSM extract.
  {node:'maps:11f333p1l0',p:[576.94,-12.14],form:'champion',yaw:2.37,width:3.66,depth:2.84},
  {node:1013655370,p:[532.38,1.69],form:'trio',yaw:2.45,width:10.4,depth:3.84},
  {node:1026369794,p:[-2418.05,-2822.22],form:'mourning',yaw:.66,width:5,depth:4.42},
  {node:8277401252,p:[-2415.45,-2618.96],form:'winter',yaw:.72,width:2.78,depth:2.43},
  {node:7445073314,p:[4950.68,3778.16],form:'voliStone',yaw:2.27,width:4.44,depth:4.44},
  {node:7445073313,p:[4960.01,3770.29],form:'eternalBowl',yaw:2.27,width:4.86,depth:4.86},
  {node:6514842637,p:[-1258.14,-1196.97],form:'memoryFrames',yaw:.74,width:2.67,depth:.25},
  {node:12311685268,p:[-1238.87,-1177.93],form:'metalTree',yaw:0,width:2.28,depth:2.28},
  {node:1509757717,p:[5002.45,3560.54],form:'university',yaw:.85,width:7.38,depth:4.05},
  {node:7529529185,p:[3335.37,2132.14],form:'liquidator',yaw:-1.17,width:6.5,depth:5.52},
  {node:2900787244,p:[5619.36,4570.41],form:'paratroop',yaw:.37,width:5.18,depth:2.52},
  {node:2900787243,p:[5145.63,3983.52],form:'borderGuard',yaw:.79,width:5,depth:3.2},
  {node:429164405,p:[704.73,-209.84],form:'kombat',yaw:-.65,width:13.5,depth:2.55},
  {node:7445160253,p:[5513.74,4433.99],form:'friendship',yaw:.425,width:7,depth:7},
  {node:8485443748,p:[5488.88,4403.44],form:'nativity',yaw:.68,width:2.15,depth:1.67},
  stele,
  {node:1326448124,p:[577.91,1846.13],form:'prince',yaw:-.32,width:3.8,depth:3.4},
  {node:4471751989,p:[141.38,-1609.36],form:'steel',yaw:-.83,width:3.4,depth:2.8},
  {node:1054380551,p:[19.28,454.73],form:'aviators',yaw:-.68,width:5.3,depth:4.4},
  {node:9485615113,p:[2198.21,1380.18],form:'ladle',yaw:-.53,width:5.4,depth:2.6},
  {node:4434809291,p:[-68.07,-646.51],form:'holodomor',yaw:.72,width:3.8,depth:1.9},
  {node:7446798461,p:[5288.4,3562.74],form:'bust',yaw:.5,width:1.45,depth:1.3},
  {node:7446798462,p:[5516.16,3592.04],form:'bust',yaw:-.8,width:1.4,depth:1.35},
  {node:7448173940,p:[6463.69,3392.38],form:'bust',yaw:1.4,width:1.3,depth:1.3},
  {node:7446798463,p:[5535.19,3620.35],form:'obelisk',yaw:-.85,width:2.2,depth:2},
  {node:13961871584,p:[1647.68,720.4],form:'obelisk',yaw:.65,width:1.8,depth:1.8},
  {node:13961871588,p:[5365.35,3978.1],form:'obelisk',yaw:1,width:1.8,depth:1.8},
  {node:5935083983,p:[2694.5,2529.35],form:'stele',yaw:.2,width:1.7,depth:1},
  {node:7445073317,p:[5093.45,3874.07],form:'stele',yaw:-.8,width:1.9,depth:1.2},
  {node:13961871585,p:[2895.43,2151.86],form:'stele',yaw:-.75,width:2.3,depth:1.2},
  {node:12387074021,p:[-2875.17,-1187.21],form:'khmelnytsky',yaw:-.42,width:1.91,depth:1.44},
  {node:2548797545,p:[-2887.49,-1223.42],form:'cross',yaw:-.25,width:1.24,depth:1.12},
  {node:9878370395,p:[5506.62,3221.01],form:'cross',yaw:1,width:1.25,depth:1.1},
  {node:6789312402,p:[-1837.71,1983.31],form:'egg',yaw:0,width:1.6,depth:1.6},
  {node:13240492714,p:[243.71,4082.46],form:'stone',yaw:1.5,width:.86,depth:.6},
  {node:13267251058,p:[183.22,4125.12],form:'stone',yaw:-1,width:1.14,depth:.9},
  {node:13267251059,p:[222.04,4114.91],form:'stone',yaw:.8,width:.75,depth:.52},
  {node:13267251060,p:[227.97,4120.56],form:'stone',yaw:.5,width:.86,depth:.55},
  {node:13269833232,p:[173.6,4157.77],form:'stone',yaw:-1.3,width:.92,depth:.6},
]

// Retain the surveyed models, but share the era exclusions across drawing,
// barriers and the vegetation sight lines.
const excludedNodes=new Set<number|string>(excludedMonuments.map(({node})=>node))
export const monuments=bespokeMonuments.filter(({node})=>!excludedNodes.has(node))

// Tomb nodes are independent of the central obelisk. The wall follows
// the NW edge of square 1557599487. Split it to follow the sloping grade.
export const secondarySites=[
  ...[[4955.84,3782.39],[4948.16,3772.87]].map(([x,z])=>({
    p:[x,z] as Point,yaw:.698,width:2.32,depth:1.2,form:'grave' as const
  })),
  ...Array.from({length:14},(_,i)=>({
    p:[-2426.5-i*2.03*Math.cos(.916),-2837.72+i*2.03*Math.sin(.916)] as Point,
    yaw:.916,width:2.04,depth:1.2,form:'register' as const
  }))
]

// Estimated planting positions in the lawns between the mapped paths.
// Only the planted cores block movement, leaving the soil margins walkable.
export const labourBeds=[
  {p:[554,-31],yaw:-.66,width:6.8,depth:1.54},
  {p:[564,-5],yaw:.68,width:2.7,depth:1},
  {p:[572.37,-7.82],yaw:0,width:.46,depth:.46}
] as const

export function monumentBarriers(line:(a:Point,b:Point,r:number)=>void){
  for(const {x,z,r} of fittings){
    const p=squarePoint(x,z)
    line(p,p,r)
  }
  for(const {p:[x,z],yaw,width,depth} of [...monuments,...secondarySites,...labourBeds]){
    const half=(width-depth)/2
    const end=(d:number):Point=>[x+d*Math.cos(yaw),z-d*Math.sin(yaw)]
    line(end(-half),end(half),depth/2)
  }
}

// Sight lines apply only to inferred planting. The tank faces along its
// plinth. The other fronts follow local +Z, including across tile edges.
const fronts=monuments.map(({p,yaw,width,depth,form})=>{
  const along=form==='university'
  const angle=along?yaw-Math.PI/2:yaw
  return {p,dx:Math.sin(angle),dz:Math.cos(angle),
    half:Math.min(3.4,(along?depth:width)/2+.6),reach:(along?width:depth)/2+6}
})
export function blocksMemorialView(x:number,z:number){
  return fronts.some(({p,dx,dz,half,reach})=>{
    const u=x-p[0],v=z-p[1],ahead=u*dx+v*dz
    // The wider near zone protects the base. Keep a narrow sight line
    // through the next planting row without clearing the entire verge.
    const side=Math.abs(u*dz-v*dx)
    return ahead>=0&&((ahead<reach&&side<half)||(ahead<reach+5&&side<1.25))
  })
}
