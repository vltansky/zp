import {Face,hash,type Vertex} from './masonry.ts'

/** Distance up the axis and away from it. Listed from the bottom of a form to its
 * top, so an outward run is a soffit, an inward one a ledge, and both face out. */
export type Profile=readonly (readonly [radius:number,y:number])[]
export type Axis=readonly [along:number,outward:number]

/** A smooth surface of revolution. Neighbours share vertices, so hard edges need
 * separate calls. `patina` mottles the tint per vertex, as on old gilding. */
export function turned(f:Face,[cx,cd]:Axis,profile:Profile,seg:number,col:number,patina=0){
  const buf=f.batches.plain,start=buf.positions.length/3
  for(const [k,[r,y]] of profile.entries())for(let i=0;i<seg;i++){
    const a=2*Math.PI*i/seg
    f.vertex(buf,[cx+r*Math.cos(a),y,cd+r*Math.sin(a)],col,0,0,1+patina*(hash(k*97+i*13)-.5))
  }
  for(let k=0;k+1<profile.length;k++)for(let i=0;i<seg;i++){
    const j=(i+1)%seg,a=start+k*seg+i,b=start+k*seg+j,c=a+seg,d=b+seg
    buf.indices.push(a,c,b,b,c,d)
  }
}

/** A faceted form on a regular polygon. `turn` puts a corner at that angle. */
export function prism(f:Face,[cx,cd]:Axis,profile:Profile,sides:number,turn:number,col:number){
  const at=([r,y]:Profile[number],i:number):Vertex=>{
    const a=turn+2*Math.PI*i/sides
    return [cx+r*Math.cos(a),y,cd+r*Math.sin(a)]
  }
  for(let k=0;k+1<profile.length;k++)for(let i=0;i<sides;i++)
    f.poly(at(profile[k],i+1),at(profile[k],i),at(profile[k+1],i),at(profile[k+1],i+1),col)
}

/** The wall plane touching a circle at one angle, with its zero on the radius. */
export function tangent(f:Face,[cx,cd]:Axis,r:number,angle:number){
  const point=(s:number,d:number):[number,number]=>[f.x+s*f.u-d*f.v,f.z+s*f.v+d*f.u]
  const s=cx+r*Math.cos(angle),d=cd+r*Math.sin(angle)
  return new Face(point(s,d),point(s+Math.sin(angle),d-Math.cos(angle)),f.batches)
}

/** Half a disc standing on y, or a flat arch band when an inner radius is given. */
export function halfDisc(f:Face,x:number,y:number,r:number,d:number,col:number,seg:number,inner=0){
  const at=(k:number,q:number):Vertex=>[x+q*Math.cos(Math.PI*k/seg),y+q*Math.sin(Math.PI*k/seg),d]
  for(let k=0;k<seg;k++)f.poly(at(k,r),at(k+1,r),at(k+1,inner),at(k,inner),col)
}

/** A dome profile between two radii: an ellipse quarter, not a full hemisphere when neck > 0. */
export function domeProfile(r:number,y:number,rise:number,rings:number,neck=0):Profile{
  const end=Math.acos(Math.min(1,neck/r))
  return Array.from({length:rings+1},(_,k)=>{
    const a=end*k/rings
    return [r*Math.cos(a),y+rise*Math.sin(a)/Math.sin(end)] as const
  })
}

/** Gilt ball and an equal-armed upper bar, facing along the frame. */
export function domeCross(f:Face,[cx,cd]:Axis,y:number,top:number,seg:number,col:number){
  const h=top-y,r=h*.13,w=h*.05
  turned(f,[cx,cd],[[0,y-.05],[r*.75,y+r*.3],[r,y+r],[r*.75,y+r*1.7],[0,y+2*r]],Math.max(6,seg/2),col)
  f.box(cx,y+r,w,h-r,cd+w/2,w,col,true)
  f.box(cx,top-h*.32,h*.4,w,cd+w/2,w,col,true)
}
