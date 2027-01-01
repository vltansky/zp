import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

if(!isMainThread){
  const {city:rawCity,shard,shards}=workerData
  const {world,district}=await createHeadlessWorld(rawCity)
  const bad=[]
  let cells=0,doors=0,posts=0,meshes=0,buildings=0
  const entries=[...world.cells.entries()].sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
  for(const [key,{i,j,buildings:blocks}] of entries.filter((_,idx)=>idx%shards===shard)){
    const probes=[]
    for(const b of blocks){
      const planned=world.doors.get(b)?.filter(d=>d.posts)
      if(!planned?.length)continue
      buildings++
      for(const d of planned){
        doors++
        const [a,c]=d.p,dx=d.to[0]-a,dz=d.to[1]-c
        for(const [x,z] of d.posts){
          const t=((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz)
          const blocked=world.wall(a+t*dx,c+t*dz,.32)
          if(!world.wall(x,z,.1)||blocked)bad.push({id:b.id,x,z,blocked})
          probes.push({id:b.id,x,z,y:world.height(a,c)})
        }
      }
    }
    if(!probes.length)continue
    cells++
    posts+=probes.length
    district.update((i+.5)*128,(j+.5)*128,0,0)
    // Rebuild each owner at both visible detail levels. Inspect the
    // uploaded geometry independently from the predicted collision centres.
    for(const lod of [0,1]){
      district.queue=[{i,j,lod,architecture:lod,priority:0}]
      district.load(Infinity)
      const tile=district.pages.get(key)
      const seen=probes.map(()=>new Set())
      tile.group.children[1].traverse(o=>{
        const pos=o.geometry?.attributes.position
        if(!pos)return
        for(let k=0;k<pos.count;k++){
          const x=pos.getX(k),y=pos.getY(k),z=pos.getZ(k)
          for(let q=0;q<probes.length;q++){
            const p=probes[q]
            if(Math.abs(p.x-x)>.066||Math.abs(p.z-z)>.066)continue
            if(Math.min(Math.abs(y-p.y+.16),Math.abs(y-p.y-2.44))>.002)continue
            if(Math.abs(Math.hypot(x-p.x,z-p.z)-Math.SQRT2*.044)<.002)seen[q].add([x,y,z].join('/'))
          }
        }
      })
      for(const [index,set] of seen.entries()){
        if(set.size<8)bad.push({...probes[index],lod,corners:set.size})
        else meshes++
      }
    }
  }
  parentPort.postMessage({cells,buildings,doors,posts,meshes,bad})
}else{
  const out=process.argv[2]??'dist/supports'
  const rawCity=await indexedCityJson()
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({city:rawCity,shard,shards})))
  const report={
    cells:parts.reduce((n,p)=>n+p.cells,0),
    buildings:parts.reduce((n,p)=>n+p.buildings,0),
    doors:parts.reduce((n,p)=>n+p.doors,0),
    posts:parts.reduce((n,p)=>n+p.posts,0),
    meshes:parts.reduce((n,p)=>n+p.meshes,0),
    bad:parts.flatMap(p=>p.bad),
    lost:false,
  }
  const errors=[]
  await mkdir(out,{recursive:true})
  await writeFile(out+'/supports.json',JSON.stringify(report,null,2))
  console.log({...report,bad:report.bad.length},report.bad.slice(0,4))
  assert.ok(report.doors>150&&report.doors*2===report.posts)
  assert.equal(report.bad.length,0)
  assert.equal(report.meshes,report.posts*2)
  assert.ok(!report.lost)
  assert.deepEqual(errors,[])
}
