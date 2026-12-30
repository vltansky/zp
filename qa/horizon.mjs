import assert from 'node:assert/strict'
import {withBrowser,openGame,settle} from './harness.mjs'
import views from './shoreViews.json' with {type:'json'}

await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:process.argv[2],hash:'river-waterfront',viewport:{width:1120,height:680},console:true,frames:6})
  await settle(page,{frames:0,glazing:false})
  const view=views.find(v=>v.id==='waterfront')
  const position=await page.evaluate(()=>[sim.player.x,sim.player.z])
  assert.ok(Math.hypot(position[0]-view.x,position[1]-view.z)<.01)
  for(const [weather,q,on] of [['Clear',0,true],['Clear',1,true],['Clear',2,true],
    ['Overcast',1,true],['Mist',1,false],['Rain',1,false],['Clear',1,true]]){
    const first=await page.evaluate(({weather,q})=>{
      sim.sky.quality=q
      sim.sky.weather=weather
      sim.sky.set()
      return sim.stats.frames
    },{weather,q})
    await page.waitForFunction(f=>sim.stats.frames>f+5&&!sim.district.queue.length,first)
    const read=()=>page.evaluate(()=>{
      const {sky,district,player:p,renderer,stats}=sim
      const land=sky.scene.getObjectByName('distant-shore')
      const towers=sky.scene.getObjectByName('distant-skyline')
      return {crowns:land.getObjectByName('distant-woodland')?.geometry.instanceCount,on:land.visible,triangles:land.geometry.index.count/3,
        skyline:towers.geometry.drawRange.count/3,total:towers.geometry.index.count/3,towers:towers.visible,
        density:sky.scene.fog.density,pages:district.pages.size,frame:stats.frames,
        free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost()}
    })
    const start=await read()
    await page.waitForFunction(f=>sim.stats.frames>f+8,start.frame)
    const end=await read()
    assert.equal(start.on,on)
    assert.equal(end.on,on)
    // The tall-block skyline follows the weather, not the distance to the river.
    assert.equal(end.towers,on)
    assert.equal(end.density,start.density)
    assert.ok(end.density>0&&end.free&&!end.lost)
    if(on){
      assert.ok(end.crowns>0&&end.crowns<50000)
      assert.ok(end.total>=end.skyline&&end.total<24500)
      assert.ok(end.skyline>0&&end.skyline<14000)
      assert.ok(end.triangles<=[15000,43000,76000][q])
    }
    console.log(weather,q,end)
  }
  assert.deepEqual(errors,[])
})
