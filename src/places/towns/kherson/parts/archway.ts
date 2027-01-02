import type {Face,Vertex} from '../../../../masonry.ts'
import {halfDisc,turned} from '../../../../turnedForms.ts'
import type {Lod} from './masses.ts'

export interface Archway {
  /** The stretch of wall that the arch cuts. */
  x0:number;x1:number
  /** Axis, half the span, springing line and the top of the wall over the arch. */
  x:number;r:number;spring:number;top:number
  /** Front plane and thickness of the wall. */
  d:number;t:number
}

/** A wall with a round opening, from the springing line up. Piers below it are separate boxes. */
export function archway(f:Face,{x0,x1,x,r,spring,top,d,t}:Archway,lod:Lod,col:number,trim?:number){
  const n=lod===2?6:lod?10:18
  const on=(i:number,k:number):Vertex=>[x+r*Math.cos(Math.PI*i/n),spring+r*Math.sin(Math.PI*i/n),k]
  for(const k of [d,d-t]){
    const quad=(a:Vertex,b:Vertex,c:Vertex,e:Vertex)=>k===d?f.poly(a,b,c,e,col):f.poly(e,c,b,a,col,.9)
    quad([x0,spring,k],[x-r,spring,k],[x-r,top,k],[x0,top,k])
    quad([x+r,spring,k],[x1,spring,k],[x1,top,k],[x+r,top,k])
    for(let i=0;i<n;i++){
      const a=on(i,k),b=on(i+1,k)
      quad(b,a,[a[0],top,k],[b[0],top,k])
    }
  }
  for(let i=0;i<n;i++)f.poly(on(i,d),on(i+1,d),on(i+1,d-t),on(i,d-t),col,.82)
  if(trim!==undefined)halfDisc(f,x,spring,r+.32,d+.07,trim,n,r)
}

/** A column with a flared leaf capital. */
export function leafColumn(f:Face,x:number,d:number,y:number,top:number,r:number,lod:Lod,col:number){
  const h=top-y,seg=lod===2?6:lod?10:18,cap=r*2.3
  f.box(x,y,r*2.9,r*.45,d+r*1.45,r*2.9,col,true)
  turned(f,[x,d],[[r*1.35,y+r*.45],[r*1.35,y+r*.7],[r*1.05,y+r],[r,y+h*.3],[r*.86,top-cap],[r*.86,top-cap*.95],[r*1.02,top-cap*.55],[r*1.3,top-r*.3]],seg,col)
  f.box(x,top-r*.3,r*2.9,r*.3,d+r*1.45,r*2.9,col,true)
  if(lod)return
  for(let row=0;row<2;row++)for(let i=0;i<8;i++){
    const a=(i+row/2)*Math.PI/4,q=r*(row?1.12:.98),w=r*.3
    f.box(x+q*Math.cos(a),top-cap*(row?.5:.95),w,cap*.38,d+q*Math.sin(a)+w/2,w,col,true)
  }
}
