import {riverSteps} from '../src/riverSteps.ts'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {World} from '../src/geography.ts'
import {cityPayload} from '../cityPayload.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'
import {delegated} from '../src/profiles.ts'
import {skylineWalls} from '../src/riverSkyline.ts'
import {palaceId} from '../src/palacePlan.ts'
import views from './shoreViews.json' with {type:'json'}

const folder=resolve(process.argv[2]??'dist/skyline')
// Edited courtyards retire obsolete footprints before the horizon is built.
const {buildings}=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')))).city
const cameras=views.filter(v=>['palace','river-towers','campus','boulevard','houses','island','pine','waterfront','khortytsia','avto','reverse'].includes(v.id))

// Probe the renderer instead of assuming that a default street height is
// eligible. Rank by projected bounding area only. Trees and foreground
// buildings can still hide a candidate, so review every match in Chrome.
const candidates=[]
let triangles=0
for(const b of buildings){
  const n=skylineWalls([b],()=>0).indices.length/3
  if(!n)continue
  triangles+=n
  assert.ok(!delegated.has(b.id))
  const {profile,estimated,levels,rise}=buildingStyle(b)
  const source=profile?'profile':b.levels?'levels':b.height?'height':'estimate'
  if(source==='estimate')assert.ok(estimated)
  const x=b.p.reduce((s,p)=>s+p[0],0)/b.p.length,z=b.p.reduce((s,p)=>s+p[1],0)/b.p.length
  const shots=[]
  for(const v of cameras){
    const dx=x-v.x,dz=z-v.z,d=Math.hypot(dx,dz)
    if(d<500||d>4390)continue
    const yaw=Math.atan2(dx,-dz)-v.yaw
    const scale=340/Math.tan(v.fov*Math.PI/360)
    if(Math.cos(yaw)<=0||Math.abs(Math.tan(yaw))*scale>560)continue
    const across=b.p.map(([u,w])=>((u-x)*dz-(w-z)*dx)/d)
    const pixels=Math.round((Math.max(...across)-Math.min(...across))*levels*rise*(scale/d)**2)
    shots.push({view:v.id,pixels,distance:Math.round(d)})
  }
  shots.sort((a,b)=>b.pixels-a.pixels)
  candidates.push({id:b.id,number:b.number,name:b.name,type:b.type,source,levels,material:b.material,colour:b.colour,
    custom:b.id===palaceId||!!riverSteps(b),shots,score:shots[0]?.pixels??0})
}
assert.equal(triangles,skylineWalls(buildings,()=>0).indices.length/3)
assert.ok(triangles<14000)
const sources=Object.fromEntries(Object.entries(Object.groupBy(candidates,b=>b.source)).map(([k,v])=>[k,v.length]))
const summary={total:candidates.length,sources,triangles,missingColour:candidates.filter(b=>!b.colour).length,
  missingMaterial:candidates.filter(b=>!b.material).length}
const queue=candidates.filter(b=>b.score&&!b.custom&&b.source!=='profile'&&(!b.material||!b.colour))
// Resolve equal scores in map ID order so imports can be compared across runs.
queue.sort((a,b)=>b.score-a.score||a.id-b.id)
await mkdir(folder,{recursive:true})
await writeFile(resolve(folder,'targets.json'),JSON.stringify({summary,queue,candidates},null,2))
console.log(summary,queue.length,queue.slice(0,5).map(b=>[b.id,b.number,b.shots[0]]))
