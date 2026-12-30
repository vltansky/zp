import type {Point} from './types.ts'

// Café «Ретро» beside Космічна 98, issue #246. OSM maps its yard as a house;
// the August 2016 panorama shows a cellar entrance under a shingled canopy
// and green parasols behind a rail. x runs from the far end towards the wall
// of number 98 along the street side, d grows towards the street.
export const retroId=300623134
const far:Point=[7820.22,6691.02],near:Point=[7808.56,6681.97]
export const length=Math.hypot(near[0]-far[0],near[1]-far[1])
const u=(near[0]-far[0])/length,v=(near[1]-far[1])/length
export const street:readonly [Point,Point]=[far,near]
export const parasols=[[1.7,-2],[4.9,-2],[8.1,-2],[1.7,-5.6],[4.9,-5.6]] as const
export const canopy={from:length-3.5,to:length-.45,back:-6.2}
export const rail={from:.2,to:9.6,d:-.25}
export const posts=[canopy.from-.45,length-.15] as const
const local=(x:number,z:number)=>[(x-far[0])*u+(z-far[1])*v,-(x-far[0])*v+(z-far[1])*u] as const

export function retroBlocked(px:number,pz:number,r:number){
  const [x,d]=local(px,pz)
  const box=(l:number,h:number,a:number,b:number)=>x>l-r&&x<h+r&&d>a-r&&d<b+r
  // The terrace is for walkers only.
  if(r>.6&&box(0,length,-8.8,0))return true
  return box(canopy.from,canopy.to,canopy.back,-.6)||box(rail.from,rail.to,rail.d-.05,rail.d+.05)||
    box(rail.from-.05,rail.from+.05,-7.4,rail.d)||parasols.some(([a,b])=>Math.hypot(x-a,d-b)<r+.6)
}
