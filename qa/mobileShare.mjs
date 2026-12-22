import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {withBrowser,openGame,loadGame,settle,shot} from './harness.mjs'
import {previewServer} from './servers.mjs'

// Exercise a real shared URL. Only the diagnostics export sees "qa", so
// query flags cannot silently bypass the production startup path.
const dir=process.argv[2]??'dist/mobileShare'
const server=await previewServer()
try{
  await withBrowser(async browser=>{
    let cdp
    const options={frames:false,base:server.game,query:'benchmark=qa',hash:'damba',timeout:180000,waitUntil:'domcontentloaded'}
    const {page,errors}=await openGame(browser,{...options,isMobile:true,hasTouch:true,
      viewport:{width:390,height:844},deviceScaleFactor:3,
      setup:async page=>{
        cdp=await page.context().newCDPSession(page)
        await cdp.send('Network.enable')
        await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:50,downloadThroughput:2500000,uploadThroughput:500000})
      }})
    for(const run of ['cold','warm']){
      if(run==='warm'){
        // A fragment-only navigation keeps the previous document and timing entries.
        await page.goto('about:blank')
        await loadGame(page,options)
      }
      await page.locator('#driveStart').waitFor()
      const ready=await page.evaluate(()=>performance.now())
      let motion
      if(run==='cold'){
        for(const [type,y] of [['touchStart',684],['touchMove',630]]){
          await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[{id:1,x:90,y}]})
        }
        await page.waitForFunction(()=>performance.getEntriesByName('zp:walk').length)
        motion=await page.evaluate(()=>performance.getEntriesByName('zp:walk')[0].startTime)
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      }
      console.log({ready,motion})
      await page.waitForFunction(()=>window.sim?.stats.frames>2,null,{timeout:180000})
      const ms=await page.evaluate(()=>performance.now())
      await settle(page,{timeout:180000})
      const row=await page.evaluate(()=>{
        const {player,renderer,ui}=sim
        const resources=performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin+'/zp/assets/'))
        const models=resources.filter(r=>r.name.includes('.glb'))
        return {x:player.x,z:player.z,fov:sim.cam.fov,driving:player.drive,place:ui.atlas.selection.id,free:player.free(player.x,player.z),lost:renderer.getContext().isContextLost(),
          requests:resources.filter(r=>r.transferSize>0).length,transfer:resources.reduce((s,r)=>s+r.transferSize,0),
          models:models.map(r=>[new URL(r.name).pathname,r.encodedBodySize]),
          modelBytes:models.reduce((s,r)=>s+r.encodedBodySize,0),
          programs:renderer.info.programs.length,...renderer.info.memory}
      })
      console.log(run,ms,row)
      await shot(page,dir,run)
      await writeFile(dir+'/'+run+'.json',JSON.stringify({ready,motion,ms,...row},null,2))
      if(run==='cold'){
        assert.ok(motion<5000,'first walking frame within five seconds at 20 Mbit/s')
        assert.ok(row.models.some(([url])=>url.includes('.mobile.glb-')))
        assert.ok(row.modelBytes<14500000,'compressed model budget')
      }else assert.equal(row.models.length,0,'repeat visit should reuse the cached fleet')
      // The named arrival uses a telephoto lens until walking widens it.
      // A reset at the survey switch would silently put the player back.
      assert.equal(row.fov,run==='cold'?62:21)
      assert.ok(!row.driving)
      assert.equal(row.place,'damba')
      assert.ok(row.free&&!row.lost)
      assert.deepEqual(errors,[])
    }
  })
}finally{await server.stop()}
