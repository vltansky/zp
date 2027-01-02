import {inward,rake} from '../../../../classicalParts.ts'
import {Face,type Batches,type Vertex} from '../../../../masonry.ts'
import type {Point} from '../../../../types.ts'

export type Lod=0|1|2
/** A rectangle in the frame of a face: left, right, back and front. */
export type Rect=readonly [x0:number,x1:number,back:number,front:number]

/** The outward walls of a rectangle: front, right, back, left. */
export function sides(f:Face,[x0,x1,back,front]:Rect){
  const at=(x:number,d:number)=>inward(f,x,d)
  const corners=[at(x0,front),at(x1,front),at(x1,back),at(x0,back)]
  return corners.map((p,i)=>new Face(p,corners[(i+1)%4],f.batches))
}

export function block(f:Face,[x0,x1,back,front]:Rect,y:number,top:number,col:number){
  f.box((x0+x1)/2,y,x1-x0,top-y,front,front-back,col,true)
}

export const grown=([x0,x1,back,front]:Rect,by:number):Rect=>[x0-by,x1+by,back-by,front+by]

/** A band that runs round a rectangle and stands `out` proud of it. */
export const band=(f:Face,r:Rect,y:number,h:number,out:number,col:number)=>block(f,grown(r,out),y,y+h,col)

/** A hipped roof. The ridge follows the longer side. */
export function hip(f:Face,r:Rect,y:number,rise:number,col:number,flat=0){
  const [x0,x1,back,front]=r,half=Math.min(x1-x0,front-back)/2-flat
  const a:Vertex=[x0,y,front],b:Vertex=[x1,y,front],c:Vertex=[x1,y,back],d:Vertex=[x0,y,back],t=y+rise
  const e:Vertex=[x0+half,t,front-half],g:Vertex=[x1-half,t,front-half],h:Vertex=[x1-half,t,back+half],k:Vertex=[x0+half,t,back+half]
  f.poly(a,b,g,e,col);f.poly(b,c,h,g,col,.9);f.poly(c,d,k,h,col,.86);f.poly(d,a,e,k,col,.93)
  f.poly(e,g,h,k,col)
}

/** A gabled roof whose ends face the front and the back. */
export function gable(f:Face,[x0,x1,back,front]:Rect,y:number,rise:number,roof:number,end:number){
  const m=(x0+x1)/2,t=y+rise
  f.poly([x1,y,front],[x1,y,back],[m,t,back],[m,t,front],roof)
  f.poly([x0,y,back],[x0,y,front],[m,t,front],[m,t,back],roof,.93)
  f.poly([x0,y,front-.1],[x1,y,front-.1],[m,t,front-.1],[m,t,front-.1],end)
  f.poly([x1,y,back+.1],[x0,y,back+.1],[m,t,back+.1],[m,t,back+.1],end)
}

/** The raking cornice over a triangle that stands on y. */
export function raking(f:Face,x0:number,x1:number,y:number,rise:number,h:number,d:number,t:number,col:number){
  const m=(x0+x1)/2
  rake(f,x0,y,m,y+rise,h,d,t,col)
  rake(f,m,y+rise,x1,y,h,d,t,col)
}

/** A triangular pediment: horizontal cornice, filled field and raking cornice. */
export function pediment(f:Face,x0:number,x1:number,y:number,rise:number,d:number,t:number,field:number,trim:number,h=.35){
  const m=(x0+x1)/2
  f.box(m,y,x1-x0,h,d,t,trim)
  f.poly([x0+h,y+h,d-h],[x1-h,y+h,d-h],[m,y+rise,d-h],[m,y+rise,d-h],field)
  raking(f,x0,x1,y+h*.55,rise-h*.55,h,d,t,trim)
}

/** Walls along a mapped outline, one face per edge. */
export const outline=(b:Batches,ring:Point[])=>ring.slice(0,-1).map((p,i)=>new Face(p,ring[i+1],b))

/** Evenly spaced axes inside a stretch of wall. */
export const axes=(x0:number,x1:number,count:number)=>Array.from({length:count},(_,i)=>x0+(x1-x0)*(i+.5)/count)
