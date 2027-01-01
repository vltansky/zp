import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'

if(!isMainThread){
  const {city:rawCity,ids,shard,shards}=workerData
  const {world,district}=await createHeadlessWorld(rawCity)
  const estimates=new Set(ids),owners=new Map(),kinds=new Map()
  // Each Float32 endpoint is rounded independently. Beyond 8192 m a
  // single coordinate step is already 0.977 mm, before profile packing.
  const halfStep=x=>2**(Math.floor(Math.log2(Math.abs(x)))-24)
  const spanError=(a,b)=>halfStep(a)+halfStep(b)
  let count=0,fronts=0,profiled=0
  const scans=[],insetOwners=new Set(),insets=[0,0,0]
  const entries=[...world.cells.entries()].filter(([,{buildings}])=>
    buildings.some(b=>b.type==='apartments'||b.type==='residential'||b.type==='dormitory'||estimates.has(b.id)))
    .sort(([,a],[,b])=>a.i-b.i||a.j-b.j)
  for(const [key,{i,j,buildings}] of entries.filter((_,idx)=>idx%shards===shard)){
    // Attribute counts can balance even if a doorway and window swap
    // places. Match the physical centres across the two populated LODs.
    const rows=[],panes=new Set()
    // poliakStone.balcony draws two returns against one matching front.
    // Only these two surveyed pages carry them, even at skyline distance.
    const paired=buildings.some(b=>b.id===680080215)?[40,16]:buildings.some(b=>b.id===91461846)?[44,4]:[0,0]
    district.update((i+.5)*128,(j+.5)*128,0,0)
    // Force identical page ownership. The distance-based promotion
    // logic would otherwise hide LOD changes on long buildings.
    for(const lod of [0,1,2]){
      district.queue=[{i,j,lod,priority:0}]
      district.load(Infinity)
      const group=district.pages.get(key).group.children[1]
      const pairs=[0,0]
      const row={lit:0,closed:0,returns:0}
      for(const mesh of group.children){
        const a=mesh.geometry?.attributes
        if(!a)continue
        const {position:p,sheetProfile:profile,aperture,uv}=a
        if(profile){
          if(p.count!==profile.count)throw Error('Unaligned sheet attribute')
          for(let v=0;v<profile.count;v+=4){
            const pitch=profile.getZ(v)
            if(!pitch)continue
            if(![1,2,3].every(n=>profile.getZ(v+n)===pitch))throw Error('Partial profile')
            const dx=p.getX(v+1)-p.getX(v),dz=p.getZ(v+1)-p.getZ(v),w=Math.hypot(dx,dz)
            const h=p.getY(v+2)-p.getY(v)
            // Face.panel stores local metres / 1.69 for sheet(). Check the
            // millimetre profile there, and the mesh against the same span.
            const local=(uv.getX(v+1)-uv.getX(v))*1.69
            const rounding=Math.hypot(spanError(p.getX(v),p.getX(v+1)),spanError(p.getZ(v),p.getZ(v+1)))+
              1.69*spanError(uv.getX(v),uv.getX(v+1))
            if(!(Math.abs(w-local)<=rounding&&Math.abs(local-profile.getX(v+1)/1000)<=.001&&
              Math.abs(h-profile.getY(v+2)/1000)<=.001))throw Error('Wrong sheet scale '+[key,lod,v,w,local])
            if(lod)continue
            profiled++
            kinds.set(pitch,(kinds.get(pitch)??0)+1)
            if(profile.getY(v+2)!==886||w<2)continue
            // Offset the front back onto the source footprint. The
            // two possible projections reflect low and tall slab depths.
            const x=p.getX(v)+dx*.5,z=p.getZ(v)+dz*.5
            const owner=buildings.find(b=>b.p.some(([u,t],k)=>{
              const [r,s]=b.p[(k+1)%b.p.length],length=Math.hypot(r-u,s-t)
              const along=((x-u)*(r-u)+(z-t)*(s-t))/length
              const gap=Math.abs((x-u)*(s-t)-(z-t)*(r-u))/length
              return along>0&&along<length&&Math.min(Math.abs(gap-.89),Math.abs(gap-1.08))<.002
            }))
            if(!owner)throw Error('Unmatched front '+[key,x,z])
            owners.set(owner.id,(owners.get(owner.id)??0)+1)
            fronts++
          }
        }
        if(!aperture)continue
        const cell=i=>(3-Math.floor(uv.getY(i)*4))*4+Math.floor(uv.getX(i)*4)
        const same=(a,b)=>p.getX(a)===p.getX(b)&&p.getY(a)===p.getY(b)&&p.getZ(a)===p.getZ(b)
        let state
        for(let v=0;v<aperture.count;v+=4){
          if(aperture.getX(v)&&aperture.getY(v)>144){
            const dx=p.getX(v+1)-p.getX(v),dz=p.getZ(v+1)-p.getZ(v)
            const width=Math.hypot(dx,dz),h=p.getY(v+2)-p.getY(v)
            if(Math.abs(width-aperture.getX(v)/40)>.013||Math.abs(h-(aperture.getY(v)-144)/40)>.013)
              throw Error('Window dimensions do not match the aperture')
            if(uv.getX(v)>1||uv.getY(v)<.25)throw Error('Non-window atlas tile inset')
            insets[lod]++
            const centre=[p.getX(v)+dx/2,p.getY(v),p.getZ(v)+dz/2].map(x=>x.toFixed(3)).join(',')
            if(lod===0){
              if(panes.has(centre))throw Error('Duplicate opening '+[key,centre])
              panes.add(centre)
              // Project the pane centre back to its source wall. A shared
              // batch has no per-building index after the geometry upload.
              const x=p.getX(v)+dx/2+.041*dz/width,z=p.getZ(v)+dz/2-.041*dx/width
              const owner=buildings.find(b=>b.p.some(([u,t],k)=>{
                const [r,s]=b.p[(k+1)%b.p.length],len=Math.hypot(r-u,s-t)
                const along=((x-u)*(r-u)+(z-t)*(s-t))/len
                return along>0&&along<len&&Math.abs((x-u)*(s-t)-(z-t)*(r-u))/len<.003
              }))
              if(!owner)throw Error('Window missing its wall '+[x,z])
              insetOwners.add(owner.id)
            }else if(!panes.delete(centre))throw Error('Unexpected opening '+[key,centre])
            continue
          }
          if(aperture.getX(v)||!aperture.getY(v))continue
          const first=aperture.getY(v),last=aperture.getZ(v)
          const idx=cell(v)
          if(first===1&&last===1&&paired[0]&&(idx===7||idx===2)&&v>=4&&v+4<aperture.count&&
            same(v+1,v-4)&&same(v+4,v-3)){
            if(cell(v-4)!==idx||cell(v+4)!==idx||aperture.getX(v+4)||aperture.getY(v+4)!==1||aperture.getZ(v+4)!==1)
              throw Error('Mismatched balcony returns '+[key,lod,v])
            pairs[idx===7?0:1]+=2
            row.returns+=2
            v+=4
            continue
          }
          if(![2,5,8,11].includes(idx))throw Error('Invalid glass cell')
          const lit=idx===2||idx===11
          if(first===last&&first===1){row.returns++;continue}
          if(lod===0){
            if(first===1||first===255)state={lit,end:first}
            if(!state||state.lit!==lit||state.end!==first)throw Error('Split room lighting')
            state.end=last
            if(last!==1&&last!==255)continue
            state=undefined
          }
          row.closed++
          if(lit)row.lit++
        }
        if(state)throw Error('Unfinished enclosure')
      }
      if(pairs.some((n,i)=>n!==paired[i]))throw Error('Missing paired returns '+[key,lod,...pairs])
      rows.push(row)
    }
    if(panes.size)throw Error('Lost opening '+[key,...panes])
    count++
    if(rows[0].closed)scans.push({key,rows})
    // Hand-modelled returns keep glazing at skyline distance. Shkilna 7
    // keeps both sides, while 13 keeps the surveyed street facade only.
    const far=buildings.some(b=>b.id===164367202)?{lit:2,closed:10,returns:18}
      :buildings.some(b=>b.id===112577435)?{lit:3,closed:5,returns:8}
      :buildings.some(b=>b.id===52500968)?{lit:19,closed:79,returns:137}
      :buildings.some(b=>b.id===60905870)?{lit:29,closed:70,returns:119}
      :buildings.some(b=>b.id===516781902)?{lit:1,closed:6,returns:9}:{lit:0,closed:0,returns:paired[0]+paired[1]}
    if(JSON.stringify(rows[0])!==JSON.stringify(rows[1])||JSON.stringify(rows[2])!==JSON.stringify(far))throw Error('LOD mismatch '+JSON.stringify([key,rows]))
  }
  parentPort.postMessage({count,profiled,fronts,insets,insetOwners:[...insetOwners],owners:[...owners],kinds:[...kinds],scans})
}else{
  const {readings}=await import('../src/housingReadings.ts')
  const out=process.argv[2]??'dist/balconies'
  const rawCity=await indexedCityJson()
  const ids=[...readings.keys()]
  const shards=defaultWorkers()
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({city:rawCity,ids,shard,shards})))
  const owners=new Map(),kinds=new Map(),insetOwners=new Set(),insets=[0,0,0]
  for(const p of parts){
    for(let i=0;i<3;i++)insets[i]+=p.insets[i]
    for(const id of p.insetOwners)insetOwners.add(id)
    for(const [k,v] of p.owners)owners.set(k,(owners.get(k)??0)+v)
    for(const [k,v] of p.kinds)kinds.set(k,(kinds.get(k)??0)+v)
  }
  const report={
    count:parts.reduce((n,p)=>n+p.count,0),
    profiled:parts.reduce((n,p)=>n+p.profiled,0),
    fronts:parts.reduce((n,p)=>n+p.fronts,0),
    insets,
    insetOwners:[...insetOwners],
    owners:[...owners],
    kinds:[...kinds],
    scans:parts.flatMap(p=>p.scans),
    lost:false,
  }
  const errors=[]
  await mkdir(out,{recursive:true})
  await writeFile(out+'/survey.json',JSON.stringify(report))
  const total=field=>report.scans.reduce((sum,s)=>sum+s.rows[0][field],0)
  assert.ok(report.insets[0]>0&&report.insets[1]>0&&report.insets[2]===0)
  assert.ok(!report.insetOwners.includes(138150860))
  assert.ok([163557381,163557382].every(id=>report.insetOwners.includes(id)))
  console.log({insets:report.insets,homes:report.insetOwners.length})
  console.log({cells:report.count,profiles:report.profiled,fronts:report.fronts,buildings:report.owners.length,
    closed:total('closed'),lit:total('lit'),returns:total('returns')})
  assert(!report.lost&&report.fronts>0&&total('lit')>0&&total('lit')<total('closed'))
  assert(!new Map(report.owners).has(138150860))
  assert(!new Map(report.owners).has(164372305))
  assert.deepEqual(errors,[])
}
