import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const out=process.argv[2]??'dist/supports'
const game=pathToFileURL(process.argv[3]??'dist/Zaporizhzhia.html')
game.search='?qa&reference'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:640,height:390}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.goto(game.href)
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const report=await page.evaluate(()=>{
    const {world,district,renderer}=sim
    const bad=[]
    let cells=0,doors=0,posts=0,meshes=0,buildings=0
    for(const [key,{i,j,buildings:blocks}] of world.cells){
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
    return {cells,buildings,doors,posts,meshes,bad,lost:renderer.getContext().isContextLost()}
  })
  await mkdir(out,{recursive:true})
  await writeFile(out+'/supports.json',JSON.stringify(report,null,2))
  console.log({...report,bad:report.bad.length},report.bad.slice(0,4))
  assert.ok(report.doors>150&&report.doors*2===report.posts)
  assert.equal(report.bad.length,0)
  assert.equal(report.meshes,report.posts*2)
  assert.ok(!report.lost)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
