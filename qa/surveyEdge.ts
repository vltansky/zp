import type {Point} from '../src/types.ts'

export function edgeDistance([x,z]:Point,[left,top,right,bottom]:number[]){
  return Math.min(x-left,z-top,right-x,bottom-z)
}

// A road camera can frame the first point of a boulevard while looking
// into empty space outside the extract. Keep the drive and add an inward view.
export function needsWalk(stop:{walkOnly?:boolean;inFrame?:boolean;anchorDistance?:number;x:number;z:number},bounds?:number[]){
  return !!stop.walkOnly||stop.inFrame===false||(stop.anchorDistance??Infinity)>50||
    !!bounds&&edgeDistance([stop.x,stop.z],bounds)<35
}
