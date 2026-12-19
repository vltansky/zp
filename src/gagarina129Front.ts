import {floorAboveStairToe,riser,tread} from './entrances.ts'
import {romashkaFrontage,romashkaStair as stair} from './gagarina129Plan.ts'
import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'

export function romashkaEntrance(f:Face,grade:Elevation,lod:number){
  const x=f.length*stair.center
  const floor=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,grade,stair)
  // Cast the visible noses at the same offsets used for the walking height.
  for(let i=0;i<stair.count;i++){
    const depth=stair.landing+i*tread,y=floor-i*riser
    f.box(x,y-.18,stair.width,.18,depth,depth,0x867e72,true)
    f.box(x,y-.038,stair.width+.06,.038,depth+.039,.085,0xb0a99b,true)
  }
  const yellow=0xdcb42f
  f.box(romashkaFrontage/2,floor-.21,romashkaFrontage,2.98,.20,.23,yellow,true)
  f.box(x,floor,1.43,2.42,.236,.132,0xd3d3b8,true)
  f.pane(x,floor+.17,1.18,2.1,.242,8,0xc4b88e)
  f.pane(8.03,floor+1.28,1.35,1.06,.207,6)
  for(let row=1;row<=5;row++)f.panel(romashkaFrontage/2,floor-.18+row*.48,romashkaFrontage,.022,.205,0xbd9734)
  f.box(romashkaFrontage/2,floor+2.59,romashkaFrontage,.61,.34,.37,0xe7c94c,true)
  if(lod<2){
    f.text('Ромашка',romashkaFrontage/2,floor+2.69,.41,.352,0x9d3836)
    f.box(x+.49,floor+1.08,.034,.22,.293,.061,0x979483,true)
  }
}
