import {Face,type Batches} from '../../../../masonry.ts'
import type {Point} from '../../../../types.ts'

/** The ring in the order whose edges face away from the building. */
export const outer=(p:Point[])=>p.reduce((s,a,i)=>{
  const c=p[(i+1)%p.length]
  return s+a[0]*c[1]-c[0]*a[1]
},0)<0?p:[...p].reverse()

/** Mapped edge i, seen from the street: x runs from left to right. */
export function edge(p:Point[],i:number,b:Batches){
  const a=p[i],c=p[(i+1)%p.length]
  return outer(p)===p?new Face(a,c,b):new Face(c,a,b)
}

/** Flat walls round a volume. Returns their faces for further detail. */
export function walls(b:Batches,ring:Point[],low:number,high:number,col:number,buf:Batches['plain']=b.plain){
  const r=outer(ring)
  return r.map((a,i)=>{
    const f=new Face(a,r[(i+1)%r.length],b)
    f.panel(f.length/2,low,f.length,high-low,0,col,buf)
    return f
  })
}

/** A plan rectangle in the frame of a wall, d0 behind d1. */
export function plot(f:Face,x0:number,x1:number,d0:number,d1:number):Point[]{
  const at=(x:number,d:number):Point=>[f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u]
  return outer([at(x0,d1),at(x1,d1),at(x1,d0),at(x0,d0)])
}

/** The same wall plane moved outward. */
export function parallel(f:Face,d:number){
  const a:Point=[f.x-d*f.v,f.z+d*f.u]
  return new Face(a,[a[0]+f.length*f.u,a[1]+f.length*f.v],f.batches)
}

export function bays(from:number,to:number,count:number,each:(x:number,i:number,step:number)=>void){
  const step=(to-from)/count
  for(let i=0;i<count;i++)each(from+step*(i+.5),i,step)
}

/** Window in a raised surround. Far away the surround merges with the wall. */
export function opening(f:Face,x:number,y:number,w:number,h:number,lod:number,frame:number,idx:number,tint=0xaeb9c0,d=0){
  if(lod===0)f.box(x,y-.14,w+.34,h+.3,d+.07,.07,frame)
  else if(lod===1)f.panel(x,y-.14,w+.34,h+.3,d+.05,frame)
  f.pane(x,y,w,h,d+(lod===2?.05:.09),idx,tint)
}

/** Flat band round every face, closed at the corners by its own projection. */
export function belt(faces:readonly Face[],y:number,h:number,out:number,col:number){
  for(const f of faces)f.box(f.length/2,y,f.length+out*2,h,out,out,col)
}
