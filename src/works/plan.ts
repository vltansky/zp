import {hallHeights} from './halls.ts'
import type {Point} from '../types.ts'

// The metallurgical works north of Sobornyi as they stood in 2015-2016.
// Places come from OSM outlines and satellite images, shapes from photographs.
// Heights are estimates unless a line says otherwise: docs/places/steelworks.md.

/** x, z, height, radius at the foot, radius at the mouth. */
export type Chimney=readonly [x:number,z:number,height:number,foot:number,mouth:number]
export const chimneys:readonly Chimney[]=[
  // Sinter plant and the ferroalloy works beside it.
  [2572,-1199,100,4.6,3],[2548,-1123,100,4.6,3],[2420,-1194,60,3,2.1],[2436,-1224,60,3,2.1],
  [2630,-1287,80,3.8,2.6],[2663,-1334,80,3.8,2.6],[2022,-900,60,3,2],[2038,-1122,60,3,2],
  // Dniprospetsstal.
  [3651,-1480,70,3.4,2.3],[3748,-1617,70,3.4,2.3],[4640,-1862,70,3.4,2.3],
  // The open-hearth row, the comb seen from the dam.
  [3854,-2253,85,4,2.7],[3796,-2221,85,4,2.7],[3736,-2199,85,4,2.7],[3692,-2181,85,4,2.7],
  [3640,-2156,85,4,2.7],[3517,-2110,85,4,2.7],[3487,-2099,85,4,2.7],
  [4164,-2169,45,2.2,1.6],[4180,-2173,45,2.2,1.6],[4196,-2178,45,2.2,1.6]
]
/** Cooling towers: OSM id, centre, foot diameter, height. */
export const coolers:readonly (readonly [id:number,x:number,z:number,width:number,height:number])[]=[
  // About 70 m, measured on a 2011 street panorama.
  [475604126,3123,-1401,56,70],[475604124,3532,-1574,62,70],[475604125,3463,-1531,56,66],
  [1180535241,3775,-2833,52,55],[1180757416,3794,-2761,52,55]
]
/** Blast furnaces 5, 4, 3 and 2. The last centre continues the measured row. */
export const furnaces:readonly Point[]=[[3219,-1907],[3157,-1787],[3093,-1667],[3029,-1547]]
/** Along the row, and from a furnace towards the ore bunkers. */
export const row:Point=[-.459,.888]
export const front:Point=[.888,.459]
export const furnacePoint=([x,z]:Point,u:number,v:number):Point=>[x+row[0]*u+front[0]*v,z+row[1]*u+front[1]*v]
export const stoves=[22,32,42].map(u=>[u,10] as const)
const furnaceTop=70

// OSM draws seven chimneys of the works as buildings.
export const chimneyIds=[1057079447,1057079448,1057079449,1057079450,1057079451,1057079452,1057079548]
export const workHalls=new Map<number,number>(hallHeights.flatMap(([height,ids])=>ids.map(id=>[id,height] as const)))
const drawn=new Set<number>([...workHalls.keys(),...chimneyIds,...coolers.map(c=>c[0])])
/** The building belongs to src/works/skyline.ts at every distance. */
export const atWorks=(id:number)=>drawn.has(id)
/** Roof heights for the walker, the birds and the helicopter. */
export const workTops:readonly (readonly [id:number,height:number])[]=[
  ...workHalls,...coolers.map(c=>[c[0],c[4]] as const),...chimneyIds.map(id=>[id,85] as const)]

/** Solid feet outside the mapped buildings. */
export const workBarriers:{a:Point;b:Point;radius:number}[]=[
  ...chimneys.map(([x,z,,foot])=>({a:[x,z] as Point,b:[x,z] as Point,radius:foot+.4})),
  ...furnaces.flatMap(f=>[
    {a:f,b:f,radius:12.5},
    {a:furnacePoint(f,stoves[0][0],10),b:furnacePoint(f,stoves[2][0],10),radius:4.6},
    {a:furnacePoint(f,-20,-4),b:furnacePoint(f,-20,-4),radius:6}
  ])
]

type Block={x:number;z:number;u:number;v:number;a:number;b:number;low:number;high:number}
/** What a helicopter or a bird meets above the mapped roofs. */
export function workSolids(height:(x:number,z:number)=>number,add:(s:Block)=>void){
  const tower=(x:number,z:number,r:number,h:number)=>add({x,z,u:row[0],v:row[1],a:r,b:r,low:-Infinity,high:height(x,z)+h})
  for(const [x,z,h,foot] of chimneys)tower(x,z,foot,h)
  for(const f of furnaces){
    tower(...f,12,furnaceTop)
    const [x,z]=furnacePoint(f,stoves[1][0],10)
    add({x,z,u:row[0],v:row[1],a:15,b:5,low:-Infinity,high:height(x,z)+44})
    // The skip bridge climbs from the bunkers to the top.
    for(let k=0;k<6;k++){
      const [p,q]=furnacePoint(f,0,58-k*9),y=height(...f)+6+k*9.4
      add({x:p,z:q,u:front[0],v:front[1],a:5,b:2.6,low:y-9,high:y+5})
    }
  }
}
