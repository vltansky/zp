import assert from 'node:assert/strict'
import {withBrowser,openGame,visitor} from './harness.mjs'
import {previewServer} from './servers.mjs'

const server=await previewServer()
// A returning player loads without a gesture.
const player={...visitor,init:[visitor.init,()=>{if(window===top)localStorage.setItem('zp-played','1')}]}
try{
  await withBrowser(async browser=>{
    // Keep the map usable while the full city download is blocked.
    const city=Promise.withResolvers(),requests=[]
    const textures=new Set()
    const {page,errors}=await openGame(browser,{...player,base:server.game,query:'',frames:false,waitUntil:'domcontentloaded',
      viewport:{width:900,height:540},setup:async p=>{
        p.on('response',r=>{
          const name=r.url().match(/arrival-(river|avenue)-[a-f0-9]+\.webp$/)?.[1]
          if(name&&r.ok())textures.add(name)
        })
        p.on('request',r=>requests.push(r.url()))
        await p.addInitScript(()=>{
          const timeout=window.setTimeout
          window.setTimeout=(callback,ms,...args)=>{
            if(ms===60000)window.fireLoadingTimeout=()=>callback(...args)
            return timeout(callback,ms,...args)
          }
          const animate=Element.prototype.animate
          Element.prototype.animate=function(frames,options){
            if(this.id==='loading'&&options.duration===350){
              window.handoff={flight:this.querySelector('canvas')?.style.opacity,
                progress:this.querySelector('.loadTrack span')?.textContent,starter:!!document.querySelector('#driveStart')}
            }
            return animate.call(this,frames,options)
          }
        })
        await p.route('**/city-*.bin',async route=>{await city.promise;await route.continue()})
      }})
    try{
      const canvas=page.locator('#loading canvas')
      await canvas.waitFor()
      await page.waitForFunction(()=>document.querySelector("#loading canvas")?.style.opacity==="1")
      assert.equal(await page.locator('#loading iframe').count(),0)
      assert.equal(await page.locator('#cityMenu[open]').count(),0)
      const enter=page.getByRole('button',{name:'Продовжити проліт'})
      assert.equal(await enter.isVisible(),false)
      assert.ok(requests.some(url=>/city-.*bin$/.test(url)))
      assert.ok(requests.some(url=>/tavria\.glb-.*bin$/.test(url)))
      assert.ok(!requests.some(url=>/(april|opening)-.*bin$|firstDrive-.*js$/.test(url)))
      const changesView=async action=>{
        const before=await canvas.screenshot()
        await action()
        for(let attempt=0;attempt<8;attempt++){
          if(!before.equals(await canvas.screenshot()))return
          await page.waitForTimeout(150)
        }
        assert.fail('map input did not move the camera')
      }
      await changesView(()=>page.waitForTimeout(500))
      await page.keyboard.press('m')
      await enter.waitFor()
      assert.equal(await page.locator('#loading .loadTrack').isVisible(),false)
      for(let attempt=0;textures.size<2&&attempt<30;attempt++)await page.waitForTimeout(200)
      assert.deepEqual([...textures].sort(),['avenue','river'])
      let paused=false
      for(let attempt=0;attempt<10&&!paused;attempt++){
        const mapPose=await canvas.screenshot()
        await page.waitForTimeout(250)
        paused=mapPose.equals(await canvas.screenshot())
      }
      assert.ok(paused,'M pauses the fly-in')
      await changesView(async()=>{
        await page.mouse.move(450,240)
        await page.mouse.down()
        await page.mouse.move(320,310,{steps:5})
        await page.mouse.up()
      })
      await changesView(()=>page.mouse.wheel(0,-380))
      await changesView(async()=>{
        await page.mouse.down({button:'right'})
        await page.mouse.move(400,345,{steps:5})
        await page.mouse.up({button:'right'})
      })
      await changesView(()=>page.keyboard.press('Escape'))
      assert.equal(await enter.isVisible(),false)
      await page.keyboard.press('m')
      await enter.waitFor()
      assert.ok(!requests.some(url=>url.includes('arcgis.com')))
      await page.evaluate(()=>window.fireLoadingTimeout())
      await page.getByRole('button',{name:'Повторити',exact:true}).waitFor()
      assert.ok(await enter.isVisible())

      city.resolve()
      await page.waitForFunction(()=>document.querySelector('.loadTrack span')?.textContent==='100%',null,{timeout:240000})
      assert.equal(await page.locator('#loadingWarning').count(),0)
      // The view stays interactive after the street is ready.
      await page.waitForTimeout(3200)
      assert.ok(await enter.isVisible())
      assert.equal(await page.locator('#driveStart').count(),0)
      await canvas.focus()
      await changesView(()=>page.keyboard.press('ArrowLeft'))
      await page.keyboard.press('m')
      await page.locator('#loading').waitFor({state:'detached',timeout:240000})
      assert.deepEqual(await page.evaluate(()=>window.handoff),{flight:'1',progress:'100%',starter:false})
      assert.equal(await page.locator('#driveStart,#cityProgress').count(),0)
      await page.keyboard.down('w')
      await page.waitForFunction(()=>Number(document.querySelector('#kmh')?.textContent)>1)
      await page.keyboard.up('w')
      assert.ok(requests.some(url=>/groundWorker-.*js$/.test(url)))
      await page.keyboard.press('m')
      const overview=page.locator('#overlook[open]')
      await overview.waitFor()
      await overview.locator('canvas').waitFor()
      await page.waitForFunction(()=>document.querySelector('#overlook canvas')?.style.opacity==='1')
      await page.keyboard.press('Escape')
      await overview.waitFor({state:'detached'})
      await page.keyboard.press('Shift+m')
      await page.locator('#places[open]').waitFor()
      assert.deepEqual(errors,[])
      console.log('Game flight stayed visible through handoff to full scene')
    }finally{
      city.resolve()
      await page.close()
    }
    const survey=Promise.withResolvers(),blocked=new Set()
    const waiting=await openGame(browser,{...player,base:server.game,query:'mobile=0',frames:false,waitUntil:'domcontentloaded',
      viewport:{width:390,height:844},hasTouch:true,setup:async p=>{
        // The compact map still opens if both detail downloads fail.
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
      await p.waitForFunction(()=>document.querySelector("#loading canvas")?.style.opacity==="1")
      await p.locator('#loading iframe').waitFor({state:'detached'})
      assert.equal(blocked.size,2)
      assert.equal(await p.locator('#driveStart').count(),0)
      assert.equal(await p.locator('.overlook-exit').isVisible(),false)
      await p.mouse.click(175,350)
      await p.touchscreen.tap(175,350)
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      assert.equal(await p.locator('#driveStart').count(),0)
      await p.keyboard.press('m')
      assert.ok(await p.locator('.overlook-exit').isVisible())
      await p.locator('.overlook-exit').tap()
      assert.equal(await p.locator('.overlook-exit').isVisible(),false)
      assert.deepEqual(waiting.errors,[])
    }finally{
      survey.resolve()
      await waiting.page.close()
    }
    for(const opts of [{query:'menu'},{query:'',hash:'april'},{query:'qa'},{query:'',reducedMotion:'reduce'}]){
      // Keep the loading label mounted until the fallback has been sampled.
      const pending=Promise.withResolvers()
      const {page}=await openGame(browser,{...player,...opts,base:server.game,frames:false,waitUntil:'domcontentloaded',
        setup:async p=>{if(opts.reducedMotion)await p.route('**/city-*.bin',()=>pending.promise)}})
      if(opts.reducedMotion)assert.equal(await page.locator('.loadTrack').innerText(),'Завантаження…')
      assert.equal(await page.evaluate(()=>!!window.zpArrival),false)
      assert.equal(await page.locator('#loading canvas').count(),0)
      await page.close()
      pending.resolve()
    }
  })
}finally{await server.stop()}
