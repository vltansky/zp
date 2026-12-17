import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest,inArea,key,type Cell} from '../src/geography.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import {streetLimits} from '../src/streetPlan.ts'
import {onPaving,pavement} from '../src/pavement.ts'
import {paved} from '../src/groundGrid.ts'
import {inCrossing} from '../src/crossings.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {forecourt} from '../src/culturePlan.ts'
import {across,along,midline} from '../src/damba.ts'
import {frontCourt} from '../src/civicPlan.ts'
import {restaurantCourt} from '../src/restaurantCourt.ts'
import {vergeCrowns} from '../src/vergeCrowns.ts'
import {shopPaving} from '../src/shopPaving.ts'
import type {Point} from '../src/types.ts'

type Peak=[x:number,z:number,h:number,width:number,reason:string]
type Option=[x:number,z:number,now:number,earlier:number,green:number,score:number]
type Offset=[...Peak,...Option]
const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(false),'base64')).toString()))
const native=JSON.parse(readFileSync(new URL('./trees.json',import.meta.url),'utf8'))
const limits=new WeakMap<Cell,ReturnType<typeof edges>>()
function edges(c:Cell){
  return {...streetLimits(c,w),...pavement(w,c),aprons:c.walls.flatMap(b=>shopPaving(w,b))}
}
function borders(c:Cell){
  if(!limits.has(c))limits.set(c,edges(c))
  return limits.get(c)!
}
function blocked(c:Cell,x:number,z:number,h:number){
  if(w.wall(x,z,h*.22))return 'wall'
  if(c.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w*.5+.85))return 'road'
  const {walks,onWalk}=borders(c)
  return onPaving(walks,x,z)||onWalk(x,z)?'path':''
}

function peaks(){
  const rows:Peak[]=[]
  for(const [i,j,e] of native.pages){
    const c=w.cells.get(key(i,j))
    if(!c||!c.buildings.length&&!c.edges.length)continue
    for(const [x,z,h,d] of decodeCrowns(i,j,e)){
      if(h<8||Math.hypot(x,z+144)<145||!w.wall(x,z,36))continue
      const reason=blocked(c,x,z,h)
      if(reason)rows.push([x,z,h,d,reason])
    }
  }
  return rows
}

const bins=new Map<number,Point[]>()
function reserve([x,z]:number[]){
  const k=key(Math.floor(x/10),Math.floor(z/10))
  if(!bins.has(k))bins.set(k,[])
  bins.get(k)!.push([x,z])
}
function crowded(x:number,z:number,ox:number,oz:number,r:number){
  const i=Math.floor(x/10),j=Math.floor(z/10)
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    if(bins.get(key(a,b))?.some(([u,v])=>(u!==ox||v!==oz)&&Math.hypot(u-x,v-z)<r))return true
  }
  return false
}

const housing=new Set(['apartments','residential','dormitory','school','university','kindergarten','college'])
const excluded=new Set(['pitch','parking','sand','pedestrian','playground','water','flowerbed','wood'])
function clear([ox,oz,h,d]:Peak,[x,z]:Option){
  if(Math.hypot(x,z+144)<145||crowded(x,z,ox,oz,Math.max(8,d*.95)))return false
  if(w.wall(x,z,Math.max(3.35,h*.24,d*.44))||w.wet(x,z))return false
  if(paved(x,z)||frontCourt(x,z)||forecourt(x,z)||restaurantCourt(x,z))return false
  const c=w.near(x,z),p:Point=[x,z]
  const u=along(x,z)
  if(u> -25&&u<910&&Math.abs(across(x,z)-midline(u))<75)return false
  if(x>0&&x<280&&z> -525&&z< -326)return false
  if(!c.casters.some(b=>housing.has(b.type)&&b.p.some((a,i)=>distance(p,nearest(x,z,a,b.p[(i+1)%b.p.length]))<29)))return false
  if(c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w*.5+1.35))return false
  if(c.covers.some(d=>distance(d.p[0],p)<6))return false
  if(c.crossings.some(a=>inCrossing(a,x,z,2))||c.areas.some(a=>excluded.has(a.type)&&inArea(x,z,a)))return false
  if(w.city.places.some(q=>distance(p,nearest(x,z,q.p,q.target))<Math.max(8,h*.55)))return false
  if(c.walks.some(d=>d.to&&distance(p,nearest(x,z,d.p,d.to))<2.35))return false
  if(w.approaches.some(a=>a.paved(x,z)))return false
  const {onWalk,onPlatform,walks,margins}=borders(c)
  if(onWalk(x,z)||onPlatform(x,z)||onPaving(walks,x,z)||onPaving(margins,x,z))return false
  if(borders(c).aprons.some(a=>{
    const dx=x-a.x,dz=z-a.z,cos=Math.cos(a.angle),sin=Math.sin(a.angle)
    const u=dx*cos+dz*sin-a.start,v=dz*cos-dx*sin
    return u>=-1&&u<=a.width+1&&v>=-1&&v<=a.depth+1
  }))return false
  if(c.items.some(o=>distance(o.p,p)<2.8))return false
  return true
}

function select(groups:[Peak,Option[]][]){
  for(const [i,j,e] of w.city.trees!.pages)for(const p of decodeCrowns(i,j,e))reserve(p)
  for(const [x,z] of w.city.trees!.nodes)reserve([x,z])
  for(const row of w.city.trees!.rows??[])row.stems.forEach(reserve)
  for(const list of vergeCrowns.values())list.forEach(reserve)
  for(const list of avenueLayout(w).values())for(const f of list)reserve(f.p)
  const accepted:Offset[]=[]
  // A stronger crown owns the gap first, regardless of tile order.
  groups.sort((a,b)=>b[1][0][5]-a[1][0][5]||a[0][0]-b[0][0]||a[0][1]-b[0][1])
  for(const [peak,choices] of groups){
    // Require corroboration across both height estimates and the 2016
    // summer composite before recovering a stem near a street or facade.
    const target=choices.find(p=>p[4]>=10&&p[2]>=.82*peak[2]&&p[3]>=.64*peak[2]&&clear(peak,p))
    if(!target)continue
    accepted.push([...peak,...target])
    reserve(target)
  }
  return accepted
}
process.stdout.write(JSON.stringify(process.argv[2]==='peaks'?peaks():select(JSON.parse(readFileSync(0,'utf8'))))+'\n')
