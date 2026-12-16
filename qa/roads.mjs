import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const views=JSON.parse(await readFile('qa/roadViews.json','utf8'))
const url=pathToFileURL(resolve(process.argv[2]??'dist/Zaporizhzhia.html'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
  await page.goto(url.href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const travel=async(id,quality)=>{
    const pose=views.find(v=>v.id===id)
    const frame=await page.evaluate(({pose,quality})=>{
      const {jump,city,sky,stats}=sim
      sky.quality=quality
      sky.set()
      jump({...city.places[0],p:[pose.x,pose.z],target:[pose.x+Math.sin(pose.yaw),pose.z-Math.cos(pose.yaw)]},pose)
      sim.resize()
      return stats.frames
    },{pose,quality})
    await page.waitForFunction(f=>sim.stats.frames>f+7&&!sim.district.queue.length&&!sim.glazing.busy,frame)
    return page.evaluate(()=>{
      const {district,renderer,player}=sim
      const counts=[0,0,0],failures=[]
      let bytes=0,shared=0
      for(const {group,lod} of district.pages.values()){
        const m=group.children.find(o=>o.material?.userData?.page).material
        // Read the uniforms selected for the actual streamed page without
        // changing the compiled material or allocating another WebGL program.
        const shader={vertexShader:'',fragmentShader:'',uniforms:{}}
        m.onBeforeCompile(shader,renderer)
        const wear=shader.uniforms.streetWear?.value
        if(lod===2){if(wear)failures.push('far page with mask');continue}
        if(!wear){failures.push('absent near mask');continue}
        if(wear.image.width===1){shared++;continue}
        if(wear.image.width!==[390,130][lod])failures.push('wrong resolution')
        counts[lod]++
        bytes+=wear.image.width*wear.image.height*4
        // The next waypoint is kilometres away. Every current private mask
        // must be disposed exactly once after that jump.
        if(!sim.maskReleases)sim.maskReleases=[]
        const log=sim.maskReleases
        const i=log.push(0)-1
        wear.addEventListener('dispose',()=>log[i]++)
      }
      return {counts,bytes,shared,failures,free:player.free(player.x,player.z),lost:renderer.getContext().isContextLost()}
    })
  }
  for(const [id,quality] of [['marked1',0],['station',1],['seam1',2],['ground-residential',1],['from-entrance',1]]){
    const previous=await page.evaluate(()=>{const last=sim.maskReleases;sim.maskReleases=[];window.previous=last;return last?.length??0})
    const result=await travel(id,quality)
    const released=await page.evaluate(()=>window.previous?.filter(n=>n===1).length??0)
    console.log(id,quality,JSON.stringify(result),released)
    assert.equal(released,previous)
    assert.deepEqual(result.failures,[])
    assert.ok(result.free&&!result.lost&&result.counts[0]>0&&result.counts[1]>0)
  }
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
