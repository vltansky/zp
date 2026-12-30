import type {Player} from '../motion.ts'
import {openWater} from '../skippingStone.ts'
import type {Point} from '../types.ts'

// Somebody's rod waits here for anyone. The places are picked for the game:
// piers, the embankment and Khortytsia, each with open water ahead. `yaw` in
// degrees looks at the water. Checked by qa/fishing.spec.ts.
export const banks:readonly {p:Point;yaw:number}[]=[
  {p:[-188,1765],yaw:200},{p:[-751.7,1445.1],yaw:130},{p:[518.1,2147.4],yaw:135},{p:[686.3,2115.6],yaw:225},
  {p:[1048,2362],yaw:225},{p:[-1264,805],yaw:210},{p:[-2397,-802],yaw:90},{p:[-522.1,-2409.8],yaw:155}
]
/** How far the float can go from here, or nothing without open water ahead. */
export function waterAhead(p:Pick<Player,'x'|'y'|'z'|'yaw'|'world'>,most:number){
  const u=Math.sin(p.yaw),v=-Math.cos(p.yaw)
  let far=0
  for(let d=3.5;d<=most;d+=.5){
    const x=p.x+u*d,z=p.z+v*d
    if(!openWater(p.world,x,z,p.y)||p.y-p.world.height(x,z)>4.5||p.world.ground(x,z,p.y)>p.y+.4){if(d>7)break;far=0;continue}
    far=d
  }
  return far>=5?far:undefined
}
