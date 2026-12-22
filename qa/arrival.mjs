import assert from 'node:assert/strict'
import {withBrowser,openGame,visitor} from './harness.mjs'
import {previewServer} from './servers.mjs'

const server=await previewServer()
// A returning player's flight starts loading without a gesture.
const player={...visitor,init:[visitor.init,()=>localStorage.setItem('zp-played','1')]}
try{
  await withBrowser(async browser=>{
    // Keep both maps pending. The flight must animate before either arrives.
    const opening=Promise.withResolvers(),city=Promise.withResolvers()
    const textures=new Set()
    const {page,errors}=await openGame(browser,{...player,base:server.game,query:'',frames:false,waitUntil:'domcontentloaded',
      viewport:{width:900,height:540},setup:async p=>{
        p.on('response',r=>{
          const name=r.url().match(/arrival-(river|avenue)-[a-f0-9]+\.webp$/)?.[1]
          if(name&&r.ok())textures.add(name)
        })
        await p.route('**/opening-*.bin',async route=>{await opening.promise;await route.continue()})
        await p.route('**/city-*.bin',async route=>{await city.promise;await route.continue()})
      }})
    try{
      const canvas=page.locator('#loading canvas')
      await canvas.waitFor()
      await page.waitForFunction(()=>document.querySelector("#loading canvas")?.style.opacity==="1")
      assert.equal(await page.locator('#cityMenu[open]').count(),0)
      assert.equal(await page.locator('.loadTrack').evaluate(el=>getComputedStyle(el).opacity),'1')
      assert.equal(await page.locator('.loadTrack i').evaluate(el=>getComputedStyle(el).animationName),'loadingSpin')
      assert.match(await page.locator('.loadTrack small').innerText(),/стартову вулицю/)
      const first=await canvas.screenshot()
      await page.waitForTimeout(650)
      assert.ok(!first.equals(await canvas.screenshot()),'city should move during the download')
      assert.deepEqual([...textures].sort(),['avenue','river'])
      console.log('Moving aerial before map release',await page.evaluate(()=>performance.now()))
      await page.keyboard.down('w')
      opening.resolve()
      await page.waitForFunction(()=>Number(document.querySelector('#driveStart output')?.value)>2)
      await page.locator('#loading').waitFor({state:'detached'})
      assert.equal(await page.locator('#driveStart #pad').isVisible(),false)
      await page.keyboard.up('w')
      await page.keyboard.down('Space')
      await page.waitForFunction(()=>document.querySelector('#driveStart output')?.value==='0')
      await page.keyboard.up('Space')
      assert.deepEqual(errors,[])
      console.log('Accelerated and braked while full map pending')
    }finally{
      opening.resolve();city.resolve()
      await page.close()
    }
    // A ready starter is not permission to fly down to its low-detail car.
    // Keep the survey pending until the user explicitly skips the flight.
    const survey=Promise.withResolvers(),blocked=new Set()
    const waiting=await openGame(browser,{...player,base:server.game,query:'',frames:false,waitUntil:'domcontentloaded',
      viewport:{width:390,height:844},setup:async p=>{
        // The phone must still show motion if both detail downloads fail.
        await p.route('**/arrival-{river,avenue}-*.webp',route=>{
          blocked.add(route.request().url())
          return route.fulfill({status:503,body:''})
        })
        await p.route('**/city-*.bin',async route=>{
          await survey.promise
          await route.continue()
        })
      }})
    try{
      const p=waiting.page
      await p.waitForFunction(()=>document.querySelector('.loadTrack span')?.textContent==='20%')
      await p.waitForFunction(()=>document.querySelector("#loading canvas")?.style.opacity==="1")
      assert.equal(blocked.size,2)
      assert.equal(await p.locator('#driveStart').count(),0)
      assert.ok(await p.locator('#loading .loadTrack').isVisible())
      assert.match(await p.locator('.loadTrack small').innerText(),/карту міста/)
      await p.mouse.click(175,350)
      await p.locator('#driveStart').waitFor()
      await p.locator('#loading').waitFor({state:'detached'})
      await p.locator('#cityProgress').waitFor()
      assert.match(await p.locator('#cityProgress').innerText(),/Завантаження міста 20%/)
      assert.deepEqual(waiting.errors,[])
    }finally{
      survey.resolve()
      await waiting.page.close()
    }
    for(const opts of [{query:'menu'},{query:'',hash:'april'},{query:'qa'},{query:'',reducedMotion:'reduce'}]){
      const {page}=await openGame(browser,{...player,...opts,base:server.game,frames:false,waitUntil:'domcontentloaded'})
      if(opts.reducedMotion)assert.equal(await page.locator('.loadTrack i').evaluate(el=>getComputedStyle(el).animationName),'none')
      assert.equal(await page.evaluate(()=>!!window.zpArrival),false)
      assert.equal(await page.locator('#loading canvas').count(),0)
      await page.close()
    }
  })
}finally{await server.stop()}
