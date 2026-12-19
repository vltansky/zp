import {chromium} from 'playwright'
import {writeFile,mkdir,readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const dir=process.argv[2]??'dist/playgrounds'
const game=pathToFileURL(process.argv[3]??'dist/Zaporizhzhia.html')
game.search='?qa&reference'
const {plans}=JSON.parse(await readFile('data/playgrounds.json','utf8'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:650,height:400}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.goto(game.href)
  await page.waitForFunction(()=>window.sim?.stats.frames>5)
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
          for(const p of plans[r.id]){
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
          rows.push({id:r.id,lod,pipes:pipes.length,units:plans[r.id].length})
        }
      }
    }
    return {sites:owners.size,counts,roots,failures,rows,lost:renderer.getContext().isContextLost()}
  },plans)
  await mkdir(dir,{recursive:true})
  await writeFile(dir+'/play-audit.json',JSON.stringify({...report,errors},null,2))
  const {rows,failures,...summary}=report
  console.log({...summary,failed:failures.length},failures.slice(0,3))
  assert.equal(report.sites,Object.keys(plans).length)
  const expected=Object.values(plans).flat().length
  assert.deepEqual(report.counts,[expected,expected])
  assert.ok(report.roots>0&&!report.lost)
  assert.deepEqual(failures,[])
  assert.deepEqual(errors,[])
}finally{await browser.close()}
