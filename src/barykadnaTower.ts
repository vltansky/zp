import * as T from 'three'
import {Face,type Batches} from './masonry.ts'
import type {Elevation,Point} from './types.ts'

export const barykadnaTowerId=1331463300

export function barykadnaTower(b:Batches,p:Point[],height:number,elevation:Elevation,lod:0|1|2,
    cap:(b:Batches,ring:Point[],y:number,tint:number)=>void){
  const ground=p.map(([x,z])=>elevation(x,z))
  const y=ground.reduce((sum,h)=>sum+h,0)/ground.length
  const bottom=Math.min(...ground)-.6
  const roof=y+height
  const ring=T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?p:p.slice().reverse()
  cap(b,ring,roof,0x544842)
  for(const [i,a] of ring.entries()){
    const next=ring[(i+1)%ring.length]
    const f=new Face(a,next,b)
    const mid=f.length/2
    const brick=0xa77458
    f.panel(mid,bottom,f.length,y+1.5-bottom,0,0x96735b,b.brick,2)
    f.panel(mid,y+1.5,f.length,height-1.5,0,brick,b.brick,2)
    // Three stepped bands and the parapet read at distance even when
    // the individual window frames no longer resolve.
    for(const [level,thickness,depth,color] of [
      [1.5,.17,.085,0x725745],[10.3,.25,.09,0x93684d],[10.58,.24,.15,0x825e48],
      [10.85,.22,.205,0x977054],[height-.27,.27,.13,0x6f5140]
    ]){
      f.box(mid,y+level,f.length+.04,thickness,depth,.24,color)
    }
    if(f.length<1.85||f.length>3.25)continue
    for(const [level,w,h] of [[3.9,.64,1.53],[7.7,.67,.88],[height-1.6,.65,.37]]){
      // Window apertures use flat dark planes at distance to keep the
      // exterior geometry cheap and avoid halos from the lit atlas.
      f.panel(mid,y+level,w+.11,h+.12,.01,0x473a33)
      f.panel(mid,y+level+.05,w,h,.018,0x56575a)
      if(lod===2)continue
      f.box(mid,y+level-.08,w+.18,.095,.085,.11,0x826049)
      f.box(mid,y+level+.06,.041,h,.035,.04,0x5d4c41)
      f.box(mid,y+level+h*.55,w,.04,.036,.04,0x5d4c41)
    }
  }
}
