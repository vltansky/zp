import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {readFileSync} from 'node:fs'
import {World,distance,nearest,inArea,key} from '../src/geography.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import {streetLimits} from '../src/streetPlan.ts'
import {onPaving,pavement} from '../src/pavement.ts'
import {shopPaving} from '../src/shopPaving.ts'
import {paved} from '../src/groundGrid.ts'
import {metalYards10swTrees} from '../src/metalYards10swTrees.ts'
import {metalYards15svShade} from '../src/metalYards15sv.ts'
import {metalurhiv22FarTrees} from '../src/gagarinYardsSector10Plan.ts'
import {vergeTrees} from '../src/islandCourt.ts'
import {trehubenkaCourtCanopy} from '../src/playTrees.ts'
import {gagarina129Crowns,gagarinaBirches} from '../src/gagarina129Plan.ts'
import {quarter08Crowns} from '../src/quarter08.ts'
import {quarter18Crowns} from '../src/quarter18.ts'
import {quarter19Crowns} from '../src/quarter19.ts'
import {sobornyi155Crowns} from '../src/quarter20.ts'
import {quarter21Crowns} from '../src/quarter21.ts'
import {quarter22Crowns} from '../src/quarter22.ts'
import {quarter24Crowns} from '../src/quarter24.ts'
import type {City} from '../src/types.ts'

// Always use the base survey. Including a previous pass in this index
// would reject its own points and alternate the output on every rebuild.
const read=(name:string)=>JSON.parse(readFileSync(new URL('./'+name+'.json',import.meta.url),'utf8'))
const mode=process.argv[2]
const city:City=mode==='fill'?JSON.parse(gunzipSync(Buffer.from(cityPayload(true,false),'base64')).toString()):
  {...read('city'),trees:read('trees'),details:read('details'),signals:read('signals')}
if(mode!=='fill')city.areas.push(...read('hardscape'))
const w=new World(city)

function strips(minWidth:number){
  const result=[]
  for(const [b,doors] of w.doors){
    const d=doors[0],e=doors.at(-1)!
    if(doors.length<2||!d.to||!e.to||!['lane','setback'].includes(d.source))continue
    const len=distance(d.p,e.p),wide=distance(d.to,d.p)
    if(len===0||wide<minWidth)continue
    const u=(e.p[0]-d.p[0])/len,v=(e.p[1]-d.p[1])/len
    const normal=Math.sign((d.to[1]-d.p[1])*u-(d.to[0]-d.p[0])*v)
    result.push({id:b.id,x0:d.p[0],z0:d.p[1],u,v,len,normal,wide,ext:len/(doors.length-1)/2})
  }
  return result
}

type Candidate=[x:number,z:number,height:number,older:number,green:number,score:number,way:number]

function clear(x:number,z:number,h:number,broad=false){
  const c=w.near(x,z),p:[number,number]=[x,z],{onWalk,onPlatform}=streetLimits(c,w)
  if(Math.hypot(x,z+144)<135||w.wall(x,z,Math.max(2.6,h*.23))||w.wet(x,z)||paved(x,z))return false
  if(w.city.places.some(d=>distance(p,nearest(x,z,d.p,d.target))<Math.max(7,h*.5)))return false
  if(c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w*.5+1.17))return false
  if(onWalk(x,z)||onPlatform(x,z)||onPaving(pavement(w,c).walks,x,z))return false
  if(c.walks.some(d=>d.to&&distance(p,nearest(x,z,d.p,d.to))<1.86))return false
  if(c.areas.some(a=>['pitch','parking','sand','pedestrian','playground'].includes(a.type)&&inArea(x,z,a)))return false
  if(c.covers.some(d=>distance(d.p[0],p)<6))return false
  // Query a one-page halo before accepting any centre near a seam.
  for(let u=c.i-1;u<=c.i+1;u++)for(let v=c.j-1;v<=c.j+1;v++){
    const a=w.cells.get(key(u,v))
    if(!a)continue
    if(a.items.some(o=>distance(o.p,p)<(o.type==='tree'?7:2.7)))return false
    if(a.treeRows?.some(r=>r.stems.some(([a,b])=>Math.hypot(x-a,z-b)<7)))return false
    if(a.crowns)for(const [cx,cz,,d] of decodeCrowns(u,v,a.crowns)){
      if(Math.hypot(x-cx,z-cz)<(broad?Math.max(9,d*.5+4):Math.max(6.5,d*.5+2.75)))return false
    }
  }
  return true
}

function select(rows:Candidate[]){
  const selected:Candidate[]=[]
  // Stronger evidence wins across intersecting strips. Break ties by
  // position so a change in the building iteration order cannot move a tree.
  for(const row of rows.sort((a,b)=>b[5]-a[5]||a[0]-b[0]||a[1]-b[1]||a[6]-b[6])){
    if(row[4]>=5&&clear(row[0],row[1],row[2])&&selected.every(p=>Math.hypot(p[0]-row[0],p[1]-row[1])>=10))selected.push(row)
  }
  return selected
}

