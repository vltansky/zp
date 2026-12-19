import type {Point} from './types.ts'

// OSM information nodes and approach-facing bearings. Supports use the
// same dimensions in the scene and collision index.
export const trailBoards=[
  {node:13437417322,p:[-2807.41,-928.55],yaw:.15,width:1.14,title:'Старий редут',marker:true},
  {node:13437417323,p:[-2798.98,-920.45],yaw:-1.32,width:1.42,title:'Укріплення на Хортиці',marker:false},
  {node:13437417337,p:[-2842.67,-1035.34],yaw:.6,width:1.49,title:'Укріплення Сагайдачного',marker:false},
] satisfies {node:number;p:Point;yaw:number;width:number;title:string;marker:boolean}[]

export function boardFeet({p:[x,z],yaw,width,marker}:typeof trailBoards[number]):Point[]{
  const side=width*.43
  return marker?[[x,z]]:[ [x-side*Math.cos(yaw),z+side*Math.sin(yaw)], [x+side*Math.cos(yaw),z-side*Math.sin(yaw)] ]
}
