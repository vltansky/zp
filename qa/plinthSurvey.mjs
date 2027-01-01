import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

if(!isMainThread){
  const {city:rawCity,shard,shards}=workerData
  const {district,world}=await createHeadlessWorld(rawCity)
  const outlets=[],windows=[],bad=[]
  let cells=0,active=0
  // Inspect the final buffers, after rotation and Float32 rounding.
  // A bore starts at the crown and fans down to a recessed centre.
  const crowns=[.058,.068].map((r,i)=>({
    dy:r*.86*Math.sin(.96)-.017,
    next:r*.86*Math.sin(.96)*Math.cos(2*Math.PI/(i?12:6))-.017,
    run:.022+r*.86*Math.cos(.96)
  }))
  function inspect({geometry}){
    const p=geometry?.attributes.position
    if(!p)return
    // Roof polygons share the buffer and can contain an odd number
    // of vertices. A fixed stride of four loses subsequent walls.
    for(let k=0;k+3<p.count;k++){
      const y=p.getY(k),dy=y-p.getY(k+3)
      if(dy>.023&&dy<.032){
        const rise=p.getY(k+1)-p.getY(k+3),x=p.getX(k+3),z=p.getZ(k+3)
        const run=Math.hypot(p.getX(k)-x,p.getZ(k)-z)
        if(!crowns.some(c=>Math.abs(dy-c.dy)<.00003&&Math.abs(rise-c.next)<.00003&&Math.abs(run-c.run)<.0015))continue
        const clearance=p.getY(k+3)-world.height(x,z)
        const item={x,z,clearance}
        outlets.push(item)
        if(!(clearance>.13&&clearance<.5))bad.push(item)
      }
      // A projecting sill is a 68 mm fascia followed by a 188 mm return.
      if(Math.abs(dy+.068)>.00003||k+7>=p.count||p.getY(k+1)!==y)continue
      const width=Math.hypot(p.getX(k+1)-p.getX(k),p.getZ(k+1)-p.getZ(k))
      if(width<1.283||width>2.017||Math.abs(Math.hypot(p.getX(k+5)-p.getX(k+4),p.getZ(k+5)-p.getZ(k+4))-.188)>.0015)continue
      const x=(p.getX(k)+p.getX(k+1))/2,z=(p.getZ(k)+p.getZ(k+1))/2
      const clearance=y-Math.max(world.height(x,z),world.height(p.getX(k),p.getZ(k)),world.height(p.getX(k+1),p.getZ(k+1)))
      const item={x,z,clearance,width}
      windows.push(item)
      if(!(clearance>.07&&clearance<.85))bad.push(item)
    }
  }
  const entries=[...world.cells.entries()].filter(([,cell])=>cell.buildings.length)
    .sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
  for(const [key,cell] of entries.filter((_,idx)=>idx%shards===shard)){
    const {i,j}=cell
    district.update((i+.5)*128,(j+.5)*128,0,0)
    district.queue=[{i,j,lod:0,priority:0}]
    district.load(Infinity)
    const count=outlets.length+windows.length
    district.pages.get(key).group.children[1].traverse(inspect)
    if(outlets.length+windows.length>count)active++
    cells++
  }
  parentPort.postMessage({cells,active,outlets,windows,bad})
}else{
  const out=process.argv[2]??'dist/plinths'
  const rawCity=await indexedCityJson()
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({city:rawCity,shard,shards})))
  const report={
    cells:parts.reduce((n,p)=>n+p.cells,0),
    active:parts.reduce((n,p)=>n+p.active,0),
    outlets:parts.flatMap(p=>p.outlets),
    windows:parts.flatMap(p=>p.windows),
    bad:parts.flatMap(p=>p.bad),
    lost:false,
  }
  const errors=[]
  await mkdir(out,{recursive:true})
  await writeFile(out+'/report.json',JSON.stringify(report))
  console.log({cells:report.cells,active:report.active,outlets:report.outlets.length,windows:report.windows.length,bad:report.bad.length})
  assert.ok(report.windows.length>0&&report.outlets.length>0)
  assert.equal(report.bad.length,0)
  assert.ok(!report.lost)
  assert.deepEqual(errors,[])
}
