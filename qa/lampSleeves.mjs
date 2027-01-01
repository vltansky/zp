import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'
import {squareMast} from '../src/aprilPlan.ts'

if(!isMainThread){
  const {city:rawCity,shard,shards}=workerData
  const {world,district}=await createHeadlessWorld(rawCity)
  const edges=new Set([...world.cells.values()].flatMap(c=>c.edges))
  const cells=new Map(),bad=[]
  let count=0,painted=0,grey=0,visible=0,masts=0
  for(const e of edges)for(const s of e.wires??[])for(const {x,z} of s.poles){
    const c=world.near(x,z)
    if(!cells.has(c))cells.set(c,[])
    const avenue=e.r.name==='Соборний проспект',curved=avenue&&squareMast(x,z)
    cells.get(c).push([x,z,avenue,e.r.id,curved])
  }
  const entries=[...cells.entries()].sort(([a],[b])=>a.i-b.i||a.j-b.j)
  // Check both render distances on the owning page. A centre found on
  // the neighbour alone would disappear when that neighbour is evicted.
  for(const [{i,j},points] of entries.filter((_,idx)=>idx%shards===shard)){
    count+=points.length
    for(const [,,,,curved] of points)if(curved)masts++
    district.update(i*128+64,j*128+64,0,0)
    for(const lod of [0,1]){
      district.queue=[{i,j,lod,priority:0,architecture:lod}]
      district.load(Infinity)
      const {group,blocks}=district.pages.get(i*65536+j)
      const shown=[]
      group.children[2].traverse(m=>{
        if(!m.isInstancedMesh||!m.geometry.name.endsWith('-sleeve'))return
        const a=m.instanceMatrix.array
        for(let k=0;k<m.count;k++)shown.push([a[k*16+12],a[k*16+14],m.geometry.name==='avenue-sleeve',m.instanceColor.array[k*3]])
      })
      if(lod&&shown.length)bad.push({i,j,detailAtDistance:shown.length})
      for(const [x,z,avenue,id,curved] of points){
        const hits=blocks.filter(([a,b,r])=>r===.13&&Math.hypot(x-a,z-b)<.001).length
        const found=shown.filter(([a,b])=>Math.hypot(x-a,z-b)<.001)
        if(hits!==1||found.length!==(lod||curved?0:1)||found.some(r=>r[2]!==avenue))bad.push({id,x,z,hits,lod,found})
        if(!lod&&found.length){
          visible++
          if(avenue)painted++
          if(found[0][3]<.95)grey++
        }
      }
    }
  }
  parentPort.postMessage({pages:shard===0?cells.size:0,count,visible,masts,painted,grey,bad})
}else{
  const [,output='dist/sleeves.json']=process.argv.slice(2)
  const rawCity=await indexedCityJson()
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({city:rawCity,shard,shards})))
  const report={
    pages:parts[0].pages,
    count:parts.reduce((n,p)=>n+p.count,0),
    visible:parts.reduce((n,p)=>n+p.visible,0),
    masts:parts.reduce((n,p)=>n+p.masts,0),
    painted:parts.reduce((n,p)=>n+p.painted,0),
    grey:parts.reduce((n,p)=>n+p.grey,0),
    bad:parts.flatMap(p=>p.bad),
    lost:false,
  }
  const errors=[]
  await writeFile(output,JSON.stringify(report,null,1))
  console.log({...report,bad:report.bad.slice(0,4)},report.bad.length)
  assert.ok(!report.lost&&report.count>0)
  assert.equal(report.bad.length,0)
  assert.ok(report.masts>0)
  assert.equal(report.visible+report.masts,report.count)
  assert.ok(report.grey>0&&report.painted>report.grey)
  assert.deepEqual(errors,[])
}
