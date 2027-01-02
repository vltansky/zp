import type {Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'
import {pave,spot,within} from '../parts/paving.ts'

// OSM footways 154678728 and 154678729 edge the garden axis; drone photos of
// 2016-2021 show its checkered paving, about 27 m wide, and the round centre.
const garden={p:[27935.9,11024.4] as Point,yaw:-Math.atan2(.53,.848)}
// Inside the kerbs of ways 252886665 and 33685616: the carriageways stay as mapped.
const square:Point[]=[[28116,11098],[28131,11094],[28152,11106],[28199,11120],[28303,11141.5],[28407,11165.5],[28394,11231],
  [28359,11224],[28220,11196],[28104,11172],[28109,11141]]
// The monument was taken down in 2014. The site is level paving in this scene.
const site:Point[]=[[28063,11100],[28090,11079],[28114,11102],[28109,11141],[28103,11146],[28051,11133]]
const turn=-Math.atan2(.2,.98),axis={p:[28230,11150] as Point,yaw:turn}

export const scene:Scene={
  name:'kharkiv-freedom-square',
  points:[spot(garden,-84,0),spot(garden,0,0),spot(garden,70,0),...site,...square],
  margin:60,
  *draw(w,s){
    pave(w,s,{...garden,x:[-90,138],z:[-29,29],cell:1.5,tint:(x,z,i,j)=>{
      const r=Math.hypot(x,z)
      if(r<28.5)return r<2?0x55575d:Math.floor(r/3.1)%3===1?0x55575d:0x7b7c7f
      if(Math.abs(z)>13.5)return undefined
      if(Math.abs(z)>12)return 0x737478
      return (i+j)&1?0x7d7e81:0x4d4f55
    }})
    yield
    pave(w,s,{...axis,x:[-130,184],z:[-52,66],cell:2,tint:(x,z,i,j)=>{
      const [u,v]=spot(axis,x,z)
      if(!within(u,v,square))return undefined
      // Dark rough setts in broad lanes, a little lighter along every fifth joint.
      return i%10===0||j%10===0?0x56575b:0x484a4f
    }})
    yield
    pave(w,s,{...axis,x:[-184,-112],z:[-52,40],cell:1,tint:(x,z,i,j)=>{
      const [u,v]=spot(axis,x,z)
      return within(u,v,site)&&!within(u,v,square)?i%6===0||j%6===0?0x66676b:0x75767a:undefined
    }})
  }
}
