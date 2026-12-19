import {floorAboveStairToe,riser,tread} from './entrances.ts'
import type {Face} from './masonry.ts'
import {fanatska21Stair as stair} from './quarter08.ts'
import type {Elevation} from './types.ts'

// The 2018 courtyard photo places the brown door and three masonry treads
// just left of the service spur. The fitted bay uses the existing door plan.
export function fanatska21Porch(f:Face,grade:Elevation,lod:number){
  const x=f.length*stair.center
  const h=floorAboveStairToe(f.x+f.u*x,f.z+f.v*x,f.u,f.v,grade,stair)
  for(let i=0;i<=stair.count;i++){
    const depth=stair.landing+i*tread
    f.box(x,h-i*riser-.22,stair.width,.22,depth,depth,0x8e8272,true)
  }
  f.panel(x,h-.022,1.38,2.54,.043,0x7f6b54)
  f.box(x,h,1.19,2.19,.095,.08,0x43312b)
  f.pane(x,h+2.23,1.14,.28,.069,12)
  if(lod<2){
    f.box(x+.43,h+.95,.042,.14,.138,.037,0x9a8a73,true)
    f.box(x-1.01,h+2.25,.18,.16,.12,.21,0xc8b68d,true)
  }
  return {x,floor:h}
}

// The numbered end in the 2017 report has a yellow riser outside the
// brickwork. Keep its silhouette when the small mounting straps drop out.
export function fanatska21CornerPipe(f:Face,grade:Elevation,lod:number){
  const x=.34,y=grade(f.x+f.u*x,f.z+f.v*x),paint=0xb29b51
  f.box(x,y+.05,.059,2.93,.227,.059,paint,true)
  f.box(x+.22,y+2.92,.5,.059,.227,.059,paint,true)
  if(lod===0)for(const h of [.67,1.64,2.61])
    f.box(x,y+h,.08,.036,.245,.09,0x685842,true)
}
