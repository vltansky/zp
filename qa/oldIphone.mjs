import assert from 'node:assert/strict'
import {withBrowser,openGame,visitor,shot} from './harness.mjs'
import {previewServer} from './servers.mjs'

// iPhones before iOS 16.4 have neither DecompressionStream nor a 2D
// OffscreenCanvas, and iOS 15 also lacks AbortSignal.timeout and roundRect.
// Element.checkVisibility came only with iOS 17.4.
// Chrome without them is not Safari: this proves the fallbacks, not WebKit.
function strip(){
  delete globalThis.DecompressionStream
  delete globalThis.OffscreenCanvas
  delete AbortSignal.timeout
  delete CanvasRenderingContext2D.prototype.roundRect
  delete Element.prototype.checkVisibility
}
const out=process.argv[2]
const server=await previewServer()
try{
  await withBrowser(async browser=>{
    for(const old of [true,false]){
      const scripts=[],ground=[],warnings=[]
      const {page,errors}=await openGame(browser,{...visitor,init:old?[visitor.init,strip]:visitor.init,base:server.game,
        query:'inspect=qa&mobile=1',frames:false,waitUntil:'domcontentloaded',hasTouch:true,viewport:{width:320,height:600},
        setup(page){
          page.on('request',r=>{if(/\.js(\?|$)/.test(r.url()))scripts.push(r.url().split('/').pop())})
          page.on('worker',w=>{if(/groundWorker/.test(w.url()))ground.push(w.url())})
          page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')warnings.push(m.text().slice(0,300))})
        }})
      try{
        // A failed start keeps the loading screen and offers a retry button.
        const end=await page.waitForFunction(()=>{
          const loading=document.querySelector('body>#loading')
          if(loading?.querySelector('.loadTrack button'))return loading.innerText
          return !loading&&window.sim?.stats.frames>=2?'ready':false
        },undefined,{timeout:300000}).then(h=>h.jsonValue()).catch(error=>error.message)
        assert.equal(end,'ready',JSON.stringify({old,errors,warnings}))
        const start=await page.evaluate(()=>performance.now())
        // Packed models and the ground around the player go through the same path.
        await page.waitForFunction(()=>sim.foot.people.length>0&&sim.traffic.cars.length>0&&sim.district.pages.size>0,undefined,{timeout:120000})
        // The street must keep streaming and drawing without the worker.
        const frames=await page.evaluate(()=>sim.stats.frames)
        await page.waitForFunction(n=>sim.stats.frames>n+20,frames,{timeout:120000})
        // The garage greets a first visit.
        const setup=page.locator('#arrivalSetup[open]')
        await setup.waitFor({timeout:60000})
        await setup.locator('input.nick').fill('Запорожець')
        await setup.locator('.next').click()
        await setup.waitFor({state:'detached'})
        await page.keyboard.down('w')
        await page.waitForFunction(()=>sim.player.speed>2,undefined,{timeout:60000})
        await page.keyboard.up('w')
        await shot(page,out,old?'old':'current')
        assert.deepEqual(errors,[])
        assert.equal(scripts.some(name=>/^gunzipLibrary-/.test(name)),old,'only old browsers download the unpacker')
        if(old)assert.deepEqual(ground,[],'the ground worker cannot read the map here')
        console.log({old,start,warnings,scripts:scripts.length})
      }finally{await page.close()}
    }
  })
}finally{await server.stop()}
