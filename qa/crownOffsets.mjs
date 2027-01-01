import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

if(!isMainThread){
  const {city:rawCity,rows,mode,excluded,shard,shards}=workerData
  const {district,world}=await createHeadlessWorld(rawCity)
  const omitted=new Set(excluded)
  const groups=new Map(),bad=[],seen=[]
  for(const [ox,oz,h,d,,x,z] of rows){
    for(const [u,v,old] of [[ox,oz,true],[x,z,false]]){
      const c=world.near(u,v)
      if(!groups.has(c))groups.set(c,[])
      groups.get(c).push({u,v,h,d,old})
    }
  }
  const entries=[...groups.entries()].sort(([a],[b])=>a.i-b.i||a.j-b.j)
  // Load the owning cell, even at a seam. Require the actual foliage
  // and trunk collider rather than treating the survey as rendered.
  for(const [{i,j},samples] of entries.filter((_,idx)=>idx%shards===shard)){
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
  parentPort.postMessage({pages:shard===0?groups.size:0,seen,bad})
}else{
  const {World,distance,nearest}=await import('../src/geography.ts')
  const {besideAvenue}=await import('../src/avenueTrees.ts')
  const {streetLimits}=await import('../src/streetPlan.ts')
  const [game,dir='dist/crown-offsets',source='data/crownOffsets.json',mode='after']=process.argv.slice(2)
  const rows=JSON.parse(await readFile(source,'utf8'))
  const rawCity=await indexedCityJson()
  // The avenue survey supersedes raster stems. New walks and roads
  // must stay clear even when a peak was shifted in the older survey.
  const w=new World(JSON.parse(rawCity))
  const excluded=rows.filter(([,,,,,x,z])=>{
    const c=w.near(x,z)
    return besideAvenue(c.edges,x,z)||streetLimits(c,w).onWalk(x,z)||
      c.edges.some(e=>distance(nearest(x,z,e.a,e.b),[x,z])<e.r.w*.5+.85)
  }).map(r=>r[5]+','+r[6])

  let report,errors=[]
  if(game){
    const {withBrowser,openGame}=await import('./harness.mjs')
    await withBrowser(async browser=>{
      const opened=await openGame(browser,{file:game,viewport:{width:640,height:390},console:true,frames:4})
      errors=opened.errors
      report=await opened.page.evaluate(({rows,mode,excluded})=>{
        const {district,world,renderer}=sim,omitted=new Set(excluded)
        const groups=new Map(),bad=[],seen=[]
        for(const [ox,oz,h,d,,x,z] of rows){
          for(const [u,v,old] of [[ox,oz,true],[x,z,false]]){
            const c=world.near(u,v)
            if(!groups.has(c))groups.set(c,[])
            groups.get(c).push({u,v,h,d,old})
          }
        }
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
    })
  }else{
    const shards=defaultWorkers()
    const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({
      city:rawCity,rows,mode,excluded,shard,shards,
    })))
    report={
      pages:parts[0].pages,
      count:rows.length,
      seen:parts.flatMap(p=>p.seen),
      bad:parts.flatMap(p=>p.bad),
      lost:false,
    }
  }
  await mkdir(dir,{recursive:true})
  await writeFile(dir+'/audit.json',JSON.stringify(report,null,1))
  console.log({pages:report.pages,stems:report.seen.length,conflicts:report.bad.length,first:report.bad.slice(0,4)})
  assert.ok(!report.lost&&report.count>0)
  assert.equal(report.bad.length,0)
  assert.deepEqual(errors,[])
}
