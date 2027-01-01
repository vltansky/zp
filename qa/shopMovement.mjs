import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {dirname} from 'node:path'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,loadHeadless,runWorkers} from './headlessDom.mjs'

if(!isMainThread){
  const {city:rawCity,batch}=workerData
  const [{World},{District},{GroundQueue},{Player},{buildLandmarkObstacles},T]=await loadHeadless(()=>Promise.all([
    import('../src/geography.ts'),
    import('../src/stream.ts'),
    import('../src/groundQueue.ts'),
    import('../src/motion.ts'),
    import('../src/landmark-collision.ts'),
    import('three'),
  ]))
  const world=new World(JSON.parse(rawCity))
  const district=new District(world,new T.Scene(),new GroundQueue('local'),false)
  const p=new Player(world)
  const landmark=buildLandmarkObstacles(world.city)
  p.obstacle=(x,z,r,_moving,climb)=>district.playerObstacle(x,z,r,climb)||landmark(x,z,r,p.y,climb)
  const walk=(a,b)=>{
    p.place({...world.city.places[0],p:a,target:b})
    if(Math.hypot(p.x-a[0],p.z-a[1])>.02)return {reason:'start',at:[p.x,p.z]}
    let maxStep=0
    // Long boulevard links can reach 36 m. Allow the full walk at 60 Hz.
    const ticks=Math.ceil((Math.hypot(b[0]-a[0],b[1]-a[1])+2)*60)
    for(let i=0;i<ticks;i++){
      if(Math.hypot(b[0]-p.x,b[1]-p.z)<.07)return {ticks:i,maxStep}
      p.yaw=Math.atan2(b[0]-p.x,p.z-b[1])
      const y=p.y
      p.tick(1/60,1,0,false,false,false)
      maxStep=Math.max(maxStep,Math.abs(y-p.y))
    }
    return {reason:'blocked',at:[p.x,p.z]}
  }
  const results=[]
  for(const {idx,from,to,source} of batch){
    // Load the entire contact halo synchronously. A bench on the
    // other side of a seam must not disappear during the return journey.
    const lo=i=>Math.floor((Math.min(from[i],to[i])-3.12)/128)
    const hi=i=>Math.floor((Math.max(from[i],to[i])+3.12)/128)
    district.update(...from,0,0)
    district.queue=[]
    for(let i=lo(0);i<=hi(0);i++)for(let j=lo(1);j<=hi(1);j++){
      if(district.pages.get(i*65536+j)?.lod===0)continue
      district.queue.push({i,j,lod:0,architecture:0,priority:0})
    }
    district.load(Infinity)
    const inward=walk(to,from),outward=walk(from,to)
    const obstacles=[]
    if(!inward.ticks||!outward.ticks)for(const tile of district.pages.values()){
      for(const [x,z,r] of tile.blocks)if(Math.hypot(x-from[0],z-from[1])<19)obstacles.push([x,z,r])
    }
    results.push({idx,row:{source,inward,outward,obstacles}})
  }
  parentPort.postMessage(results)
}else{
  const [given,,out='dist/shop-movement.json']=process.argv.slice(2)
  const rawCity=await indexedCityJson()
  let links
  if(given){
    ({links}=JSON.parse(await readFile(given,'utf8')))
  }else{
    const [{World},{shopPaving}]=await loadHeadless(()=>Promise.all([
      import('../src/geography.ts'),
      import('../src/shopPaving.ts'),
    ]))
    const w=new World(JSON.parse(rawCity))
    links=w.city.buildings.flatMap(b=>shopPaving(w,b).flatMap(p=>p.link?[p.link]:[]))
  }
  // Spatial contiguous sharding keeps links on the same tile in one worker so
  // each LOD-0 page is assembled once instead of once per worker.
  const ordered=links.map((l,idx)=>({...l,idx})).sort((a,b)=>
    Math.floor(a.from[0]/128)-Math.floor(b.from[0]/128)||
    Math.floor(a.from[1]/128)-Math.floor(b.from[1]/128)||a.idx-b.idx)
  const shards=defaultWorkers()
  const step=Math.ceil(ordered.length/shards)
  const batches=Array.from({length:shards},(_,s)=>ordered.slice(s*step,(s+1)*step)).filter(b=>b.length)
  const parts=await runWorkers(import.meta.url,batches.map(batch=>({city:rawCity,batch})))
  const rows=parts.flat().sort((a,b)=>a.idx-b.idx).map(p=>p.row)
  const report={rows,lost:false}
  const errors=[]
  const failed=report.rows.filter(r=>!r.inward.ticks||!r.outward.ticks)
  await mkdir(dirname(out),{recursive:true})
  await writeFile(out,JSON.stringify({report,errors}))
  console.log(links.length*2,'traversals',failed.length,'failed pairs',failed.map(r=>r.source))
  assert.ok(links.length&&report.rows.length===links.length&&!report.lost)
  assert.deepEqual(errors,[])
  assert.equal(failed.length,0)
}