type Sample=[x:number,z:number,kind:number,way:number]
function gardens(rows:Sample[]){
  const aprons=new Map<number,ReturnType<typeof shopPaving>>()
  const selected:Sample[]=[],bins=new Map<number,Sample[]>()
  // Place the best-supported clusters first. A world-space priority breaks
  // up the sampling grid without jittering a plant onto a walk.
  const rank=([x,z]:Sample)=>Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)
  for(const row of rows.sort((a,b)=>b[2]-a[2]||rank(a)-rank(b)||a[3]-b[3])){
    const [x,z,kind]=row,p:[number,number]=[x,z],c=w.near(x,z)
    if(Math.hypot(x,z+144)<145||w.wall(x,z,1.45)||w.wet(x,z)||paved(x,z))continue
    if(city.places.some(d=>distance(p,nearest(x,z,d.p,d.target))<4.5))continue
    if(c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w*.5+1.08))continue
    if(c.walks.some(d=>d.to&&distance(p,nearest(x,z,d.p,d.to))<1.93))continue
    if(c.areas.some(a=>['pitch','parking','sand','pedestrian','playground','flowerbed'].includes(a.type)&&inArea(x,z,a)))continue
    if(c.covers.some(d=>distance(d.p[0],p)<5))continue
    const {onWalk,onPlatform}=streetLimits(c,w)
    const {walks,margins}=pavement(w,c)
    if(onWalk(x,z)||onPlatform(x,z)||onPaving(walks,x,z)||onPaving(margins,x,z))continue
    const page=key(c.i,c.j)
    if(!aprons.has(page))aprons.set(page,c.walls.flatMap(b=>shopPaving(w,b)))
    if(aprons.get(page)!.some(a=>{
      const dx=x-a.x,dz=z-a.z,cos=Math.cos(a.angle),sin=Math.sin(a.angle)
      const u=dx*cos+dz*sin-a.start,v=dz*cos-dx*sin
      return u>=-1&&u<=a.width+1&&v>=-1&&v<=a.depth+1
    }))continue
    const i=Math.floor(x/4),j=Math.floor(z/4)
    const separation=kind<0?2.7:kind===1?2.36:1.76
    let used=false
    for(let a=i-1;a<=i+1&&!used;a++)for(let b=j-1;b<=j+1&&!used;b++){
      used=!!bins.get(key(a,b))?.some(([u,v,k])=>Math.hypot(x-u,z-v)<(k>0&&kind<0?1.26:separation))
    }
    if(used)continue
    if(!bins.has(key(i,j)))bins.set(key(i,j),[])
    bins.get(key(i,j))!.push(row)
    selected.push(row)
  }
  return selected.sort((a,b)=>a[3]-b[3]||a[0]-b[0]||a[1]-b[1])
}

function broad(rows:Candidate[]){
  const selected:Candidate[]=[],original:Candidate[]=read('yardTrees')
  // This pass must never move or replace a previous, better-supported tree.
  for(const row of rows.sort((a,b)=>b[5]-a[5]||a[0]-b[0]||a[1]-b[1])){
    if(row[4]<5||!clear(row[0],row[1],row[2],true))continue
    const range=(p:Candidate)=>Math.hypot(p[0]-row[0],p[1]-row[1])
    if(original.every(p=>range(p)>=10)&&selected.every(p=>range(p)>=14))selected.push(row)
  }
  return selected
}

type Fill=[x:number,z:number,height:number,support:number]
function fill(rows:Fill[]){
  // Keep measured centres and previously placed courtyard trees first.
  // The global bins also protect stems on opposite sides of page seams.
  const bins=new Map<number,number[][]>()
  function reserve(p:number[]){
    const k=key(Math.floor(p[0]/8),Math.floor(p[1]/8))
    if(!bins.has(k))bins.set(k,[])
    bins.get(k)!.push(p)
  }
  for(const [i,j,data] of city.trees!.pages)for(const p of decodeCrowns(i,j,data))reserve(p)
  // These archive and courtyard plans are drawn separately from survey pages.
  read('vergeCrowns').forEach(reserve)
  for(const row of metalYards10swTrees)reserve(row.p)
  reserve(metalYards15svShade.p)
  for(const cell of w.cells.values()){
    for(const row of metalurhiv22FarTrees(cell))reserve(row.p)
    trehubenkaCourtCanopy(cell).forEach(reserve)
  }
  for(const list of [vergeTrees,gagarina129Crowns,gagarinaBirches,
    quarter08Crowns,quarter18Crowns,quarter19Crowns,sobornyi155Crowns,quarter21Crowns,quarter22Crowns,quarter24Crowns]){
    list.forEach(reserve)
  }
  const selected:number[][]=[]
  // Prioritise continuous patches over isolated tall pixels.
  outer:for(const [x,z,h] of rows.sort((a,b)=>b[3]-a[3]||b[2]-a[2]||a[0]-b[0]||a[1]-b[1])){
    const i=Math.floor(x/8),j=Math.floor(z/8)
    for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
      if(bins.get(key(u,v))?.some(([a,b])=>(x-a)**2+(z-b)**2<6.5**2))continue outer
    }
    if(!clear(x,z,h))continue
    reserve([x,z])
    selected.push([x,z,h])
  }
  return selected
}

const result=mode==='strips'||mode==='garden-strips'?strips(mode==='garden-strips'?5.9:8):
  mode==='fill'?fill(JSON.parse(readFileSync(0,'utf8'))):
  mode==='broad'?broad(JSON.parse(readFileSync(0,'utf8'))):
  mode==='gardens'?gardens(JSON.parse(readFileSync(0,'utf8'))):select(JSON.parse(readFileSync(0,'utf8')))
process.stdout.write(JSON.stringify(result))
