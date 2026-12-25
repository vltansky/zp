import {readFileSync} from 'node:fs'
import {World,distance,nearest,inArea,key,isDrive,isRail} from '../src/geography.ts'
import {besideAvenue} from '../src/avenueTrees.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import {blockBands} from '../src/blockSidewalk.ts'
import {streetLimits} from '../src/streetPlan.ts'
import {onPaving,pavement} from '../src/pavement.ts'
import {paved} from '../src/groundGrid.ts'
import {inCrossing} from '../src/crossings.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {forecourt} from '../src/culturePlan.ts'
import {frontCourt} from '../src/civicPlan.ts'
import type {City,Point} from '../src/types.ts'

type Stem=[x:number,z:number,h:number,d:number]
const read=(name:string)=>JSON.parse(readFileSync(new URL('./'+name+'.json',import.meta.url),'utf8'))
const city:City={...read('city'),trees:read('trees'),details:read('details'),signals:read('signals')}
city.areas.push(...read('hardscape'))
const world=new World(city)
const bins=new Map<number,Point[]>()
function reserve([x,z]:number[]){
  const k=key(Math.floor(x/6),Math.floor(z/6))
  if(!bins.has(k))bins.set(k,[])
  bins.get(k)!.push([x,z])
}
function occupied([x,z]:Point,r:number){
  const i=Math.floor(x/6),j=Math.floor(z/6)
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    if(bins.get(key(a,b))?.some(([u,v])=>(u-x)**2+(v-z)**2<r*r))return true
  }
  return false
}

// Existing surveyed and authored trees own their space across cell boundaries.
for(const [i,j,e] of city.trees!.pages)for(const p of decodeCrowns(i,j,e))reserve(p)
for(const [x,z] of city.trees!.nodes)reserve([x,z])
for(const r of city.trees!.rows??[])r.stems.forEach(reserve)
for(const list of avenueLayout(world).values())for(const f of list)reserve(f.p)
read('yardTrees').forEach(reserve)
read('frontGardens').patches.forEach(reserve)

const streets=new Set(['primary','secondary','tertiary','residential','unclassified'])
const exclude=new Set(['pitch','parking','sand','pedestrian','playground','water','flowerbed'])
const output:[...Stem,profile:0|1|2|3][]=[]
function plant([x,z,h,d]:Stem,source:string){
  const p:Point=[x,z],c=world.near(x,z)
  // avenue_trees.py surveys that strip on its own.
  if(besideAvenue(c.edges,x,z))return false
  if(occupied(p,Math.min(6,Math.max(4.7,d*.8))))return false
  if(world.wall(x,z,Math.max(2.35,d*.5))||world.wet(x,z)||paved(x,z)||forecourt(x,z)||frontCourt(x,z))return false
  if(c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w/2+(isDrive(e.r)||isRail(e.r)?1.15:.65)))return false
  if(c.crossings.some(a=>inCrossing(a,x,z,2))||c.covers.some(a=>distance(a.p[0],p)<(a.kind==='signal'?6:3.6)))return false
  if(c.areas.some(a=>exclude.has(a.type)&&inArea(x,z,a)))return false
  if(city.places.some(q=>distance(p,nearest(x,z,q.p,q.target))<Math.max(5,h*.5)))return false
  const {onWalk,onPlatform}=streetLimits(c,world)
  if(onWalk(x,z)||onPlatform(x,z))return false
  // Only this surveyed frontage supports a well in the widened paving.
  // The mapped path and entrance corridors still take priority.
  // Secondary crowns skip the runtime canopy filter. Try the next
  // surveyed offset if player and trunk radii overlap a block walk.
  if(c.roads.some(r=>blockBands(r).some(b=>distance(p,nearest(x,z,b.a,b.b))<.32+.014*h)))return false
  const walk=onPaving(pavement(world,c).walks,x,z)
  if(walk&&source!=='roses218')return false
  reserve(p)
  output.push([x,z,h,d,walk?3:source==='metal24'?2:source?1:0])
  if(source)console.error(source,x,z)
  return true
}

// Side and depth are estimated in the reference camera's horizontal frame.
// Large gaps correspond to an arch, shop entrance or crossing in the panorama.
const groups=new Map<string,Stem[]>([
  ['dumka',[[-8,17,9,7],[16,17,7,6],[-22,17,8,6]]],
  ['arches222',[[-9,19,10,6],[10,19,11,7],[18,20,8,5]]],
  ['roses218',[[-6,32,10,4.7],[7,32,7,4],[15,32,10,4.7],[-21,32,7,5]]],
  ['metal24',[[-18,16,4.7,4.4],[-11,16,4.6,4.2],[1,16,4.8,4.5],[8,16,4.6,4.4],[15,16,4.7,4.4],[22,16,4.5,4]]],
  ['afina',[[-11,17,12,8],[9,18,13,8],[20,17,11,8]]],
  ['joint192',[[-11,-1,8,6],[-5,-1,9,6],[6,-1,8,6],[13,-1,9,6]]]
])
const views=read('../qa/archSurveyViews')
const tenth=(x:number)=>Math.round(x*10)/10
for(const [id,group] of groups){
  const v=views.find((v:{id:string})=>v.id===id)
  const s=Math.sin(v.yaw),c=Math.cos(v.yaw)
  for(const [side,depth,h,d] of group){
    search:for(const b of [0,-1,1,-2,2,-3,3,-4,4])for(const a of [0,.5,-.5,1,-1,1.5,-1.5,2,-2,3,-3]){
      const x=tenth(v.x+(side+a)*c+(depth+b)*s),z=tenth(v.z+(side+a)*s-(depth+b)*c)
      if(plant([x,z,h,d],id))break search
    }
  }
}

// Tallest first resolves flat peaks without depending on raster strip order.
// Only move within the measured crown, perpendicular to the nearest road.
const peaks:Stem[]=JSON.parse(readFileSync(0,'utf8'))
for(const [x,z,h,d] of peaks.sort((a,b)=>b[2]-a[2]||a[0]-b[0]||a[1]-b[1])){
  if(occupied([x,z],4.6))continue
  const {edge,d:dist,q:[u,v]}=world.street(x,z,false,true)
  if(!edge||edge.r.bridge||!streets.has(edge.r.type)||dist<edge.r.w/2-.6||dist>edge.r.w/2+8)continue
  for(const offset of [0,.8,-.8,1.5,-1.5,2.2,-2.2]){
    if(Math.abs(offset)>d*.5)break
    if(plant([tenth(x+offset*(x-u)/dist),tenth(z+offset*(z-v)/dist),h,d],''))break
  }
}
console.error('total',output.length)
process.stdout.write(JSON.stringify(output)+'\n')
