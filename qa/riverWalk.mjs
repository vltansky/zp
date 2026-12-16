import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import views from './shoreViews.json' with {type:'json'}

const folder=process.argv[2]??'dist/river-walk'
const url=pathToFileURL(resolve(process.argv[3]??'dist/Zaporizhzhia.html'))
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})

  async function settle(name){
    const f=await page.evaluate(()=>sim.stats.frames)
    await page.waitForFunction(f=>sim.stats.frames>f+7&&!sim.district.queue.length,f)
    const read=await page.evaluate(()=>{
      const {player:p,world,stats,renderer}=sim
      return {x:p.x,z:p.z,y:p.y,free:p.free(p.x,p.z),base:world.height(p.x,p.z),
        lost:renderer.getContext().isContextLost(),calls:stats.draws,triangles:stats.triangles}
    })
    console.log(name,JSON.stringify(read))
    assert.ok(read.free&&!read.lost)
    await page.screenshot({path:folder+'/'+name+'.png'})
    return read
  }

  async function place(id){
    const v=views.find(v=>v.id===id)
    await page.goto(url.href+'?qa&reference&view='+id+'#river-'+id)
    await page.waitForFunction(()=>window.sim?.stats.frames>5&&!sim.district.queue.length)
    await page.evaluate(()=>document.body.classList.add('clean'))
    const start=await settle(id)
    assert.ok(Math.hypot(start.x-v.x,start.z-v.z)<.01)
    return start
  }

  const bridge=await place('bridge-track')
  assert.ok(bridge.y>bridge.base+8)
  const beach=await place('lazni')
  assert.ok(beach.y<15)
  for(const quality of [0,2,1]){
    await page.evaluate(q=>{sim.sky.quality=q;sim.sky.set()},quality)
    const view=await settle('quality-'+quality)
    assert.equal(view.y,beach.y)
  }
  // Keep the original collisions active. Following the waterline must not
  // let the walker step into water or fall through the sand.
  const step=await page.evaluate(()=>{
    const p=sim.player
    p.yaw=Math.atan2(1,.4)
    let max=0
    // Include the run-up and the diagonal component of the 1.86 m/s walk.
    const ticks=Math.ceil((Math.hypot(11.7,4.68)/1.86+.3)/.02)
    for(let i=0;i<ticks&&p.x< -3366.3;i++){
      const y=p.y
      p.tick(.02,1,0,false,false,false)
      max=Math.max(max,Math.abs(p.y-y))
    }
    p.speed=0
    return {x:p.x,max,wet:p.free(-3400,-1284)}
  })
  assert.ok(step.x>=-3366.3&&step.max<.15&&!step.wet,JSON.stringify(step))
  await settle('walk')
  await page.setViewportSize({width:600,height:900})
  await place('lazni-photo')
  await place('ledge')
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
