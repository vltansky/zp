import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

if(!isMainThread){
  const {city:rawCity,rows,shard,shards}=workerData
  const {district,world}=await createHeadlessWorld(rawCity)
  const pages=new Map(),trees=[],hidden=[],bad=[]
  for(const row of rows){
    const cell=world.near(row[0],row[1])
    if(!pages.has(cell))pages.set(cell,[])
    pages.get(cell).push(row)
  }
  const entries=[...pages.entries()].sort(([a],[b])=>a.i-b.i||a.j-b.j)
  // Near-page trunks have a collider. A peak can still be withheld by
  // a manually modelled garden, even after the offline map checks.
  for(const [{i,j},samples] of entries.filter((_,idx)=>idx%shards===shard)){
    district.update((i+.5)*128,(j+.5)*128,0,0)
    district.queue=[{i,j,lod:0,priority:0,architecture:0}]
    district.load(Infinity)
    const {blocks}=district.pages.get(i*65536+j)
    for(const [x,z,h,,,,id] of samples){
      const found=blocks.filter(([a,b])=>a===x&&b===z)
      if(!found.length)hidden.push({x,z,id})
      else if(found.length!==1||Math.abs(found[0][2]-h*.014)>.001)bad.push({x,z,id,found})
      else trees.push({x,z,id})
    }
  }
  parentPort.postMessage({pages:shard===0?pages.size:0,trees,hidden,bad})
}else{
  const dir=process.argv[2]??'dist/yard-trees'
  const primary=JSON.parse(await readFile('data/yardTrees.json','utf8'))
  const {crowns}=JSON.parse(await readFile('data/frontGardens.json','utf8'))
  const fill=JSON.parse(await readFile('data/canopyFill.json','utf8'))
  const rows=primary.concat(crowns,fill.map(([x,z,h])=>[x,z,h,null,null,null,'sobornyi']))
  const rawCity=await indexedCityJson()
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({city:rawCity,rows,shard,shards})))
  const report={
    pages:parts[0].pages,
    trees:parts.flatMap(p=>p.trees),
    hidden:parts.flatMap(p=>p.hidden),
    bad:parts.flatMap(p=>p.bad),
    lost:false,
  }
  const errors=[]
  await mkdir(dir,{recursive:true})
  await writeFile(dir+'/yard-trees.json',JSON.stringify(report,null,2))
  console.log({pages:report.pages,visible:report.trees.length,blocks:new Set(report.trees.map(t=>t.id)).size,
    hidden:report.hidden.length,bad:report.bad.length,lost:report.lost})
  assert.ok(report.trees.some(t=>t.id===114432041))
  const visible=report.trees.filter(t=>t.id==='sobornyi').length
  console.log({visible,total:fill.length})
  assert.ok(visible>fill.length*.8,'most inferred courtyard trees must survive runtime exclusions')
  assert.equal(report.bad.length,0)
  assert.ok(!report.lost)
  assert.deepEqual(errors,[])
}
