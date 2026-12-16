import * as T from 'three'
import type {Batch} from './street.ts'
import {random,type Cell,type World} from './geography.ts'
import {canopyCards} from './crownGeometry.ts'
import {leaves} from './foliage.ts'
import {patches,branchSite,type Stem} from './woodland.ts'

const up=new T.Vector3(0,1,0)

// Patch heights constrain the top of a group of branches. A sample carries
// no evidence of another trunk, so it never enters the player's collision map.
export function* thickets(batch:Batch,w:World,c:Cell,lod:number,stems:Stem[],clear:(x:number,z:number,h:number)=>boolean){
  if(!c.woodland)return
  let count=0
  for(const [u,v,h,natural] of patches(c.i,c.j,c.woodland)){
    if(!natural)continue
    if(++count%28===0)yield
    const point=branchSite(u,v,h,stems)
    if(!point)continue
    const [x,z]=point
    if(!clear(x,z,h))continue
    const r=random(Math.imul(u,73856093)^Math.imul(v,19349663))
    const a=r()*Math.PI,form=r()<.55?0:2
    const width=Math.min(10,3.6+h*.56)*(.76+.32*r())
    const top=h*(.82+.18*r())
    const depth=h<=5?top*1.2:top*(.63+.21*r())
    const base=w.height(x,z)
    const shade=.24+r()*.23
    const tint=new T.Color(shade*(.76+r()*.22),shade,shade*(.81+r()*.46))
    for(let i=0;i<2;i++){
      const q=new T.Quaternion().setFromAxisAngle(up,a+i*Math.PI*.5)
      batch.stamp(canopyCards[form],leaves[form],x,base+top-depth*.52,z,width*(1-i*.19),depth,1,q,tint)
    }
    // Blended contact quads change the HDR water mask where they extend
    // past a river bank. Tall branches already share their stem's shadow.
    if(lod<2&&h<=5&&!c.water.length)batch.shadow(x,base,z,width*1.08)
  }
}
