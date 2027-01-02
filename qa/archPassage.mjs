import assert from 'node:assert/strict'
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
  const player=new Player(world)
  const landmark=buildLandmarkObstacles(world.city)
  player.obstacle=(x,z,r,_moving,climb)=>district.playerObstacle(x,z,r,climb)||landmark(x,z,r,player.y,climb)
  const results=[]
  for(const {idx,id,line,walkOnly} of batch){
    const building=world.city.buildings.find(b=>b.id===id)
    const key=world.owners.get(building),{i,j}=world.cells.get(key)
    const [[x,z],[a,b]]=line
    const len=Math.hypot(a-x,b-z),u=(a-x)/len,v=(b-z)/len,yaw=Math.atan2(u,-v)
    // Load only the contact halo around the passage (car discs + 2.8 m seam margin)
    // instead of the full quality-1 view frustum.
    const loX=Math.floor((Math.min(x,a)-6)/128),hiX=Math.floor((Math.max(x,a)+6)/128)
    const loZ=Math.floor((Math.min(z,b)-6)/128),hiZ=Math.floor((Math.max(z,b)+6)/128)
    district.update(x,z,yaw,0)
    district.queue=[]
    for(let pi=loX;pi<=hiX;pi++)for(let pj=loZ;pj<=hiZ;pj++){
      if(pi===i&&pj===j||district.pages.get(pi*65536+pj)?.lod===0)continue
      district.queue.push({i:pi,j:pj,lod:0,architecture:0,priority:0})
    }
    district.load(Infinity)
    const rows=[]
    for(const lod of [0,1,2,0]){
      district.queue=[{i,j,lod,architecture:lod,priority:0}]
      district.load(Infinity)
      let blocked=0,crossings=0,walls=0
      for(let k=0;k<=80;k++){
        const px=x+(a-x)*k/80,pz=z+(b-z)*k/80
        if(!player.free(px,pz,false)||!walkOnly&&(!player.free(px,pz,true,yaw)||!player.free(px,pz,true,yaw+Math.PI)))blocked++
      }
      // The architecture group follows the terrain. Project triangles onto
      // the road cross-section to catch a solid mesh even if movement passes.
      const eye=world.height((x+a)/2,(z+b)/2)+1.5
      district.pages.get(key).group.children[1].traverse(obj=>{
        if(!obj.isMesh)return
        const {index,attributes:{position:p}}=obj.geometry
        const point=k=>{
          const n=index?index.getX(k):k,dx=p.getX(n)-x,dz=p.getZ(n)-z
          return [dx*v-dz*u,p.getY(n)-eye,dx*u+dz*v]
        }
        for(let k=0;k<(index?.count??p.count);k+=3){
          const A=point(k),B=point(k+1),C=point(k+2)
          if([A,B,C].every(t=>t[2]<0)||[A,B,C].every(t=>t[2]>len))continue
          const edge=(p,q)=>p[0]*q[1]-p[1]*q[0]
          const ab=edge(A,B),bc=edge(B,C),ca=edge(C,A),sum=ab+bc+ca
          if(Math.abs(sum)<1e-7||ab/sum<0||bc/sum<0||ca/sum<0)continue
          const t=(bc*A[2]+ca*B[2]+ab*C[2])/sum
          if(t>=0&&t<=len)crossings++
        }
        walls+=p.count
      })
      rows.push({id,lod,blocked,crossings,walls})
    }
    results.push({idx,rows})
  }
  parentPort.postMessage(results)
}else{
  const [{rows},{courtArches,indexCourtArches},{resolvedOutlines}]=await Promise.all([
    import('../src/passageRows.ts'),
    import('../src/courtyardArchPlan.ts'),
    import('../src/outlines.ts'),
  ])
  const rawCity=await indexedCityJson()
  const city=JSON.parse(rawCity)
  // Passage wall indices refer to the resolved rings, including the split at Babury 10.
  city.buildings=resolvedOutlines(city.buildings)
  indexCourtArches(city)
  const routes=new Map([[60908477,1353938034],[60908481,1353938030],[112577435,1353938033],[112577440,1353938032]])
  const passages=[]
  for(const b of city.buildings){
    for(const arch of rows.get(b)??[courtArches.get(b)]){
      if(!arch||arch.style==='university')continue
      const {x,z,u,v,length,walkOnly}=arch
      // Preserve independent road-based probes for the four original driveways.
      const line=city.roads.find(r=>r.id===routes.get(b.id))?.p??
        [[x-.5*v,z+.5*u],[x+(length+.5)*v,z-(length+.5)*u]]
      passages.push({id:b.id,line,walkOnly})
    }
  }
  // The shared arch at 192 is probed in both building tiles.
  // 56 surveyed segments (including the elbow at Vodohrajna 3) minus the gated university passage (archDrive.spec.ts).
  assert.equal(passages.length,55)
  for(const id of [6152833,300573236])assert.ok(passages.some(p=>p.id===id&&p.walkOnly))
  assert.equal(passages.filter(p=>p.id===113220540&&p.walkOnly).length,2)
  assert.deepEqual(passages.filter(p=>p.id===92417267).map(p=>p.walkOnly).sort(),[false,true,true])

  // Spatial contiguous sharding keeps same-tile/neighbor passages in one worker
  // so contact-halo tiles are reused instead of rebuilt across workers.
  const ordered=passages.map((p,idx)=>({...p,idx})).sort((a,b)=>
    Math.floor(a.line[0][0]/128)-Math.floor(b.line[0][0]/128)||
    Math.floor(a.line[0][1]/128)-Math.floor(b.line[0][1]/128)||a.idx-b.idx)
  const shards=defaultWorkers()
  const step=Math.ceil(ordered.length/shards)
  const batches=Array.from({length:shards},(_,s)=>ordered.slice(s*step,(s+1)*step)).filter(b=>b.length)
  const parts=await runWorkers(import.meta.url,batches.map(batch=>({city:rawCity,batch})))
  const checks=parts.flat().sort((a,b)=>a.idx-b.idx).flatMap(p=>p.rows)
  const errors=[]
  console.table(checks)
  assert.equal(checks.length,passages.length*4)
  assert.deepEqual(errors,[])
  assert.ok(checks.every(r=>r.walls>0&&!r.blocked&&!r.crossings))
}
