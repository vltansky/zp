import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {dirname} from 'node:path'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

if(!isMainThread){
  const {city:rawCity,shard,shards}=workerData
  const {district,city,world}=await createHeadlessWorld(rawCity)
  const rows=[],tiles=new Map()
  for(const item of city.items.filter(r=>r.type==='bench')){
    const [i,j]=item.p.map(n=>Math.floor(n/128)),key=i*65536+j
    if(!tiles.has(key))tiles.set(key,{i,j,seats:[]})
    tiles.get(key).seats.push(item)
  }
  const entries=[...tiles.entries()].sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
  const mine=entries.filter((_,idx)=>idx%shards===shard)
  for(const [key,{i,j,seats}] of mine){
    const load=lod=>{
      district.update(i*128+64,j*128+64,0,0)
      district.queue=[{i,j,lod,priority:0}]
      district.load(Infinity)
      return district.pages.get(key)
    }
    const cell=load(0),boards=[]
    cell.group.traverse(m=>{
      if(!m.isInstancedMesh||m.geometry.name!=='seat-board')return
      const mat=m.instanceMatrix.array
      for(let k=0;k<m.count;k++){
        const t=k*16
        boards.push({x:mat[t+12],z:mat[t+14],dx:mat[t],dz:mat[t+2]})
      }
    })
    for(const item of seats){
      const {p:[x,z],node,seat}=item
      const planks=boards.filter(b=>Math.hypot(b.x-x,b.z-z)<.31)
      const center=planks.find(b=>Math.hypot(b.x-x,b.z-z)<.002)
      const length=center?1.98*Math.hypot(center.dx,center.dz):0
      const blocked=center&&[-.92,0,.92].every(f=>district.obstacle(x+center.dx*f,z+center.dz*f,.14))
      const basket=seat?.bin&&cell.blocks.some(([a,b,r])=>r===.24&&Math.hypot(x-a,z-b)<2.2)
      rows.push({item,node,boards:planks.length,expected:seat?.backrest===false?5:8,blocked,basket,
        length,expectedLength:seat?.seats?seat.seats*.5:1.98})
    }
    const middle=load(1)
    // Key by item, not node: yard149 benches (dee3624) carry no OSM node.
    for(const item of seats){
      const {p:[x,z]}=item,r=rows.find(q=>q.item===item)
      r.middle=middle.blocks.some(([a,b,d])=>d===.285&&Math.hypot(a-x,b-z)<.25)
    }
  }
  const walk=[]
  if(shard===0){
    const a=world.approaches.find(d=>d.buildingId===475839945)
    district.update(a.x,a.z,0,1)
    district.load(Infinity)
    const probe=(u,d)=>{
      const x=a.x+a.u*u-a.v*d,z=a.z+a.v*u+a.u*d
      if(world.wall(x,z,.29)||district.obstacle(x,z,.29))walk.push([x,z])
    }
    for(let d=21;d>=3;d-=.1)probe(0,d)
    // The loop round the lawn since #195: cross walk, link and fence walk.
    for(let u=-28.5;u<=0;u+=.1){probe(u,6.5);probe(u,21)}
    for(let d=6.5;d<=21;d+=.1)probe(-28.5,d)
  }
  for(const r of rows)delete r.item
  parentPort.postMessage({tiles:mine.length,rows,walk})
}else{
  const [,out='dist/benches.json']=process.argv.slice(2)
  const rawCity=await indexedCityJson()
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({city:rawCity,shard,shards})))
  const result={
    tiles:parts.reduce((n,p)=>n+p.tiles,0),
    rows:parts.flatMap(p=>p.rows),
    walk:parts.flatMap(p=>p.walk),
    lost:false,
  }
  const errors=[]
  await mkdir(dirname(out),{recursive:true})
  await writeFile(out,JSON.stringify({...result,errors},null,2))
  const {rows,tiles,walk,lost}=result
  const visible=rows.filter(r=>r.boards)
  console.log({tiles,total:rows.length,visible:visible.length,baskets:rows.filter(r=>r.basket).length,walk:walk.length})
  assert.deepEqual(errors,[])
  assert.ok(!lost)
  // 222 mapped (10 added by bacb4079 and 96e05728), two in src/yard149Plan.ts, nine in rememberedYards.ts.
  assert.equal(rows.length,233)
  // Way widths cover these mapped points. Keep them out of traffic.
  assert.deepEqual(rows.filter(r=>!r.boards).map(r=>r.node).sort(),
    [13227454672,13247617537,13247617538,13247617539,13247617540,13344971858])
  assert.deepEqual(visible.filter(r=>!r.middle||!r.blocked||r.boards!==r.expected||Math.abs(r.length-r.expectedLength)>.001),[])
  // 15 mapped, one in yard149Plan.ts, four in rememberedYards.ts.
  assert.equal(rows.filter(r=>r.basket).length,20)
  assert.deepEqual(walk,[])
}
