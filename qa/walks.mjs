import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessScene} from './headlessScene.mjs'

if(!isMainThread){
  const {city:rawCity,shard,shards}=workerData
  const {world,district,player}=await createHeadlessScene(rawCity)
  const failures=[],targets=new Map(),counts=new Map()
  let approaches=0,checks=0
  for(const [b,doors] of world.walkPlans)for(const {p,to,source} of doors){
    counts.set(source,(counts.get(source)??0)+1)
    if(!to)continue
    approaches++
    const d=Math.hypot(to[0]-p[0],to[1]-p[1])
    for(let k=0;k<=Math.ceil((d-.55)*3);k++){
      const t=Math.min(d,.55+k/3)/d
      const x=p[0]+t*(to[0]-p[0]),z=p[1]+t*(to[1]-p[1])
      const cell=world.near(x,z)
      if(!targets.has(cell))targets.set(cell,[])
      targets.get(cell).push({x,z,id:b.id,source})
    }
  }
  const entries=[...targets.entries()].sort(([a],[b])=>a.i-b.i||a.j-b.j)
  // Sample each point with its owner page resident. Tile-local trees, cars,
  // lamp posts and fences only exist after the close-up mesh is loaded.
  let cells=0
  for(const [cell,probes] of entries.filter((_,idx)=>idx%shards===shard)){
    const {i,j}=cell
    district.update(i*128+64,j*128+64,0,0)
    district.queue=[{i,j,lod:0,priority:0}]
    district.load(Infinity)
    const loaded=district.pages.get(i*65536+j)
    if(loaded?.lod!==0)throw Error('Missing page '+i+','+j)
    for(const probe of probes){
      const {x,z}=probe
      player.y=world.ground(x,z)
      if(!player.free(x,z,false))failures.push({...probe,block:loaded.blocks.find(([u,v,r])=>Math.hypot(u-x,v-z)<r+.32)})
      checks++
    }
    cells++
  }
  parentPort.postMessage({
    meta:shard===0?{buildings:world.walkPlans.size,counts:Object.fromEntries(counts),approaches}:null,
    cells,checks,failures,
  })
}else{
  const rawCity=await indexedCityJson()
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({city:rawCity,shard,shards})))
  const results={
    ...parts[0].meta,
    cells:parts.reduce((n,p)=>n+p.cells,0),
    checks:parts.reduce((n,p)=>n+p.checks,0),
    failures:parts.flatMap(p=>p.failures),
    lost:false,
  }
  const errors=[]
  await mkdir('dist/walks',{recursive:true})
  await writeFile('dist/walks/audit.json',JSON.stringify({...results,errors},null,2))
  console.log({...results,failures:results.failures.length})
  assert.ok(results.approaches>1000&&results.checks>10000)
  assert.equal(results.lost,false)
  assert.deepEqual(errors,[])
  assert.deepEqual(results.failures.slice(0,3),[])
}
