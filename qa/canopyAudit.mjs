import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const [game='dist/Zaporizhzhia.html',file='dist/crowns.json',views]=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:870,height:520}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  await page.goto(pathToFileURL(resolve(game)).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>5&&!sim.district.queue.length)
  const routes=views?JSON.parse(await readFile(views,'utf8')):null
  const report=await page.evaluate(async routes=>{
    const {district,city,sky,renderer}=sim
    const levels=[]
    for(const q of [2,0,1]){
      sky.quality=q;sky.set();sim.resize()
      for(let f=0;f<4;f++)await new Promise(r=>requestAnimationFrame(r))
      levels.push([q,sky.sun.castShadow,sky.sun.shadow.map?.width])
    }
    const pages=new Set(),trees=[]
    let conflicts=0
    // Count the rendered full-tree sprites, not raw detections. The detailed
    // hand-built courtyard crowns have multiple cards per branch and stay out.
    const places=routes?.map(({x,z,id})=>({id,p:[x,z]}))??city.places
    const radius=routes?1:2
    for(const {p:[x,z],id} of places){
      for(let i=Math.floor(x/128)-radius;i<=Math.floor(x/128)+radius;i++)
        for(let j=Math.floor(z/128)-radius;j<=Math.floor(z/128)+radius;j++){
          const key=i*65536+j
          if(pages.has(key))continue
          pages.add(key)
          district.update(i*128+64,j*128+64,0,0)
          district.queue=[{i,j,priority:0,lod:0}]
          district.load(Infinity)
          const cell=district.pages.get(key)
          const seen=new Set()
          cell.group.traverse(m=>{
            // Earlier bundles have no geometry name. Recognize their foliage
            // by the lighting and coverage pass, independent of alpha tuning.
            if(!m.isInstancedMesh||m.geometry.attributes.position.count!==4)return
            const crown=m.geometry.name==='survey-crown'
            if(!crown&&!(m.material.isMeshLambertMaterial&&m.material.alphaToCoverage&&m.material.map))return
            const a=m.instanceMatrix.array
            for(let k=0;k<m.count;k++){
              // The same foliage is also used by low bushes in authored yards.
              const x=a[k*16+12],z=a[k*16+14],key=x+','+z
              const height=crown?a[k*16+13]-sim.world.height(x,z)+a[k*16+5]*.52:a[k*16+5]
              if(height<4.99)continue
              if(seen.has(key))continue
              seen.add(key)
              trees.push([x,z,id])
              if(sim.world.wall(x,z,.1)||sim.world.wet(x,z))conflicts++
            }
          })
        }
      await new Promise(r=>requestAnimationFrame(r))
    }
    return {levels,pages:pages.size,conflicts,trees,lost:renderer.getContext().isContextLost()}
  },routes)
  await writeFile(file,JSON.stringify(report))
  console.log({...report,trees:report.trees.length,errors})
  assert.ok(report.trees.length>0&&!report.lost)
  assert.deepEqual(errors,[])
  if(process.argv.length===2){
    assert.equal(report.conflicts,0)
    assert.deepEqual(report.levels.map(([q,active])=>[q,active]),[[2,true],[0,false],[1,true]])
    assert.equal(report.levels[2][2],2048)
  }
}finally{
  await browser.close()
}
