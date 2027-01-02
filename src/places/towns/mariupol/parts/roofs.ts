import {Face,type Batches,type Vertex} from '../../../../masonry.ts'
import type {Point} from '../../../../types.ts'

/** Two slopes running back from a gable front; `out` is the verge overhang. */
export function gableRoof(f:Face,x0:number,x1:number,eave:number,peak:number,out:number,depth:number,c:number){
  const m=(x0+x1)/2
  f.poly([x0,eave,out],[m,peak,out],[m,peak,-depth],[x0,eave,-depth],c)
  f.poly([m,peak,out],[x1,eave,out],[x1,eave,-depth],[m,peak,-depth],c)
}

export const gable=(f:Face,x0:number,x1:number,eave:number,peak:number,d:number,c:number)=>
  f.poly([x0,eave,d],[x1,eave,d],[(x0+x1)/2,peak,d],[(x0+x1)/2,peak,d],c)

/** The inside of a recess cut into the wall: cheeks, ceiling, floor and back. */
export function recess(f:Face,x0:number,x1:number,y:number,top:number,depth:number,c:number,floor:number){
  const k=-depth
  f.poly([x0,y,0],[x0,y,k],[x0,top,k],[x0,top,0],c,.86)
  f.poly([x1,y,k],[x1,y,0],[x1,top,0],[x1,top,k],c,.86)
  f.poly([x0,top,k],[x1,top,k],[x1,top,0],[x0,top,0],c,.7)
  f.poly([x0,y,0],[x1,y,0],[x1,y,k],[x0,y,k],floor)
  f.panel((x0+x1)/2,y,x1-x0,top-y,k,c)
}

/** The ring moved inwards by d along mitred corners. Edges must be longer than the setback removes. */
export function inset(ring:readonly Point[],d:number):Point[]{
  return ring.map((p,i)=>{
    const a=ring[(i+ring.length-1)%ring.length],c=ring[(i+1)%ring.length]
    const l=Math.hypot(p[0]-a[0],p[1]-a[1]),m=Math.hypot(c[0]-p[0],c[1]-p[1])
    const n:Point=[(p[1]-a[1])/l,-(p[0]-a[0])/l],q:Point=[(c[1]-p[1])/m,-(c[0]-p[0])/m]
    const k=d/(1+n[0]*q[0]+n[1]*q[1])
    return [p[0]+(n[0]+q[0])*k,p[1]+(n[1]+q[1])*k]
  })
}

/** Low metal slopes around a narrow flat ridge, for houses with several wings. */
export function hippedRoof(b:Batches,ring:readonly Point[],eave:number,rise:number,d:number,c:number,
  cap:(b:Batches,ring:Point[],y:number,tint:number)=>void){
  const top=inset(ring,d)
  for(const [i,a] of ring.entries()){
    const j=(i+1)%ring.length,f=new Face(a,ring[j],b)
    const at=(p:Point):Vertex=>[(p[0]-f.x)*f.u+(p[1]-f.z)*f.v,eave+rise,-(p[0]-f.x)*f.v+(p[1]-f.z)*f.u]
    f.poly([0,eave,0],[f.length,eave,0],at(top[j]),at(top[i]),c)
  }
  cap(b,top,eave+rise,c)
}
