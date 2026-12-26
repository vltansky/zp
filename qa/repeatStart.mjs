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
          await page.waitForFunction(()=>window.sim?.stats.frames>=2)
          return page.evaluate(()=>performance.now())
        }
        const cold=await ready()
        // The city can appear before the rest of the fleet is downloaded.
        // Wait for the opening writes, then disable the ordinary HTTP cache via
        // routing so a repeat visit must use the persistent game cache.
        await page.waitForFunction(async()=>{
          const cache=await caches.open('zp-mobile-survey-v1')
          return await cache.match('/zp/map-cache/city')&&await cache.match('/zp/map-cache/cover')&&!!await cache.match('/zp/model-cache/tavria')
        })
        // On mobile the city appears before pedestrians. Wait for their cache
        // write so a reload cannot race the cold download.
        await page.waitForFunction(async()=>!!await (await caches.open('zp-mobile-survey-v1')).match('/zp/model-cache/people'),undefined,{timeout:120000})
        const requests=[]
        await page.route(phone?/\/(city-|cover-|tavria\.|people\.).*\.bin$/:/\/(city-|cover-|.*\.glb-).*\.bin$/,route=>{
          requests.push(route.request().url())
          return route.abort()
        })
        await page.reload({waitUntil:'domcontentloaded'})
        const warm=await ready()
        await page.waitForFunction(()=>sim.foot.people.length>0&&sim.traffic.cars.length>0,undefined,{timeout:120000})
        assert.deepEqual(requests,[])
        assert.deepEqual(errors,[])
        const stats=await page.evaluate(()=>window.sim?.district.workerStats)
        // Mobile builds the spawn on the main thread before activating the
        // terrain worker. Only worker-generated pages can have cache hits.
        if(phone&&!stats.used)assert.ok(await page.evaluate(()=>sim.district.pages.size>0),'rendered spawn blocks')
        else assert.ok(stats.cached>0,'reused generated spawn blocks')
        assert.equal(stats.failed,false)
        console.log({phone,cold,warm,stats})
      }finally{await page.close()}
    }
  })
}finally{await server.stop()}
