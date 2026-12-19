import {longCourtBlock} from './damYards05Plan.ts'
import {Face,type Batches} from './masonry.ts'
import type {Point} from './types.ts'

export function damYards05Walls(b:Batches,id:number,ring:Point[],y:number,bottom:number,top:number,wall:number,lod:number){
  for(const [i,a] of ring.entries()){
    const end=ring[(i+1)%ring.length]
    const f=new Face(a,end,b),width=f.length
    const band=(count:number,sill:number,span:number)=>{
      for(let bay=0;bay<count;bay++){
        const x=width*(bay+.5)/count
        const opening=Math.min(span,width/count*.73)
        f.panel(x,sill,opening,.84,.025,0x4e514b)
        if(lod===0)f.box(x,sill-.03,opening+.08,.095,.081,.07,0xa7a395)
      }
    }
    f.panel(width/2,bottom,width,top-bottom,0,wall,b.stucco,3.64,.67)
    f.box(width/2,top-.035,width,.13,.105,.14,0xbeb6a7)
    if(id===longCourtBlock){
      if(width<12&&f.x< -920){
        band(6,y+1.88,.64)
        // Both seams run across the long roof from its blue-roofed neighbour end.
        for(const at of [16.8,39.1])f.box(width/2,top+.09,width,.16,-at,.23,0xbab1a2,true)
      }
      continue
    }
    if(width>22){
      band(12,top-1.54,1.7)
      if(f.v<0)band(12,y+1.16,1.7)
    }else if(a[1]>-1040&&end[1]>-1040){
      // Raised end above the grey roof, visible next to the three-storey block.
      f.box(width/2,top-.04,width-.16,1.28,-.08,4.35,wall,true)
    }
  }
}
