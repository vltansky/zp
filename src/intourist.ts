import {Face,type Batches} from './masonry.ts'
import type {Point} from './types.ts'

// The long east face looks onto Festival Square. The stepped return is only
// mapped as a building part, so the glazing on the rear remains an estimate.
export function intourist(b:Batches,ring:Point[],top:number,bottom:number,lod:number,flags:(f:Face,x:number,y:number,lod:number)=>void){
  const base=top-30,stone=0xdbc290
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
    f.panel(m,bottom,w,top-bottom,0,0x78967b)
    f.panel(m,bottom,w,base-bottom,.04,0x20455a)
    const count=Math.max(2,Math.round(w/3.31)),bay=w/count
    for(let j=0;j<count;j++){
      const x=bay*(j+.5)
      if(lod<2)f.box(j*bay,bottom,.096,base-bottom,.14,.15,0x829499)
      for(let k=0;k<9;k++){
        const y=base+2.89*k
        f.panel(x,y+1.05,bay-.31,1.52,.085,0x526572)
        f.box(x,y,bay-.04,1.02,.73,.8,stone,true)
        if(!lod){
          f.box(x,y+1.04,.069,1.53,.13,.055,0xdddcd5)
          f.box(x,y+1.02,bay,.068,.77,.12,0x564a40)
        }
      }
      f.box(j*bay,base,.14,26.03,.83,.89,0x967150,true)
    }
    for(let k=0;k<4;k++)f.box(m,base-2.24*k,w,.095,.15,.16,0x72858a)
    f.panel(m,base+26.02,w,3.77,.07,0x354857)
    for(let j=0;j<=count;j+=2)f.box(j*bay,base+26,.45,3.78,.43,.5,stone,true)
    f.box(m,top-.31,w+.83,.34,.94,1.05,stone,true)
    if(i===0){
      flags(f,w-6,base,lod)
      f.box(w-9,top,12.3,4.32,-.32,4.88,0xbab9ad,true)
      f.panel(w-9,top+.42,10.81,3.49,-.29,0x252b30)
      f.text('HOTEL INTOURIST',m-4,top+.38,1.82,.13,0xe5e3dc)
      for(const s of [-1,1])f.box(w-6+s*3.26,base-7.72,.52,6.21,.84,.88,stone,true)
      f.box(w-6,base-1.58,7.06,.52,.84,.89,stone,true)
    }
  }
}
