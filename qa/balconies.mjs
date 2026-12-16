import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import {readings} from '../src/housingReadings.ts'

const out=process.argv[2]??'dist/balconies'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:800,height:540}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,450))})
  const url=process.argv[3]?pathToFileURL(process.argv[3]):new URL('../dist/Zaporizhzhia.html',import.meta.url)
  await page.goto(url.href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const report=await page.evaluate(ids=>{
    const {world,district,renderer}=sim
    const estimates=new Set(ids),owners=new Map(),kinds=new Map()
    let count=0,fronts=0,profiled=0
    const scans=[],insetOwners=new Set(),insets=[0,0,0]
    for(const [key,{i,j,buildings}] of world.cells){
      if(!buildings.some(b=>b.type==='apartments'||b.type==='residential'||b.type==='dormitory'||estimates.has(b.id)))continue
      // Attribute counts can balance even if a doorway and window swap
      // places. Match the physical centres across the two populated LODs.
      const rows=[],panes=new Set()
      district.update((i+.5)*128,(j+.5)*128,0,0)
      // Force identical page ownership. The distance-based promotion
      // logic would otherwise hide LOD changes on long buildings.
      for(const lod of [0,1,2]){
        district.queue=[{i,j,lod,priority:0}]
        district.load(Infinity)
        const group=district.pages.get(key).group.children[1]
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
              if(Math.abs(w-profile.getX(v+1)/1000)>.001||Math.abs(h-profile.getY(v+2)/1000)>.001)throw Error('Wrong sheet scale')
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
            const idx=(3-Math.floor(uv.getY(v)*4))*4+Math.floor(uv.getX(v)*4)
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
        rows.push(row)
      }
      if(panes.size)throw Error('Lost opening '+[key,...panes])
      count++
      if(rows[0].closed)scans.push({key,rows})
      // The hand-modelled Metalurhiv shop row keeps its six glazed
      // balconies at skyline distance. Lock the measured counts on that
      // page too, so an unrelated generic balcony cannot slip through.
      const far=buildings.some(b=>b.id===516781902)?{lit:1,closed:6,returns:9}:{lit:0,closed:0,returns:0}
      if(JSON.stringify(rows[0])!==JSON.stringify(rows[1])||JSON.stringify(rows[2])!==JSON.stringify(far))throw Error('LOD mismatch '+JSON.stringify([key,rows]))
    }
    return {count,profiled,fronts,insets,insetOwners:[...insetOwners],owners:[...owners],kinds:[...kinds],scans,lost:renderer.getContext().isContextLost()}
  },[...readings.keys()])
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
}finally{await browser.close()}
