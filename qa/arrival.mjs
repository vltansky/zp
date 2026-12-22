import assert from 'node:assert/strict'
import {withBrowser,openGame,visitor} from './harness.mjs'
import {previewServer} from './servers.mjs'

const server=await previewServer()
// A returning player loads without a gesture. The sandboxed map frame has no storage.
const player={...visitor,init:[visitor.init,()=>{if(window===top)localStorage.setItem('zp-played','1')}]}
try{
  await withBrowser(async browser=>{
    // Keep both maps pending. The flight must animate before either arrives.
    const opening=Promise.withResolvers(),city=Promise.withResolvers()
    const textures=new Set()
    // Keep this test independent of Esri uptime. Exercise the real sandbox
    // and flight clock, with an in-memory stand-in for the map SDK.
    const poses=[]
    const sdk=`window.require=(ids,start)=>{
      const options=class{constructor(o){Object.assign(this,o)}}
      class View{
        constructor(o){this.camera=o.camera}
        set camera(value){console.log('atlas-view '+JSON.stringify(value))}
        async when(){}
        async whenLayerView(){}
      }
      const config={request:{interceptors:[]}}
      start(options,options,options,View,options,options,{whenOnce:async()=>{},when(){}},config)
      config.request.interceptors[0].after()
    }`
    // Replace only the third-party script, before the opaque-origin iframe
    // navigates. Requests in this sandbox can bypass Playwright page routes.
    const stub=async(p,code)=>p.addInitScript(code=>{
      const proto=HTMLIFrameElement.prototype
      const srcdoc=Object.getOwnPropertyDescriptor(proto,'srcdoc')
      Object.defineProperty(proto,'srcdoc',{...srcdoc,set(html){
        if(html.includes('js.arcgis.com'))html=html.replace(/<link[^>]+>/,'').replace(/<script src=[^>]+>/,'<script>'+code)
        srcdoc.set.call(this,html)
      }})
    },code)
    const {page,errors}=await openGame(browser,{...player,base:server.game,query:'',frames:false,waitUntil:'domcontentloaded',
      viewport:{width:900,height:540},setup:async p=>{
        p.on('console',msg=>{
          if(msg.text().startsWith('atlas-view '))poses.push(JSON.parse(msg.text().slice(11)))
        })
        await stub(p,sdk)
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
      assert.equal(await page.locator('#loading iframe').getAttribute('sandbox'),'allow-scripts')
      assert.equal(await page.locator('#cityMenu[open]').count(),0)
      assert.equal(await page.locator('.loadTrack').evaluate(el=>getComputedStyle(el).opacity),'1')
      assert.equal(await page.locator('.loadTrack i').evaluate(el=>getComputedStyle(el).animationName),'loadingSpin')
      assert.match(await page.locator('.loadTrack small').innerText(),/стартову вулицю/)
      await page.waitForFunction(()=>document.querySelector('#loading iframe')?.style.opacity==='1')
      const first=await canvas.screenshot()
      await page.waitForTimeout(1550)
      assert.ok(!first.equals(await canvas.screenshot()),'city should move during the download')
      assert.ok(poses.length>1)
      assert.ok(poses.some(p=>p.position.latitude>poses[0].position.latitude))
      const {position,heading}=poses[0]
      assert.ok(Math.abs(position.longitude-(35.11-2760/74800))<1e-6)
      assert.ok(Math.abs(position.latitude-(47.85+485/111180))<1e-6)
      assert.equal(position.z,550)
      assert.ok(Math.abs(heading-.40*180/Math.PI)<.01)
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
      viewport:{width:390,height:844},hasTouch:true,setup:async p=>{
        await stub(p,'')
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
      await p.locator('#loading iframe').waitFor({state:'detached'})
      assert.equal(blocked.size,2)
      assert.equal(await p.locator('#driveStart').count(),0)
      assert.ok(await p.locator('#loading .loadTrack').isVisible())
      assert.match(await p.locator('.loadTrack small').innerText(),/карту міста/)
      await p.mouse.click(175,350)
      await p.touchscreen.tap(175,350)
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      assert.equal(await p.locator('#driveStart').count(),0)
      assert.ok(await p.locator('#loading .loadTrack').isVisible())
      await p.keyboard.press('w')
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
      // Keep the spinner mounted until its computed style has been sampled.
      const pending=Promise.withResolvers()
      const {page}=await openGame(browser,{...player,...opts,base:server.game,frames:false,waitUntil:'domcontentloaded',
        setup:async p=>{if(opts.reducedMotion)await p.route('**/opening-*.bin',()=>pending.promise)}})
      if(opts.reducedMotion)assert.equal(await page.locator('.loadTrack i').evaluate(el=>getComputedStyle(el).animationName),'none')
      assert.equal(await page.evaluate(()=>!!window.zpArrival),false)
      assert.equal(await page.locator('#loading canvas').count(),0)
      await page.close()
      pending.resolve()
    }
  })
}finally{await server.stop()}
