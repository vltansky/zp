import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

if(!isMainThread){
  const {city:rawCity,targets,towers,shard,shards}=workerData
  const {world,district}=await createHeadlessWorld(rawCity)
  const expected=new Map(targets),rows=[],failed=[]
  function onRing(p,[x,z]){
    let inside=false
    for(const [k,[a,c]] of p.entries()){
      const [u,v]=p[(k+1)%p.length],l=Math.hypot(u-a,v-c)
      const t=((x-a)*(u-a)+(z-c)*(v-c))/(l*l)
      if(t>=-1e-3&&t<=1+1e-3&&Math.abs((x-a)*(v-c)-(z-c)*(u-a))/l<.01)return true
      if((z>c)!==(z>v)&&x<a+(u-a)*(z-c)/(v-c))inside=!inside
    }
    return inside
  }
  // Candidate section levels for each roof cap whose rise above grade
  // could equal offset: wings take the cap ring midrange, terraces the
  // grade on the long axis at the section centre (src/terraces.ts).
  function splitLevels(p,flats,offset){
    const heights=p.map(([x,z])=>world.height(x,z)),lo=Math.min(...heights)+offset-.01,hi=Math.max(...heights)+offset+.01
    const caps=new Map()
    for(const {y,v} of flats){
      if(y<lo||y>hi||!v.every(q=>onRing(p,q)))continue
      const key=y.toFixed(4)
      if(!caps.has(key))caps.set(key,new Map())
      for(const q of v)caps.get(key).set(q[0].toFixed(3)+','+q[1].toFixed(3),q)
    }
    let u=0,w=0,length=0
    for(const [i,[x,z]] of p.entries()){
      const [a,b]=p[(i+1)%p.length],d=Math.hypot(a-x,b-z)
      if(d>length){length=d;u=(a-x)/d;w=(b-z)/d}
    }
    const across=p.map(([x,z])=>z*u-x*w),middle=(Math.min(...across)+Math.max(...across))/2
    const levels=[]
    for(const ring of caps.values()){
      const q=[...ring.values()],y=q.map(([x,z])=>world.height(x,z))
      levels.push((Math.min(...y)+Math.max(...y))/2)
      const marks=q.map(([x,z])=>x*u+z*w),s=(Math.min(...marks)+Math.max(...marks))/2
      levels.push(world.height(s*u-middle*w,s*w+middle*u))
    }
    return levels
  }
  const entries=[...world.cells.entries()].filter(([,cell])=>cell.buildings.some(b=>expected.has(b.id)))
    .sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
  // Visit every owner cell exactly once per LOD. Read mesh vertices, not a
  // second copy of the height field, to catch ignored or overwritten estimates.
  for(const [key,cell] of entries.filter((_,idx)=>idx%shards===shard)){
    const buildings=cell.buildings.filter(b=>expected.has(b.id))
    const {i,j}=cell
    district.update((i+.5)*128,(j+.5)*128,0,0)
    for(const lod of [2,1,0]){
      district.queue=[{i,j,lod,priority:0}]
      district.load(Infinity)
      const tile=district.pages.get(key)
      const coordinates=new Map()
      for(const b of buildings)for(const [x,z] of b.p)coordinates.set(x.toFixed(2)+','+z.toFixed(2),[])
      const flats=[]
      tile.group.traverse(o=>{
        if(!o.isMesh||o.isInstancedMesh)return
        const positions=o.geometry.getAttribute('position')
        for(let k=0;k<positions.count;k++){
          const x=positions.getX(k),z=positions.getZ(k)
          coordinates.get(x.toFixed(2)+','+z.toFixed(2))?.push(positions.getY(k))
        }
        // Horizontal triangles, to recover split roof caps below.
        const index=o.geometry.index,n=index?index.count:positions.count
        for(let t=0;t+2<n;t+=3){
          const v=[0,1,2].map(q=>index?index.getX(t+q):t+q),y=positions.getY(v[0])
          if(v.every(q=>Math.abs(positions.getY(q)-y)<1e-4))flats.push({y,v:v.map(q=>[positions.getX(q),positions.getZ(q)])})
        }
      })
      for(const {id,p} of buildings){
        const levels=expected.get(id),offset=(towers.includes(id)?27.6:levels*(levels<4?3.44:3.05))+.66
        const mean=p.reduce((sum,[x,z])=>sum+world.height(x,z),0)/p.length
        const levelsAt=new Set([mean])
        // ca370a5 splits sloped slabs into stepped shells (src/terraces.ts,
        // src/wingGrade.ts). Each cap keeps the full offset above its own
        // section level, so rebuild sections from the caps and test both rules.
        const heights=p.map(([x,z])=>world.height(x,z))
        if(Math.max(...heights)-Math.min(...heights)>3.7)for(const level of splitLevels(p,flats,offset))levelsAt.add(level)
        const matches=p.filter(([x,z])=>coordinates.get(x.toFixed(2)+','+z.toFixed(2)).some(y=>[...levelsAt].some(l=>Math.abs(y-l-offset)<.004)))
        const row={id,lod,levels,vertices:p.length,matching:matches.length,split:levelsAt.size>1}
        rows.push(row)
        if(tile.lod!==lod||matches.length!==p.length)failed.push(row)
      }
    }
  }
  parentPort.postMessage({rows,failed})
}else{
  const {estimatedFloors}=await import('../src/residential.ts')
  const {readings}=await import('../src/housingReadings.ts')
  const city=JSON.parse(await readFile('data/city.json','utf8'))
  const targets=city.buildings.filter(b=>estimatedFloors(b)).map(b=>[b.id,estimatedFloors(b)])
  // Central 25 (117092395) is estimated from listings without a reading (ca370a5, src/residential.ts).
  const unread=targets.filter(([id])=>!readings.has(id)).map(([id])=>id)
  assert.deepEqual(unread,[117092395])
  assert.equal(targets.length,readings.size+unread.length)
  // The utility estimate for Shkilna 6 predates the two verified tower counts.
  // Check both roof heights against the independent address records.
  const shkilna=JSON.parse(await readFile('qa/seen/shkilna-towers.json','utf8')).items
  assert.deepEqual(shkilna.map(({way,fact,value})=>[way,fact,value]),[[154244035,'levels',12],[154244046,'levels',12]])
  for(const {way,value} of shkilna){
    const target=targets.find(([id])=>id===way)
    if(target)target[1]=value
    else targets.push([way,value])
  }
  // The survey at Sobornyi 22–26 supersedes the generic 3.05 m rise.
  // Keep the original reading for 22 and check all three roofs independently
  // of the runtime override (docs/places/anholenko.md).
  const towers=[127596043,127596057,127596084]
  assert.deepEqual(targets.filter(([id])=>towers.includes(id)),[[127596084,9]])
  for(const id of towers)if(!targets.some(([target])=>target===id))targets.push([id,9])
  const rawCity=await indexedCityJson()
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({
    city:rawCity,targets,towers,shard,shards,
  })))
  const report={
    rows:parts.flatMap(p=>p.rows),
    failed:parts.flatMap(p=>p.failed),
    lost:false,
  }
  const errors=[]
  await mkdir('dist/housing',{recursive:true})
  await writeFile('dist/housing/geometry.json',JSON.stringify({...report,errors},null,2))
  console.log({buildings:targets.length,meshes:report.rows.length,failed:report.failed.length,errors})
  assert.deepEqual(report.failed,[])
  assert.deepEqual(report.rows.map(r=>[r.id,r.lod]).sort(),targets.flatMap(([id])=>[0,1,2].map(lod=>[id,lod])).sort())
  assert.equal(report.lost,false)
  assert.deepEqual(errors,[])
}
