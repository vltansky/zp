import {untilSpring} from './snowCover.ts'
import {surveyedTyreRim,tyreBed} from './tyreBed.ts'
import {court179Shrubs,metalurhiv22Apron,metalurhiv22Beds} from './gagarinYardsSector10Plan.ts'
import {metalYards15svDivider} from './metalYards15sv.ts'
import {tyreSite} from './entryYards.ts'
import * as T from 'three'
import {lotBeds} from './lotFence.ts'
import {distance,inArea,key,nearest,size,random,type Cell,type World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import {leaves} from './foliage.ts'
import {undergrowth} from './canopy.ts'
import {annualPatch} from './flowerbeds.ts'
import {paved} from './groundGrid.ts'
import {onShopPlot,shopPlots} from './shopPaving.ts'

// A clump of narrow recurved leaves. The crease along each midrib
// catches sunlight even when looking lengthwise down the verge.
function rosette(){
  const r=random(467),p:number[]=[],colors:number[]=[],indices:number[]=[]
  for(let i=0;i<14;i++){
    const a=i*2.4+r()*.22,c=Math.cos(a),s=Math.sin(a)
    const l=.51+.52*r(),w=.025+.038*r(),reach=.18+.41*r(),fall=reach*1.26
    const green=.26+.48*r()
    for(let j=0;j<=3;j++){
      const t=j/3,radius=.032+reach*t**1.49,h=l*(t-t*t*t*fall)
      const width=w*(j===3?.014:Math.sin(.51+t*2.39)),v=(.27+.73*t)*green
      const k=p.length/3
      for(let e=-1;e<=1;e++){
        p.push(c*radius-s*width*e,h+(e?0:width*.58),s*radius+c*width*e)
        colors.push(v*.53,v*(e?1:.83),v*.33)
      }
      if(j)indices.push(k-3,k,k+1,k+1,k-2,k-3,k-2,k+1,k+2,k+2,k-1,k-2)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.name='garden-leaves'
  return g
}
const blades=rosette(),mat=untilSpring(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
const up=new T.Vector3(0,1,0)

function crowded(w:World,x:number,z:number){
  for(let i=Math.floor((x-1.59)/size);i<=Math.floor((x+1.59)/size);i++){
    for(let j=Math.floor((z-1.59)/size);j<=Math.floor((z+1.59)/size);j++){
      if(w.cells.get(key(i,j))?.low?.some(([u,v])=>Math.hypot(u-x,v-z)<1.59))return true
    }
  }
  return false
}

// Baked garden patches predate later aprons and shop paving. Those painters
// run after paintGardens and cover the soil, so a root there would stand on
// slabs. Re-check every patch against the current hard-ground plan.
const hardAreas=new Set(['parking','pedestrian','square'])
function hardGround(w:World,c:Cell,x:number,z:number){
  return paved(x,z)||onShopPlot(shopPlots(w,c),x,z)||c.areas.some(a=>hardAreas.has(a.type)&&inArea(x,z,a))
}

export function frontPlants(batch:Batch,c:Cell,w:World,lod:number,blocks:Blocker[]){
  for(const patch of metalYards15svDivider(c))undergrowth(batch,w,leaves,patch,!lod)
  for(const patch of court179Shrubs){
    const [x,z]=patch
    if(Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j)undergrowth(batch,w,leaves,patch,!lod)
  }
  for(const {p:[x,z],r,paint} of metalurhiv22Beds){
    if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j)continue
    const y=w.height(x,z)
    surveyedTyreRim(batch,x,y,z,r,paint)
    if(lod<2){
      for(const [u,v,h] of [[0,0,.66],[.14,-.045,.44],[-.12,.11,.37]].slice(0,lod?1:3)){
        batch.stamp(blades,mat,x+u,y+.16,z+v,.48,h,.48,new T.Quaternion(),0x8a975e)
      }
    }
    if(!lod)batch.shadow(x,y,z,r*2.32)
    blocks.push([x,z,r])
  }
  if(lod<2)for(const {x,z,bush} of lotBeds(c,random)){
    if(hardGround(w,c,x,z)||crowded(w,x,z)||w.wet(x,z)||w.wall(x,z,.3)||
      c.edges.some(e=>distance(nearest(x,z,e.a,e.b),[x,z])<e.r.w/2+1.1))continue
    const rnd=random(Math.round(x*873+z*451)),angle=rnd()*Math.PI
    if(bush)undergrowth(batch,w,leaves,[x,z,6+rnd()*8,rnd()*4],false)
    else annualPatch(batch,x,w.height(x,z),z,angle,.7+.4*rnd(),rnd()<.4?0xffb73e:rnd()<.5?0xad4943:0xf5e6cb,!lod)
  }
  if(lod>1||!c.gardens)return
  for(const [x,z,kind] of c.gardens){
    if(kind<0||w.near(x,z)!==c||metalurhiv22Apron(x,z)||hardGround(w,c,x,z))continue
    // Existing surveyed clumps take priority. Their foliage already
    // covers the soil, even when the original peak lies on a tile seam.
    if(crowded(w,x,z)||c.covers.some(r=>r.play&&inArea(x,z,{type:r.kind,p:r.p})))continue
    const rnd=random(Math.round(x*873+z*451)),axis=rnd()*Math.PI
    if(kind===2){
      undergrowth(batch,w,leaves,[x,z,5+rnd()*5,3+rnd()*5],lod===0)
    }
    const bloom=rnd()
    if(kind===1&&bloom<.28){
      const tint=bloom<.087?0xffb73e:bloom<.18?0xad4943:0xf5e6cb
      if(bloom<.24&&tyreSite(c,x,z,w.wall(x,z,.52)||w.wet(x,z))){
        tyreBed(batch,x,w.height(x,z),z,axis,tint,!lod)
        continue
      }
      annualPatch(batch,x,w.height(x,z),z,axis,.69+.47*rnd(),tint,!lod)
    }
    if(lod)continue
    const n=kind===2?2:4
    for(let i=0;i<n;i++){
      const a=axis+2.4*i,t=kind===1&&i===0?0:.19+.62*rnd()
      const u=x+t*Math.cos(a),v=z+t*Math.sin(a),y=w.height(u,v)
      const size=.21+.39*rnd(),h=size*(.62+.79*rnd())
      batch.stamp(blades,mat,u,y-.026,v,size,h,size,new T.Quaternion().setFromAxisAngle(up,a),
        i%2?0x838b62:0x9b865f)
      batch.shadow(u,y,v,size*1.29,size*1.07,a)
    }
  }
}
