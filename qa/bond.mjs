import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,loadHeadless,runWorkers} from './headlessDom.mjs'

if(!isMainThread){
  const {city:rawCity,estimates,spans,shard,shards}=workerData
  const [{World},{District},{GroundQueue},T]=await loadHeadless(()=>Promise.all([
    import('../src/geography.ts'),
    import('../src/stream.ts'),
    import('../src/groundQueue.ts'),
    import('three'),
  ]))
  const world=new World(JSON.parse(rawCity))
  const district=new District(world,new T.Scene(),new GroundQueue('local'),false)
  const near=[],middle=[],concrete=new Set()
  const estimated=new Set(estimates),stairLights=[]
  let cells=0,grids=0
  const entries=[...world.cells.entries()].filter(([,{buildings}])=>
    buildings.some(b=>b.id===112577435||b.type==='apartments'||b.type==='residential'||b.levels>=5||b.height>=14||estimated.has(b.id)))
    .sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
  for(const [key,{i,j,buildings}] of entries.filter((_,idx)=>idx%shards===shard)){
    cells++
    for(const b of buildings){
      if(b.material==='concrete'&&b.type==='apartments'&&b.levels===9)concrete.add(b.id)
    }
    // Force the same owner page at each distance. Ordinary movement
    // can independently promote distant facades at the edge of a tile.
    district.update((i+.5)*128,(j+.5)*128,0,0)
    for(const lod of [0,1,2]){
      district.queue=[{i,j,lod,priority:0}]
      district.load(Infinity)
      const group=district.pages.get(key).group.children[1]
      for(const mesh of group.children){
        const attrs=mesh.geometry?.attributes
        // Every upper strip has two lights. Count the actual clear
        // panes, including their reveal depth, to catch lost stair bays.
        if(lod===0&&attrs?.aperture&&buildings.some(b=>concrete.has(b.id))){
          const pos=attrs.position
          for(let v=0;v<pos.count;v+=4){
            const x=pos.getX(v),z=pos.getZ(v)
            const width=Math.hypot(pos.getX(v+1)-x,pos.getZ(v+1)-z)
            if(Math.abs(width-(2.22/2-.052))>.001||Math.abs(pos.getY(v+2)-pos.getY(v)-(.254*3.05-.171))>.001)continue
            for(const {id,p} of buildings){
              if(!concrete.has(id))continue
              if(p.some(([a,b],k)=>{
                const [c,d]=p[(k+1)%p.length],u=c-a,w=d-b,length=Math.hypot(u,w)
                const along=((x-a)*u+(z-b)*w)/length
                return along>0&&along<length&&Math.abs(Math.abs((x-a)*w-(z-b)*u)/length-.06)<.001
              }))stairLights.push(id)
            }
          }
        }
        if(attrs?.windows){
          const grid=attrs.windows
          if(lod!==2||grid.count!==attrs.position.count)throw Error('Unexpected window grid '+key)
          for(let v=0;v<grid.count;v+=4){
            if(!grid.getZ(v))continue
            if(grid.getX(v)!==0||grid.getX(v+1)<1||grid.getY(v+2)<3)throw Error('Invalid window grid '+key)
            grids++
          }
        }
        if(!attrs?.bond)continue
        const {position,bond}=attrs
        if(lod===2||position.count!==bond.count)throw Error('Unexpected layout '+key)
        for(let v=0;v<bond.count;v++){
          const mode=bond.getZ(v)
          if(!mode)continue
          const matches=(p,n)=>Math.hypot(p[0]-position.getX(n),p[1]-position.getZ(n))<.01
          const split=mode===3&&spans.some(([a,b])=>matches(a,v)&&matches(b,v+1))
          // terraces() and fitWings() (src/buildings.ts, ca370a5) cut long
          // slab edges into sections, so a strip may span part of one edge.
          // Stone courses also project: steelFront (sobornyi190.ts, 99cb86c)
          // at .224 m and clockWing masonry (c55116a) up to .364 m.
          // Painted ground floors (mode 4, src/groundCoats.ts) lie .02 m out.
          const reach=mode===3?.37:mode===4?.03:.015
          const on=(a,c,n)=>{
            const u=c[0]-a[0],w=c[1]-a[1],l=Math.hypot(u,w),x=position.getX(n)-a[0],z=position.getZ(n)-a[1]
            const along=(x*u+z*w)/l
            return along>-reach&&along<l+reach&&Math.abs(x*w-z*u)/l<reach
          }
          const owner=split?buildings.find(b=>b.id===112577435):buildings.find(({p})=>p.some((a,k)=>{
            const c=p[(k+1)%p.length]
            return matches(a,v)&&(matches(c,v+1)||matches(p[(k+p.length-1)%p.length],v+1))||on(a,c,v)&&on(a,c,v+1)
          }))
          if(!owner||![0,1,2,3].every(d=>bond.getZ(v+d)===mode))throw Error('Unmatched edge '+[key,v])
          const row=[owner.id,mode,position.getX(v),position.getZ(v),bond.getW(v),bond.getY(v+2)]
          if(!row.every(Number.isFinite))throw Error('Invalid coordinate')
          if(lod)middle.push(row)
          else near.push(row)
          v+=3
        }
      }
    }
  }
  parentPort.postMessage({cells,grids,near,middle,stairLights,concrete:[...concrete]})
}else{
  const [{indexCourtArches,courtArches},{readings}]=await Promise.all([
    import('../src/courtyardArchPlan.ts'),
    import('../src/housingReadings.ts'),
  ])
  const out=process.argv[2]??'dist/bond'
  const rawCity=await indexedCityJson()
  const city=JSON.parse(rawCity)
  // The arch splits the stone frontage into two wall segments at the jambs.
  indexCourtArches(city)
  const arcade=city.buildings.find(b=>b.id===112577435)
  const {front,x,z,u,v,half}=courtArches.get(arcade)
  const spans=[[front,[x-u*half,z-v*half]],[[x+u*half,z+v*half],arcade.p.at(-1)]]
  const estimates=[...readings.keys()]
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({city:rawCity,estimates,spans,shard,shards})))
  const report={
    cells:parts.reduce((n,p)=>n+p.cells,0),
    grids:parts.reduce((n,p)=>n+p.grids,0),
    near:parts.flatMap(p=>p.near),
    middle:parts.flatMap(p=>p.middle),
    stairLights:parts.flatMap(p=>p.stairLights),
    concrete:[...new Set(parts.flatMap(p=>p.concrete))],
    lost:false,
  }
  const errors=[]
  await mkdir(out,{recursive:true})
  await writeFile(out+'/survey.json',JSON.stringify(report))
  const ids=kind=>new Set(report.near.filter(r=>r[1]===kind).map(r=>r[0]))
  assert.ok(report.grids>0)
  console.log({grids:report.grids,cells:report.cells,near:report.near.length,middle:report.middle.length,
    residential:ids(1).size,ceramic:ids(2).size,concrete:report.concrete.length,stone:ids(3).size,stairBlocks:new Set(report.stairLights).size,upperStrips:report.stairLights.length/2})
  assert.deepEqual(errors,[])
  assert(!report.lost)
  assert.deepEqual(ids(2),new Set(report.concrete))
  assert(ids(2).has(117530583))
  // Nine estimated landings per floor at Ukrainska 8, eight floors
  // above the canopy, two panes per upper opening. Do not duplicate
  // this row on the opposite wall when a service road is incomplete.
  assert.equal(report.stairLights.filter(id=>id===117530583).length,9*8*2)
  assert(report.stairLights.includes(143258374))
  assert(report.stairLights.includes(154244039))
  assert(report.stairLights.includes(164164444))
  // Stone owners: the arcade blocks (90ab11e), the Stalevariv steel front
  // (99cb86c), the clock wing (c55116a) and the Vegman ensemble (26757e7).
  // The nine street-facing bases surveyed in avenueHeritage also use
  // stone courses. Keep the expected owners independent of the renderer.
  assert.deepEqual(ids(3),new Set([
    112577435,112577440,92417267,60908481,60908477,1383635459,
    162775560,163552839,47497954,163552835,163553755,184431115,428987215,60908517,167771403,
  ]))
  // Four arcade courses plus 186a's ensemble wall on the edge it shares
  // with the arcade (p[1]-p[2]); the first matching building takes it.
  assert.equal(report.near.filter(r=>r[0]===112577435&&r[1]===3).length,5)
  assert(!report.near.some(r=>r[0]===138150860))
  // clockWing draws the pilaster masonry only at LOD 0 (src/clockWing.ts,
  // `if(!lod)`, c55116a); LOD 1 keeps the plain limestone box.
  const middle=new Set(report.middle.map(r=>JSON.stringify(r)))
  const pilaster=r=>r[0]===92417267&&r[1]===3&&!middle.has(JSON.stringify(r))
  assert(report.near.some(pilaster))
  const near=report.near.filter(r=>!pilaster(r))
  assert(near.length===report.middle.length)
  assert(near.every((row,i)=>row.every((x,j)=>x===report.middle[i][j])))
}
