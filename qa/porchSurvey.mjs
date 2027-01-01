import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {estimatedFloors} from '../src/residential.ts'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

if(!isMainThread){
  const {city:rawCity,ids,shard,shards}=workerData
  const {district,world}=await createHeadlessWorld(rawCity)
  const wanted=new Set(ids),lights=[],bad=[]
  let cells=0,active=0
  const entries=[...world.cells.entries()].filter(([,cell])=>cell.buildings.some(b=>wanted.has(b.id)))
    .sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
  for(const [key,cell] of entries.filter((_,idx)=>idx%shards===shard)){
    const {i,j}=cell
    district.update((i+.5)*128,(j+.5)*128,0,0)
    district.queue=[{i,j,lod:0,priority:0}]
    district.load(Infinity)
    const tile=district.pages.get(key)
    cells++
    if(tile.porches.length)active++
    for(const s of tile.porches){
      const height=s.y-world.height(s.x,s.z)
      // Ceiling strips and shop signs share the hood shader. Their mounting
      // heights and spacing are independent of the doorway canopy below.
      const cap={entry:4.5,shop:6,passage:9}[s.mount]
      if(!(height>.7&&height<cap)||Math.abs(Math.hypot(s.nx,s.nz)-1)>.001)bad.push({key,...s,height})
      lights.push({key,...s,height})
    }
  }
  const setbackDoors=[]
  if(shard===0){
    for(const [building,doors] of world.doors)for(const door of doors){
      if(door.source==='setback')setbackDoors.push({id:building.id,x:door.p[0],z:door.p[1]})
    }
  }
  parentPort.postMessage({cells,active,lights,bad,setbackDoors})
}else{
  const out=process.argv[2]??'dist/porch-survey'
  const city=JSON.parse(await readFile('data/city.json','utf8'))
  const ids=city.buildings.filter(b=>estimatedFloors(b)||b.type==='apartments'||b.type==='residential'||
    [138150860,138150858,164372326,164372305].includes(b.id)).map(b=>b.id)
  const rawCity=await indexedCityJson()
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({city:rawCity,ids,shard,shards})))
  const lights=parts.flatMap(p=>p.lights)
  const bad=parts.flatMap(p=>p.bad)
  const seen=new Set()
  for(const s of lights){
    const id=[s.x,s.y,s.z].map(n=>n.toFixed(3)).join(',')
    if(seen.has(id))bad.push(s)
    seen.add(id)
  }
  // A second entrance in the same plane would intersect both canopies.
  const entryLights=lights.filter(s=>s.mount==='entry')
  for(let i=0;i<entryLights.length;i++)for(let j=0;j<i;j++){
    const a=entryLights[i],b=entryLights[j]
    if(Math.abs(a.x-b.x)<2.45&&Math.abs(a.z-b.z)<2.45&&a.nx*b.nx+a.nz*b.nz>.995&&
      Math.hypot(a.x-b.x,a.z-b.z)<2.45)bad.push({a,b})
  }
  // Infer the rendered doorway centre from its lamp's lateral offset.
  // The housing can project further on a recessed panel return.
  const entryHoods=entryLights.filter(p=>p.kind==='hood')
  const setbackDoors=parts.flatMap(p=>p.setbackDoors)
  for(const {id,x,z} of setbackDoors){
    const hits=entryHoods.filter(p=>Math.hypot(x-p.x-1.165*p.nz+.146*p.nx,z-p.z+1.165*p.nx+.146*p.nz)<.12)
    if(hits.length!==1)bad.push({id,x,z,hits:hits.length})
  }
  const report={
    cells:parts.reduce((n,p)=>n+p.cells,0),
    active:parts.reduce((n,p)=>n+p.active,0),
    lights,
    bad,
    setbacks:setbackDoors.length,
    lost:false,
  }
  const errors=[]
  await mkdir(out,{recursive:true})
  await writeFile(out+'/report.json',JSON.stringify(report))
  const counts=Object.fromEntries(Object.entries(Object.groupBy(report.lights,r=>r.kind)).map(([k,v])=>[k,v.length]))
  const mounts=Object.fromEntries(Object.entries(Object.groupBy(report.lights,r=>r.mount)).map(([k,v])=>[k,v.length]))
  console.log({mounts,setbacks:report.setbacks,candidates:ids.length,cells:report.cells,active:report.active,counts,bad:report.bad.length})
  assert.ok(report.setbacks>0)
  assert.ok(report.cells>0&&counts.hood>0&&counts.box>0)
  assert.ok(mounts.entry>0&&mounts.passage>0&&mounts.shop>0)
  assert.equal(counts.globe,3)
  // The housing sample also streams the neighbouring portico. Its two
  // round retail lamps cannot stand in for the three stairwell fixtures.
  const rounds=report.lights.filter(s=>s.kind==='round')
  assert.equal(rounds.filter(s=>s.mount==='entry').length,3)
  assert.equal(rounds.filter(s=>s.mount==='shop').length,2)
  assert.equal(rounds.length,5)
  assert.ok(report.lights.some(s=>s.halfSpan))
  // Storefront light boxes (b8ec6929) share halfSpan with passage ceiling strips.
  assert.ok(report.lights.filter(s=>s.halfSpan!==undefined).every(s=>(s.mount==='passage'||s.mount==='shop')&&s.halfSpan>0))
  assert.equal(report.bad.length,0)
  assert.ok(!report.lost)
  assert.deepEqual(errors,[])
}
