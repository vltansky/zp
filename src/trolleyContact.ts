import type {World} from './geography.ts'

// The wire pair a trolleybus at (x,z) heading (u,v) runs under: its centre
// to the right of the body axis, measured `back` metres behind the centre
// where the pole shoes run. The pair spans are the ones src/trolley.ts
// drew, so the shoes sit on the drawn wire. Only pairs along the heading
// within `reach` count; the nearest wins, which on a two-way street is the
// pair over the vehicle's own side.
export function wireLateral(w:World,x:number,z:number,u:number,v:number,back:number,reach=4.5){
  const px=x-u*back,pz=z-v*back
  let best:number|undefined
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
