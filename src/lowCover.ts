import {decodeCrowns,type LowCover} from './treeSurvey.ts'
import {distance,inArea,key,nearest,type Cell,type World} from './geography.ts'
import {pavement,onPaving} from './pavement.ts'
import {restaurantCourt} from './restaurantCourt.ts'
import {paved} from './groundGrid.ts'
import {frontCourt} from './civicPlan.ts'
import {forecourt} from './culturePlan.ts'
import {along,across,midline} from './damba.ts'

function occupied(w:World,c:Cell,x:number,z:number){
  // The nearest stem can be just outside the current tile. Never create
  // empty neighbour pages while searching for survey conflicts.
  for(let u=c.i-1;u<=c.i+1;u++)for(let v=c.j-1;v<=c.j+1;v++){
    const page=w.cells.get(key(u,v))
    if(!page)continue
    if(page.items.some(o=>distance(o.p,[x,z])<(o.type==='tree'?3.5:1.7)))return true
    if(page.crowns)for(const [a,b,,d] of decodeCrowns(u,v,page.crowns)){
      if(Math.hypot(a-x,b-z)<d*.5+1.1)return true
    }
  }
  return c.treeRows?.some(r=>r.stems.some(([a,b,,d])=>Math.hypot(a-x,b-z)<d*.5+1.1))
}

const groups=new WeakMap<Cell,LowCover[]>()
export function lowCover(w:World,c:Cell,excluded:(x:number,z:number)=>boolean){
  const ready=groups.get(c)
  if(ready)return ready
  const {walks,margins}=pavement(w,c)
  const patches=(c.low??[]).filter(([x,z])=>{
    // Survey maxima say nothing about species or planting date. Leave
    // authored gardens and civic space under their original ownership.
    if(Math.hypot(x,z+144)<120||frontCourt(x,z)||forecourt(x,z)||restaurantCourt(x,z)||paved(x,z))return false
    const u=along(x,z)
    if(u> -13&&u<890&&Math.abs(across(x,z)-midline(u))<35)return false
    if(excluded(x,z)||onPaving(walks,x,z)||onPaving(margins,x,z))return false
    if(w.wall(x,z,1.35)||w.wet(x,z)||occupied(w,c,x,z))return false
    if(w.city.places.some(o=>distance([x,z],nearest(x,z,o.p,o.target))<3))return false
    if(c.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<2.87))return false
    if(c.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w*.5+1.55))return false
    if(c.covers.some(r=>distance([x,z],r.p[0])<4.5||(['pitch','playground'].includes(r.kind)&&inArea(x,z,{type:r.kind,p:r.p}))))return false
    return !c.areas.some(a=>['pitch','parking','water','pedestrian','flowerbed','sand','playground'].includes(a.type)&&inArea(x,z,a))
  })
  groups.set(c,patches)
  return patches
}
