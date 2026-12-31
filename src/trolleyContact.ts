import {damPickup} from './damba.ts'
import type {World} from './geography.ts'

// The wire pair a trolleybus at (x,z) heading (u,v) runs under: its centre
// to the right of the body axis, measured `back` metres behind the centre
// where the pole shoes run. The pair spans are the ones src/trolley.ts
// drew, so the shoes sit on the drawn wire. Only pairs along the heading
// within `reach` count; the nearest wins, which on a two-way street is the
// pair over the vehicle's own side.
export function wireLateral(w:World,x:number,z:number,u:number,v:number,back:number,reach=4.5){
  const px=x-u*back,pz=z-v*back
  let best=damPickup(px,pz,u,v,reach)?.lateral
  for(const e of w.near(px,pz).edges)for(const span of e.wires??[]){
    const ax=(span.a[0][0]+span.a[1][0])/2,az=(span.a[0][1]+span.a[1][1])/2
    const bx=(span.b[0][0]+span.b[1][0])/2,bz=(span.b[0][1]+span.b[1][1])/2
    const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
    if(len<.01||Math.abs((dx*u+dz*v)/len)<.8)continue
    const t=((px-ax)*dx+(pz-az)*dz)/(len*len)
    if(t<-.02||t>1.02)continue
    const qx=ax+dx*t,qz=az+dz*t
    const lateral=(qx-px)*-v+(qz-pz)*u
    if(Math.abs(lateral)<=reach&&(best===undefined||Math.abs(lateral)<Math.abs(best)))best=lateral
  }
  return best
}

// Poles: hinge on the roof frame, 6.0 m long, shoe 0.3 m either side of the
// pair centre like the wire pair of src/trolley.ts. Wires hang 6.12 m up.
export const poleBase=[-2.9,3.36] as const,poleLength=6,poleGauge=.3,wireHeight=6.12

// Behind the body centre, where the shoes run, for the wire lookup.
export const contactBack=-poleBase[0]+Math.sqrt(poleLength**2-(wireHeight-poleBase[1])**2)

// Small gaps in the mapped wire, especially on turns, must not stall a
// whole queue. Beyond a second without a pair, coast down to walking pace.
export const recoverySpeed=1.6
export function lostContact(w:World,c:{x:number;z:number;u:number;v:number},s:{unwired?:number},dt:number){
  const {x,z,u,v}=c
  if(wireLateral(w,x,z,u,v,contactBack)!==undefined||wireLateral(w,x,z,u,v,0)!==undefined){
    s.unwired=0
    return false
  }
  s.unwired=(s.unwired??0)+dt
  return s.unwired>=1
}
