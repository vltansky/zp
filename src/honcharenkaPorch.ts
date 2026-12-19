import {floorAboveStairToe,riser,tread} from './entrances.ts'
import type {Face} from './masonry.ts'
import {honcharenkaShop as stair} from './quarter21.ts'
import type {Elevation} from './types.ts'

export function honcharenkaPorch(f:Face,grade:Elevation,lod:number){
  const x=f.length*stair.center
  const floor=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,grade,stair)
  // Align the visible nosings with the collision treads in the approach.
  for(let i=0;i<stair.count;i++){
    const depth=stair.landing+i*tread,y=floor-i*riser
    f.box(x,y-.185,stair.width,.185,depth,depth,0x62534c,true)
    f.box(x,y-.036,stair.width+.048,.036,depth+.017,.079,0x9a8881,true)
  }
  f.panel(x,floor,1.76,2.61,.045,0x604b3d)
  f.box(x,floor+.027,1.48,2.35,.10,.11,0x3e342e)
  f.pane(x,floor+.39,.85,1.77,.114,7)
  if(lod<2)f.box(x+.51,floor+1.08,.025,.17,.15,.045,0xaaa092,true)
  return {x,floor}
}
