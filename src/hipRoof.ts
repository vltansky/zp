import {roofBounds} from './roofBounds.ts'
import * as T from 'three'
import {Face,hash,type Batches} from './masonry.ts'
import type {Point} from './types.ts'
import {insetRing} from './shevchenkoPlan.ts'

// A hipped roof for an arbitrary clockwise footprint. The ridge is a short
// flat cap on the inset ring; from street level it reads as hips and valleys.
export function hipRoof(b:Batches,ring:Point[],top:number,seed:number,tint:number,lod:0|1|2,chimneys=true){
  const eave=insetRing(ring,-.42)
  let ridge:Point[]|undefined,d=5.4
  for(;d>1.6&&!(ridge=insetRing(ring,d));d*=.8);
  if(!ridge||!eave)return false
  const outside=roofBounds(ring)
  if(!ridge.every(([x,z])=>outside(x,z)<=.01)||
     !eave.every(([x,z])=>outside(x,z)<=.42*Math.SQRT2+.01))return 'flat'
  const buf=b.plain,rise=d*.6,peak=top+rise,n=ring.length
  for(let i=0;i<n;i++){
    const j=(i+1)%n,shade=.84+.16*hash(seed+i)
    const start=buf.positions.length/3
    for(const [p,y] of [[eave[i],top-.06],[eave[j],top-.06],[ridge[j],peak],[ridge[i],peak]] as const){
      buf.vertex(p[0],y,p[1],tint,0,0,shade)
    }
    buf.indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  const start=buf.positions.length/3
  for(const [x,z] of ridge)buf.vertex(x,peak,z,tint,0,0,.95)
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(ridge.map(([x,z])=>new T.Vector2(x,z)),[])){
    buf.indices.push(start+k,start+j,start+i)
  }
  if(!chimneys)return true
  // At skyline distance a single capped volume preserves the ridge profile
  // without doubling the vertex count for the narrow coping.
  for(let i=0;i<n;i++){
    const f=new Face(ridge[i],ridge[(i+1)%n],b)
    if(f.length<6)continue
    const at=f.length*(.25+.5*hash(seed*7+i))
    if(lod===2){
      f.box(at,peak-.9,.78,2.04,.63,.78,0x815744,true)
      continue
    }
    f.box(at,peak-.9,.62,1.95,.55,.62,0x8c5a48,true)
    f.box(at,peak+1.02,.78,.12,.63,.78,0x6d6560,true)
  }
  return true
}
