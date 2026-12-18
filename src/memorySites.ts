import {inArea} from './geography.ts'
import type {Point} from './types.ts'

// Nodes come from the city extract. The radii describe the estimated
// outer clearance, not the size of a solid collision cylinder.
export const sites=[
  {node:13269833202,kind:'beacon',x:158.04,z:4246.78,r:1.9},
  {node:13961871565,kind:'wall',x:5079.45,z:3891.51,r:4.15},
  {node:13961871577,kind:'plaques',x:642.5,z:-102.86,r:2.5},
  {node:13961871578,kind:'plaques',x:613.41,z:-122.08,r:2.5},
  {node:13961871579,kind:'flags',x:577.1,z:-130.28,r:4.7}
] as const
export const towerFeet:Point[]=[[-1.22,-1.22],[1.22,-1.22],[1.22,1.22],[-1.22,1.22]]

// Local coordinates of the coloured gravel motif, including the
// peninsula. This is a small decorative outline, not a survey boundary.
export const motif:Point[]=[
  [-3.06,.26],[-2.67,-.31],[-2.37,-.53],[-2.53,-1.05],[-2.33,-1.23],[-1.48,-1.1],
  [-1.13,-.94],[-.56,-1.05],[-.49,-.84],[-.22,-1.35],[.44,-1.56],[.65,-1.12],
  [.98,-.9],[1.2,-.46],[1.61,-.66],[1.87,-.44],[2.33,-.4],[2.45,-.19],
  [2.99,-.16],[2.85,.16],[2.98,.47],[2.59,.53],[2.33,.89],[1.95,.93],
  [1.7,1.13],[1.17,1.24],[1.1,1.4],[1.6,1.72],[1.99,1.57],[1.96,1.84],
  [1.45,1.91],[1.08,2.15],[.91,1.82],[.57,1.66],[.93,1.38],[.81,1.21],
  [.51,1.29],[.15,.97],[-.43,1.12],[-.84,1.61],[-1.1,1.53],[-.78,.98],
  [-.47,.87],[-.97,.25],[-1.23,.08],[-1.83,.41],[-2.15,.35],[-2.55,.53],[-2.94,.44]
]
export const bedAngle=-.68
const field=sites.find(s=>s.kind==='flags')!
export function flagField(){
  const flags=[]
  const ca=Math.cos(bedAngle),sa=Math.sin(bedAngle)
  for(let i=-13;i<=13;i++)for(let j=-9;j<=9;j++){
    const u=i*.297+.043*Math.sin(11*i+j),v=j*.305+.046*Math.cos(5*j-i)
    if(inArea(u,v,{type:'park',p:motif}))continue
    const x=field.x+ca*u+sa*v,z=field.z-sa*u+ca*v
    flags.push({x,z,h:.45+.15*Math.sin(73*i+11*j),a:.44*Math.sin(i+4*j)})
  }
  return flags
}

// The terrain canvas rotates in the opposite direction from Three.js.
// Mark solid foundations on both sides of tile boundaries before seeding grass.
export const wallAngle=-.665
export const memorialPaving:[number,number,number,number,number][]=[
  [532.38,1.69,14,6,.692],
  [536.53,-3.34,13.85,8.34,.692],
  [576.94,-12.14,5.27,4.3,.772],
  [-2415.45,-2618.96,5.1,5.45,-.72],
  [-2411.88,-2614.89,3.4,7.2,-.72],
  [-2418.05,-2822.22,7.2,6.8,-.66],
  [4955.34,3774.22,2.86,12.5,.8716],
  [4950.68,3778.16,14.6,5.4,.8716],
  [4958.8,3771.34,5.1,8.2,.8716],
  [5002.45,3560.54,10.8,6.46,-.85]
]
for(const {x,z,kind} of sites){
  if(kind==='flags')memorialPaving.push([x,z,8.4,6.32,-bedAngle])
  if(kind==='wall')memorialPaving.push([x,z,7.85,.79,-wallAngle])
}
