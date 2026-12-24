import assert from 'node:assert/strict'
import {withBrowser,openGame,visitor} from './harness.mjs'
import {previewServer} from './servers.mjs'

// The opening view waits for people and cars (qa/arrival.mjs), but a stuck
// download of their models must not keep a playable city behind it.
const server=await previewServer()
try{
  await withBrowser(async browser=>{
    const models=Promise.withResolvers()
    let held=0
    const {page,errors}=await openGame(browser,{...visitor,base:server.game,query:'inspect=qa',frames:false,waitUntil:'domcontentloaded',
      init:[visitor.init,()=>localStorage.setItem('zp-played','1')],viewport:{width:480,height:300},
      setup:p=>p.route('**/sam-pedestrian*.bin',async route=>{held++;await models.promise;await route.abort()})})
    try{
      await page.waitForFunction(()=>window.sim?.stats.frames>=2,null,{timeout:120000})
      await page.locator('#loading').waitFor({state:'detached',timeout:60000})
      assert.ok(held>0,'the pedestrian model was requested before the city opened')
      assert.equal(await page.evaluate(()=>sim.foot.people.length),0)
      const frames=await page.evaluate(()=>sim.stats.frames)
      await page.waitForFunction(n=>sim.stats.frames>n+2,frames)
      assert.deepEqual(errors,[])
      console.log('A stuck people download does not hold the city back')
    }finally{models.resolve()}
  })
}finally{await server.stop()}
