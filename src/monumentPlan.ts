import type {Point} from './types.ts'

type Form='industry'|'prince'|'steel'|'aviators'|'ladle'|'holodomor'|'bust'|'obelisk'|'stele'|'cross'|'egg'|'stone'
interface Monument {node:number;p:Point;form:Form;yaw:number;width:number;depth:number}

// The OSM node fixes the centre. The estimated lower step sets both the
// rendered footprint and the collision capsule, independent of streaming.
export const monuments:Monument[]=[
  {node:1072820627,p:[-465.94,-862.21],form:'industry',yaw:.69,width:2.75,depth:2.75},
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
  {node:2548797545,p:[-2887.49,-1223.42],form:'cross',yaw:-.25,width:1.5,depth:1.25},
  {node:9878370395,p:[5506.62,3221.01],form:'cross',yaw:1,width:1.25,depth:1.1},
  {node:6789312402,p:[-1837.71,1983.31],form:'egg',yaw:0,width:1.6,depth:1.6},
  {node:13240492714,p:[243.71,4082.46],form:'stone',yaw:1.5,width:.86,depth:.6},
  {node:13267251058,p:[183.22,4125.12],form:'stone',yaw:-1,width:1.14,depth:.9},
  {node:13267251059,p:[222.04,4114.91],form:'stone',yaw:.8,width:.75,depth:.52},
  {node:13267251060,p:[227.97,4120.56],form:'stone',yaw:.5,width:.86,depth:.55},
  {node:13269833232,p:[173.6,4157.77],form:'stone',yaw:-1.3,width:.92,depth:.6},
]

export function monumentBarriers(line:(a:Point,b:Point,r:number)=>void){
  for(const {p:[x,z],yaw,width,depth} of monuments){
    const half=(width-depth)/2
    const end=(d:number):Point=>[x+d*Math.cos(yaw),z-d*Math.sin(yaw)]
    line(end(-half),end(half),depth/2)
  }
}
