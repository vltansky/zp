import {Face,type Batches} from './masonry.ts'
import type {Point} from './types.ts'

// Parts shared by the classical fronts of the culture palaces and theatres.
export function column(b:Batches,p:Point,base:number,high:number,r:number,sides:number,c:number){
  for(let i=0;i<sides;i++){
    const at=(a:number):Point=>[p[0]+r*Math.cos(a),p[1]-r*Math.sin(a)]
    const f=new Face(at(i*2*Math.PI/sides),at((i+1)*2*Math.PI/sides),b)
    f.poly([0,base,0],[f.length,base,0],[f.length,high,0],[0,high,0],c,.62)
  }
}

// Inward offsets are negative d, as in Face.box.
export const inward=(f:Face,x:number,d:number):Point=>[f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u]

// A band rising from (x0,y0) to (x1,y1), x0<x1, with front, top and soffit.
export function rake(f:Face,x0:number,y0:number,x1:number,y1:number,h:number,d:number,t:number,c:number){
  const k=d-t
  f.poly([x0,y0,d],[x1,y1,d],[x1,y1+h,d],[x0,y0+h,d],c)
  f.poly([x0,y0+h,d],[x1,y1+h,d],[x1,y1+h,k],[x0,y0+h,k],c)
  f.poly([x0,y0,k],[x1,y1,k],[x1,y1,d],[x0,y0,d],c,.55)
}
