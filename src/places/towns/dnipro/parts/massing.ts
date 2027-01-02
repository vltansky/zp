import {ShapeUtils,Vector2} from 'three'
import {inward} from '../../../../classicalParts.ts'
import {Face,type Batches,type Vertex} from '../../../../masonry.ts'
import type {Point} from '../../../../types.ts'

// Plans of the Dnipro landmarks in the frame of their main front: metres along
// it, and metres outward, so everything behind the front has a negative depth.
export type Span=readonly [from:number,to:number]

/** A wall between two points of the frame. It faces left of the walk from a to b as seen from above with z down. */
export const wall=(f:Face,a:Point,b:Point)=>new Face(inward(f,...a),inward(f,...b),f.batches)

/** Front, right, back and left wall of a rectangular part. */
export const sides=(f:Face,[l,r]:Span,front:number,back:number)=>[
  wall(f,[l,front],[r,front]),wall(f,[r,front],[r,back]),wall(f,[r,back],[l,back]),wall(f,[l,back],[l,front])]

/** A face on every edge of a mapped footprint, looking outward whichever way the ring runs. */
export function edges(b:Batches,p:Point[]){
  const ring=ShapeUtils.isClockWise(p.map(([x,z])=>new Vector2(x,z)))?p:p.slice().reverse()
  return ring.map((q,i)=>new Face(q,ring[(i+1)%ring.length],b))
}

export function fill(f:Face,y0:number,y1:number,col:number,shade=1){
  f.panel(f.length/2,y0,f.length,y1-y0,0,col,f.batches.plain,3,shade)
}

/** A closed rectangular part with a flat top. Returns its walls for further detail. */
export function mass(f:Face,span:Span,front:number,back:number,y0:number,y1:number,col:number,top=col){
  const walls=sides(f,span,front,back)
  for(const w of walls)fill(w,y0,y1,col)
  f.poly([span[0],y1,front],[span[1],y1,front],[span[1],y1,back],[span[0],y1,back],top)
  return walls
}

/** A moulding round a rectangular part: lower edge at y, `out` beyond its walls. */
export function band(f:Face,[l,r]:Span,front:number,back:number,y:number,h:number,out:number,col:number){
  f.box((l+r)/2,y,r-l+2*out,h,front+out,front-back+2*out,col,true)
}

/** A ridge running away from the front, with both end triangles closed. */
export function gable(f:Face,[l,r]:Span,front:number,back:number,y:number,rise:number,col:number,roof:number,eave=0){
  const m=(l+r)/2,t=y+rise,lower=rise*eave/((r-l)/2)
  const tip:Vertex=[m,t,front],tail:Vertex=[m,t,back]
  f.poly([l,y,front],[r,y,front],tip,tip,col)
  f.poly([r,y,back],[l,y,back],tail,tail,col)
  f.poly([l-eave,y-lower,back],[l-eave,y-lower,front+eave],[m,t,front+eave],[m,t,back],roof)
  f.poly([r+eave,y-lower,front+eave],[r+eave,y-lower,back],[m,t,back],[m,t,front+eave],roof)
}

/** A filled round-headed opening, h to the crown. */
export function arch(f:Face,x:number,y:number,w:number,h:number,d:number,col:number,seg=8){
  const r=w/2,s=y+h-r
  f.panel(x,y,w,h-r,d,col)
  for(let k=0;k<seg;k++){
    const a=Math.PI*k/seg,b=Math.PI*(k+1)/seg
    f.poly([x,s,d],[x+r*Math.cos(a),s+r*Math.sin(a),d],[x+r*Math.cos(b),s+r*Math.sin(b),d],[x,s,d],col)
  }
}

/** A curved moulding with a front and an outer edge, `t` deep. */
export function archivolt(f:Face,x:number,y:number,inner:number,outer:number,d:number,t:number,col:number,seg=12){
  const at=(k:number,r:number,q:number):Vertex=>[x+r*Math.cos(Math.PI*k/seg),y+r*Math.sin(Math.PI*k/seg),q]
  for(let k=0;k<seg;k++){
    f.poly(at(k,inner,d),at(k,outer,d),at(k+1,outer,d),at(k+1,inner,d),col)
    f.poly(at(k,outer,d),at(k,outer,d-t),at(k+1,outer,d-t),at(k+1,outer,d),col,.9)
    f.poly(at(k,inner,d-t),at(k,inner,d),at(k+1,inner,d),at(k+1,inner,d-t),col,.6)
  }
}

/** Evenly spaced centres of n bays. */
export const bays=(from:number,to:number,n:number)=>Array.from({length:n},(_,i)=>from+(to-from)*(i+.5)/n)

/** A glazed rectangle: the lit atlas nearby, one dark tone far away. */
export function sash(f:Face,x:number,y:number,w:number,h:number,d:number,lod:number,seed:number,far=0x4a5459){
  if(lod===2)f.panel(x,y,w,h,d,far)
  else f.pane(x,y,w,h,d,Math.abs(Math.round(seed*7+x*3+y*5))%12)
}

/** Walls round a closed outline given in the frame, all facing out. */
export function loop(f:Face,p:Point[]){
  const ring=ShapeUtils.isClockWise(p.map(([x,d])=>new Vector2(x,d)))?p:p.slice().reverse()
  return ring.map((q,i)=>wall(f,q,ring[(i+1)%ring.length]))
}

/** The outline as a level ring of ground points, for `cap`. */
export const level=(f:Face,p:Point[])=>p.map(q=>inward(f,...q))
