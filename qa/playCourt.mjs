import {writeFile,mkdir,readFile} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'
import assert from 'node:assert/strict'

const dir=process.argv[2]??'dist/playgrounds'
const {plans}=JSON.parse(await readFile('data/playgrounds.json','utf8'))
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:process.argv[3],viewport:{width:650,height:400},frames:5,console:true,noRaster:true})
  const report=await page.evaluate(plans=>{
    const {world,district,renderer,player}=sim
    const failures=[],counts=[0,0],owners=new Set(),rows=[]
    let roots=0
    for(const [key,cell] of [...world.cells]){
      const plots=cell.details.filter(r=>r.kind==='playground')
      if(!plots.length)continue
      const {i,j}=cell
      district.update((i+.5)*128,(j+.5)*128,0,0)
      // Drive the actual loader and retain just the owning page. Look up
      // colliders across seams separately, since they survive mesh eviction.
      for(const lod of [1,0]){
        district.queue=[{i,j,lod,priority:0,architecture:lod}]
        district.load(Infinity)
        const tile=district.pages.get(key),pipes=[],sand=[],tyres=[],boards=[]
        if(tile?.lod!==lod){failures.push({key,lod});continue}
        tile.group.children[2].traverse(mesh=>{
          const name=mesh.geometry?.name
          if(!mesh.isInstancedMesh||!['play-pipe','play-sand','play-tyre','play-board'].includes(name))return
          const a=mesh.instanceMatrix.array
          for(let k=0;k<mesh.count;k++){
            const t=k*16
            const x=a[t+12],y=a[t+13],z=a[t+14]
            if(!Number.isFinite(x+y+z))failures.push({key,lod,name})
            if(name==='play-sand'){sand.push([x,z]);continue}
            if(name==='play-tyre'){tyres.push([x,z]);continue}
            if(name==='play-board'){boards.push([x,z]);continue}
            pipes.push([x,z])
            // Every post extends into the surveyed terrain by a few cm.
            if(a[t+5]>.42&&Math.abs(y-a[t+5]/2-world.height(x,z))<.15)roots++
          }
        })
        for(const r of plots){
          if(lod===0){
            if(owners.has(r.id))failures.push({duplicate:r.id})
            owners.add(r.id)
          }
          for(const p of r.play??plans[r.id]){
            const offset=p.kind==='rope'?4.3:0
            const x=p.x+offset*Math.cos(p.angle),z=p.z+offset*Math.sin(p.angle)
            if(!world.wall(x,z,.16)||player.free(x,z,false))failures.push({collision:r.id,p,lod})
            const closest=Math.min(...(p.kind==='tyres'?tyres:pipes).map(([u,v])=>Math.hypot(x-u,z-v)))
            if(p.kind==='sandpit'){
              if(!lod&&!sand.some(([u,v])=>Math.hypot(x-u,z-v)<.002))failures.push({sand:r.id,p})
            }else if(p.kind==='bench'&&r.id==='soc/175'){
              // Each end of the timber bench has two sloping supports.
              // A nearby pipe from the climbing frame cannot stand in for one.
              for(const side of [-1,1]){
                const a=x+side*.77*Math.cos(p.angle),b=z+side*.77*Math.sin(p.angle)
                if(boards.filter(([u,v])=>Math.hypot(a-u,b-v)<.25).length!==2)
                  failures.push({supports:r.id,p,lod,side})
              }
            }else if(closest>Math.hypot(p.width,p.length)*.52+.14)failures.push({mesh:r.id,p,lod,closest})
            counts[lod]++
          }
          rows.push({id:r.id,lod,pipes:pipes.length,units:(r.play??plans[r.id]).length})
        }
      }
    }
    return {sites:owners.size,counts,roots,failures,rows,lost:renderer.getContext().isContextLost()}
  },plans)
  await mkdir(dir,{recursive:true})
  await writeFile(dir+'/play-audit.json',JSON.stringify({...report,errors},null,2))
  const {rows,failures,...summary}=report
  console.log({...summary,failed:failures.length},failures.slice(0,3))
  // The 2015 hilltop playground gave way to the 2014 brick fortress (src/labourFortressPlan.ts).
  const removed=new Set(['osm/w1158144378'])
  // Sites placed in code carry their own units instead of a data/playgrounds.json plan.
  const built=rows.filter(r=>!r.lod&&!plans[r.id])
  const kept=Object.entries(plans).filter(([id])=>!removed.has(id))
  assert.deepEqual(built.map(r=>r.id).sort(),[
    'chumachenka/15g','krut/3-swings','labour/clearing','labour/klitschko','labour/north-swings','labour/rocket','osm/n4374769492','yard/sobornyi149',
  ])
  // Both restored two-piece plots must survive the change of detail level.
  for(const id of ['chumachenka/15g','osm/n4374769492'])
    assert.deepEqual(rows.filter(r=>r.id===id).map(r=>[r.lod,r.units]).sort(),[[0,2],[1,2]],id)
  // The red frame in the back row has its own plot beside the clearing.
  assert.deepEqual(rows.filter(r=>r.id==='labour/north-swings').map(r=>[r.lod,r.units]).sort(),[[0,1],[1,1]])
  assert.equal(report.sites,kept.length+built.length)
  const expected=kept.flatMap(([,units])=>units).length+built.reduce((n,r)=>n+r.units,0)
  assert.deepEqual(report.counts,[expected,expected])
  assert.ok(report.roots>0&&!report.lost)
  assert.deepEqual(failures,[])
  assert.deepEqual(errors,[])
})
