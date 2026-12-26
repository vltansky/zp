import {withBrowser,openGame} from './harness.mjs'
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'

import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {besideAvenue} from '../src/avenueTrees.ts'
import {streetLimits} from '../src/streetPlan.ts'

const [game,dir='dist/crown-offsets',source='data/crownOffsets.json',mode='after']=process.argv.slice(2)
const rows=JSON.parse(await readFile(source,'utf8'))
// The avenue survey supersedes raster stems. New walks and roads
// must stay clear even when a peak was shifted in the older survey.
const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
const excluded=rows.filter(([,,,,,x,z])=>{
  const c=w.near(x,z)
  return besideAvenue(c.edges,x,z)||streetLimits(c,w).onWalk(x,z)||
    c.edges.some(e=>distance(nearest(x,z,e.a,e.b),[x,z])<e.r.w*.5+.85)
}).map(r=>r[5]+','+r[6])
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:game,viewport:{width:640,height:390},console:true,frames:4})
  const report=await page.evaluate(({rows,mode,excluded})=>{
    const {district,world,renderer}=sim,omitted=new Set(excluded)
    const groups=new Map(),bad=[],seen=[]
    for(const [ox,oz,h,d,,x,z] of rows){
      for(const [u,v,old] of [[ox,oz,true],[x,z,false]]){
        const c=world.near(u,v)
        if(!groups.has(c))groups.set(c,[])
        groups.get(c).push({u,v,h,d,old})
      }
    }
    // Load the owning cell, even at a seam. Require the actual foliage
    // and trunk collider rather than treating the survey as rendered.
    for(const [{i,j},samples] of groups){
      district.update(i*128+64,j*128+64,0,0)
      for(const lod of mode==='before'?[0]:[0,1,2]){
        district.queue=[{i,j,lod,priority:0,architecture:lod}]
        district.load(Infinity)
        const {group,blocks}=district.pages.get(i*65536+j)
        const crowns=new Map()
        group.children[2].traverse(m=>{
          if(!m.isInstancedMesh||m.geometry.name!=='survey-crown')return
          const a=m.instanceMatrix.array
          for(let k=0;k<m.count;k++){
            const id=a[k*16+12]+','+a[k*16+14]
            crowns.set(id,1+(crowns.get(id)??0))
          }
        })
        for(const {u,v,h,old} of samples){
          const cards=crowns.get(u+','+v)??0
          const hits=blocks.filter(([a,b,r])=>a===u&&b===v&&Math.abs(r-h*.014)<.001).length
          const visible=mode!=='before'&&!old&&!omitted.has(u+','+v)
          if(cards!==(visible?2:0)||hits!==Number(visible&&!lod))bad.push({u,v,h,old,lod,cards,hits})
          else if(visible&&!lod)seen.push([u,v])
        }
      }
    }
    return {pages:groups.size,count:rows.length,seen,bad,lost:renderer.getContext().isContextLost()}
  },{rows,mode,excluded})
  await mkdir(dir,{recursive:true})
  await writeFile(dir+'/audit.json',JSON.stringify(report,null,1))
  console.log({pages:report.pages,stems:report.seen.length,conflicts:report.bad.length,first:report.bad.slice(0,4)})
  assert.ok(!report.lost&&report.count>0)
  assert.equal(report.bad.length,0)
  assert.deepEqual(errors,[])
})
