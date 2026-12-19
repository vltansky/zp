import {CylinderGeometry} from 'three'
import {collegePlanters} from './collegeGrounds.ts'
import {annualPatch} from './flowerbeds.ts'
import {size,type Cell,type World} from './geography.ts'
import type {Batch} from './street.ts'

const masonry=new CylinderGeometry(.5,.5,1,48)
const distant=new CylinderGeometry(.5,.5,1,20)
const flowers=[0xd48b43,0xd9ac44,0xad4851,0xe5c381,0xcf6246]

export function collegeGarden(batch:Batch,w:World,c:Cell,lod:number){
  for(const {p:[x,z],radius,height,tree} of collegePlanters){
    // One page owns the entire ring. Only tessellation and the flowers
    // change with distance, so the rim does not disappear at a page seam.
    if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j)continue
    const y=w.height(x,z),d=2*radius,near=lod===0
    const shape=lod<2?masonry:distant
    const base=Math.min(w.height(x-radius,z),w.height(x+radius,z),w.height(x,z-radius),w.height(x,z+radius))-.1
    const courses=near?4:1,top=y+height-.055
    const course=(top-base)/courses
    for(let i=0;i<courses;i++){
      batch.block(x,base+(i+.5)*course,z,d-.04,course-(near?.009:0),d-.04,[0x8c8278,0x827a72,0x9b9286,0x8c8177][i],0,shape)
    }
    batch.block(x,top+.024,z,d,.058,d,0x9b5138,0,shape)
    batch.block(x,top+.052,z,d-.29,.016,d-.29,0x554036,0,shape)
    if(lod===2)continue
    const n=Math.round(radius*6)
    for(let i=0;i<n;i++){
      if(!near&&i%2)continue
      const a=i*2*Math.PI/n+tree*.43,r=radius-.47+.045*Math.sin(i*32.5)
      annualPatch(batch,x+r*Math.cos(a),top+.063,z+r*Math.sin(a),-a+1.57,.53+.13*Math.sin(i*12.71),flowers[(i+Math.floor(tree))%flowers.length],near)
    }
  }
}
