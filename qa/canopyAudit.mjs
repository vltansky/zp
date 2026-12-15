import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const [game='dist/Zaporizhzhia.html',file='dist/crowns.json']=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:870,height:520}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  await page.goto(pathToFileURL(resolve(game)).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>5&&!sim.district.queue.length)
  const report=await page.evaluate(async()=>{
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
    for(const {p:[x,z],id} of city.places){
      for(let i=Math.floor(x/128)-2;i<=Math.floor(x/128)+2;i++)
        for(let j=Math.floor(z/128)-2;j<=Math.floor(z/128)+2;j++){
          const key=i*65536+j
          if(pages.has(key))continue
          pages.add(key)
          district.update(i*128+64,j*128+64,0,0)
          district.queue=[{i,j,priority:0,lod:0}]
          district.load(Infinity)
          const cell=district.pages.get(key)
          const seen=new Set()
          cell.group.traverse(m=>{
            if(!m.isInstancedMesh||m.material.alphaTest!==.36||m.geometry.attributes.position.count!==4)return
            const a=m.instanceMatrix.array
            for(let k=0;k<m.count;k++){
              // The same foliage is also used by low bushes in authored yards.
              if(a[k*16+5]<5)continue
              const x=a[k*16+12],z=a[k*16+14],key=x+','+z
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
  })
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
