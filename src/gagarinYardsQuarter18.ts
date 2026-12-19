import {floorAboveStairToe,riser,tread} from './entrances.ts'
import type {Face} from './masonry.ts'
import {pivdenna3aGuard as guard,pivdenna3aStair as stair} from './quarter18.ts'
import type {Elevation} from './types.ts'

export function pivdenna3aPorch(f:Face,grade:Elevation,lod:number){
  const x=f.length*stair.center
  const floor=floorAboveStairToe(f.x+f.u*x,f.z+f.v*x,f.u,f.v,grade,stair)
  const paint=0xe1ded1
  for(let i=0;i<=stair.count;i++){
    const depth=stair.landing+i*tread
    f.box(x,floor-i*riser-.18,stair.width,.18,depth,depth,i?0x807d71:0x9b9587,true)
  }
  // The panorama resolves a pale lintel, a wide glazed doorway
  // and the red-brown surround. Mullions simplify as the façade recedes.
  f.box(x,floor,3.92,2.51,.087,.087,0x734638)
  f.box(x-.06,floor+.08,2.57,2.06,.128,.054,0x434a46)
  f.pane(x-.06,floor+.28,2.4,1.74,.136,88,0xb7bfb4)
  f.box(x,floor+2.28,3.22,.14,.87,.87,paint,true)
  if(lod<2){
    f.box(x-.46,floor+.08,.067,2.05,.154,.032,0x777c70)
    f.box(x+.59,floor+.08,.067,2.05,.154,.032,0x777c70)
    f.box(x-.06,floor+1.88,2.43,.065,.154,.032,0x777c70)
  }
  const span=guard.outer-guard.inner
  const railY=floor+guard.height
  const t=guard.thickness
  for(const side of [-1,1]){
    const end=x+side*guard.outer
    const middle=x+side*(guard.outer+guard.inner)/2
    f.box(middle,railY,span+t,t,stair.landing+t*.5,t,paint,true)
    f.box(end,railY,t,t,stair.landing+t*.5,stair.landing,paint,true)
    const divisions=lod===0?4:lod===1?2:1
    for(let i=0;i<=divisions;i++){
      const fwd=x+side*(guard.inner+span*i/divisions)
      f.box(fwd,floor,t,guard.height,stair.landing+t*.5,t,paint,true)
      if(i>0)f.box(end,floor,t,guard.height,stair.landing*(1-i/divisions)+t*.5,t,paint,true)
    }
  }
  return {x,floor}
}
