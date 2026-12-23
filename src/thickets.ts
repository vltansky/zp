import * as T from 'three'
import type {Batch} from './street.ts'
import {parkWalks} from './parkWalks.ts'
import {distance,nearest,random,type Cell,type World} from './geography.ts'
import {canopyCards} from './crownGeometry.ts'
import {leaves} from './foliage.ts'
import {treeForm} from './treeSurvey.ts'
import {gardenPeak,yardBranch} from './gardenPeaks.ts'
import {patches,branchSite,type Stem} from './woodland.ts'

const up=new T.Vector3(0,1,0)

// Patch heights constrain the top of a group of branches. A sample carries
// no evidence of another trunk, so it never enters the player's collision map.
export function* thickets(batch:Batch,w:World,c:Cell,lod:number,stems:Stem[],avenue:Stem[],clear:(x:number,z:number,h:number)=>boolean){
  if(!c.woodland)return
  let count=0
  for(const [u,v,h,natural] of patches(c.i,c.j,c.woodland)){
    if(++count%28===0)yield
    const point=natural||gardenPeak(u,v,c.areas,c.edges)
      ?branchSite(u,v,h,stems,natural?undefined:avenue)
      :yardBranch(u,v,h,c.areas,stems,avenue)
    if(!point)continue
    const [x,z]=point
    if(!clear(x,z,h))continue
    // A tall crown can overhang an alley. Low foliage must leave the
    // entire walkway and the space in front of benches open.
    if(!natural&&h<=5&&(c.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+3)||
      c.items.some(item=>distance(item.p,[x,z])<3)||parkWalks(w,c).some(f=>Math.hypot(x-f.x,z-f.z)<3)))continue
    const r=random(Math.imul(u,73856093)^Math.imul(v,19349663))
    // Woods and gullies take the woodland mix, gardens the yard mix.
    const a=r()*Math.PI,form=treeForm('unknown',Math.floor(r()*1e6),natural?'wood':'yard')
    const width=Math.min(10,3.6+h*.56)*(.76+.32*r())
    const top=h*(.82+.18*r())
    const thickness=h<=5?top*1.2:top*(.63+.21*r())
    // Overhanging garden branches must clear pedestrians even when
    // a surveyed peak sits just above the shrub height threshold.
    const depth=natural||h<=5?thickness:Math.min(thickness,top-2.6)
    const base=w.height(x,z)
    const shade=.24+r()*.23
    const tint=new T.Color(shade*(.76+r()*.22),shade,shade*(.81+r()*.46))
    // Distant LOD 2 woodland patches (>318 m) halve card overdraw with one
    // card per patch while stems keep both crossed crown planes.
    const cards=lod<2?2:1
    for(let i=0;i<cards;i++){
      const q=new T.Quaternion().setFromAxisAngle(up,a+i*Math.PI*.5)
      batch.stamp(canopyCards[form],leaves[form],x,base+top-depth*.52,z,width*(1-i*.19),depth,1,q,tint)
    }
    // Blended contact quads change the HDR water mask where they extend
    // past a river bank. Tall branches already share their stem's shadow.
    if(lod<2&&h<=5&&!c.water.length)batch.shadow(x,base,z,width*1.08)
  }
}
