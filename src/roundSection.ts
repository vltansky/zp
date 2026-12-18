import type {Face,Vertex} from './masonry.ts'
import {Vector3} from 'three'

// Adjacent lengths share the same ring, including at elbows. Carry the first
// normal along the centreline so thin stems don't twist through their own axis.
export function roundSection(f:Face,path:Vertex[],radius:number,tone:number,sides=6,tip=radius){
  const points=path.map(v=>new Vector3(...v))
  let normal=new Vector3(0,0,1),previous:Vertex[]=[]
  for(let i=0;i<points.length;i++){
    const p=points[i]
    const axis=new Vector3().subVectors(points[i+1]??p,points[i-1]??p).normalize()
    if(Math.abs(axis.dot(normal))>.995)normal.set(0,Math.abs(axis.y)<.95?1:0,Math.abs(axis.y)<.95?0:1)
    normal.addScaledVector(axis,-axis.dot(normal)).normalize()
    const cross=new Vector3().crossVectors(axis,normal)
    const r=radius+(tip-radius)*i/(points.length-1)
    const row=Array.from({length:sides},(_,j):Vertex=>{
      const a=2*Math.PI*j/sides
      return p.clone().addScaledVector(normal,r*Math.cos(a)).addScaledVector(cross,r*Math.sin(a)).toArray()
    })
    if(i)for(let j=0;j<sides;j++){
      const k=(j+1)%sides
      f.poly(previous[j],previous[k],row[k],row[j],tone)
    }
    previous=row
  }
}

