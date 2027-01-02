import type {Face,Vertex} from '../../../../masonry.ts'
import type {Axis} from '../../../../turnedForms.ts'

type V3=[number,number,number]
const minus=(a:Vertex,b:Vertex):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const scaled=(a:V3,r:number):V3=>{const l=Math.hypot(...a);return [a[0]*r/l,a[1]*r/l,a[2]*r/l]}

/** A straight three-sided bar between two points of the wall frame. */
export function bar(f:Face,a:Vertex,b:Vertex,width:number,col:number){
  const axis=minus(b,a),side=scaled(cross(axis,Math.abs(axis[1])>Math.hypot(axis[0],axis[2])*3?[1,0,0]:[0,1,0]),1)
  const up=scaled(cross(side,axis),1),r=width*.58
  const corner=(p:Vertex,k:number):Vertex=>{
    const c=r*Math.cos(k*2*Math.PI/3),s=r*Math.sin(k*2*Math.PI/3)
    return [p[0]+side[0]*c+up[0]*s,p[1]+side[1]*c+up[1]*s,p[2]+side[2]*c+up[2]*s]
  }
  for(let k=0;k<3;k++)f.poly(corner(a,k),corner(a,k+1),corner(b,k+1),corner(b,k),col,k===1?.82:1)
}

/** A closed polygon of bars round a vertical axis. */
export function hoop(f:Face,[cx,cd]:Axis,y:number,r:number,sides:number,width:number,col:number){
  const at=(i:number):Vertex=>[cx+r*Math.cos(2*Math.PI*i/sides),y,cd+r*Math.sin(2*Math.PI*i/sides)]
  for(let i=0;i<sides;i++)bar(f,at(i),at(i+1),width,col)
}
