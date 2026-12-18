import {distance,nearest} from './geography.ts'
import {leftApproach} from './blockLayout.ts'
import {insideWalk,polyakShelterApproach} from './paths.ts'
import type {Point} from './types.ts'

// Freeze the tested doorstep and apron independently of the generated meshes.
// A shifted entrance or platform must invalidate the original camera sweep.
export const polyakWalk:Point[]=[
  [6.66727,-146.9272],[5.7064,-147.69507],insideWalk[1],...leftApproach.slice().reverse(),
  [-3.75,-187.48],[-24,-203.6],[-27.02,-211.1],[-20.06,-219.93],[-.43,-244.86],
  [16.86,-231.08],[95.21,-339.3],[110,-361],[138,-345],
  [152,-366],[161,-378],...polyakShelterApproach
]

// Project on the nearest segment each frame. Backtracking or rejoining
// after a detour must never require walking through a missed checkpoint.
export function walkGuide(pos:Point,points:Point[]){
  let best=Infinity,index=1,join=points[0]
  for(let i=1;i<points.length;i++){
    const q=nearest(...pos,points[i-1],points[i]),d=distance(pos,q)
    if(d<=best){best=d;index=i;join=q}
  }
  const path=[join,...points.slice(index)]
  let metres=best
  for(let i=1;i<path.length;i++)metres+=distance(path[i-1],path[i])
  // Aim a few metres down the current edge after a sidestep. Switching
  // directly to the perpendicular projection makes the arrow flip by 90°.
  const end=path[1],ahead=distance(join,end),look=Math.min(6,Math.max(0,9-best))
  let next=end
  if(distance(pos,end)<.7&&path.length>2)next=path[2]
  else if(best>0&&ahead>look){
    const t=look/ahead
    next=[join[0]+(end[0]-join[0])*t,join[1]+(end[1]-join[1])*t]
  }
  return {next,metres,path}
}
