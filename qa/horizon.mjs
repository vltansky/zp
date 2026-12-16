import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import views from './shoreViews.json' with {type:'json'}

const source=pathToFileURL(resolve(process.argv[2]??'dist/Zaporizhzhia.html'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
  await page.goto(source.href+'?qa&reference#river-waterfront')
  await page.waitForFunction(()=>window.sim?.stats.frames>6&&!sim.district.queue.length)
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
      return {crowns:land.getObjectByName('distant-woodland')?.geometry.instanceCount,on:land.visible,triangles:land.geometry.index.count/3,skyline:land.children[0].geometry.index.count/3,
        density:sky.scene.fog.density,pages:district.pages.size,frame:stats.frames,
        free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost()}
    })
    const start=await read()
    await page.waitForFunction(f=>sim.stats.frames>f+8,start.frame)
    const end=await read()
    assert.equal(start.on,on)
    assert.equal(end.on,on)
    assert.equal(end.density,start.density)
    assert.ok(end.density>0&&end.free&&!end.lost)
    if(on){
      assert.ok(end.crowns>0&&end.crowns<50000)
      assert.ok(end.skyline>0&&end.skyline<14000)
      assert.ok(end.triangles<=[15000,43000,76000][q])
    }
    console.log(weather,q,end)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
