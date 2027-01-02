import {distance} from '../../planar.ts'
import type {Course} from '../race.ts'
import {length,route} from '../route.ts'
import type {Stage} from '../types.ts'
import type {Track} from './course.ts'

export const maxDistance=3000
export function buildCourse(world:Stage['world'],track:Track):Course|undefined{
  const {stops,pace,rain}=track
  if(stops.length<2)return
  const path=[stops[0]]
  for(let i=1;i<stops.length;i++){
    const leg=route(world,stops[i-1],stops[i])
    if(!leg||distance(leg[0],stops[i-1])>8||distance(leg.at(-1)!,stops[i])>8)return
    // Keep every selected point, skipping tiny road fragments at intersections.
    for(const p of leg)if(distance(path.at(-1)!,p)>10&&distance(p,stops[i])>10)path.push(p)
    path.push(stops[i])
  }
  return {path,laps:1,pace,gold:Math.max(30,Math.ceil(length(path)/15)),hour:rain?18:16,weather:rain?'Rain':'Clear'}
}
