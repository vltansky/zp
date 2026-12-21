import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

// April 2016: blue gate, projecting balcony with turned balusters, unfinished
// white blockwork. Position and depth inferred from the separate roof at 4-A.
export const place:Place={name:'prymachenko-garage',buildings:[[92000031487,{
  facade:({b,building,ring,bottom,y,top,lod})=>{
    if(ring.length!==4||building.garageEdges?.length!==1)return false
    const [gate]=building.garageEdges
    for(let i=0;i<4;i++){
      const f=new Face(ring[i],ring[(i+1)%4],b),w=f.length,u=w/2
      const slab=y+2.78
      f.panel(u,bottom,w,slab-bottom,0,0xe6d299,b.stucco)
      f.panel(u,slab,w,top-slab,0,0xe2dfd2,b.brick)
      f.box(u,top-.085,w+.1,.12,.14,.18,0x8f8570)
      if(i!==gate)continue
      f.box(u,y-.14,2.93,2.53,.045,.07,0x393934)
      for(const side of [-1,1])f.panel(u+side*.705,y-.13,1.39,2.46,.065,0x237699,b.steel)
      f.box(u,slab-.21,w+.22,.23,1.06,1.08,0xd3c39a)
      f.box(u,slab,w+.19,.16,1.04,.19,0xbfb698)
      f.box(u,slab+.83,w+.25,.13,1.08,.25,0xddd3b4)
      for(const side of [-1,1]){
        f.box(u+side*w*.5,slab,.17,.92,1.03,.2,0xcfc4a8)
        f.box(u+side*w*.5,slab+.83,.19,.13,1.04,1.06,0xd9cdad)
      }
      if(lod===2)continue
      const count=Math.round(w/.24)
      for(let j=1;j<count;j++){
        const a=w*j/count
        f.box(a,slab+.14,.079,.7,.999,.087,0xe1d9c5)
        if(!lod){
          f.box(a,slab+.24,.146,.21,1.028,.146,0xd4cab4)
          f.box(a,slab+.72,.125,.09,1.018,.125,0xede1c2)
        }
      }
      for(let j=0;j<5;j++)f.box(.18+j*(w-.36)/4,top,.095,.1,.46,.62,0xac916b)
      f.panel(u,slab+.1,1.36,2.11,.016,0xb88b39)
      f.box(u,y+1.05,.12,.09,.117,.06,0x473d31)
    }
    return true
  },
}]]}
