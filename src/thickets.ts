import {onMetalurhivBed} from './places/terrain/metalurhivCut.ts'
import * as T from 'three'
import type {Batch} from './street.ts'
import {winter} from './season.ts'
import {winterBrush} from './winterBrush.ts'
import {parkWalks} from './parkWalks.ts'
import {distance,nearest,random,type Cell,type World} from './geography.ts'
import {canopyCards} from './crownGeometry.ts'
import {encodeSpecies,leaves,unifiedCanopyCard,unifiedLeaves} from './foliage.ts'
import {treeForm} from './treeSurvey.ts'
import {gardenPeak,yardBranch} from './gardenPeaks.ts'
import {patches,branchSite,type Stem} from './woodland.ts'

const up=new T.Vector3(0,1,0)

// Patch heights constrain the top of a group of branches. A sample carries
// no evidence of another trunk, so it never enters the player's collision map.
export function* thickets(batch:Batch,w:World,c:Cell,lod:number,stems:Stem[],avenue:Stem[],clear:(x:number,z:number,h:number)=>boolean){
  if(!c.woodland)return
  // Water polygons have city-wide bounding boxes. A mapped beach or
  // exposed rock page confines the extra layers to the actual shoreline.
  const shore=!!c.stone||c.areas.some(a=>a.woodedShore)
  let count=0
  for(const [u,v,h,natural] of patches(c.i,c.j,c.woodland)){
    if(++count%28===0)yield
    const point=natural||gardenPeak(u,v,c.areas,c.edges)
      ?branchSite(u,v,h,stems,natural?undefined:avenue)
      :yardBranch(u,v,h,c.areas,stems,avenue)
    if(!point)continue
    const [x,z]=point
    if(onMetalurhivBed(w,x,z)||!clear(x,z,h))continue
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
    // The riverbank understory has no trunk behind the cards. Offset
    // three tilted sprays to avoid a dark vertical seam at eye level.
    const bank=natural&&shore
    if(winter&&h<=5){
      winterBrush(batch,x,base,z,width,top,a,lod===2?1:bank?3:2)
      if(lod<2&&!c.water.length)batch.shadow(x,base,z,width*.89)
      continue
    }
    // In winter the bare branches already carry shaded bark and bright snow.
    // Summer's dark leaf tint would turn the accumulated snow charcoal.
    if(winter)tint.multiplyScalar((.73+.26*r())/shade)
    else if(bank)tint.multiplyScalar(.88/shade)
    if(bank&&h<=5&&lod<2){
      for(let k=0;k<3;k++){
        const t=a+2.4*k,dx=Math.sin(t)*width*.16,dz=Math.cos(t)*width*.16
        const q=new T.Quaternion().setFromEuler(new T.Euler(.32,t,.14*Math.cos(t),'YXZ'))
        const y=Math.min(base+.3,w.height(x+dx,z+dz))
        const size=depth*(1-.11*k)
        batch.stamp(unifiedCanopyCard,unifiedLeaves,x+dx,y+size*.34,z+dz,width*.69,size,encodeSpecies(form),q,
          tint.clone().multiplyScalar(.98+.15*k))
      }
      continue
    }
    // Distant LOD 2 woodland patches (>318 m) halve card overdraw with one
    // card per patch while stems keep both crossed crown planes.
    const cards=lod<2?2:1
    for(let i=0;i<cards;i++){
      const q=new T.Quaternion().setFromAxisAngle(up,a+i*Math.PI*.5)
      if(bank)batch.stamp(unifiedCanopyCard,unifiedLeaves,x,base+top-depth*.52,z,width*(1-i*.19),depth,encodeSpecies(form),q,tint)
      else batch.stamp(canopyCards[form],leaves[form],x,base+top-depth*.52,z,width*(1-i*.19),depth,1,q,tint)
    }
    // Blended contact quads change the HDR water mask where they extend
    // past a river bank. Tall branches already share their stem's shadow.
    if(lod<2&&h<=5&&!c.water.length)batch.shadow(x,base,z,width*1.08)
  }
}
