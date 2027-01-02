import {Face,type Batches} from '../../../../masonry.ts'
import type {Point} from '../../../../types.ts'
import {outward} from './blocks.ts'

/** A regular polygon round a centre, running the way outward faces need. */
export const polygon=([x,z]:Point,r:number,sides:number,turn=0)=>outward(Array.from({length:sides},(_,i):Point=>{
  const a=turn+2*Math.PI*i/sides
  return [x+r*Math.cos(a),z+r*Math.sin(a)]
}))

/** One outward face for every side of a ring. */
export const sides=(b:Batches,ring:readonly Point[])=>ring.map((p,i)=>new Face(p,ring[(i+1)%ring.length],b))
