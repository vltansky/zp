import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser,watchErrors,loadGame,settle,patience} from './harness.mjs'
import views from './shoreViews.json' with {type:'json'}

const folder=process.argv[2]??'dist/river-walk'
const file=process.argv[3]
await mkdir(folder,{recursive:true})
await withBrowser(async browser=>{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  page.setDefaultTimeout(patience)
  const errors=watchErrors(page,{console:true})

  async function capture(name){
    await settle(page,{frames:7,glazing:false})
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
    await loadGame(page,{file,query:'qa&reference&view='+id,hash:'river-'+id,frames:5,noRaster:'runner'})
    await settle(page,{frames:0,glazing:false})
    await page.evaluate(()=>document.body.classList.add('clean'))
    const start=await capture(id)
    assert.ok(Math.hypot(start.x-v.x,start.z-v.z)<.01)
    return start
  }

  const bridge=await place('bridge-track')
  assert.ok(bridge.y>bridge.base+8)
  const beach=await place('lazni')
  assert.ok(beach.y<15)
  for(const quality of [0,2,1]){
    await page.evaluate(q=>{sim.sky.quality=q;sim.sky.set()},quality)
    const view=await capture('quality-'+quality)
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
  await capture('walk')
  await page.setViewportSize({width:600,height:900})
  await place('lazni-photo')
  await place('ledge')
  assert.deepEqual(errors,[])
})
