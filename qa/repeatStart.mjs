import assert from 'node:assert/strict'
import {withBrowser,openGame,visitor} from './harness.mjs'
import {previewServer} from './servers.mjs'

const server=await previewServer()
try{
  await withBrowser(async browser=>{
    for(const phone of [false,true]){
      const {page,errors}=await openGame(browser,{...visitor,base:server.game,
        query:'inspect=qa&mobile='+Number(phone),frames:false,waitUntil:'domcontentloaded',
        hasTouch:phone,viewport:phone?{width:320,height:600}:{width:480,height:270}})
      try{
        const ready=async()=>{
          await page.locator('#loading').waitFor({state:'detached',timeout:300000})
          if(phone)await page.locator('#driveStart').waitFor()
          else await page.waitForFunction(()=>window.sim?.stats.frames>=2)
          return page.evaluate(()=>performance.now())
        }
        const cold=await ready()
        // The starter can appear before the rest of the fleet is downloaded.
        // Wait for its own writes, then disable the ordinary HTTP cache via
        // routing so a repeat visit must use the persistent game cache.
        await page.waitForFunction(async()=>{
          const cache=await caches.open('zp-mobile-survey-v1')
          return await cache.match('/zp/map-cache/city')&&await cache.match('/zp/map-cache/cover')&&!!await cache.match('/zp/model-cache/tavria')
        })
        const requests=[]
        await page.route(phone?/\/(city-|cover-|opening-|tavria\.).*\.bin$/:/\/(city-|cover-|.*\.glb-).*\.bin$/,route=>{
          requests.push(route.request().url())
          return route.abort()
        })
        await page.reload({waitUntil:'domcontentloaded'})
        const warm=await ready()
        assert.deepEqual(requests,[])
        assert.deepEqual(errors,[])
        const stats=await page.evaluate(()=>window.sim?.district.workerStats)
        if(!phone){
          assert.ok(stats.cached>0,'reused generated spawn blocks')
          assert.equal(stats.failed,false)
        }
        console.log({phone,cold,warm,stats})
      }finally{await page.close()}
    }
  })
}finally{await server.stop()}
